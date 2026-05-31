/**
 * Edge Function: analyze-policy
 *
 * Análisis inteligente de pólizas con Claude.
 * Flujo (invocada por el usuario desde la app):
 *   1. Recibe { documentId } de un documento ya subido a Storage.
 *   2. Descarga el PDF/imagen del bucket privado (RLS: solo documentos del usuario).
 *   3. Lo envía a Claude, que extrae de forma estructurada:
 *        coberturas · exclusiones · límites/franquicias · fecha de vencimiento · resumen
 *   4. Guarda el resultado en policies.coverages (JSONB).
 *   5. Devuelve { policyId, coverages } a la app.
 *
 * Secrets necesarios (supabase secrets set …):
 *   ANTHROPIC_API_KEY   clave de la API de Claude (obligatoria)
 *   ANTHROPIC_MODEL     modelo a usar (opcional; por defecto el de abajo)
 *
 * Deploy:  supabase functions deploy analyze-policy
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

const BUCKET = "policy-documents";

// MIME types que Claude puede leer (PDF nativo + visión para imágenes)
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT =
  "Eres un experto en seguros. Analizas el documento de una póliza (PDF o imagen) " +
  "y extraes su información clave de forma fiel y estructurada, en español. " +
  "No inventes datos: si un campo no aparece en el documento, déjalo vacío " +
  "(lista vacía) o null. Usa siempre la herramienta `registrar_analisis_poliza` " +
  "para devolver el resultado.";

// Esquema de la herramienta — fuerza una salida estructurada y validada.
const ANALYSIS_TOOL: Anthropic.Tool = {
  name: "registrar_analisis_poliza",
  description: "Registra el análisis estructurado de la póliza.",
  input_schema: {
    type: "object",
    properties: {
      coberturas: {
        type: "array",
        description: "Coberturas principales incluidas en la póliza.",
        items: {
          type: "object",
          properties: {
            nombre:  { type: "string", description: "Nombre de la cobertura." },
            detalle: { type: "string", description: "Detalle o capital asociado, si consta." },
          },
          required: ["nombre"],
        },
      },
      exclusiones: {
        type: "array",
        description: "Exclusiones o supuestos no cubiertos.",
        items: { type: "string" },
      },
      limites_franquicias: {
        type: "array",
        description: "Límites de indemnización y franquicias.",
        items: {
          type: "object",
          properties: {
            concepto: { type: "string", description: "Concepto del límite o franquicia." },
            valor:    { type: "string", description: "Importe o porcentaje (p. ej. '300 €', '10%')." },
          },
          required: ["concepto", "valor"],
        },
      },
      fecha_vencimiento: {
        type: ["string", "null"],
        description: "Fecha de vencimiento en formato ISO YYYY-MM-DD, o null si no aparece.",
      },
      resumen: {
        type: "string",
        description: "Resumen breve (1-2 frases) de la cobertura de la póliza.",
      },
    },
    required: ["coberturas", "exclusiones", "limites_franquicias", "fecha_vencimiento", "resumen"],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json({ error: "Method Not Allowed" }, 405);
  }

  // Cliente con el JWT del usuario → respeta RLS (solo accede a sus documentos).
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "No autenticado" }, 401);

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  let documentId: string;
  try {
    ({ documentId } = await req.json());
  } catch {
    return json({ error: "Body JSON inválido" }, 400);
  }
  if (!documentId) return json({ error: "Falta documentId" }, 400);

  // 1. Documento (RLS garantiza que es del usuario autenticado).
  const { data: doc, error: docErr } = await supabase
    .from("documents")
    .select("id, policy_id, storage_path, mime_type")
    .eq("id", documentId)
    .single();

  if (docErr || !doc)   return json({ error: "Documento no encontrado" }, 404);
  if (!doc.policy_id)   return json({ error: "El documento no está asociado a una póliza" }, 400);

  const mime = (doc.mime_type ?? "application/pdf").toLowerCase();
  const isPdf   = mime === "application/pdf";
  const isImage = (IMAGE_TYPES as readonly string[]).includes(mime);
  if (!isPdf && !isImage) {
    return json({ error: `Tipo de archivo no soportado para análisis: ${mime}` }, 422);
  }

  // 2. Descargar el archivo del bucket privado.
  const { data: blob, error: dlErr } = await supabase.storage
    .from(BUCKET)
    .download(doc.storage_path);

  if (dlErr || !blob) return json({ error: "No se pudo descargar el documento" }, 502);

  const base64 = toBase64(new Uint8Array(await blob.arrayBuffer()));

  // 3. Analizar con Claude (herramienta forzada → salida estructurada).
  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const documentBlock: Anthropic.ContentBlockParam = isPdf
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } }
    : { type: "image",    source: { type: "base64", media_type: mime as "image/jpeg" | "image/png" | "image/webp", data: base64 } };

  let analysis: Record<string, unknown>;
  try {
    const message = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 2048,
      system: [
        // Prefijo estable → cacheable; el documento (volátil) va después.
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      ],
      tools:       [ANALYSIS_TOOL],
      tool_choice: { type: "tool", name: ANALYSIS_TOOL.name },
      messages: [
        {
          role: "user",
          content: [
            documentBlock,
            { type: "text", text: "Analiza esta póliza y registra el resultado." },
          ],
        },
      ],
    });

    const toolUse = message.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Claude no devolvió un análisis estructurado");
    }
    analysis = toolUse.input as Record<string, unknown>;
  } catch (err) {
    const m = err instanceof Error ? err.message : String(err);
    console.error("Error analizando póliza:", m);
    return json({ error: `Error al analizar la póliza: ${m}` }, 502);
  }

  // 4. Persistir en policies.coverages (RLS: solo pólizas del usuario).
  const coverages = {
    ...analysis,
    analizado_en: new Date().toISOString(),
    modelo:       MODEL,
    documento_id: doc.id,
  };

  const { error: updErr } = await supabase
    .from("policies")
    .update({ coverages })
    .eq("id", doc.policy_id);

  if (updErr) {
    console.error("Error guardando el análisis:", updErr.message);
    return json({ error: "No se pudo guardar el análisis" }, 500);
  }

  // 5. Responder a la app.
  return json({ policyId: doc.policy_id, coverages }, 200);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// Codifica bytes a base64 por bloques (evita desbordar la pila con archivos grandes).
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
