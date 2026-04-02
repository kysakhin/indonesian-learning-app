-- Reset all coursework content + user progress, but keep public.users rows.
-- Intended usage:
--   psql "$DATABASE_URL" -f supabase/scripts/reset_coursework.sql
--
-- Notes:
-- - We use DELETE (not TRUNCATE) because `public.users.last_lesson_id` has an FK to `public.lessons`,
--   and TRUNCATE ... CASCADE would also truncate `public.users` (which we explicitly do NOT want).
-- - This script resets sequences so new content starts at 1 again.
-- - `public.allowed_emails` is preserved.

begin;

-- 1) Detach users from lessons so we can delete lesson rows safely
update public.users
set
  total_xp = 0,
  current_streak = 0,
  longest_streak = 0,
  last_activity_date = null,
  last_lesson_id = null,
  updated_at = now();

-- 2) Clear user progress/attempt history
delete from public.user_question_attempts;
delete from public.user_lesson_progress;
delete from public.user_streak_history;

-- 3) Clear question-type detail tables (children of questions)
delete from public.mcq_options;
delete from public.fill_in_blank_data;
delete from public.typing_data;
delete from public.match_pairs_data;
delete from public.construct_sentence_word_bank;

-- 4) Clear core coursework tables (child -> parent order)
delete from public.questions;
delete from public.lessons;
delete from public.sections;
delete from public.levels;

-- 5) Reset sequences so IDs restart from 1
alter sequence if exists public.user_question_attempts_id_seq restart with 1;
alter sequence if exists public.listening_word_bank_id_seq restart with 1;
alter sequence if exists public.fill_in_blank_data_id_seq restart with 1;
alter sequence if exists public.pure_typing_data_id_seq restart with 1;
alter sequence if exists public.match_pairs_data_id_seq restart with 1;
alter sequence if exists public.mcq_options_id_seq restart with 1;
alter sequence if exists public.questions_id_seq restart with 1;
alter sequence if exists public.lessons_id_seq restart with 1;
alter sequence if exists public.sections_id_seq restart with 1;
alter sequence if exists public.levels_id_seq restart with 1;

commit;

