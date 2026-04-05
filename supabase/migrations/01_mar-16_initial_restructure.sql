-- Migrations v1;

-- Remove achievements (not needed for v1)
DROP TABLE IF EXISTS public.user_achievements CASCADE;
DROP TABLE IF EXISTS public.achievements CASCADE;

-- Remove translation tables (merged into MCQ)
DROP TABLE IF EXISTS public.translate_sentence_word_bank CASCADE;
DROP TABLE IF EXISTS public.translate_sentence_data CASCADE;


-- Rename pure_typing_data to typing_data
ALTER TABLE public.pure_typing_data RENAME TO typing_data;

-- Rename listening_word_bank to construct_sentence_word_bank
ALTER TABLE public.listening_word_bank RENAME TO construct_sentence_word_bank;


-- Add is_distractor to construct_sentence_word_bank
ALTER TABLE public.construct_sentence_word_bank
  ADD COLUMN IF NOT EXISTS is_distractor boolean DEFAULT false;

-- Add status to user_lesson_progress
ALTER TABLE public.user_lesson_progress
  ADD COLUMN IF NOT EXISTS status character varying DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'completed'));

-- Add last_lesson_id to users for "continue where you left off"
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS last_lesson_id integer REFERENCES public.lessons(id) ON DELETE SET NULL;



-- GPT cuz errored for the below queries

SELECT DISTINCT question_type
FROM public.questions;

ALTER TABLE public.questions
DROP CONSTRAINT IF EXISTS valid_question_type;

UPDATE public.questions
SET question_type = 'typing'
WHERE question_type = 'pure_typing';

UPDATE public.questions
SET question_type = 'construct_sentence'
WHERE question_type = 'translate_sentence';

UPDATE public.questions
SET question_type = 'fill_in_blank'
WHERE question_type = 'listening';

-- End GPT



-- Drop old constraint
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_question_type_check;

-- Add new constraint with 5 types (mcq, fill_in_blank, construct_sentence, typing, match_pairs)
ALTER TABLE public.questions
  ADD CONSTRAINT questions_question_type_check
    CHECK (question_type IN ('mcq', 'fill_in_blank', 'construct_sentence', 'typing', 'match_pairs'));


-- Create sequence
CREATE SEQUENCE IF NOT EXISTS fill_in_blank_data_id_seq;

-- Create table
CREATE TABLE public.fill_in_blank_data (
  id integer NOT NULL DEFAULT nextval('fill_in_blank_data_id_seq'::regclass),
  question_id integer NOT NULL UNIQUE,
  sentence_template text NOT NULL, -- e.g., "Saya ___ nasi goreng"
  correct_answer text NOT NULL, -- e.g., "makan"
  accepted_alternatives jsonb, -- ["makan", "memakan"]
  correct_answer_audio_url text,
  CONSTRAINT fill_in_blank_data_pkey PRIMARY KEY (id),
  CONSTRAINT fill_in_blank_data_question_id_fkey 
    FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE
);

-- Set sequence ownership
ALTER SEQUENCE fill_in_blank_data_id_seq OWNED BY public.fill_in_blank_data.id;


-- Create table for allowed student emails
CREATE TABLE public.allowed_emails (
  email character varying PRIMARY KEY,
  student_name character varying, -- Optional: track who this email is for
  added_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
  added_by uuid REFERENCES public.users(id) ON DELETE SET NULL
);

-- Add column to users to track which email they registered with
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS whitelisted_email character varying REFERENCES public.allowed_emails(email);


--
-- Sections -> Levels
ALTER TABLE public.sections
  DROP CONSTRAINT IF EXISTS sections_level_id_fkey,
  ADD CONSTRAINT sections_level_id_fkey 
    FOREIGN KEY (level_id) REFERENCES public.levels(id) ON DELETE CASCADE;

-- Lessons -> Sections
ALTER TABLE public.lessons
  DROP CONSTRAINT IF EXISTS lessons_section_id_fkey,
  ADD CONSTRAINT lessons_section_id_fkey 
    FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE;

-- Questions -> Lessons
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_lesson_id_fkey,
  ADD CONSTRAINT questions_lesson_id_fkey 
    FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;

-- MCQ Options -> Questions
ALTER TABLE public.mcq_options
  DROP CONSTRAINT IF EXISTS mcq_options_question_id_fkey,
  ADD CONSTRAINT mcq_options_question_id_fkey 
    FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;

-- Typing Data -> Questions
ALTER TABLE public.typing_data
  DROP CONSTRAINT IF EXISTS pure_typing_data_question_id_fkey,
  ADD CONSTRAINT typing_data_question_id_fkey 
    FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;

-- Construct Sentence Word Bank -> Questions
ALTER TABLE public.construct_sentence_word_bank
  DROP CONSTRAINT IF EXISTS listening_word_bank_question_id_fkey,
  ADD CONSTRAINT construct_sentence_word_bank_question_id_fkey 
    FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;

-- Match Pairs -> Questions
ALTER TABLE public.match_pairs_data
  DROP CONSTRAINT IF EXISTS match_pairs_data_question_id_fkey,
  ADD CONSTRAINT match_pairs_data_question_id_fkey 
    FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;

-- User Lesson Progress -> Lessons
ALTER TABLE public.user_lesson_progress
  DROP CONSTRAINT IF EXISTS user_lesson_progress_lesson_id_fkey,
  ADD CONSTRAINT user_lesson_progress_lesson_id_fkey 
    FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;

-- User Question Attempts -> Questions
ALTER TABLE public.user_question_attempts
  DROP CONSTRAINT IF EXISTS user_question_attempts_question_id_fkey,
  ADD CONSTRAINT user_question_attempts_question_id_fkey 
    FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;
--


-- Modified trigger function to check whitelist
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if email is in whitelist
  IF NOT EXISTS (SELECT 1 FROM public.allowed_emails WHERE email = NEW.email) THEN
    RAISE EXCEPTION 'Email % is not authorized to register', NEW.email;
  END IF;

  -- Create user record
  INSERT INTO public.users (id, email, name, whitelisted_email)
  VALUES (
    NEW.id, 
    NEW.email, 
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    NEW.email
  );
  
  RETURN NEW;
END;
$$;

-- Trigger should already exist, but if you need to recreate it:
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
