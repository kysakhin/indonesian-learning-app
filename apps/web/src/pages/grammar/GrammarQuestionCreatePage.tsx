import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import type { QuestionType, ImageCropData } from '@repo/shared';
import {
  createGrammarQuestion,
  getGrammarQuestions,
  createGrammarMcqOptions,
  createGrammarFillInBlankData,
  updateGrammarFillInBlankAudioUrl,
  createGrammarConstructSentenceWordBank,
  updateGrammarConstructSentenceWordAudioUrl,
  createGrammarMatchPairs,
  updateGrammarMatchPairAudioUrls,
  createGrammarTypingData,
  updateGrammarTypingDataAudioUrl,
} from '../../lib/api.grammar';
import { FormField, Input } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ImageUploader } from '../../components/ImageUploader';
import { McqForm } from '../questions/forms/McqForm';
import { FillInBlankForm } from '../questions/forms/FillInBlankForm';
import { buildFillInBlankTtsText } from '../questions/forms/fillInBlankText';
import { ConstructSentenceForm } from '../questions/forms/ConstructSentenceForm';
import { MatchPairsForm } from '../questions/forms/MatchPairsForm';
import { TypingForm } from '../questions/forms/TypingForm';
import type { CreateMcqOption } from '@repo/shared';
import { CircleDot, Type, ListOrdered, Link2, Keyboard } from 'lucide-react';
import { tryGenerateTts } from '../../lib/tts';
import { notifyTtsIfNoAudio } from '../../lib/ttsNotify';
import { OptionalRecordedAudioField } from '../../components/OptionalRecordedAudioField';

const typeOptions: { value: QuestionType; label: string; icon: typeof CircleDot; color: string }[] = [
  { value: 'mcq', label: 'Multiple Choice', icon: CircleDot, color: '#3b82f6' },
  { value: 'fill_in_blank', label: 'Fill In Blank', icon: Type, color: '#22c55e' },
  { value: 'construct_sentence', label: 'Construct Sentence', icon: ListOrdered, color: '#a855f7' },
  { value: 'match_pairs', label: 'Match Pairs', icon: Link2, color: '#f97316' },
  { value: 'typing', label: 'Typing', icon: Keyboard, color: '#ef4444' },
];

