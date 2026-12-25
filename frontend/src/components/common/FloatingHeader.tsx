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
    <header className="app-floating-header z-50 pointer-events-none">
      <div
        className="app-floating-nav-shell pointer-events-auto relative mx-auto flex items-center justify-between gap-3 px-3 sm:px-4"
      >
        <LogoIcon asBrand onClick={() => navigate(homePath)} />
        <TopNavLinks />
        <NavbarAuth />
      </div>
    </header>
  );
}
