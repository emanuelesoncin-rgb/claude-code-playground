-- Migration: claims (siniestros / reclamaciones)

CREATE TYPE claim_status AS ENUM ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'closed');

CREATE TABLE public.claims (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  policy_id       UUID NOT NULL REFERENCES public.policies(id) ON DELETE RESTRICT,
  status          claim_status NOT NULL DEFAULT 'draft',
  incident_date   DATE NOT NULL,
  description     TEXT NOT NULL,
  claimed_amount  NUMERIC(14, 2),
  approved_amount NUMERIC(14, 2),
  currency        CHAR(3) NOT NULL DEFAULT 'EUR',
  insurer_ref     TEXT,                           -- referencia interna de la aseguradora
  resolution_notes TEXT,
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER claims_updated_at
  BEFORE UPDATE ON public.claims
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_claims_user_id   ON public.claims(user_id);
CREATE INDEX idx_claims_policy_id ON public.claims(policy_id);
CREATE INDEX idx_claims_status    ON public.claims(status);
