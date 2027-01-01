import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, AlertCircle } from 'lucide-react';
import { useToast } from '../../components/common/Toast';
import { api } from '../../utils/api';
import { ModalActions, StandardModal } from '../../components/common/StandardModal';
import type { UserProfile } from '../../types/auth';

// ========================
// Edit Profile Modal
// ========================

export function EditProfileModal({
  open,
  onClose,
  profile,
  onProfileUpdate,
}: {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onProfileUpdate: (profile: UserProfile) => void;
}) {
  const { showToast } = useToast();
  const { t } = useTranslation('auth');
  const [username, setUsername] = useState(profile.username);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setUsername(profile.username);
      setError('');
    }
  }, [open, profile.username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    // Frontend validation
    if (!username.trim()) {
      setError(t('profile.usernameRequired'));
      return;
    }
    if (username.trim().length < 2) {
      setError(t('profile.usernameTooShort'));
      return;
    }
    if (username.trim().length > 10) {
      setError(t('profile.usernameTooLong'));
      return;
    }

    if (username.trim() === profile.username) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const updated = await api.put<UserProfile>('/api/user/profile', {
        username: username.trim(),
      });
      onProfileUpdate(updated);
      showToast(t('profile.updateSuccess'), 'success');
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('profile.updateFailed');
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <StandardModal
      open={open}
      onClose={onClose}
      closeDisabled={saving}
      title={t('profile.editProfile')}
      className="max-w-md"
      footer={
        <ModalActions onCancel={onClose} disabled={saving}>
          <button
            type="submit"
            form="edit-profile-form"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--theme-accent)] px-4 py-2 text-sm font-semibold text-[var(--theme-accent-foreground)] hover:opacity-90 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? t('profile.saving') : t('profile.saveChanges')}
          </button>
        </ModalActions>
      }
    >
      <form id="edit-profile-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Username field */}
        <div>
          <label htmlFor="edit-username" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            {t('profile.username')}
          </label>
          <input
            id="edit-username"
            type="text"
            disabled={saving}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="settings-input w-full rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm text-slate-900 dark:bg-slate-950 dark:text-white transition-colors focus:border-[var(--theme-accent)] focus:outline-none focus:ring-0"
            placeholder={t('profile.usernamePlaceholder')}
            maxLength={10}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{t('profile.usernameHint')}</p>
        </div>

        {/* Email (read-only) */}
        <div>
          <label htmlFor="edit-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            {t('profile.email')}
          </label>
          <input
            id="edit-email"
            type="email"
            value={profile.email}
            disabled
            className="settings-input w-full cursor-not-allowed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-gray-400"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{t('profile.emailReadonly')}</p>
        </div>

        {/* Error message */}
        {error && (
          <div role="alert" className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-100">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}
      </form>
    </StandardModal>
  );
}
