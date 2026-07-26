import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { Lesson, Question, QuestionType } from '@repo/shared';
import { getLesson, getQuestions, deleteQuestion, reorderItems } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { ContentCard } from '../../components/ContentCard';
import { CreateBox } from '../../components/CreateBox';
import { Breadcrumbs, type Crumb } from '../../components/Breadcrumbs';
import { ReorderList } from '../../components/ReorderList';
import { ArrowUpDown, Eye } from 'lucide-react';

export function LessonDetailPage() {
  const { lessonId: lessonIdStr } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const lessonId = Number(lessonIdStr);
  const { t } = useTranslation();

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);
  const [loading, setLoading] = useState(true);
  const [reordering, setReordering] = useState(false);

  const TYPE_BADGES: Record<QuestionType, { label: string; color: string }> = {
    mcq: { label: t('question.badge.mcq'), color: '#3b82f6' },
    fill_in_blank: { label: t('question.badge.fillBlank'), color: '#22c55e' },
    construct_sentence: { label: t('question.badge.construct'), color: '#a855f7' },
    match_pairs: { label: t('question.badge.match'), color: '#f97316' },
    typing: { label: t('question.badge.typing'), color: '#ef4444' },
  };

  const load = async () => {
    setLoading(true);
    try {
      const [l, qs] = await Promise.all([getLesson(lessonId), getQuestions(lessonId)]);
      setLesson(l);
      setQuestions(qs);

      // Build breadcrumbs by walking up the hierarchy
      const { data: section } = await supabase
        .from('sections')
        .select('id, name, level_id')
        .eq('id', l.section_id)
        .single();
      const { data: level } = await supabase
        .from('levels')
        .select('id, name')
        .eq('id', section?.level_id)
        .single();

      setCrumbs([
        { label: t('common.curriculum'), to: '/levels' },
        {
          label: level?.name ?? t('common.level'),
          to: level ? `/vocabulary?scope=level&id=${level.id}` : '/levels',
        },
        {
          label: section?.name ?? t('common.section'),
          to: section ? `/vocabulary?scope=section&id=${section.id}` : '/levels',
        },
        { label: l.name },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [lessonId]);

  const handleDelete = async (qId: number) => {
    if (!confirm(t('common.confirmDeleteQuestion'))) return;
    await deleteQuestion(qId);
    load();
  };

  const handleReorderSave = async (ordered: { id: number; order_number: number }[]) => {
    await reorderItems('questions', ordered);
    setReordering(false);
    load();
  };

  if (loading) return <p className="text-gray-500">{t('common.loading')}</p>;
  if (!lesson) return <p className="text-gray-500">{t('lesson.detail.notFound')}</p>;

  return (
    <div>
      <Breadcrumbs crumbs={crumbs} />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{lesson.name}</h1>
          <p className="text-sm text-gray-500">
            {t('lesson.detail.questionCount', { count: questions.length })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/lessons/${lessonId}/preview`)}
            className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-600 transition hover:bg-blue-100"
          >
            <Eye className="h-4 w-4" />
            {t('common.preview')}
          </button>
          {questions.length > 1 && !reordering && (
            <button
              onClick={() => setReordering(true)}
              className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-200"
            >
              <ArrowUpDown className="h-4 w-4" />
              {t('common.reorder')}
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
              onClick={() => navigate(`/questions/${q.id}/edit`)}
              onEdit={() => navigate(`/questions/${q.id}/edit`)}
              onDelete={() => handleDelete(q.id)}
            />
          ))}
          <CreateBox
            label={t('lesson.detail.addQuestion')}
            onClick={() => navigate(`/questions/new?lessonId=${lessonId}`)}
          />
        </div>
      )}
    </div>
  );
}
