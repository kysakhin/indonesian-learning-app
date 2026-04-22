-- ============================================================
-- Migration: App access entitlements (UAM)
-- Date: 2026-04-19
-- Extends allowed_emails with trials/expiry/revoke, tightens RLS,
-- adds get_my_app_access() for mobile, updates handle_new_user.
-- ============================================================

-- Ensure helper exists (may already exist from manual / older dumps)
-- CREATE OR REPLACE FUNCTION public.is_admin_user()
-- RETURNS boolean
-- LANGUAGE sql
-- STABLE
-- SECURITY DEFINER
-- SET search_path = public
-- AS $$
--   SELECT EXISTS (
--     SELECT 1
--     FROM public.users
--     WHERE users.id = auth.uid()
--       AND users.is_admin = true
--   );
-- $$;

-- ─── Columns on allowed_emails ───────────────────────────────

ALTER TABLE public.allowed_emails
  ADD COLUMN IF NOT EXISTS access_starts_at timestamptz;

UPDATE public.allowed_emails
SET access_starts_at = COALESCE(added_at::timestamptz, '1970-01-01'::timestamptz)
WHERE access_starts_at IS NULL;

ALTER TABLE public.allowed_emails
  ALTER COLUMN access_starts_at SET DEFAULT now(),
  ALTER COLUMN access_starts_at SET NOT NULL;

ALTER TABLE public.allowed_emails
  ADD COLUMN IF NOT EXISTS access_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_trial boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

ALTER TABLE public.allowed_emails
  DROP CONSTRAINT IF EXISTS allowed_emails_access_window_chk;

ALTER TABLE public.allowed_emails
  ADD CONSTRAINT allowed_emails_access_window_chk
  CHECK (access_ends_at IS NULL OR access_ends_at >= access_starts_at);

-- ─── Normalize email (lowercase, trim) ─────────────────────────

CREATE OR REPLACE FUNCTION public.allowed_emails_normalize_email()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  IF NEW.email = '' THEN
    RAISE EXCEPTION 'Email cannot be empty';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS allowed_emails_normalize_email_trg ON public.allowed_emails;

CREATE TRIGGER allowed_emails_normalize_email_trg
  BEFORE INSERT OR UPDATE OF email ON public.allowed_emails
  FOR EACH ROW
  EXECUTE FUNCTION public.allowed_emails_normalize_email();

UPDATE public.allowed_emails SET email = lower(trim(email));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  norm_email text;
BEGIN
  norm_email := lower(trim(NEW.email));

  IF NOT EXISTS (
    SELECT 1
    FROM public.allowed_emails ae
    WHERE ae.email = norm_email
      AND ae.revoked_at IS NULL
      AND now() >= ae.access_starts_at
      AND (ae.access_ends_at IS NULL OR now() < ae.access_ends_at)
  ) THEN
    RAISE EXCEPTION 'Email % is not authorized to register', NEW.email;
  END IF;

  INSERT INTO public.users (id, email, name, whitelisted_email)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    norm_email
  );

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_app_access()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  norm_email text;
  r public.allowed_emails%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'not_authenticated',
      'is_trial', false,
      'access_ends_at', NULL
    );
  END IF;

  SELECT lower(trim(u.email)) INTO norm_email
  FROM public.users u
  WHERE u.id = auth.uid();

  IF norm_email IS NULL OR norm_email = '' THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'no_profile',
      'is_trial', false,
      'access_ends_at', NULL
    );
  END IF;

  SELECT * INTO r
  FROM public.allowed_emails ae
  WHERE ae.email = norm_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'not_whitelisted',
      'is_trial', false,
      'access_ends_at', NULL
    );
  END IF;

  IF r.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'revoked',
      'is_trial', r.is_trial,
      'access_ends_at', r.access_ends_at
    );
  END IF;

  IF now() < r.access_starts_at THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'not_started',
      'is_trial', r.is_trial,
      'access_ends_at', r.access_ends_at,
      'access_starts_at', r.access_starts_at
    );
  END IF;

  IF r.access_ends_at IS NOT NULL AND now() >= r.access_ends_at THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'expired',
      'is_trial', r.is_trial,
      'access_ends_at', r.access_ends_at
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'is_trial', r.is_trial,
    'access_ends_at', r.access_ends_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_app_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_app_access() TO authenticated;

ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for all users" ON public.allowed_emails;
DROP POLICY IF EXISTS "allowed_emails_select_admins" ON public.allowed_emails;
DROP POLICY IF EXISTS "allowed_emails_insert_admins" ON public.allowed_emails;
DROP POLICY IF EXISTS "allowed_emails_update_admins" ON public.allowed_emails;
DROP POLICY IF EXISTS "allowed_emails_delete_admins" ON public.allowed_emails;

CREATE POLICY "allowed_emails_select_admins"
  ON public.allowed_emails
  FOR SELECT
  USING (public.is_admin_user());

CREATE POLICY "allowed_emails_insert_admins"
  ON public.allowed_emails
  FOR INSERT
  WITH CHECK (public.is_admin_user());

CREATE POLICY "allowed_emails_update_admins"
  ON public.allowed_emails
  FOR UPDATE
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

CREATE POLICY "allowed_emails_delete_admins"
  ON public.allowed_emails
  FOR DELETE
  USING (public.is_admin_user());
