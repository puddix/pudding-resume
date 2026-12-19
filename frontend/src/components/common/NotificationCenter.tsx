import { Bell, Check, Inbox, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { fetchPublishedNotifications, markNotificationsRead } from '../../api/notifications';
import { useAuth } from '../../context/AuthContext';
import { NotificationContent } from './NotificationContent';
import type { SiteNotification } from '../../types/notification';
import { getNotificationPanelPosition } from './notificationPosition';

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
  const { t, i18n } = useTranslation('auth');
  const { isLoggedIn } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<SiteNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(readStoredIds);
  const [panelPosition, setPanelPosition] = useState({ left: 12, top: 68 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const updatePanelPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const viewportWidth = window.innerWidth;
    const panelWidth = Math.min(390, viewportWidth - 24);
    setPanelPosition(getNotificationPanelPosition(trigger.getBoundingClientRect(), {
      panelWidth,
      viewportWidth,
    }));
  }, []);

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

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const node = event.target as Node;
      if (!panelRef.current?.contains(node) && !triggerRef.current?.contains(node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePanelPosition();
    window.addEventListener('resize', updatePanelPosition);
    window.addEventListener('scroll', updatePanelPosition, true);
    window.visualViewport?.addEventListener('resize', updatePanelPosition);
    window.visualViewport?.addEventListener('scroll', updatePanelPosition);
    return () => {
      window.removeEventListener('resize', updatePanelPosition);
      window.removeEventListener('scroll', updatePanelPosition, true);
      window.visualViewport?.removeEventListener('resize', updatePanelPosition);
      window.visualViewport?.removeEventListener('scroll', updatePanelPosition);
    };
  }, [open, updatePanelPosition]);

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
  const locale = i18n.resolvedLanguage || i18n.language || 'zh-CN';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('notifications.title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          updatePanelPosition();
          setOpen(true);
        }}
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
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t('notifications.title')}
          style={{
            left: panelPosition.left,
            top: panelPosition.top,
            maxHeight: `min(620px, calc(100vh - ${panelPosition.top + 12}px))`,
          }}
          className="fixed z-[80] flex w-[calc(100vw-24px)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/10 animate-in fade-in slide-in-from-top-2 duration-200 dark:border-white/10 dark:bg-slate-900 dark:shadow-black/35"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/10">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('notifications.title')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('notifications.unread', { count: unreadCount })}</p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button type="button" onClick={markAllRead} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--theme-accent)] hover:bg-[var(--theme-accent-soft)]">
                  <Check className="h-3.5 w-3.5" />{t('notifications.markAllRead')}
                </button>
              )}
              <button type="button" aria-label={t('notifications.close')} onClick={() => setOpen(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="min-h-[240px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center px-8 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]"><Inbox className="h-6 w-6" /></div>
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t('notifications.empty')}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-400">{t('notifications.emptyHint')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {notifications.map((item) => {
                  const isRead = readIds.has(item.id);
                  return (
                    <button key={item.id} type="button" onClick={() => markRead(item.id)} className={`flex w-full gap-3.5 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.04] ${isRead ? 'opacity-70' : ''}`}>
                      <NotificationContent item={item} isRead={isRead} locale={locale} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
