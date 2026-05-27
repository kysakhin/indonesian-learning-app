import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, RotateCcw } from 'lucide-react';
import {
  getAdminStats,
  getStudentSectionRepeats,
  type AdminStudentPerformance,
  type AdminStudentSectionRepeats,
} from '../../lib/api';

function formatDate(value: string | null) {
  if (!value) return 'Never';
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
  const { studentId } = useParams<{ studentId: string }>();
  const [student, setStudent] = useState<AdminStudentPerformance | null>(null);
  const [sectionRepeats, setSectionRepeats] = useState<AdminStudentSectionRepeats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!studentId) {
        setError('Student not found');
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
        setError(err instanceof Error ? err.message : 'Failed to load student stats');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [studentId]);

  const totalSectionRepeats = useMemo(
    () => sectionRepeats.reduce((sum, section) => sum + section.repeat_attempts, 0),
    [sectionRepeats]
  );

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-gray-500">Loading student stats...</p>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Link to="/stats/students" className="text-sm font-medium text-teal-700 hover:text-teal-800">
          Back to students
        </Link>
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error || 'Student not found'}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link to="/stats/students" className="text-sm font-medium text-teal-700 hover:text-teal-800">
          Back to students
        </Link>
        <div className="mt-3 flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-gray-800">{student.name || student.email}</h1>
          <p className="text-sm text-gray-500">{student.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="XP" value={student.total_xp} />
        <MetricCard label="Current streak" value={student.current_streak} />
        <MetricCard label="Lesson attempts" value={student.lesson_attempts} />
        <MetricCard label="Section repeats" value={totalSectionRepeats} />
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <RotateCcw className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">Repeats per section</h2>
            <p className="text-sm text-gray-500">
              Repeat count is lesson attempts after the first attempt for each lesson in a section.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-3 py-2">Section</th>
                <th className="px-3 py-2 text-right">Repeats</th>
                <th className="px-3 py-2 text-right">Total attempts</th>
                <th className="px-3 py-2 text-right">Lessons attempted</th>
                <th className="px-3 py-2">Last attempted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sectionRepeats.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-gray-500" colSpan={5}>
                    No lesson attempts recorded yet.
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
            <h2 className="text-lg font-semibold text-gray-800">Progress</h2>
            <p className="text-sm text-gray-500">Completed and in-progress content for this student.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MetricCard label="Lessons completed" value={student.lessons_completed} />
          <MetricCard label="Lessons in progress" value={student.lessons_in_progress} />
          <MetricCard label="Grammar completed" value={student.grammar_completed} />
          <MetricCard label="Grammar in progress" value={student.grammar_in_progress} />
        </div>
        <p className="mt-4 text-sm text-gray-500">
          Last active: {formatDate(student.last_activity_date)}
        </p>
      </section>
    </div>
  );
}
