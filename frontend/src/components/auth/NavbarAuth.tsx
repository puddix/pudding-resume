import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BarChart3 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getLocaleFromPath } from '../../utils/localePath';
import { normalizeLanguage } from '../../utils/localSettings';
import { buildAuthPath } from '../../utils/authNavigation';
import { useToast } from '../common/Toast';
import { AccountMenu } from './AccountMenu';
import { NotificationCenter } from '../common/NotificationCenter';

export function NavbarAuth() {
  const { isLoggedIn, sessionLoading } = useAuth();
  const { t, i18n } = useTranslation('auth');
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const currentPath = `${location.pathname}${location.search}${location.hash}`;
  const authLocale = getLocaleFromPath(location.pathname)
    ?? normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  const openLogin = () => {
    navigate(buildAuthPath(authLocale, 'login'), { state: { returnTo: currentPath } });
  };

  const openUsage = () => {
    if (!isLoggedIn) {
      showToast(t('notLoggedIn'), 'info');
      openLogin();
      return;
    }
    navigate('/ai-usage');
  };

  if (sessionLoading) {
    return null;
  }

  const usageLabel = t('usageInfo', { defaultValue: '用量信息' });
  const isUsageActive = location.pathname.startsWith('/ai-usage');

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {!isLoggedIn && <NotificationCenter />}
      <AccountMenu key={location.key} openLogin={openLogin} />
      {!isLoggedIn && (
        <button
          type="button"
          onClick={openUsage}
          aria-label={usageLabel}
          aria-current={isUsageActive ? 'page' : undefined}
          className="hidden h-9 w-9 items-center justify-center rounded-full text-gray-600 hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-foreground)] dark:text-white md:inline-flex"
        >
          <BarChart3 className="h-5 w-5" strokeWidth={3.6} />
        </button>
      )}
    </div>
  );
}
