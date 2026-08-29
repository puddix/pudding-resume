import type { SiteNotification } from '../types/notification';
import { api, publicRequest } from '../utils/api';

export function fetchPublishedNotifications(): Promise<SiteNotification[]> {
  return publicRequest<{ notifications: SiteNotification[] }>('/api/notifications')
    .then((result) => result.notifications ?? []);
}

export function markNotificationsRead(notificationIds: string[]): Promise<string[]> {
  return api.put<{ read_notification_ids: string[] }>('/api/notifications/read', {
    notification_ids: notificationIds,
  }).then((result) => result.read_notification_ids ?? []);
}
