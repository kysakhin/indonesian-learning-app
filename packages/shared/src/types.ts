export interface Lesson {
  id: string;
  title: string;
  level_id: string;
}

export interface Question {
  id: string;
  question_text: string;
  question_type: 'multiple_choice' | 'fill_in_the_blank' | 'translation' | 'word_order';
  difficulty: 'easy' | 'medium' | 'hard';
  choices?: string[]; // For multiple_choice type
  correct_answer: string | string[]; // string[] for word_order type
  points: number;
}

