import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../../components/common/ConfirmModal';

export function useDrawerClose({ busy, dirty, message, onClose }: {
  busy: boolean;
  dirty: boolean;
  message: string;
  onClose: () => void;
}) {
  const { t } = useTranslation('admin', { keyPrefix: 'templatesAdmin.discard' });
  const { confirm } = useConfirm();
  const confirming = useRef(false);

  return async () => {
    if (busy || confirming.current) return;
    if (dirty) {
      confirming.current = true;
      try {
        const discard = await confirm({
          title: t('title'), message, cancelText: t('cancel'),
          confirmText: t('confirm'), confirmVariant: 'danger',
        });
        if (!discard) return;
      } finally {
        confirming.current = false;
      }
    }
    onClose();
  };
}
