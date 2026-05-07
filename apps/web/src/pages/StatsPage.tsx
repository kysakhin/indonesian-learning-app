import { useEffect, useState } from 'react';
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
import { AlertTriangle, BookOpen, Clock, GraduationCap, TrendingUp, Users } from 'lucide-react';

function formatDate(value: string | null) {
  if (!value) return 'Never';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StatsPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await getAdminStats();
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load stats');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-gray-500">Loading stats...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-red-500">{error || 'Failed to load stats'}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Stats</h1>
        <p className="mt-1 text-sm text-gray-500">
          Overview of student activity and progress.
        </p>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Students learning this week
            </h2>
            <p className="text-sm text-gray-500">
              {stats.learning_this_week.total_active} active in the last 7 days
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
                name="Active Students"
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
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Per-student performance
            </h2>
            <p className="text-sm text-gray-500">
              Progress, XP, streaks, and lesson attempts by student.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-3 py-2">Student</th>
                <th className="px-3 py-2 text-right">XP</th>
                <th className="px-3 py-2 text-right">Streak</th>
                <th className="px-3 py-2 text-right">Lessons</th>
                <th className="px-3 py-2 text-right">Grammar</th>
                <th className="px-3 py-2 text-right">Lesson attempts</th>
                <th className="px-3 py-2">Last active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats.student_performance.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-gray-500" colSpan={7}>
                    No student progress yet.
                  </td>
                </tr>
              ) : (
                stats.student_performance.map((student) => (
                  <tr key={student.user_id}>
                    <td className="px-3 py-3">
                      <div className="font-medium text-gray-800">
                        {student.name || student.email}
                      </div>
                      <div className="text-xs text-gray-500">{student.email}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-gray-800">
                      {student.total_xp}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {student.current_streak}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {student.lessons_completed}
                      <span className="text-xs text-gray-400"> done</span>
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {student.grammar_completed}
                      <span className="text-xs text-gray-400"> done</span>
                    </td>
                    <td className="px-3 py-3 text-right text-gray-700">
                      {student.lesson_attempts}
                    </td>
                    <td className="px-3 py-3 text-gray-600">
                      {formatDate(student.last_activity_date)}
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
            <h2 className="text-lg font-semibold text-gray-800">
              Lesson attempts
            </h2>
            <p className="text-sm text-gray-500">
              Counts every completed lesson session, including repeats.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-3 py-2">Lesson</th>
                <th className="px-3 py-2 text-right">Total attempts</th>
                <th className="px-3 py-2 text-right">Students</th>
                <th className="px-3 py-2 text-right">Repeats</th>
                <th className="px-3 py-2">Last attempted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats.lesson_attempts.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-gray-500" colSpan={5}>
                    No lesson attempts recorded yet.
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
            <h3 className="font-semibold text-gray-800">Students likely stuck</h3>
          </div>
          {stats.likely_stuck.length === 0 ? (
            <p className="text-sm text-gray-500">No students are currently struggling.</p>
          ) : (
            <ul className="space-y-3">
              {stats.likely_stuck.map((u) => (
                <li key={u.user_id} className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-gray-800">{u.name || u.email}</span>
                  <span className="text-xs text-gray-500">
                    {u.success_rate}% success rate ({u.total_attempts} attempts)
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
            <h3 className="font-semibold text-gray-800">Need attention soon</h3>
          </div>
          {stats.attention_soon.length === 0 ? (
            <p className="text-sm text-gray-500">No access expiring in the next 7 days.</p>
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
                      {u.is_trial ? 'Trial ' : 'Access '}expires in {days} day{days !== 1 ? 's' : ''}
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
            <h3 className="font-semibold text-gray-800">Doing well</h3>
          </div>
          {stats.doing_well.length === 0 ? (
            <p className="text-sm text-gray-500">No active streaks yet.</p>
          ) : (
            <ul className="space-y-3">
              {stats.doing_well.map((u) => (
                <li key={u.user_id} className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-gray-800">{u.name || u.email}</span>
                  <span className="text-xs text-gray-500">
                    {u.current_streak} day streak • {u.total_xp} XP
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
