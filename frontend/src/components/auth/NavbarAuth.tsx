import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getLocaleFromPath } from '../../utils/localePath';
import { normalizeLanguage } from '../../utils/localSettings';
import { buildAuthPath } from '../../utils/authNavigation';
import { AccountMenu } from './AccountMenu';

export function NavbarAuth() {
  const { isLoggedIn, sessionLoading } = useAuth();
  const { t, i18n } = useTranslation('auth');
  const navigate = useNavigate();
  const location = useLocation();

  const currentPath = `${location.pathname}${location.search}${location.hash}`;
  const authLocale = getLocaleFromPath(location.pathname)
    ?? normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  const openLogin = () => {
    navigate(buildAuthPath(authLocale, 'login'), { state: { returnTo: currentPath } });
  };

  if (sessionLoading) {
    return null;
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {isLoggedIn ? <AccountMenu key={location.key} openLogin={openLogin} /> : (
        <button
          type="button"
          onClick={openLogin}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[var(--theme-accent)] px-4 text-sm font-semibold text-[var(--theme-accent-foreground)] transition-opacity hover:opacity-85"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          {t('login.title')}
        </button>
      )}
    </div>
  );
}
