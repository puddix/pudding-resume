import { forwardRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface AuthFieldProps extends ComponentPropsWithoutRef<'input'> {
  id: string;
  label: string;
  icon: LucideIcon;
  errorKey?: string;
  action?: ReactNode;
}

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(function AuthField(
  { id, label, icon: Icon, errorKey, action, type, hidden, ...input },
  ref,
) {
  const { t } = useTranslation('auth');
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div hidden={hidden}>
      <div className="pudding-auth-label">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      <div className="pudding-login-input">
        <Icon size={17} aria-hidden />
        <input
          {...input}
          id={id}
          ref={ref}
          className="admin-input"
          data-password={isPassword || undefined}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={Boolean(errorKey)}
          aria-describedby={`${id}-error`}
        />
        {isPassword && (
          <button
            className="pudding-login-password-toggle"
            type="button"
            tabIndex={-1}
            disabled={input.disabled}
            onClick={() => setVisible(value => !value)}
            aria-controls={id}
            aria-label={t(visible ? 'login.hidePassword' : 'login.showPassword')}
          >
            {visible ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
          </button>
        )}
      </div>
      <div id={`${id}-error`} className="pudding-field-error" aria-live="polite">{errorKey && t(errorKey)}</div>
    </div>
  );
});

export function AuthSubmit({ busy, disabled, error, children }: {
  busy: boolean;
  disabled: boolean;
  error: string | Error;
  children: ReactNode;
}) {
  const { t } = useTranslation('auth');
  const message = error instanceof Error ? error.message : error && t(error);
  return (
    <>
      <div className={`pudding-login-error ${message ? 'is-visible' : ''}`} role="alert">{message}</div>
      <button className="pudding-login-submit" type="submit" disabled={busy || disabled}>
        {children}
        {busy ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <ArrowRight size={17} aria-hidden />}
      </button>
    </>
  );
}
