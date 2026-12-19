import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type FocusEvent,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Bot, CalendarDays, Loader2, RefreshCw } from 'lucide-react';
import {
  fetchAIUsage,
  type AIUsageRecord,
  type AIUsageResponse,
} from '../api/usage';
import { FloatingHeader } from '../components/common/FloatingHeader';
import { PageHeading } from '../components/common/PageHeading';
import { useToast } from '../components/common/Toast';
import { useAuth } from '../context/AuthContext';
import { buildDashboardDays } from './admin/dateChartUtils';

const TrendCard = lazy(() => import('./admin/TrendCard').then(({ TrendCard }) => ({ default: TrendCard })));

const PROVIDER_LABELS: Record<string, string> = {
  openai: 'OpenAI',
  deepseek: 'DeepSeek',
  gemini: 'Gemini',
  mimo: 'MiMo',
  other: 'Other',
};

const RECENT_PAGE_SIZES = [10, 20, 50, 100];
const HEATMAP_MAX_LEVEL = 4;
const HEATMAP_PALETTES = {
  tokens: [
    'bg-slate-100',
    'bg-[#e9ddff] dark:bg-[#3d3a5d]',
    'bg-[#cdb5ff] dark:bg-[#5f548e]',
    'bg-[#a47af7] dark:bg-[#836fc4]',
    'bg-[#8350ed] dark:bg-violet-400',
  ],
  requests: [
    'bg-slate-100',
    'bg-[#cbd6f8] dark:bg-[#293e60]',
    'bg-[#9aaff0] dark:bg-[#385985]',
    'bg-[#6887e8] dark:bg-[#4b7bbd]',
    'bg-[#3662e3] dark:bg-blue-400',
  ],
  cost: [
    'bg-slate-100',
    'bg-[#c8eee9] dark:bg-[#204440]',
    'bg-[#91ded6] dark:bg-[#24685f]',
    'bg-[#53cbbd] dark:bg-[#2c9b8b]',
    'bg-[#14b8a6] dark:bg-teal-400',
  ],
};

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatNumber(value: number | null | undefined): string {
  return new Intl.NumberFormat('zh-CN').format(value ?? 0);
}

function formatShortTime(value: string): string {
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function featureLabel(t: (key: string) => string, feature: string): string {
  return ({
    service: t('aiUsage.feature.service'),
    diagnose: t('aiUsage.feature.diagnose'),
    polish: t('aiUsage.feature.polish'),
    translate: t('aiUsage.feature.translate'),
    ats: t('aiUsage.feature.ats'),
  } as Record<string, string>)[feature] ?? feature;
}

function providerLabel(provider: string): string {
  return PROVIDER_LABELS[provider] ?? provider;
}

function usageStatus(t: (key: string) => string, record: AIUsageRecord): { label: string; className: string } {
  if (!record.success) {
    return { label: t('aiUsage.status.failed'), className: 'bg-red-50 text-red-700 dark:text-red-300' };
  }
  if (record.usage_status === 'known') {
    return { label: t('aiUsage.status.tracked'), className: 'bg-emerald-50 text-emerald-700 dark:text-emerald-300' };
  }
  return { label: t('aiUsage.status.unknown'), className: 'bg-amber-50 text-amber-700 dark:text-amber-300' };
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-80 animate-pulse rounded-2xl bg-gray-100" />
      <div className="h-[360px] animate-pulse rounded-2xl bg-gray-100" />
    </div>
  );
}

function EmptyState({ t }: { t: (key: string) => string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white px-6 text-center">
      <Bot className="h-10 w-10 text-gray-300" />
      <h2 className="mt-4 text-base font-semibold text-gray-900">{t('aiUsage.noRecords')}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-gray-500">
        {t('aiUsage.noRecordsHint')}
      </p>
    </div>
  );
}

function UsageTrend({ data, title }: { data: AIUsageResponse; title: string }) {
  const days = useMemo(() => buildDashboardDays({
    daily_new_users: [],
    daily_tokens: (data.heatmap ?? []).map(day => ({ date: day.date, tokens: day.total_tokens })),
  }), [data.heatmap]);

  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-gray-100" />}>
      <TrendCard days={days} metric="tokens" title={title} initialRange={7} />
    </Suspense>
  );
}

