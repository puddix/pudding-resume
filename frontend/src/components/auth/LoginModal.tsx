import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { startGitHub } from '../../api/identity';
import { Github, Fingerprint, ArrowLeft, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../common/Toast';
import { AuthField, AuthSubmit } from './AuthForm';
import { AuthHeading, AuthShell, type AuthLanguageProps } from './AuthShell';
import { PasswordResetForm } from './PasswordResetForm';
import { useAuthContentTransition } from './useAuthContentTransition';

interface Props extends AuthLanguageProps {
  open: boolean;
  onClose: () => void;
  onSwitchToRegister: () => void;
}

type LoginField = 'email' | 'password';

export function LoginModal({ open, onClose, onSwitchToRegister, onLanguageChange }: Props) {
  const { login, githubEnabled, passkeyEnabled, loginWithPasskey } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<LoginField, string>>>({});
  const [globalError, setGlobalError] = useState<string | Error>('');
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
    setFieldErrors({});
    setGlobalError('');
    setLoading(false);
    resetTransition();
    setStep('email');
    setResettingPassword(false);
  }, [resetTransition]);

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
      setFieldErrors({ email: 'login.emailRequired' });
      return;
    }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      setFieldErrors({ email: 'login.invalidEmail' });
      return;
    }
    if (step === 'email') {
      setEmail(trimmedEmail);
      transition(() => setStep('password'));
      return;
    }
    if (!password) {
      setFieldErrors({ password: 'login.passwordRequired' });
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
      setGlobalError(caught instanceof Error ? caught : 'login.loginFailed');
      showToast(caught instanceof Error ? caught.message : t('login.loginFailed'), 'error');
      setLoading(false);
    }
  }, [email, loading, login, onClose, password, reset, showToast, step, exiting, transition, t]);

  const handleBack = () => transition(() => {
    setStep('email');
    setPassword('');
    setFieldErrors({});
    setGlobalError('');
  });

  async function alternative(method: 'github' | 'passkey') {
    setLoading(true);
    setGlobalError('');
    try {
      if (method === 'github') return await startGitHub(false);
      await loginWithPasskey();
      showToast(t('login.loginSuccess'), 'success');
      onClose();
    } catch {
      setGlobalError(method === 'github' ? 'methods.failed' : 'methods.passkeyFailed');
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <AuthShell mode="login" onLanguageChange={onLanguageChange}>
      {resettingPassword ? (
        <PasswordResetForm
          email={email}
          onBack={() => setResettingPassword(false)}
          onSuccess={(resetEmail) => {
            setEmail(resetEmail);
            setPassword('');
            setFieldErrors({});
            setGlobalError('');
            setResettingPassword(false);
            setStep('password');
            showToast(t('reset.success'), 'success');
          }}
        />
      ) : (
        <div {...contentProps}>
          <AuthHeading
            title={t(step === 'email' ? 'login.accountTitle' : 'login.passwordTitle')}
            description={step === 'email' ? t('login.welcomeDescription') : t('login.passwordDescription', { email })}
          />
          <form className="admin-form" onSubmit={handleSubmit} noValidate aria-busy={loading || exiting}>
            <AuthField
              id="login-email"
              label={t('login.email')}
              icon={Mail}
              errorKey={fieldErrors.email}
              hidden={step !== 'email'}
              ref={emailRef}
              name="username"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldErrors({});
              }}
              placeholder={t('login.emailPlaceholder')}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={step !== 'email' || exiting}
            />
            {step === 'password' && (
              <AuthField
                id="login-password"
                label={t('login.password')}
                icon={LockKeyhole}
                errorKey={fieldErrors.password}
                ref={passwordRef}
                name="password"
                disabled={loading || exiting}
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors({});
                  setGlobalError('');
                }}
                placeholder={t('login.passwordPlaceholder')}
                autoComplete="current-password"
                action={
                  <button
                    type="button"
                    disabled={loading || exiting}
                    onClick={() => transition(() => {
                      setPassword('');
                      setFieldErrors({});
                      setGlobalError('');
                      setResettingPassword(true);
                    })}
                  >
                    {t('login.forgotPassword')}
                  </button>
                }
              />
            )}
            <AuthSubmit busy={loading} disabled={exiting} error={globalError}>
              {loading ? t('login.loading') : t(step === 'email' ? 'login.next' : 'login.submit')}
            </AuthSubmit>
          </form>

          {step === 'email' && (githubEnabled || passkeyEnabled) && (
            <div className="mt-4 grid gap-2">
              {githubEnabled && <button type="button" className="pudding-alt-login" disabled={loading || exiting}
                onClick={() => alternative('github')}><Github size={18} />{t('methods.github')}</button>}
              {passkeyEnabled && <button type="button" className="pudding-alt-login" disabled={loading || exiting}
                onClick={() => alternative('passkey')}><Fingerprint size={18} />{t('methods.passkey')}</button>}
            </div>
          )}

          <footer className="pudding-auth-footer">
            {step === 'email' ? (
              <>
                {t('login.noAccount')}
                <button type="button" onClick={() => transition(onSwitchToRegister)} disabled={exiting}>
                  {t('login.register')}
                </button>
              </>
            ) : (
              <button className="pudding-login-back" type="button" onClick={handleBack} disabled={loading || exiting}>
                <ArrowLeft size={15} aria-hidden />
                {t('login.back')}
              </button>
            )}
          </footer>
        </div>
      )}
    </AuthShell>
  );
}
