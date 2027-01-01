import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Check, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { checkInPudding, fetchPuddingSummary, type PuddingSummary } from '../../api/pudding';
import { useToast } from '../common/Toast';

const FRESH_MS = 15_000;

type Props = {
  open: boolean;
  initialBalance?: number | null;
  onDetails: () => void;
};

export function PuddingSummaryCard({ open, initialBalance, onDetails }: Props) {
  const { t } = useTranslation('auth');
  const { showToast } = useToast();
  const [data, setData] = useState<PuddingSummary>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const loading = useRef(false);
  const freshUntil = useRef(0);
  const resetAt = useRef(0);

  const accept = useCallback((summary: PuddingSummary) => {
    const now = Date.now();
    resetAt.current = now + summary.reset_in_ms + 1000;
    freshUntil.current = Math.min(now + FRESH_MS, resetAt.current);
    setFailed(false);
    setData(summary);
  }, []);

  const refresh = useCallback(async () => {
    if (loading.current || Date.now() < freshUntil.current) return;
    loading.current = true;
    const version = ++request.current;
    try {
      const summary = await fetchPuddingSummary();
      if (version === request.current) accept(summary);
    } catch {
      if (version === request.current && Date.now() >= resetAt.current) setFailed(true);
    } finally {
      if (version === request.current) loading.current = false;
    }
  }, [accept]);

  useEffect(() => {
    if (initialBalance != null) void refresh();
  }, [initialBalance, refresh]);

  useEffect(() => {
    if (open && !busy) void refresh();
  }, [open, busy, refresh]);

  useEffect(() => {
    if (!open || !data?.checked_in || resetAt.current <= Date.now()) return;
    const timer = window.setTimeout(refresh, resetAt.current - Date.now());
    return () => window.clearTimeout(timer);
  }, [open, data, refresh]);

  if (!open) return null;

  const retry = failed && (!data || data.checked_in);
  const signIn = async () => {
    if (retry) {
      setFailed(false);
      void refresh();
      return;
    }
    // A pending balance refresh must never overwrite the check-in result.
    request.current++;
    loading.current = true;
    setBusy(true);
    try {
      const summary = await checkInPudding();
      accept(summary);
      showToast(t(summary.awarded ? 'pudding.success' : 'pudding.done'), summary.awarded ? 'success' : 'info');
    } catch (error) {
      showToast((error as Error).message, 'error');
    } finally {
      loading.current = false;
      setBusy(false);
    }
  };

  const checked = data?.checked_in && !retry;
  return (
    <section className="mx-1 my-2 glass-control rounded-xl p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-slate-600 dark:text-slate-300">🍮 {t('pudding.balance')}</span>
        <strong aria-live="polite" className="text-xl font-bold tabular-nums text-[var(--theme-accent)]">
          {data?.balance ?? initialBalance ?? (failed ? '—' : '…')}
        </strong>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
        <button type="button" onClick={signIn} disabled={busy || (!retry && (!data || checked))}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] hover:brightness-95 disabled:opacity-65">
          {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> :
            checked ? <Check size={15} aria-hidden /> : <CalendarCheck size={15} aria-hidden />}
          {t(retry ? 'pudding.retry' : checked ? 'pudding.done' : 'pudding.checkIn')}
        </button>
        <Link to="/profile?tab=redeem" onClick={onDetails}
          className="grid h-9 place-items-center glass-control rounded-lg">
          {t('pudding.details')}
        </Link>
      </div>
    </section>
  );
}
