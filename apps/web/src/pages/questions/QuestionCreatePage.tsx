import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { QuestionType, CreateMcqOption, ImageCropData } from '@repo/shared';
import {
  createQuestion,
  createMcqOptions,
  createFillInBlankData,
  createConstructSentenceWordBank,
  createMatchPairs,
  createTypingData,
  getQuestions,
  updateFillInBlankAudioUrl,
  updateConstructSentenceWordAudioUrl,
  updateMatchPairAudioUrls,
  updateTypingDataAudioUrl,
} from '../../lib/api';
import { FormField, Input } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ImageUploader } from '../../components/ImageUploader';
import { McqForm } from './forms/McqForm';
import { FillInBlankForm } from './forms/FillInBlankForm';
import { buildFillInBlankTtsText } from './forms/fillInBlankText';
import { ConstructSentenceForm } from './forms/ConstructSentenceForm';
import { MatchPairsForm } from './forms/MatchPairsForm';
import { TypingForm } from './forms/TypingForm';
import { CircleDot, Type, ListOrdered, Link2, Keyboard } from 'lucide-react';
import { tryGenerateTts } from '../../lib/tts';
import { notifyTtsIfNoAudio } from '../../lib/ttsNotify';
import { OptionalRecordedAudioField } from '../../components/OptionalRecordedAudioField';

const typeLabelKeys: Record<QuestionType, string> = {
  mcq: 'question.type.mcq',
  fill_in_blank: 'question.type.fillInBlank',
  construct_sentence: 'question.type.constructSentence',
  match_pairs: 'question.type.matchPairs',
  typing: 'question.type.typing',
};

const typeOptions: { value: QuestionType; label: string; icon: typeof CircleDot; color: string }[] = [
  { value: 'mcq', label: 'Multiple Choice', icon: CircleDot, color: '#3b82f6' },
  { value: 'fill_in_blank', label: 'Fill In Blank', icon: Type, color: '#22c55e' },
  { value: 'construct_sentence', label: 'Construct Sentence', icon: ListOrdered, color: '#a855f7' },
  { value: 'match_pairs', label: 'Match Pairs', icon: Link2, color: '#f97316' },
  { value: 'typing', label: 'Typing', icon: Keyboard, color: '#ef4444' },
];

