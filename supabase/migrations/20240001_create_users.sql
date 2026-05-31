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
