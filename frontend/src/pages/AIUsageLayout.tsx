import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Zap } from 'lucide-react';
import { PageHeading } from '../components/common/PageHeading';
import { AdminChartCard } from './admin/adminStyles/data-display';
import { adminTokens } from './admin/adminStyles/tokens';

function UsageTrendPlaceholder({ title }: { title: string }) {
  const { t } = useTranslation('resume');
  return (
    <AdminChartCard
      className="admin-list admin-trend"
      title={title}
      icon={<Zap color={adminTokens.chartTokens} size={18} aria-hidden />}
      actions={<div className="h-8 w-[94px] rounded-full bg-[var(--bg-hover)]" />}
    >
      <div role="status">
        <span className="sr-only">{t('aiUsage.loadingUsage')}</span>
        <div className="mb-4 mt-3 h-[35px] w-28 rounded-lg bg-[var(--bg-hover)]" />
        <div className="h-[190px] rounded-xl bg-[var(--bg-hover)]" />
        <div className="mt-4 h-4 w-24 rounded bg-[var(--bg-hover)]" />
      </div>
    </AdminChartCard>
  );
}

function UsageDetailsPlaceholder() {
  const { t } = useTranslation('resume');
  return (
    <>
      <section aria-hidden="true" className="ai-usage-panel rounded-2xl border border-gray-100 bg-white p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
              <CalendarDays className="h-5 w-5 text-violet-500" />
              {t('aiUsage.heatmap.title')}
            </h2>
            <p className="mt-1 text-sm text-gray-500">{t('aiUsage.heatmap.subtitle')}</p>
          </div>
          <div className="h-11 w-44 rounded-full bg-[var(--bg-hover)]" />
        </div>
        <div className="mt-7 overflow-hidden pb-1">
          <div className="min-w-[760px] pl-[46px] pt-7">
            <div className="aspect-[53/7] rounded-lg bg-[var(--bg-hover)]" />
          </div>
        </div>
        <div className="mt-5 h-5 w-1/2 rounded bg-[var(--bg-hover)]" />
      </section>
      <div aria-hidden="true" className="ai-usage-panel h-80 border border-gray-100" />
    </>
  );
}

export function AIUsageLayout({ children }: { children?: ReactNode }) {
  const { t } = useTranslation('resume');
  return (
    <main className="app-content ai-usage-content pb-16">
      <div className="page-content">
        <PageHeading title={t('aiUsage.title')} description={t('aiUsage.description')} />

        <div className="space-y-5">
          {children ?? (
            <>
              <UsageTrendPlaceholder title={t('aiUsage.usageTrend')} />
              <UsageDetailsPlaceholder />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
