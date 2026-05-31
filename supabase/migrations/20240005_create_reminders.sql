-- Migration: reminders (recordatorios de vencimiento)

CREATE TYPE reminder_channel  AS ENUM ('email', 'push', 'sms');
CREATE TYPE reminder_status   AS ENUM ('pending', 'sent', 'failed', 'cancelled');
CREATE TYPE reminder_days_before AS ENUM ('60', '30', '7');

CREATE TABLE public.reminders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  policy_id       UUID NOT NULL REFERENCES public.policies(id) ON DELETE CASCADE,
  days_before     reminder_days_before NOT NULL,
  channel         reminder_channel NOT NULL DEFAULT 'email',
  status          reminder_status NOT NULL DEFAULT 'pending',
  scheduled_at    TIMESTAMPTZ NOT NULL,           -- cuándo debe enviarse
  sent_at         TIMESTAMPTZ,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Evita duplicados: un recordatorio por (póliza, días antes, canal)
  UNIQUE (policy_id, days_before, channel)
);

CREATE TRIGGER reminders_updated_at
  BEFORE UPDATE ON public.reminders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_reminders_user_id      ON public.reminders(user_id);
CREATE INDEX idx_reminders_scheduled_at ON public.reminders(scheduled_at) WHERE status = 'pending';

-- Función helper: genera los 3 reminders para una póliza nueva
CREATE OR REPLACE FUNCTION public.create_policy_reminders(p_policy_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user_id  UUID;
  v_end_date DATE;
  v_days     INT;
BEGIN
  SELECT user_id, end_date INTO v_user_id, v_end_date
    FROM public.policies WHERE id = p_policy_id;

  FOREACH v_days IN ARRAY ARRAY[60, 30, 7]
  LOOP
    INSERT INTO public.reminders (user_id, policy_id, days_before, scheduled_at)
    VALUES (
      v_user_id,
      p_policy_id,
      v_days::TEXT::reminder_days_before,
      (v_end_date - v_days) AT TIME ZONE 'UTC' + INTERVAL '9 hours'
    )
    ON CONFLICT (policy_id, days_before, channel) DO NOTHING;
  END LOOP;
END;
$$;

-- Trigger: crea reminders automáticamente al insertar una póliza activa
CREATE OR REPLACE FUNCTION public.trigger_create_policy_reminders()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'active' THEN
    PERFORM public.create_policy_reminders(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER policies_create_reminders
  AFTER INSERT ON public.policies
  FOR EACH ROW EXECUTE FUNCTION public.trigger_create_policy_reminders();
