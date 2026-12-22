import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../utils/api';
import { getErrorMessage } from '../../utils/errors';
import { ModalActions, StandardModal } from '../../components/common/StandardModal';

export function DeactivateAccountModal({
  open,
  onClose,
  onDeactivated,
}: {
  open: boolean;
  onClose: () => void;
  onDeactivated: () => Promise<void>;
}) {
  const { t } = useTranslation('auth');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  const submit = async () => {
    if (submitting) return;
    if (!password) {
      setError(t('profile.deactivatePasswordRequired'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api.del<{ message: string }>('/api/user/account', { password });
      await onDeactivated();
    } catch (err: unknown) {
      setError(getErrorMessage(err, t('profile.deactivateFailed')));
      setSubmitting(false);
    }
  };

  return (
    <StandardModal
      open={open}
      onClose={onClose}
      closeDisabled={submitting}
      title={t('profile.deactivateTitle')}
      danger
      className="max-w-md"
      footer={
        <ModalActions disabled={submitting} onCancel={onClose} cancelLabel={t('profile.deactivateCancel')}>
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {submitting ? t('profile.deactivating') : t('profile.deactivateConfirm')}
          </button>
        </ModalActions>
      }
    >
      <p className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm leading-6 text-red-800 dark:bg-red-500/10 dark:text-red-200">
        {t('profile.deactivateDescription')}
      </p>
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
        {t('profile.oldPassword')}
        <input
          data-initial-focus
          disabled={submitting}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.repeat) void submit();
          }}
          className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-red-400 dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </StandardModal>
  );
}
