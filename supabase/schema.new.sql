-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.allowed_emails (
  email character varying NOT NULL,
  student_name character varying,
  added_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  added_by uuid,
  access_starts_at timestamp with time zone NOT NULL DEFAULT now(),
  access_ends_at timestamp with time zone,
  is_trial boolean NOT NULL DEFAULT false,
  revoked_at timestamp with time zone,
  CONSTRAINT allowed_emails_pkey PRIMARY KEY (email),
  CONSTRAINT allowed_emails_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT allowed_emails_access_window_chk CHECK (access_ends_at IS NULL OR access_ends_at >= access_starts_at)
);
CREATE TABLE public.construct_sentence_word_bank (
  id integer NOT NULL DEFAULT nextval('listening_word_bank_id_seq'::regclass),
  question_id integer,
  word text NOT NULL,
  correct_position integer NOT NULL,
  is_distractor boolean DEFAULT false,
  word_audio_url text,
  grammar_question_id integer,
  CONSTRAINT construct_sentence_word_bank_pkey PRIMARY KEY (id),
  CONSTRAINT construct_sentence_word_bank_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id),
  CONSTRAINT construct_sentence_word_bank_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id)
);
CREATE TABLE public.fill_in_blank_data (
  id integer NOT NULL DEFAULT nextval('fill_in_blank_data_id_seq'::regclass),
  question_id integer,
  correct_answer text NOT NULL,
  accepted_alternatives jsonb,
  correct_answer_audio_url text,
  grammar_question_id integer,
  CONSTRAINT fill_in_blank_data_pkey PRIMARY KEY (id),
  CONSTRAINT fill_in_blank_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id),
  CONSTRAINT fill_in_blank_data_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id)
);
CREATE TABLE public.grammar_questions (
  id integer NOT NULL DEFAULT nextval('grammar_questions_id_seq'::regclass),
  grammar_topic_id integer NOT NULL,
  question_type character varying NOT NULL CHECK (question_type::text = ANY (ARRAY['mcq'::character varying, 'fill_in_blank'::character varying, 'construct_sentence'::character varying, 'typing'::character varying, 'match_pairs'::character varying]::text[])),
  question_text text NOT NULL DEFAULT ''::text,
  order_number integer NOT NULL,
  points_full integer NOT NULL DEFAULT 10,
  question_image_url text,
  image_crop_data jsonb,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT grammar_questions_pkey PRIMARY KEY (id),
  CONSTRAINT grammar_questions_grammar_topic_id_fkey FOREIGN KEY (grammar_topic_id) REFERENCES public.grammar_topics(id)
);
CREATE TABLE public.grammar_topics (
  id integer NOT NULL DEFAULT nextval('grammar_topics_id_seq'::regclass),
  name character varying NOT NULL,
  explanation_html text,
  order_number integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT grammar_topics_pkey PRIMARY KEY (id)
);
CREATE TABLE public.lessons (
  id integer NOT NULL DEFAULT nextval('lessons_id_seq'::regclass),
  section_id integer NOT NULL,
  name character varying NOT NULL,
  order_number integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT lessons_pkey PRIMARY KEY (id),
  CONSTRAINT lessons_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id)
);
CREATE TABLE public.levels (
  id integer NOT NULL DEFAULT nextval('levels_id_seq'::regclass),
  name character varying NOT NULL,
  order_number integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT levels_pkey PRIMARY KEY (id)
);
CREATE TABLE public.match_pairs_data (
  id integer NOT NULL DEFAULT nextval('match_pairs_data_id_seq'::regclass),
  question_id integer,
  dutch_word character varying NOT NULL,
  indonesian_word character varying NOT NULL,
  indonesian_audio_url text,
  pair_number integer NOT NULL,
  indonesian_image_url text,
  image_crop_data jsonb,
  grammar_question_id integer,
  CONSTRAINT match_pairs_data_pkey PRIMARY KEY (id),
  CONSTRAINT match_pairs_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id),
  CONSTRAINT match_pairs_data_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id)
);
CREATE TABLE public.mcq_options (
  id integer NOT NULL DEFAULT nextval('mcq_options_id_seq'::regclass),
  question_id integer,
  option_text character varying NOT NULL,
  option_audio_url text,
  is_correct boolean DEFAULT false,
  order_number integer NOT NULL,
  option_image_url text,
  image_crop_data jsonb,
  grammar_question_id integer,
  CONSTRAINT mcq_options_pkey PRIMARY KEY (id),
  CONSTRAINT mcq_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id),
  CONSTRAINT mcq_options_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id)
);
CREATE TABLE public.questions (
  id integer NOT NULL DEFAULT nextval('questions_id_seq'::regclass),
  lesson_id integer NOT NULL,
  question_type character varying NOT NULL CHECK (question_type::text = ANY (ARRAY['mcq'::character varying, 'fill_in_blank'::character varying, 'construct_sentence'::character varying, 'typing'::character varying, 'match_pairs'::character varying]::text[])),
  question_text text NOT NULL DEFAULT ''::text,
  order_number integer NOT NULL,
  points_full integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  question_image_url text,
  image_crop_data jsonb,
  CONSTRAINT questions_pkey PRIMARY KEY (id),
  CONSTRAINT questions_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id)
);
CREATE TABLE public.sections (
  id integer NOT NULL DEFAULT nextval('sections_id_seq'::regclass),
  level_id integer NOT NULL,
  name character varying NOT NULL,
  order_number integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sections_pkey PRIMARY KEY (id),
  CONSTRAINT sections_level_id_fkey FOREIGN KEY (level_id) REFERENCES public.levels(id)
);
CREATE TABLE public.typing_data (
  id integer NOT NULL DEFAULT nextval('pure_typing_data_id_seq'::regclass),
  question_id integer UNIQUE,
  correct_indonesian text NOT NULL,
  correct_indonesian_audio_url text,
  accepted_alternatives jsonb,
  grammar_question_id integer,
  CONSTRAINT typing_data_pkey PRIMARY KEY (id),
  CONSTRAINT typing_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id),
  CONSTRAINT typing_data_grammar_question_id_fkey FOREIGN KEY (grammar_question_id) REFERENCES public.grammar_questions(id)
);
CREATE TABLE public.user_grammar_progress (
  user_id uuid NOT NULL,
  grammar_topic_id integer NOT NULL,
  status character varying DEFAULT 'not_started'::character varying CHECK (status::text = ANY (ARRAY['not_started'::character varying, 'in_progress'::character varying, 'completed'::character varying]::text[])),
  xp_earned integer DEFAULT 0,
  completed_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT user_grammar_progress_pkey PRIMARY KEY (user_id, grammar_topic_id),
  CONSTRAINT user_grammar_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT user_grammar_progress_grammar_topic_id_fkey FOREIGN KEY (grammar_topic_id) REFERENCES public.grammar_topics(id)
);
CREATE TABLE public.user_lesson_progress (
  user_id uuid NOT NULL,
  lesson_id integer NOT NULL,
  xp_earned integer DEFAULT 0,
  completed_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  status character varying DEFAULT 'not_started'::character varying CHECK (status::text = ANY (ARRAY['not_started'::character varying, 'in_progress'::character varying, 'completed'::character varying]::text[])),
  CONSTRAINT user_lesson_progress_pkey PRIMARY KEY (user_id, lesson_id),
  CONSTRAINT user_lesson_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT user_lesson_progress_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id)
);
CREATE TABLE public.user_question_attempts (
  id integer NOT NULL DEFAULT nextval('user_question_attempts_id_seq'::regclass),
  user_id uuid NOT NULL,
  question_id integer NOT NULL,
  attempt_number integer NOT NULL,
  is_correct boolean NOT NULL,
  xp_earned integer NOT NULL,
  user_answer text,
  time_taken_seconds integer,
  attempted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT user_question_attempts_pkey PRIMARY KEY (id),
  CONSTRAINT user_question_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT user_question_attempts_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.user_streak_history (
  user_id uuid NOT NULL,
  activity_date date NOT NULL,
  xp_earned_that_day integer DEFAULT 0,
  CONSTRAINT user_streak_history_pkey PRIMARY KEY (user_id, activity_date),
  CONSTRAINT user_streak_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.user_weekly_leaderboard_scores (
  user_id uuid NOT NULL,
  period_start date NOT NULL,
  activity_type text NOT NULL CHECK (activity_type = ANY (ARRAY['lesson'::text, 'grammar'::text])),
  activity_id integer NOT NULL,
  best_xp integer NOT NULL DEFAULT 0 CHECK (best_xp >= 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT user_weekly_leaderboard_scores_pkey PRIMARY KEY (user_id, period_start, activity_type, activity_id),
  CONSTRAINT user_weekly_leaderboard_scores_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.users (
  id uuid NOT NULL,
  name character varying NOT NULL,
  email character varying NOT NULL UNIQUE,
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
  avatar_url text,
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id),
  CONSTRAINT users_last_lesson_id_fkey FOREIGN KEY (last_lesson_id) REFERENCES public.lessons(id),
  CONSTRAINT users_whitelisted_email_fkey FOREIGN KEY (whitelisted_email) REFERENCES public.allowed_emails(email),
  CONSTRAINT users_last_grammar_topic_id_fkey FOREIGN KEY (last_grammar_topic_id) REFERENCES public.grammar_topics(id)
);