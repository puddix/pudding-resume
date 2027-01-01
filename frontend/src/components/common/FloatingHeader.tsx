import { HeaderFrame } from './HeaderView';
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

  return (
    <HeaderFrame panned={panned}>
      <LogoIcon asBrand onClick={() => navigate(homePath)} />
      <TopNavLinks />
      <NavbarAuth />
    </HeaderFrame>
  );
}
