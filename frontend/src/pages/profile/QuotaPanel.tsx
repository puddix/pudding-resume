import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, FileText, Wallet } from 'lucide-react';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';
import { fetchPuddingSummary } from '../../api/pudding';
import type { UserProfile } from '../../types/auth';

export function QuotaPanel({ profile }: { profile: UserProfile }) {
  const { t, i18n } = useTranslation('auth');
  const { format } = new Intl.NumberFormat(i18n.resolvedLanguage);
  const used = profile.used_resumes ?? 0;
  const limit = profile.max_resumes ?? 0;
  const remaining = Math.max(0, limit - used);
  const percent = limit > 0 ? Math.min(100, Math.round(used / limit * 100)) : 0;
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    let version = 0;
    const refresh = async () => {
      const request = ++version;
      const summary = await fetchPuddingSummary().catch(() => null);
      if (request === version && summary) setBalance(summary.balance);
    };
    void refresh();
    window.addEventListener('pudding:updated', refresh);
    return () => {
      version++;
      window.removeEventListener('pudding:updated', refresh);
    };
  }, []);

  const unlimited = t('controlCenterStats.unlimited');
  const pudding = balance ?? profile.pudding_balance;

  const metrics = [
    { label: t('controlCenterStats.resumeCount'), value: format(used), icon: FileText, tone: 'blue' },
    { label: t('controlCenterStats.exportRemaining'), value: format(profile.export_count ?? 0), icon: Download, tone: 'teal' },
    { label: t('controlCenterStats.puddingRemaining'), value: pudding == null ? '—' : format(pudding), icon: Wallet, tone: 'violet' },
  ];

  return (
    <section aria-label={t('profile.quota')} className={`admin-list profile-panel profile-quotas ${workspaceCardClass}`}>
      <dl className="admin-overview-grid profile-metrics">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="admin-overview-item" data-tone={tone}>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600 xl:gap-2 xl:text-sm">
              <span className="admin-overview-icon" aria-hidden><Icon size={17} strokeWidth={1.9} /></span>
              {label}
            </dt>
            <dd className="mt-2 text-2xl font-bold leading-tight tracking-tight tabular-nums xl:text-[28px]">
              <span style={{ fontSize: `clamp(12px, ${160 / value.length}cqi, 1em)` }}>{value}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="profile-resume-quota">
        <h2 id="resume-quota" className="font-medium text-[var(--text-primary)]">{t('profile.resumeQuota')}</h2>
        {limit > 0 ? (
          <>
            <span>{t('profile.resumesUsed', { used: format(used), limit: format(limit) })}</span>
            <div
              role="progressbar"
              aria-labelledby="resume-quota"
              aria-valuenow={percent}
              className="h-1.5 overflow-hidden rounded-full bg-[var(--list-line)]"
            >
              <div
                className="h-full rounded-full bg-[var(--list-accent)] motion-safe:transition-[width]"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span>{t('profile.resumesLeft', { remaining: format(remaining) })}</span>
          </>
        ) : <span>{unlimited}</span>}
      </div>
    </section>
  );
}
