-- reset_user_progress.sql
-- Erases all learning progress for a single user.
-- Replace the value below with the real user UUID before running.

\set target_user_id '00000000-0000-0000-0000-000000000000'

BEGIN;

-- 1. Per-question attempt history
DELETE FROM public.user_question_attempts
WHERE user_id = :'target_user_id';

-- 2. Lesson progress
DELETE FROM public.user_lesson_progress
WHERE user_id = :'target_user_id';

-- 3. Grammar progress
DELETE FROM public.user_grammar_progress
WHERE user_id = :'target_user_id';

-- 4. Streak history
DELETE FROM public.user_streak_history
WHERE user_id = :'target_user_id';

-- 5. Reset gamification counters and "last visited" pointers on the user row
UPDATE public.users
SET
    total_xp            = 0,
    current_streak      = 0,
    longest_streak      = 0,
    last_activity_date  = NULL,
    last_lesson_id      = NULL,
    last_grammar_topic_id = NULL,
    updated_at          = NOW()
WHERE id = :'target_user_id';

COMMIT;
