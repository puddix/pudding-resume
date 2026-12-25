import { useTranslation } from 'react-i18next';
import { AdminPage, AdminPageHeader } from './adminStyles';
import { PuddingPrices } from './PuddingControls';

export default function PuddingPage() {
  const { t } = useTranslation('admin');
  return (
    <AdminPage>
      <AdminPageHeader title={t('pudding.title')} description={t('pudding.subtitle')} />
      <PuddingPrices />
    </AdminPage>
  );
}
