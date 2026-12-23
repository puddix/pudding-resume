import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Check, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { checkInPudding, fetchPuddingSummary, type PuddingSummary } from '../../api/pudding';
import { useToast } from '../common/Toast';

export function PuddingSummaryCard({ onDetails }: { onDetails: () => void }) {
  const { t } = useTranslation('auth');
  const { showToast } = useToast();
  const [data, setData] = useState<PuddingSummary>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPuddingSummary().then(summary => {
      if (active) setData(summary);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [revision]);

  useEffect(() => {
    if (!data?.checked_in) return;
    const timer = window.setTimeout(() => retry(v => v + 1), data.reset_in_ms + 1000);
    return () => window.clearTimeout(timer);
  }, [data]);

  const signIn = async () => {
    if (failed) {
      setFailed(false);
      retry(v => v + 1);
      return;
    }
    setBusy(true);
    try {
      const summary = await checkInPudding();
      setData(summary);
      showToast(t(summary.awarded ? 'pudding.success' : 'pudding.done'), summary.awarded ? 'success' : 'info');
    } catch (error) {
      showToast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const checked = data?.checked_in && !failed;
  return (
    <section className="mx-1 my-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-slate-600 dark:text-slate-300">🍮 {t('pudding.balance')}</span>
        <strong aria-live="polite" className="text-xl font-bold tabular-nums text-[var(--theme-accent)]">
          {failed ? '—' : data?.balance ?? '…'}
        </strong>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
        <button type="button" onClick={signIn} disabled={busy || (!failed && (!data || checked))}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] hover:brightness-95 disabled:opacity-65">
          {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> :
            checked ? <Check size={15} aria-hidden /> : <CalendarCheck size={15} aria-hidden />}
          {t(failed ? 'pudding.retry' : checked ? 'pudding.done' : 'pudding.checkIn')}
        </button>
        <Link to="/profile?tab=redeem" onClick={onDetails}
          className="grid h-9 place-items-center rounded-lg border border-slate-200 bg-white hover:border-[var(--theme-accent)] dark:border-slate-600 dark:bg-slate-900">
          {t('pudding.details')}
        </Link>
      </div>
    </section>
  );
}
