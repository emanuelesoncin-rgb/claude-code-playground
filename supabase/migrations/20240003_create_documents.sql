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
