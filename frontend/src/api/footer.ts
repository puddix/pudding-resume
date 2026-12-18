import { defaultFooterSettings, type FooterSettings } from '../config/siteSettings';
import { api, publicRequest } from '../utils/api';

export async function fetchFooterSettings(): Promise<FooterSettings> {
  const { footer } = await publicRequest<{ footer: FooterSettings | null }>('/api/footer');
  if (footer === null) return defaultFooterSettings;
  if (!Array.isArray(footer?.explore_links)) throw new Error();
  return footer;
}

export async function updateFooterSettings(settings: FooterSettings): Promise<FooterSettings> {
  const { footer } = await api.put<{ footer: FooterSettings }>('/api/admin/footer', settings);
  return footer;
}
