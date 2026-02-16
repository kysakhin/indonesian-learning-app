import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import type { QuestionType, CreateMcqOption } from '@repo/shared';
import {
  createQuestion,
  createMcqOptions,
  createTranslateSentenceData,
  createTranslateWordBank,
  createListeningWordBank,
  createMatchPairs,
  createPureTypingData,
  getQuestions,
} from '../../lib/api';
import { FormField, Input, Select, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { McqForm } from './forms/McqForm';
import { TranslateSentenceForm } from './forms/TranslateSentenceForm';
import { ListeningForm } from './forms/ListeningForm';
import { MatchPairsForm } from './forms/MatchPairsForm';
import { PureTypingForm } from './forms/PureTypingForm';
import { CircleDot, Languages, Headphones, Link2, Keyboard } from 'lucide-react';

const typeOptions: { value: QuestionType; label: string; icon: typeof CircleDot; color: string }[] = [
  { value: 'mcq', label: 'Multiple Choice', icon: CircleDot, color: '#3b82f6' },
  { value: 'translate_sentence', label: 'Translate Sentence', icon: Languages, color: '#22c55e' },
  { value: 'listening', label: 'Listening', icon: Headphones, color: '#a855f7' },
  { value: 'match_pairs', label: 'Match Pairs', icon: Link2, color: '#f97316' },
  { value: 'pure_typing', label: 'Pure Typing', icon: Keyboard, color: '#ef4444' },
];

export function QuestionCreatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const lessonId = Number(searchParams.get('lessonId'));

  const [step, setStep] = useState<'type' | 'base' | 'data'>('type');
  const [selectedType, setSelectedType] = useState<QuestionType | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [questionAudio, setQuestionAudio] = useState('');
  const [points, setPoints] = useState(10);
  const [createdQuestionId, setCreatedQuestionId] = useState<number | null>(null);

  const handleTypeSelect = (type: QuestionType) => {
    setSelectedType(type);
    setStep('base');
  };

  const handleBaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = await getQuestions(lessonId);
    const question = await createQuestion({
      lesson_id: lessonId,
      question_type: selectedType!,
      question_text: questionText || null,
      question_audio_url: questionAudio || null,
      order_number: existing.length + 1,
      points_full: points,
    });
    setCreatedQuestionId(question.id);
    setStep('data');
  };

  const handleMcqSave = async (options: Omit<CreateMcqOption, 'question_id'>[]) => {
    await createMcqOptions(options.map((o) => ({ ...o, question_id: createdQuestionId! })));
    navigate(`/lessons/${lessonId}`);
  };

  const handleTranslateSave = async (data: {
    source_text: string;
    source_audio_url: string | null;
    correct_answer: string;
    word_bank: { word: string; correct_position: number }[];
  }) => {
    const qId = createdQuestionId!;
    await createTranslateSentenceData({
      question_id: qId,
      source_text: data.source_text,
      source_audio_url: data.source_audio_url,
      correct_answer: data.correct_answer,
    });
    if (data.word_bank.length > 0) {
      await createTranslateWordBank(
        data.word_bank.map((w) => ({ ...w, question_id: qId }))
      );
    }
    navigate(`/lessons/${lessonId}`);
  };

  const handleListeningSave = async (data: {
    word_bank: { word: string; correct_position: number }[];
  }) => {
    await createListeningWordBank(
      data.word_bank.map((w) => ({ ...w, question_id: createdQuestionId! }))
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
    await createMatchPairs(pairs.map((p) => ({ ...p, question_id: createdQuestionId! })));
    navigate(`/lessons/${lessonId}`);
  };

  const handlePureTypingSave = async (data: {
    dutch_text: string;
    dutch_audio_url: string | null;
    correct_indonesian: string;
    correct_indonesian_audio_url: string | null;
    accepted_alternatives: string[];
  }) => {
    await createPureTypingData({
      question_id: createdQuestionId!,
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

      {/* Step 2: Base question fields */}
      {step === 'base' && (
        <form onSubmit={handleBaseSubmit} className="space-y-4">
          <div className="mb-4 inline-flex items-center rounded-full px-3 py-1 text-sm font-medium"
            style={{
              backgroundColor: typeOptions.find((t) => t.value === selectedType)!.color + '15',
              color: typeOptions.find((t) => t.value === selectedType)!.color,
            }}
          >
            {typeOptions.find((t) => t.value === selectedType)!.label}
          </div>

          <FormField label="Question Text">
            <Input
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Enter question text (or leave empty for audio-only)"
            />
          </FormField>
          <FormField label="Question Audio URL (optional)">
            <Input
              value={questionAudio}
              onChange={(e) => setQuestionAudio(e.target.value)}
              placeholder="https://..."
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
          <div className="flex justify-between pt-2">
            <Button variant="secondary" type="button" onClick={() => setStep('type')}>
              Back
            </Button>
            <Button type="submit">Next →</Button>
          </div>
        </form>
      )}

      {/* Step 3: Type-specific data */}
      {step === 'data' && createdQuestionId && (
        <>
          {selectedType === 'mcq' && (
            <McqForm questionId={createdQuestionId} onSave={handleMcqSave} />
          )}
          {selectedType === 'translate_sentence' && (
            <TranslateSentenceForm onSave={handleTranslateSave} />
          )}
          {selectedType === 'listening' && (
            <ListeningForm onSave={handleListeningSave} />
          )}
          {selectedType === 'match_pairs' && (
            <MatchPairsForm onSave={handleMatchPairsSave} />
          )}
          {selectedType === 'pure_typing' && (
            <PureTypingForm onSave={handlePureTypingSave} />
          )}
        </>
      )}
    </div>
  );
}
