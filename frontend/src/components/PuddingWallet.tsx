import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Gift, Receipt, Sparkles, WalletCards } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { workspaceCardClass } from './common/WorkspaceControls';
import { featureLabels, fetchWallet, type Wallet } from '../api/pudding';

const panel = `admin-list profile-panel text-sm text-[var(--text-primary)] ${workspaceCardClass}`;

export function PuddingWallet() {
  const { profile } = useAuth();
  return profile?.id ? <WalletPanel key={profile.id} /> : null;
}

function WalletPanel() {
  const history = useHistoryPage();

  return (
    <HistoryCard history={history} />
  );
}

function useHistoryPage() {
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [data, setData] = useState<Wallet>();
  useEffect(() => {
    const onUpdate = () => { setPage(1); refresh(v => v + 1); };
    window.addEventListener('pudding:updated', onUpdate);
    return () => window.removeEventListener('pudding:updated', onUpdate);
  }, []);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchWallet(page).then(result => {
      if (active) { setData(result); setError(''); }
    }).catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [page, revision]);

  return { data, error, page, setPage };
}

function HistoryCard({ history }: { history: ReturnType<typeof useHistoryPage> }) {
  const { i18n } = useTranslation();
  const zh = i18n.language.startsWith('zh');
  const labels = featureLabels(zh);
  const { data, error } = history;
  const statuses = zh
    ? { earned: '已到账', completed: '已扣除', pending: '冻结中', refunded: '已退还' }
    : { earned: 'Credited', completed: 'Charged', pending: 'Held', refunded: 'Refunded' };

  return (
    <section className={`${panel} min-h-[420px]`} aria-labelledby="pudding-history">
      <header className="admin-record-heading">
        <span className="admin-record-icon" aria-hidden><Receipt size={19} /></span>
        <h2 id="pudding-history">{zh ? '布丁收支明细' : 'Pudding transactions'}</h2>
      </header>
      {error && <p role="alert" className="pt-4 text-red-600">{error}</p>}
      {data && <>
        {data.entries.length === 0 && (
          <p className="py-8 text-center text-[var(--list-muted)]">{zh ? '暂无收支记录' : 'No transactions yet'}</p>
        )}
        <ul className="divide-y divide-[var(--list-line)]">
          {data.entries.map(entry => {
            const amount = entry.status === 'refunded' ? 0 : entry.amount;
            const earned = amount > 0;
            const amountColor = earned ? 'text-emerald-700 dark:text-emerald-400'
              : amount < 0 ? 'text-red-600 dark:text-red-400' : 'text-[var(--list-muted)]';
            const Icon = !earned ? Sparkles : entry.feature === 'checkin' ? CalendarCheck : entry.feature === 'grant' ? WalletCards : Gift;
            return (
              <li key={entry.id} className="flex items-center gap-3 py-4 last:pb-0">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--list-subtle)] text-[var(--list-accent)]" aria-hidden>
                  <Icon size={18} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    {labels[entry.feature]}
                    <span className="rounded bg-[var(--list-subtle)] px-1.5 py-0.5 text-xs text-[var(--list-muted)]">
                      {statuses[earned ? 'earned' : entry.status]}
                    </span>
                  </div>
                  <time dateTime={entry.created_at} className="text-xs text-[var(--list-muted)]">
                    {new Date(entry.created_at).toLocaleString(i18n.language)}
                  </time>
                </div>
                <strong className={`ml-auto text-base tabular-nums ${amountColor}`}>
                  {earned && '+'}{amount}
                </strong>
              </li>
            );
          })}
        </ul>
        <Pagination {...history} />
      </>}
      {!data && !error && <p className="pt-4 text-[var(--list-muted)]">{zh ? '加载中…' : 'Loading…'}</p>}
    </section>
  );
}

function Pagination({ data, page, setPage }: ReturnType<typeof useHistoryPage>) {
  const { i18n } = useTranslation();
  const zh = i18n.language.startsWith('zh');
  if (!data) return null;
  return (
    <nav aria-label={zh ? '收支明细分页' : 'Transaction pagination'} className="mt-4 flex items-center justify-end gap-3 border-t border-[var(--list-line)] pt-4">
      <span className="text-sm text-[var(--list-muted)]">{zh ? `第 ${page} 页` : `Page ${page}`}</span>
      <button type="button" disabled={page === 1} className="rounded-lg border border-[var(--list-line)] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setPage(page - 1)}>{zh ? '上一页' : 'Previous'}</button>
      <button type="button" disabled={!data.more} className="rounded-lg border border-[var(--list-line)] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setPage(page + 1)}>{zh ? '下一页' : 'Next'}</button>
    </nav>
  );
}
