export type NotificationCategory = 'notice' | 'update' | 'maintenance';
export type NotificationStatus = 'draft' | 'published';

export interface SiteNotification {
  id: string;
  title: string;
  content: string;
  category: NotificationCategory;
  status: NotificationStatus;
  published_at?: string | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
  is_read?: boolean;
}

export interface NotificationInput {
  title: string;
  content: string;
  category: NotificationCategory;
  status: NotificationStatus;
  published_at?: string | null;
  expires_at?: string | null;
}
