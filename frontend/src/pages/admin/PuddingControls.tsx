import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { featureLabels, features, fetchWallet, grantPudding, savePrices, type Prices } from '../../api/pudding';
import { useToast } from '../../components/common/Toast';
import { useConfirm } from '../../components/common/ConfirmModal';
import { AdminButton, AdminInput } from './adminStyles';

export function PuddingPrices() {
  const zh = useTranslation().i18n.language.startsWith('zh');
  const { showToast } = useToast();
  const [prices, setPrices] = useState<Prices>();
  const [busy, setBusy] = useState(false);
  async function update(save: boolean) {
    setBusy(true);
    try {
      if (save && prices) {
        setPrices(await savePrices(prices));
        showToast(zh ? '定价已更新' : 'Prices updated', 'success');
      } else {
        setPrices((await fetchWallet()).prices);
      }
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally { setBusy(false); }
  }
  return (
    <details className="mb-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700 dark:text-white"
      onToggle={e => { if (e.currentTarget.open) void update(false); }}>
      <summary className="cursor-pointer font-semibold">🍮 {zh ? '官方 AI 布丁定价' : 'Official AI pricing'}</summary>
      {prices && <div className="mt-3 flex flex-wrap items-end gap-3">
        {features.map(k => <label key={k} className="grid gap-1">
          {featureLabels(zh)[k]}
          <AdminInput type="number" min="1" max="1000000" disabled={busy} className="w-28"
            value={prices[k] || ''} onChange={e => setPrices({ ...prices, [k]: Number(e.target.value) })} />
        </label>)}
        <AdminButton variant="primary" disabled={busy} onClick={() => update(true)}>{zh ? '保存定价' : 'Save prices'}</AdminButton>
      </div>}
    </details>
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
      <AdminButton disabled={busy || !Number.isInteger(amount) || amount < 1 || amount > 1000000} onClick={grant}>{title}</AdminButton>
    </div>
  );
}
