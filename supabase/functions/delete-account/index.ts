/**
 * Edge Function: delete-account  (RGPD — derecho al olvido)
 *
 * Elimina de forma permanente la cuenta del usuario autenticado y todos sus datos.
 * Flujo:
 *   1. Identifica al usuario desde su JWT (cliente con la Authorization del usuario).
 *   2. Con service_role:
 *        a. Borra sus ficheros del bucket privado (Storage no cascadea por FK).
 *        b. Borra el usuario de auth.users → CASCADE elimina public.users y, a su
 *           vez, policies / claims / documents / reminders (FK ON DELETE CASCADE).
 *   3. Devuelve { deleted: true }.
 *
 * Requiere el secret SUPABASE_SERVICE_ROLE_KEY (lo inyecta Supabase por defecto).
 * Deploy:  supabase functions deploy delete-account
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL      = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const BUCKET = "policy-documents";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST")    return json({ error: "Method Not Allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "No autenticado" }, 401);

  // Identifica al usuario a partir de su propio JWT.
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Sesión inválida" }, 401);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // 1. Borrar ficheros del usuario en Storage (estructura: {user_id}/{policy_id}/{file}).
  try {
    await deleteUserStorage(admin, user.id);
  } catch (err) {
    // No bloquea el borrado de la cuenta; se registra para limpieza posterior.
    console.error("Error borrando Storage del usuario:", err instanceof Error ? err.message : err);
  }

  // 2. Borrar el usuario de auth → CASCADE elimina todos sus datos en public.*
  const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
  if (delErr) {
    console.error("Error borrando usuario:", delErr.message);
    return json({ error: "No se pudo eliminar la cuenta" }, 500);
  }

  return json({ deleted: true }, 200);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// deno-lint-ignore no-explicit-any
async function deleteUserStorage(admin: any, userId: string): Promise<void> {
  // Lista las carpetas de pólizas dentro de {userId}/ y recoge todos los ficheros.
  const { data: folders, error } = await admin.storage.from(BUCKET).list(userId, { limit: 1000 });
  if (error || !folders) return;

  const paths: string[] = [];
  for (const entry of folders) {
    // entry.id === null → es una "carpeta" (prefijo); listamos su contenido.
    if (entry.id === null) {
      const { data: files } = await admin.storage
        .from(BUCKET)
        .list(`${userId}/${entry.name}`, { limit: 1000 });
      for (const f of files ?? []) paths.push(`${userId}/${entry.name}/${f.name}`);
    } else {
      paths.push(`${userId}/${entry.name}`);
    }
  }

  if (paths.length > 0) {
    await admin.storage.from(BUCKET).remove(paths);
  }
}
