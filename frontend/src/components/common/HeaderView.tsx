/** @jsxRuntime automatic */
import type { ReactNode } from 'react';
import { LogIn } from 'lucide-react';

// Shared by the initial HTML and the interactive header.
interface HeaderFrameProps {
  children: ReactNode;
  panned?: boolean;
  compact?: boolean;
}

export function HeaderFrame({ children, panned, compact }: HeaderFrameProps) {
  return (
    <header className="app-floating-header text-[var(--text-primary)]" data-panned={panned || undefined}>
      <div
        className={`app-floating-nav-shell pointer-events-auto relative mx-auto flex items-center justify-between gap-3 ${compact ? 'px-1.5' : 'px-3 sm:px-4'}`}
      >
        {children}
      </div>
    </header>
  );
}

export function Brand({ logo, fullName, shortName, backHome, onClick }: {
  logo: string;
  fullName: string;
  shortName: string;
  backHome?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={backHome}
      className="relative inline-flex h-9 min-w-0 max-w-[45vw] items-center justify-start gap-2 text-[18px] font-bold tracking-normal text-gray-800 dark:text-slate-200 sm:max-w-none"
    >
      <img
        src={logo}
        alt=""
        aria-hidden="true"
        className="h-9 w-9 shrink-0 select-none"
        draggable={false}
        onDragStart={(event) => event.preventDefault()}
      />
      <span className="min-w-0 truncate whitespace-nowrap sm:hidden">{shortName}</span>
      <span className="hidden min-w-0 truncate whitespace-nowrap sm:inline">{fullName}</span>
    </button>
  );
}

export function NavLinks({ pathname, labels, navigate }: {
  pathname: string;
  labels: [string, string, string];
  navigate?: (path: string) => void;
}) {
  return (
    <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-2 md:flex">
      {['/resumes', '/templates', '/settings'].map((path, index) => {
        const isActive = pathname === path || pathname.startsWith(`${path}/`);

        return (
          <button
            key={path}
            data-path={path}
            type="button"
            onClick={() => navigate?.(path)}
            aria-current={isActive ? 'page' : undefined}
            className="nav-link inline-flex h-9 items-center justify-center rounded-full px-4 text-base font-bold tracking-normal transition-colors duration-150 text-gray-800 hover:!bg-[var(--theme-accent)] hover:!text-[var(--theme-accent-foreground)] dark:text-slate-200"
          >
            {labels[index]}
          </button>
        );
      })}
    </nav>
  );
}

export function PendingAvatar() {
  return <div aria-busy="true" className="h-9 w-9 shrink-0 rounded-full bg-[var(--theme-accent-soft)]" />;
}

export function LoginButton({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[var(--theme-accent)] px-4 text-sm font-semibold text-[var(--theme-accent-foreground)] transition-opacity hover:opacity-85"
    >
      <LogIn className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}
