import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../common/Toast';
import { lockModalScroll } from '../../utils/modalScrollLock';
import logo from '../../assets/logo.svg';
import { AuthThemeToggle } from './AuthThemeToggle';
import { PasswordResetForm } from './PasswordResetForm';
import { useAuthContentTransition } from './useAuthContentTransition';
import './login-experience.css';

interface Props {
  open: boolean;
  onClose: () => void;
  onSwitchToRegister: () => void;
}

type LoginField = 'email' | 'password';

export function LoginModal({ open, onClose, onSwitchToRegister }: Props) {
  const { login } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<LoginField, string>>>({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading] = useState(false);
  const { transition, resetTransition, exiting, contentProps } = useAuthContentTransition(open);
  const [step, setStep] = useState<LoginField>('email');
  const [resettingPassword, setResettingPassword] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) (step === 'email' ? emailRef : passwordRef).current?.focus({ preventScroll: true });
  }, [open, step, resettingPassword]);

  const reset = useCallback(() => {
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setFieldErrors({});
    setGlobalError('');
    setLoading(false);
    resetTransition();
    setStep('email');
    setResettingPassword(false);
  }, [resetTransition]);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  useEffect(() => {
    if (!open) return;
    const unlockScroll = lockModalScroll({ preserveScrollbarGutter: false });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleClose, open]);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || exiting) return;
    setFieldErrors({});
    setGlobalError('');
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setFieldErrors({ email: t('login.emailRequired') });
      return;
    }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      setFieldErrors({ email: t('login.invalidEmail') });
      return;
    }
    if (step === 'email') {
      setEmail(trimmedEmail);
      transition(() => setStep('password'));
      return;
    }
    if (!password) {
      setFieldErrors({ password: t('login.passwordRequired') });
      return;
    }

    setLoading(true);
    try {
      await login({ email: trimmedEmail, password });
      showToast(t('login.loginSuccess'), 'success');
      window.setTimeout(() => {
        reset();
        onClose();
      }, 420);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t('login.loginFailed');
      setGlobalError(message);
      showToast(message, 'error');
      setLoading(false);
    }
  }, [email, loading, login, onClose, password, reset, showToast, step, exiting, transition, t]);

  const handleBack = () => transition(() => {
    setStep('email');
    setPassword('');
    setShowPassword(false);
    setFieldErrors({});
    setGlobalError('');
  });

  if (!open) return null;

  return createPortal(
    <div className="pudding-login-shell" role="dialog" aria-modal="true" aria-label={t('login.title')}>
      <section className="pudding-login-panel pudding-login-panel--centered-mobile pudding-login-step-panel">
        <div className="pudding-login-form-wrap pudding-auth-card">
          <AuthThemeToggle />
          <div className="pudding-auth-viewport">
          {resettingPassword ? <PasswordResetForm email={email} onBack={() => setResettingPassword(false)} onSuccess={(resetEmail) => {
            setEmail(resetEmail); setPassword(''); setShowPassword(false); setFieldErrors({}); setGlobalError('');
            setResettingPassword(false); setStep('password'); showToast(t('reset.success'), 'success');
          }} /> : <div {...contentProps}>
          <header className="pudding-login-header pudding-login-header--centered">
            <img className="pudding-login-logo" src={logo} alt="Pudding Resume" />
            <div className="pudding-login-step-heading" aria-live="polite">
              <h1>{t(step === 'email' ? 'login.accountTitle' : 'login.passwordTitle')}</h1>
              {step === 'password' && (
                <p className="pudding-login-account-hint">{t('login.passwordDescription', { email })}</p>
              )}
            </div>
          </header>

          <form onSubmit={handleSubmit} noValidate aria-busy={loading || exiting}>
            <div className="pudding-login-field" hidden={step !== 'email'}>
              <label className="sr-only" htmlFor="login-email">{t('login.email')}</label>
              <div className={`pudding-login-input pudding-login-email-input ${fieldErrors.email ? 'is-error' : ''}`}>
                <Mail aria-hidden="true" />
                <input
                  id="login-email"
                  ref={emailRef}
                  name="username"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setFieldErrors((current) => ({ ...current, email: undefined }));
                  }}
                  placeholder={t('login.emailPlaceholder')}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  readOnly={step !== 'email' || exiting}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby="login-email-error"
                />
              </div>
              <div id="login-email-error" className="pudding-field-error">
                {fieldErrors.email || '\u00a0'}
              </div>
            </div>

            {step === 'password' && <div className="pudding-login-field">
              <label className="sr-only" htmlFor="login-password">{t('login.password')}</label>
              <div className={`pudding-login-input ${fieldErrors.password ? 'is-error' : ''}`}>
                <LockKeyhole aria-hidden="true" />
                <input
                  id="login-password"
                  ref={passwordRef}
                  name="password"
                  disabled={loading || exiting}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setFieldErrors((current) => ({ ...current, password: undefined }));
                  }}
                  placeholder={t('login.passwordPlaceholder')}
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby="login-password-error"
                />
                <button
                  className="pudding-login-password-toggle"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              <div id="login-password-error" className="pudding-field-error">
                {fieldErrors.password || '\u00a0'}
              </div>
            </div>}

            {step === 'password' && <div className="pudding-login-forgot-wrap">
              <button className="pudding-login-forgot" type="button" disabled={loading || exiting} onClick={() => transition(() => {
                setPassword(''); setGlobalError(''); setResettingPassword(true);
              })}>{t('login.forgotPassword')}</button>
            </div>}

            <div className={`pudding-login-error ${globalError ? 'is-visible' : ''}`} role="alert">
              {globalError || '\u00a0'}
            </div>

            <button
              className="pudding-login-submit pudding-login-submit--login"
              type="submit"
              disabled={loading || exiting}
            >
              <span>{loading ? t('login.loading') : t(step === 'email' ? 'login.next' : 'login.submit')}</span>
              {loading && <Loader2 className="pudding-login-spinner" />}
            </button>
          </form>

          {step === 'email' ? <p className="pudding-login-register">
            {t('login.noAccount')}{' '}
            <button type="button" onClick={() => transition(onSwitchToRegister)} disabled={exiting}>
              {t('login.register')}
            </button>
          </p> : (
            <div className="pudding-login-back-wrap">
              <button className="pudding-login-back" type="button" onClick={handleBack} disabled={loading || exiting}>
                <ArrowLeft aria-hidden="true" />
                {t('login.back')}
              </button>
            </div>
          )}
          </div>}
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
