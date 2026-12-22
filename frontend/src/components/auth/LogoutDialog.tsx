import { useTranslation } from 'react-i18next';
import { ModalActions, StandardModal } from '../common/StandardModal';

export function LogoutDialog({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation('common');
  return (
    <StandardModal
      open={open}
      role="alertdialog"
      title={t('common:dialog.logout.title')}
      onClose={onClose}
      className="max-w-md"
      footer={
        <ModalActions onCancel={onClose}>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            {t('common:dialog.logout.confirm')}
          </button>
        </ModalActions>
      }
    >
      <p className="text-sm leading-6">{t('common:dialog.logout.message')}</p>
    </StandardModal>
  );
}
