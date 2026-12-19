import { Bell, CheckCheck, History, Inbox, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { fetchPublishedNotifications, markNotificationsRead } from '../../api/notifications';
import { useAuth } from '../../context/AuthContext';
import { lockModalScroll } from '../../utils/modalScrollLock';
import { NotificationContent } from './NotificationContent';
import type { SiteNotification } from '../../types/notification';

const READ_STORAGE_KEY = 'pudding:read-notifications';

function readStoredIds(): Set<string> {
  try {
    const value = JSON.parse(localStorage.getItem(READ_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeStoredIds(ids: Set<string>) {
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Server read receipts still work when browser storage is unavailable.
  }
}

function removeStoredIds(ids: string[]) {
  const storedIds = readStoredIds();
  ids.forEach((id) => storedIds.delete(id));
  writeStoredIds(storedIds);
}

export function NotificationCenter() {
  const { t } = useTranslation('auth');
  const { isLoggedIn } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<SiteNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(readStoredIds);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const entries = await fetchPublishedNotifications();
        if (!active) return;

        const storedIds = readStoredIds();
        if (!isLoggedIn) {
          setNotifications(entries);
          setReadIds(storedIds);
          return;
        }

        const serverReadIds = new Set(entries.filter((entry) => entry.is_read).map((entry) => entry.id));
        const mergedReadIds = new Set([...serverReadIds, ...storedIds]);
        const localIDsToSync = entries
          .filter((entry) => storedIds.has(entry.id) && !serverReadIds.has(entry.id))
          .map((entry) => entry.id);

        setNotifications(entries);
        setReadIds(mergedReadIds);
        if (localIDsToSync.length > 0) {
          void markNotificationsRead(localIDsToSync)
            .then((syncedIDs) => removeStoredIds(syncedIDs))
            .catch(() => undefined);
        }
      } catch {
        if (active) setNotifications([]);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [isLoggedIn]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return lockModalScroll({ preserveScrollbarGutter: true });
  }, [open]);

  const updateReadIds = (next: Set<string>, newlyReadIDs: string[]) => {
    setReadIds(next);
    if (!isLoggedIn) {
      writeStoredIds(next);
      return;
    }

    const pendingIDs = readStoredIds();
    newlyReadIDs.forEach((id) => pendingIDs.add(id));
    writeStoredIds(pendingIDs);
    void markNotificationsRead(newlyReadIDs)
      .then((syncedIDs) => removeStoredIds(syncedIDs))
      .catch(() => undefined);
  };

  const unreadCount = useMemo(
    () => notifications.reduce((count, item) => count + (readIds.has(item.id) ? 0 : 1), 0),
    [notifications, readIds],
  );

  const markRead = (id: string) => {
    if (readIds.has(id)) return;
    updateReadIds(new Set([...readIds, id]), [id]);
  };

  const markAllRead = () => {
    const unreadIDs = notifications.filter((item) => !readIds.has(item.id)).map((item) => item.id);
    if (unreadIDs.length === 0) return;
    updateReadIds(new Set([...readIds, ...unreadIDs]), unreadIDs);
  };
  const close = () => dialogRef.current?.close();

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
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[var(--bg-header)]"
          />
        )}
      </button>

      {open && createPortal(
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          aria-modal="true"
          className="notification-dialog"
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="notification-panel">
            <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-6 sm:py-4">
              <h2 id={titleId} className="text-base font-semibold sm:text-lg">{t('notifications.title')}</h2>
              {unreadCount > 0 && (
                <span className="shrink-0 rounded-full bg-[var(--theme-accent-soft)] px-2 py-1 text-xs font-medium text-[var(--theme-accent)] sm:px-2.5">
                  {t('notifications.unread', { count: unreadCount })}
                </span>
              )}
              <button
                type="button"
                aria-label={t('notifications.close')}
                onClick={close}
                className="-mr-2 ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <X size={18} aria-hidden />
              </button>
            </header>

            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:pt-5">
              {notifications.length === 0 ? (
                <div className="flex min-h-52 flex-col items-center justify-center text-center">
                  <span className="notification-symbol"><Inbox size={20} aria-hidden /></span>
                  <h3 className="mt-3 text-sm font-semibold">{t('notifications.empty')}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{t('notifications.emptyHint')}</p>
                </div>
              ) : (
                <>
                  <div className="notification-intro">
                    <span className="notification-symbol"><Bell size={18} aria-hidden /></span>
                    <p className="text-sm font-semibold">{t('notifications.overview')}</p>
                    <p className="text-xs leading-5 text-slate-500">{t('notifications.readHint')}</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-[var(--theme-accent)] transition-colors hover:bg-[var(--theme-accent-soft)]"
                      >
                        <CheckCheck size={16} aria-hidden />
                        {t('notifications.markAllRead')}
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {notifications.map((item) => (
                      <NotificationContent
                        key={item.id}
                        item={item}
                        isRead={readIds.has(item.id)}
                        onRead={() => markRead(item.id)}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            <footer className="flex shrink-0 items-center justify-between gap-4 border-t px-4 py-3 sm:px-6 sm:py-4">
              <p className="flex items-center gap-2 text-xs leading-5 text-slate-500">
                <History size={15} className="shrink-0" aria-hidden />
                {t('notifications.historyHint')}
              </p>
              <button
                type="button"
                onClick={close}
                className="h-9 shrink-0 rounded-lg bg-[var(--theme-accent)] px-4 text-sm font-medium text-[var(--theme-accent-foreground)] transition hover:brightness-105 active:brightness-95"
              >
                {t('common:close')}
              </button>
            </footer>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
