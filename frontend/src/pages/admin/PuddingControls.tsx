import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save, RotateCcw, Sparkles } from 'lucide-react';
import { featureLabels, features, fetchWallet, grantPudding, savePrices, type Prices } from '../../api/pudding';
import { useToast } from '../../components/common/Toast';
import { useConfirm } from '../../components/common/ConfirmModal';
import { AdminButton, AdminCard, AdminInput } from './adminStyles';

export function PuddingPrices() {
  const zh = useTranslation().i18n.language.startsWith('zh');
  const { showToast } = useToast();
  const [prices, setPrices] = useState<Prices>();
  const [savedPrices, setSavedPrices] = useState<Prices>();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { void update(false); }, []);
  async function update(save: boolean) {
    setBusy(true);
    try {
      if (save && prices) {
        const result = await savePrices(prices);
        setPrices(result);
        setSavedPrices(result);
        showToast(zh ? '定价已更新' : 'Prices updated', 'success');
      } else {
        const result = (await fetchWallet()).prices;
        setPrices(result);
        setSavedPrices(result);
        setLoaded(true);
      }
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally { setBusy(false); }
  }
  const dirty = !!prices && !!savedPrices && features.some(key => prices[key] !== savedPrices[key]);
  return (
    <AdminCard className="admin-list overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="admin-record-icon"><Sparkles size={17} /></span>
          <div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{zh ? '官方 AI 布丁定价' : 'Official AI pricing'}</h3>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              {zh ? '设置各项 AI 功能消耗的布丁数量，修改后应用于全站。' : 'Set Pudding costs for AI features. Changes apply site-wide.'}
            </p>
          </div>
        </div>
        {loaded && <span className={`admin-pill self-start ${dirty ? 'is-amber' : 'is-green'}`}>
          {dirty ? (zh ? '有未保存更改' : 'Unsaved changes') : (zh ? '已同步' : 'Up to date')}
        </span>}
      </div>
      <div className="p-5 sm:p-6">
        {prices ? <>
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {features.map(k => <label key={k} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
              <span className="admin-label">{featureLabels(zh)[k]}</span>
              <div className="mt-2 flex items-center gap-2">
                <AdminInput type="number" min="1" max="1000000" className="w-full tabular-nums"
                  value={prices[k] || ''} onChange={e => setPrices({ ...prices, [k]: Number(e.target.value) })} />
                <span className="shrink-0 text-xs text-slate-400">🍮</span>
              </div>
            </label>)}
          </fieldset>
          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-slate-400 dark:text-slate-500">{zh ? '价格单位为布丁，保存后新请求将使用新价格。' : 'Prices are in Pudding. New requests use the updated prices after saving.'}</p>
            <div className="flex items-center justify-end gap-2">
              <AdminButton disabled={busy || !dirty} onClick={() => setPrices(savedPrices)}><RotateCcw size={15} />{zh ? '撤销修改' : 'Discard'}</AdminButton>
              <AdminButton variant="primary" disabled={busy || !dirty} onClick={() => update(true)}><Save size={15} />{zh ? '保存定价' : 'Save prices'}</AdminButton>
            </div>
          </div>
        </> : <div className="space-y-3" aria-busy={busy}>
          {busy ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{features.map(key => <div key={key} className="h-[88px] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}</div> : <>
            <p role="alert" className="text-sm text-slate-500 dark:text-slate-400">{zh ? '暂时无法读取定价设置。' : 'Pricing settings could not be loaded.'}</p>
            <AdminButton onClick={() => update(false)}>{zh ? '重试' : 'Retry'}</AdminButton>
          </>}
        </div>}
      </div>
    </AdminCard>
  );
}

export function GrantPudding({ id, username }: { id: string; username: string }) {
  const zh = useTranslation().i18n.language.startsWith('zh');
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState('');
  const amount = Number(value);
  const title = zh ? '发放布丁' : 'Grant Pudding';
  async function grant() {
    if (!await confirm({ title, message: zh ? `确认向 ${username} 发放 ${amount} 布丁？` : `Grant ${amount} Pudding to ${username}?`, confirmVariant: 'theme' })) return;
    setBusy(true);
    try {
      const key = requestId || crypto.randomUUID();
      setRequestId(key);
      const { balance } = await grantPudding(id, amount, key);
      setValue('');
      setRequestId('');
      showToast(zh ? `已发放，当前余额 ${balance} 布丁` : `Granted. Balance: ${balance}`, 'success');
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally { setBusy(false); }
  }
  return (
    <div className="mb-5 flex items-center gap-2">
      🍮 <AdminInput type="number" min="1" max="1000000" value={value} placeholder={zh ? '发放数量' : 'Amount'}
        disabled={busy} aria-label={title} onChange={e => { setValue(e.target.value); setRequestId(''); }} />
      <AdminButton className="shrink-0 whitespace-nowrap" disabled={busy || !Number.isInteger(amount) || amount < 1 || amount > 1000000} onClick={grant}>{title}</AdminButton>
    </div>
  );
}
