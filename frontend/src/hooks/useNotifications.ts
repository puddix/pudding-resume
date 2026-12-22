import { useEffect, useMemo, useState } from 'react';
import { fetchPublishedNotifications, markNotificationsRead } from '../api/notifications';
import { useAuth } from '../context/AuthContext';
import type { SiteNotification } from '../types/notification';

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

export function useNotifications(enabled = true) {
  const { isLoggedIn } = useAuth();
  const [notifications, setNotifications] = useState<SiteNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(readStoredIds);
  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled, isLoggedIn]);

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

  return { notifications, unreadCount, readIds, markRead, markAllRead };
}
