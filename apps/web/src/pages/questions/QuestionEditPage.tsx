import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import type { Question, QuestionType } from '@repo/shared';
import {
  getQuestion,
  updateQuestion,
  getMcqOptions,
  deleteMcqOptions,
  createMcqOptions,
  getTranslateSentenceData,
  getTranslateWordBank,
  deleteTranslateSentenceData,
  deleteTranslateWordBank,
  createTranslateSentenceData,
  createTranslateWordBank,
  getListeningWordBank,
  deleteListeningWordBank,
  createListeningWordBank,
  getMatchPairs,
  deleteMatchPairs,
  createMatchPairs,
  getPureTypingData,
  deletePureTypingData,
  createPureTypingData,
} from '../../lib/api';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { McqForm } from './forms/McqForm';
import { TranslateSentenceForm } from './forms/TranslateSentenceForm';
import { ListeningForm } from './forms/ListeningForm';
import { MatchPairsForm } from './forms/MatchPairsForm';
import { PureTypingForm } from './forms/PureTypingForm';
import type { CreateMcqOption } from '@repo/shared';

const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'Multiple Choice',
  translate_sentence: 'Translate Sentence',
  listening: 'Listening',
  match_pairs: 'Match Pairs',
  pure_typing: 'Pure Typing',
};

