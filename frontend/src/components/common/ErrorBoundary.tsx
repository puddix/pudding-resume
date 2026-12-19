import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Home, RotateCw } from 'lucide-react';
import puddingError from '../../assets/pudding-error.svg?inline';
import i18n from '../../utils/i18n';
import { workspaceCardClass } from './WorkspaceControls';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level React error boundary.
 *
 * Catches render-time exceptions in any child subtree so the whole app does
 * not crash to a blank white screen. The fallback offers a reload and a
 * "back home" action. Non-render errors (async, event handlers) are NOT
 * caught here — those should be handled at the call site.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // No external telemetry is configured; keep a console trace for debugging.
    console.error('[ErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return <ErrorFallback />;
  }
}

const actionClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-3 py-2.5 text-sm font-medium ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent)]';

function ErrorFallback() {
  const t = i18n.getFixedT(null, 'common');
  return (
    <main className="flex min-h-dvh bg-[var(--bg-page)] p-4" aria-labelledby="error-title">
      <div className={`${workspaceCardClass} error-fallback m-auto w-full min-w-0 max-w-[460px] overflow-hidden px-6 py-7 text-center sm:px-10 sm:py-9`}>
        <div className="error-fallback-art">
          <img src={puddingError} alt="" width="240" height="150" className="mx-auto w-40 sm:w-48" />
        </div>
        <div role="alert">
          <h1 id="error-title" className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('errorBoundary.title')}
          </h1>
          <p className="mt-2 text-balance break-words break-keep text-sm leading-6 text-slate-500">
            {t('errorBoundary.description')}
          </p>
        </div>
        <div className="error-fallback-actions mx-auto grid max-w-xs gap-3 min-[360px]:grid-cols-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={`${actionClass} bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] motion-safe:transition-[filter] hover:brightness-95 active:brightness-90`}
          >
            <RotateCw size={16} aria-hidden />
            {t('reload')}
          </button>
          <a
            href="/"
            className={`${actionClass} border border-[color:var(--border-default)] motion-safe:transition-colors hover:border-[color:var(--theme-accent)] hover:bg-[var(--theme-accent-soft)] hover:text-[var(--theme-accent)]`}
          >
            <Home size={16} aria-hidden />
            {t('button.backHome')}
          </a>
        </div>
      </div>
    </main>
  );
}
