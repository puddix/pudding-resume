import { ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { registerPuddingConfirmation } from '../api/pudding';
import { useConfirm } from './common/ConfirmModal';

export function PuddingConfirmation() {
  const { confirm } = useConfirm();

  useEffect(() => registerPuddingConfirmation(({ label, price, balance, zh }) => confirm({
    title: `${zh ? '官方 AI' : 'Official AI'} · ${label}`,
    confirmText: zh ? '确认使用' : 'Continue',
    confirmVariant: 'theme',
    message: (
      <>
        <div className="glass-control my-4 space-y-2 rounded-xl px-4 py-3 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            {zh ? '本次消耗' : 'Cost'}
            <strong className="text-lg text-[var(--theme-accent)]">
              <span aria-hidden="true">🍮 </span>{price} {zh ? '布丁' : 'Pudding'}
            </strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            {zh ? '布丁余额' : 'Balance'}
            <span>{balance} → <b className="text-slate-800 dark:text-slate-100">{balance - price}</b></span>
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-xs">
          <ShieldCheck size={15} aria-hidden="true" className="shrink-0" />
          {zh ? '如果处理失败，布丁将自动退还。' : 'Pudding is automatically refunded if the task fails.'}
        </p>
      </>
    ),
  })), [confirm]);

  return null;
}
