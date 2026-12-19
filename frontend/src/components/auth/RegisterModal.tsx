import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../common/Toast';
import { ApiError } from '../../utils/api';
import { AuthField, AuthSubmit } from './AuthForm';
import { AuthHeading, AuthShell, type AuthLanguageProps } from './AuthShell';
import { useAuthContentTransition } from './useAuthContentTransition';

interface Props extends AuthLanguageProps {
  open: boolean;
  onClose: () => void;
  onSwitchToLogin: () => void;
}

type RegisterInputField = 'username' | 'email' | 'password' | 'confirmPassword' | 'code';

export function RegisterModal({ open, onClose, onSwitchToLogin, onLanguageChange }: Props) {
  const {
    register,
    registrationEmailCodeEnabled,
    registrationConfigStatus,
    sendRegistrationCode,
    verifyRegistrationCode,
  } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation('auth');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [verificationStep, setVerificationStep] = useState(false);
  const [registrationTicket, setRegistrationTicket] = useState('');
  const [ticketEmail, setTicketEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<RegisterInputField, string>>>({});
  const [globalError, setGlobalError] = useState<string | Error>('');
  const [loading, setLoading] = useState(false);
  const { transition, resetTransition, exiting, contentProps } = useAuthContentTransition(open);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (verificationStep) codeRef.current?.focus({ preventScroll: true });
  }, [verificationStep]);

  const reset = useCallback(() => {
    setUsername('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setCode('');
    setCodeSending(false);
    setCountdown(0);
    setVerificationStep(false);
    setRegistrationTicket('');
    setTicketEmail('');
    setFieldErrors({});
    setGlobalError('');
    setLoading(false);
    resetTransition();
  }, [resetTransition]);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const showFieldError = useCallback((field: RegisterInputField, key: string) => {
    setFieldErrors({ [field]: key });
    setGlobalError('');
  }, []);

  const handleSendCode = useCallback(async (): Promise<boolean> => {
    setFieldErrors({});
    setGlobalError('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      showFieldError('email', 'register.emailRequired');
      return false;
    }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      showFieldError('email', 'register.invalidEmail');
      return false;
    }
    if (registrationConfigStatus !== 'enabled') {
      setGlobalError('register.configUnavailable');
      return false;
    }
    setCodeSending(true);
    try {
      const response = await sendRegistrationCode(trimmedEmail);
      setCountdown(Math.max(1, response.retry_after || 60));
      showToast(t('register.codeSent'), 'success');
      return true;
    } catch (caught) {
      const emailAlreadyRegistered = caught instanceof ApiError && caught.status === 409;
      if (emailAlreadyRegistered) {
        showFieldError('email', 'register.emailTaken');
        showToast(t('register.emailTaken'), 'error');
      } else {
        setGlobalError(caught instanceof Error ? caught : 'register.codeSendFailed');
        showToast(caught instanceof Error ? caught.message : t('register.codeSendFailed'), 'error');
      }
      return false;
    } finally {
      setCodeSending(false);
    }
  }, [email, registrationConfigStatus, sendRegistrationCode, showFieldError, showToast, t]);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || codeSending || exiting) return;
    setFieldErrors({});
    setGlobalError('');
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) return showFieldError('username', 'register.usernameRequired');
    if (trimmedUsername.length < 2 || trimmedUsername.length > 10) {
      return showFieldError('username', 'register.usernameLength');
    }
    if (!trimmedEmail) return showFieldError('email', 'register.emailRequired');
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      return showFieldError('email', 'register.invalidEmail');
    }
    if (!password) return showFieldError('password', 'register.passwordRequired');
    if (password.length < 6) return showFieldError('password', 'register.passwordLength');
    if (password !== confirmPassword) return showFieldError('confirmPassword', 'register.passwordMismatch');
    if (registrationConfigStatus === 'loading' || registrationConfigStatus === 'error') {
      return setGlobalError('register.configUnavailable');
    }
    if (registrationEmailCodeEnabled && !verificationStep) {
      if (countdown > 0) {
        transition(() => setVerificationStep(true));
        return;
      }
      const codeSent = await handleSendCode();
      if (codeSent) transition(() => setVerificationStep(true));
      return;
    }
    if (registrationEmailCodeEnabled && !/^\d{6}$/.test(code.trim())) {
      return showFieldError('code', 'register.codeRequired');
    }

    setLoading(true);
    try {
      let ticket = registrationTicket;
      if (registrationEmailCodeEnabled && (!ticket || ticketEmail !== trimmedEmail.toLowerCase())) {
        const verified = await verifyRegistrationCode(trimmedEmail, code.trim());
        ticket = verified.registration_ticket;
        setRegistrationTicket(ticket);
        setTicketEmail(trimmedEmail.toLowerCase());
      }
      await register({
        username: trimmedUsername,
        email: trimmedEmail,
        password,
        ...(registrationEmailCodeEnabled ? { registration_ticket: ticket } : {}),
      });
      showToast(t('register.registerSuccess'), 'success');
      reset();
      onClose();
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught : 'register.registerFailed');
      showToast(caught instanceof Error ? caught.message : t('register.registerFailed'), 'error');
      setLoading(false);
    }
  }, [
    code, confirmPassword, countdown, email, handleSendCode, onClose, password, register, registrationConfigStatus,
    registrationEmailCodeEnabled, registrationTicket, reset, showFieldError, showToast, t, verificationStep,
    ticketEmail, username, verifyRegistrationCode, loading, codeSending, exiting, transition,
  ]);

  if (!open) return null;

  const busy = loading || codeSending;
  const configPending = registrationConfigStatus === 'loading' || registrationConfigStatus === 'error';

  return (
    <AuthShell mode="register" onLanguageChange={onLanguageChange}>
      <div {...contentProps}>
        <AuthHeading
          title={t(verificationStep ? 'register.verificationTitle' : 'register.accountTitle')}
          description={verificationStep
            ? t('register.verificationDescription', { email: email.trim() })
            : t('register.welcomeDescription')}
        />
        <form className="admin-form" onSubmit={handleSubmit} noValidate aria-busy={busy || exiting}>
          {!verificationStep && (
            <>
              <AuthField
                id="register-username"
                label={t('register.username')}
                icon={UserRound}
                errorKey={fieldErrors.username}
                name="nickname"
                type="text"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setFieldErrors((current) => ({ ...current, username: undefined }));
                }}
                placeholder={t('register.usernamePlaceholder')}
                autoComplete="off"
              />
              <AuthField
                id="register-email"
                label={t('register.email')}
                icon={Mail}
                errorKey={fieldErrors.email}
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setCode('');
                  setCountdown(0);
                  setVerificationStep(false);
                  setRegistrationTicket('');
                  setTicketEmail('');
                  setFieldErrors((current) => ({ ...current, email: undefined }));
                }}
                placeholder={t('register.emailPlaceholder')}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
              />
              <AuthField
                id="register-password"
                label={t('register.password')}
                icon={LockKeyhole}
                errorKey={fieldErrors.password}
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, password: undefined }));
                }}
                placeholder={t('register.passwordPlaceholder')}
                autoComplete="new-password"
              />
              <AuthField
                id="register-confirm-password"
                label={t('register.confirmPassword')}
                icon={LockKeyhole}
                errorKey={fieldErrors.confirmPassword}
                type="password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, confirmPassword: undefined }));
                }}
                placeholder={t('register.confirmPasswordPlaceholder')}
                autoComplete="new-password"
              />
            </>
          )}

          {registrationEmailCodeEnabled && verificationStep && (
            <AuthField
              id="register-code"
              ref={codeRef}
              label={t('register.code')}
              icon={ShieldCheck}
              errorKey={fieldErrors.code}
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                setRegistrationTicket('');
                setTicketEmail('');
                setFieldErrors((current) => ({ ...current, code: undefined }));
              }}
              placeholder={t('register.codePlaceholder')}
              autoComplete="one-time-code"
              action={
                <button type="button" onClick={handleSendCode} disabled={busy || exiting || countdown > 0}>
                  {codeSending
                    ? t('register.codeSending')
                    : countdown > 0
                      ? t('register.codeCountdown', { seconds: countdown })
                      : t('register.sendCode')}
                </button>
              }
            />
          )}

          {registrationConfigStatus === 'loading' && (
            <div className="pudding-register-notice" role="status">{t('register.configLoading')}</div>
          )}
          {registrationConfigStatus === 'error' && (
            <div className="pudding-register-notice is-error" role="alert">{t('register.configUnavailable')}</div>
          )}

          <AuthSubmit busy={busy} disabled={exiting || configPending} error={globalError}>
            {codeSending
              ? t('register.codeSending')
              : loading
                ? t('register.loading')
                : t(verificationStep ? 'register.verifySubmit' : 'register.submit')}
          </AuthSubmit>
        </form>

        <footer className="pudding-auth-footer">
          {verificationStep ? (
            <button
              className="pudding-login-back"
              type="button"
              disabled={busy || exiting}
              onClick={() => transition(() => {
                setVerificationStep(false);
                setFieldErrors({});
                setGlobalError('');
              })}
            >
              <ArrowLeft size={15} aria-hidden />
              {t('register.backToDetails')}
            </button>
          ) : (
            <>
              {t('register.hasAccount')}
              <button type="button" onClick={() => transition(onSwitchToLogin)} disabled={busy || exiting}>
                {t('register.login')}
              </button>
            </>
          )}
        </footer>
      </div>
    </AuthShell>
  );
}
