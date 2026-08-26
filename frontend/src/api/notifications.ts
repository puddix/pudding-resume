import type { SiteNotification } from '../types/notification';
import { publicRequest } from '../utils/api';

export function fetchPublishedNotifications(): Promise<SiteNotification[]> {
  return publicRequest<{ notifications: SiteNotification[] }>('/api/notifications')
    .then((result) => result.notifications ?? []);
}
