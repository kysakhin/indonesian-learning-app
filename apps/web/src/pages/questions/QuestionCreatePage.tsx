import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import type { QuestionType, CreateMcqOption, ImageCropData } from '@repo/shared';
import {
  createQuestion,
  createMcqOptions,
  createFillInBlankData,
  createConstructSentenceWordBank,
  createMatchPairs,
  createTypingData,
  getQuestions,
  generateTtsAudio,
  updateFillInBlankAudioUrl,
  updateConstructSentenceWordAudioUrl,
  updateMatchPairAudioUrls,
  updateTypingDataAudioUrl,
} from '../../lib/api';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ImageUploader } from '../../components/ImageUploader';
import { McqForm } from './forms/McqForm';
import { FillInBlankForm, buildFillInBlankTtsText } from './forms/FillInBlankForm';
import { ConstructSentenceForm } from './forms/ConstructSentenceForm';
import { MatchPairsForm } from './forms/MatchPairsForm';
import { TypingForm } from './forms/TypingForm';
import { CircleDot, Type, ListOrdered, Link2, Keyboard } from 'lucide-react';

const typeOptions: { value: QuestionType; label: string; icon: typeof CircleDot; color: string }[] = [
  { value: 'mcq', label: 'Multiple Choice', icon: CircleDot, color: '#3b82f6' },
  { value: 'fill_in_blank', label: 'Fill In Blank', icon: Type, color: '#22c55e' },
  { value: 'construct_sentence', label: 'Construct Sentence', icon: ListOrdered, color: '#a855f7' },
  { value: 'match_pairs', label: 'Match Pairs', icon: Link2, color: '#f97316' },
  { value: 'typing', label: 'Typing', icon: Keyboard, color: '#ef4444' },
];

/** Generate TTS only when there is no existing URL. Returns the new URL or null. */
async function generateTtsIfNeeded(
  text: string | null | undefined,
  languageCode: 'id-ID' | 'nl-NL',
  prefix: string
): Promise<string | null> {
  if (!text?.trim()) return null;
  try {
    const result = await generateTtsAudio({ text: text.trim(), languageCode, prefix });
    return result.audioUrl;
  } catch (err) {
    console.error(`TTS generation failed for "${text}":`, err);
    return null;
  }
}

