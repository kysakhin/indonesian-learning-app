-- ============================================================
-- Migration: Admin student performance stats
-- Date: 2026-05-07
-- Adds lesson completion attempt logging and expands get_admin_stats().
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_lesson_attempts (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  lesson_id integer NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  xp_earned integer NOT NULL DEFAULT 0,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_lesson_attempts_xp_earned_chk CHECK (xp_earned >= 0)
);

CREATE INDEX IF NOT EXISTS idx_user_lesson_attempts_user
  ON public.user_lesson_attempts (user_id, attempted_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_lesson_attempts_lesson
  ON public.user_lesson_attempts (lesson_id, attempted_at DESC);

ALTER TABLE public.user_lesson_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their lesson attempts" ON public.user_lesson_attempts;
DROP POLICY IF EXISTS "Admins can read all lesson attempts" ON public.user_lesson_attempts;

CREATE POLICY "Users can read their lesson attempts"
  ON public.user_lesson_attempts
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Admins can read all lesson attempts"
  ON public.user_lesson_attempts
  FOR SELECT
  USING (public.is_admin_user());

CREATE OR REPLACE FUNCTION public.record_lesson_attempt(
  p_lesson_id integer,
  p_xp_earned integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_max_xp integer;
  v_clamped_xp integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_lesson_id IS NULL OR p_lesson_id <= 0 THEN
    RAISE EXCEPTION 'Invalid lesson id';
  END IF;

  SELECT COALESCE(SUM(points_full), 0)
  INTO v_max_xp
  FROM public.questions
  WHERE lesson_id = p_lesson_id;

  IF v_max_xp = 0 THEN
    RAISE EXCEPTION 'Lesson % has no questions', p_lesson_id;
  END IF;

  v_clamped_xp := LEAST(GREATEST(COALESCE(p_xp_earned, 0), 0), v_max_xp);

  INSERT INTO public.user_lesson_attempts (user_id, lesson_id, xp_earned)
  VALUES (v_user_id, p_lesson_id, v_clamped_xp);
END;
$$;

REVOKE ALL ON FUNCTION public.record_lesson_attempt(integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_lesson_attempt(integer, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  learning_this_week jsonb;
  likely_stuck jsonb;
  attention_soon jsonb;
  doing_well jsonb;
  student_performance jsonb;
  lesson_attempts jsonb;
BEGIN
  -- 1. Students learning this week (chart data & total)
  -- Chart: last 7 days activity
  SELECT jsonb_build_object(
    'total_active', (
      SELECT count(DISTINCT user_id)
      FROM user_streak_history
      WHERE activity_date >= CURRENT_DATE - INTERVAL '7 days'
    ),
    'daily_active', (
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'date', TO_CHAR(d.date, 'Mon DD'),
          'active_users', COALESCE(a.active_users, 0)
        ) ORDER BY d.date
      ), '[]'::jsonb)
      FROM (
        SELECT generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, '1 day')::date AS date
      ) d
      LEFT JOIN (
        SELECT activity_date, count(DISTINCT user_id) as active_users
        FROM user_streak_history
        WHERE activity_date >= CURRENT_DATE - INTERVAL '6 days'
        GROUP BY activity_date
      ) a ON d.date = a.activity_date
    )
  ) INTO learning_this_week;

  -- 2. Students likely stuck
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'user_id', u.id,
      'name', u.name,
      'email', u.email,
      'total_attempts', s.total_attempts,
      'success_rate', ROUND((s.correct_attempts::numeric / s.total_attempts::numeric) * 100)
    ) ORDER BY (s.correct_attempts::numeric / s.total_attempts::numeric) ASC
  ), '[]'::jsonb)
  INTO likely_stuck
  FROM (
    SELECT user_id,
           count(*) as total_attempts,
           sum(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct_attempts
    FROM user_question_attempts
    WHERE attempted_at >= NOW() - INTERVAL '7 days'
    GROUP BY user_id
    HAVING count(*) >= 10
       AND (sum(CASE WHEN is_correct THEN 1 ELSE 0 END)::numeric / count(*)::numeric) < 0.5
  ) s
  JOIN users u ON u.id = s.user_id;

  -- 3. Need attention soon (access expiring in next 7 days)
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'email', email,
      'student_name', student_name,
      'access_ends_at', access_ends_at,
      'is_trial', is_trial
    ) ORDER BY access_ends_at ASC
  ), '[]'::jsonb)
  INTO attention_soon
  FROM allowed_emails
  WHERE access_ends_at IS NOT NULL
    AND access_ends_at > NOW()
    AND access_ends_at <= NOW() + INTERVAL '7 days'
    AND revoked_at IS NULL;

  -- 4. Doing well (top 5 by streak and xp)
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'user_id', id,
      'name', name,
      'email', email,
      'current_streak', current_streak,
      'total_xp', total_xp
    ) ORDER BY current_streak DESC, total_xp DESC
  ), '[]'::jsonb)
  INTO doing_well
  FROM (
    SELECT id, name, email, current_streak, total_xp
    FROM users
    WHERE (current_streak > 0 OR total_xp > 0)
      AND COALESCE(is_admin, false) = false
    ORDER BY current_streak DESC, total_xp DESC
    LIMIT 5
  ) top_users;

  -- 5. Per-student performance
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'user_id', u.id,
      'name', u.name,
      'email', u.email,
      'total_xp', COALESCE(u.total_xp, 0),
      'current_streak', COALESCE(u.current_streak, 0),
      'last_activity_date', u.last_activity_date,
      'lessons_completed', COALESCE(lp.lessons_completed, 0),
      'lessons_in_progress', COALESCE(lp.lessons_in_progress, 0),
      'grammar_completed', COALESCE(gp.grammar_completed, 0),
      'grammar_in_progress', COALESCE(gp.grammar_in_progress, 0),
      'lesson_attempts', COALESCE(la.lesson_attempts, 0),
      'last_lesson_attempt_at', la.last_lesson_attempt_at
    ) ORDER BY u.last_activity_date DESC NULLS LAST, COALESCE(u.total_xp, 0) DESC, u.name ASC
  ), '[]'::jsonb)
  INTO student_performance
  FROM users u
  LEFT JOIN (
    SELECT
      user_id,
      count(*) FILTER (WHERE status = 'completed') AS lessons_completed,
      count(*) FILTER (WHERE status = 'in_progress') AS lessons_in_progress
    FROM user_lesson_progress
    GROUP BY user_id
  ) lp ON lp.user_id = u.id
  LEFT JOIN (
    SELECT
      user_id,
      count(*) FILTER (WHERE status = 'completed') AS grammar_completed,
      count(*) FILTER (WHERE status = 'in_progress') AS grammar_in_progress
    FROM user_grammar_progress
    GROUP BY user_id
  ) gp ON gp.user_id = u.id
  LEFT JOIN (
    SELECT
      user_id,
      count(*) AS lesson_attempts,
      max(attempted_at) AS last_lesson_attempt_at
    FROM user_lesson_attempts
    GROUP BY user_id
  ) la ON la.user_id = u.id
  WHERE COALESCE(u.is_admin, false) = false;

  -- 6. Per-lesson attempt counts. Duplicate attempts count.
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'lesson_id', l.id,
      'lesson_name', l.name,
      'section_name', s.name,
      'level_name', lv.name,
      'total_attempts', COALESCE(la.total_attempts, 0),
      'unique_students', COALESCE(la.unique_students, 0),
      'repeat_attempts', GREATEST(COALESCE(la.total_attempts, 0) - COALESCE(la.unique_students, 0), 0),
      'last_attempted_at', la.last_attempted_at
    ) ORDER BY COALESCE(la.total_attempts, 0) DESC, lv.order_number ASC, s.order_number ASC, l.order_number ASC
  ), '[]'::jsonb)
  INTO lesson_attempts
  FROM lessons l
  JOIN sections s ON s.id = l.section_id
  JOIN levels lv ON lv.id = s.level_id
  LEFT JOIN (
    SELECT
      lesson_id,
      count(*) AS total_attempts,
      count(DISTINCT user_id) AS unique_students,
      max(attempted_at) AS last_attempted_at
    FROM user_lesson_attempts
    GROUP BY lesson_id
  ) la ON la.lesson_id = l.id;

  -- Combine results
  result := jsonb_build_object(
    'learning_this_week', learning_this_week,
    'likely_stuck', likely_stuck,
    'attention_soon', attention_soon,
    'doing_well', doing_well,
    'student_performance', student_performance,
    'lesson_attempts', lesson_attempts
  );

  RETURN result;
END;
$$;
