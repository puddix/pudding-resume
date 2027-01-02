import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../utils/api';
import { useToast } from '../common/Toast';
import { AuthField, AuthSubmit } from './AuthForm';
import { AuthHeading } from './AuthShell';
import { useAuthContentTransition } from './useAuthContentTransition';

interface Props { email: string; onBack: () => void; onSuccess: (email: string) => void }

export function PasswordResetForm({ email: initialEmail, onBack, onSuccess }: Props) {
  const { t } = useTranslation('auth');
  const { transition, exiting, contentProps } = useAuthContentTransition();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sent, setSent] = useState(false);
  const [ticket, setTicket] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const { showToast } = useToast();
  const reportFailure = (caught: unknown) =>
    showToast(caught instanceof Error && caught.message ? caught.message : t('reset.failed'), 'error');
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => { (ticket ? passwordRef : sent ? codeRef : emailRef).current?.focus({ preventScroll: true }); }, [sent, ticket]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    if (busy || exiting || cooldown > 0) return;
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim())) {
      showToast(t('login.invalidEmail'), 'error'); return;
    }
    setBusy(true);
    try {
      const result = await api.post<{ retry_after: number }>('/api/auth/password-reset/code', { email: email.trim() });
      setCooldown(result.retry_after || 60);
      if (sent) setCode('');
      else transition(() => { setSent(true); setCode(''); });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 429) setCooldown(60);
      reportFailure(caught);
    } finally { setBusy(false); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || exiting) return;
    if (!sent) { await sendCode(); return; }
    if (!ticket) {
      if (!/^\d{6}$/.test(code)) { showToast(t('reset.codeRequired'), 'error'); return; }
      setBusy(true);
      try {
        const result = await api.post<{ reset_ticket: string }>('/api/auth/password-reset/verify', { email: email.trim(), code });
        if (!result.reset_ticket) { showToast(t('reset.failed'), 'error'); return; }
        transition(() => { setTicket(result.reset_ticket); setCode(''); });
      } catch (caught) { reportFailure(caught); }
      finally { setBusy(false); }
      return;
    }
    const bytes = new TextEncoder().encode(password).length;
    if (Array.from(password).length < 6 || bytes > 72) { showToast(t('reset.passwordLength'), 'error'); return; }
    if (password !== confirmation) { showToast(t('register.passwordMismatch'), 'error'); return; }
    setBusy(true);
    try {
      await api.post('/api/auth/password-reset', { email: email.trim(), reset_ticket: ticket, new_password: password });
      transition(() => onSuccess(email.trim()));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 410) {
        transition(() => { setTicket(''); setPassword(''); setConfirmation(''); setCode(''); });
      }
      reportFailure(caught);
    } finally { setBusy(false); }
  };

  return (
    <div {...contentProps}>
      <AuthHeading
        title={t(ticket ? 'reset.passwordTitle' : 'reset.title')}
        description={t(ticket ? 'reset.verified' : sent ? 'reset.sent' : 'reset.description')}
      />
      <form className="admin-form" onSubmit={submit} aria-busy={busy || exiting} noValidate>
        <AuthField
          id="reset-email"
          ref={emailRef}
          label={t('login.email')}
          icon={Mail}
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          hidden={Boolean(ticket)}
          readOnly={sent}
          disabled={busy || exiting}
          placeholder={t('login.emailPlaceholder')}
          onChange={(event) => setEmail(event.target.value)}
        />
        {sent && !ticket && (
          <AuthField
            id="reset-code"
            ref={codeRef}
            label={t('register.code')}
            icon={ShieldCheck}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={t('register.codePlaceholder')}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            disabled={busy || exiting}
            action={
              <button type="button" disabled={busy || exiting || cooldown > 0} onClick={() => void sendCode()}>
                {cooldown > 0 ? t('register.codeCountdown', { seconds: cooldown }) : t('reset.resend')}
              </button>
            }
          />
        )}
        {ticket && (
          <>
            <AuthField
              id="reset-password"
              ref={passwordRef}
              label={t('profile.newPassword')}
              icon={LockKeyhole}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy || exiting}
              placeholder={t('profile.newPasswordPlaceholder')}
            />
            <AuthField
              id="reset-confirm"
              label={t('profile.confirmPassword')}
              icon={LockKeyhole}
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={busy || exiting}
              placeholder={t('profile.confirmPasswordPlaceholder')}
            />
          </>
        )}
        <AuthSubmit busy={busy} disabled={exiting}>
          {t(busy ? 'reset.processing' : ticket ? 'reset.submit' : sent ? 'login.next' : 'register.sendCode')}
        </AuthSubmit>
      </form>
      {!ticket && (
        <footer className="pudding-auth-footer">
          <button className="pudding-login-back" type="button" disabled={busy || exiting} onClick={() => transition(onBack)}>
            <ArrowLeft size={15} aria-hidden />
            {t('reset.back')}
          </button>
        </footer>
      )}
    </div>
  );
}
