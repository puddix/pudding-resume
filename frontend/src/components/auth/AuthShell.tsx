import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveSettings, type SupportedLanguage } from '../../utils/localSettings';
import { lockModalScroll } from '../../utils/modalScrollLock';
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
      <svg className="pudding-auth-resume" viewBox="0 0 116 96" fill="none" aria-hidden>
        <g transform="rotate(-12 55 49)">
          <rect x="24" y="15" width="56" height="72" rx="7" fill="currentColor" opacity=".2" />
          <rect x="24" y="15" width="56" height="72" rx="7" stroke="currentColor" strokeOpacity=".3" />
        </g>
        <g transform="rotate(9 62 47)">
          <rect x="33" y="8" width="58" height="76" rx="7" fill="var(--list-surface)" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="50" cy="27" r="10" fill="currentColor" opacity=".14" />
          <circle cx="50" cy="24" r="3.5" fill="currentColor" />
          <path d="M43.5 33a6.8 6.8 0 0 1 13 0 9 9 0 0 1-13 0Z" fill="currentColor" />
          <path d="M66 24h15M66 30h10M43 46h17" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M43 54h37M43 61h30M43 68h20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".32" />
        </g>
        <circle cx="86" cy="73" r="14" fill="#0d9488" stroke="var(--list-surface)" strokeWidth="3" />
        <path d="m80.5 73 3.5 3.5 7.5-7.5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 5q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z" fill="#fbb03b" />
        <path d="M106 36q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7Z" fill="currentColor" />
      </svg>
    </header>
  );
}
