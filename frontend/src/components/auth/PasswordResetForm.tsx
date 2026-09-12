import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { api, ApiError } from '../../utils/api';
import logo from '../../assets/logo.svg';

interface Props { email: string; onBack: () => void; onSuccess: (email: string) => void }

export function PasswordResetForm({ email: initialEmail, onBack, onSuccess }: Props) {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sent, setSent] = useState(false);
  const [ticket, setTicket] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => { (ticket ? passwordRef : sent ? codeRef : emailRef).current?.focus(); }, [sent, ticket]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    if (busy || cooldown > 0) return;
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim())) {
      setError(t('login.invalidEmail')); return;
    }
    setBusy(true); setError('');
    try {
      const result = await api.post<{ retry_after: number }>('/api/auth/password-reset/code', { email: email.trim() });
      setSent(true); setCode(''); setCooldown(result.retry_after || 60);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 429) setCooldown(60);
      setError(caught instanceof Error ? caught.message : t('reset.failed'));
    } finally { setBusy(false); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!sent) { await sendCode(); return; }
    if (!ticket) {
      if (!/^\d{6}$/.test(code)) { setError(t('reset.codeRequired')); return; }
      setBusy(true); setError('');
      try {
        const result = await api.post<{ reset_ticket: string }>('/api/auth/password-reset/verify', { email: email.trim(), code });
        if (!result.reset_ticket) throw new Error(t('reset.failed'));
        setTicket(result.reset_ticket); setCode('');
      } catch (caught) { setError(caught instanceof Error ? caught.message : t('reset.failed')); }
      finally { setBusy(false); }
      return;
    }
    const bytes = new TextEncoder().encode(password).length;
    if (Array.from(password).length < 6 || bytes > 72) { setError(t('reset.passwordLength')); return; }
    if (password !== confirmation) { setError(t('register.passwordMismatch')); return; }
    setBusy(true); setError('');
    try {
      await api.post('/api/auth/password-reset', { email: email.trim(), reset_ticket: ticket, new_password: password });
      onSuccess(email.trim());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 410) {
        setTicket(''); setPassword(''); setConfirmation(''); setCode('');
      }
      setError(caught instanceof Error ? caught.message : t('reset.failed'));
    } finally { setBusy(false); }
  };

  return <>
    <header className="pudding-login-header pudding-login-header--centered">
      <img className="pudding-login-logo" src={logo} alt="Pudding Resume" />
      <div className="pudding-login-step-heading">
        <h1>{t(ticket ? 'reset.passwordTitle' : 'reset.title')}</h1>
        <p className="pudding-login-account-hint">{t(ticket ? 'reset.verified' : sent ? 'reset.sent' : 'reset.description')}</p>
      </div>
    </header>
    <form onSubmit={submit} aria-busy={busy} noValidate>
      <div hidden={Boolean(ticket)}>
      <label className="sr-only" htmlFor="reset-email">{t('login.email')}</label>
      <div className="pudding-login-input pudding-login-email-input">
        <Mail aria-hidden="true" />
        <input ref={emailRef} id="reset-email" type="email" name="username" autoComplete="username" value={email}
          readOnly={sent} disabled={busy} placeholder={t('login.emailPlaceholder')}
          onChange={(event) => setEmail(event.target.value)} />
      </div>
      </div>
      {sent && !ticket && <>
        <label className="sr-only" htmlFor="reset-code">{t('register.code')}</label>
        <div className="pudding-register-code-row">
          <div className="pudding-login-input">
            <input ref={codeRef} id="reset-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder={t('register.codePlaceholder')}
              value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} disabled={busy} />
          </div>
          <button className="pudding-register-code-button" type="button" disabled={busy || cooldown > 0} onClick={() => void sendCode()}>
            {cooldown > 0 ? t('register.codeCountdown', { seconds: cooldown }) : t('reset.resend')}
          </button>
        </div>
      </>}
      {ticket && <>
        <label className="sr-only" htmlFor="reset-password">{t('profile.newPassword')}</label>
        <div className="pudding-login-input"><input ref={passwordRef} id="reset-password" type="password" autoComplete="new-password"
          value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} placeholder={t('profile.newPasswordPlaceholder')} /></div>
        <label className="sr-only" htmlFor="reset-confirm">{t('profile.confirmPassword')}</label>
        <div className="pudding-login-input"><input id="reset-confirm" type="password" autoComplete="new-password"
          value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={busy} placeholder={t('profile.confirmPasswordPlaceholder')} /></div>
      </>}
      <div className={`pudding-login-error ${error ? 'is-visible' : ''}`} role="alert">{error || '\u00a0'}</div>
      <button className="pudding-login-submit pudding-login-submit--login" type="submit" disabled={busy}>
        {busy && <Loader2 className="pudding-login-spinner" />}
        {t(busy ? 'reset.processing' : ticket ? 'reset.submit' : sent ? 'login.next' : 'register.sendCode')}
      </button>
    </form>
    {ticket && <div className="pudding-login-back-wrap"><button className="pudding-login-back" type="button" disabled={busy} onClick={() => {
      setTicket(''); setPassword(''); setConfirmation(''); setCode(''); setError('');
    }}>{t('reset.reverify')}</button></div>}
    <div className="pudding-login-back-wrap"><button className="pudding-login-back" type="button" disabled={busy} onClick={onBack}>
      <ArrowLeft aria-hidden="true" />{t('reset.back')}
    </button></div>
  </>;
}
