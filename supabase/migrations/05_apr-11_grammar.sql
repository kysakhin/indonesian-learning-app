-- ============================================================
-- Migration: Grammar Feature
-- Date: 2026-04-11
-- Description: Adds grammar topics, grammar questions (sharing
--   existing satellite tables via grammar_question_id), user
--   grammar progress, and suggested-topic tracking on users.
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Grammar Topics
-- ────────────────────────────────────────────────────────────
CREATE TABLE public.grammar_topics (
  id SERIAL PRIMARY KEY,
  name VARCHAR NOT NULL,
  explanation_html TEXT,            -- TipTap output, DOMPurify-sanitised before storage
  order_number INT NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ────────────────────────────────────────────────────────────
-- 2. Grammar Questions
-- ────────────────────────────────────────────────────────────
CREATE TABLE public.grammar_questions (
  id SERIAL PRIMARY KEY,
  grammar_topic_id INT NOT NULL REFERENCES public.grammar_topics(id) ON DELETE CASCADE,
  question_type VARCHAR NOT NULL
    CHECK (question_type IN ('mcq','fill_in_blank','construct_sentence','typing','match_pairs')),
  question_text TEXT NOT NULL DEFAULT '',
  order_number INT NOT NULL,
  points_full INT NOT NULL DEFAULT 10,
  -- image support (same as lesson questions)
  question_image_url TEXT,
  image_crop_data JSONB,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_grammar_questions_topic ON public.grammar_questions(grammar_topic_id, order_number);

-- ────────────────────────────────────────────────────────────
-- 3. Add grammar_question_id FK to existing satellite tables
--    Each satellite table may now belong to EITHER a lesson
--    question (question_id) or a grammar question
--    (grammar_question_id) — never both and never neither.
-- ────────────────────────────────────────────────────────────

-- mcq_options
ALTER TABLE public.mcq_options
  ADD COLUMN grammar_question_id INT REFERENCES public.grammar_questions(id) ON DELETE CASCADE;

ALTER TABLE public.mcq_options
  ADD CONSTRAINT mcq_options_question_xor
    CHECK (
      (question_id IS NOT NULL AND grammar_question_id IS NULL)
      OR
      (question_id IS NULL AND grammar_question_id IS NOT NULL)
    );

-- Make question_id nullable (was previously implicitly NOT NULL via FK)
ALTER TABLE public.mcq_options
  ALTER COLUMN question_id DROP NOT NULL;

-- fill_in_blank_data
ALTER TABLE public.fill_in_blank_data
  ADD COLUMN grammar_question_id INT REFERENCES public.grammar_questions(id) ON DELETE CASCADE;

ALTER TABLE public.fill_in_blank_data
  DROP CONSTRAINT IF EXISTS fill_in_blank_data_question_id_key; -- drop old unique (will re-add below)

ALTER TABLE public.fill_in_blank_data
  ALTER COLUMN question_id DROP NOT NULL;

ALTER TABLE public.fill_in_blank_data
  ADD CONSTRAINT fill_in_blank_data_question_xor
    CHECK (
      (question_id IS NOT NULL AND grammar_question_id IS NULL)
      OR
      (question_id IS NULL AND grammar_question_id IS NOT NULL)
    );

-- Unique constraint per grammar question (like existing question_id unique)
CREATE UNIQUE INDEX fill_in_blank_grammar_question_unique
  ON public.fill_in_blank_data(grammar_question_id)
  WHERE grammar_question_id IS NOT NULL;

-- construct_sentence_word_bank
ALTER TABLE public.construct_sentence_word_bank
  ADD COLUMN grammar_question_id INT REFERENCES public.grammar_questions(id) ON DELETE CASCADE;

ALTER TABLE public.construct_sentence_word_bank
  ALTER COLUMN question_id DROP NOT NULL;

ALTER TABLE public.construct_sentence_word_bank
  ADD CONSTRAINT construct_sentence_question_xor
    CHECK (
      (question_id IS NOT NULL AND grammar_question_id IS NULL)
      OR
      (question_id IS NULL AND grammar_question_id IS NOT NULL)
    );

-- match_pairs_data
ALTER TABLE public.match_pairs_data
  ADD COLUMN grammar_question_id INT REFERENCES public.grammar_questions(id) ON DELETE CASCADE;

ALTER TABLE public.match_pairs_data
  ALTER COLUMN question_id DROP NOT NULL;

ALTER TABLE public.match_pairs_data
  ADD CONSTRAINT match_pairs_question_xor
    CHECK (
      (question_id IS NOT NULL AND grammar_question_id IS NULL)
      OR
      (question_id IS NULL AND grammar_question_id IS NOT NULL)
    );

-- typing_data
ALTER TABLE public.typing_data
  ADD COLUMN grammar_question_id INT REFERENCES public.grammar_questions(id) ON DELETE CASCADE;

ALTER TABLE public.typing_data
  DROP CONSTRAINT IF EXISTS typing_data_question_id_key; -- drop old unique

ALTER TABLE public.typing_data
  ALTER COLUMN question_id DROP NOT NULL;

ALTER TABLE public.typing_data
  ADD CONSTRAINT typing_data_question_xor
    CHECK (
      (question_id IS NOT NULL AND grammar_question_id IS NULL)
      OR
      (question_id IS NULL AND grammar_question_id IS NOT NULL)
    );

CREATE UNIQUE INDEX typing_data_grammar_question_unique
  ON public.typing_data(grammar_question_id)
  WHERE grammar_question_id IS NOT NULL;

-- ────────────────────────────────────────────────────────────
-- 4. User Grammar Progress
-- ────────────────────────────────────────────────────────────
CREATE TABLE public.user_grammar_progress (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  grammar_topic_id INT NOT NULL REFERENCES public.grammar_topics(id) ON DELETE CASCADE,
  status VARCHAR DEFAULT 'not_started'
    CHECK (status IN ('not_started','in_progress','completed')),
  xp_earned INT DEFAULT 0,
  completed_at TIMESTAMP WITHOUT TIME ZONE,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, grammar_topic_id)
);

CREATE INDEX idx_user_grammar_progress ON public.user_grammar_progress(user_id, status);

-- ────────────────────────────────────────────────────────────
-- 5. Add last_grammar_topic_id to users
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.users
  ADD COLUMN last_grammar_topic_id INT
    REFERENCES public.grammar_topics(id) ON DELETE SET NULL;
