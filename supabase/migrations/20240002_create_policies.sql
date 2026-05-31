-- Migration: policies (pólizas de seguro)

CREATE TYPE policy_status AS ENUM ('active', 'expired', 'cancelled', 'pending');
CREATE TYPE policy_type   AS ENUM ('auto', 'home', 'life', 'health', 'travel', 'other');

CREATE TABLE public.policies (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  policy_type    policy_type NOT NULL,
  insurer_name   TEXT NOT NULL,
  policy_number  TEXT NOT NULL,
  status         policy_status NOT NULL DEFAULT 'active',
  start_date     DATE NOT NULL,
  end_date       DATE NOT NULL,
  premium_amount NUMERIC(12, 2),
  currency       CHAR(3) NOT NULL DEFAULT 'EUR',
  coverage_amount NUMERIC(14, 2),
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT policies_end_after_start CHECK (end_date > start_date)
);

CREATE TRIGGER policies_updated_at
  BEFORE UPDATE ON public.policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_policies_user_id  ON public.policies(user_id);
CREATE INDEX idx_policies_end_date ON public.policies(end_date);  -- para reminders
CREATE INDEX idx_policies_status   ON public.policies(status);
