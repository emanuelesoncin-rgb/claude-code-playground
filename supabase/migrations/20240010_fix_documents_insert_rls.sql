-- Migration: realinea la política RLS de INSERT en public.documents.
--
-- Síntoma: "new row violates row-level security policy" al adjuntar un documento
-- desde un siniestro. Causa: la política desplegada estaba desincronizada con el
-- repo (una versión antigua comprobaba la propiedad vía policy_id, lo que rechaza
-- inserts válidos). El criterio correcto es únicamente que el documento pertenezca
-- al usuario autenticado, con independencia de policy_id (los documentos de
-- siniestros se vinculan de forma indirecta por policy_id; no hay claim_id).

DROP POLICY IF EXISTS "documents: insert own" ON public.documents;

CREATE POLICY "documents: insert own"
  ON public.documents FOR INSERT
  WITH CHECK (auth.uid() = user_id);
