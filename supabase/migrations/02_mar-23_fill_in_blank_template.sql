-- 2026-03-23: Store fill-in-blank sentence (with ___) on questions.question_text;
-- drop redundant fill_in_blank_data.sentence_template.

UPDATE public.questions q
SET question_text = f.sentence_template
FROM public.fill_in_blank_data f
WHERE q.id = f.question_id
  AND q.question_type = 'fill_in_blank';

ALTER TABLE public.fill_in_blank_data
  DROP COLUMN IF EXISTS sentence_template;
