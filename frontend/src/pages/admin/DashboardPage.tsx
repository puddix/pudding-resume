import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { fetchDashboard } from '../../api/admin';
import type { DashboardData } from '../../types/admin';
import {
  Users, FileText, UserPlus, Activity, RefreshCw,
  Bot, Zap, CalendarDays, Database,
} from 'lucide-react';
import { AdminOverviewCard, AdminPage, type AdminOverviewItem } from './adminStyles';
import { buildDashboardDays, formatTokens } from './dateChartUtils';
import { TrendCard } from './TrendCard';
import { ModelRanking } from './ModelRanking';

export default function DashboardPage() {
  const { isLoggedIn, role } = useAuth();
  const { t } = useTranslation('admin');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoggedIn || role !== 'admin') return;
    let active = true;
    fetchDashboard()
      .then((dashboard) => { if (active) setData(dashboard); })
      .catch(() => { if (active) setData(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isLoggedIn, role]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <RefreshCw className="animate-spin text-gray-400" size={32} />
      </div>
    );
  }

  if (!data) return <p className="text-gray-500">{t('dashboard.loadFailed')}</p>;

  const overviewItems: AdminOverviewItem[] = [
    { label: t('dashboard.metrics.totalUsers'), value: data.total_users, icon: Users, tone: 'blue' },
    { label: t('dashboard.metrics.todayNewUsers'), value: data.today_new_users, icon: UserPlus, tone: 'teal' },
    { label: t('dashboard.metrics.totalResumes'), value: data.total_resumes, icon: FileText, tone: 'violet' },
    { label: t('dashboard.metrics.activeUsers30d'), value: data.active_users_30d, icon: Activity, tone: 'amber' },
    { label: t('dashboard.tokens.todayRequests'), value: data.today_ai_requests, icon: Bot, tone: 'violet' },
    { label: t('dashboard.tokens.todayTokens'), value: data.today_tokens, icon: Zap, tone: 'amber', formatValue: formatTokens },
    { label: t('dashboard.tokens.monthTokens'), value: data.month_tokens, icon: CalendarDays, tone: 'blue', formatValue: formatTokens },
    { label: t('dashboard.tokens.totalTokens'), value: data.total_tokens, icon: Database, tone: 'teal', formatValue: formatTokens },
  ];

  const days = buildDashboardDays(data);

  return (
    <AdminPage>
      <AdminOverviewCard title={t('dashboard.overview')} items={overviewItems} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
        <TrendCard days={days} metric="users" />
        <TrendCard days={days} metric="tokens" />
      </div>
      <ModelRanking items={data.model_usage} />
    </AdminPage>
  );
}
