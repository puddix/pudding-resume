import type { UserProfile } from '../../types/auth';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  setStorageMode,
  type LocalSettingsPayload,
} from '../../utils/localSettings';

// --- Module-level preference cache (read by non-React code like SaveSync) ---
let _autoSaveInterval = 120; // default 2 min
let _aiPolishEnabled = true;
let _aiServiceApiUrl = '';
let _aiServiceApiKey = '';
let _aiServiceModel = '';
// 本地存储偏好
let _localStoragePath = '';
// 导出偏好
let _exportJsonWithSettings = false;

/** Get the current auto-save interval (in seconds). Returns 0 if disabled. */
export function getAutoSaveInterval(): number {
  return _autoSaveInterval;
}

/** Get whether AI polish is currently enabled. */
export function isAiPolishEnabled(): boolean {
  return _aiPolishEnabled;
}

/** Get the user-configured AI service API URL. */
export function getAiServiceApiUrl(): string {
  return _aiServiceApiUrl;
}

/** Get the user-configured AI service API Key (for guest-mode fallback). */
export function getAiServiceApiKey(): string {
  return _aiServiceApiKey;
}

/** Get the user-configured AI model name (for guest-mode fallback). */
export function getAiServiceModel(): string {
  return _aiServiceModel;
}

/** Get whether local file storage is enabled (i.e. a directory path has been selected).
 * Priority: backend profile cache → LocalStorageButton key → Settings page key. */
export function isLocalStorageEnabled(): boolean {
  if (_localStoragePath) return true;
  try {
    // 1) LocalStorageButton 工具栏存储的路径
    const path = localStorage.getItem('pudding_local_storage_path');
    if (path) return true;
    // 2) Settings 设置页面存储的路径（pudding_resume_settings JSON 对象中）
    const raw = localStorage.getItem('pudding_resume_settings');
    if (raw) {
      const settings = JSON.parse(raw);
      if (settings?.local_storage_path) return true;
    }
    return false;
  } catch { return false; }
}

/** Get the local storage directory path (display name).
 * Same fallback chain as isLocalStorageEnabled. */
export function getLocalStoragePath(): string {
  if (_localStoragePath) return _localStoragePath;
  try {
    const path = localStorage.getItem('pudding_local_storage_path');
    if (path) return path;
    const raw = localStorage.getItem('pudding_resume_settings');
    if (raw) {
      const settings = JSON.parse(raw);
      if (settings?.local_storage_path) return settings.local_storage_path;
    }
    return '';
  } catch { return ''; }
}

/** Get whether JSON export should include settings. */
export function isExportJsonWithSettingsEnabled(): boolean {
  return _exportJsonWithSettings;
}

const DEVICE_SETTING_KEYS = [
  'ai_service_api_key',
  'local_storage_path',
] as const satisfies ReadonlyArray<keyof LocalSettingsPayload>;

const PORTABLE_SETTING_KEYS = [
  'theme_mode',
  'auto_save_interval',
  'ai_polish_enabled',
  'language',
  'ai_service_api_url',
  'ai_service_model',
  'auto_scroll_section',
  'export_json_with_settings',
] as const satisfies ReadonlyArray<keyof LocalSettingsPayload>;

const mergeMarkerKey = (userID: string) => `pudding_preferences_merged_${userID}`;

function hasMergedForUser(userID: string): boolean {
  try { return localStorage.getItem(mergeMarkerKey(userID)) === '1'; } catch { return false; }
}

export function markPreferencesMerged(userID: string): void {
  try { localStorage.setItem(mergeMarkerKey(userID), '1'); } catch { /* ignore */ }
}

export interface PreferenceMergeResult {
  profile: UserProfile;
  cloudUpdates: Record<string, unknown>;
}

/** Merge by field ownership without presenting a whole-document choice. */
export function syncPreferences(profile: UserProfile): PreferenceMergeResult {
  const local = loadSettings();
  const merged: Record<string, unknown> = { ...profile };
  const cloudUpdates: Record<string, unknown> = {};

  if (local) {
    for (const key of DEVICE_SETTING_KEYS) merged[key] = local[key];

    if (!hasMergedForUser(profile.id)) {
      for (const key of PORTABLE_SETTING_KEYS) {
        // Non-default values represent explicit guest customization. Defaults
        // do not replace existing account preferences on a new browser.
        if (JSON.stringify(local[key]) !== JSON.stringify(DEFAULT_SETTINGS[key])) {
          merged[key] = local[key];
          cloudUpdates[key] = local[key];
        }
      }
    }
  }

  // API secrets are local-only and are never hydrated from the server.
  merged.ai_service_api_key = local?.ai_service_api_key ?? '';
  setStorageMode('cloud');

  _autoSaveInterval = (merged.auto_save_interval as number | undefined) ?? 120;
  _aiPolishEnabled = (merged.ai_polish_enabled as boolean | undefined) ?? false;
  _aiServiceApiUrl = (merged.ai_service_api_url as string | undefined) ?? '';
  _aiServiceApiKey = (merged.ai_service_api_key as string | undefined) ?? '';
  _aiServiceModel = (merged.ai_service_model as string | undefined) ?? '';
  _localStoragePath = (merged.local_storage_path as string | undefined) ?? '';
  _exportJsonWithSettings = (merged.export_json_with_settings as boolean | undefined) ?? false;

  saveSettings(merged as unknown as Partial<LocalSettingsPayload>);
  return { profile: merged as unknown as UserProfile, cloudUpdates };
}
