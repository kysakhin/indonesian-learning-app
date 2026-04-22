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
    WHERE current_streak > 0 OR total_xp > 0
    ORDER BY current_streak DESC, total_xp DESC
    LIMIT 5
  ) top_users;

  -- Combine results
  result := jsonb_build_object(
    'learning_this_week', learning_this_week,
    'likely_stuck', likely_stuck,
    'attention_soon', attention_soon,
    'doing_well', doing_well
  );

  RETURN result;
END;
$$;
