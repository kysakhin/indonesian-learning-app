import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { Question, QuestionType, ImageCropData } from '@repo/shared';
import {
  getQuestion,
  updateQuestion,
  getMcqOptions,
  deleteMcqOptions,
  createMcqOptions,
  getFillInBlankData,
  deleteFillInBlankData,
  createFillInBlankData,
  getConstructSentenceWordBank,
  deleteConstructSentenceWordBank,
  createConstructSentenceWordBank,
  getMatchPairs,
  deleteMatchPairs,
  createMatchPairs,
  getTypingData,
  deleteTypingData,
  createTypingData,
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
import type { CreateMcqOption } from '@repo/shared';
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

const normalizedText = (value: string | null | undefined) => (value ?? '').trim();

export function QuestionEditPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const questionId = Number(id);

  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [questionText, setQuestionText] = useState('');
  const [points, setPoints] = useState(10);
  const [fillBlankSentenceError, setFillBlankSentenceError] = useState('');
  const [editContextError, setEditContextError] = useState('');

  // Question-level image (for fill_in_blank)
  const [questionImageUrl, setQuestionImageUrl] = useState<string | null>(null);
  const [imageCropData, setImageCropData] = useState<ImageCropData | null>(null);

  // Type-specific initial data
  const [mcqInitial, setMcqInitial] = useState<Omit<CreateMcqOption, 'question_id'>[] | undefined>();
  const [fillInBlankInitial, setFillInBlankInitial] = useState<{
    correct_answer: string;
    accepted_alternatives: string[];
  } | undefined>();
  const [existingFillInBlankAudioUrl, setExistingFillInBlankAudioUrl] = useState<string | null>(null);
  const [constructSentenceInitial, setConstructSentenceInitial] = useState<{
    word_bank: { word: string; correct_position: number; word_audio_url?: string | null }[];
  } | undefined>();
  const [matchInitial, setMatchInitial] = useState<{
    dutch_word: string;
    indonesian_word: string;
    pair_number: number;
    indonesian_image_url?: string | null;
    image_crop_data?: ImageCropData | null;
    indonesian_audio_url?: string | null;
  }[] | undefined>();
  const [typingInitial, setTypingInitial] = useState<{
    correct_indonesian: string;
    accepted_alternatives: string[];
  } | undefined>();
  const [existingTypingAudioUrl, setExistingTypingAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const q = await getQuestion(questionId);
        setQuestion(q);
        const normalizedQuestionText =
          q.question_type === 'construct_sentence'
            ? (q.question_text?.trim() || t('question.edit.default.constructSentence'))
            : (q.question_text ?? '');
        setQuestionText(normalizedQuestionText);
        setPoints(q.points_full);
        setQuestionImageUrl(q.question_image_url ?? null);
        setImageCropData((q.image_crop_data as ImageCropData) ?? null);

        // Load type-specific data
        switch (q.question_type) {
          case 'mcq': {
            const opts = await getMcqOptions(questionId);
            setMcqInitial(opts.map(({ option_text, option_audio_url, option_image_url, image_crop_data, is_correct, order_number }) => ({
              option_text, option_audio_url, option_image_url, image_crop_data, is_correct, order_number,
            })));
            break;
          }
          case 'fill_in_blank': {
            const data = await getFillInBlankData(questionId);
            setFillInBlankInitial({
              correct_answer: data.correct_answer,
              accepted_alternatives: (data.accepted_alternatives as string[]) ?? [],
            });
            setExistingFillInBlankAudioUrl(data.correct_answer_audio_url);
            break;
          }
          case 'construct_sentence': {
            const words = await getConstructSentenceWordBank(questionId);
            setConstructSentenceInitial({
              word_bank: words.map(({ word, correct_position, word_audio_url }) => ({
                word,
                correct_position,
                word_audio_url: word_audio_url ?? null,
              })),
            });
            break;
          }
          case 'match_pairs': {
            const pairs = await getMatchPairs(questionId);
            setMatchInitial(
              pairs.map(
                ({
                  dutch_word,
                  indonesian_word,
                  pair_number,
                  indonesian_image_url,
                  image_crop_data,
                  indonesian_audio_url,
                }) => ({
                  dutch_word,
                  indonesian_word,
                  pair_number,
                  indonesian_image_url: indonesian_image_url ?? null,
                  image_crop_data: (image_crop_data as ImageCropData) ?? null,
                  indonesian_audio_url: indonesian_audio_url ?? null,
                })
              )
            );
            break;
          }
          case 'typing': {
            try {
              const data = await getTypingData(questionId);
              setTypingInitial({
                correct_indonesian: data.correct_indonesian,
                accepted_alternatives: (data.accepted_alternatives as string[]) ?? [],
              });
              setExistingTypingAudioUrl(data.correct_indonesian_audio_url);
              if (!q.question_text.trim() || q.question_text.trim().toLowerCase() === 'type what you hear') {
                setQuestionText(data.correct_indonesian);
              }
            } catch (err) {
              // Legacy/incomplete records may miss typing_data. Keep edit form usable.
              console.warn('Typing data missing for question; showing empty typing form.', err);
              setTypingInitial({
                correct_indonesian: '',
                accepted_alternatives: [],
              });
              setExistingTypingAudioUrl(null);
            }
            break;
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [questionId, t]);

  const updateBaseFields = async () => {
    let finalQuestionText = questionText.trim();
    if (question!.question_type === 'match_pairs' && !finalQuestionText) {
      finalQuestionText = t('question.edit.default.matchPairs');
    }
    await updateQuestion(questionId, {
      question_text: finalQuestionText,
      points_full: points,
      question_image_url: questionImageUrl,
      image_crop_data: imageCropData,
    });
  };

  const validateEditContext = (): boolean => {
    setEditContextError('');
    const needsText = ['mcq', 'fill_in_blank', 'typing'].includes(question!.question_type);
    if (needsText && !questionText.trim()) {
      setEditContextError(
        question!.question_type === 'typing' ? t('question.edit.error.typingRequired') : t('question.edit.error.textRequired')
      );
      return false;
    }
    if (!Number.isFinite(points) || points < 1) {
      setEditContextError(t('question.edit.error.pointsMin'));
      return false;
    }
    return true;
  };

  const handleMcqSave = async (options: Omit<CreateMcqOption, 'question_id'>[]) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteMcqOptions(questionId);
    await createMcqOptions(options.map((o) => ({ ...o, question_id: questionId })));
    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleFillInBlankSave = async (data: {
    correct_answer: string;
    accepted_alternatives: string[];
  }) => {
    if (!validateEditContext()) return;
    const answerChanged =
      normalizedText(fillInBlankInitial?.correct_answer) !== normalizedText(data.correct_answer);
    const fillInBlankAudioUrl = answerChanged ? null : existingFillInBlankAudioUrl;

    await updateBaseFields();
    await deleteFillInBlankData(questionId);
    await createFillInBlankData({
      question_id: questionId,
      correct_answer: data.correct_answer,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
      correct_answer_audio_url: fillInBlankAudioUrl,
    });

    if (!fillInBlankAudioUrl) {
      const { audioUrl, errorMessage } = await tryGenerateTts({
        text: buildFillInBlankTtsText(questionText, data.correct_answer),
        languageCode: 'id-ID',
        prefix: 'fill-blank-answer',
      });
      if (audioUrl) await updateFillInBlankAudioUrl(questionId, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: t('question.edit.tts.noAudio') });
    }

    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleConstructSentenceSave = async (data: {
    word_bank: { word: string; correct_position: number; word_audio_url?: string | null }[];
  }) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteConstructSentenceWordBank(questionId);

    const savedWords = await createConstructSentenceWordBank(
      data.word_bank.map((w, i) => {
        const wordChanged =
          normalizedText(constructSentenceInitial?.word_bank[i]?.word) !== normalizedText(w.word);

        return {
          ...w,
          word_audio_url: wordChanged ? null : w.word_audio_url,
          is_distractor: false,
          question_id: questionId,
        };
      })
    );

    let firstTtsError: string | null = null;
    let anyStillMissing = false;
    await Promise.all(
      savedWords.map(async (w, i) => {
        const wordChanged =
          normalizedText(constructSentenceInitial?.word_bank[i]?.word) !== normalizedText(data.word_bank[i]?.word);
        const pending = wordChanged ? null : data.word_bank[i]?.word_audio_url;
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
        errorMessage: firstTtsError ?? t('question.edit.tts.missingAudio'),
        intro: t('question.edit.tts.clipsNotCreated'),
      });
    }

    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleMatchSave = async (pairs: {
    dutch_word: string;
    indonesian_word: string;
    pair_number: number;
    indonesian_image_url?: string | null;
    image_crop_data?: ImageCropData | null;
    indonesian_audio_url?: string | null;
  }[]) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteMatchPairs(questionId);
    const savedPairs = await createMatchPairs(
      pairs.map((p, i) => {
        const indonesianChanged =
          normalizedText(matchInitial?.[i]?.indonesian_word) !== normalizedText(p.indonesian_word);

        return {
          question_id: questionId,
          dutch_word: p.dutch_word,
          indonesian_word: p.indonesian_word,
          pair_number: p.pair_number,
          indonesian_audio_url: indonesianChanged ? null : p.indonesian_audio_url ?? null,
          indonesian_image_url: p.indonesian_image_url ?? null,
          image_crop_data: p.image_crop_data ?? null,
        };
      })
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
        errorMessage: firstTtsError ?? t('question.edit.tts.missingAudioPair'),
        intro: t('question.edit.tts.clipsNotCreatedPair'),
      });
    }

    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleTypingSave = async (data: {
    correct_indonesian: string;
    accepted_alternatives: string[];
  }) => {
    if (!validateEditContext()) return;
    const dictationChanged =
      normalizedText(typingInitial?.correct_indonesian) !== normalizedText(questionText);
    const typingAudioUrl = dictationChanged ? null : existingTypingAudioUrl;

    await updateBaseFields();
    await deleteTypingData(questionId);
    await createTypingData({
      question_id: questionId,
      correct_indonesian: questionText.trim(),
      correct_indonesian_audio_url: typingAudioUrl,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
    });

    if (!typingAudioUrl) {
      const { audioUrl, errorMessage } = await tryGenerateTts({
        text: questionText.trim(),
        languageCode: 'id-ID',
        prefix: 'typing-answer',
      });
      if (audioUrl) await updateTypingDataAudioUrl(questionId, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: t('question.edit.tts.noAudio') });
    }

    navigate(`/lessons/${question!.lesson_id}`);
  };

  if (loading) return <p className="text-gray-500">{t('question.edit.loading')}</p>;
  if (!question) return <p className="text-gray-500">{t('question.edit.notFound')}</p>;

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: t('question.edit.breadcrumb.levels'), to: '/levels' },
          { label: t('question.edit.breadcrumb.lesson'), to: `/lessons/${question.lesson_id}` },
          { label: t('question.edit.breadcrumb.edit', { id: question.id }) },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-1">{t('question.edit.title')}</h1>
      <p className="text-sm text-gray-500 mb-6">{t(typeLabelKeys[question.question_type])}</p>

      <div className="space-y-4 mb-8">
        <FormField
          label={
            question.question_type === 'fill_in_blank'
              ? t('question.edit.label.sentence')
              : question.question_type === 'typing'
                ? t('question.edit.label.typing')
                : t('question.edit.label.questionText')
          }
          hint={question.question_type === 'fill_in_blank' ? t('question.form.fillInBlank.instruction') : undefined}
          required={['mcq', 'fill_in_blank', 'typing'].includes(question.question_type)}
          error={
            question.question_type === 'fill_in_blank'
              ? fillBlankSentenceError || undefined
              : question.question_type === 'typing' && editContextError === t('question.edit.error.typingRequired')
                ? editContextError
                : undefined
          }
        >
          <Input
            value={questionText}
            onChange={(e) => {
              setQuestionText(e.target.value);
              if (fillBlankSentenceError) setFillBlankSentenceError('');
            }}
            placeholder={
              question.question_type === 'fill_in_blank'
                ? t('question.edit.placeholder.fillInBlank')
                : question.question_type === 'construct_sentence'
                  ? t('question.edit.placeholder.constructSentence')
                  : question.question_type === 'typing'
                    ? t('question.edit.placeholder.typing')
                    : t('question.edit.placeholder.questionText')
            }
            required={['mcq', 'fill_in_blank', 'typing'].includes(question.question_type)}
          />
        </FormField>

        {/* Question-level image — only for fill_in_blank */}
        {question.question_type === 'fill_in_blank' && (
          <FormField label={t('question.edit.label.image')}>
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

        {question.question_type === 'fill_in_blank' && (
          <OptionalRecordedAudioField
            label={t('question.edit.label.audio')}
            hint={t('question.edit.hint.fillInBlankAudio')}
            audioUrl={existingFillInBlankAudioUrl}
            onAudioUrlChange={setExistingFillInBlankAudioUrl}
            storageFolder="cms-voice/fill-blank-answer"
          />
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormField
            label={t('common.points')}
            required
            error={editContextError === t('question.edit.error.typingRequired') ? undefined : editContextError || undefined}
          >
            <Input
              type="number"
              min={1}
              value={points}
              onChange={(e) => {
                setPoints(Number(e.target.value));
                if (editContextError) setEditContextError('');
              }}
              required
            />
          </FormField>
        </div>
      </div>

      {/* Type-specific form */}
      {question.question_type === 'mcq' && mcqInitial && (
        <McqForm onSave={handleMcqSave} initialOptions={mcqInitial} />
      )}
      {question.question_type === 'fill_in_blank' && fillInBlankInitial && (
        <FillInBlankForm
          onSave={handleFillInBlankSave}
          initial={fillInBlankInitial}
          blankSentence={questionText}
          onBlankSentenceError={(msg) => setFillBlankSentenceError(msg ?? '')}
        />
      )}
      {question.question_type === 'construct_sentence' && constructSentenceInitial && (
        <ConstructSentenceForm onSave={handleConstructSentenceSave} initial={constructSentenceInitial} />
      )}
      {question.question_type === 'match_pairs' && matchInitial && (
        <MatchPairsForm onSave={handleMatchSave} initial={matchInitial} />
      )}
      {question.question_type === 'typing' && (
        <>
          <OptionalRecordedAudioField
            label={t('question.edit.label.audio')}
            hint={t('question.edit.hint.typingAudio')}
            audioUrl={existingTypingAudioUrl}
            onAudioUrlChange={setExistingTypingAudioUrl}
            storageFolder="cms-voice/typing-answer"
          />
          <TypingForm
            onSave={handleTypingSave}
            dictationText={questionText}
            initial={typingInitial ?? { correct_indonesian: '', accepted_alternatives: [] }}
          />
        </>
      )}
    </div>
  );
}
