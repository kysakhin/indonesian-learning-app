-- 2026-12-17: Log TTS calls so the tts-api can rate limit per admin
-- (Vercel runs separate instances, so an in-memory counter does not work).

BEGIN;

CREATE TABLE IF NOT EXISTS public.tts_requests (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tts_requests_user_created
  ON public.tts_requests (user_id, created_at DESC);

-- No policies: only the tts-api (service role) reads and writes this table.
ALTER TABLE public.tts_requests ENABLE ROW LEVEL SECURITY;

COMMIT;
