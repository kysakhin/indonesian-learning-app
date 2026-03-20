import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import type { QuestionType, CreateMcqOption } from '@repo/shared';
import {
  createQuestion,
  createMcqOptions,
  createFillInBlankData,
  createConstructSentenceWordBank,
  createMatchPairs,
  createTypingData,
  getQuestions,
} from '../../lib/api';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { McqForm } from './forms/McqForm';
import { FillInBlankForm } from './forms/FillInBlankForm';
import { ConstructSentenceForm } from './forms/ConstructSentenceForm';
import { MatchPairsForm } from './forms/MatchPairsForm';
import { TypingForm } from './forms/TypingForm';
import { CircleDot, Languages, Headphones, Link2, Keyboard } from 'lucide-react';

const typeOptions: { value: QuestionType; label: string; icon: typeof CircleDot; color: string }[] = [
  { value: 'mcq', label: 'Multiple Choice', icon: CircleDot, color: '#3b82f6' },
  { value: 'fill_in_blank', label: 'Fill In Blank', icon: Languages, color: '#22c55e' },
  { value: 'construct_sentence', label: 'Construct Sentence', icon: Headphones, color: '#a855f7' },
  { value: 'match_pairs', label: 'Match Pairs', icon: Link2, color: '#f97316' },
  { value: 'typing', label: 'Typing', icon: Keyboard, color: '#ef4444' },
];

export function QuestionCreatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const lessonId = Number(searchParams.get('lessonId'));

  const [step, setStep] = useState<'type' | 'data'>('type');
  const [selectedType, setSelectedType] = useState<QuestionType | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [points, setPoints] = useState(10);

  const handleTypeSelect = (type: QuestionType) => {
    setSelectedType(type);
    setStep('data');
  };

  const createBaseQuestion = async () => {
    const existing = await getQuestions(lessonId);
    return createQuestion({
      lesson_id: lessonId,
      question_type: selectedType!,
      question_text: questionText || null,
      question_audio_url: null,
      order_number: existing.length + 1,
      points_full: points,
    });
  };

  const handleMcqSave = async (options: Omit<CreateMcqOption, 'question_id'>[]) => {
    const question = await createBaseQuestion();
    await createMcqOptions(options.map((o) => ({ ...o, question_id: question.id })));
    navigate(`/lessons/${lessonId}`);
  };

  const handleFillInBlankSave = async (data: {
    sentence_template: string;
    correct_answer: string;
    accepted_alternatives: string[];
    correct_answer_audio_url: string | null;
  }) => {
    const question = await createBaseQuestion();
    await createFillInBlankData({
      question_id: question.id,
      sentence_template: data.sentence_template,
      correct_answer: data.correct_answer,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
      correct_answer_audio_url: data.correct_answer_audio_url,
    });
    navigate(`/lessons/${lessonId}`);
  };

  const handleConstructSentenceSave = async (data: {
    word_bank: { word: string; correct_position: number; is_distractor: boolean }[];
  }) => {
    const question = await createBaseQuestion();
    await createConstructSentenceWordBank(
      data.word_bank.map((w) => ({ ...w, question_id: question.id }))
    );
    navigate(`/lessons/${lessonId}`);
  };

  const handleMatchPairsSave = async (
    pairs: {
      dutch_word: string;
      dutch_audio_url: string | null;
      indonesian_word: string;
      indonesian_audio_url: string | null;
      pair_number: number;
    }[]
  ) => {
    const question = await createBaseQuestion();
    await createMatchPairs(pairs.map((p) => ({ ...p, question_id: question.id })));
    navigate(`/lessons/${lessonId}`);
  };

  const handleTypingSave = async (data: {
    dutch_text: string | null;
    dutch_audio_url: string | null;
    correct_indonesian: string;
    correct_indonesian_audio_url: string | null;
    accepted_alternatives: string[];
  }) => {
    const question = await createBaseQuestion();
    await createTypingData({
      question_id: question.id,
      dutch_text: data.dutch_text,
      dutch_audio_url: data.dutch_audio_url,
      correct_indonesian: data.correct_indonesian,
      correct_indonesian_audio_url: data.correct_indonesian_audio_url,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
    });
    navigate(`/lessons/${lessonId}`);
  };

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: 'Levels', to: '/levels' },
          { label: 'Lesson', to: `/lessons/${lessonId}` },
          { label: 'New Question' },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-6">Create Question</h1>

      {/* Step 1: Pick type */}
      {step === 'type' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {typeOptions.map(({ value, label, icon: Icon, color }) => (
            <button
              key={value}
              onClick={() => handleTypeSelect(value)}
              className="flex items-center gap-3 rounded-xl border-2 border-gray-200 bg-white p-4 text-left transition hover:border-blue-400 hover:shadow-md"
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ backgroundColor: color + '15', color }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="font-medium text-gray-800">{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Step 2: Base + type-specific data */}
      {step === 'data' && selectedType && (
        <div className="space-y-6">
          <div className="mb-4 inline-flex items-center rounded-full px-3 py-1 text-sm font-medium"
            style={{
              backgroundColor: typeOptions.find((t) => t.value === selectedType)!.color + '15',
              color: typeOptions.find((t) => t.value === selectedType)!.color,
            }}
          >
            {typeOptions.find((t) => t.value === selectedType)!.label}
          </div>

          <div className="space-y-4 rounded-lg border border-gray-200 p-4">
            <FormField label="Question Text">
              <Input
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Enter question text (or leave empty if not needed)"
              />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Points">
                <Input
                  type="number"
                  min={1}
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                  required
                />
              </FormField>
            </div>
          </div>

          <div className="flex justify-start">
            <Button variant="secondary" type="button" onClick={() => setStep('type')}>
              Back
            </Button>
          </div>

          {selectedType === 'mcq' && (
            <McqForm onSave={handleMcqSave} />
          )}
          {selectedType === 'fill_in_blank' && (
            <FillInBlankForm onSave={handleFillInBlankSave} />
          )}
          {selectedType === 'construct_sentence' && (
            <ConstructSentenceForm onSave={handleConstructSentenceSave} />
          )}
          {selectedType === 'match_pairs' && (
            <MatchPairsForm onSave={handleMatchPairsSave} />
          )}
          {selectedType === 'typing' && (
            <TypingForm onSave={handleTypingSave} />
          )}
        </div>
      )}
    </div>
  );
}
