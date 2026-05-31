-- Migration: crea el bucket de Storage `policy-documents`.
--
-- La migración 20240007_storage.sql definió las políticas RLS sobre
-- storage.objects pero NO el bucket (asumía creación manual). Sin el bucket,
-- todo upload falla con "Bucket not found". Esto lo crea de forma idempotente.
--
-- Privado (public = false): el acceso se hace siempre por signed URLs / RLS.

INSERT INTO storage.buckets (id, name, public)
VALUES ('policy-documents', 'policy-documents', false)
ON CONFLICT (id) DO NOTHING;
