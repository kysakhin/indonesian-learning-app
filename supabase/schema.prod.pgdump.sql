--
-- PostgreSQL database dump
--

\restrict 3zUl5Gpt2OsDG2yBZiPK2pUhx60NTVmvfmaIDXcMoKCCDKyhQj8ObiEcGqd9uEV

-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.3

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: allowed_emails_normalize_email(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.allowed_emails_normalize_email() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  IF NEW.email = '' THEN
    RAISE EXCEPTION 'Email cannot be empty';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: get_admin_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_admin_stats() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: get_my_app_access(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_my_app_access() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  norm_email text;
  r public.allowed_emails%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'not_authenticated',
      'is_trial', false,
      'access_ends_at', NULL
    );
  END IF;

  SELECT lower(trim(u.email)) INTO norm_email
  FROM public.users u
  WHERE u.id = auth.uid();

  IF norm_email IS NULL OR norm_email = '' THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'no_profile',
      'is_trial', false,
      'access_ends_at', NULL
    );
  END IF;

  SELECT * INTO r
  FROM public.allowed_emails ae
  WHERE ae.email = norm_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'not_whitelisted',
      'is_trial', false,
      'access_ends_at', NULL
    );
  END IF;

  IF r.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'revoked',
      'is_trial', r.is_trial,
      'access_ends_at', r.access_ends_at
    );
  END IF;

  IF now() < r.access_starts_at THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'not_started',
      'is_trial', r.is_trial,
      'access_ends_at', r.access_ends_at,
      'access_starts_at', r.access_starts_at
    );
  END IF;

  IF r.access_ends_at IS NOT NULL AND now() >= r.access_ends_at THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'expired',
      'is_trial', r.is_trial,
      'access_ends_at', r.access_ends_at
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'is_trial', r.is_trial,
    'access_ends_at', r.access_ends_at
  );
END;
$$;


--
-- Name: get_weekly_leaderboard(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_weekly_leaderboard(p_limit integer DEFAULT 25) RETURNS TABLE(rank integer, user_id uuid, name text, avatar_url text, weekly_xp integer, current_streak integer, is_current_user boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  norm_email text;
BEGIN
  norm_email := lower(trim(NEW.email));

  IF NOT EXISTS (
    SELECT 1
    FROM public.allowed_emails ae
    WHERE ae.email = norm_email
      AND ae.revoked_at IS NULL
      AND now() >= ae.access_starts_at
      AND (ae.access_ends_at IS NULL OR now() < ae.access_ends_at)
  ) THEN
    RAISE EXCEPTION 'Email % is not authorized to register', NEW.email;
  END IF;

  INSERT INTO public.users (id, email, name, whitelisted_email)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    norm_email
  );

  RETURN NEW;
END;
$$;


--
-- Name: is_admin_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_admin_user() RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM users
        WHERE users.id = auth.uid()
        AND users.is_admin = true
    );
$$;


