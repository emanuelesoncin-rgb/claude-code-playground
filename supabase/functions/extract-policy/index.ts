/**
 * Edge Function: extract-policy
 *
 * Extracción automática de los campos de una póliza para PRE-RELLENAR el alta.
 * Flujo (invocada desde la pantalla "Nueva póliza", antes de que la póliza exista):
 *   1. Recibe { fileBase64, mimeType } del PDF o foto que el usuario acaba de elegir.
 *      (El archivo aún NO está en Storage: es una extracción previa al guardado.)
 *   2. Lo envía a Claude, que extrae de forma estructurada los campos del formulario:
 *        aseguradora · tipo · número · fecha inicio/vencimiento · prima · capital ·
 *        coberturas · exclusiones · resumen
 *   3. Devuelve { fields, modelo } a la app. NO escribe en la base de datos:
 *      el usuario revisa y corrige antes de pulsar "Crear póliza".
 *
 * El análisis profundo de coberturas (límites, franquicias…) sigue haciéndolo
 * `analyze-policy` una vez la póliza existe y tiene el documento adjunto.
 *
 * Secrets necesarios (supabase secrets set …):
 *   ANTHROPIC_API_KEY   clave de la API de Claude (obligatoria)
 *   ANTHROPIC_MODEL     modelo a usar (opcional; por defecto el de abajo)
 *
 * Deploy:  supabase functions deploy extract-policy
 */

import Anthropic from "@anthropic-ai/sdk";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;

// ⚠️ claude-sonnet-4-20250514 está obsoleto (retirada: 2026-06-15).
// Sustituto recomendado: claude-sonnet-4-6. Cámbialo sin tocar código con:
//   supabase secrets set ANTHROPIC_MODEL=claude-sonnet-4-6
const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-4-20250514";

// MIME types que Claude puede leer (PDF nativo + visión para imágenes).
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

// Límite defensivo de tamaño (base64 ≈ 4/3 del binario). ~12 MB de archivo.
const MAX_BASE64_LENGTH = 16 * 1024 * 1024;

const POLICY_TYPES = ["auto", "home", "life", "health", "travel", "other"] as const;
const CURRENCIES   = ["EUR", "USD", "GBP"] as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT =
  "Eres un experto en seguros. A partir del documento de una póliza (PDF o imagen) " +
  "extraes los datos necesarios para dar de alta la póliza en una app, en español. " +
  "Sé fiel al documento: NO inventes datos. Si un campo no aparece, devuélvelo como " +
  "null (o lista vacía). Normaliza las fechas a formato ISO YYYY-MM-DD y los importes " +
  "como número (sin símbolo de moneda ni separador de miles). Clasifica el tipo de " +
  "póliza en una de las categorías permitidas. Usa siempre la herramienta " +
  "`rellenar_formulario_poliza` para devolver el resultado.";

