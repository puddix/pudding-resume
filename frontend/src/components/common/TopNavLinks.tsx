import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NavLinks } from './HeaderView';

export function TopNavLinks() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useTranslation(['resume', 'homepage']);
  return <NavLinks pathname={pathname} navigate={navigate} labels={[
    t('resume:list.myResumes'), t('homepage:footer.product.templates'), t('resume:list.settings'),
  ]} />;
}
