-- Migration 04
-- 2026-04-04: Add optional image support for MCQ options, fill-in-blank questions,
--             and match-pairs (Indonesian side).
--             Also creates a dedicated 'images' storage bucket.

BEGIN;

-- ============================================================
-- 1) MCQ OPTIONS — optional image per option
-- ============================================================
ALTER TABLE public.mcq_options
  ADD COLUMN IF NOT EXISTS option_image_url TEXT,
  ADD COLUMN IF NOT EXISTS image_crop_data  JSONB;

-- ============================================================
-- 2) FILL-IN-BLANK — question-level image (visual hint/clue)
--    We add this on the questions table so any question type
--    *could* use it, but we only populate it for fill_in_blank.
-- ============================================================
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS question_image_url TEXT,
  ADD COLUMN IF NOT EXISTS image_crop_data    JSONB;

-- ============================================================
-- 3) MATCH PAIRS — image for the Indonesian word only
-- ============================================================
ALTER TABLE public.match_pairs_data
  ADD COLUMN IF NOT EXISTS indonesian_image_url TEXT,
  ADD COLUMN IF NOT EXISTS image_crop_data      JSONB;

-- ============================================================
-- 4) Create 'images' storage bucket (public, separate from TTS audio)
--    NOTE: Supabase storage bucket creation is typically done via
--    the Dashboard or the Storage API, not raw SQL. This INSERT
--    works when executed as a superuser / service-role migration.
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to the images bucket
CREATE POLICY IF NOT EXISTS "Public read access for images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'images');

-- Allow authenticated users (admins) to upload/update/delete images
CREATE POLICY IF NOT EXISTS "Admin upload images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'images'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY IF NOT EXISTS "Admin update images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'images'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY IF NOT EXISTS "Admin delete images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'images'
    AND auth.role() = 'authenticated'
  );

COMMIT;
