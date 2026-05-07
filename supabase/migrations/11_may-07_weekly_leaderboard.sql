-- ============================================================
-- Migration: Weekly leaderboard
-- Date: 2026-05-07
-- Adds a fair weekly leaderboard where each lesson/topic contributes
-- only the learner's best score for the current week.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_weekly_leaderboard_scores (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  activity_type text NOT NULL,
  activity_id integer NOT NULL,
  best_xp integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_weekly_leaderboard_scores_activity_type_chk
    CHECK (activity_type IN ('lesson', 'grammar')),
  CONSTRAINT user_weekly_leaderboard_scores_best_xp_chk
    CHECK (best_xp >= 0),
  CONSTRAINT user_weekly_leaderboard_scores_pkey
    PRIMARY KEY (user_id, period_start, activity_type, activity_id)
);

CREATE INDEX IF NOT EXISTS idx_user_weekly_leaderboard_scores_period
  ON public.user_weekly_leaderboard_scores (period_start, best_xp DESC);

ALTER TABLE public.user_weekly_leaderboard_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their weekly leaderboard scores"
  ON public.user_weekly_leaderboard_scores;
DROP POLICY IF EXISTS "Admins can read all weekly leaderboard scores"
  ON public.user_weekly_leaderboard_scores;

CREATE POLICY "Users can read their weekly leaderboard scores"
  ON public.user_weekly_leaderboard_scores
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Admins can read all weekly leaderboard scores"
  ON public.user_weekly_leaderboard_scores
  FOR SELECT
  USING (public.is_admin_user());

CREATE OR REPLACE FUNCTION public.record_weekly_leaderboard_score(
  p_activity_type text,
  p_activity_id integer,
  p_xp_earned integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_period_start date := date_trunc('week', now())::date;
  v_max_xp integer;
  v_clamped_xp integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_activity_type NOT IN ('lesson', 'grammar') THEN
    RAISE EXCEPTION 'Invalid activity type: %', p_activity_type;
  END IF;

  IF p_activity_id IS NULL OR p_activity_id <= 0 THEN
    RAISE EXCEPTION 'Invalid activity id';
  END IF;

  IF p_activity_type = 'lesson' THEN
    SELECT COALESCE(SUM(points_full), 0)
    INTO v_max_xp
    FROM public.questions
    WHERE lesson_id = p_activity_id;
  ELSE
    SELECT COALESCE(SUM(points_full), 0)
    INTO v_max_xp
    FROM public.grammar_questions
    WHERE grammar_topic_id = p_activity_id;
  END IF;

  v_clamped_xp := LEAST(GREATEST(COALESCE(p_xp_earned, 0), 0), v_max_xp);

  INSERT INTO public.user_weekly_leaderboard_scores (
    user_id,
    period_start,
    activity_type,
    activity_id,
    best_xp,
    updated_at
  )
  VALUES (
    v_user_id,
    v_period_start,
    p_activity_type,
    p_activity_id,
    v_clamped_xp,
    now()
  )
  ON CONFLICT (user_id, period_start, activity_type, activity_id)
  DO UPDATE
  SET
    best_xp = GREATEST(public.user_weekly_leaderboard_scores.best_xp, EXCLUDED.best_xp),
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_weekly_leaderboard(p_limit integer DEFAULT 25)
RETURNS TABLE (
  rank integer,
  user_id uuid,
  name text,
  avatar_url text,
  weekly_xp integer,
  current_streak integer,
  is_current_user boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH params AS (
    SELECT
      auth.uid() AS current_user_id,
      date_trunc('week', now())::date AS current_period_start,
      LEAST(GREATEST(COALESCE(p_limit, 25), 1), 100) AS row_limit
  ),
  weekly_totals AS (
    SELECT
      s.user_id,
      SUM(s.best_xp)::integer AS weekly_xp
    FROM public.user_weekly_leaderboard_scores s
    CROSS JOIN params p
    WHERE s.period_start = p.current_period_start
    GROUP BY s.user_id
  ),
  eligible_users AS (
    SELECT
      u.id,
      NULLIF(trim(u.name), '') AS display_name,
      u.avatar_url,
      COALESCE(u.current_streak, 0) AS current_streak,
      wt.weekly_xp
    FROM weekly_totals wt
    JOIN public.users u ON u.id = wt.user_id
    JOIN public.allowed_emails ae ON ae.email = COALESCE(u.whitelisted_email, lower(trim(u.email)))
    WHERE COALESCE(u.is_admin, false) = false
      AND ae.revoked_at IS NULL
      AND now() >= ae.access_starts_at
      AND (ae.access_ends_at IS NULL OR now() < ae.access_ends_at)
  ),
  ranked AS (
    SELECT
      DENSE_RANK() OVER (
        ORDER BY weekly_xp DESC, current_streak DESC, COALESCE(display_name, 'Learner') ASC, id ASC
      )::integer AS rank,
      id AS user_id,
      COALESCE(display_name, 'Learner')::text AS name,
      avatar_url,
      weekly_xp,
      current_streak
    FROM eligible_users
    WHERE weekly_xp > 0
  ),
  selected AS (
    SELECT r.*
    FROM ranked r
    CROSS JOIN params p
    WHERE r.rank <= p.row_limit
       OR r.user_id = p.current_user_id
  )
  SELECT
    selected.rank,
    selected.user_id,
    selected.name,
    selected.avatar_url,
    selected.weekly_xp,
    selected.current_streak,
    selected.user_id = (SELECT current_user_id FROM params) AS is_current_user
  FROM selected
  ORDER BY selected.rank ASC, selected.weekly_xp DESC, selected.current_streak DESC, selected.name ASC, selected.user_id ASC;
$$;

REVOKE ALL ON FUNCTION public.record_weekly_leaderboard_score(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_weekly_leaderboard(integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.record_weekly_leaderboard_score(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_leaderboard(integer) TO authenticated;
