-- 2026-04-20: Public question-audio bucket + authenticated admin uploads from the CMS
-- (mirrors the pattern used for the images bucket in migration 04).

BEGIN;

INSERT INTO storage.buckets (id, name, public)
VALUES ('question-audio', 'question-audio', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY IF NOT EXISTS "Public read access for question-audio"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'question-audio');

CREATE POLICY IF NOT EXISTS "Authenticated upload question-audio"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'question-audio'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY IF NOT EXISTS "Authenticated update question-audio"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'question-audio'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY IF NOT EXISTS "Authenticated delete question-audio"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'question-audio'
    AND auth.role() = 'authenticated'
  );

COMMIT;
