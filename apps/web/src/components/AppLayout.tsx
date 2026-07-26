import { Link, NavLink, Outlet, useLocation } from "react-router";
import {
  LogOut,
  LayoutGrid,
  BarChart3,
  Home,
  BookMarked,
  Users,
  CircleQuestionMark,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { useTranslation } from "react-i18next";

const sidebarLinkBase =
  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition";
const sidebarLinkInactive =
  "text-gray-600 hover:bg-gray-100 hover:text-gray-800";
const sidebarLinkActive = "bg-blue-50 text-blue-700";

type BottomTab = {
  to: string;
  label: string;
  icon: typeof Home;
  isActive: (pathname: string) => boolean;
};

/** Sidebar + bottom nav: content CMS (not App access, not Stats). */
function isManageSection(pathname: string): boolean {
  if (pathname.startsWith("/stats")) return false;
  if (pathname.startsWith("/students")) return false;
  return (
    pathname === "/" ||
    pathname.startsWith("/levels") ||
    pathname.startsWith("/lessons") ||
    pathname.startsWith("/questions") ||
    pathname.startsWith("/grammar") ||
    pathname.startsWith("/practice") ||
    pathname.startsWith("/vocabulary")
  );
}

const bottomTabs: BottomTab[] = [
  {
    to: "/",
    label: "nav.home",
    icon: Home,
    isActive: (p) => p === "/" || p === "",
  },
  {
    to: "/levels",
    label: "nav.quiz",
    icon: CircleQuestionMark,
    isActive: (p) =>
      p.startsWith("/levels") ||
      p.startsWith("/lessons") ||
      p.startsWith("/questions"),
  },
  {
    to: "/grammar",
    label: "nav.grammar",
    icon: BookMarked,
    isActive: (p) => p.startsWith("/grammar"), // covers /grammar/:topicId, /grammar/questions/...
  },
];

export function AppLayout() {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const { crumbs } = useBreadcrumbs();
  const isStatsShell = pathname.startsWith("/stats");
  const isStudentsShell = pathname.startsWith("/students");

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="flex w-60 shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-4">
          <h1 className="text-lg font-bold text-gray-800">{t('app.title')}</h1>
          <p className="mt-0.5 text-xs text-gray-500">{t('app.subtitle')}</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          <NavLink
            to="/"
            className={() =>
              `${sidebarLinkBase} ${isManageSection(pathname) ? sidebarLinkActive : sidebarLinkInactive}`
            }
          >
            <LayoutGrid className="h-4.5 w-4.5 shrink-0" />
            {t('nav.manage')}
          </NavLink>

          <NavLink
            to="/students"
            className={({ isActive }) =>
              `${sidebarLinkBase} ${isActive ? sidebarLinkActive : sidebarLinkInactive}`
            }
          >
            <Users className="h-4.5 w-4.5 shrink-0" />
            {t('nav.appAccess')}
          </NavLink>

          <NavLink
            to="/stats"
            className={({ isActive }) =>
              `${sidebarLinkBase} ${isActive ? sidebarLinkActive : sidebarLinkInactive}`
            }
          >
            <BarChart3 className="h-4.5 w-4.5 shrink-0" />
            {t('nav.stats')}
          </NavLink>
        </nav>

        <div className="border-t border-gray-200 p-3">
          <div className="mb-2 truncate px-3 text-xs text-gray-400">
            {user?.email}
          </div>
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            <LogOut className="h-4 w-4" />
            {t('nav.signOut')}
          </button>
        </div>
      </aside>

      {isStatsShell ? (
        <main className="min-h-0 flex-1 overflow-y-auto p-8">
          <Outlet />
        </main>
      ) : isStudentsShell ? (
        <main className="min-h-0 flex-1 overflow-y-auto bg-gray-50 p-6">
          <Outlet />
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-gray-100/80 p-4">
          <div className="flex h-full min-h-0 w-full max-w-[1100px] items-center justify-between gap-6">

            {/* Left side: Hierarchy Breadcrumbs tree (monochrome, visually distinguishable) */}
            <div className="flex flex-1 min-w-[180px] max-w-[280px] h-full flex-col justify-start pt-6 overflow-y-auto">
              {crumbs && crumbs.length > 0 && (
                <div className="flex flex-col gap-2 pl-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 mb-1">
                    {t('nav.goTo')}
                  </div>
                  <div className="flex flex-col relative space-y-1">
                    {crumbs.map((crumb, idx) => {
                      const isLast = idx === crumbs.length - 1;
                      const indentLevel = idx;

                      return (
                        <div
                          key={idx}
                          className="relative flex items-center py-1"
                          style={{ paddingLeft: `${indentLevel * 16}px` }}
                        >
                          {/* Tree connecting line */}
                          {idx > 0 && (
                            <div
                              className="absolute top-0 bottom-0 border-l border-gray-300"
                              style={{ left: `${(indentLevel - 1) * 16 + 7}px` }}
                            />
                          )}

                          {crumb.to && !isLast ? (
                            <Link
                              to={crumb.to}
                              className="group flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors truncate"
                            >
                              <span className="truncate">{crumb.label}</span>
                            </Link>
                          ) : (
                            <div className="flex items-center gap-2 text-sm font-bold text-gray-900 truncate">
                              <span className="truncate">{crumb.label}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Center: Fixed 500px Phone Viewport */}
            <div className="flex h-full min-h-0 w-[500px] shrink-0 flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
              <div className="min-h-0 flex-1 overflow-y-auto px-3 py-6">
                <Outlet />
              </div>
              <nav
                className="flex shrink-0 items-stretch justify-around border-t border-gray-200 bg-white px-1 pt-1 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]"
                aria-label={t('nav.manageSections')}
              >
                {bottomTabs.map(({ to, label, icon: Icon, isActive }) => {
                  const active = isActive(pathname);
                  return (
                    <Link
                      key={to + label}
                      to={to}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition ${active
                        ? "text-teal-600"
                        : "text-gray-500 hover:text-gray-700"
                        }`}
                    >
                      <Icon
                        className="h-6 w-6 shrink-0"
                        strokeWidth={active ? 2.25 : 2}
                      />
                      <span className="truncate">{t(label)}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Right side: Equal spacer matching Left Column width to keep 500px container centered */}
            <div className="flex flex-1 min-w-[180px] max-w-[280px] h-full" />
          </div>
        </main>
      )}
    </div>
  );
}
