// ─── Content Hierarchy ───────────────────────────────────────────

export interface Level {
  id: number;
  name: string;
  order_number: number;
  created_at: string;
  updated_at: string;
}

export interface Section {
  id: number;
  level_id: number;
  name: string;
  order_number: number;
  created_at: string;
  updated_at: string;
}

export interface Lesson {
  id: number;
  section_id: number;
  name: string;
  order_number: number;
  created_at: string;
  updated_at: string;
}

// ─── Image Crop Data ────────────────────────────────────────────

export interface ImageCropData {
  x: number;       // crop origin X (0-1 normalized)
  y: number;       // crop origin Y (0-1 normalized)
  width: number;   // crop width (0-1 normalized)
  height: number;  // crop height (0-1 normalized)
  rotation?: number; // optional rotation in degrees
}

// ─── Question Types ─────────────────────────────────────────────

export type QuestionType =
  | 'mcq'
  | 'fill_in_blank'
  | 'construct_sentence'
  | 'match_pairs'
  | 'typing';

export interface TermCard {
  term: string;
  definition: string;
  term_audio_url?: string | null;
  definition_audio_url?: string | null;
  source_question_id: number;
  source_type: QuestionType;
}

export interface Question {
  id: number;
  lesson_id: number;
  question_type: QuestionType;
  question_text: string;
  question_image_url: string | null;
  image_crop_data: ImageCropData | null;
  order_number: number;
  points_full: number;
  created_at: string;
  updated_at: string;
}

// ─── Question-Type Auxiliary Data ───────────────────────────────

export interface McqOption {
  id: number;
  question_id: number;
  option_text: string;
  option_audio_url: string | null;
  option_image_url: string | null;
  image_crop_data: ImageCropData | null;
  is_correct: boolean;
  order_number: number;
}

export interface FillInBlankData {
  id: number;
  question_id: number;
  correct_answer: string;
  accepted_alternatives: string[] | null;
  correct_answer_audio_url: string | null;
}

export interface ConstructSentenceWordBank {
  id: number;
  question_id: number;
  word: string;
  correct_position: number;
  is_distractor: boolean;
  word_audio_url: string | null;
}

export interface MatchPairData {
  id: number;
  question_id: number;
  dutch_word: string;
  indonesian_word: string;
  indonesian_audio_url: string | null;
  indonesian_image_url: string | null;
  image_crop_data: ImageCropData | null;
  pair_number: number;
}

export interface TypingData {
  id: number;
  question_id: number;
  correct_indonesian: string;
  correct_indonesian_audio_url: string | null;
  accepted_alternatives: string[] | null;
}

// ─── Composite Types for CMS ────────────────────────────────────

export interface QuestionWithMcq extends Question {
  question_type: 'mcq';
  mcq_options: McqOption[];
}

export interface QuestionWithFillInBlank extends Question {
  question_type: 'fill_in_blank';
  fill_in_blank_data: FillInBlankData;
}

export interface QuestionWithConstructSentence extends Question {
  question_type: 'construct_sentence';
  construct_sentence_word_bank: ConstructSentenceWordBank[];
}

export interface QuestionWithMatchPairs extends Question {
  question_type: 'match_pairs';
  match_pairs_data: MatchPairData[];
}

export interface QuestionWithTyping extends Question {
  question_type: 'typing';
  typing_data: TypingData;
}

export type QuestionWithData =
  | QuestionWithMcq
  | QuestionWithFillInBlank
  | QuestionWithConstructSentence
  | QuestionWithMatchPairs
  | QuestionWithTyping;

// ─── Users ──────────────────────────────────────────────────────

