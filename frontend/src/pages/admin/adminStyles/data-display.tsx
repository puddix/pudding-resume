import { LayoutGrid, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { cn } from './tokens';
import { AdminCard } from './primitives';

export function AdminStatCard({
  label,
  value,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: 'blue' | 'emerald' | 'violet' | 'amber';
}) {
  const tones = {
    blue: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]',
    emerald: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]',
    violet: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]',
    amber: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]',
  };

  return (
    <AdminCard className="p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-1 text-3xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
        </div>
        <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', tones[tone])}>
          <Icon size={22} strokeWidth={1.8} />
        </div>
      </div>
    </AdminCard>
  );
}

export interface AdminOverviewItem {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: 'blue' | 'teal' | 'violet' | 'amber';
  formatValue?: (value: number) => string;
}

export function AdminOverviewCard({ title, items }: { title: string; items: AdminOverviewItem[] }) {
  const { t } = useTranslation('admin');
  const [exact, setExact] = useState(false);
  const hasCompactValues = items.some(item => item.formatValue && item.value >= 1000);

  return (
    <AdminChartCard
      title={title}
      icon={<LayoutGrid size={18} color="var(--admin-chart-users)" aria-hidden />}
      actions={hasCompactValues && (
        <button
          type="button"
          role="switch"
          aria-checked={exact}
          onClick={() => setExact(current => !current)}
          className="flex min-h-8 items-center gap-1 rounded-md text-xs font-medium text-slate-500 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[var(--admin-chart-users)] min-[360px]:gap-2"
        >
          {t('dashboard.exactValues')}
          <span
            aria-hidden
            className={cn(
              'flex h-[18px] w-8 items-center rounded-full p-0.5 transition-colors',
              exact ? 'bg-[var(--admin-chart-users)]' : 'bg-slate-300 dark:bg-slate-600',
            )}
          >
            <span className={cn('h-3.5 w-3.5 rounded-full bg-[#fff] shadow-sm motion-safe:transition-transform', exact && 'translate-x-3.5')} />
          </span>
        </button>
      )}
    >
      <dl className="admin-overview-grid mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:gap-3">
        {items.map(({ label, value, icon: Icon, tone, formatValue }, index) => (
          <div key={label} className="admin-overview-item" data-tone={tone}>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600 xl:gap-2 xl:text-sm">
              <span className="admin-overview-icon" aria-hidden>
                <Icon size={17} strokeWidth={1.9} />
              </span>
              {label}
            </dt>
            <dd className="mt-2 text-2xl font-bold leading-tight tracking-tight text-slate-900 xl:text-[28px]" title={value.toLocaleString()}>
              <AnimatedOverviewValue value={value} formatValue={exact ? undefined : formatValue} delay={index * 45} />
            </dd>
          </div>
        ))}
      </dl>
    </AdminChartCard>
  );
}

function AnimatedOverviewValue({
  value,
  formatValue = (current) => current.toLocaleString(),
  delay,
}: {
  value: number;
  formatValue?: (value: number) => string;
  delay: number;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || value === 0) {
      setDisplayValue(value);
      return;
    }

    let frame = 0;
    let startTime: number | null = null;
    const duration = 850;

    const tick = (time: number) => {
      if (startTime === null) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * easedProgress));

      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    const timer = window.setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, delay);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [delay, value]);

  // Size against the final number so the counter stays steady during the animation.
  const maxDigitSize = 160 / formatValue(value).length;
  return (
    <span className="tabular-nums" style={{ fontSize: `clamp(12px, ${maxDigitSize}cqi, 1em)` }}>
      {formatValue(displayValue)}
    </span>
  );
}

export function AdminMetricCard({ label, value }: { label: string; value: ReactNode }) {
  return (
    <AdminCard className="p-5">
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{value}</p>
    </AdminCard>
  );
}

export function AdminChartCard({
  title,
  icon,
  actions,
  children,
  className,
}: {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AdminCard className={cn('min-w-0 p-4 sm:p-5 xl:p-6', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          {icon}
          {title}
        </h3>
        {actions}
      </div>
      {children}
    </AdminCard>
  );
}


export function AdminTableCard({ children }: { children: ReactNode }) {
  return <AdminCard className="overflow-hidden">{children}</AdminCard>;
}


export function AdminBadge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'violet';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    brand: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]',
    success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/35 dark:text-emerald-300',
    warning: 'bg-amber-50 text-amber-600 dark:bg-amber-950/35 dark:text-amber-300',
    danger: 'bg-red-50 text-red-600 dark:bg-red-950/35 dark:text-red-300',
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-950/35 dark:text-violet-300',
  };

  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold', tones[tone], className)}>
      {children}
    </span>
  );
}
