-- ============================================================
-- SeguroSmart — migraciones combinadas (generado para pegar en
-- el SQL Editor del Dashboard de Supabase). Ejecutar UNA vez.
-- Orden: 20240001 .. 20240008
-- ============================================================


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240001_create_users.sql
-- ╚══════════════════════════════════════════════════════════
-- Migration: users
-- Extiende auth.users de Supabase con datos de perfil GDPR-compliant.
-- Los datos sensibles (teléfono, dirección) se almacenan encriptados mediante pgcrypto.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.users (
  id             UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name      TEXT NOT NULL,
  email          TEXT NOT NULL,
  phone          TEXT,                          -- cifrado en capa de aplicación
  date_of_birth  DATE,
  address        TEXT,                          -- cifrado en capa de aplicación
  gdpr_consent   BOOLEAN NOT NULL DEFAULT FALSE,
  gdpr_consent_at TIMESTAMPTZ,
  data_deletion_requested_at TIMESTAMPTZ,       -- derecho al olvido
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger: actualiza updated_at automáticamente
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Índice para búsquedas por email
CREATE INDEX idx_users_email ON public.users(email);


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240002_create_policies.sql
-- ╚══════════════════════════════════════════════════════════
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


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240003_create_documents.sql
-- ╚══════════════════════════════════════════════════════════
-- Migration: documents (documentos adjuntos a pólizas)

CREATE TYPE document_type AS ENUM ('policy_contract', 'receipt', 'certificate', 'claim_form', 'id_document', 'other');

CREATE TABLE public.documents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  policy_id      UUID REFERENCES public.policies(id) ON DELETE SET NULL,
  document_type  document_type NOT NULL DEFAULT 'other',
  file_name      TEXT NOT NULL,
  -- storage_path apunta al objeto en el bucket privado (nunca una URL pública)
  storage_path   TEXT NOT NULL,
  mime_type      TEXT,
  file_size_bytes BIGINT,
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_documents_user_id   ON public.documents(user_id);
CREATE INDEX idx_documents_policy_id ON public.documents(policy_id);


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240004_create_claims.sql
-- ╚══════════════════════════════════════════════════════════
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


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240005_create_reminders.sql
-- ╚══════════════════════════════════════════════════════════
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


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240006_rls_policies.sql
-- ╚══════════════════════════════════════════════════════════
-- Migration: Row Level Security — todas las tablas
-- Principio: el usuario solo puede ver y modificar sus propios datos.
-- Las Edge Functions usan service_role y saltan RLS intencionalmente.

-- ─────────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users: select own"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "users: insert own"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "users: update own"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- No DELETE directo: el borrado de cuenta pasa por la Edge Function de GDPR
-- que primero anonimiza los datos antes de eliminar.


-- ─────────────────────────────────────────────
-- POLICIES
-- ─────────────────────────────────────────────
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "policies: select own"
  ON public.policies FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "policies: insert own"
  ON public.policies FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "policies: update own"
  ON public.policies FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "policies: delete own"
  ON public.policies FOR DELETE
  USING (auth.uid() = user_id);


-- ─────────────────────────────────────────────
-- DOCUMENTS
-- ─────────────────────────────────────────────
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "documents: select own"
  ON public.documents FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "documents: insert own"
  ON public.documents FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "documents: update own"
  ON public.documents FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "documents: delete own"
  ON public.documents FOR DELETE
  USING (auth.uid() = user_id);


-- ─────────────────────────────────────────────
-- CLAIMS
-- ─────────────────────────────────────────────
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "claims: select own"
  ON public.claims FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "claims: insert own"
  ON public.claims FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "claims: update own"
  ON public.claims FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "claims: delete own"
  ON public.claims FOR DELETE
  USING (auth.uid() = user_id);


-- ─────────────────────────────────────────────
-- REMINDERS
-- ─────────────────────────────────────────────
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

-- Los usuarios solo leen sus reminders; no los crean ni modifican directamente
-- (se generan automáticamente via trigger y se envían via Edge Function)
CREATE POLICY "reminders: select own"
  ON public.reminders FOR SELECT
  USING (auth.uid() = user_id);

-- Permite al usuario cancelar un reminder (p.ej. opt-out de notificaciones)
CREATE POLICY "reminders: update own status"
  ON public.reminders FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND status = 'cancelled');


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240007_storage.sql
-- ╚══════════════════════════════════════════════════════════
-- Migration: Storage buckets y políticas de acceso
-- Requiere que el bucket exista en el dashboard o via CLI antes de ejecutar.
-- Estructura de paths: {user_id}/{policy_id}/{uuid}.{ext}

-- ─────────────────────────────────────────────
-- Bucket: policy-documents (privado, no público)
-- ─────────────────────────────────────────────
-- Crear via CLI: supabase storage create policy-documents --no-public
-- O en el dashboard: Storage > New bucket > "policy-documents", Public: OFF

-- Política: SELECT — el usuario solo descarga sus propios archivos
CREATE POLICY "storage: select own documents"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'policy-documents'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

-- Política: INSERT — el usuario solo sube a su propia carpeta
CREATE POLICY "storage: insert own documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'policy-documents'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
    -- Limita tipos MIME permitidos (PDFs e imágenes)
    AND (
      LOWER(storage.extension(name)) IN ('pdf', 'jpg', 'jpeg', 'png', 'webp')
    )
  );

-- Política: UPDATE — el usuario puede renombrar/mover sus propios archivos
CREATE POLICY "storage: update own documents"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'policy-documents'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'policy-documents'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

-- Política: DELETE — el usuario puede eliminar sus propios archivos
CREATE POLICY "storage: delete own documents"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'policy-documents'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );


-- ╔══════════════════════════════════════════════════════════
-- ║ 20240008_add_policy_coverages.sql
-- ╚══════════════════════════════════════════════════════════
-- Migration: análisis inteligente de pólizas (coberturas extraídas por IA)
--
-- Guarda el resultado del análisis de la Edge Function `analyze-policy`,
-- que envía el PDF/imagen de la póliza a Claude para extraer coberturas,
-- exclusiones, límites/franquicias y la fecha de vencimiento.

ALTER TABLE public.policies
  -- Estructura del JSONB (ver types/database.ts → PolicyCoverages):
  --   { coberturas, exclusiones, limites_franquicias, fecha_vencimiento,
  --     resumen, analizado_en, modelo, documento_id }
  ADD COLUMN coverages JSONB;

COMMENT ON COLUMN public.policies.coverages IS
  'Análisis IA de la póliza (coberturas, exclusiones, límites, vencimiento). NULL hasta analizar.';