export function QuestionCreatePage() {
  const { t } = useTranslation();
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

  const [fillBlankManualAudioUrl, setFillBlankManualAudioUrl] = useState<string | null>(null);
  const [typingManualAudioUrl, setTypingManualAudioUrl] = useState<string | null>(null);

  const handleTypeSelect = (type: QuestionType) => {
    setSelectedType(type);
    if (type === 'match_pairs') {
      setQuestionText(t('question.create.default.matchPairs'));
    } else if (type === 'typing') {
      setQuestionText('');
    } else if (type === 'construct_sentence') {
      setQuestionText(t('question.create.default.constructSentence'));
    } else {
      setQuestionText('');
    }
    setStep('data');
  };

  const validateCreateContext = (): boolean => {
    setCommonSaveError('');
    if (!Number.isFinite(lessonId) || lessonId <= 0) {
      setCommonSaveError(t('question.create.error.invalidLesson'));
      return false;
    }
    const needsText = ['mcq', 'fill_in_blank', 'typing'].includes(selectedType!);
    if (needsText && !questionText.trim()) {
      setCommonSaveError(selectedType === 'typing' ? t('question.create.error.typingRequired') : t('question.create.error.textRequired'));
      return false;
    }
    if (!Number.isFinite(points) || points < 1) {
      setCommonSaveError(t('question.create.error.pointsMin'));
      return false;
    }
    return true;
  };

  const createBaseQuestion = async () => {
    const existing = await getQuestions(lessonId);
    let finalQuestionText = questionText.trim();
    if (selectedType === 'match_pairs' && !finalQuestionText) {
      finalQuestionText = t('question.create.default.matchPairs');
    }
    return createQuestion({
      lesson_id: lessonId,
      question_type: selectedType!,
      question_text: finalQuestionText,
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
      correct_answer_audio_url: fillBlankManualAudioUrl,
    });

    if (!fillBlankManualAudioUrl) {
      const { audioUrl, errorMessage } = await tryGenerateTts({
        text: buildFillInBlankTtsText(questionText, data.correct_answer),
        languageCode: 'id-ID',
        prefix: 'fill-blank-answer',
      });
      if (audioUrl) await updateFillInBlankAudioUrl(question.id, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: t('question.create.tts.noAudio') });
    }

    navigate(`/lessons/${lessonId}`);
  };

  const handleConstructSentenceSave = async (data: {
    word_bank: { word: string; correct_position: number; word_audio_url?: string | null }[];
  }) => {
    if (!validateCreateContext()) return;
    const question = await createBaseQuestion();
    const savedWords = await createConstructSentenceWordBank(
      data.word_bank.map((w) => ({ ...w, is_distractor: false, question_id: question.id }))
    );

    let firstTtsError: string | null = null;
    let anyStillMissing = false;
    await Promise.all(
      savedWords.map(async (w, i) => {
        const pending = data.word_bank[i]?.word_audio_url;
        if (pending) {
          if (!w.word_audio_url) await updateConstructSentenceWordAudioUrl(w.id, pending);
          return;
        }
        if (w.word_audio_url) return;
        const { audioUrl, errorMessage } = await tryGenerateTts({
          text: w.word,
          languageCode: 'id-ID',
          prefix: 'construct-word',
        });
        if (audioUrl) await updateConstructSentenceWordAudioUrl(w.id, audioUrl);
        else {
          anyStillMissing = true;
          if (errorMessage && !firstTtsError) firstTtsError = errorMessage;
        }
      })
    );

    if (anyStillMissing) {
      notifyTtsIfNoAudio({
        audioUrl: null,
        errorMessage: firstTtsError ?? t('question.create.tts.missingAudio'),
        intro: t('question.create.tts.clipsNotCreated'),
      });
    }

    navigate(`/lessons/${lessonId}`);
  };

  const handleMatchPairsSave = async (
    pairs: {
      dutch_word: string;
      indonesian_word: string;
      pair_number: number;
      indonesian_image_url?: string | null;
      image_crop_data?: ImageCropData | null;
      indonesian_audio_url?: string | null;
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
        indonesian_audio_url: p.indonesian_audio_url ?? null,
        indonesian_image_url: p.indonesian_image_url ?? null,
        image_crop_data: p.image_crop_data ?? null,
      }))
    );

    let firstTtsError: string | null = null;
    let anyStillMissing = false;
    await Promise.all(
      savedPairs.map(async (pair) => {
        if (pair.indonesian_audio_url) return;
        const { audioUrl, errorMessage } = await tryGenerateTts({
          text: pair.indonesian_word,
          languageCode: 'id-ID',
          prefix: 'match-pair-indo',
        });
        if (audioUrl) await updateMatchPairAudioUrls(pair.id, { indonesian_audio_url: audioUrl });
        else {
          anyStillMissing = true;
          if (errorMessage && !firstTtsError) firstTtsError = errorMessage;
        }
      })
    );

    if (anyStillMissing) {
      notifyTtsIfNoAudio({
        audioUrl: null,
        errorMessage: firstTtsError ?? t('question.create.tts.missingAudioPair'),
        intro: t('question.create.tts.clipsNotCreatedPair'),
      });
    }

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
      correct_indonesian: questionText.trim(),
      correct_indonesian_audio_url: typingManualAudioUrl,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
    });

    if (!typingManualAudioUrl) {
      const { audioUrl, errorMessage } = await tryGenerateTts({
        text: questionText.trim(),
        languageCode: 'id-ID',
        prefix: 'typing-answer',
      });
      if (audioUrl) await updateTypingDataAudioUrl(question.id, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: t('question.create.tts.noAudio') });
    }

    navigate(`/lessons/${lessonId}`);
  };

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: t('question.create.breadcrumb.levels'), to: '/levels' },
          { label: t('question.create.breadcrumb.lesson'), to: `/lessons/${lessonId}` },
          { label: t('question.create.breadcrumb.new') },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-6">{t('question.create.title')}</h1>

      {/* Step 1: Pick type */}
      {step === 'type' && (
        <div className="flex flex-col gap-3">
          {typeOptions.map(({ value, icon: Icon, color }) => (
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
              <span className="font-medium text-gray-800">{t(typeLabelKeys[value])}</span>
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
            {t(typeLabelKeys[selectedType])}
          </div>

          <div className="space-y-4">
            <FormField
              label={selectedType === 'typing' ? t('question.create.label.typing') : t('question.create.label.questionText')}
              hint={selectedType === 'fill_in_blank' ? t('question.form.fillInBlank.instruction') : undefined}
              required={['mcq', 'construct_sentence', 'fill_in_blank', 'typing'].includes(selectedType!)}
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
                    ? t('question.create.placeholder.fillInBlank')
                    : selectedType === 'construct_sentence'
                      ? t('question.create.placeholder.constructSentence')
                      : selectedType === 'typing'
                        ? t('question.create.placeholder.typing')
                        : selectedType === 'mcq'
                          ? t('question.create.placeholder.mcq')
                          : selectedType === 'match_pairs'
                            ? t('question.create.placeholder.matchPairs')
                            : ''
                }
                required={['mcq', 'fill_in_blank', 'typing'].includes(selectedType!)}
              />
            </FormField>

            {/* Question-level image — only for fill_in_blank */}
            {selectedType === 'fill_in_blank' && (
              <FormField label={t('question.create.label.image')}>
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

            {selectedType === 'fill_in_blank' && (
              <OptionalRecordedAudioField
                label={t('question.create.label.audio')}
                hint={t('question.create.hint.fillInBlankAudio')}
                audioUrl={fillBlankManualAudioUrl}
                onAudioUrlChange={setFillBlankManualAudioUrl}
                storageFolder="cms-voice/fill-blank-answer"
              />
            )}

            <div className="grid grid-cols-2 gap-4">
              <FormField label={t('common.points')} required>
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

          {commonSaveError && <p className="text-sm text-red-600">{commonSaveError}</p>}

          {selectedType === 'typing' && (
            <OptionalRecordedAudioField
              label={t('question.create.label.audio')}
              hint={t('question.create.hint.typingAudio')}
              audioUrl={typingManualAudioUrl}
              onAudioUrlChange={setTypingManualAudioUrl}
              storageFolder="cms-voice/typing-answer"
            />
          )}

          {selectedType === 'mcq' && (
            <McqForm onSave={handleMcqSave} onBack={() => setStep('type')} />
          )}
          {selectedType === 'fill_in_blank' && (
            <FillInBlankForm
              onSave={handleFillInBlankSave}
              blankSentence={questionText}
              onBlankSentenceError={(msg) => setFillBlankSentenceError(msg ?? '')}
              onBack={() => setStep('type')}
            />
          )}
          {selectedType === 'construct_sentence' && (
            <ConstructSentenceForm onSave={handleConstructSentenceSave} onBack={() => setStep('type')} />
          )}
          {selectedType === 'match_pairs' && (
            <MatchPairsForm onSave={handleMatchPairsSave} onBack={() => setStep('type')} />
          )}
          {selectedType === 'typing' && (
            <TypingForm onSave={handleTypingSave} dictationText={questionText} onBack={() => setStep('type')} />
          )}
        </div>
      )}
    </div>
  );
}
