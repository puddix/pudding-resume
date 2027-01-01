/** @jsxRuntime automatic */
import type { ReactNode } from 'react';
import { LogIn, Star } from 'lucide-react';
import { defaultFooterSettings } from '../../config/siteSettings';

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
        className={`app-floating-nav-shell app-nav-glass pointer-events-auto relative mx-auto flex items-center justify-between gap-3 ${compact ? 'px-1.5' : 'px-3 sm:px-4'}`}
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
            className="nav-link inline-flex h-9 items-center justify-center rounded-full px-4 text-base font-bold tracking-normal transition-colors duration-150 hover:!bg-[var(--theme-accent)] hover:!text-[var(--theme-accent-foreground)]"
          >
            {labels[index]}
          </button>
        );
      })}
    </nav>
  );
}

export function HeaderActions({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2 lg:gap-4">
      <a
        href={defaultFooterSettings.github_url}
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub"
        aria-label={label}
        className="group inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-amber-700/20 bg-amber-50/70 text-[13px] font-semibold text-amber-950 transition-colors hover:border-amber-500/50 hover:bg-amber-100 focus-visible:outline-amber-600 dark:border-amber-300/25 dark:bg-amber-300/10 dark:text-amber-100 dark:hover:bg-amber-300/20 whitespace-nowrap px-3 max-[400px]:gap-1 max-[400px]:px-2"
      >
        <Star aria-hidden="true" className="h-4 w-4 fill-amber-200 text-amber-600 group-hover:fill-amber-300 motion-safe:transition-transform motion-safe:group-hover:-rotate-12" />
        <span>{label}</span>
      </a>
      <span aria-hidden="true" className="h-5 w-px bg-current opacity-15" />
      {children}
    </div>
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
      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[var(--theme-accent)] px-4 max-[400px]:px-2 text-sm font-semibold text-[var(--theme-accent-foreground)] transition-opacity hover:opacity-85"
    >
      <LogIn className="h-4 w-4 max-[400px]:hidden" aria-hidden="true" />
      {label}
    </button>
  );
}
