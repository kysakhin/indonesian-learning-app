import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { GrammarQuestion, QuestionType, ImageCropData } from '@repo/shared';
import {
  getGrammarQuestion,
  updateGrammarQuestion,
  getGrammarMcqOptions,
  deleteGrammarMcqOptions,
  createGrammarMcqOptions,
  getGrammarFillInBlankData,
  deleteGrammarFillInBlankData,
  createGrammarFillInBlankData,
  updateGrammarFillInBlankAudioUrl,
  getGrammarConstructSentenceWordBank,
  deleteGrammarConstructSentenceWordBank,
  createGrammarConstructSentenceWordBank,
  updateGrammarConstructSentenceWordAudioUrl,
  getGrammarMatchPairs,
  deleteGrammarMatchPairs,
  createGrammarMatchPairs,
  updateGrammarMatchPairAudioUrls,
  getGrammarTypingData,
  deleteGrammarTypingData,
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
import { tryGenerateTts } from '../../lib/tts';
import { notifyTtsIfNoAudio } from '../../lib/ttsNotify';
import { OptionalRecordedAudioField } from '../../components/OptionalRecordedAudioField';

const normalizedText = (value: string | null | undefined) => (value ?? '').trim();

export function GrammarQuestionEditPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const questionId = Number(id);

  const TYPE_LABELS: Record<QuestionType, string> = {
    mcq: t('question.type.mcq'),
    fill_in_blank: t('question.type.fillInBlank'),
    construct_sentence: t('question.type.constructSentence'),
    match_pairs: t('question.type.matchPairs'),
    typing: t('question.type.typing'),
  };

  const [question, setQuestion] = useState<GrammarQuestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [questionText, setQuestionText] = useState('');
  const [points, setPoints] = useState(10);
  const [fillBlankSentenceError, setFillBlankSentenceError] = useState('');
  const [editContextError, setEditContextError] = useState('');
  const [questionImageUrl, setQuestionImageUrl] = useState<string | null>(null);
  const [imageCropData, setImageCropData] = useState<ImageCropData | null>(null);

  const [mcqInitial, setMcqInitial] = useState<Omit<CreateMcqOption, 'question_id'>[] | undefined>();
  const [fillInBlankInitial, setFillInBlankInitial] = useState<
    { correct_answer: string; accepted_alternatives: string[] } | undefined
  >();
  const [existingFillInBlankAudioUrl, setExistingFillInBlankAudioUrl] = useState<string | null>(null);
  const [constructSentenceInitial, setConstructSentenceInitial] = useState<
    { word_bank: { word: string; correct_position: number; word_audio_url?: string | null }[] } | undefined
  >();
  const [matchInitial, setMatchInitial] = useState<
    {
      dutch_word: string;
      indonesian_word: string;
      pair_number: number;
      indonesian_image_url?: string | null;
      image_crop_data?: ImageCropData | null;
      indonesian_audio_url?: string | null;
    }[] | undefined
  >();
  const [typingInitial, setTypingInitial] = useState<
    { correct_indonesian: string; accepted_alternatives: string[] } | undefined
  >();
  const [existingTypingAudioUrl, setExistingTypingAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const q = await getGrammarQuestion(questionId);
        setQuestion(q);
        const normalizedQuestionText =
          q.question_type === 'construct_sentence'
            ? (q.question_text?.trim() || t('grammar.edit.default.constructSentence'))
            : (q.question_text ?? '');
        setQuestionText(normalizedQuestionText);
        setPoints(q.points_full);
        setQuestionImageUrl(q.question_image_url ?? null);
        setImageCropData((q.image_crop_data as ImageCropData) ?? null);

        switch (q.question_type) {
          case 'mcq': {
            const opts = await getGrammarMcqOptions(questionId);
            setMcqInitial(
              opts.map(({ option_text, option_audio_url, option_image_url, image_crop_data, is_correct, order_number }) => ({
                option_text, option_audio_url, option_image_url, image_crop_data, is_correct, order_number,
              }))
            );
            break;
          }
          case 'fill_in_blank': {
            const data = await getGrammarFillInBlankData(questionId);
            setFillInBlankInitial({
              correct_answer: data.correct_answer,
              accepted_alternatives: (data.accepted_alternatives as string[]) ?? [],
            });
            setExistingFillInBlankAudioUrl(data.correct_answer_audio_url);
            break;
          }
          case 'construct_sentence': {
            const words = await getGrammarConstructSentenceWordBank(questionId);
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
            const pairs = await getGrammarMatchPairs(questionId);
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
              const data = await getGrammarTypingData(questionId);
              setTypingInitial({
                correct_indonesian: data.correct_indonesian,
                accepted_alternatives: (data.accepted_alternatives as string[]) ?? [],
              });
              setExistingTypingAudioUrl(data.correct_indonesian_audio_url);
              if (!q.question_text.trim() || q.question_text.trim().toLowerCase() === 'type what you hear') {
                setQuestionText(data.correct_indonesian);
              }
            } catch {
              setTypingInitial({ correct_indonesian: '', accepted_alternatives: [] });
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
      finalQuestionText = t('grammar.edit.default.matchPairs');
    }
    await updateGrammarQuestion(questionId, {
      question_text: finalQuestionText,
      points_full: points,
      question_image_url: questionImageUrl,
      image_crop_data: imageCropData,
    });
  };

  const validateEditContext = (): boolean => {
    setEditContextError('');
    if (!Number.isFinite(points) || points < 1) {
      setEditContextError(t('grammar.edit.error.pointsMin'));
      return false;
    }
    const needsText = ['mcq', 'fill_in_blank', 'typing'].includes(question!.question_type);
    if (needsText && !questionText.trim()) {
      setEditContextError(
        question!.question_type === 'typing' ? t('grammar.edit.error.typingRequired') : t('grammar.edit.error.textRequired')
      );
      return false;
    }
    return true;
  };

  const handleMcqSave = async (options: Omit<CreateMcqOption, 'question_id'>[]) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteGrammarMcqOptions(questionId);
    await createGrammarMcqOptions(questionId, options);
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  const handleFillInBlankSave = async (data: { correct_answer: string; accepted_alternatives: string[] }) => {
    if (!validateEditContext()) return;
    const answerChanged =
      normalizedText(fillInBlankInitial?.correct_answer) !== normalizedText(data.correct_answer);
    const fillInBlankAudioUrl = answerChanged ? null : existingFillInBlankAudioUrl;

    await updateBaseFields();
    await deleteGrammarFillInBlankData(questionId);
    await createGrammarFillInBlankData(questionId, {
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
      if (audioUrl) await updateGrammarFillInBlankAudioUrl(questionId, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: t('grammar.edit.tts.noAudio') });
    }
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  const handleConstructSentenceSave = async (data: {
    word_bank: { word: string; correct_position: number; word_audio_url?: string | null }[];
  }) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteGrammarConstructSentenceWordBank(questionId);
    const savedWords = await createGrammarConstructSentenceWordBank(
      questionId,
      data.word_bank.map((w, i) => {
        const wordChanged =
          normalizedText(constructSentenceInitial?.word_bank[i]?.word) !== normalizedText(w.word);

        return {
          ...w,
          word_audio_url: wordChanged ? null : w.word_audio_url,
          is_distractor: false,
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
        errorMessage: firstTtsError ?? t('grammar.edit.tts.missingAudio'),
        intro: t('grammar.edit.tts.someClips'),
      });
    }
    navigate(`/grammar/${question!.grammar_topic_id}`);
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
    await deleteGrammarMatchPairs(questionId);
    const savedPairs = await createGrammarMatchPairs(
      questionId,
      pairs.map((p, i) => {
        const indonesianChanged =
          normalizedText(matchInitial?.[i]?.indonesian_word) !== normalizedText(p.indonesian_word);

        return {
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
        errorMessage: firstTtsError ?? t('grammar.edit.tts.missingIndonesianAudio'),
        intro: t('grammar.edit.tts.matchClips'),
      });
    }
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  const handleTypingSave = async (data: { correct_indonesian: string; accepted_alternatives: string[] }) => {
    if (!validateEditContext()) return;
    const dictationChanged =
      normalizedText(typingInitial?.correct_indonesian) !== normalizedText(questionText);
    const typingAudioUrl = dictationChanged ? null : existingTypingAudioUrl;

    await updateBaseFields();
    await deleteGrammarTypingData(questionId);
    await createGrammarTypingData(questionId, {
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
      if (audioUrl) await updateGrammarTypingDataAudioUrl(questionId, audioUrl);
      else notifyTtsIfNoAudio({ audioUrl, errorMessage, intro: t('grammar.edit.tts.noAudio') });
    }
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  if (loading) return <p className="text-gray-500">{t('grammar.edit.loading')}</p>;
  if (!question) return <p className="text-gray-500">{t('grammar.edit.notFound')}</p>;

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: t('grammar.edit.breadcrumb.grammar'), to: '/grammar' },
          { label: t('grammar.edit.breadcrumb.topic'), to: `/grammar/${question.grammar_topic_id}` },
          { label: t('grammar.edit.breadcrumb.edit', { id: question.id }) },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-1">{t('grammar.edit.title')}</h1>
      <p className="text-sm text-gray-500 mb-6">{TYPE_LABELS[question.question_type]}</p>

      <div className="space-y-4 mb-8">
        <FormField
          label={
            question.question_type === 'fill_in_blank'
              ? t('grammar.edit.label.sentence')
              : question.question_type === 'typing'
                ? t('grammar.edit.label.typing')
                : t('grammar.edit.label.questionText')
          }
          hint={question.question_type === 'fill_in_blank' ? t('question.form.fillInBlank.instruction') : undefined}
          required={['mcq', 'fill_in_blank', 'typing'].includes(question.question_type)}
          error={
            question.question_type === 'fill_in_blank'
              ? fillBlankSentenceError || undefined
              : question.question_type === 'typing' && editContextError.startsWith('Enter the Indonesian')
                ? editContextError
                : undefined
          }
        >
          <Input
            value={questionText}
            onChange={(e) => {
              setQuestionText(e.target.value);
              if (fillBlankSentenceError) setFillBlankSentenceError('');
              if (editContextError) setEditContextError('');
            }}
            placeholder={
              question.question_type === 'fill_in_blank'
                ? t('grammar.edit.placeholder.fillInBlank')
                : question.question_type === 'construct_sentence'
                  ? t('grammar.edit.placeholder.constructSentence')
                  : question.question_type === 'typing'
                    ? t('grammar.edit.placeholder.typing')
                    : t('grammar.edit.placeholder.mcq')
            }
            required={['mcq', 'fill_in_blank', 'typing'].includes(question.question_type)}
          />
        </FormField>

        {question.question_type === 'fill_in_blank' && (
          <FormField label={t('grammar.edit.label.image')}>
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

        {question.question_type === 'fill_in_blank' && (
          <OptionalRecordedAudioField
            label={t('grammar.edit.label.audio')}
            hint={t('grammar.edit.hint.audio')}
            audioUrl={existingFillInBlankAudioUrl}
            onAudioUrlChange={setExistingFillInBlankAudioUrl}
            storageFolder="cms-voice/grammar-fill-blank-answer"
          />
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormField
            label={t('common.points')}
            required
            error={editContextError.startsWith('Enter the Indonesian') ? undefined : editContextError || undefined}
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
            label={t('grammar.edit.label.audio')}
            hint={t('grammar.edit.hint.typingAudio')}
            audioUrl={existingTypingAudioUrl}
            onAudioUrlChange={setExistingTypingAudioUrl}
            storageFolder="cms-voice/grammar-typing-answer"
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