type HeatmapMetric = keyof typeof HEATMAP_PALETTES;

function buildHeatmapWeeks() {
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

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function UsageHeatmap({
  data,
  t,
}: {
  data: AIUsageResponse;
  t: (key: string, options?: Record<string, string | number>) => string;
}) {
  const [metric, setMetric] = useState<HeatmapMetric>('tokens');
  const palette = HEATMAP_PALETTES[metric];
  const [hoveredDay, setHoveredDay] = useState<{
    date: Date;
    tokens: number;
    requests: number;
    left: number;
    top: number;
  } | null>(null);
  const weeks = useMemo(buildHeatmapWeeks, []);
  const values = useMemo(() => new Map(
    (data.heatmap ?? []).map((day) => [
      day.date,
      { tokens: day.total_tokens, requests: day.request_count },
    ]),
  ), [data.heatmap]);
  const getValue = (date: Date) => {
    const value = values.get(formatDateKey(date));
    if (metric === 'tokens') return value?.tokens ?? 0;
    if (metric === 'requests') return value?.requests ?? 0;
    return 0;
  };
  const max = metric === 'cost' ? 0 : Math.max(0, ...weeks.flat().map(getValue));
  const activeDays = metric === 'cost' ? 0 : weeks.flat().filter((date) => getValue(date) > 0).length;
  const peakDate = metric === 'cost'
    ? null
    : weeks.flat().reduce<Date | null>((peak, date) => (
      getValue(date) > (peak ? getValue(peak) : 0) ? date : peak
    ), null);
  const peakValue = peakDate ? getValue(peakDate) : 0;
  const unit = metric === 'tokens' ? 'Token' : t('aiUsage.heatmap.requestUnit');
  const tabs: Array<{ id: HeatmapMetric; label: string }> = [
    { id: 'tokens', label: t('aiUsage.heatmap.tokens') },
    { id: 'requests', label: t('aiUsage.heatmap.requests') },
    { id: 'cost', label: t('aiUsage.heatmap.cost') },
  ];
  const showDayTooltip = (
    event: MouseEvent<HTMLDivElement> | FocusEvent<HTMLDivElement>,
    date: Date,
    tokens: number,
    requests: number,
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const tooltipWidth = Math.min(336, window.innerWidth - 24);
    const tooltipHeight = 150;
    const placeRight = rect.right + tooltipWidth + 12 <= window.innerWidth;
    const left = Math.min(
      Math.max(12, placeRight ? rect.right + 12 : rect.left - tooltipWidth - 12),
      window.innerWidth - tooltipWidth - 12,
    );
    const top = rect.top >= tooltipHeight + 24
      ? rect.top - tooltipHeight - 12
      : Math.max(12, Math.min(rect.bottom + 12, window.innerHeight - tooltipHeight - 12));
    setHoveredDay({ date, tokens, requests, left, top });
  };
  const tooltipDate = hoveredDay?.date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  return (
    <section className="ai-usage-panel rounded-2xl border border-gray-100 bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <CalendarDays className="h-5 w-5 text-violet-500" />
            {t('aiUsage.heatmap.title')}
          </h2>
          <p className="mt-1 text-sm text-gray-500">{t('aiUsage.heatmap.subtitle')}</p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1" role="tablist" aria-label={t('aiUsage.heatmap.metricLabel')}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={metric === tab.id}
              onClick={() => setMetric(tab.id)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                metric === tab.id
                  ? 'ai-usage-control bg-white text-gray-900'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:!text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div className="-mx-1 mt-7 overflow-x-auto px-1 pb-1">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[38px_minmax(0,1fr)] gap-2">
            <div />
            <div className="grid grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px] text-xs text-slate-500">
              {weeks.map((week, index) => {
                const firstOfMonth = week.find((date) => date.getDate() === 1);
                return (
                  <span key={index} className="h-5 whitespace-nowrap">
                    {firstOfMonth ? t('aiUsage.heatmap.monthShort').replace('{{month}}', String(firstOfMonth.getMonth() + 1)) : ''}
                  </span>
                );
              })}
            </div>
            <div className="flex flex-col justify-between py-0.5 text-xs text-slate-500">
              {[0, 2, 4, 6].map((day) => (
                <span key={day} className="h-[22px] leading-[22px]">
                  {t(`aiUsage.heatmap.weekday${day}`)}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px]">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="grid grid-rows-7 gap-[3px]">
                  {week.map((date) => {
                    const value = getValue(date);
                    const dayUsage = values.get(formatDateKey(date));
                    const hasUsage = Boolean(dayUsage && (dayUsage.tokens > 0 || dayUsage.requests > 0));
                    const isFuture = date > new Date();
                    const level = metric === 'cost' || value <= 0 || max === 0
                      ? 0
                      : Math.ceil((value / max) * HEATMAP_MAX_LEVEL);
                    const isInRange = date <= new Date();
                    const title = !isInRange
                      ? ''
                      : metric === 'cost'
                        ? `${formatDateKey(date)} · ${t('aiUsage.heatmap.costUnavailable')}`
                        : `${formatDateKey(date)} · ${formatNumber(value)} ${unit}`;
                    return (
                      <div
                        key={formatDateKey(date)}
                        aria-label={hasUsage
                          ? `${formatDateKey(date)} · ${formatNumber(dayUsage?.tokens)} Token · ${formatNumber(dayUsage?.requests)} ${t('aiUsage.heatmap.requestUnit')}`
                          : title}
                        tabIndex={hasUsage ? 0 : -1}
                        onMouseEnter={(event) => {
                          if (hasUsage) {
                            showDayTooltip(event, date, dayUsage?.tokens ?? 0, dayUsage?.requests ?? 0);
                          }
                        }}
                        onMouseLeave={() => setHoveredDay(null)}
                        onFocus={(event) => {
                          if (hasUsage) {
                            showDayTooltip(event, date, dayUsage?.tokens ?? 0, dayUsage?.requests ?? 0);
                          }
                        }}
                        onBlur={() => setHoveredDay(null)}
                        className={`aspect-square min-w-0 rounded-[4px] outline-none transition-shadow ${palette[level]} ${
                          hasUsage
                            ? 'ring-slate-500 ring-offset-1 hover:ring-2 focus-visible:ring-2 dark:ring-slate-300 dark:ring-offset-[var(--bg-card)]'
                            : ''
                        } ${isFuture ? 'opacity-0' : ''}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <p>
          {metric === 'cost'
            ? t('aiUsage.heatmap.costUnavailable')
            : t('aiUsage.heatmap.summary', {
              activeDays,
              peak: formatNumber(peakValue),
              unit,
              date: peakDate
                ? t('aiUsage.heatmap.dateLabel', {
                  month: peakDate.getMonth() + 1,
                  day: peakDate.getDate(),
                })
                : t('aiUsage.heatmap.noPeak'),
            })}
        </p>
        <div className="flex items-center gap-1.5 text-xs">
          <span>{t('aiUsage.heatmap.less')}</span>
          {palette.map((color, index) => (
            <span key={color} className={`h-3 w-3 rounded-[4px] ${color}`} aria-label={String(index)} />
          ))}
          <span>{t('aiUsage.heatmap.more')}</span>
        </div>
      </div>
      {hoveredDay && tooltipDate && createPortal(
        <div
          role="tooltip"
          className="ai-usage-tooltip pointer-events-none fixed z-[100] w-[336px] max-w-[calc(100vw-24px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
          style={{ left: hoveredDay.left, top: hoveredDay.top }}
        >
          <p className="mb-3 text-sm text-slate-500">{tooltipDate}</p>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-gray-800">
                <span className={`h-2.5 w-2.5 rounded-[3px] ${HEATMAP_PALETTES.tokens[HEATMAP_MAX_LEVEL]}`} />
                {t('aiUsage.heatmap.tokens')}
              </span>
              <span className="font-semibold tabular-nums text-gray-900">{formatNumber(hoveredDay.tokens)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-slate-500">
                <span className={`h-2.5 w-2.5 rounded-[3px] ${HEATMAP_PALETTES.requests[HEATMAP_MAX_LEVEL]}`} />
                {t('aiUsage.heatmap.requests')}
              </span>
              <span className="font-medium tabular-nums text-gray-700">{formatNumber(hoveredDay.requests)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-slate-500">
                <span className={`h-2.5 w-2.5 rounded-[3px] ${HEATMAP_PALETTES.cost[HEATMAP_MAX_LEVEL]}`} />
                {t('aiUsage.heatmap.cost')}
              </span>
              <span className="font-medium text-gray-700">{t('aiUsage.heatmap.costUnavailable')}</span>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}

function UsageLogsTable({
  records,
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onRefresh,
  loading,
  t,
}: {
  records: AIUsageRecord[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onRefresh: () => void;
  loading: boolean;
  t: (key: string, options?: Record<string, string | number>) => string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);

  return (
    <section className="ai-usage-panel rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h2 className="text-lg font-bold text-gray-900">{t('aiUsage.recentCalls')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('aiUsage.recentCallsDesc')}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="ai-usage-control inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          {t('aiUsage.refresh')}
        </button>
      </div>
      <div className="hidden overflow-x-auto md:block">
        {records.length > 0 ? (
          <table className="w-full min-w-[1040px] text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="border-b border-slate-200 px-3 py-4 font-medium">{t('aiUsage.table.time')}</th>
              <th className="border-b border-slate-200 px-3 py-4 font-medium">{t('aiUsage.table.feature')}</th>
              <th className="border-b border-slate-200 px-3 py-4 font-medium">{t('aiUsage.table.model')}</th>
              <th className="border-b border-slate-200 px-3 py-4 text-right font-medium">{t('aiUsage.table.promptTokens')}</th>
              <th className="border-b border-slate-200 px-3 py-4 text-right font-medium">{t('aiUsage.table.completionTokens')}</th>
              <th className="border-b border-slate-200 px-3 py-4 text-right font-medium">{t('aiUsage.table.cacheHitTokens')}</th>
              <th className="border-b border-slate-200 px-3 py-4 text-right font-medium">{t('aiUsage.table.cacheMissTokens')}</th>
              <th className="border-b border-slate-200 px-3 py-4 text-right font-medium">{t('aiUsage.table.totalTokens')}</th>
              <th className="border-b border-slate-200 px-3 py-4 text-right font-medium">{t('aiUsage.table.cacheRate')}</th>
              <th className="border-b border-slate-200 px-3 py-4 font-medium">{t('aiUsage.table.status')}</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => {
              const status = usageStatus(t, record);
              return (
                <tr key={record.id} className="border-b border-slate-200 text-gray-700 last:border-0">
                  <td className="whitespace-nowrap px-3 py-4 font-medium text-gray-800">{formatShortTime(record.created_at)}</td>
                  <td className="px-3 py-4">
                    <p className="font-medium text-gray-900">{featureLabel(t, record.feature)}</p>
                  </td>
                  <td className="max-w-[240px] px-3 py-4">
                    <p className="truncate font-medium text-gray-800">{record.model}</p>
                    <p className="truncate text-xs text-slate-500">{providerLabel(record.provider)}</p>
                  </td>
                  <td className="px-3 py-4 text-right tabular-nums">{formatNumber(record.prompt_tokens)}</td>
                  <td className="px-3 py-4 text-right tabular-nums">{formatNumber(record.completion_tokens)}</td>
                  <td className="px-3 py-4 text-right tabular-nums">{formatNumber(record.cache_hit_tokens)}</td>
                  <td className="px-3 py-4 text-right tabular-nums">{formatNumber(record.cache_miss_tokens)}</td>
                  <td className="px-3 py-4 text-right font-semibold tabular-nums text-gray-900">{formatNumber(record.total_tokens)}</td>
                  <td className="px-3 py-4 text-right tabular-nums text-slate-500">
                    {record.cache_hit_tokens + record.cache_miss_tokens > 0
                      ? `${((record.cache_hit_tokens / (record.cache_hit_tokens + record.cache_miss_tokens)) * 100).toFixed(1)}%`
                      : '—'}
                  </td>
                  <td className="px-3 py-4">
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${status.className}`}>{status.label}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        ) : (
          <div className="flex min-h-[220px] items-center justify-center text-sm text-slate-400">
            {t('aiUsage.noCallRecords')}
          </div>
        )}
      </div>
      <div className="divide-y divide-gray-100 md:hidden">
        {records.length === 0 ? (
          <div className="flex min-h-[220px] items-center justify-center text-sm text-slate-400">
            {t('aiUsage.noCallRecords')}
          </div>
        ) : records.map((record) => {
          const status = usageStatus(t, record);
          return (
            <div key={record.id} className="py-4 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{featureLabel(t, record.feature)}</p>
                  <p className="mt-1 text-xs text-gray-400">{formatShortTime(record.created_at)}</p>
                </div>
                <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${status.className}`}>{status.label}</span>
              </div>
              <p className="mt-3 text-sm text-gray-700">{providerLabel(record.provider)}</p>
              <p className="truncate text-xs text-gray-400">{record.model}</p>
              <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                <Metric label={t('aiUsage.metric.prompt')} value={record.prompt_tokens} />
                <Metric label={t('aiUsage.metric.completion')} value={record.completion_tokens} />
                <Metric label={t('aiUsage.metric.reasoning')} value={record.reasoning_tokens} />
                <Metric label={t('aiUsage.metric.total')} value={record.total_tokens} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 text-sm text-slate-500">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <span>{t('aiUsage.pageSummary', { page, start: rangeStart, end: rangeEnd, total })}</span>
          <div className="flex items-center gap-1.5">
            <span className="mr-1">{t('aiUsage.pageSize')}</span>
            {RECENT_PAGE_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={pageSize === size}
                onClick={() => onPageSizeChange(size)}
                className={`min-w-9 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  pageSize === size
                    ? 'ai-usage-control bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            className="ai-usage-control rounded-lg border border-slate-200 px-4 py-2 text-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('aiUsage.pagination.previous')}
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
            className="ai-usage-control rounded-lg border border-slate-200 px-4 py-2 text-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('aiUsage.pagination.next')}
          </button>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-gray-50 px-3 py-2">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="mt-1 font-semibold text-gray-800">{formatNumber(value)}</p>
    </div>
  );
}

export default function AIUsagePage() {
  const navigate = useNavigate();
  const { t } = useTranslation('resume');
  const { isLoggedIn, profileLoading } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AIUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [month] = useState(currentMonth);
  const [recentPage, setRecentPage] = useState(1);
  const [recentPageSize, setRecentPageSize] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!profileLoading && !isLoggedIn) {
      navigate('/', { replace: true });
    }
  }, [isLoggedIn, navigate, profileLoading]);

  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchAIUsage({ month, recentPage, recentPageSize })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : t('aiUsage.loadingFailed');
        if (!cancelled) {
          setError(message);
          showToast(message, 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, month, recentPage, recentPageSize, refreshKey, showToast, t]);

  const hasData = (data?.total.request_count ?? 0) > 0;
  return (
    <div className="app-layout bg-[var(--bg-page)] text-gray-900">
      <FloatingHeader />

      <main className="app-content ai-usage-content pb-16">
        <div className="page-content">
          <PageHeading title={t('aiUsage.title')} description={t('aiUsage.description')} />

          <div className="space-y-5">

          {loading && !data && <LoadingSkeleton />}

          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-400/30 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <div>
                <p className="font-medium">{t('aiUsage.loadingFailed')}</p>
                <p className="mt-1">{error}</p>
              </div>
            </div>
          )}

          {data && <UsageTrend data={data} title={t('aiUsage.usageTrend')} />}

          {data && !hasData && <EmptyState t={t} />}

          {data && hasData && (
            <>
              <UsageHeatmap data={data} t={t} />
              <UsageLogsTable
                records={data.recent}
                total={data.recent_total}
                page={recentPage}
                pageSize={recentPageSize}
                onPageChange={setRecentPage}
                onPageSizeChange={(size) => {
                  setRecentPage(1);
                  setRecentPageSize(size);
                }}
                onRefresh={() => setRefreshKey((key) => key + 1)}
                loading={loading}
                t={t}
              />
            </>
          )}

          {loading && !data && !error && (
            <div className="flex items-center justify-center py-20 text-gray-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t('aiUsage.loadingUsage')}
            </div>
          )}
          </div>
        </div>
      </main>
    </div>
  );
}
