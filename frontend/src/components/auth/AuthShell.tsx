import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveSettings, type SupportedLanguage } from '../../utils/localSettings';
import { lockModalScroll } from '../../utils/modalScrollLock';
import { PuddingSticker } from '../common/PuddingSticker';
import { workspaceCardClass } from '../common/WorkspaceControls';
import { AuthThemeToggle } from './AuthThemeToggle';
import './login-experience.css';

export interface AuthLanguageProps {
  onLanguageChange?: (language: SupportedLanguage) => void;
}

interface AuthShellProps extends AuthLanguageProps {
  mode: 'login' | 'register';
  children: ReactNode;
}

export function AuthShell({ mode, onLanguageChange, children }: AuthShellProps) {
  const { t, i18n } = useTranslation('auth');
  const isEnglish = i18n.resolvedLanguage === 'en-US';
  const nextLanguage = isEnglish ? 'zh-CN' : 'en-US';

  const toggleLanguage = () => {
    if (onLanguageChange) {
      onLanguageChange(nextLanguage);
      return;
    }
    // Embedded forms don't have a locale-specific URL.
    void i18n.changeLanguage(nextLanguage);
    saveSettings({ language: nextLanguage });
  };

  useEffect(() => {
    const unlockScroll = lockModalScroll({ preserveScrollbarGutter: false });
    // The portal sits beside the underlying home page or editor.
    const background = document.querySelector<HTMLElement>('#root:not([inert])');
    if (background) background.inert = true;
    return () => {
      unlockScroll();
      if (background) background.inert = false;
    };
  }, []);

  return createPortal(
    <div className="pudding-login-shell" role="dialog" aria-modal="true" aria-label={t(`${mode}.title`)}>
      <header className="pudding-auth-bar app-floating-nav-shell">
        <div className="pudding-auth-actions">
          <AuthThemeToggle />
          <button
            type="button"
            onClick={toggleLanguage}
            title={t(isEnglish ? 'common:language.switchToChinese' : 'common:language.switchToEnglish')}
          >
            <Languages size={18} aria-hidden />
            <span lang={nextLanguage}>{t(isEnglish ? 'settings:preferences.languageZh' : 'settings:preferences.languageEn')}</span>
          </button>
        </div>
      </header>
      <section className={`pudding-login-panel ${mode === 'register' ? 'pudding-register-panel' : ''}`}>
        <div className={`pudding-auth-card admin-list ${workspaceCardClass}`}>
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <header className="pudding-auth-heading" aria-live="polite">
      <div className="min-w-0">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="pudding-auth-mascot" aria-hidden>
        <PuddingSticker />
      </div>
    </header>
  );
}
