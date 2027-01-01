import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LoginButton, PendingAvatar } from '../common/HeaderView';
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
    return <PendingAvatar />;
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {isLoggedIn ? <AccountMenu key={location.key} openLogin={openLogin} /> : (
        <LoginButton label={t('login.title')} onClick={openLogin} />
      )}
    </div>
  );
}
