import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getAdminStats, type AdminStats } from '../lib/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { AlertTriangle, ArrowRight, BookOpen, Clock, TrendingUp, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';

function formatDate(value: string | null) {
  if (!value) return i18n.t('common.never');
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StatsPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await getAdminStats();
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('stats.error'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [t]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-gray-500">{t('stats.loading')}</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-red-500">{error || t('stats.error')}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">{t('stats.title')}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {t('stats.subtitle')}
        </p>
      </div>

      <Link
        to="/stats/students"
        className="flex items-center justify-between rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800 transition hover:bg-teal-100"
      >
        <span>{t('stats.perStudent')}</span>
        <ArrowRight className="h-4 w-4" />
      </Link>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              {t('stats.weeklyStudents')}
            </h2>
            <p className="text-sm text-gray-500">
              {stats.learning_this_week.total_active}{t('stats.activeSuffix')}
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.learning_this_week.daily_active}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 12 }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 12 }}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: '#F3F4F6' }}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Bar
                dataKey="active_users"
                name={t('stats.activeStudents')}
                fill="#0D9488"
                radius={[4, 4, 0, 0]}
                maxBarSize={50}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              {t('stats.lessonAttempts')}
            </h2>
            <p className="text-sm text-gray-500">
              {t('stats.lessonAttemptsDesc')}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-3 py-2">{t('stats.column.lesson')}</th>
                <th className="px-3 py-2 text-right">{t('stats.column.totalAttempts')}</th>
                <th className="px-3 py-2 text-right">{t('stats.column.students')}</th>
                <th className="px-3 py-2 text-right">{t('stats.column.repeats')}</th>
                <th className="px-3 py-2">{t('stats.column.lastAttempted')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats.lesson_attempts.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-gray-500" colSpan={5}>
                    {t('stats.noAttempts')}
                  </td>
                </tr>
              ) : (
                stats.lesson_attempts.map((lesson) => (
                  <tr key={lesson.lesson_id}>
                    <td className="px-3 py-3">
                      <div className="font-medium text-gray-800">{lesson.lesson_name}</div>
                      <div className="text-xs text-gray-500">
                        {lesson.level_name} · {lesson.section_name}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-gray-800">
                      {lesson.total_attempts}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {lesson.unique_students}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {lesson.repeat_attempts}
                    </td>
                    <td className="px-3 py-3 text-gray-600">
                      {formatDate(lesson.last_attempted_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Section: 3 Columns */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Likely Stuck */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <h3 className="font-semibold text-gray-800">{t('stats.likelyStuck')}</h3>
          </div>
          {stats.likely_stuck.length === 0 ? (
            <p className="text-sm text-gray-500">{t('stats.noStruggling')}</p>
          ) : (
            <ul className="space-y-3">
              {stats.likely_stuck.map((u) => (
                <li key={u.user_id} className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-gray-800">{u.name || u.email}</span>
                  <span className="text-xs text-gray-500">
                    {t('stats.successRate', { rate: u.success_rate, attempts: u.total_attempts })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Need Attention Soon */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-5 w-5 text-rose-500" />
            <h3 className="font-semibold text-gray-800">{t('stats.needAttention')}</h3>
          </div>
          {stats.attention_soon.length === 0 ? (
            <p className="text-sm text-gray-500">{t('stats.noExpiring')}</p>
          ) : (
            <ul className="space-y-3">
              {stats.attention_soon.map((u) => {
                const days = Math.ceil(
                  (new Date(u.access_ends_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                );
                return (
                  <li key={u.email} className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-gray-800">
                      {u.student_name || u.email}
                    </span>
                    <span className="text-xs text-gray-500">
                      {t('stats.expiresIn', {
                        type: u.is_trial ? t('stats.expiresTrial') : t('stats.expiresAccess'),
                        count: days,
                        days,
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Doing Well */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-teal-600" />
            <h3 className="font-semibold text-gray-800">{t('stats.doingWell')}</h3>
          </div>
          {stats.doing_well.length === 0 ? (
            <p className="text-sm text-gray-500">{t('stats.noStreaks')}</p>
          ) : (
            <ul className="space-y-3">
              {stats.doing_well.map((u) => (
                <li key={u.user_id} className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-gray-800">{u.name || u.email}</span>
                  <span className="text-xs text-gray-500">
                    {t('stats.streak', { count: u.current_streak })} • {t('stats.xp', { xp: u.total_xp })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
