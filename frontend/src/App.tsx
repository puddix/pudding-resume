import { lazy, Suspense, useState, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
const MyResumePage = lazy(() => import('./pages/MyResumePage'));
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
const AdminTemplatesPage = lazy(() => import('./pages/admin/TemplatesPage'));
const AdminLogsPage = lazy(() => import('./pages/admin/LogsPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/NotificationsPage'));
import { LoginModal } from './components/auth/LoginModal';
import { RegisterModal } from './components/auth/RegisterModal';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import { ConfirmProvider } from './components/common/ConfirmModal';
import { GlobalContextMenu } from './components/common/GlobalContextMenu';
import { Live2D, type Live2DNearbyBehavior, type Live2DPosition } from './components/effects/Live2D';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type LocalSettingsPayload,
} from './utils/localSettings';
import { applyThemeMode, readStoredThemeMode, rememberThemeMode, type ThemeMode } from './utils/themeMode';
import i18n from './utils/i18n';
import { DEFAULT_LOCALE, getDefaultLocalePath, getLocaleFromPath, replaceLocaleInUrl } from './utils/localePath';
import { buildAuthPath, getAuthReturnPath, type AuthRouteState } from './utils/authNavigation';

function Live2DWrapper() {
  const location = useLocation();
  const [localSettings, setLocalSettings] = useState<LocalSettingsPayload>(() => (
    loadSettings() ?? DEFAULT_SETTINGS
  ));
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia('(max-width: 768px)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const refreshLocalSettings = () => {
      setLocalSettings(loadSettings() ?? DEFAULT_SETTINGS);
    };

    window.addEventListener('pudding:settings-changed', refreshLocalSettings);
    window.addEventListener('storage', refreshLocalSettings);
    return () => {
      window.removeEventListener('pudding:settings-changed', refreshLocalSettings);
      window.removeEventListener('storage', refreshLocalSettings);
    };
  }, []);

  // Live2D layout is device-specific for both guests and signed-in users.
  const live2dSettings = localSettings;

  // 未登录默认开启；登录后按偏好设置决定
  const enabled = live2dSettings?.live2d_enabled ?? false;
  // 编辑器页面按 show_editor 偏好决定
  const isEditor = location.pathname === '/resume' || location.pathname.startsWith('/resume/');
  const showInEditor = live2dSettings?.live2d_show_editor ?? true;
  const showOnMobile = live2dSettings?.live2d_mobile_show ?? false;
  const shouldShow = enabled && (showOnMobile || !isMobile) && (!isEditor || showInEditor);

  // 控制 widget DOM 的显示/隐藏（不删除 DOM，避免触发库内部 parentNode 错误）
  useEffect(() => {
    const el = document.getElementById('live2d-widget');
    if (el) {
      el.style.display = shouldShow ? '' : 'none';
    }
  }, [shouldShow]);

  if (!shouldShow) return null;

  // 从偏好设置读取参数，未登录使用默认值
  const position = live2dSettings?.live2d_position || 'right';
  const width = live2dSettings?.live2d_width || 140;
  const height = live2dSettings?.live2d_height || 260;
  const hOffset = live2dSettings?.live2d_h_offset ?? 20;
  const vOffset = live2dSettings?.live2d_v_offset ?? -40;
  const scale = live2dSettings?.live2d_scale || 1;
  const opacity = live2dSettings?.live2d_opacity || 1;
  const enablePointerEventsPassThrough = live2dSettings?.live2d_enable_pointer_events_pass_through ?? true;
  const peekVisibleRatio = live2dSettings?.live2d_peek_visible_ratio ?? 0.72;
  const nearbyRetractRatio = live2dSettings?.live2d_nearby_retract_ratio ?? 0.28;
  const nearbyBehavior = live2dSettings?.live2d_nearby_behavior ?? 'retract';
  const proximityThreshold = live2dSettings?.live2d_proximity_threshold ?? 120;
  const restoreDelay = live2dSettings?.live2d_restore_delay ?? 400;
  const transitionDuration = live2dSettings?.live2d_transition_duration ?? 320;
  const pinned = live2dSettings?.live2d_pinned ?? false;

  return (
    <Live2D
      position={position as Live2DPosition}
      width={width}
      height={height}
      hOffset={hOffset}
      vOffset={vOffset}
      scale={scale}
      opacity={opacity}
      enablePointerEventsPassThrough={enablePointerEventsPassThrough}
      peekVisibleRatio={peekVisibleRatio}
      nearbyRetractRatio={nearbyRetractRatio}
      nearbyBehavior={nearbyBehavior as Live2DNearbyBehavior}
      proximityThreshold={proximityThreshold}
      restoreDelay={restoreDelay}
      transitionDuration={transitionDuration}
      pinned={pinned}
    />
  );
}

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

function RouteScrollReset() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) return;
    window.scrollTo({ left: 0, top: 0 });
  }, [location.pathname, location.hash]);

  return null;
}

function LegacyLocaleRedirect() {
  const location = useLocation();
  const locale = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;
  return <Navigate to={replaceLocaleInUrl(location.pathname, location.search, location.hash, locale)} state={location.state} replace />;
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

  return (
    <>
      <HomePage />
      <Outlet />
    </>
  );
}

function LocaleAuthModal({ mode }: { mode: 'login' | 'register' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const lang = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;
  const routeState = location.state as AuthRouteState | null;
  const closePath = getAuthReturnPath(routeState, getDefaultLocalePath(lang));

  const close = () => navigate(closePath, { replace: true });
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
        onSwitchToRegister={switchToRegister}
      />
      <RegisterModal
        open={mode === 'register'}
        onClose={close}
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
          <AuthProvider>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<LocalePublicLayout />}>
                  <Route index element={null} />
                  <Route path="login" element={<LocaleAuthModal mode="login" />} />
                  <Route path="register" element={<LocaleAuthModal mode="register" />} />
                </Route>
                <Route path="/en" element={<LocalePublicLayout />}>
                  <Route index element={null} />
                  <Route path="login" element={<LocaleAuthModal mode="login" />} />
                  <Route path="register" element={<LocaleAuthModal mode="register" />} />
                </Route>
                <Route path="/zh-CN/*" element={<LegacyLocaleRedirect />} />
                <Route path="/en-US/*" element={<LegacyLocaleRedirect />} />
                <Route path="/resumes" element={<MyResumePage />} />
                <Route path="/templates" element={<TemplatesPage />} />
                <Route path="/templates/:templateId/preview" element={<TemplatePreviewPage />} />
                <Route path="/resume/:resumeId?" element={<ResumePage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/ai-usage" element={<AIUsagePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="users" element={<UsersPage />} />
                  <Route path="templates" element={<AdminTemplatesPage />} />
                  <Route path="logs" element={<AdminLogsPage />} />
                  <Route path="notifications" element={<AdminNotificationsPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <RouteScrollReset />
            <ThemeModeSync />
            <Live2DWrapper />
            <GlobalContextMenu />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-gray-950">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-500 dark:border-gray-700 dark:border-t-blue-400" />
    </div>
  );
}

export default App;
