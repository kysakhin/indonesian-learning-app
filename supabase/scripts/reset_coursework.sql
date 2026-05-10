-- Reset all coursework content + user progress, but keep public.users rows.
-- Intended usage:
--   psql "$DATABASE_URL" -f supabase/scripts/reset_coursework.sql
--
-- Notes:
-- - We use DELETE (not TRUNCATE) because `public.users.last_lesson_id` and
--   `public.users.last_grammar_topic_id` point into coursework content,
--   and TRUNCATE ... CASCADE would also truncate `public.users` (which we explicitly do NOT want).
-- - This script resets sequences so new content starts at 1 again.
-- - `public.allowed_emails` is preserved.
-- - `public.users` rows are preserved, but student progress fields are reset.

begin;

-- 1) Detach users from coursework so we can delete lesson/grammar rows safely.
update public.users
set
  total_xp = 0,
  current_streak = 0,
  longest_streak = 0,
  last_activity_date = null,
  last_lesson_id = null,
  last_grammar_topic_id = null,
  updated_at = now();

-- 2) Clear user progress/attempt history
delete from public.user_question_attempts;
delete from public.user_lesson_progress;
delete from public.user_grammar_progress;
delete from public.user_streak_history;
delete from public.user_weekly_leaderboard_scores;

do $$
begin
  if to_regclass('public.user_lesson_attempts') is not null then
    delete from public.user_lesson_attempts;
  end if;
end $$;

-- 3) Clear question-type detail tables.
-- These tables can belong to either lesson questions or grammar questions.
delete from public.mcq_options;
delete from public.fill_in_blank_data;
delete from public.typing_data;
delete from public.match_pairs_data;
delete from public.construct_sentence_word_bank;

-- 4) Clear core coursework tables (child -> parent order)
delete from public.questions;
delete from public.grammar_questions;
delete from public.lessons;
delete from public.grammar_topics;
delete from public.sections;
delete from public.levels;

-- 5) Reset sequences so IDs restart from 1
alter sequence if exists public.user_question_attempts_id_seq restart with 1;
alter sequence if exists public.user_lesson_attempts_id_seq restart with 1;
alter sequence if exists public.listening_word_bank_id_seq restart with 1;
alter sequence if exists public.fill_in_blank_data_id_seq restart with 1;
alter sequence if exists public.pure_typing_data_id_seq restart with 1;
alter sequence if exists public.match_pairs_data_id_seq restart with 1;
alter sequence if exists public.mcq_options_id_seq restart with 1;
alter sequence if exists public.questions_id_seq restart with 1;
alter sequence if exists public.grammar_questions_id_seq restart with 1;
alter sequence if exists public.lessons_id_seq restart with 1;
alter sequence if exists public.grammar_topics_id_seq restart with 1;
alter sequence if exists public.sections_id_seq restart with 1;
alter sequence if exists public.levels_id_seq restart with 1;

commit;
