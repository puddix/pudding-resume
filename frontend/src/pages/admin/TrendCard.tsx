import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, UserPlus, Zap } from 'lucide-react';
import {
  Area, Bar, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AdminChartCard, adminTokens } from './adminStyles';
import { dateTicks, formatDateAxisTick, formatTokens, type DashboardDay } from './dateChartUtils';

interface TrendCardProps {
  days: DashboardDay[];
  metric: 'users' | 'tokens';
}

export function TrendCard({ days, metric }: TrendCardProps) {
  const { t, i18n } = useTranslation('admin');
  const [range, setRange] = useState(30);
  const gradient = useId();
  const isUsers = metric === 'users';
  const color = isUsers ? adminTokens.chartUsers : adminTokens.chartTokens;
  const Icon = isUsers ? UserPlus : Zap;
  const title = t(isUsers ? 'dashboard.charts.newUsersTrend' : 'dashboard.charts.tokenTrend');
  const legend = t(isUsers ? 'dashboard.charts.dailyUsers' : 'dashboard.charts.dailyTokens');
  const series = days.slice(-range);
  const values = series.map(day => day[metric]);
  const total = values.reduce((sum, value) => sum + value, 0);
  const unit = t(isUsers ? 'dashboard.charts.usersUnit' : 'dashboard.tokens.unit', { count: total });
  const peak = Math.max(...values);
  const average = total / range;
  const tick = { fontSize: 11, fill: adminTokens.chartAxis };

  return (
    <AdminChartCard
      title={title}
      icon={<Icon color={color} size={18} aria-hidden />}
      actions={
        <div className="relative">
          <select
            aria-label={t('dashboard.charts.period', { title })}
            value={range}
            onChange={event => setRange(Number(event.target.value))}
            className="h-8 cursor-pointer appearance-none rounded-lg border border-slate-200 bg-transparent pl-2.5 pr-7 text-xs font-medium text-slate-600 transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
          >
            {[7, 14, 30].map(value => (
              <option key={value} value={value}>{t('dashboard.charts.lastDays', { count: value })}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-2.5 text-slate-500" size={13} aria-hidden />
        </div>
      }
    >
      <div className="mb-4 mt-3 flex flex-wrap items-baseline gap-x-2 tabular-nums" aria-live="polite">
        <strong className="text-[28px] leading-tight tracking-tight text-slate-900 [overflow-wrap:anywhere] dark:text-white">
          {total.toLocaleString(i18n.language)}
        </strong>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>

      {total === 0 ? (
        <div className="flex h-[190px] items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
          {t(isUsers ? 'dashboard.charts.noUsers' : 'dashboard.charts.noTokens')}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={190}>
          <ComposedChart
            data={series}
            margin={{ top: 10, right: 18, bottom: 0, left: 0 }}
            barCategoryGap="20%"
            accessibilityLayer
            // Keyboard focus selects the first point in Recharts. Keep a tap or click on its actual date.
            onMouseDown={(_, event) => event.preventDefault?.()}
            title={title}
          >
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={isUsers ? 1 : 0.32} />
                <stop offset="100%" stopColor={color} stopOpacity={isUsers ? 0.55 : 0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 4" stroke={adminTokens.chartGrid} vertical={false} />
            <XAxis
              dataKey="date" tick={tick} tickLine={false} axisLine={false}
              ticks={dateTicks(series)} tickFormatter={formatDateAxisTick}
              interval="preserveStartEnd" tickMargin={10} minTickGap={6}
            />
            <YAxis
              tick={tick} tickLine={false} axisLine={false} tickMargin={8}
              allowDecimals={false} tickCount={Math.min(5, peak + 2)}
              width={peak < 100 ? 28 : 48} tickFormatter={formatTokens}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={isUsers ? { fill: color, fillOpacity: 0.08 } : { stroke: color, strokeDasharray: '4 4' }}
              content={({ active, label, payload }) => active && payload?.length ? (
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs tabular-nums shadow-lg dark:border-slate-700">
                  <div className="mb-1.5 text-slate-500">{label}</div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                    {legend}
                    <strong>{Number(payload[0].value).toLocaleString(i18n.language)}</strong>
                  </div>
                </div>
              ) : null}
            />
            {isUsers ? (
              <Bar
                dataKey={metric} fill={`url(#${gradient})`} maxBarSize={26}
                radius={[4, 4, 0, 0]} isAnimationActive={false}
              />
            ) : (
              <Area
                dataKey={metric} type="monotone" stroke={color} strokeWidth={2.25}
                fill={`url(#${gradient})`} fillOpacity={1} isAnimationActive={false}
                dot={{ r: range === 30 ? 2 : 2.75, fill: color, strokeWidth: 0 }}
                activeDot={{ r: 4.5, fill: color, stroke: 'var(--bg-card)', strokeWidth: 2 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {legend}
        </span>
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          <span>
            {t('dashboard.charts.average')}{' '}
            <b className="font-semibold text-slate-700">
              {average.toLocaleString(i18n.language, { maximumFractionDigits: average < 100 ? 2 : 0 })}
            </b>
          </span>
          <span>
            {t('dashboard.charts.peak')} <b className="font-semibold text-slate-700">{peak.toLocaleString(i18n.language)}</b>
          </span>
        </span>
      </div>
    </AdminChartCard>
  );
}