// Esquema de la herramienta — fuerza una salida estructurada y validada.
const EXTRACT_TOOL: Anthropic.Tool = {
  name: "rellenar_formulario_poliza",
  description: "Registra los campos extraídos de la póliza para rellenar el formulario de alta.",
  input_schema: {
    type: "object",
    properties: {
      insurer_name: {
        type: ["string", "null"],
        description: "Nombre de la compañía aseguradora (p. ej. 'Mapfre', 'AXA').",
      },
      policy_type: {
        type: ["string", "null"],
        enum: [...POLICY_TYPES, null],
        description:
          "Tipo de seguro: auto (automóvil/moto), home (hogar), life (vida), " +
          "health (salud), travel (viaje) u other (cualquier otro).",
      },
      policy_number: {
        type: ["string", "null"],
        description: "Número o referencia de la póliza tal cual aparece en el documento.",
      },
      start_date: {
        type: ["string", "null"],
        description: "Fecha de inicio/efecto en formato ISO YYYY-MM-DD, o null.",
      },
      end_date: {
        type: ["string", "null"],
        description: "Fecha de vencimiento en formato ISO YYYY-MM-DD, o null.",
      },
      premium_amount: {
        type: ["number", "null"],
        description: "Prima anual como número (p. ej. 450.00), o null.",
      },
      currency: {
        type: ["string", "null"],
        enum: [...CURRENCIES, null],
        description: "Moneda de la prima: EUR, USD o GBP. Por defecto EUR si no consta.",
      },
      coverage_amount: {
        type: ["number", "null"],
        description: "Capital asegurado/suma asegurada principal como número, o null.",
      },
      coberturas: {
        type: "array",
        description: "Coberturas principales incluidas en la póliza.",
        items: {
          type: "object",
          properties: {
            nombre:  { type: "string", description: "Nombre de la cobertura." },
            detalle: { type: "string", description: "Capital o detalle asociado, si consta." },
          },
          required: ["nombre"],
        },
      },
      exclusiones: {
        type: "array",
        description: "Exclusiones o supuestos no cubiertos.",
        items: { type: "string" },
      },
      resumen: {
        type: "string",
        description: "Resumen breve (1-2 frases) de la cobertura de la póliza.",
      },
    },
    required: [
      "insurer_name", "policy_type", "policy_number", "start_date", "end_date",
      "premium_amount", "currency", "coverage_amount", "coberturas", "exclusiones", "resumen",
    ],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json({ error: "Method Not Allowed" }, 405);
  }

  // Exige el JWT del usuario: la función solo está disponible para usuarios autenticados.
  if (!req.headers.get("Authorization")) {
    return json({ error: "No autenticado" }, 401);
  }

  let fileBase64: string;
  let mimeType: string;
  try {
    const body = await req.json();
    fileBase64 = body.fileBase64;
    mimeType   = (body.mimeType ?? "application/pdf").toLowerCase();
  } catch {
    return json({ error: "Body JSON inválido" }, 400);
  }

  if (!fileBase64 || typeof fileBase64 !== "string") {
    return json({ error: "Falta fileBase64" }, 400);
  }
  if (fileBase64.length > MAX_BASE64_LENGTH) {
    return json({ error: "El archivo es demasiado grande (máx. ~12 MB)" }, 413);
  }

  const isPdf   = mimeType === "application/pdf";
  const isImage = (IMAGE_TYPES as readonly string[]).includes(mimeType);
  if (!isPdf && !isImage) {
    return json({ error: `Tipo de archivo no soportado: ${mimeType}` }, 422);
  }

  const documentBlock: Anthropic.ContentBlockParam = isPdf
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: fileBase64 } }
    : { type: "image",    source: { type: "base64", media_type: mimeType as "image/jpeg" | "image/png" | "image/webp", data: fileBase64 } };

  // Extracción con Claude (herramienta forzada → salida estructurada).
  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  let fields: Record<string, unknown>;
  try {
    const message = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 2048,
      system: [
        // Prefijo estable → cacheable; el documento (volátil) va después.
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      ],
      tools:       [EXTRACT_TOOL],
      tool_choice: { type: "tool", name: EXTRACT_TOOL.name },
      messages: [
        {
          role: "user",
          content: [
            documentBlock,
            { type: "text", text: "Extrae los datos de esta póliza y rellena el formulario." },
          ],
        },
      ],
    });

    const toolUse = message.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Claude no devolvió una extracción estructurada");
    }
    fields = toolUse.input as Record<string, unknown>;
  } catch (err) {
    const m = err instanceof Error ? err.message : String(err);
    console.error("Error extrayendo póliza:", m);
    return json({ error: `Error al extraer los datos: ${m}` }, 502);
  }

  return json({ fields: sanitize(fields), modelo: MODEL }, 200);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// Normaliza la salida del modelo a valores seguros para el cliente.
function sanitize(f: Record<string, unknown>) {
  const policyType = typeof f.policy_type === "string" && (POLICY_TYPES as readonly string[]).includes(f.policy_type)
    ? f.policy_type
    : null;
  const currency = typeof f.currency === "string" && (CURRENCIES as readonly string[]).includes(f.currency)
    ? f.currency
    : "EUR";

  return {
    insurer_name:    str(f.insurer_name),
    policy_type:     policyType,
    policy_number:   str(f.policy_number),
    start_date:      isoDate(f.start_date),
    end_date:        isoDate(f.end_date),
    premium_amount:  num(f.premium_amount),
    currency,
    coverage_amount: num(f.coverage_amount),
    coberturas:      Array.isArray(f.coberturas) ? f.coberturas : [],
    exclusiones:     Array.isArray(f.exclusiones) ? f.exclusiones : [],
    resumen:         typeof f.resumen === "string" ? f.resumen : "",
  };
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

// Parsea importes en formato europeo o anglosajón:
//   "21,08" → 21.08   "1.234,56" → 1234.56   "1,234.56" → 1234.56   "€ 450,00" → 450
function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;

  let s = v.trim().replace(/[^\d.,-]/g, "");   // quita moneda, espacios, etc.
  if (!s) return null;

  const lastComma = s.lastIndexOf(",");
  const lastDot   = s.lastIndexOf(".");
  if (lastComma > lastDot) {
    // La coma es el separador decimal (europeo): puntos = miles.
    s = s.replace(/\./g, "").replace(",", ".");
  } else {
    // El punto es el separador decimal (o no hay decimales): comas = miles.
    s = s.replace(/,/g, "");
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isoDate(v: unknown): string | null {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}
