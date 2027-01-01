import { HeaderActions, HeaderFrame } from './HeaderView';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { NavbarAuth } from '../auth/NavbarAuth';
import LogoIcon from './LogoIcon';
import { TopNavLinks } from './TopNavLinks';

interface FloatingHeaderProps {
  homePath?: string;
  panned?: boolean;
}

export function FloatingHeader({
  homePath = '/',
  panned,
}: FloatingHeaderProps) {
  const navigate = useNavigate();
  const { t } = useTranslation('homepage');

  return (
    <HeaderFrame panned={panned}>
      <LogoIcon asBrand onClick={() => navigate(homePath)} />
      <TopNavLinks />
      <HeaderActions label={t('starProject')}>
        <NavbarAuth />
      </HeaderActions>
    </HeaderFrame>
  );
}
