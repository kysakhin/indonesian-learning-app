import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { getAdminStats, type AdminStudentPerformance } from '../../lib/api';

function formatDate(value: string | null) {
  if (!value) return 'Never';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StudentStatsPage() {
  const [students, setStudents] = useState<AdminStudentPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await getAdminStats();
        setStudents(data.student_performance);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load student stats');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-gray-500">Loading student stats...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link to="/stats" className="text-sm font-medium text-teal-700 hover:text-teal-800">
          Back to stats
        </Link>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Student performance</h1>
            <p className="mt-1 text-sm text-gray-500">
              Progress, XP, streaks, and lesson attempts by student.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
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
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-gray-500" colSpan={8}>
                    No student progress yet.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.user_id} className="hover:bg-gray-50">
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
                    <td className="px-3 py-3 text-right">
                      <Link
                        to={`/stats/students/${student.user_id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-teal-700 hover:bg-teal-50"
                      >
                        Details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
