import type { ReactNode } from 'react';

interface PageHeadingProps {
  title: string;
  description: ReactNode;
  countLabel?: string;
  children?: ReactNode;
}

export function PageHeading({ title, description, countLabel, children }: PageHeadingProps) {
  return (
    <div className="page-heading mb-5 grid grid-cols-1 gap-x-3 sm:mb-6 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-[#111827] dark:text-slate-50 sm:text-[32px]">
          {title}
        </h1>
        {countLabel && (
          <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[var(--theme-accent)] px-[9px] text-xs font-semibold text-[var(--theme-accent-foreground)]">
            {countLabel}
          </span>
        )}
      </div>
      <p className="mt-2 break-words break-keep text-sm text-slate-500 sm:col-span-2">
        {description}
      </p>
      {children && (
        <div className="mt-4 grid auto-cols-fr grid-flow-col items-center gap-2 sm:col-start-2 sm:row-start-1 sm:mt-0 sm:flex">
          {children}
        </div>
      )}
    </div>
  );
}
