# Question Types

The current app supports five question types. Lesson questions live in `questions`; grammar questions live in `grammar_questions`. Both use the same `question_type` values and the same satellite tables for type-specific payloads.

Satellite rows attach to either:

- `question_id` for lesson questions
- `grammar_question_id` for grammar questions

## 1. MCQ

Tables:

- `questions` or `grammar_questions`
- `mcq_options`

Mobile UI:

- `apps/mobile/components/practice/McqQuestion.tsx`

Behavior:

- Shows a prompt and multiple options.
- Options can include text, audio, images, and crop data.
- One or more option rows can be marked with `is_correct`, depending on content rules.

## 2. Fill In Blank

Tables:

- `questions` or `grammar_questions`
- `fill_in_blank_data`

Mobile UI:

- `apps/mobile/components/practice/FillInBlankQuestion.tsx`

Behavior:

- Learner fills the missing answer.
- Stores `correct_answer`, optional `accepted_alternatives`, and optional `correct_answer_audio_url`.

## 3. Construct Sentence

Tables:

- `questions` or `grammar_questions`
- `construct_sentence_word_bank`

Mobile UI:

- `apps/mobile/components/practice/ConstructSentenceQuestion.tsx`

Behavior:

- Learner constructs the correct sentence from a word bank.
- Each word has a `correct_position`.
- Rows can be marked as distractors with `is_distractor`.
- Words can have optional audio URLs.

## 4. Typing

Tables:

- `questions` or `grammar_questions`
- `typing_data`

Mobile UI:

- `apps/mobile/components/practice/TypingQuestion.tsx`

Behavior:

- Learner types the Indonesian answer.
- Stores `correct_indonesian`, optional `accepted_alternatives`, and optional audio.

## 5. Match Pairs

Tables:

- `questions` or `grammar_questions`
- `match_pairs_data`

Mobile UI:

- `apps/mobile/components/practice/MatchPairsQuestion.tsx`

Behavior:

- Learner matches Dutch words with Indonesian words.
- Indonesian side can include audio, images, and crop data.