export interface User {
  id: string; // uuid
  name: string;
  email: string;
  avatar_url: string | null;
  is_admin: boolean;
  total_xp: number;
  current_streak: number;
  longest_streak: number;
  last_activity_date: string | null;
  last_lesson_id: number | null;
  last_grammar_topic_id: number | null;
  whitelisted_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface AllowedEmail {
  email: string;
  student_name: string | null;
  added_at: string;
  added_by: string | null;
  access_starts_at: string;
  access_ends_at: string | null;
  is_trial: boolean;
  revoked_at: string | null;
}

/** Payload for creating/updating a row in the CMS (email is normalized server-side). */
export interface AllowedEmailUpsert {
  email: string;
  student_name?: string | null;
  access_starts_at?: string;
  access_ends_at?: string | null;
  is_trial?: boolean;
  revoked_at?: string | null;
}

export type AppAccessReason =
  | 'ok'
  | 'not_authenticated'
  | 'no_profile'
  | 'not_whitelisted'
  | 'revoked'
  | 'not_started'
  | 'expired'
  | 'unknown';

export interface AppAccessResult {
  allowed: boolean;
  reason: AppAccessReason;
  is_trial: boolean;
  access_ends_at: string | null;
  access_starts_at?: string | null;
}

export interface WeeklyLeaderboardRow {
  rank: number;
  user_id: string;
  name: string;
  avatar_url: string | null;
  weekly_xp: number;
  current_streak: number;
  is_current_user: boolean;
}

export interface UserLessonProgress {
  user_id: string; // uuid
  lesson_id: number;
  xp_earned: number;
  status: 'not_started' | 'in_progress' | 'completed';
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserQuestionAttempt {
  id: number;
  user_id: string;
  question_id: number;
  attempt_number: number;
  is_correct: boolean;
  xp_earned: number;
  user_answer: string | null;
  time_taken_seconds: number | null;
  attempted_at: string;
}

export interface UserStreakHistory {
  user_id: string;
  activity_date: string;
  xp_earned_that_day: number;
}

// ─── Create / Update DTOs ───────────────────────────────────────

export type CreateLevel = Pick<Level, 'name' | 'order_number'>;
export type UpdateLevel = Partial<CreateLevel>;

export type CreateSection = Pick<Section, 'level_id' | 'name' | 'order_number'>;
export type UpdateSection = Partial<Pick<Section, 'name' | 'order_number'>>;

export type CreateLesson = Pick<Lesson, 'section_id' | 'name' | 'order_number'>;
export type UpdateLesson = Partial<Pick<Lesson, 'name' | 'order_number'>>;

export type CreateQuestion = Pick<
  Question,
  'lesson_id' | 'question_type' | 'question_text' | 'order_number' | 'points_full'
> & {
  question_image_url?: string | null;
  image_crop_data?: ImageCropData | null;
};
export type UpdateQuestion = Partial<
  Pick<Question, 'question_text' | 'order_number' | 'points_full' | 'question_image_url' | 'image_crop_data'>
>;

export type CreateMcqOption = Omit<McqOption, 'id'>;
export type CreateFillInBlankData = Omit<FillInBlankData, 'id'>;
export type CreateConstructSentenceWordBank = Omit<ConstructSentenceWordBank, 'id' | 'word_audio_url'> & {
  word_audio_url?: string | null;
};
export type CreateMatchPairData = Omit<MatchPairData, 'id'>;
export type CreateTypingData = Omit<TypingData, 'id'>;

// ─── Grammar ────────────────────────────────────────────────

export interface GrammarTopic {
  id: number;
  name: string;
  explanation_html: string | null;
  order_number: number;
  created_at: string;
  updated_at: string;
}

export interface GrammarQuestion {
  id: number;
  grammar_topic_id: number;
  question_type: QuestionType;
  question_text: string;
  question_image_url: string | null;
  image_crop_data: ImageCropData | null;
  order_number: number;
  points_full: number;
  created_at: string;
  updated_at: string;
}

export interface UserGrammarProgress {
  user_id: string;
  grammar_topic_id: number;
  status: 'not_started' | 'in_progress' | 'completed';
  xp_earned: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Grammar QuestionWithData (reuse same satellite types) ───

export interface GrammarQuestionWithMcq extends GrammarQuestion {
  question_type: 'mcq';
  mcq_options: McqOption[];
}

export interface GrammarQuestionWithFillInBlank extends GrammarQuestion {
  question_type: 'fill_in_blank';
  fill_in_blank_data: FillInBlankData;
}

export interface GrammarQuestionWithConstructSentence extends GrammarQuestion {
  question_type: 'construct_sentence';
  construct_sentence_word_bank: ConstructSentenceWordBank[];
}

export interface GrammarQuestionWithMatchPairs extends GrammarQuestion {
  question_type: 'match_pairs';
  match_pairs_data: MatchPairData[];
}

export interface GrammarQuestionWithTyping extends GrammarQuestion {
  question_type: 'typing';
  typing_data: TypingData;
}

export type GrammarQuestionWithData =
  | GrammarQuestionWithMcq
  | GrammarQuestionWithFillInBlank
  | GrammarQuestionWithConstructSentence
  | GrammarQuestionWithMatchPairs
  | GrammarQuestionWithTyping;

// ─── Grammar Create / Update DTOs ───────────────────────────

export type CreateGrammarTopic = Pick<GrammarTopic, 'name' | 'order_number'> & {
  explanation_html?: string | null;
};
export type UpdateGrammarTopic = Partial<Omit<GrammarTopic, 'id' | 'created_at' | 'updated_at'>>;

export type CreateGrammarQuestion = Pick<
  GrammarQuestion,
  'grammar_topic_id' | 'question_type' | 'question_text' | 'order_number' | 'points_full'
> & {
  question_image_url?: string | null;
  image_crop_data?: ImageCropData | null;
};
export type UpdateGrammarQuestion = Partial<
  Pick<GrammarQuestion, 'question_text' | 'order_number' | 'points_full' | 'question_image_url' | 'image_crop_data'>
>;

// ─── TTS Contracts ─────────────────────────────────────────────

export interface GenerateTtsRequest {
  text: string;
  languageCode?: string;
  speakingRate?: number;
  prefix?: string;
}

export interface GenerateTtsResponse {
  audioUrl: string;
  path: string;
}
