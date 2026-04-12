-- ============================================================
-- Migration: Grammar Schema Fixes
-- Date: 2026-04-12
-- Description: Fixes data integrity gaps and missing RLS
--   from the grammar migration (05_apr-11).
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- Fix 1: Restore lesson-side one-to-one uniqueness on
-- fill_in_blank_data.question_id
--
-- The original UNIQUE(question_id) was dropped in 05 to allow
-- NULLs, but a partial unique index was only added for the
-- grammar side. This restores the lesson-side constraint.
-- ────────────────────────────────────────────────────────────

CREATE UNIQUE INDEX fill_in_blank_lesson_question_unique
  ON public.fill_in_blank_data(question_id)
  WHERE question_id IS NOT NULL;

-- ────────────────────────────────────────────────────────────
-- Fix 2: Add grammar-side ordering/position uniqueness to
-- satellite tables. The existing unique constraints only
-- cover question_id-based keys (which are NULL for grammar
-- rows), leaving grammar_question_id rows unprotected.
-- ────────────────────────────────────────────────────────────

-- mcq_options: one order_number per grammar question
CREATE UNIQUE INDEX mcq_options_grammar_question_order_unique
  ON public.mcq_options(grammar_question_id, order_number)
  WHERE grammar_question_id IS NOT NULL;

-- construct_sentence_word_bank: one correct_position per grammar question
CREATE UNIQUE INDEX construct_sentence_grammar_question_position_unique
  ON public.construct_sentence_word_bank(grammar_question_id, correct_position)
  WHERE grammar_question_id IS NOT NULL;

-- match_pairs_data: one pair_number per grammar question
CREATE UNIQUE INDEX match_pairs_grammar_question_pair_unique
  ON public.match_pairs_data(grammar_question_id, pair_number)
  WHERE grammar_question_id IS NOT NULL;

-- typing_data grammar-side uniqueness already exists from 05

-- ────────────────────────────────────────────────────────────
-- Fix 3: Enable RLS and add policies for grammar_topics
-- and user_grammar_progress (missed in 05)
-- ────────────────────────────────────────────────────────────

-- grammar_topics: public read, admin write
ALTER TABLE public.grammar_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read grammar_topics"
  ON public.grammar_topics
  FOR SELECT
  USING (true);

CREATE POLICY "Admins manage grammar_topics"
  ON public.grammar_topics
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- user_grammar_progress: users manage their own, admins read all
ALTER TABLE public.user_grammar_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their grammar progress"
  ON public.user_grammar_progress
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can read all grammar progress"
  ON public.user_grammar_progress
  FOR SELECT
  USING (public.is_admin_user());
