import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

export function PageLoading({ label, className = '' }: { label?: string; className?: string }) {
  const { t } = useTranslation('common');
  const spinner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // Keep the same rotation angle when a lazy page replaces its route fallback.
    const spin = spinner.current?.getAnimations?.().find(animation =>
      'animationName' in animation && animation.animationName === 'spin'
    );
    if (spin) spin.startTime = 0;
  }, []);

  return (
    <div role="status" className={`flex flex-1 flex-col items-center justify-center gap-3 text-[var(--text-secondary)] ${className}`}>
      <div ref={spinner} aria-hidden="true" className="h-8 w-8 rounded-full border-2 border-[var(--border-soft)] border-t-current motion-safe:animate-spin" />
      <p className="text-sm">{label ?? t('loading')}</p>
    </div>
  );
}

export function FullPageLoading({ label }: { label?: string }) {
  return <PageLoading className="min-h-screen bg-[var(--bg-page)]" label={label} />;
}

export function MainContentLoading({ label }: { label?: string }) {
  return (
    <main className="app-content flex flex-col">
      <PageLoading label={label} />
    </main>
  );
}
