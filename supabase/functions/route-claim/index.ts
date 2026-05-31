/**
 * Edge Function: route-claim
 *
 * Claim Router inteligente: dado un siniestro descrito en lenguaje natural,
 * recomienda qué póliza del usuario lo cubre mejor.
 * Flujo (invocada por el usuario desde la pantalla de nuevo siniestro):
 *   1. Recibe { description } (descripción en lenguaje natural).
 *   2. Recupera las pólizas ACTIVAS del usuario (RLS: solo las suyas),
 *      incluido su análisis IA de coberturas si existe (policies.coverages).
 *   3. Envía descripción + pólizas a Claude, que elige la mejor póliza y explica
 *      el porqué y los pasos para reclamar (herramienta forzada → salida estructurada).
 *   4. Devuelve { recommendation, policy } a la app.
 *
 * Secrets necesarios (supabase secrets set …):
 *   ANTHROPIC_API_KEY   clave de la API de Claude (obligatoria)
 *   ANTHROPIC_MODEL     modelo a usar (opcional; por defecto el de abajo)
 *
 * Deploy:  supabase functions deploy route-claim
 */

import { createClient } from "@supabase/supabase-js";
import Anthropic from "@anthropic-ai/sdk";

const SUPABASE_URL      = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;

// ⚠️ claude-sonnet-4-20250514 está obsoleto (retirada: 2026-06-15).
// Sustituto recomendado: claude-sonnet-4-6. Cámbialo sin tocar código con:
//   supabase secrets set ANTHROPIC_MODEL=claude-sonnet-4-6
const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-4-20250514";

const MIN_DESCRIPTION = 10;

// Etiquetas de tipo de póliza (espejo de constants/policies.ts, inline para Deno).
const POLICY_TYPE_LABELS: Record<string, string> = {
  auto: "Automóvil", home: "Hogar", life: "Vida",
  health: "Salud", travel: "Viaje", other: "Otro",
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT =
  "Eres un experto en seguros que ayuda a un usuario a decidir qué póliza usar para " +
  "un siniestro. Recibes la descripción del siniestro y la lista de sus pólizas activas " +
  "(con su análisis de coberturas cuando existe). Elige la póliza que mejor cubre el " +
  "siniestro y explica de forma breve y clara por qué, con pasos concretos para tramitar " +
  "la reclamación. Si ninguna póliza lo cubre bien, elige la más cercana, marca la " +
  "confianza como 'baja' y añade una advertencia explicando la duda. Responde en español " +
  "y usa siempre la herramienta `recomendar_poliza`.";

interface PolicyRow {
  id:              string;
  policy_type:     string;
  insurer_name:    string;
  policy_number:   string;
  coverage_amount: number | null;
  currency:        string;
  end_date:        string;
  notes:           string | null;
  coverages:       Record<string, unknown> | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json({ error: "Method Not Allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "No autenticado" }, 401);

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  let description: string;
  try {
    ({ description } = await req.json());
  } catch {
    return json({ error: "Body JSON inválido" }, 400);
  }
  if (typeof description !== "string" || description.trim().length < MIN_DESCRIPTION) {
    return json({ error: "Describe el siniestro con más detalle" }, 400);
  }

  // 1. Pólizas activas del usuario (RLS) + su análisis IA si existe.
  const { data: policies, error: polErr } = await supabase
    .from("policies")
    .select("id, policy_type, insurer_name, policy_number, coverage_amount, currency, end_date, notes, coverages")
    .eq("status", "active")
    .order("end_date", { ascending: true })
    .returns<PolicyRow[]>();

  if (polErr) return json({ error: "No se pudieron cargar las pólizas" }, 502);
  if (!policies || policies.length === 0) {
    return json({ error: "No tienes pólizas activas" }, 422);
  }

  // 2. Contexto compacto para Claude.
  const policyContext = policies.map((p) => ({
    id:                 p.id,
    tipo:               POLICY_TYPE_LABELS[p.policy_type] ?? p.policy_type,
    aseguradora:        p.insurer_name,
    numero:             p.policy_number,
    capital_asegurado:  p.coverage_amount != null ? `${p.coverage_amount} ${p.currency}` : null,
    vencimiento:        p.end_date,
    notas:              p.notes,
    analisis_coberturas: summarizeCoverages(p.coverages),
  }));

  // Herramienta forzada con enum de IDs → garantiza una póliza válida.
  const tool: Anthropic.Tool = {
    name: "recomendar_poliza",
    description: "Registra la póliza recomendada para el siniestro y cómo reclamar.",
    input_schema: {
      type: "object",
      properties: {
        policy_id: {
          type: "string",
          enum: policies.map((p) => p.id),
          description: "ID de la póliza que mejor cubre el siniestro (de la lista proporcionada).",
        },
        motivo: {
          type: "string",
          description: "Explicación breve de por qué esta póliza es la más adecuada.",
        },
        confianza: {
          type: "string",
          enum: ["alta", "media", "baja"],
          description: "Nivel de confianza en la recomendación.",
        },
        pasos: {
          type: "array",
          items: { type: "string" },
          description: "Pasos concretos para tramitar la reclamación, en orden.",
        },
        advertencia: {
          type: "string",
          description: "Aviso si la cobertura es dudosa o ninguna póliza encaja bien. Omitir si no aplica.",
        },
      },
      required: ["policy_id", "motivo", "confianza", "pasos"],
    },
  };

  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  let recommendation: { policy_id: string; [k: string]: unknown };
  try {
    const message = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 1536,
      system: [
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      ],
      tools:       [tool],
      tool_choice: { type: "tool", name: tool.name },
      messages: [
        {
          role: "user",
          content:
            `Siniestro descrito por el usuario:\n"""${description.trim()}"""\n\n` +
            `Pólizas activas del usuario (JSON):\n${JSON.stringify(policyContext, null, 2)}\n\n` +
            "Elige la póliza que mejor cubre este siniestro y registra la recomendación.",
        },
      ],
    });

    const toolUse = message.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Claude no devolvió una recomendación estructurada");
    }
    recommendation = toolUse.input as { policy_id: string; [k: string]: unknown };
  } catch (err) {
    const m = err instanceof Error ? err.message : String(err);
    console.error("Error en route-claim:", m);
    return json({ error: `Error al analizar el siniestro: ${m}` }, 502);
  }

  // 3. Adjunta el resumen de la póliza recomendada (defensa ante un id inesperado).
  const matched = policies.find((p) => p.id === recommendation.policy_id) ?? policies[0];
  recommendation.policy_id = matched.id;

  return json({
    recommendation,
    policy: {
      id:            matched.id,
      insurer_name:  matched.insurer_name,
      policy_number: matched.policy_number,
      policy_type:   matched.policy_type,
    },
  }, 200);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// Extrae solo lo relevante del análisis IA para no inflar el prompt.
function summarizeCoverages(coverages: Record<string, unknown> | null): unknown {
  if (!coverages) return null;
  return {
    coberturas:          coverages.coberturas ?? [],
    exclusiones:         coverages.exclusiones ?? [],
    limites_franquicias: coverages.limites_franquicias ?? [],
    resumen:             coverages.resumen ?? null,
  };
}
