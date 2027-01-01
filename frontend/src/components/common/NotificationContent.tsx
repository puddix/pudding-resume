import { BellRing, ChevronDown, Megaphone, Wrench } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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

export function NotificationContent({ item, isRead, onRead, defaultExpanded = false }: {
  item: Pick<SiteNotification, 'title' | 'content' | 'published_at' | 'created_at'>;
  isRead: boolean;
  onRead?: () => void;
  defaultExpanded?: boolean;
}) {
  const { t, i18n } = useTranslation('auth');
  const [expanded, setExpanded] = useState(defaultExpanded);
  const cardRef = useRef<HTMLElement>(null);
  const contentId = useId();
  const publishedAt = item.published_at || item.created_at;
  const locale = i18n.resolvedLanguage || i18n.language;

  useLayoutEffect(() => {
    if (expanded && !defaultExpanded) cardRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [expanded, defaultExpanded]);

  const toggle = () => {
    if (!expanded && !isRead) onRead?.();
    setExpanded(!expanded);
  };

  return (
    <article ref={cardRef} className="notification-card" data-expanded={expanded}>
      <h3>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={toggle}
          className="flex w-full items-center justify-between gap-4 text-left"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-6 sm:text-[15px]">{item.title}</span>
            <span className="mt-2 flex items-center gap-3 text-xs leading-5 text-[var(--text-secondary)]">
              <time dateTime={publishedAt}>
                {new Date(publishedAt).toLocaleDateString(locale, { year: 'numeric', month: '2-digit', day: '2-digit' })}
              </time>
              <span className={`notification-status ${isRead ? '' : 'is-unread'}`}>
                {t(isRead ? 'notifications.read' : 'notifications.unreadLabel')}
              </span>
            </span>
          </span>
          <ChevronDown className="notification-chevron" size={18} strokeWidth={1.75} aria-hidden />
        </button>
      </h3>
      <p id={contentId} hidden={!expanded} className="whitespace-pre-wrap text-sm leading-7">
        {item.content}
      </p>
    </article>
  );
}