--
-- Name: record_lesson_attempt(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_lesson_attempt(p_lesson_id integer, p_xp_earned integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: record_weekly_leaderboard_score(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_weekly_leaderboard_score(p_activity_type text, p_activity_id integer, p_xp_earned integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: reorder_lessons(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reorder_lessons(items jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
begin
  update lessons l
  set order_number = -sub.rn
  from (
    select (elem->>'id')::int as id,
           row_number() over () as rn
    from jsonb_array_elements(items) elem
  ) sub
  where l.id = sub.id;

  update lessons l
  set order_number = sub.order_number
  from (
    select (elem->>'id')::int as id,
           (elem->>'order_number')::int as order_number
    from jsonb_array_elements(items) elem
  ) sub
  where l.id = sub.id;
end;
$$;


--
-- Name: reorder_levels(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reorder_levels(items jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
begin
  -- Phase 1: temporary negative values
  update levels l
  set order_number = -sub.rn
  from (
    select (elem->>'id')::int as id,
           row_number() over () as rn
    from jsonb_array_elements(items) elem
  ) sub
  where l.id = sub.id;

  -- Phase 2: final values
  update levels l
  set order_number = sub.order_number
  from (
    select (elem->>'id')::int as id,
           (elem->>'order_number')::int as order_number
    from jsonb_array_elements(items) elem
  ) sub
  where l.id = sub.id;
end;
$$;


--
-- Name: reorder_questions(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reorder_questions(items jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
begin
  update questions q
  set order_number = -sub.rn
  from (
    select (elem->>'id')::int as id,
           row_number() over () as rn
    from jsonb_array_elements(items) elem
  ) sub
  where q.id = sub.id;

  update questions q
  set order_number = sub.order_number
  from (
    select (elem->>'id')::int as id,
           (elem->>'order_number')::int as order_number
    from jsonb_array_elements(items) elem
  ) sub
  where q.id = sub.id;
end;
$$;


--
-- Name: reorder_sections(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reorder_sections(items jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
begin
  update sections s
  set order_number = -sub.rn
  from (
    select (elem->>'id')::int as id,
           row_number() over () as rn
    from jsonb_array_elements(items) elem
  ) sub
  where s.id = sub.id;

  update sections s
  set order_number = sub.order_number
  from (
    select (elem->>'id')::int as id,
           (elem->>'order_number')::int as order_number
    from jsonb_array_elements(items) elem
  ) sub
  where s.id = sub.id;
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: allowed_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.allowed_emails (
    email character varying NOT NULL,
    student_name character varying,
    added_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    added_by uuid,
    access_starts_at timestamp with time zone DEFAULT now() NOT NULL,
    access_ends_at timestamp with time zone,
    is_trial boolean DEFAULT false NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT allowed_emails_access_window_chk CHECK (((access_ends_at IS NULL) OR (access_ends_at >= access_starts_at)))
);


--
-- Name: construct_sentence_word_bank; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.construct_sentence_word_bank (
    id integer NOT NULL,
    question_id integer,
    word text NOT NULL,
    correct_position integer NOT NULL,
    is_distractor boolean DEFAULT false,
    word_audio_url text,
    grammar_question_id integer,
    CONSTRAINT construct_sentence_question_xor CHECK ((((question_id IS NOT NULL) AND (grammar_question_id IS NULL)) OR ((question_id IS NULL) AND (grammar_question_id IS NOT NULL))))
);


--
-- Name: fill_in_blank_data; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fill_in_blank_data (
    id integer NOT NULL,
    question_id integer,
    correct_answer text NOT NULL,
    accepted_alternatives jsonb,
    correct_answer_audio_url text,
    grammar_question_id integer,
    CONSTRAINT fill_in_blank_data_question_xor CHECK ((((question_id IS NOT NULL) AND (grammar_question_id IS NULL)) OR ((question_id IS NULL) AND (grammar_question_id IS NOT NULL))))
);


--
-- Name: fill_in_blank_data_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.fill_in_blank_data_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: fill_in_blank_data_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.fill_in_blank_data_id_seq OWNED BY public.fill_in_blank_data.id;


--
-- Name: grammar_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grammar_questions (
    id integer NOT NULL,
    grammar_topic_id integer NOT NULL,
    question_type character varying NOT NULL,
    question_text text DEFAULT ''::text NOT NULL,
    order_number integer NOT NULL,
    points_full integer DEFAULT 10 NOT NULL,
    question_image_url text,
    image_crop_data jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT grammar_questions_question_type_check CHECK (((question_type)::text = ANY (ARRAY[('mcq'::character varying)::text, ('fill_in_blank'::character varying)::text, ('construct_sentence'::character varying)::text, ('typing'::character varying)::text, ('match_pairs'::character varying)::text])))
);


--
-- Name: grammar_questions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.grammar_questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: grammar_questions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.grammar_questions_id_seq OWNED BY public.grammar_questions.id;


--
-- Name: grammar_topics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grammar_topics (
    id integer NOT NULL,
    name character varying NOT NULL,
    explanation_html text,
    order_number integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: grammar_topics_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.grammar_topics_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: grammar_topics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.grammar_topics_id_seq OWNED BY public.grammar_topics.id;


--
-- Name: lessons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lessons (
    id integer NOT NULL,
    section_id integer NOT NULL,
    name character varying(255) NOT NULL,
    order_number integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: lessons_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lessons_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lessons_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lessons_id_seq OWNED BY public.lessons.id;


--
-- Name: levels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.levels (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    order_number integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: levels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.levels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: levels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.levels_id_seq OWNED BY public.levels.id;


--
-- Name: listening_word_bank_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.listening_word_bank_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: listening_word_bank_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.listening_word_bank_id_seq OWNED BY public.construct_sentence_word_bank.id;


--
-- Name: match_pairs_data; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.match_pairs_data (
    id integer NOT NULL,
    question_id integer,
    dutch_word character varying(255) NOT NULL,
    indonesian_word character varying(255) NOT NULL,
    indonesian_audio_url text,
    pair_number integer NOT NULL,
    indonesian_image_url text,
    image_crop_data jsonb,
    grammar_question_id integer,
    CONSTRAINT match_pairs_question_xor CHECK ((((question_id IS NOT NULL) AND (grammar_question_id IS NULL)) OR ((question_id IS NULL) AND (grammar_question_id IS NOT NULL))))
);


--
-- Name: match_pairs_data_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.match_pairs_data_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: match_pairs_data_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.match_pairs_data_id_seq OWNED BY public.match_pairs_data.id;


--
-- Name: mcq_options; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mcq_options (
    id integer NOT NULL,
    question_id integer,
    option_text character varying(500) NOT NULL,
    option_audio_url text,
    is_correct boolean DEFAULT false,
    order_number integer NOT NULL,
    option_image_url text,
    image_crop_data jsonb,
    grammar_question_id integer,
    CONSTRAINT mcq_options_question_xor CHECK ((((question_id IS NOT NULL) AND (grammar_question_id IS NULL)) OR ((question_id IS NULL) AND (grammar_question_id IS NOT NULL))))
);


--
-- Name: mcq_options_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mcq_options_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mcq_options_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mcq_options_id_seq OWNED BY public.mcq_options.id;


--
-- Name: typing_data; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.typing_data (
    id integer NOT NULL,
    question_id integer,
    correct_indonesian text NOT NULL,
    correct_indonesian_audio_url text,
    accepted_alternatives jsonb,
    grammar_question_id integer,
    CONSTRAINT typing_data_question_xor CHECK ((((question_id IS NOT NULL) AND (grammar_question_id IS NULL)) OR ((question_id IS NULL) AND (grammar_question_id IS NOT NULL))))
);


--
-- Name: pure_typing_data_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pure_typing_data_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pure_typing_data_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pure_typing_data_id_seq OWNED BY public.typing_data.id;


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.questions (
    id integer NOT NULL,
    lesson_id integer NOT NULL,
    question_type character varying(50) NOT NULL,
    question_text text DEFAULT ''::text NOT NULL,
    order_number integer NOT NULL,
    points_full integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    question_image_url text,
    image_crop_data jsonb,
    CONSTRAINT questions_question_type_check CHECK (((question_type)::text = ANY (ARRAY[('mcq'::character varying)::text, ('fill_in_blank'::character varying)::text, ('construct_sentence'::character varying)::text, ('typing'::character varying)::text, ('match_pairs'::character varying)::text])))
);


--
-- Name: questions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: questions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.questions_id_seq OWNED BY public.questions.id;


--
-- Name: sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sections (
    id integer NOT NULL,
    level_id integer NOT NULL,
    name character varying(255) NOT NULL,
    order_number integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: sections_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sections_id_seq OWNED BY public.sections.id;


--
-- Name: user_grammar_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_grammar_progress (
    user_id uuid NOT NULL,
    grammar_topic_id integer NOT NULL,
    status character varying DEFAULT 'not_started'::character varying,
    xp_earned integer DEFAULT 0,
    completed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_grammar_progress_status_check CHECK (((status)::text = ANY (ARRAY[('not_started'::character varying)::text, ('in_progress'::character varying)::text, ('completed'::character varying)::text])))
);


--
-- Name: user_lesson_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_lesson_attempts (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    lesson_id integer NOT NULL,
    xp_earned integer DEFAULT 0 NOT NULL,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_lesson_attempts_xp_earned_chk CHECK ((xp_earned >= 0))
);


--
-- Name: user_lesson_attempts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_lesson_attempts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_lesson_attempts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_lesson_attempts_id_seq OWNED BY public.user_lesson_attempts.id;


--
-- Name: user_lesson_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_lesson_progress (
    user_id uuid NOT NULL,
    lesson_id integer NOT NULL,
    xp_earned integer DEFAULT 0,
    completed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    status character varying DEFAULT 'not_started'::character varying,
    CONSTRAINT user_lesson_progress_status_check CHECK (((status)::text = ANY (ARRAY[('not_started'::character varying)::text, ('in_progress'::character varying)::text, ('completed'::character varying)::text])))
);


--
-- Name: user_question_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_question_attempts (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    question_id integer NOT NULL,
    attempt_number integer NOT NULL,
    is_correct boolean NOT NULL,
    xp_earned integer NOT NULL,
    user_answer text,
    time_taken_seconds integer,
    attempted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: user_question_attempts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_question_attempts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_question_attempts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_question_attempts_id_seq OWNED BY public.user_question_attempts.id;


--
-- Name: user_streak_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_streak_history (
    user_id uuid NOT NULL,
    activity_date date NOT NULL,
    xp_earned_that_day integer DEFAULT 0
);


--
-- Name: user_weekly_leaderboard_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_weekly_leaderboard_scores (
    user_id uuid NOT NULL,
    period_start date NOT NULL,
    activity_type text NOT NULL,
    activity_id integer NOT NULL,
    best_xp integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_weekly_leaderboard_scores_activity_type_chk CHECK ((activity_type = ANY (ARRAY['lesson'::text, 'grammar'::text]))),
    CONSTRAINT user_weekly_leaderboard_scores_best_xp_chk CHECK ((best_xp >= 0))
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    is_admin boolean DEFAULT false,
    total_xp integer DEFAULT 0,
    current_streak integer DEFAULT 0,
    longest_streak integer DEFAULT 0,
    last_activity_date date,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    last_lesson_id integer,
    whitelisted_email character varying,
    last_grammar_topic_id integer,
    avatar_url text
);


--
-- Name: construct_sentence_word_bank id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.construct_sentence_word_bank ALTER COLUMN id SET DEFAULT nextval('public.listening_word_bank_id_seq'::regclass);


--
-- Name: fill_in_blank_data id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fill_in_blank_data ALTER COLUMN id SET DEFAULT nextval('public.fill_in_blank_data_id_seq'::regclass);


--
-- Name: grammar_questions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grammar_questions ALTER COLUMN id SET DEFAULT nextval('public.grammar_questions_id_seq'::regclass);


--
-- Name: grammar_topics id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grammar_topics ALTER COLUMN id SET DEFAULT nextval('public.grammar_topics_id_seq'::regclass);


--
-- Name: lessons id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lessons ALTER COLUMN id SET DEFAULT nextval('public.lessons_id_seq'::regclass);


--
-- Name: levels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.levels ALTER COLUMN id SET DEFAULT nextval('public.levels_id_seq'::regclass);


--
-- Name: match_pairs_data id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_pairs_data ALTER COLUMN id SET DEFAULT nextval('public.match_pairs_data_id_seq'::regclass);


--
-- Name: mcq_options id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mcq_options ALTER COLUMN id SET DEFAULT nextval('public.mcq_options_id_seq'::regclass);


--
-- Name: questions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions ALTER COLUMN id SET DEFAULT nextval('public.questions_id_seq'::regclass);


--
-- Name: sections id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections ALTER COLUMN id SET DEFAULT nextval('public.sections_id_seq'::regclass);


--
-- Name: typing_data id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.typing_data ALTER COLUMN id SET DEFAULT nextval('public.pure_typing_data_id_seq'::regclass);


--
-- Name: user_lesson_attempts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_attempts ALTER COLUMN id SET DEFAULT nextval('public.user_lesson_attempts_id_seq'::regclass);


--
-- Name: user_question_attempts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_question_attempts ALTER COLUMN id SET DEFAULT nextval('public.user_question_attempts_id_seq'::regclass);


--
-- Name: allowed_emails allowed_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.allowed_emails
    ADD CONSTRAINT allowed_emails_pkey PRIMARY KEY (email);


--
-- Name: fill_in_blank_data fill_in_blank_data_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fill_in_blank_data
    ADD CONSTRAINT fill_in_blank_data_pkey PRIMARY KEY (id);


--
-- Name: grammar_questions grammar_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grammar_questions
    ADD CONSTRAINT grammar_questions_pkey PRIMARY KEY (id);


--
-- Name: grammar_topics grammar_topics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grammar_topics
    ADD CONSTRAINT grammar_topics_pkey PRIMARY KEY (id);


--
-- Name: lessons lessons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_pkey PRIMARY KEY (id);


--
-- Name: lessons lessons_section_id_order_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_section_id_order_number_key UNIQUE (section_id, order_number);


--
-- Name: levels levels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.levels
    ADD CONSTRAINT levels_pkey PRIMARY KEY (id);


--
-- Name: construct_sentence_word_bank listening_word_bank_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.construct_sentence_word_bank
    ADD CONSTRAINT listening_word_bank_pkey PRIMARY KEY (id);


--
-- Name: construct_sentence_word_bank listening_word_bank_question_id_correct_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.construct_sentence_word_bank
    ADD CONSTRAINT listening_word_bank_question_id_correct_position_key UNIQUE (question_id, correct_position);


--
-- Name: match_pairs_data match_pairs_data_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_pairs_data
    ADD CONSTRAINT match_pairs_data_pkey PRIMARY KEY (id);


--
-- Name: match_pairs_data match_pairs_data_question_id_pair_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_pairs_data
    ADD CONSTRAINT match_pairs_data_question_id_pair_number_key UNIQUE (question_id, pair_number);


--
-- Name: mcq_options mcq_options_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mcq_options
    ADD CONSTRAINT mcq_options_pkey PRIMARY KEY (id);


--
-- Name: mcq_options mcq_options_question_id_order_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mcq_options
    ADD CONSTRAINT mcq_options_question_id_order_number_key UNIQUE (question_id, order_number);


--
-- Name: typing_data pure_typing_data_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.typing_data
    ADD CONSTRAINT pure_typing_data_pkey PRIMARY KEY (id);


--
-- Name: typing_data pure_typing_data_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.typing_data
    ADD CONSTRAINT pure_typing_data_question_id_key UNIQUE (question_id);


--
-- Name: questions questions_lesson_id_order_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_lesson_id_order_number_key UNIQUE (lesson_id, order_number);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: sections sections_level_id_order_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_level_id_order_number_key UNIQUE (level_id, order_number);


--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_pkey PRIMARY KEY (id);


--
-- Name: user_grammar_progress user_grammar_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_grammar_progress
    ADD CONSTRAINT user_grammar_progress_pkey PRIMARY KEY (user_id, grammar_topic_id);


--
-- Name: user_lesson_attempts user_lesson_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_attempts
    ADD CONSTRAINT user_lesson_attempts_pkey PRIMARY KEY (id);


--
-- Name: user_lesson_progress user_lesson_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_progress
    ADD CONSTRAINT user_lesson_progress_pkey PRIMARY KEY (user_id, lesson_id);


--
-- Name: user_question_attempts user_question_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_question_attempts
    ADD CONSTRAINT user_question_attempts_pkey PRIMARY KEY (id);


--
-- Name: user_streak_history user_streak_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streak_history
    ADD CONSTRAINT user_streak_history_pkey PRIMARY KEY (user_id, activity_date);


--
-- Name: user_weekly_leaderboard_scores user_weekly_leaderboard_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_weekly_leaderboard_scores
    ADD CONSTRAINT user_weekly_leaderboard_scores_pkey PRIMARY KEY (user_id, period_start, activity_type, activity_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: construct_sentence_grammar_question_position_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX construct_sentence_grammar_question_position_unique ON public.construct_sentence_word_bank USING btree (grammar_question_id, correct_position) WHERE (grammar_question_id IS NOT NULL);


--
-- Name: fill_in_blank_grammar_question_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX fill_in_blank_grammar_question_unique ON public.fill_in_blank_data USING btree (grammar_question_id) WHERE (grammar_question_id IS NOT NULL);


--
-- Name: fill_in_blank_lesson_question_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX fill_in_blank_lesson_question_unique ON public.fill_in_blank_data USING btree (question_id) WHERE (question_id IS NOT NULL);


--
-- Name: idx_grammar_questions_topic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grammar_questions_topic ON public.grammar_questions USING btree (grammar_topic_id, order_number);


--
-- Name: idx_lessons_section_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lessons_section_id ON public.lessons USING btree (section_id);


--
-- Name: idx_questions_lesson_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_lesson_id ON public.questions USING btree (lesson_id);


--
-- Name: idx_sections_level_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sections_level_id ON public.sections USING btree (level_id);


--
-- Name: idx_user_grammar_progress; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_grammar_progress ON public.user_grammar_progress USING btree (user_id, status);


--
-- Name: idx_user_lesson_attempts_lesson; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_lesson_attempts_lesson ON public.user_lesson_attempts USING btree (lesson_id, attempted_at DESC);


--
-- Name: idx_user_lesson_attempts_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_lesson_attempts_user ON public.user_lesson_attempts USING btree (user_id, attempted_at DESC);


--
-- Name: idx_user_weekly_leaderboard_scores_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_weekly_leaderboard_scores_period ON public.user_weekly_leaderboard_scores USING btree (period_start, best_xp DESC);


--
-- Name: match_pairs_grammar_question_pair_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX match_pairs_grammar_question_pair_unique ON public.match_pairs_data USING btree (grammar_question_id, pair_number) WHERE (grammar_question_id IS NOT NULL);


--
-- Name: mcq_options_grammar_question_order_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX mcq_options_grammar_question_order_unique ON public.mcq_options USING btree (grammar_question_id, order_number) WHERE (grammar_question_id IS NOT NULL);


--
-- Name: typing_data_grammar_question_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX typing_data_grammar_question_unique ON public.typing_data USING btree (grammar_question_id) WHERE (grammar_question_id IS NOT NULL);


--
-- Name: allowed_emails allowed_emails_normalize_email_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER allowed_emails_normalize_email_trg BEFORE INSERT OR UPDATE OF email ON public.allowed_emails FOR EACH ROW EXECUTE FUNCTION public.allowed_emails_normalize_email();


--
-- Name: allowed_emails allowed_emails_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.allowed_emails
    ADD CONSTRAINT allowed_emails_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: construct_sentence_word_bank construct_sentence_word_bank_grammar_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.construct_sentence_word_bank
    ADD CONSTRAINT construct_sentence_word_bank_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id) ON DELETE CASCADE;


--
-- Name: construct_sentence_word_bank construct_sentence_word_bank_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.construct_sentence_word_bank
    ADD CONSTRAINT construct_sentence_word_bank_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: fill_in_blank_data fill_in_blank_data_grammar_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fill_in_blank_data
    ADD CONSTRAINT fill_in_blank_data_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id) ON DELETE CASCADE;


--
-- Name: fill_in_blank_data fill_in_blank_data_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fill_in_blank_data
    ADD CONSTRAINT fill_in_blank_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: grammar_questions grammar_questions_grammar_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grammar_questions
    ADD CONSTRAINT grammar_questions_grammar_topic_id_fkey FOREIGN KEY (grammar_topic_id) REFERENCES public.grammar_topics(id) ON DELETE CASCADE;


--
-- Name: lessons lessons_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE;


--
-- Name: match_pairs_data match_pairs_data_grammar_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_pairs_data
    ADD CONSTRAINT match_pairs_data_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id) ON DELETE CASCADE;


--
-- Name: match_pairs_data match_pairs_data_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_pairs_data
    ADD CONSTRAINT match_pairs_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: mcq_options mcq_options_grammar_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mcq_options
    ADD CONSTRAINT mcq_options_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id) ON DELETE CASCADE;


--
-- Name: mcq_options mcq_options_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mcq_options
    ADD CONSTRAINT mcq_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: questions questions_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;


--
-- Name: sections sections_level_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_level_id_fkey FOREIGN KEY (level_id) REFERENCES public.levels(id) ON DELETE CASCADE;


--
-- Name: typing_data typing_data_grammar_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.typing_data
    ADD CONSTRAINT typing_data_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id) ON DELETE CASCADE;


--
-- Name: typing_data typing_data_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.typing_data
    ADD CONSTRAINT typing_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: user_grammar_progress user_grammar_progress_grammar_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_grammar_progress
    ADD CONSTRAINT user_grammar_progress_grammar_topic_id_fkey FOREIGN KEY (grammar_topic_id) REFERENCES public.grammar_topics(id) ON DELETE CASCADE;


--
-- Name: user_grammar_progress user_grammar_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_grammar_progress
    ADD CONSTRAINT user_grammar_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_lesson_attempts user_lesson_attempts_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_attempts
    ADD CONSTRAINT user_lesson_attempts_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;


--
-- Name: user_lesson_attempts user_lesson_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_attempts
    ADD CONSTRAINT user_lesson_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_lesson_progress user_lesson_progress_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_progress
    ADD CONSTRAINT user_lesson_progress_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;


--
-- Name: user_lesson_progress user_lesson_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lesson_progress
    ADD CONSTRAINT user_lesson_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_question_attempts user_question_attempts_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_question_attempts
    ADD CONSTRAINT user_question_attempts_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: user_question_attempts user_question_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_question_attempts
    ADD CONSTRAINT user_question_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_streak_history user_streak_history_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streak_history
    ADD CONSTRAINT user_streak_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_weekly_leaderboard_scores user_weekly_leaderboard_scores_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_weekly_leaderboard_scores
    ADD CONSTRAINT user_weekly_leaderboard_scores_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: users users_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: users users_last_grammar_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_last_grammar_topic_id_fkey FOREIGN KEY (last_grammar_topic_id) REFERENCES public.grammar_topics(id) ON DELETE SET NULL;


--
-- Name: users users_last_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_last_lesson_id_fkey FOREIGN KEY (last_lesson_id) REFERENCES public.lessons(id) ON DELETE SET NULL;


--
-- Name: users users_whitelisted_email_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_whitelisted_email_fkey FOREIGN KEY (whitelisted_email) REFERENCES public.allowed_emails(email);


--
-- Name: grammar_questions Admins can manage grammar questions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage grammar questions" ON public.grammar_questions USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: user_grammar_progress Admins can read all grammar progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can read all grammar progress" ON public.user_grammar_progress FOR SELECT USING (public.is_admin_user());


--
-- Name: user_lesson_attempts Admins can read all lesson attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can read all lesson attempts" ON public.user_lesson_attempts FOR SELECT USING (public.is_admin_user());


--
-- Name: user_lesson_progress Admins can read all lesson progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can read all lesson progress" ON public.user_lesson_progress FOR SELECT USING (public.is_admin_user());


--
-- Name: user_weekly_leaderboard_scores Admins can read all weekly leaderboard scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can read all weekly leaderboard scores" ON public.user_weekly_leaderboard_scores FOR SELECT USING (public.is_admin_user());


--
-- Name: fill_in_blank_data Admins manage fill in the blanks data; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage fill in the blanks data" ON public.fill_in_blank_data USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: grammar_topics Admins manage grammar_topics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage grammar_topics" ON public.grammar_topics USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: lessons Admins manage lessons; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage lessons" ON public.lessons USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: levels Admins manage levels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage levels" ON public.levels USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: construct_sentence_word_bank Admins manage listening_word_bank; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage listening_word_bank" ON public.construct_sentence_word_bank USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: match_pairs_data Admins manage match_pairs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage match_pairs" ON public.match_pairs_data USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: mcq_options Admins manage mcq_options; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage mcq_options" ON public.mcq_options USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: typing_data Admins manage pure_typing; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage pure_typing" ON public.typing_data USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: questions Admins manage questions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage questions" ON public.questions USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: sections Admins manage sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage sections" ON public.sections USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: fill_in_blank_data Enable read access for all users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Enable read access for all users" ON public.fill_in_blank_data FOR SELECT USING (true);


--
-- Name: grammar_questions Enable read access for all users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Enable read access for all users" ON public.grammar_questions FOR SELECT USING (true);


--
-- Name: grammar_topics Public read grammar_topics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read grammar_topics" ON public.grammar_topics FOR SELECT USING (true);


--
-- Name: lessons Public read lessons; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read lessons" ON public.lessons FOR SELECT USING (true);


--
-- Name: levels Public read levels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read levels" ON public.levels FOR SELECT USING (true);


--
-- Name: construct_sentence_word_bank Public read listening_word_bank; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read listening_word_bank" ON public.construct_sentence_word_bank FOR SELECT USING (true);


--
-- Name: match_pairs_data Public read match_pairs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read match_pairs" ON public.match_pairs_data FOR SELECT USING (true);


--
-- Name: mcq_options Public read mcq_options; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read mcq_options" ON public.mcq_options FOR SELECT USING (true);


--
-- Name: typing_data Public read pure_typing; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read pure_typing" ON public.typing_data FOR SELECT USING (true);


--
-- Name: questions Public read questions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read questions" ON public.questions FOR SELECT USING (true);


--
-- Name: sections Public read sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public read sections" ON public.sections FOR SELECT USING (true);


--
-- Name: users Users can create themselves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create themselves" ON public.users FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: users Users can manage themselves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage themselves" ON public.users USING ((id = auth.uid())) WITH CHECK ((id = auth.uid()));


--
-- Name: user_lesson_attempts Users can read their lesson attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can read their lesson attempts" ON public.user_lesson_attempts FOR SELECT USING ((user_id = auth.uid()));


--
-- Name: user_weekly_leaderboard_scores Users can read their weekly leaderboard scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can read their weekly leaderboard scores" ON public.user_weekly_leaderboard_scores FOR SELECT USING ((user_id = auth.uid()));


--
-- Name: users Users can view themselves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view themselves" ON public.users FOR SELECT USING ((id = auth.uid()));


--
-- Name: user_grammar_progress Users manage their grammar progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their grammar progress" ON public.user_grammar_progress USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: user_lesson_progress Users manage their lesson progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their lesson progress" ON public.user_lesson_progress USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: user_question_attempts Users manage their question attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their question attempts" ON public.user_question_attempts USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: user_streak_history Users manage their streak history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their streak history" ON public.user_streak_history USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: allowed_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: allowed_emails allowed_emails_delete_admins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY allowed_emails_delete_admins ON public.allowed_emails FOR DELETE USING (public.is_admin_user());


--
-- Name: allowed_emails allowed_emails_insert_admins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY allowed_emails_insert_admins ON public.allowed_emails FOR INSERT WITH CHECK (public.is_admin_user());


--
-- Name: allowed_emails allowed_emails_select_admins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY allowed_emails_select_admins ON public.allowed_emails FOR SELECT USING (public.is_admin_user());


--
-- Name: allowed_emails allowed_emails_update_admins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY allowed_emails_update_admins ON public.allowed_emails FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());


--
-- Name: construct_sentence_word_bank; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.construct_sentence_word_bank ENABLE ROW LEVEL SECURITY;

--
-- Name: fill_in_blank_data; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fill_in_blank_data ENABLE ROW LEVEL SECURITY;

--
-- Name: grammar_questions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.grammar_questions ENABLE ROW LEVEL SECURITY;

--
-- Name: grammar_topics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.grammar_topics ENABLE ROW LEVEL SECURITY;

--
-- Name: lessons; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

--
-- Name: levels; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.levels ENABLE ROW LEVEL SECURITY;

--
-- Name: match_pairs_data; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.match_pairs_data ENABLE ROW LEVEL SECURITY;

--
-- Name: mcq_options; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mcq_options ENABLE ROW LEVEL SECURITY;

--
-- Name: questions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

--
-- Name: sections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;

--
-- Name: typing_data; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.typing_data ENABLE ROW LEVEL SECURITY;

--
-- Name: user_grammar_progress; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_grammar_progress ENABLE ROW LEVEL SECURITY;

--
-- Name: user_lesson_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_lesson_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: user_lesson_progress; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_lesson_progress ENABLE ROW LEVEL SECURITY;

--
-- Name: user_question_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_question_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: user_streak_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_streak_history ENABLE ROW LEVEL SECURITY;

--
-- Name: user_weekly_leaderboard_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_weekly_leaderboard_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict 3zUl5Gpt2OsDG2yBZiPK2pUhx60NTVmvfmaIDXcMoKCCDKyhQj8ObiEcGqd9uEV

