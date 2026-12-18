import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartNoAxesColumn, ChevronDown } from 'lucide-react';
import type { ModelUsageItem } from '../../types/admin';
import { AdminChartCard, cn } from './adminStyles';

const modelColors = [
  'text-[var(--admin-chart-users)]', 'text-violet-500', 'text-[var(--admin-chart-tokens)]',
  'text-amber-500', 'text-pink-500', 'text-sky-500', 'text-emerald-500',
  'text-orange-500', 'text-fuchsia-500', 'text-indigo-500',
];

const previewSize = 5;
type RankingMetric = 'count' | 'tokens';

export function ModelRanking({ items }: { items: ModelUsageItem[] }) {
  const { t } = useTranslation('admin');
  const [metric, setMetric] = useState<RankingMetric>('count');
  const [expanded, setExpanded] = useState(false);

  // The API returns up to ten models by lifetime requests. Keep the color and
  // share denominator independent of the current sort and collapsed rows.
  const total = items.reduce((sum, item) => sum + item[metric], 0);
  const ranked = items.map((item, index) => ({ ...item, color: modelColors[index % modelColors.length] }))
    .sort((a, b) => b[metric] - a[metric]);
  const visible = expanded ? ranked : ranked.slice(0, previewSize);

  return (
    <AdminChartCard
      title={t('dashboard.charts.modelRanking')}
      icon={<ChartNoAxesColumn size={19} className="text-violet-500" aria-hidden />}
      actions={items.length > 0 && (
        <div className="flex rounded-lg bg-slate-100 p-1" role="group" aria-label={t('dashboard.charts.rankBy')}>
          {(['count', 'tokens'] as const).map(key => (
            <button
              key={key}
              type="button"
              aria-pressed={metric === key}
              onClick={() => setMetric(key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]',
                metric === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900',
              )}
            >
              {t(key === 'count' ? 'dashboard.charts.requests' : 'dashboard.charts.tokenUsage')}
            </button>
          ))}
        </div>
      )}
    >
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">{t('dashboard.charts.noModels')}</p>
      ) : (
        <>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {t('dashboard.charts.rankingScope', { count: items.length })}
          </p>
          <ol className="mt-5 space-y-5 tabular-nums">
            {visible.map((item, index) => (
              <ModelRow key={item.name} item={item} rank={index + 1} metric={metric} total={total} />
            ))}
          </ol>
          {items.length > previewSize && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="mt-5 flex w-full items-center justify-center gap-1 border-t border-slate-100 pt-4 text-sm text-slate-500 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] dark:border-white/10"
            >
              {expanded ? t('dashboard.charts.collapse') : t('dashboard.charts.showAll', { count: items.length })}
              <ChevronDown size={15} className={expanded ? 'rotate-180' : ''} aria-hidden />
            </button>
          )}
        </>
      )}
    </AdminChartCard>
  );
}

function formatShare(percent: number) {
  if (percent > 0 && percent < 0.1) return '<0.1%';
  if (percent > 99.9 && percent < 100) return '>99.9%';
  return `${percent.toFixed(1)}%`;
}

interface ModelRowProps {
  item: ModelUsageItem & { color: string };
  rank: number;
  metric: RankingMetric;
  total: number;
}

function ModelRow({ item, rank, metric, total }: ModelRowProps) {
  const { t, i18n } = useTranslation('admin');
  const percent = total ? item[metric] / total * 100 : 0;

  return (
    <li className={cn('flex items-center gap-3', item.color)}>
      <span className="relative grid h-8 w-8 shrink-0 place-items-center text-sm font-bold">
        <span className="absolute inset-0 rounded-lg bg-current opacity-10" />
        <span className="text-[color:color-mix(in_srgb,currentColor_70%,var(--text-primary))]">{rank}</span>
      </span>
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto_4rem]">
        <span className="text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">
          {item.name || t('dashboard.charts.unknownModel')}
        </span>
        <div className="col-span-full row-start-3 flex flex-wrap gap-x-4 text-xs sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-right">
          <span className={cn('sm:min-w-24', metric === 'count' ? 'font-semibold text-slate-900' : 'text-slate-500')}>
            {t('dashboard.charts.requestCount', { count: item.count, value: item.count.toLocaleString(i18n.language) })}
          </span>
          <span className={cn('sm:min-w-28', metric === 'tokens' ? 'font-semibold text-slate-900' : 'text-slate-500')}>
            {item.tokens.toLocaleString(i18n.language)} {t('dashboard.tokens.unit', { count: item.tokens })}
          </span>
        </div>
        <span className="col-start-2 row-start-1 text-right text-sm font-semibold text-slate-900 sm:col-start-3">
          {total ? formatShare(percent) : '—'}
        </span>
        <div className="relative col-span-full row-start-2 h-1.5 overflow-hidden rounded-full" aria-hidden>
          <div className="absolute inset-0 bg-current opacity-[0.12]" />
          <div
            className="admin-model-bar h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${percent}%`, minWidth: percent > 0 ? 2 : 0 }}
          />
        </div>
      </div>
    </li>
  );
}