export function QuestionCreatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const lessonId = Number(searchParams.get('lessonId'));

  const [step, setStep] = useState<'type' | 'data'>('type');
  const [selectedType, setSelectedType] = useState<QuestionType | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [points, setPoints] = useState(10);
  const [fillBlankSentenceError, setFillBlankSentenceError] = useState('');
  const [commonSaveError, setCommonSaveError] = useState('');

  // Question-level image (used for fill_in_blank)
  const [questionImageUrl, setQuestionImageUrl] = useState<string | null>(null);
  const [imageCropData, setImageCropData] = useState<ImageCropData | null>(null);

  const handleTypeSelect = (type: QuestionType) => {
    setSelectedType(type);
    setStep('data');
  };

  const validateCreateContext = (): boolean => {
    setCommonSaveError('');
    if (!Number.isFinite(lessonId) || lessonId <= 0) {
      setCommonSaveError('Invalid lesson. Open this screen from a lesson again.');
      return false;
    }
    if (!Number.isFinite(points) || points < 1) {
      setCommonSaveError('Points must be at least 1.');
      return false;
    }
    return true;
  };

  const createBaseQuestion = async () => {
    const existing = await getQuestions(lessonId);
    return createQuestion({
      lesson_id: lessonId,
      question_type: selectedType!,
      question_text: questionText,
      order_number: existing.length + 1,
      points_full: points,
      question_image_url: questionImageUrl,
      image_crop_data: imageCropData,
    });
  };

  const handleMcqSave = async (options: Omit<CreateMcqOption, 'question_id'>[]) => {
    if (!validateCreateContext()) return;
    const question = await createBaseQuestion();
    await createMcqOptions(options.map((o) => ({ ...o, question_id: question.id })));
    navigate(`/lessons/${lessonId}`);
  };

  const handleFillInBlankSave = async (data: {
    correct_answer: string;
    accepted_alternatives: string[];
  }) => {
    if (!validateCreateContext()) return;
    const question = await createBaseQuestion();
    await createFillInBlankData({
      question_id: question.id,
      correct_answer: data.correct_answer,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
      correct_answer_audio_url: null,
    });

    // Auto-generate TTS for the full sentence with blank filled in (Indonesian)
    const audioUrl = await generateTtsIfNeeded(
      buildFillInBlankTtsText(questionText, data.correct_answer),
      'id-ID',
      'fill-blank-answer'
    );
    if (audioUrl) {
      await updateFillInBlankAudioUrl(question.id, audioUrl);
    }

    navigate(`/lessons/${lessonId}`);
  };

  const handleConstructSentenceSave = async (data: {
    word_bank: { word: string; correct_position: number; is_distractor: boolean }[];
  }) => {
    if (!validateCreateContext()) return;
    const question = await createBaseQuestion();
    const savedWords = await createConstructSentenceWordBank(
      data.word_bank.map((w) => ({ ...w, question_id: question.id }))
    );

    // Auto-generate TTS for each word (Indonesian) so mobile can play per-word audio.
    await Promise.all(
      savedWords.map(async (w) => {
        if (w.word_audio_url) return;
        const audioUrl = await generateTtsIfNeeded(w.word, 'id-ID', 'construct-word');
        if (audioUrl) {
          await updateConstructSentenceWordAudioUrl(w.id, audioUrl);
        }
      })
    );

    navigate(`/lessons/${lessonId}`);
  };

  const handleMatchPairsSave = async (
    pairs: {
      dutch_word: string;
      indonesian_word: string;
      pair_number: number;
      indonesian_image_url?: string | null;
      image_crop_data?: ImageCropData | null;
    }[]
  ) => {
    if (!validateCreateContext()) return;
    const question = await createBaseQuestion();
    const savedPairs = await createMatchPairs(
      pairs.map((p) => ({
        question_id: question.id,
        dutch_word: p.dutch_word,
        indonesian_word: p.indonesian_word,
        pair_number: p.pair_number,
        indonesian_audio_url: null,
        indonesian_image_url: p.indonesian_image_url ?? null,
        image_crop_data: p.image_crop_data ?? null,
      }))
    );

    // Auto-generate TTS for each pair (Indonesian words only)
    await Promise.all(
      savedPairs.map(async (pair) => {
        const audioUrl = await generateTtsIfNeeded(pair.indonesian_word, 'id-ID', 'match-pair-indo');
        if (audioUrl) {
          await updateMatchPairAudioUrls(pair.id, { indonesian_audio_url: audioUrl });
        }
      })
    );

    navigate(`/lessons/${lessonId}`);
  };

  const handleTypingSave = async (data: {
    correct_indonesian: string;
    accepted_alternatives: string[];
  }) => {
    if (!validateCreateContext()) return;
    const question = await createBaseQuestion();
    await createTypingData({
      question_id: question.id,
      correct_indonesian: data.correct_indonesian,
      correct_indonesian_audio_url: null,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
    });

    // Auto-generate TTS for the Indonesian text (this is what students hear)
    const audioUrl = await generateTtsIfNeeded(data.correct_indonesian, 'id-ID', 'typing-answer');
    if (audioUrl) {
      await updateTypingDataAudioUrl(question.id, audioUrl);
    }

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
        <div className="flex flex-col gap-3">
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
            <FormField
              label="Question Text"
              required={selectedType === 'fill_in_blank'}
              error={selectedType === 'fill_in_blank' ? fillBlankSentenceError || undefined : undefined}
            >
              <Input
                value={questionText}
                onChange={(e) => {
                  setQuestionText(e.target.value);
                  if (fillBlankSentenceError) setFillBlankSentenceError('');
                  if (commonSaveError) setCommonSaveError('');
                }}
                placeholder={
                  selectedType === 'fill_in_blank'
                    ? 'Sentence with blank, e.g. Saya ___ nasi goreng'
                    : 'Enter question text (or leave empty if not needed)'
                }
                required={selectedType === 'fill_in_blank'}
              />
            </FormField>

            {/* Question-level image — only for fill_in_blank */}
            {selectedType === 'fill_in_blank' && (
              <FormField label="Visual Hint Image (optional)">
                <ImageUploader
                  imageUrl={questionImageUrl}
                  cropData={imageCropData}
                  onImageChange={(url, crop) => {
                    setQuestionImageUrl(url);
                    setImageCropData(crop);
                  }}
                  storagePath="fill-in-blank"
                />
              </FormField>
            )}

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Points" required>
                <Input
                  type="number"
                  min={1}
                  value={points}
                  onChange={(e) => {
                    setPoints(Number(e.target.value));
                    if (commonSaveError) setCommonSaveError('');
                  }}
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

          {commonSaveError && <p className="text-sm text-red-600">{commonSaveError}</p>}

          {selectedType === 'mcq' && (
            <McqForm onSave={handleMcqSave} />
          )}
          {selectedType === 'fill_in_blank' && (
            <FillInBlankForm
              onSave={handleFillInBlankSave}
              blankSentence={questionText}
              onBlankSentenceError={(msg) => setFillBlankSentenceError(msg ?? '')}
            />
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
