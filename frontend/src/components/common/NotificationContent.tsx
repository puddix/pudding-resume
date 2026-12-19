import { BellRing, Megaphone, Wrench } from 'lucide-react';
import type { NotificationCategory, SiteNotification } from '../../types/notification';

const categoryStyles: Record<NotificationCategory, string> = {
  notice: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]',
  update: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
  maintenance: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300',
};

const categoryIcons = {
  notice: Megaphone,
  update: BellRing,
  maintenance: Wrench,
};

export function NotificationIcon({ category }: { category: NotificationCategory }) {
  const Icon = categoryIcons[category] ?? Megaphone;
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${categoryStyles[category]}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

export function NotificationContent({ item, isRead, locale }: {
  item: Pick<SiteNotification, 'title' | 'category' | 'content' | 'published_at' | 'created_at'>;
  isRead: boolean;
  locale: string;
}) {
  return (
    <>
      <span className="mt-0.5"><NotificationIcon category={item.category} /></span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="flex items-start justify-between gap-3">
          <strong className="text-sm font-semibold leading-5 text-slate-800 dark:text-slate-100">{item.title}</strong>
          {!isRead && <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--theme-accent)]" />}
        </span>
        <span className="mt-1.5 block whitespace-pre-wrap text-xs leading-5 text-slate-500 dark:text-slate-400">{item.content}</span>
        <time className="mt-2 block text-[11px] text-slate-400">{new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.published_at || item.created_at))}</time>
      </span>
    </>
  );
}
