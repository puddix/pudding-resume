import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FullPageLoading, MainContentLoading, PageLoading } from './components/common/PageLoading';
import { FloatingHeader } from './components/common/FloatingHeader';
import { AIUsageLayout } from './pages/AIUsageLayout';
import { ResumeListRoute } from './pages/ResumeListRoute';
import { RouteScrollReset } from './components/common/RouteScrollReset';
import { BrowserRouter, Navigate, Outlet, Route, Routes, parsePath, useLocation, useNavigate } from 'react-router-dom';
const HomePage = lazy(() => import('./pages/HomePage'));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage'));
const TemplatePreviewPage = lazy(() => import('./pages/TemplatePreviewPage'));
const ResumePage = lazy(() => import('./pages/ResumePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AIUsagePage = lazy(() => import('./pages/AIUsagePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const AdminPromptsPage = lazy(() => import('./pages/admin/AIPromptsPage'));
const AdminPuddingPage = lazy(() => import('./pages/admin/PuddingPage'));
const AdminTemplatesPage = lazy(() => import('./pages/admin/TemplatesPage'));
const AdminLogsPage = lazy(() => import('./pages/admin/LogsPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/NotificationsPage'));
const AdminFooterPage = lazy(() => import('./pages/admin/FooterPage'));
const AdminFontSettingsPage = lazy(() => import('./pages/admin/FontSettingsPage'));
import { LoginModal } from './components/auth/LoginModal';
import { RegisterModal } from './components/auth/RegisterModal';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import { ConfirmProvider } from './components/common/ConfirmModal';
import { PuddingConfirmation } from './components/PuddingConfirmation';
import { GlobalContextMenu } from './components/common/GlobalContextMenu';
import { saveSettings, type LocalSettingsPayload, type SupportedLanguage } from './utils/localSettings';
import { applyThemeMode, readStoredThemeMode, rememberThemeMode, type ThemeMode } from './utils/themeMode';
import i18n from './utils/i18n';
import { DEFAULT_LOCALE, getDefaultLocalePath, getLocaleFromPath, isPublicLocalePath, replaceLocaleInUrl, stripLocalePrefix } from './utils/localePath';
import { buildAuthPath, getAuthReturnPath, type AuthRouteState } from './utils/authNavigation';

function ThemeModeSync() {
  useEffect(() => {
    const applyMode = (mode: ThemeMode) => {
      rememberThemeMode(mode);
      applyThemeMode(mode);
    };

    const syncThemeMode = () => {
      applyMode(readStoredThemeMode());
    };

    const syncThemeModeFromSettings = (event: Event) => {
      const detail = (event as CustomEvent<{
        changedKeys?: string[];
        partial?: Partial<LocalSettingsPayload>;
      }>).detail;

      if (detail?.changedKeys?.includes('theme_mode') || detail?.partial?.theme_mode) {
        applyMode(readStoredThemeMode());
        return;
      }

      syncThemeMode();
    };

    syncThemeMode();

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', syncThemeMode);
    window.addEventListener('pudding:settings-changed', syncThemeModeFromSettings);

    return () => {
      media.removeEventListener('change', syncThemeMode);
      window.removeEventListener('pudding:settings-changed', syncThemeModeFromSettings);
    };
  }, []);

  return null;
}

function LegacyLocaleRedirect() {
  const location = useLocation();
  const locale = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;
  return <Navigate to={replaceLocaleInUrl(location.pathname, location.search, location.hash, locale)} state={location.state} replace />;
}

function FullscreenResumeLayout() {
  // Remove the scrollbar gutter before the lazy route's first loading frame.
  useLayoutEffect(() => {
    document.documentElement.classList.add('resume-route-fullscreen');
    document.body.classList.add('resume-route-fullscreen');
    return () => {
      document.documentElement.classList.remove('resume-route-fullscreen');
      document.body.classList.remove('resume-route-fullscreen');
    };
  }, []);

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Outlet />
    </Suspense>
  );
}

function MainLayout() {
  const { pathname } = useLocation();
  const home = isPublicLocalePath(pathname);
  const locale = getLocaleFromPath(pathname) || DEFAULT_LOCALE;
  const library = /^\/(resumes|templates)(?:\/|$)/.test(pathname);
  const pageStyle = home
    ? 'homepage-root bg-[var(--homepage-paper)] text-gray-950 transition-colors duration-300 dark:text-slate-50'
    : library
      ? 'paper-library bg-[var(--bg-page)] text-[var(--text-primary)] theme-color-transition'
      : 'bg-[var(--bg-page)] text-gray-900 theme-color-transition';

  return (
    <div className={`app-layout ${pageStyle}`}>
      <FloatingHeader homePath={getDefaultLocalePath(locale)} />
      <Suspense fallback={<RouteLoadingFallback inLayout />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

function LocalePublicLayout() {
  const location = useLocation();
  const locale = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;

  useEffect(() => {
    if (i18n.language !== locale) {
      i18n.changeLanguage(locale);
    }
    saveSettings({ language: locale });
  }, [locale]);

  if (location.pathname === '/en/') {
    return <Navigate to={`/en${location.search}${location.hash}`} state={location.state} replace />;
  }

  return <Outlet />;
}

function LocaleAuthModal({ mode }: { mode: 'login' | 'register' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const lang = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;
  const routeState = location.state as AuthRouteState | null;
  const closePath = getAuthReturnPath(routeState, getDefaultLocalePath(lang));

  const close = () => {
    // Keep the selected language when sign-in started on the localized home page.
    const { pathname = '/', search = '', hash = '' } = parsePath(closePath);
    const target = isPublicLocalePath(pathname) ? replaceLocaleInUrl(pathname, search, hash, lang) : closePath;
    navigate(target, { replace: true });
  };
  const switchLanguage = (next: SupportedLanguage) => navigate(
    replaceLocaleInUrl(location.pathname, location.search, location.hash, next),
    { replace: true, state: routeState },
  );
  const switchToLogin = () => navigate(buildAuthPath(lang, 'login'), {
    replace: true,
    state: routeState,
  });
  const switchToRegister = () => navigate(buildAuthPath(lang, 'register'), {
    replace: true,
    state: routeState,
  });

  return (
    <>
      <LoginModal
        open={mode === 'login'}
        onClose={close}
        onLanguageChange={switchLanguage}
        onSwitchToRegister={switchToRegister}
      />
      <RegisterModal
        open={mode === 'register'}
        onClose={close}
        onLanguageChange={switchLanguage}
        onSwitchToLogin={switchToLogin}
      />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ConfirmProvider>
          <PuddingConfirmation />
          <AuthProvider>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/zh-CN/*" element={<LegacyLocaleRedirect />} />
                <Route path="/en-US/*" element={<LegacyLocaleRedirect />} />
                <Route element={<LocalePublicLayout />}>
                  <Route path="/login" element={<LocaleAuthModal mode="login" />} />
                  <Route path="/register" element={<LocaleAuthModal mode="register" />} />
                  <Route path="/en/login" element={<LocaleAuthModal mode="login" />} />
                  <Route path="/en/register" element={<LocaleAuthModal mode="register" />} />
                  <Route element={<MainLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/en" element={<HomePage />} />
                  </Route>
                </Route>
                <Route element={<MainLayout />}>
                  <Route path="/resumes" element={<ResumeListRoute />} />
                  <Route path="/resumes/page/:page" element={<ResumeListRoute />} />
                  <Route path="/templates" element={<TemplatesPage />} />
                  <Route path="/templates/page/:page" element={<TemplatesPage />} />
                  <Route path="/templates/category/:slug" element={<TemplatesPage />} />
                  <Route path="/templates/category/:slug/page/:page" element={<TemplatesPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/ai-usage" element={<AIUsagePage />} />
                </Route>
                <Route element={<FullscreenResumeLayout />}>
                  <Route path="/templates/:templateId/preview" element={<TemplatePreviewPage />} />
                  <Route path="/resume/:resumeId?" element={<ResumePage />} />
                </Route>
                <Route path="/about" element={<AboutPage />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="users" element={<UsersPage />} />
                  <Route path="ai-prompts" element={<AdminPromptsPage />} />
                  <Route path="pudding" element={<AdminPuddingPage />} />
                  <Route path="templates" element={<AdminTemplatesPage />} />
                  <Route path="logs" element={<AdminLogsPage />} />
                  <Route path="notifications" element={<AdminNotificationsPage />} />
                  <Route path="footer" element={<AdminFooterPage />} />
                  <Route path="font-settings" element={<AdminFontSettingsPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <RouteScrollReset />
            <ThemeModeSync />
            <GlobalContextMenu />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

function RouteLoadingFallback({ inLayout = false }: { inLayout?: boolean }) {
  const { pathname } = useLocation();
  const { t } = useTranslation('resume');
  if (stripLocalePrefix(pathname) === '/') {
    return <PageLoading className="fixed inset-0 z-[60] bg-[var(--homepage-paper)]" />;
  }
  if (/^\/ai-usage\/?$/.test(pathname)) return <AIUsageLayout />;
  const label = /^\/templates(?:\/|$)/.test(pathname) ? t('templatesPage.loading')
    : /^\/resume(?:\/|$)/.test(pathname) ? t('loadResume')
    : undefined;
  if (!inLayout) return <FullPageLoading label={label} />;
  return <MainContentLoading label={label} />;
}

export default App;
