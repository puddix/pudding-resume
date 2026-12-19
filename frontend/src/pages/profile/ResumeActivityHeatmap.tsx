import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Loader2, RefreshCw } from 'lucide-react';
import { fetchUserActivity, type UserActivityResponse } from '../../api/usage';
import { useTranslation } from 'react-i18next';

const TOOLTIP_DELAY_MS = 300;
const HEATMAP_COLORS = [
  'bg-slate-100 dark:bg-slate-800',
  'bg-emerald-100 dark:bg-emerald-950',
  'bg-emerald-300 dark:bg-emerald-800',
  'bg-emerald-500 dark:bg-emerald-600',
  'bg-emerald-700 dark:bg-emerald-400',
];

interface ActivityTooltipState {
  date: string;
  count: number;
  x: number;
  y: number;
  placement: 'above' | 'below';
}

function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function buildActivityWeeks(): Date[][] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const thisMonday = new Date(today);
  thisMonday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const start = new Date(thisMonday);
  start.setDate(start.getDate() - 52 * 7);

  return Array.from({ length: 53 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const date = new Date(start);
      date.setDate(start.getDate() + weekIndex * 7 + dayIndex);
      return date;
    }),
  );
}

export function ResumeActivityHeatmap() {
  const { t, i18n } = useTranslation('auth');
  const [data, setData] = useState<UserActivityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [tooltip, setTooltip] = useState<ActivityTooltipState | null>(null);
  const hoverTimer = useRef<number>();
  const weeks = useMemo(buildActivityWeeks, []);
  const numberFormat = useMemo(() => new Intl.NumberFormat(i18n.resolvedLanguage), [i18n.resolvedLanguage]);
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(i18n.resolvedLanguage, { year: 'numeric', month: 'short', day: 'numeric' }),
    [i18n.resolvedLanguage],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetchUserActivity()
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const values = useMemo(() => new Map(
    (data?.heatmap ?? []).map((day) => [day.date, day]),
  ), [data?.heatmap]);
  const getValue = (date: Date) => values.get(formatDateKey(date))?.edit_count ?? 0;
  const max = Math.max(0, ...weeks.flat().map(getValue));
  const hasEstimatedCounts = (data?.heatmap ?? []).some((day) => day.edit_count_estimated);
  const todayKey = formatDateKey(new Date());

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  const showTooltip = (date: string, count: number, target: HTMLElement) => {
    window.clearTimeout(hoverTimer.current);
    const rect = target.getBoundingClientRect();
    const halfWidth = Math.min(116, window.innerWidth / 2 - 12);
    const edgePadding = 12;
    const x = Math.max(
      halfWidth + edgePadding,
      Math.min(rect.left + rect.width / 2, window.innerWidth - halfWidth - edgePadding),
    );
    const placement = rect.top < 88 ? 'below' : 'above';
    const y = placement === 'above' ? rect.top - 10 : rect.bottom + 10;
    setTooltip({ date, count, x, y, placement });
  };

  const scheduleTooltip = (date: string, count: number, target: HTMLElement) => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => showTooltip(date, count, target), TOOLTIP_DELAY_MS);
  };

  const hideTooltip = () => {
    window.clearTimeout(hoverTimer.current);
    setTooltip(null);
  };

  return (
    <section aria-labelledby="resume-activity-title" className="profile-panel profile-activity rounded-2xl border border-[var(--list-line)] bg-[var(--list-surface)] p-5 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="resume-activity-title" className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
            <CalendarDays className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
            {t('profile.activity.title')}
          </h2>
          <p className="mt-1 text-sm text-[var(--list-muted)]">{t('profile.activity.subtitle')}</p>
        </div>
        {data && !loading && (
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[var(--list-line)] px-3 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--list-soft)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            {t('profile.activity.refresh')}
          </button>
        )}
      </div>

      {loading && !data ? (
        <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm text-[var(--list-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('profile.activity.loading')}
        </div>
      ) : error ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          <span>{t('profile.activity.loadingFailed')}</span>
          <button type="button" className="font-medium underline underline-offset-2" onClick={() => setReloadKey((key) => key + 1)}>
            {t('profile.activity.retry')}
          </button>
        </div>
      ) : (
        <>
          <div className="-mx-1 mt-6 overflow-x-auto px-1 pb-1">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-[34px_minmax(0,1fr)] gap-2">
                <span aria-hidden />
                <div className="grid grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px] text-xs text-[var(--list-muted)]">
                  {weeks.map((week, weekIndex) => {
                    const firstOfMonth = week.find((date) => date.getDate() === 1);
                    return (
                      <span key={weekIndex} className="h-5 whitespace-nowrap">
                        {firstOfMonth ? t('profile.activity.month', { month: firstOfMonth.getMonth() + 1 }) : ''}
                      </span>
                    );
                  })}
                </div>
                <div className="flex flex-col justify-between py-0.5 text-xs text-[var(--list-muted)]">
                  {[0, 2, 4, 6].map((day) => (
                    <span key={day} className="h-[22px] leading-[22px]">
                      {t(`profile.activity.weekday${day}`)}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px]">
                  {weeks.map((week, weekIndex) => (
                    <div key={weekIndex} className="grid grid-rows-7 gap-[3px]">
                      {week.map((date) => {
                        const dateKey = formatDateKey(date);
                        const day = values.get(dateKey);
                        const count = day?.edit_count ?? 0;
                        const level = count <= 0 || max === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4));
                        const future = dateKey > todayKey;
                        const ariaLabel = count > 0
                          ? `${dateKey} · ${t('profile.activity.editCount', { count: numberFormat.format(count) })}`
                          : `${dateKey} · ${t('profile.activity.noEdits')}`;
                        return (
                          <div
                            key={dateKey}
                            role="img"
                            aria-label={ariaLabel}
                            aria-describedby={tooltip?.date === dateKey ? 'resume-activity-tooltip' : undefined}
                            tabIndex={count > 0 ? 0 : -1}
                            onMouseEnter={(event) => scheduleTooltip(dateKey, count, event.currentTarget)}
                            onMouseLeave={hideTooltip}
                            onFocus={(event) => showTooltip(dateKey, count, event.currentTarget)}
                            onBlur={hideTooltip}
                            className={`aspect-square min-w-0 rounded-[4px] outline-none transition-shadow ${HEATMAP_COLORS[level]} ${
                              count > 0 ? 'ring-emerald-700/50 ring-offset-1 hover:ring-2 focus-visible:ring-2 dark:ring-emerald-300/70 dark:ring-offset-[var(--list-surface)]' : ''
                            } ${future ? 'invisible' : ''}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {tooltip && (
            <div
              id="resume-activity-tooltip"
              role="tooltip"
              className={`pointer-events-none fixed z-[100] w-max max-w-[calc(100vw-1.5rem)] rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold leading-5 text-white shadow-xl dark:bg-slate-800 ${
                tooltip.placement === 'above'
                  ? 'after:absolute after:-bottom-1 after:left-1/2 after:h-2 after:w-2 after:-translate-x-1/2 after:rotate-45 after:bg-slate-900 dark:after:bg-slate-800'
                  : 'after:absolute after:-top-1 after:left-1/2 after:h-2 after:w-2 after:-translate-x-1/2 after:rotate-45 after:bg-slate-900 dark:after:bg-slate-800'
              }`}
              style={{
                left: tooltip.x,
                top: tooltip.y,
                transform: tooltip.placement === 'above' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
              }}
            >
              <span>{dateFormat.format(parseDateKey(tooltip.date))}</span>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="font-medium">
                {tooltip.count > 0
                  ? t('profile.activity.editCount', { count: numberFormat.format(tooltip.count) })
                  : t('profile.activity.noEdits')}
              </span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--list-muted)]">
            <p>
              {t('profile.activity.summary', {
                total: numberFormat.format(data?.total_edits ?? 0),
                activeDays: numberFormat.format(data?.active_days ?? 0),
              })}
            </p>
            <div className="flex items-center gap-1.5 text-xs" aria-label={t('profile.activity.legend')}>
              <span>{t('profile.activity.less')}</span>
              {HEATMAP_COLORS.map((color, index) => (
                <span key={index} className={`h-3 w-3 rounded-[4px] ${color}`} aria-hidden />
              ))}
              <span>{t('profile.activity.more')}</span>
            </div>
          </div>
          {hasEstimatedCounts && (
            <p className="mt-3 text-xs leading-5 text-[var(--list-muted)]">
              {t('profile.activity.estimateNotice')}
            </p>
          )}
        </>
      )}
    </section>
  );
}
