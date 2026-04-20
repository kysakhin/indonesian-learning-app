import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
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
import { generateTtsAudio } from '../../lib/api';
import { FormField, Input } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ImageUploader } from '../../components/ImageUploader';
import { McqForm } from '../questions/forms/McqForm';
import { FillInBlankForm, buildFillInBlankTtsText } from '../questions/forms/FillInBlankForm';
import { ConstructSentenceForm } from '../questions/forms/ConstructSentenceForm';
import { MatchPairsForm } from '../questions/forms/MatchPairsForm';
import { TypingForm } from '../questions/forms/TypingForm';
import type { CreateMcqOption } from '@repo/shared';

const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'Multiple Choice',
  fill_in_blank: 'Fill In Blank',
  construct_sentence: 'Construct Sentence',
  match_pairs: 'Match Pairs',
  typing: 'Typing',
};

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
    console.error(`TTS failed for "${text}":`, err);
    return null;
  }
}

export function GrammarQuestionEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const questionId = Number(id);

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
    { word_bank: { word: string; correct_position: number; is_distractor: boolean }[] } | undefined
  >();
  const [matchInitial, setMatchInitial] = useState<
    {
      dutch_word: string;
      indonesian_word: string;
      pair_number: number;
      indonesian_image_url?: string | null;
      image_crop_data?: ImageCropData | null;
    }[] | undefined
  >();
  const [existingMatchAudioUrls, setExistingMatchAudioUrls] = useState<
    Map<number, { indonesian_audio_url: string | null }>
  >(new Map());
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
        setQuestionText(q.question_text ?? '');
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
              word_bank: words.map(({ word, correct_position, is_distractor }) => ({ word, correct_position, is_distractor })),
            });
            break;
          }
          case 'match_pairs': {
            const pairs = await getGrammarMatchPairs(questionId);
            setMatchInitial(pairs.map(({ dutch_word, indonesian_word, pair_number, indonesian_image_url, image_crop_data }) => ({
              dutch_word, indonesian_word, pair_number,
              indonesian_image_url: indonesian_image_url ?? null,
              image_crop_data: (image_crop_data as ImageCropData) ?? null,
            })));
            const audioMap = new Map<number, { indonesian_audio_url: string | null }>();
            for (const p of pairs) audioMap.set(p.pair_number, { indonesian_audio_url: p.indonesian_audio_url });
            setExistingMatchAudioUrls(audioMap);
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
  }, [questionId]);

  const updateBaseFields = async () => {
    await updateGrammarQuestion(questionId, {
      question_text: questionText,
      points_full: points,
      question_image_url: questionImageUrl,
      image_crop_data: imageCropData,
    });
  };

  const validateEditContext = (): boolean => {
    setEditContextError('');
    if (!Number.isFinite(points) || points < 1) {
      setEditContextError('Points must be at least 1.');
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
    await updateBaseFields();
    await deleteGrammarFillInBlankData(questionId);
    await createGrammarFillInBlankData(questionId, {
      correct_answer: data.correct_answer,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
      correct_answer_audio_url: existingFillInBlankAudioUrl,
    });
    if (!existingFillInBlankAudioUrl) {
      const audioUrl = await generateTtsIfNeeded(
        buildFillInBlankTtsText(questionText, data.correct_answer), 'id-ID', 'fill-blank-answer'
      );
      if (audioUrl) await updateGrammarFillInBlankAudioUrl(questionId, audioUrl);
    }
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  const handleConstructSentenceSave = async (data: { word_bank: { word: string; correct_position: number; is_distractor: boolean }[] }) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteGrammarConstructSentenceWordBank(questionId);
    const savedWords = await createGrammarConstructSentenceWordBank(questionId, data.word_bank);
    await Promise.all(
      savedWords.map(async (w) => {
        if (w.word_audio_url) return;
        const audioUrl = await generateTtsIfNeeded(w.word, 'id-ID', 'construct-word');
        if (audioUrl) await updateGrammarConstructSentenceWordAudioUrl(w.id, audioUrl);
      })
    );
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  const handleMatchSave = async (pairs: {
    dutch_word: string;
    indonesian_word: string;
    pair_number: number;
    indonesian_image_url?: string | null;
    image_crop_data?: ImageCropData | null;
  }[]) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteGrammarMatchPairs(questionId);
    const savedPairs = await createGrammarMatchPairs(
      questionId,
      pairs.map((p) => ({
        dutch_word: p.dutch_word,
        indonesian_word: p.indonesian_word,
        pair_number: p.pair_number,
        indonesian_audio_url: existingMatchAudioUrls.get(p.pair_number)?.indonesian_audio_url ?? null,
        indonesian_image_url: p.indonesian_image_url ?? null,
        image_crop_data: p.image_crop_data ?? null,
      }))
    );
    await Promise.all(
      savedPairs.map(async (pair) => {
        if (!pair.indonesian_audio_url) {
          const audioUrl = await generateTtsIfNeeded(pair.indonesian_word, 'id-ID', 'match-pair-indo');
          if (audioUrl) await updateGrammarMatchPairAudioUrls(pair.id, { indonesian_audio_url: audioUrl });
        }
      })
    );
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  const handleTypingSave = async (data: { correct_indonesian: string; accepted_alternatives: string[] }) => {
    if (!validateEditContext()) return;
    await updateBaseFields();
    await deleteGrammarTypingData(questionId);
    await createGrammarTypingData(questionId, {
      correct_indonesian: data.correct_indonesian,
      correct_indonesian_audio_url: existingTypingAudioUrl,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
    });
    if (!existingTypingAudioUrl) {
      const audioUrl = await generateTtsIfNeeded(data.correct_indonesian, 'id-ID', 'typing-answer');
      if (audioUrl) await updateGrammarTypingDataAudioUrl(questionId, audioUrl);
    }
    navigate(`/grammar/${question!.grammar_topic_id}`);
  };

  if (loading) return <p className="text-gray-500">Loading…</p>;
  if (!question) return <p className="text-gray-500">Question not found.</p>;

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: 'Grammar', to: '/grammar' },
          { label: 'Topic', to: `/grammar/${question.grammar_topic_id}` },
          { label: `Edit Question #${question.id}` },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-1">Edit Grammar Question</h1>
      <p className="text-sm text-gray-500 mb-6">{TYPE_LABELS[question.question_type]}</p>

      <div className="space-y-4 mb-8">
        <FormField
          label={question.question_type === 'fill_in_blank' ? 'Sentence (use ___ for the blank)' : 'Question Text'}
          required={question.question_type === 'fill_in_blank'}
          error={question.question_type === 'fill_in_blank' ? fillBlankSentenceError || undefined : undefined}
        >
          <Input
            value={questionText}
            onChange={(e) => {
              setQuestionText(e.target.value);
              if (fillBlankSentenceError) setFillBlankSentenceError('');
            }}
            placeholder={question.question_type === 'fill_in_blank' ? '_____ berwarna merah.' : 'Question text'}
            required={question.question_type === 'fill_in_blank'}
          />
        </FormField>

        {question.question_type === 'fill_in_blank' && (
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

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Points" required error={editContextError || undefined}>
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
        <TypingForm
          onSave={handleTypingSave}
          initial={typingInitial ?? { correct_indonesian: '', accepted_alternatives: [] }}
        />
      )}
    </div>
  );
}
