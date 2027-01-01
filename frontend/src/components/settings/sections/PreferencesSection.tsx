import { ArrowUpToLine, Braces, Clock, Cloud, Globe, Monitor, Moon, Palette, Settings, Sun } from 'lucide-react';
import { ListSelect, SegmentedControl } from '../../common/WorkspaceControls';
import { SettingsRow, SettingsSection } from '../SettingsSection';
import type { SettingsPreferences } from '../useSettingsPreferences';

export function PreferencesSection({ settings }: { settings: SettingsPreferences }) {
  const {
    t, isLoggedIn, autoSaveInterval, themeMode, language, exportJsonWithSettings,
    autoScrollSection, handleAutoScrollSectionToggle,
    handleIntervalChange, handleThemeModeChange, handleLanguageChange, handleExportJsonSettingsToggle,
  } = settings;

  return (
    <SettingsSection
      id="preferences"
      icon={Settings}
      title={t('preferences.title')}
      description={t('preferences.desc')}
      badge={
        <span className="admin-pill is-blue">
          {isLoggedIn ? <Cloud size={13} aria-hidden /> : <Monitor size={13} aria-hidden />}
          {t(isLoggedIn ? 'preferences.cloud' : 'preferences.local')}
        </span>
      }
    >
      <SettingsRow icon={Clock} title={t('preferences.autoSave')} description={t('preferences.autoSaveDesc')}>
        <ListSelect
          label={t('preferences.autoSave')}
          value={autoSaveInterval}
          onChange={handleIntervalChange}
          options={[
            [300, t('preferences.autoSave5m')],
            [120, t('preferences.autoSave2m')],
            [60, t('preferences.autoSave1m')],
            [30, t('preferences.autoSave30s')],
            [0, t('preferences.autoSaveOff')],
          ]}
        />
      </SettingsRow>

      <SettingsRow icon={Palette} title={t('preferences.themeMode')} description={t('preferences.themeModeDesc')}>
        <SegmentedControl
          label={t('preferences.themeMode')}
          value={themeMode}
          onChange={handleThemeModeChange}
          options={[
            ['light', t('preferences.themeLight'), Sun],
            ['dark', t('preferences.themeDark'), Moon],
            ['system', t('preferences.themeSystem'), Monitor],
          ]}
        />
      </SettingsRow>

      <SettingsRow icon={Globe} title={t('preferences.language')} description={t('preferences.languageDesc')}>
        <SegmentedControl
          label={t('preferences.language')}
          value={language}
          onChange={handleLanguageChange}
          options={[
            ['zh-CN', t('preferences.languageZh')],
            ['en-US', t('preferences.languageEn')],
          ]}
        />
      </SettingsRow>

      <SettingsRow icon={ArrowUpToLine} title={t('preferences.autoScrollSection')} description={t('preferences.autoScrollSectionDesc')}>
        <button
          type="button"
          role="switch"
          aria-label={t('preferences.autoScrollSection')}
          aria-checked={autoScrollSection}
          onClick={handleAutoScrollSectionToggle}
          className="settings-switch"
        >
          <span aria-hidden />
        </button>
      </SettingsRow>

      <SettingsRow icon={Braces} title={t('preferences.exportJson')} description={t('preferences.exportJsonDesc')}>
        <button
          type="button"
          role="switch"
          aria-label={t('preferences.exportJson')}
          aria-checked={exportJsonWithSettings}
          onClick={handleExportJsonSettingsToggle}
          className="settings-switch"
        >
          <span aria-hidden />
        </button>
      </SettingsRow>
    </SettingsSection>
  );
}
