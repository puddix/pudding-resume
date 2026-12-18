import { api, getAuthToken, handleUnauthorized } from '../utils/api';
import type {
  DashboardData,
  AdminUserQuery,
  AdminUserListResponse,
  UpdateUserQuotaRequest,
  AdminTemplateInput,
  AdminTemplateImportInput,
  AdminTemplateItem,
  AdminTemplateListResponse,
  AdminCategory,
  AdminCategoryInput,
  AdminLogResponse,
} from '../types/admin';
import type { NotificationInput, SiteNotification } from '../types/notification';

// --- Dashboard ---
type DashboardPayload = Omit<DashboardData, 'model_usage' | 'daily_new_users' | 'daily_tokens'> & {
  model_usage?: DashboardData['model_usage'] | null;
  daily_new_users?: DashboardData['daily_new_users'] | null;
  daily_tokens?: DashboardData['daily_tokens'] | null;
};

export function normalizeDashboardData(data: DashboardPayload): DashboardData {
  return {
    ...data,
    model_usage: data.model_usage ?? [],
    daily_new_users: data.daily_new_users ?? [],
    daily_tokens: data.daily_tokens ?? [],
  };
}

export function fetchDashboard(): Promise<DashboardData> {
  return api.get<DashboardPayload>('/api/admin/dashboard').then(normalizeDashboardData);
}

// --- Backend logs ---
export function fetchAdminLogs(params: {
  limit?: number; after?: number; level?: string; source?: string; query?: string;
}): Promise<AdminLogResponse> {
  const sp = new URLSearchParams();
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.after) sp.set('after', String(params.after));
  if (params.level) sp.set('level', params.level);
  if (params.source) sp.set('source', params.source);
  if (params.query) sp.set('query', params.query);
  const qs = sp.toString();
  return api.get(`/api/admin/logs${qs ? `?${qs}` : ''}`);
}

export async function downloadAdminLogs(params: {
  level?: string; source?: string; query?: string;
}): Promise<Blob> {
  const sp = new URLSearchParams();
  if (params.level) sp.set('level', params.level);
  if (params.source) sp.set('source', params.source);
  if (params.query) sp.set('query', params.query);
  const qs = sp.toString();
  const token = getAuthToken();
  const apiBase = import.meta.env.VITE_API_BASE || '';
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api/admin/logs/download${qs ? `?${qs}` : ''}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error();
  }

  if (response.status === 401) {
    handleUnauthorized();
    throw new Error();
  }
  if (!response.ok) {
    let message = '';
    try {
      const body = await response.json() as { message?: string };
      message = body.message ?? '';
    } catch {
      // Fall back to the localized UI message below.
    }
    throw new Error(message);
  }
  return response.blob();
}

// --- Users ---
export function fetchUsers(params: AdminUserQuery): Promise<AdminUserListResponse> {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.size) sp.set('size', String(params.size));
  if (params.search) sp.set('search', params.search);
  if (params.status) sp.set('status', params.status);
  if (params.role) sp.set('role', params.role);
  if (params.sort) sp.set('sort', params.sort);
  if (params.direction) sp.set('direction', params.direction);
  const qs = sp.toString();
  return api.get(`/api/admin/users${qs ? '?' + qs : ''}`);
}

export function updateUserQuota(id: string, data: UpdateUserQuotaRequest): Promise<{ message: string }> {
  return api.put(`/api/admin/users/${id}/quota`, data);
}

export function resetUserPassword(id: string, newPassword: string): Promise<{ message: string }> {
  return api.put(`/api/admin/users/${id}/reset-password`, { new_password: newPassword });
}

export function deleteUser(id: string): Promise<{ message: string }> {
  return api.del(`/api/admin/users/${id}`);
}

export function restoreUser(id: string): Promise<{ message: string }> {
  return api.post(`/api/admin/users/${id}/restore`, {});
}

export function permanentlyDeleteUser(id: string): Promise<{ message: string }> {
  return api.del(`/api/admin/users/${id}/permanent`);
}

// --- Resume templates ---
export function fetchAdminTemplates(params: {
  page?: number; size?: number; search?: string; status?: string;
}): Promise<AdminTemplateListResponse> {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.size) sp.set('size', String(params.size));
  if (params.search) sp.set('search', params.search);
  if (params.status) sp.set('status', params.status);
  const qs = sp.toString();
  return api.get(`/api/admin/templates${qs ? `?${qs}` : ''}`);
}

export function createAdminTemplate(data: AdminTemplateInput): Promise<{ template: AdminTemplateItem }> {
  return api.post('/api/admin/templates', data);
}

export function importAdminTemplates(templates: AdminTemplateImportInput[]): Promise<{ message: string; count: number }> {
  return api.post('/api/admin/templates/import', { templates });
}

export function updateAdminTemplate(id: string, data: AdminTemplateInput): Promise<{ template: AdminTemplateItem }> {
  return api.put(`/api/admin/templates/${id}`, data);
}

export function deleteAdminTemplate(id: string): Promise<{ message: string }> {
  return api.del(`/api/admin/templates/${id}`);
}

export function batchDeleteAdminTemplates(ids: string[]): Promise<{ count: number }> {
  return api.post('/api/admin/templates/batch-delete', { ids });
}

export function publishAllAdminTemplateDrafts(): Promise<{ count: number }> {
  return api.post('/api/admin/templates/publish-all', {});
}

// --- Site notifications ---
export function fetchAdminNotifications(): Promise<SiteNotification[]> {
  return api.get<{ notifications: SiteNotification[] }>('/api/admin/notifications')
    .then((result) => result.notifications ?? []);
}

export function createAdminNotification(data: NotificationInput): Promise<{ notification: SiteNotification }> {
  return api.post('/api/admin/notifications', data);
}

export function updateAdminNotification(id: string, data: NotificationInput): Promise<{ notification: SiteNotification }> {
  return api.put(`/api/admin/notifications/${id}`, data);
}

export function publishAdminNotification(id: string): Promise<{ notification: SiteNotification }> {
  return api.put(`/api/admin/notifications/${id}/publish`, {});
}

export function unpublishAdminNotification(id: string): Promise<{ message: string }> {
  return api.put(`/api/admin/notifications/${id}/unpublish`, {});
}

export function deleteAdminNotification(id: string): Promise<{ message: string }> {
  return api.del(`/api/admin/notifications/${id}`);
}

export function fetchAdminTemplateCategories(): Promise<AdminCategory[]> {
  return api.get<{ categories: AdminCategory[] }>('/api/admin/template-categories')
    .then((result) => result.categories ?? []);
}

export function createAdminTemplateCategory(data: AdminCategoryInput): Promise<{ category: AdminCategory }> {
  return api.post('/api/admin/template-categories', data);
}

export function updateAdminTemplateCategory(id: string, data: AdminCategoryInput): Promise<{ category: AdminCategory }> {
  return api.put(`/api/admin/template-categories/${id}`, data);
}

export function deleteAdminTemplateCategory(id: string): Promise<{ message: string }> {
  return api.del(`/api/admin/template-categories/${id}`);
}

export function fetchAdminThemeCategories(): Promise<AdminCategory[]> {
  return api.get<{ categories: AdminCategory[] }>('/api/admin/theme-categories')
    .then((result) => result.categories ?? []);
}
