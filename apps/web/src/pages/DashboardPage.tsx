import { Link } from 'react-router';
import { BookOpen, BookMarked, ChevronRight, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';

const PRIMARY = '#0D9488';
const MUTED = '#9CA3AF';

const ACTIONS = [
  {
    to: '/students',
    icon: Users,
    title: 'dashboard.appAccess',
    subtitle: 'dashboard.appAccessDesc',
  },
  {
    to: '/levels',
    icon: BookOpen,
    title: 'dashboard.lessons',
    subtitle: 'dashboard.lessonsDesc',
  },
  {
    to: '/grammar',
    icon: BookMarked,
    title: 'dashboard.grammar',
    subtitle: 'dashboard.grammarDesc',
  },
] as const;

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const displayName = user?.name?.trim() || user?.email || 'Admin';

  return (
    <div className="pb-2">
      <div className="mb-6">
        <p className="text-sm text-gray-500">{t('dashboard.welcome')}</p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">{displayName}</h1>
      </div>

      <h2 className="mb-3 text-lg font-semibold text-gray-900">{t('dashboard.manageContent')}</h2>

      <ul className="space-y-3">
        {ACTIONS.map(({ to, icon: Icon, title, subtitle }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex flex-row items-center rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md active:opacity-90"
            >
              <div
                className="mr-4 rounded-xl p-3"
                style={{ backgroundColor: 'rgba(13, 148, 136, 0.12)' }}
              >
                <Icon className="h-5 w-5" style={{ color: PRIMARY }} strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-gray-900">{t(title)}</p>
                <p className="mt-0.5 text-sm text-gray-500">{t(subtitle)}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0" style={{ color: MUTED }} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
