-- Seed: datos de demo (solo para desarrollo local)
-- NO ejecutar en producción.

-- Usuario de prueba (el auth.users lo crea Supabase Auth; aquí solo el perfil)
-- Primero crea el usuario en http://localhost:54323 (Studio) o con supabase auth create-user,
-- luego sustituye el UUID aquí.

DO $$
DECLARE
  v_user_id  UUID := '00000000-0000-0000-0000-000000000001';
  v_policy_id UUID;
BEGIN
  INSERT INTO public.users (id, full_name, email, gdpr_consent, gdpr_consent_at)
  VALUES (v_user_id, 'Ana García', 'ana@ejemplo.com', TRUE, NOW())
  ON CONFLICT (id) DO NOTHING;

  -- Póliza activa que vence en 45 días (recibirá reminders de 30 y 7 días)
  INSERT INTO public.policies (
    id, user_id, policy_type, insurer_name, policy_number,
    status, start_date, end_date, premium_amount, currency
  )
  VALUES (
    gen_random_uuid(), v_user_id, 'auto', 'Mapfre', 'AUTO-2024-001',
    'active',
    CURRENT_DATE - INTERVAL '320 days',
    CURRENT_DATE + INTERVAL '45 days',
    450.00, 'EUR'
  )
  RETURNING id INTO v_policy_id;

  -- El trigger policies_create_reminders habrá creado los reminders automáticamente.
END $$;
