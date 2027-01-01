export type ThemeMode = 'light' | 'dark' | 'system';
export type SupportedLanguage = 'zh-CN' | 'en-US';

/** 本地可持久化的设置字段（不含用户身份信息） */
export interface LocalSettingsPayload {
  auto_save_interval: number;
  ai_polish_enabled: boolean;
  theme_mode: ThemeMode;
  language: SupportedLanguage;
  ai_service_api_url: string;
  ai_service_api_key: string;
  ai_service_model: string;
  local_storage_path: string;
  auto_scroll_section: boolean;
  export_json_with_settings: boolean;
}

/** 默认设置值（与后端 UserPreference 默认值保持一致） */
export const DEFAULT_SETTINGS: LocalSettingsPayload = {
  auto_save_interval: 120,
  ai_polish_enabled: false,
  theme_mode: 'system',
  language: 'zh-CN',
  ai_service_api_url: '',
  ai_service_api_key: '',
  ai_service_model: '',
  local_storage_path: '',
  auto_scroll_section: true,
  export_json_with_settings: false,
};

export function normalizeThemeMode(value: unknown): ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

export function normalizeLanguage(value: unknown): SupportedLanguage {
  return value === 'zh-CN' || value === 'en-US' ? value : 'zh-CN';
}

// ── Load / Save / Clear ──

