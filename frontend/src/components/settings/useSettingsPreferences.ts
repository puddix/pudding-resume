import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../common/Toast';
import { api } from '../../utils/api';
import { loadSettings, saveSettings, normalizeThemeMode, normalizeLanguage, type ThemeMode, type SupportedLanguage, type LocalSettingsPayload } from '../../utils/localSettings';
import i18n from '../../utils/i18n';
import { useTranslation } from 'react-i18next';
import { applyThemeMode, saveThemeMode } from '../../utils/themeMode';
import type { UserProfile } from '../../types/auth';
import { getInitialSettings } from './settingsConstants';
import { useAISettings } from './preferences/useAISettings';
import { useLocalStorageSettings } from './preferences/useLocalStorageSettings';

export function useSettingsPreferences(isLoggedIn: boolean, profile: UserProfile | null) {
  const { showToast } = useToast();
  const { setProfile } = useAuth();
  const { t } = useTranslation('settings');
  // ── 确定初始设置来源 ──
  const initialSettings = getInitialSettings(profile, isLoggedIn);

  // ── 存储模式状态 ──
  const storageMode: 'local' | 'cloud' = isLoggedIn ? 'cloud' : 'local';

  const saveToCloud = useCallback(
    async (changes: Record<string, unknown>) => {
      try {
        const cloudChanges = { ...changes };
        delete cloudChanges.ai_service_api_key;
        if (Object.keys(cloudChanges).length === 0) {
          saveSettings(changes as Partial<LocalSettingsPayload>);
          return;
        }
        await api.put('/api/user/preferences', cloudChanges);
        if (profile && setProfile) {
          setProfile({ ...profile, ...cloudChanges } as UserProfile);
        }
        // 双写 localStorage，保持本地与云端一致，避免页面刷新闪烁
        saveSettings(changes as Partial<LocalSettingsPayload>);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : t('common:saveFailed');
        showToast(message, 'error');
        throw err;
      }
    },
    [profile, showToast, setProfile, t],
  );

  const [autoSaveInterval, setAutoSaveInterval] = useState(initialSettings.auto_save_interval);
  const [aiPolishEnabled, setAiPolishEnabled] = useState(initialSettings.ai_polish_enabled);
  const [themeMode, setThemeMode] = useState<ThemeMode>(initialSettings.theme_mode);
  const [language, setLanguage] = useState<SupportedLanguage>(normalizeLanguage(initialSettings.language));
  const [autoScrollSection, setAutoScrollSection] = useState(initialSettings.auto_scroll_section);
  const [exportJsonWithSettings, setExportJsonWithSettings] = useState(initialSettings.export_json_with_settings);
  const saveFailureHandlerRef = useRef<() => void>(() => undefined);

  // Sync when profile reloads externally (only in cloud mode)
  useEffect(() => {
    if (!profile || storageMode !== 'cloud') return;
    setAutoSaveInterval(profile.auto_save_interval ?? 120);
    setAiPolishEnabled(profile.ai_polish_enabled ?? false);
    setLanguage(normalizeLanguage(profile.language));
    setAutoScrollSection(profile.auto_scroll_section ?? true);
    setExportJsonWithSettings(profile.export_json_with_settings ?? false);
  }, [profile, storageMode]);

  const savePreferences = useCallback(
    async (interval: number, polish: boolean, apiUrl?: string, apiKey?: string, model?: string) => {
      try {
        const body: Record<string, unknown> = {
          auto_save_interval: interval,
          ai_polish_enabled: polish,
        };
        if (apiUrl !== undefined) body.ai_service_api_url = apiUrl;
        if (apiKey !== undefined) body.ai_service_api_key = apiKey;
        if (model !== undefined) body.ai_service_model = model;

        if (storageMode === 'local') {
          // 本地模式：写入 localStorage
          saveSettings(body as Partial<LocalSettingsPayload>);
        } else {
          // 云端模式：调用 API
          await saveToCloud(body);
        }
      } catch {
        // Revert on failure
        setAutoSaveInterval(initialSettings.auto_save_interval);
        setAiPolishEnabled(initialSettings.ai_polish_enabled);
        saveFailureHandlerRef.current();
      }
    },
    [storageMode, initialSettings, saveToCloud],
  );

  const handleIntervalChange = (value: number) => {
    setAutoSaveInterval(value);
    void savePreferences(value, aiPolishEnabled);
  };

  const handleThemeModeChange = async (mode: ThemeMode) => {
    const next = normalizeThemeMode(mode);
    if (next === themeMode) return;

    const previous = themeMode;
    setThemeMode(next);
    saveThemeMode(next);
    applyThemeMode(next, { transition: true });

    if (!isLoggedIn) return;
    try {
      await saveToCloud({ theme_mode: next });
    } catch {
      setThemeMode(previous);
      saveThemeMode(previous);
      applyThemeMode(previous, { transition: true });
    }
  };

  const handleLanguageChange = async (lang: SupportedLanguage) => {
    const next = normalizeLanguage(lang);
    if (next === language) return;

    const previous = language;
    setLanguage(next);
    i18n.changeLanguage(next);

    try {
      if (storageMode === 'local' || !isLoggedIn) {
        saveSettings({ language: next });
      } else {
        await saveToCloud({ language: next });
      }
    } catch {
      setLanguage(previous);
      i18n.changeLanguage(previous);
    }
  };

  const handleAutoScrollSectionToggle = async () => {
    const changes = { auto_scroll_section: !autoScrollSection };
    setAutoScrollSection(changes.auto_scroll_section);
    try {
      if (storageMode === 'local') saveSettings(changes);
      else await saveToCloud(changes);
    } catch {
      setAutoScrollSection(autoScrollSection);
    }
  };

  const handleExportJsonSettingsToggle = async () => {
    const next = !exportJsonWithSettings;
    setExportJsonWithSettings(next);
    try {
      if (storageMode === 'local') {
        saveSettings({ export_json_with_settings: next });
      } else {
        await saveToCloud({ export_json_with_settings: next });
      }
    } catch {
      setExportJsonWithSettings(!next);
    }
  };

  const { resetAISettings, ...aiSettings } = useAISettings({
    initialSettings, autoSaveInterval, aiPolishEnabled, savePreferences, storageMode, profile, showToast, t,
  });
  const localStorageSettings = useLocalStorageSettings({ initialSettings, profile, showToast, t });
  saveFailureHandlerRef.current = resetAISettings;

  // Sync theme mode and language when another settings surface changes them.
  useEffect(() => {
    const syncSettings = () => {
      const latest = loadSettings();
      if (latest?.theme_mode) {
        setThemeMode(normalizeThemeMode(latest.theme_mode));
      }
      if (latest?.language) {
        setLanguage(normalizeLanguage(latest.language));
      }
    };
    window.addEventListener('pudding:settings-changed', syncSettings);
    return () => {
      window.removeEventListener('pudding:settings-changed', syncSettings);
    };
  }, []);

  return {
    isLoggedIn,
    handleIntervalChange,
    handleThemeModeChange,
    handleLanguageChange,
    autoScrollSection,
    handleAutoScrollSectionToggle,
    handleExportJsonSettingsToggle,
    autoSaveInterval,
    themeMode,
    language,
    exportJsonWithSettings,
    ...aiSettings,
    ...localStorageSettings,
    showToast,
    t,
  };
}

export type SettingsPreferences = ReturnType<typeof useSettingsPreferences>;
