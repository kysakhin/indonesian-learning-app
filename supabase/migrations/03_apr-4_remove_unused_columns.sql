-- Migrations v1;
-- 2026-04-04: remove unused audio/text columns and enforce question text presence.

BEGIN;

-- 1) Question-level audio is no longer used anywhere.
ALTER TABLE public.questions
  DROP COLUMN IF EXISTS question_audio_url;

-- 2) Typing prompts are stored in questions.question_text.
ALTER TABLE public.typing_data
  DROP COLUMN IF EXISTS dutch_text,
  DROP COLUMN IF EXISTS dutch_audio_url;

-- 3) Match-pairs uses Indonesian-side audio only.
ALTER TABLE public.match_pairs_data
  DROP COLUMN IF EXISTS dutch_audio_url;

-- 4) Ensure prompt text is always present at DB level.
UPDATE public.questions
SET question_text = ''
WHERE question_text IS NULL;

ALTER TABLE public.questions
  ALTER COLUMN question_text SET NOT NULL,
  ALTER COLUMN question_text SET DEFAULT '';

COMMIT;
