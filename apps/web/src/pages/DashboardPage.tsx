import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { BookOpen, Layers, FileText, HelpCircle } from 'lucide-react';
import { getLevels } from '../lib/api';
import { supabase } from '../lib/supabase';

interface Stats {
  levels: number;
  sections: number;
  lessons: number;
  questions: number;
}

export function DashboardPage() {
  const [stats, setStats] = useState<Stats>({ levels: 0, sections: 0, lessons: 0, questions: 0 });

  useEffect(() => {
    async function load() {
      const [levels, sections, lessons, questions] = await Promise.all([
        supabase.from('levels').select('id', { count: 'exact', head: true }),
        supabase.from('sections').select('id', { count: 'exact', head: true }),
        supabase.from('lessons').select('id', { count: 'exact', head: true }),
        supabase.from('questions').select('id', { count: 'exact', head: true }),
      ]);
      setStats({
        levels: levels.count ?? 0,
        sections: sections.count ?? 0,
        lessons: lessons.count ?? 0,
        questions: questions.count ?? 0,
      });
    }
    load();
  }, []);

  // Suppress unused import warning — getLevels is used transitively by other pages,
  // but we keep this import for future use on dashboard
  void getLevels;

  const cards = [
    { label: 'Levels', count: stats.levels, icon: BookOpen, color: 'bg-blue-50 text-blue-600', to: '/levels' },
    { label: 'Sections', count: stats.sections, icon: Layers, color: 'bg-green-50 text-green-600', to: '/levels' },
    { label: 'Lessons', count: stats.lessons, icon: FileText, color: 'bg-purple-50 text-purple-600', to: '/levels' },
    { label: 'Questions', count: stats.questions, icon: HelpCircle, color: 'bg-orange-50 text-orange-600', to: '/levels' },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, count, icon: Icon, color, to }) => (
          <Link
            key={label}
            to={to}
            className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color}`}>
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-800">{count}</p>
              <p className="text-sm text-gray-500">{label}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
