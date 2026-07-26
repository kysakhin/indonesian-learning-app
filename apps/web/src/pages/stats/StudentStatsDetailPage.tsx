import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, RotateCcw } from 'lucide-react';
import {
  getAdminStats,
  getStudentSectionRepeats,
  type AdminStudentPerformance,
  type AdminStudentSectionRepeats,
} from '../../lib/api';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';

function formatDate(value: string | null) {
  if (!value) return i18n.t('common.never');
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

type MetricCardProps = {
  label: string;
  value: string | number;
};

function MetricCard({ label, value }: MetricCardProps) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-2 text-2xl font-bold text-gray-900">{value}</div>
    </div>
  );
}

export function StudentStatsDetailPage() {
  const { t } = useTranslation();
  const { studentId } = useParams<{ studentId: string }>();
  const [student, setStudent] = useState<AdminStudentPerformance | null>(null);
  const [sectionRepeats, setSectionRepeats] = useState<AdminStudentSectionRepeats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!studentId) {
        setError(t('studentStatsDetail.notFound'));
        setLoading(false);
        return;
      }

      try {
        const [stats, repeats] = await Promise.all([
          getAdminStats(),
          getStudentSectionRepeats(studentId),
        ]);
        setStudent(stats.student_performance.find((item) => item.user_id === studentId) ?? null);
        setSectionRepeats(repeats);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('studentStatsDetail.error'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [studentId, t]);

  const totalSectionRepeats = useMemo(
    () => sectionRepeats.reduce((sum, section) => sum + section.repeat_attempts, 0),
    [sectionRepeats]
  );

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-gray-500">{t('studentStatsDetail.loading')}</p>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Link to="/stats/students" className="text-sm font-medium text-teal-700 hover:text-teal-800">
          {t('studentStatsDetail.backToStudents')}
        </Link>
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error || t('studentStatsDetail.notFound')}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link to="/stats/students" className="text-sm font-medium text-teal-700 hover:text-teal-800">
          {t('studentStatsDetail.backToStudents')}
        </Link>
        <div className="mt-3 flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-gray-800">{student.name || student.email}</h1>
          <p className="text-sm text-gray-500">{student.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label={t('studentStatsDetail.xp')} value={student.total_xp} />
        <MetricCard label={t('studentStatsDetail.currentStreak')} value={student.current_streak} />
        <MetricCard label={t('studentStatsDetail.lessonAttempts')} value={student.lesson_attempts} />
        <MetricCard label={t('studentStatsDetail.sectionRepeats')} value={totalSectionRepeats} />
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <RotateCcw className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">{t('studentStatsDetail.repeatsPerSection')}</h2>
            <p className="text-sm text-gray-500">
              {t('studentStatsDetail.repeatsDesc')}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-3 py-2">{t('studentStatsDetail.column.section')}</th>
                <th className="px-3 py-2 text-right">{t('studentStatsDetail.column.repeats')}</th>
                <th className="px-3 py-2 text-right">{t('studentStatsDetail.column.totalAttempts')}</th>
                <th className="px-3 py-2 text-right">{t('studentStatsDetail.column.lessonsAttempted')}</th>
                <th className="px-3 py-2">{t('studentStatsDetail.column.lastAttempted')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sectionRepeats.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-gray-500" colSpan={5}>
                    {t('studentStatsDetail.noAttempts')}
                  </td>
                </tr>
              ) : (
                sectionRepeats.map((section) => (
                  <tr key={section.section_id}>
                    <td className="px-3 py-3">
                      <div className="font-medium text-gray-800">{section.section_name}</div>
                      <div className="text-xs text-gray-500">{section.level_name}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-gray-800">
                      {section.repeat_attempts}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {section.total_attempts}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {section.lessons_attempted}
                    </td>
                    <td className="px-3 py-3 text-gray-600">
                      {formatDate(section.last_attempted_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">{t('studentStatsDetail.progress')}</h2>
            <p className="text-sm text-gray-500">{t('studentStatsDetail.progressDesc')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MetricCard label={t('studentStatsDetail.lessonsCompleted')} value={student.lessons_completed} />
          <MetricCard label={t('studentStatsDetail.grammarCompleted')} value={student.grammar_completed} />
        </div>
        <p className="mt-4 text-sm text-gray-500">
          {t('studentStatsDetail.lastActive', { date: formatDate(student.last_activity_date) })}
        </p>
      </section>
    </div>
  );
}
