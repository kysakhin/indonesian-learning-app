import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { GrammarTopic, GrammarQuestion, QuestionType } from '@repo/shared';
import {
  getGrammarTopic,
  updateGrammarTopic,
  getGrammarQuestions,
  deleteGrammarQuestion,
  reorderGrammarQuestions,
} from '../../lib/api.grammar';
import { ContentCard } from '../../components/ContentCard';
import { CreateBox } from '../../components/CreateBox';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ReorderList } from '../../components/ReorderList';
import { Button } from '../../components/FormField';
import { RichTextEditor } from '../../components/RichTextEditor';
import { ArrowUpDown, Save, BookOpen, Plus } from 'lucide-react';
import DOMPurify from 'dompurify';

function normalizeExplanationHtml(html: string): string | null {
  const clean = DOMPurify.sanitize(html, { USE_PROFILES: { html: true } }).trim();
  if (!clean) return null;

  const container = document.createElement('div');
  container.innerHTML = clean;
  const text = (container.textContent ?? '').replace(/\u00a0/g, ' ').trim();

  return text ? clean : null;
}

export function GrammarTopicDetailPage() {
  const { t } = useTranslation();
  const { topicId: topicIdStr } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const topicId = Number(topicIdStr);

  const [topic, setTopic] = useState<GrammarTopic | null>(null);
  const [questions, setQuestions] = useState<GrammarQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [reordering, setReordering] = useState(false);

  const [explanationHtml, setExplanationHtml] = useState('');
  const [explanationModalOpen, setExplanationModalOpen] = useState(false);
  const [savingExplanation, setSavingExplanation] = useState(false);
  const [explanationSaved, setExplanationSaved] = useState(false);

  const TYPE_BADGES: Record<QuestionType, { label: string; color: string }> = {
    mcq: { label: t('question.badge.mcq'), color: '#3b82f6' },
    fill_in_blank: { label: t('question.badge.fillBlank'), color: '#22c55e' },
    construct_sentence: { label: t('question.badge.construct'), color: '#a855f7' },
    match_pairs: { label: t('question.badge.match'), color: '#f97316' },
    typing: { label: t('question.badge.typing'), color: '#ef4444' },
  };

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [t, qs] = await Promise.all([getGrammarTopic(topicId), getGrammarQuestions(topicId)]);
      setTopic(t);
      setExplanationHtml(t.explanation_html ?? '');
      setQuestions(qs);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [topicId]);

  useEffect(() => { load(); }, [load]);

  const handleSaveExplanation = async () => {
    if (!topic) return;
    setSavingExplanation(true);
    try {
      await updateGrammarTopic(topic.id, {
        explanation_html: normalizeExplanationHtml(explanationHtml),
      });
      await load(false);
      setExplanationSaved(true);
      setTimeout(() => {
        setExplanationSaved(false);
        setExplanationModalOpen(false);
      }, 1200);
    } finally {
      setSavingExplanation(false);
    }
  };

  const handleDeleteQuestion = async (qId: number) => {
    if (!confirm(t('common.confirmDeleteQuestion'))) return;
    await deleteGrammarQuestion(qId);
    load();
  };

  const handleReorderSave = async (ordered: { id: number; order_number: number }[]) => {
    await reorderGrammarQuestions(ordered);
    setReordering(false);
    load();
  };

  if (loading) return <p className="text-gray-500">{t('common.loading')}</p>;
  if (!topic) return <p className="text-gray-500">{t('grammar.detail.notFound')}</p>;

  const topicExplanationHtml = normalizeExplanationHtml(topic.explanation_html ?? '');

  return (
    <div>
      <Breadcrumbs
        crumbs={[
          { label: t('grammar.detail.breadcrumb.grammar'), to: '/grammar' },
          { label: topic.name },
        ]}
      />

      <div className="mt-2 mb-6">
        <h1 className="text-2xl font-bold text-gray-800">{topic.name}</h1>
      </div>

      {/* Explanation Preview / Trigger */}
      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-700">{t('grammar.detail.explanation')}</p>
        </div>

        {topicExplanationHtml ? (
          <button
            onClick={() => setExplanationModalOpen(true)}
            className="group relative w-full overflow-hidden rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md"
          >
            {/* Fade out overlay at the bottom */}
            <div className="absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-white to-transparent pointer-events-none" />
            
            {/* Hover overlay hint */}
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/50 opacity-0 backdrop-blur-[1px] transition-opacity duration-200 group-hover:opacity-100">
              <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-800 shadow-md">
                <BookOpen className="h-4 w-4" />
                {t('grammar.detail.editExplanation')}
              </span>
            </div>

            <div
              className="prose prose-sm prose-blue max-w-none text-gray-600 line-clamp-4"
              dangerouslySetInnerHTML={{ __html: topicExplanationHtml }}
            />
          </button>
        ) : (
          <button
            onClick={() => setExplanationModalOpen(true)}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 py-8 text-gray-500 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-600"
          >
            <div className="rounded-full bg-white p-3 shadow-sm">
              <Plus className="h-6 w-6" />
            </div>
            <span className="font-medium">{t('grammar.detail.addExplanation')}</span>
          </button>
        )}
      </div>

      {/* Explanation modal — 75% of viewport */}
      {explanationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setExplanationModalOpen(false)}
          />
          {/* Panel */}
          <div
            className="relative z-10 flex flex-col rounded-2xl bg-white shadow-xl"
            style={{ width: '75vw', height: '78vh' }}
          >
            {/* Modal header */}
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-5 py-3">
              <h2 className="text-base font-semibold text-gray-800">{t('grammar.detail.explanationTitle', { name: topic.name })}</h2>
              <button
                type="button"
                onClick={() => setExplanationModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Editor — fills remaining height */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <RichTextEditor
                content={explanationHtml}
                onChange={setExplanationHtml}
                placeholder={t('grammar.detail.explanationPlaceholder')}
              />
            </div>

            {/* Modal footer */}
            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-200 px-5 py-3">
              {explanationSaved && (
                <span className="text-xs font-medium text-green-600">{t('grammar.detail.saved')}</span>
              )}
              <button
                type="button"
                onClick={() => setExplanationModalOpen(false)}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                {t('grammar.detail.cancel')}
              </button>
              <Button type="button" onClick={handleSaveExplanation} disabled={savingExplanation}>
                <Save className="mr-1.5 h-4 w-4" />
                {savingExplanation ? t('grammar.detail.saving') : t('grammar.detail.save')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Questions */}
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-700">
          {t('grammar.detail.quizQuestions', { count: questions.length })}
        </p>
        <div className="flex items-center gap-2">
          {questions.length > 1 && !reordering && (
            <button
              onClick={() => setReordering(true)}
              className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-200"
            >
              <ArrowUpDown className="h-4 w-4" />
              {t('grammar.detail.reorder')}
            </button>
          )}
        </div>
      </div>


      {reordering ? (
        <ReorderList
          items={questions.map((q) => ({
            id: q.id,
            title: q.question_text || t('common.audioOnly'),
            subtitle: `${q.points_full} ${t('common.pts')}`,
            badge: TYPE_BADGES[q.question_type],
          }))}
          onSave={handleReorderSave}
          onCancel={() => setReordering(false)}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {questions.map((q) => (
            <ContentCard
              key={q.id}
              title={q.question_text || t('common.audioOnly')}
              subtitle={`${q.points_full} ${t('common.pts')}`}
              orderNumber={q.order_number}
              badge={TYPE_BADGES[q.question_type]}
              onClick={() => navigate(`/grammar/questions/${q.id}/edit`)}
              onEdit={() => navigate(`/grammar/questions/${q.id}/edit`)}
              onDelete={() => handleDeleteQuestion(q.id)}
            />
          ))}
          <CreateBox
            label={t('grammar.detail.addQuestion')}
            onClick={() => navigate(`/grammar/${topicId}/questions/new`)}
          />
        </div>
      )}
    </div>
  );
}
