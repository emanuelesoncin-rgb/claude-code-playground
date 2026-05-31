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
