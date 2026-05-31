/**
 * Edge Function: send-reminders
 *
 * Envía recordatorios de vencimiento de pólizas a los 60, 30 y 7 días.
 * Se invoca vía pg_cron o Supabase Scheduler: cada día a las 09:00 UTC.
 *
 * Configurar en Supabase Dashboard → Database → Extensions → pg_cron:
 *   SELECT cron.schedule('send-reminders', '0 9 * * *',
 *     $$SELECT net.http_post(
 *       url := 'https://<project>.supabase.co/functions/v1/send-reminders',
 *       headers := '{"Authorization":"Bearer <SERVICE_ROLE_KEY>"}'::jsonb
 *     )$$
 *   );
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL        = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY      = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL          = Deno.env.get("FROM_EMAIL") ?? "noreply@segurosmart.app";

// service_role bypasses RLS — correcto para jobs de sistema
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

interface ReminderRow {
  id: string;
  days_before: "60" | "30" | "7";
  channel: "email" | "push" | "sms";
  user_id: string;
  policy_id: string;
  users: { full_name: string; email: string } | null;
  policies: { insurer_name: string; policy_number: string; end_date: string; policy_type: string } | null;
}

Deno.serve(async (req) => {
  // Solo aceptar POST desde pg_cron / llamadas autorizadas
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const now = new Date();
  // Ventana: reminders con scheduled_at entre ahora y +25h (cubre desfases de cron)
  const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  const { data: reminders, error } = await supabase
    .from("reminders")
    .select(`
      id, days_before, channel, user_id, policy_id,
      users ( full_name, email ),
      policies ( insurer_name, policy_number, end_date, policy_type )
    `)
    .eq("status", "pending")
    .lte("scheduled_at", windowEnd.toISOString())
    .lte("scheduled_at", now.toISOString()) // ya pasó la hora programada
    .returns<ReminderRow[]>();

  if (error) {
    console.error("Error fetching reminders:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  if (!reminders || reminders.length === 0) {
    return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
  }

  const results = await Promise.allSettled(
    reminders.map((reminder) => processReminder(reminder))
  );

  const sent   = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;

  console.log(`Reminders — sent: ${sent}, failed: ${failed}`);
  return new Response(JSON.stringify({ sent, failed }), { status: 200 });
});

async function processReminder(reminder: ReminderRow): Promise<void> {
  try {
    if (reminder.channel === "email") {
      await sendEmail(reminder);
    }
    // Añadir handlers para push/sms aquí en el futuro

    await supabase
      .from("reminders")
      .update({ status: "sent", sent_at: new Date().toISOString() })
      .eq("id", reminder.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await supabase
      .from("reminders")
      .update({ status: "failed", error_message: message })
      .eq("id", reminder.id);
    throw err;
  }
}

async function sendEmail(reminder: ReminderRow): Promise<void> {
  const user   = reminder.users;
  const policy = reminder.policies;

  if (!user?.email || !policy) {
    throw new Error(`Missing user/policy data for reminder ${reminder.id}`);
  }

  const daysLabel = reminder.days_before;
  const endDate   = new Date(policy.end_date).toLocaleDateString("es-ES", {
    year: "numeric", month: "long", day: "numeric",
  });

  const subject = `Tu póliza de ${policy.insurer_name} vence en ${daysLabel} días`;
  const html    = buildEmailHtml({
    name:         user.full_name,
    insurer:      policy.insurer_name,
    policyNumber: policy.policy_number,
    policyType:   policy.policy_type,
    endDate,
    daysBefore:   daysLabel,
  });

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from:    FROM_EMAIL,
      to:      [user.email],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend API error ${res.status}: ${body}`);
  }
}

interface EmailParams {
  name: string;
  insurer: string;
  policyNumber: string;
  policyType: string;
  endDate: string;
  daysBefore: string;
}

function buildEmailHtml(p: EmailParams): string {
  const urgencyColor = p.daysBefore === "7" ? "#dc2626" : p.daysBefore === "30" ? "#d97706" : "#2563eb";
  const urgencyLabel = p.daysBefore === "7" ? "¡Urgente!" : p.daysBefore === "30" ? "Atención" : "Aviso";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${urgencyLabel}: Póliza próxima a vencer</title>
</head>
<body style="font-family:sans-serif;background:#f9fafb;padding:24px;margin:0;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
    <div style="background:${urgencyColor};padding:20px 24px;">
      <h1 style="color:#fff;margin:0;font-size:20px;">SeguroSmart — ${urgencyLabel}</h1>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px;">Hola, <strong>${p.name}</strong>:</p>
      <p style="margin:0 0 16px;">
        Tu póliza de <strong>${p.insurer}</strong> vence en
        <strong style="color:${urgencyColor};">${p.daysBefore} días</strong>
        (${p.endDate}).
      </p>
      <table style="border-collapse:collapse;width:100%;margin-bottom:24px;">
        <tr><td style="padding:8px;border:1px solid #e5e7eb;color:#6b7280;">Aseguradora</td><td style="padding:8px;border:1px solid #e5e7eb;">${p.insurer}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;color:#6b7280;">Número de póliza</td><td style="padding:8px;border:1px solid #e5e7eb;">${p.policyNumber}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;color:#6b7280;">Tipo</td><td style="padding:8px;border:1px solid #e5e7eb;">${p.policyType}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;color:#6b7280;">Fecha de vencimiento</td><td style="padding:8px;border:1px solid #e5e7eb;color:${urgencyColor};font-weight:bold;">${p.endDate}</td></tr>
      </table>
      <a href="https://segurosmart.app/policies"
         style="display:inline-block;background:${urgencyColor};color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold;">
        Ver mi póliza
      </a>
      <hr style="margin:24px 0;border:none;border-top:1px solid #e5e7eb;">
      <p style="font-size:12px;color:#9ca3af;margin:0;">
        Recibes este email porque tienes activados los recordatorios en SeguroSmart.
        Puedes <a href="https://segurosmart.app/settings/notifications" style="color:#9ca3af;">gestionar tus preferencias</a>
        o <a href="https://segurosmart.app/unsubscribe?uid=${p.policyNumber}" style="color:#9ca3af;">darte de baja</a>.
        <br><br>
        SeguroSmart · conforme con RGPD · <a href="https://segurosmart.app/privacy" style="color:#9ca3af;">Política de privacidad</a>
      </p>
    </div>
  </div>
</body>
</html>`;
}
