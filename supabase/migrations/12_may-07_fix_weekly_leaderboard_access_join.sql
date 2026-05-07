-- Match weekly leaderboard eligibility to get_my_app_access().
-- App access checks allowed_emails by normalized users.email, so leaderboard
-- visibility should not depend on users.whitelisted_email being populated.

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
    JOIN public.allowed_emails ae ON ae.email = lower(trim(u.email))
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

REVOKE ALL ON FUNCTION public.get_weekly_leaderboard(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_weekly_leaderboard(integer) TO authenticated;
