import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Sparkles, FileStack, Globe2, LayoutDashboard, PanelBottom, RefreshCw, ScrollText, Users, Wallet } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FloatingHeader } from '../../components/common/FloatingHeader';
import { PageHeading } from '../../components/common/PageHeading';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/admin', icon: LayoutDashboard, key: 'dashboard', end: true },
  { to: '/admin/users', icon: Users, key: 'users', end: false },
  { to: '/admin/pudding', icon: Wallet, key: 'pudding', end: false },
  { to: '/admin/ai-prompts', icon: Sparkles, key: 'prompts', end: false },
  { to: '/admin/templates', icon: FileStack, key: 'templates', end: false },
  { to: '/admin/notifications', icon: Bell, key: 'notifications', end: false },
  { to: '/admin/footer', icon: PanelBottom, key: 'footer', end: false },
  { to: '/admin/font-settings', icon: Globe2, key: 'fontSettings', end: false },
  { to: '/admin/logs', icon: ScrollText, key: 'logs', end: false },
] as const;

export default function AdminLayout() {
  const { role, isLoggedIn, sessionLoading } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation('admin');

  useEffect(() => {
    if (sessionLoading) return;
    if (!isLoggedIn || role !== 'admin') {
      navigate('/', { replace: true });
    }
  }, [isLoggedIn, role, sessionLoading, navigate]);

  if (sessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
        <RefreshCw className="animate-spin text-gray-400" size={30} />
      </div>
    );
  }

  if (!isLoggedIn || role !== 'admin') return null;

  return (
    <div className="admin-page app-layout bg-[var(--bg-page)] text-[#111827] transition-colors duration-200 dark:text-slate-50">
      <FloatingHeader />

      <main className="pb-24">
        <div className="app-content page-content">
          <PageHeading title={t('layout.title')} description={t('layout.subtitle')} />

          <nav className="mb-8 flex flex-wrap gap-1.5 lg:hidden" aria-label={t('layout.title')}>
            {navItems.map(({ to, icon: Icon, key, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)]'
                      : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600 dark:hover:bg-white/[0.05] dark:hover:text-slate-200'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {t(`nav.${key}`)}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-start gap-8 lg:gap-10">
            <nav className="app-sidebar hidden w-[180px] shrink-0 lg:block" aria-label={t('layout.title')}>
              <div className="space-y-1">
                {navItems.map(({ to, icon: Icon, key, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-sm transition-colors ${
                        isActive
                          ? 'bg-[var(--theme-accent)] font-semibold text-[var(--theme-accent-foreground)]'
                          : 'font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.05] dark:hover:text-slate-200'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {t(`nav.${key}`)}
                  </NavLink>
                ))}
              </div>
            </nav>

            <div className="min-w-0 flex-1">
              <Outlet />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
