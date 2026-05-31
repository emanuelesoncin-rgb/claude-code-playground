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
