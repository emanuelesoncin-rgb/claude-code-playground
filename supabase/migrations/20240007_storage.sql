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
