import { useNavigate } from 'react-router-dom';
import { NavbarAuth } from '../auth/NavbarAuth';
import LogoIcon from './LogoIcon';
import { TopNavLinks } from './TopNavLinks';

interface FloatingHeaderProps {
  homePath?: string;
  variant?: 'landing' | 'content';
  settingsShortcut?: {
    label: string;
    onClick: () => void;
  };
}

export function FloatingHeader({
  homePath = '/',
  variant = 'content',
  settingsShortcut,
}: FloatingHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className={`app-floating-header ${variant === 'landing' ? 'fixed inset-x-0 top-0' : ''} z-50 pointer-events-none`}>
      <div
        className={`app-floating-nav-shell ${variant === 'content' ? 'app-floating-nav-shell--content' : ''} pointer-events-auto relative mx-auto flex items-center justify-between gap-3 px-3 sm:px-4`}
      >
        <LogoIcon asBrand onClick={() => navigate(homePath)} />
        <TopNavLinks />
        <NavbarAuth settingsShortcut={settingsShortcut} />
      </div>
    </header>
  );
}
