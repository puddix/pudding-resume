import type { UserProfile } from '../../types/auth';
import { DEFAULT_SETTINGS, normalizeLanguage, type LocalSettingsPayload } from './model';
import { loadSettings } from './persistence';

/** 将 UserProfile 转换为 LocalSettingsPayload 格式 */
export function profileToSettingsPayload(profile: UserProfile): LocalSettingsPayload {
  return {
    auto_save_interval: profile.auto_save_interval ?? 120,
    ai_polish_enabled: profile.ai_polish_enabled ?? false,
    theme_mode: loadSettings()?.theme_mode ?? DEFAULT_SETTINGS.theme_mode,
    language: normalizeLanguage(profile.language),
    ai_service_api_url: profile.ai_service_api_url ?? '',
    ai_service_api_key: loadSettings()?.ai_service_api_key ?? '',
    ai_service_model: profile.ai_service_model ?? '',
    local_storage_path: profile.local_storage_path ?? '',
    auto_scroll_section: profile.auto_scroll_section ?? true,
    export_json_with_settings: profile.export_json_with_settings ?? false,
  };
}

/** Compare local settings with cloud profile and return changed field identifiers. */
export function compareWithProfile(
  local: LocalSettingsPayload,
  profile: UserProfile,
): string[] {
  const cloud = profileToSettingsPayload(profile);
  const diffs: string[] = [];

  // The current caller only checks whether differences exist; keep these
  // as stable field identifiers instead of UI copy.
  const fieldLabels: Record<string, string> = {
    auto_save_interval: 'autoSaveInterval',
    ai_polish_enabled: 'aiPolishEnabled',
    language: 'language',
    ai_service_api_url: 'aiApiUrl',
    ai_service_api_key: 'AI API Key',
    ai_service_model: 'aiModelName',
    local_storage_path: 'localStoragePath',
    auto_scroll_section: 'autoScrollSection',
    export_json_with_settings: 'exportJsonWithSettings',
  };

  for (const key of Object.keys(local) as Array<keyof LocalSettingsPayload>) {
    if (key === 'theme_mode') continue;

    const localVal = local[key as keyof LocalSettingsPayload];
    const cloudVal = cloud[key as keyof LocalSettingsPayload];
    if (JSON.stringify(localVal) !== JSON.stringify(cloudVal)) {
      diffs.push(fieldLabels[key as string] || key);
    }
  }

  return diffs;
}
