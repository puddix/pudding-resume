import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Loader2, RefreshCw, Zap } from 'lucide-react';
import { fetchAIUsage } from '../../api/usage';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';
import { buildDashboardDays, type DashboardDay } from '../admin/dateChartUtils';

const TrendCard = lazy(() => import('../admin/TrendCard').then(({ TrendCard }) => ({ default: TrendCard })));

export function ProfileUsageTrend({ active }: { active: boolean }) {
  const { t } = useTranslation('auth');
  const [days, setDays] = useState<DashboardDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    fetchAIUsage({ recentPageSize: 1 })
      .then(({ heatmap }) => {
        if (cancelled) return;
        // The heatmap spans month boundaries and already combines all models per day.
        setDays(buildDashboardDays({
          daily_new_users: [],
          daily_tokens: (heatmap ?? []).map(day => ({ date: day.date, tokens: day.total_tokens })),
        }));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true; };
  }, [attempt]);

  if (!active) return null;

  const title = t('profile.usageTrend');
  const details = (
    <Link to="/ai-usage" className="profile-usage-link" title={t('resume:aiUsage.title')}>
      {t('profile.usageDetails')}
      <ArrowUpRight size={15} aria-hidden />
    </Link>
  );
  const placeholder = (
    <div className={`admin-list p-4 sm:p-5 xl:p-6 ${workspaceCardClass}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Zap size={18} className="text-teal-600 dark:text-teal-400" aria-hidden />
          {title}
        </h2>
        {details}
      </div>
      <div role={failed ? 'alert' : 'status'}
        className="flex min-h-40 flex-wrap items-center justify-center gap-3 text-sm text-[var(--list-muted)]">
        {failed ? (
          <>
            {t('resume:aiUsage.loadingFailed')}
            <button type="button" className="admin-list-control" onClick={() => setAttempt(n => n + 1)}>
              <RefreshCw size={14} aria-hidden />
              {t('common:reload')}
            </button>
          </>
        ) : (
          <>
            <Loader2 size={16} className="animate-spin" aria-hidden />
            {t('resume:aiUsage.loadingUsage')}
          </>
        )}
      </div>
    </div>
  );

  if (!days) return placeholder;
  return (
    <Suspense fallback={placeholder}>
      <TrendCard days={days} metric="tokens" title={title} initialRange={7} action={details} />
    </Suspense>
  );
}
