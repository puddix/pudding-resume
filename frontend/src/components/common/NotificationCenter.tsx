import { Bell, CheckCheck, History, Inbox, X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../hooks/useNotifications';
import { lockModalScroll } from '../../utils/modalScrollLock';
import { NotificationContent } from './NotificationContent';

type Notifications = ReturnType<typeof useNotifications>;

function NotificationList({ notifications, readIds, markRead }: Notifications) {
  return (
    <div className="space-y-3 [overflow-wrap:anywhere]">
      {notifications.map((item) => (
        <NotificationContent
          key={item.id}
          item={item}
          isRead={readIds.has(item.id)}
          onRead={() => markRead(item.id)}
        />
      ))}
    </div>
  );
}

export function NotificationCenter() {
  const { t } = useTranslation('auth');
  const [open, setOpen] = useState(false);
  const state = useNotifications();
  return (
    <>
      <button
        type="button"
        aria-label={t('notifications.title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-600 transition-colors [@media_(hover:hover)_and_(pointer:fine)]:hover:!bg-[var(--theme-accent)] [@media_(hover:hover)_and_(pointer:fine)]:hover:!text-[var(--theme-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] dark:!text-white"
      >
        <Bell className="h-5 w-5" strokeWidth={3.2} />
      </button>

      {open && <NotificationDialog state={state} onClose={() => setOpen(false)} />}
    </>
  );
}

export function NotificationDialog({ state, onClose }: { state: Notifications; onClose: () => void }) {
  const { t } = useTranslation('auth');
  const { notifications, unreadCount, markAllRead } = state;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return lockModalScroll({ preserveScrollbarGutter: true });
  }, []);

  const close = () => dialogRef.current?.close();

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      className="notification-dialog modal-panel"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="notification-panel">
        <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-6 sm:py-4">
          <h2 id={titleId} className="text-base font-semibold sm:text-lg">{t('notifications.title')}</h2>
          {unreadCount > 0 && (
            <span className="shrink-0 rounded-full bg-[var(--theme-accent-soft)] px-2 py-1 text-xs font-semibold text-[var(--theme-accent)] sm:px-2.5">
              {t('notifications.unread', { count: unreadCount })}
            </span>
          )}
          <button
            type="button"
            aria-label={t('notifications.close')}
            onClick={close}
            className="-mr-2 ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:pt-5">
          {notifications.length === 0 ? (
            <div className="flex min-h-52 flex-col items-center justify-center text-center">
              <span className="notification-symbol"><Inbox size={20} aria-hidden /></span>
              <h3 className="mt-3 text-sm font-semibold">{t('notifications.empty')}</h3>
              <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{t('notifications.emptyHint')}</p>
            </div>
          ) : (
            <>
              <div className="notification-intro">
                <span className="notification-symbol"><Bell size={18} aria-hidden /></span>
                <p className="text-sm font-semibold">{t('notifications.overview')}</p>
                <p className="text-xs leading-5 text-[var(--text-secondary)]">{t('notifications.readHint')}</p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1.5 rounded-full text-xs font-semibold text-[var(--theme-accent)] transition-colors hover:bg-[var(--theme-accent-soft)]"
                  >
                    <CheckCheck size={16} aria-hidden />
                    {t('notifications.markAllRead')}
                  </button>
                )}
              </div>
              <NotificationList {...state} />
            </>
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-4 border-t px-4 py-3 sm:px-6 sm:py-4">
          <p className="flex items-center gap-2 text-xs leading-5 text-[var(--text-secondary)]">
            <History size={15} className="shrink-0" aria-hidden />
            {t('notifications.historyHint')}
          </p>
          <button
            type="button"
            onClick={close}
            className="h-9 shrink-0 rounded-full bg-[var(--theme-accent)] px-4 text-sm font-semibold text-[var(--theme-accent-foreground)] transition hover:brightness-105 active:brightness-95"
          >
            {t('common:close')}
          </button>
        </footer>
      </div>
    </dialog>,
    document.body,
  );
}
