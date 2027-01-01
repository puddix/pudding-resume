import { HeaderFrame } from './HeaderView';
import { useNavigate } from 'react-router-dom';
import { NavbarAuth } from '../auth/NavbarAuth';
import LogoIcon from './LogoIcon';
import { TopNavLinks } from './TopNavLinks';

interface FloatingHeaderProps {
  homePath?: string;
}

export function FloatingHeader({
  homePath = '/',
}: FloatingHeaderProps) {
  const navigate = useNavigate();

  return (
    <HeaderFrame>
      <LogoIcon asBrand onClick={() => navigate(homePath)} />
      <TopNavLinks />
      <NavbarAuth />
    </HeaderFrame>
  );
}