export function QuestionEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const questionId = Number(id);

  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [questionText, setQuestionText] = useState('');
  const [questionAudio, setQuestionAudio] = useState('');
  const [points, setPoints] = useState(10);

  // Type-specific initial data
  const [mcqInitial, setMcqInitial] = useState<Omit<CreateMcqOption, 'question_id'>[] | undefined>();
  const [translateInitial, setTranslateInitial] = useState<{
    source_text: string; source_audio_url: string | null; correct_answer: string;
    word_bank: { word: string; correct_position: number }[];
  } | undefined>();
  const [listeningInitial, setListeningInitial] = useState<{
    word_bank: { word: string; correct_position: number }[];
  } | undefined>();
  const [matchInitial, setMatchInitial] = useState<{
    dutch_word: string; dutch_audio_url: string | null;
    indonesian_word: string; indonesian_audio_url: string | null; pair_number: number;
  }[] | undefined>();
  const [typingInitial, setTypingInitial] = useState<{
    dutch_text: string; dutch_audio_url: string | null;
    correct_indonesian: string; correct_indonesian_audio_url: string | null;
    accepted_alternatives: string[];
  } | undefined>();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const q = await getQuestion(questionId);
        setQuestion(q);
        setQuestionText(q.question_text ?? '');
        setQuestionAudio(q.question_audio_url ?? '');
        setPoints(q.points_full);

        // Load type-specific data
        switch (q.question_type) {
          case 'mcq': {
            const opts = await getMcqOptions(questionId);
            setMcqInitial(opts.map(({ option_text, option_audio_url, is_correct, order_number }) => ({
              option_text, option_audio_url, is_correct, order_number,
            })));
            break;
          }
          case 'translate_sentence': {
            const [data, words] = await Promise.all([
              getTranslateSentenceData(questionId),
              getTranslateWordBank(questionId),
            ]);
            setTranslateInitial({
              source_text: data.source_text,
              source_audio_url: data.source_audio_url,
              correct_answer: data.correct_answer,
              word_bank: words.map(({ word, correct_position }) => ({ word, correct_position })),
            });
            break;
          }
          case 'listening': {
            const words = await getListeningWordBank(questionId);
            setListeningInitial({
              word_bank: words.map(({ word, correct_position }) => ({ word, correct_position })),
            });
            break;
          }
          case 'match_pairs': {
            const pairs = await getMatchPairs(questionId);
            setMatchInitial(pairs.map(({ dutch_word, dutch_audio_url, indonesian_word, indonesian_audio_url, pair_number }) => ({
              dutch_word, dutch_audio_url, indonesian_word, indonesian_audio_url, pair_number,
            })));
            break;
          }
          case 'pure_typing': {
            const data = await getPureTypingData(questionId);
            setTypingInitial({
              dutch_text: data.dutch_text,
              dutch_audio_url: data.dutch_audio_url,
              correct_indonesian: data.correct_indonesian,
              correct_indonesian_audio_url: data.correct_indonesian_audio_url,
              accepted_alternatives: (data.accepted_alternatives as string[]) ?? [],
            });
            break;
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [questionId]);

  const handleBaseUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateQuestion(questionId, {
      question_text: questionText || null,
      question_audio_url: questionAudio || null,
      points_full: points,
    });
  };

  const handleMcqSave = async (options: Omit<CreateMcqOption, 'question_id'>[]) => {
    await deleteMcqOptions(questionId);
    await createMcqOptions(options.map((o) => ({ ...o, question_id: questionId })));
    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleTranslateSave = async (data: {
    source_text: string; source_audio_url: string | null; correct_answer: string;
    word_bank: { word: string; correct_position: number }[];
  }) => {
    await deleteTranslateWordBank(questionId);
    await deleteTranslateSentenceData(questionId);
    await createTranslateSentenceData({
      question_id: questionId, source_text: data.source_text,
      source_audio_url: data.source_audio_url, correct_answer: data.correct_answer,
    });
    if (data.word_bank.length > 0) {
      await createTranslateWordBank(data.word_bank.map((w) => ({ ...w, question_id: questionId })));
    }
    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleListeningSave = async (data: { word_bank: { word: string; correct_position: number }[] }) => {
    await deleteListeningWordBank(questionId);
    await createListeningWordBank(data.word_bank.map((w) => ({ ...w, question_id: questionId })));
    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleMatchSave = async (pairs: {
    dutch_word: string; dutch_audio_url: string | null;
    indonesian_word: string; indonesian_audio_url: string | null; pair_number: number;
  }[]) => {
    await deleteMatchPairs(questionId);
    await createMatchPairs(pairs.map((p) => ({ ...p, question_id: questionId })));
    navigate(`/lessons/${question!.lesson_id}`);
  };

  const handleTypingSave = async (data: {
    dutch_text: string; dutch_audio_url: string | null;
    correct_indonesian: string; correct_indonesian_audio_url: string | null;
    accepted_alternatives: string[];
  }) => {
    await deletePureTypingData(questionId);
    await createPureTypingData({
      question_id: questionId, dutch_text: data.dutch_text,
      dutch_audio_url: data.dutch_audio_url, correct_indonesian: data.correct_indonesian,
      correct_indonesian_audio_url: data.correct_indonesian_audio_url,
      accepted_alternatives: data.accepted_alternatives.length > 0 ? data.accepted_alternatives : null,
    });
    navigate(`/lessons/${question!.lesson_id}`);
  };

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (!question) return <p className="text-gray-500">Question not found.</p>;

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        crumbs={[
          { label: 'Levels', to: '/levels' },
          { label: 'Lesson', to: `/lessons/${question.lesson_id}` },
          { label: `Edit Question #${question.id}` },
        ]}
      />
      <h1 className="mt-2 text-2xl font-bold text-gray-800 mb-1">Edit Question</h1>
      <p className="text-sm text-gray-500 mb-6">{TYPE_LABELS[question.question_type]}</p>

      {/* Base fields */}
      <form onSubmit={handleBaseUpdate} className="space-y-4 mb-8">
        <FormField label="Question Text">
          <Input
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Question text"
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
            <Input type="number" min={1} value={points} onChange={(e) => setPoints(Number(e.target.value))} required />
          </FormField>
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="secondary">Update Base Fields</Button>
        </div>
      </form>

      <hr className="mb-6 border-gray-200" />

      {/* Type-specific form */}
      {question.question_type === 'mcq' && mcqInitial && (
        <McqForm questionId={questionId} onSave={handleMcqSave} initialOptions={mcqInitial} />
      )}
      {question.question_type === 'translate_sentence' && translateInitial && (
        <TranslateSentenceForm onSave={handleTranslateSave} initial={translateInitial} />
      )}
      {question.question_type === 'listening' && listeningInitial && (
        <ListeningForm onSave={handleListeningSave} initial={listeningInitial} />
      )}
      {question.question_type === 'match_pairs' && matchInitial && (
        <MatchPairsForm onSave={handleMatchSave} initial={matchInitial} />
      )}
      {question.question_type === 'pure_typing' && typingInitial && (
        <PureTypingForm onSave={handleTypingSave} initial={typingInitial} />
      )}
    </div>
  );
}