export function GrammarQuestionCreatePage() {
  const { topicId: topicIdStr } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const topicId = Number(topicIdStr);

  const [step, setStep] = useState<'type' | 'data'>('type');
  const [selectedType, setSelectedType] = useState<QuestionType | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [points, setPoints] = useState(10);
  const [fillBlankSentenceError, setFillBlankSentenceError] = useState('');
  const [commonSaveError, setCommonSaveError] = useState('');

  const [questionImageUrl, setQuestionImageUrl] = useState<string | null>(null);
  const [imageCropData, setImageCropData] = useState<ImageCropData | null>(null);

  const [fillBlankManualAudioUrl, setFillBlankManualAudioUrl] = useState<string | null>(null);
  const [typingManualAudioUrl, setTypingManualAudioUrl] = useState<string | null>(null);

  const handleTypeSelect = (type: QuestionType) => {
    setSelectedType(type);
    if (type === 'match_pairs') {
      setQuestionText('Match the following words to their right meanings');
    } else if (type === 'typing') {
      setQuestionText('');
    } else if (type === 'construct_sentence') {
      setQuestionText('Arrange the words to form a meaningful sentence');
    } else {
      setQuestionText('');
    }
    setStep('data');
  };

  const validateCreateContext = (): boolean => {
    setCommonSaveError('');
    if (!Number.isFinite(topicId) || topicId <= 0) {
      setCommonSaveError('Invalid grammar topic. Open this screen from a topic again.');
      return false;
    }
    if (!Number.isFinite(points) || points < 1) {
      setCommonSaveError('Points must be at least 1.');
      return false;
    }
    const needsText = ['mcq', 'fill_in_blank', 'typing'].includes(selectedType!);
    if (needsText && !questionText.trim()) {
      setCommonSaveError(selectedType === 'typing' ? 'Enter the Indonesian sentence students will hear.' : 'Question text is required.');
      return false;
    }
    return true;
  };

  const createBaseQuestion = async () => {
    const existing = await getGrammarQuestions(topicId);
    let finalQuestionText = questionText.trim();
    if (selectedType === 'match_pairs' && !finalQuestionText) {
      finalQuestionText = 'Match the following words to their right meanings';
    }
    return createGrammarQuestion({
      grammar_topic_id: topicId,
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
    const q = await createBaseQuestion();
    await createGrammarMcqOptions(q.id, options);
    navigate(`/grammar/${topicId}`);
  };

  const handleFillInBlankSave = async (data: {
    correct_answer: string;
    accepted_alternatives: string[];
  }) => {
    if (!validateCreateContext()) return;
    const q = await createBaseQuestion();
    await createGrammarFillInBlankData(q.id, {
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
      if (audioUrl) await updateGrammarFillInBlankAudioUrl(q.id, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: 'This question was saved without answer audio.' });
    }
    navigate(`/grammar/${topicId}`);
  };

  const handleConstructSentenceSave = async (data: {
    word_bank: { word: string; correct_position: number; word_audio_url?: string | null }[];
  }) => {
    if (!validateCreateContext()) return;
    const q = await createBaseQuestion();
    const savedWords = await createGrammarConstructSentenceWordBank(
      q.id,
      data.word_bank.map((w) => ({ ...w, is_distractor: false }))
    );
    let firstTtsError: string | null = null;
    let anyStillMissing = false;
    await Promise.all(
      savedWords.map(async (w, i) => {
        const pending = data.word_bank[i]?.word_audio_url;
        if (pending) {
          if (!w.word_audio_url) await updateGrammarConstructSentenceWordAudioUrl(w.id, pending);
          return;
        }
        if (w.word_audio_url) return;
        const { audioUrl, errorMessage } = await tryGenerateTts({
          text: w.word,
          languageCode: 'id-ID',
          prefix: 'construct-word',
        });
        if (audioUrl) await updateGrammarConstructSentenceWordAudioUrl(w.id, audioUrl);
        else {
          anyStillMissing = true;
          if (errorMessage && !firstTtsError) firstTtsError = errorMessage;
        }
      })
    );
    if (anyStillMissing) {
      notifyTtsIfNoAudio({
        audioUrl: null,
        errorMessage: firstTtsError ?? 'At least one word is still missing audio.',
        intro: 'Some word bank clips could not be created.',
      });
    }
    navigate(`/grammar/${topicId}`);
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
    const q = await createBaseQuestion();
    const savedPairs = await createGrammarMatchPairs(
      q.id,
      pairs.map((p) => ({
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
        if (audioUrl) await updateGrammarMatchPairAudioUrls(pair.id, { indonesian_audio_url: audioUrl });
        else {
          anyStillMissing = true;
          if (errorMessage && !firstTtsError) firstTtsError = errorMessage;
        }
      })
    );
    if (anyStillMissing) {
      notifyTtsIfNoAudio({
        audioUrl: null,
        errorMessage: firstTtsError ?? 'At least one Indonesian word is still missing audio.',
        intro: 'Some match-pair clips could not be created.',
      });
    }
    navigate(`/grammar/${topicId}`);
  };

  const handleTypingSave = async (data: {
    correct_indonesian: string;
    accepted_alternatives: string[];
  }) => {
    if (!validateCreateContext()) return;
    const q = await createBaseQuestion();
    await createGrammarTypingData(q.id, {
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
      if (audioUrl) await updateGrammarTypingDataAudioUrl(q.id, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: 'This question was saved without answer audio.' });
    }
    navigate(`/grammar/${topicId}`);
  };

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: 'Grammar', to: '/grammar' },
          { label: 'Topic', to: `/grammar/${topicId}` },
          { label: 'New Question' },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-6">Create Grammar Question</h1>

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

      {step === 'data' && selectedType && (
        <div className="space-y-6">
          <div
            className="mb-4 inline-flex items-center rounded-full px-3 py-1 text-sm font-medium"
            style={{
              backgroundColor: typeOptions.find((t) => t.value === selectedType)!.color + '15',
              color: typeOptions.find((t) => t.value === selectedType)!.color,
            }}
          >
            {typeOptions.find((t) => t.value === selectedType)!.label}
          </div>

          <div className="space-y-4">
            <FormField
              label={selectedType === 'typing' ? 'Indonesian sentence to dictate' : 'Question Text'}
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
                    ? 'e.g. Saya ___ nasi goreng'
                    : selectedType === 'construct_sentence'
                      ? 'Use the default prompt, or enter a Dutch sentence for students to translate with the word bank'
                      : selectedType === 'typing'
                        ? 'Selamat pagi'
                        : selectedType === 'mcq'
                          ? 'Translate the word "apple" into Indonesian.'
                          : selectedType === 'match_pairs'
                            ? 'Match the following words to their right meanings'
                            : ''
                }
                required={['mcq', 'fill_in_blank', 'typing'].includes(selectedType!)}
              />
            </FormField>

            {selectedType === 'fill_in_blank' && (
              <FormField label="Visual Hint Image (optional)">
                <ImageUploader
                  imageUrl={questionImageUrl}
                  cropData={imageCropData}
                  onImageChange={(url, crop) => {
                    setQuestionImageUrl(url);
                    setImageCropData(crop);
                  }}
                  storagePath="grammar-fill-in-blank"
                />
              </FormField>
            )}

            {selectedType === 'fill_in_blank' && (
              <OptionalRecordedAudioField
                label="Answer audio (optional)"
                hint="Record the full sentence with the blank filled in. If you skip this, computer speech is used when the speech service is available."
                audioUrl={fillBlankManualAudioUrl}
                onAudioUrlChange={setFillBlankManualAudioUrl}
                storageFolder="cms-voice/grammar-fill-blank-answer"
              />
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

          {commonSaveError && <p className="text-sm text-red-600">{commonSaveError}</p>}

          {selectedType === 'typing' && (
            <OptionalRecordedAudioField
              label="Answer audio (optional)"
              hint="Record the Indonesian sentence students will type. If you skip this, computer speech is used when the speech service is available."
              audioUrl={typingManualAudioUrl}
              onAudioUrlChange={setTypingManualAudioUrl}
              storageFolder="cms-voice/grammar-typing-answer"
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
