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

// ─── Question Types ─────────────────────────────────────────────

export type QuestionType =
  | 'mcq'
  | 'translate_sentence'
  | 'listening'
  | 'match_pairs'
  | 'pure_typing';

export interface Question {
  id: number;
  lesson_id: number;
  question_type: QuestionType;
  question_text: string | null;
  question_audio_url: string | null;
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
  is_correct: boolean;
  order_number: number;
}

export interface TranslateSentenceData {
  id: number;
  question_id: number;
  source_text: string;
  source_audio_url: string | null;
  correct_answer: string;
}

export interface TranslateSentenceWordBank {
  id: number;
  question_id: number;
  word: string;
  correct_position: number;
}

export interface ListeningWordBank {
  id: number;
  question_id: number;
  word: string;
  correct_position: number;
}

export interface MatchPairData {
  id: number;
  question_id: number;
  dutch_word: string;
  dutch_audio_url: string | null;
  indonesian_word: string;
  indonesian_audio_url: string | null;
  pair_number: number;
}

export interface PureTypingData {
  id: number;
  question_id: number;
  dutch_text: string;
  dutch_audio_url: string | null;
  correct_indonesian: string;
  correct_indonesian_audio_url: string | null;
  accepted_alternatives: string[] | null;
}

// ─── Composite Types for CMS ────────────────────────────────────

export interface QuestionWithMcq extends Question {
  question_type: 'mcq';
  mcq_options: McqOption[];
}

export interface QuestionWithTranslate extends Question {
  question_type: 'translate_sentence';
  translate_sentence_data: TranslateSentenceData;
  translate_sentence_word_bank: TranslateSentenceWordBank[];
}

export interface QuestionWithListening extends Question {
  question_type: 'listening';
  listening_word_bank: ListeningWordBank[];
}

export interface QuestionWithMatchPairs extends Question {
  question_type: 'match_pairs';
  match_pairs_data: MatchPairData[];
}

export interface QuestionWithPureTyping extends Question {
  question_type: 'pure_typing';
  pure_typing_data: PureTypingData;
}

export type QuestionWithData =
  | QuestionWithMcq
  | QuestionWithTranslate
  | QuestionWithListening
  | QuestionWithMatchPairs
  | QuestionWithPureTyping;

// ─── Users ──────────────────────────────────────────────────────

export interface User {
  id: string; // uuid
  name: string;
  email: string;
  is_admin: boolean;
  total_xp: number;
  current_streak: number;
  longest_streak: number;
  last_activity_date: string | null;
  created_at: string;
  updated_at: string;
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
  'lesson_id' | 'question_type' | 'question_text' | 'question_audio_url' | 'order_number' | 'points_full'
>;
export type UpdateQuestion = Partial<
  Pick<Question, 'question_text' | 'question_audio_url' | 'order_number' | 'points_full'>
>;

export type CreateMcqOption = Omit<McqOption, 'id'>;
export type CreateTranslateSentenceData = Omit<TranslateSentenceData, 'id'>;
export type CreateTranslateSentenceWordBank = Omit<TranslateSentenceWordBank, 'id'>;
export type CreateListeningWordBank = Omit<ListeningWordBank, 'id'>;
export type CreateMatchPairData = Omit<MatchPairData, 'id'>;
export type CreatePureTypingData = Omit<PureTypingData, 'id'>;

