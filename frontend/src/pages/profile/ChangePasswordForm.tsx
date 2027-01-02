import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { api } from '../../utils/api';

export function ChangePasswordForm({ onSuccess, initial }: { initial?: boolean; onSuccess: () => Promise<void> }) {
  const { t } = useTranslation('auth');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [visibleField, setVisibleField] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setError('');

    if (!initial && !oldPassword) {
      setError(t('profile.passwordRequired'));
      return;
    }
    if (newPassword.length < 6) {
      setError(t('profile.passwordTooShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('profile.passwordMismatch'));
      return;
    }
    if (oldPassword === newPassword) {
      setError(t('profile.passwordSame'));
      return;
    }

    setSaving(true);
    try {
      await api.put('/api/user/password', {
        old_password: oldPassword,
        new_password: newPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setVisibleField(null);
      await onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('profile.passwordChangeFailed');
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const field = (
    id: string,
    label: string,
    placeholder: string,
    value: string,
    setValue: (value: string) => void,
  ) => {
    const visible = visibleField === id;
    return (
      <div>
        <label htmlFor={id} className="block text-sm font-medium">{label}</label>
        <div className="relative mt-2">
          <input
            id={id}
            type={visible ? 'text' : 'password'}
            autoComplete={id === 'profile-old-password' ? 'current-password' : 'new-password'}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={placeholder}
            disabled={saving}
            aria-required="true"
            className="admin-input profile-form-input"
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setVisibleField(visible ? null : id)}
            className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-lg text-[var(--list-muted)] hover:text-[var(--list-accent)]"
            aria-controls={id}
            aria-label={visible ? t('login.hidePassword') : t('login.showPassword')}
          >
            {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
          </button>
        </div>
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="admin-form grid gap-4 pt-5" aria-labelledby="change-password-title">
      {!initial && field('profile-old-password', t('profile.oldPassword'), t('profile.oldPasswordPlaceholder'), oldPassword, setOldPassword)}
      {field('profile-new-password', t('profile.newPassword'), t('profile.newPasswordPlaceholder'), newPassword, setNewPassword)}
      {field('profile-confirm-password', t('profile.confirmPassword'), t('profile.confirmPasswordPlaceholder'), confirmPassword, setConfirmPassword)}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 dark:border-red-500/20 dark:bg-red-500/10" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-500" aria-hidden />
          <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs leading-5 text-[var(--list-muted)]">{t('profile.passwordHint')}</p>
        <button type="submit" disabled={saving} className="profile-primary ml-auto">
          {saving && <Loader2 size={16} className="animate-spin" aria-hidden />}
          {saving ? t('profile.updatingPassword') : t(initial ? 'methods.setPassword' : 'profile.changePassword')}
        </button>
      </div>
    </form>
  );
}
