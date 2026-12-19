import { api, publicRequest } from '../utils/api';

export interface FontSettings {
  font_cdn_base_url: string;
}

export function fetchFontSettings(): Promise<FontSettings> {
  return publicRequest<FontSettings>('/api/font-config');
}

export function updateFontSettings(font_cdn_base_url: string): Promise<FontSettings> {
  return api.put<FontSettings>('/api/admin/font-config', { font_cdn_base_url });
}
