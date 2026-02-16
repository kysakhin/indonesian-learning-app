-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.achievements (
  id integer NOT NULL DEFAULT nextval('achievements_id_seq'::regclass),
  name character varying NOT NULL,
  description text,
  icon_url character varying,
  requirement_type character varying NOT NULL,
  requirement_value integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT achievements_pkey PRIMARY KEY (id)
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
CREATE TABLE public.listening_word_bank (
  id integer NOT NULL DEFAULT nextval('listening_word_bank_id_seq'::regclass),
  question_id integer NOT NULL,
  word text NOT NULL,
  correct_position integer NOT NULL,
  CONSTRAINT listening_word_bank_pkey PRIMARY KEY (id),
  CONSTRAINT listening_word_bank_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.match_pairs_data (
  id integer NOT NULL DEFAULT nextval('match_pairs_data_id_seq'::regclass),
  question_id integer NOT NULL,
  dutch_word character varying NOT NULL,
  dutch_audio_url text,
  indonesian_word character varying NOT NULL,
  indonesian_audio_url text,
  pair_number integer NOT NULL,
  CONSTRAINT match_pairs_data_pkey PRIMARY KEY (id),
  CONSTRAINT match_pairs_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.mcq_options (
  id integer NOT NULL DEFAULT nextval('mcq_options_id_seq'::regclass),
  question_id integer NOT NULL,
  option_text character varying NOT NULL,
  option_audio_url text,
  is_correct boolean DEFAULT false,
  order_number integer NOT NULL,
  CONSTRAINT mcq_options_pkey PRIMARY KEY (id),
  CONSTRAINT mcq_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.pure_typing_data (
  id integer NOT NULL DEFAULT nextval('pure_typing_data_id_seq'::regclass),
  question_id integer NOT NULL UNIQUE,
  dutch_text text NOT NULL,
  dutch_audio_url text,
  correct_indonesian text NOT NULL,
  correct_indonesian_audio_url text,
  accepted_alternatives jsonb,
  CONSTRAINT pure_typing_data_pkey PRIMARY KEY (id),
  CONSTRAINT pure_typing_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.questions (
  id integer NOT NULL DEFAULT nextval('questions_id_seq'::regclass),
  lesson_id integer NOT NULL,
  question_type character varying NOT NULL CHECK (question_type::text = ANY (ARRAY['mcq'::character varying, 'translate_sentence'::character varying, 'listening'::character varying, 'match_pairs'::character varying, 'pure_typing'::character varying]::text[])),
  question_text text,
  question_audio_url text,
  order_number integer NOT NULL,
  points_full integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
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
CREATE TABLE public.translate_sentence_data (
  id integer NOT NULL DEFAULT nextval('translate_sentence_data_id_seq'::regclass),
  question_id integer NOT NULL UNIQUE,
  source_text text NOT NULL,
  source_audio_url text,
  correct_answer text NOT NULL,
  CONSTRAINT translate_sentence_data_pkey PRIMARY KEY (id),
  CONSTRAINT translate_sentence_data_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.translate_sentence_word_bank (
  id integer NOT NULL DEFAULT nextval('translate_sentence_word_bank_id_seq'::regclass),
  question_id integer NOT NULL,
  word text NOT NULL,
  correct_position integer NOT NULL,
  CONSTRAINT translate_sentence_word_bank_pkey PRIMARY KEY (id),
  CONSTRAINT translate_sentence_word_bank_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.user_achievements (
  user_id uuid NOT NULL,
  achievement_id integer NOT NULL,
  earned_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT user_achievements_pkey PRIMARY KEY (user_id, achievement_id),
  CONSTRAINT user_achievements_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT user_achievements_achievement_id_fkey FOREIGN KEY (achievement_id) REFERENCES public.achievements(id)
);
CREATE TABLE public.user_lesson_progress (
  user_id uuid NOT NULL,
  lesson_id integer NOT NULL,
  xp_earned integer DEFAULT 0,
  completed_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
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
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);