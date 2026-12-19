import { Code2, Info, Tag } from 'lucide-react';
import { SettingsRow, SettingsSection } from '../SettingsSection';
import type { SettingsPreferences } from '../useSettingsPreferences';

export function AboutSection({ settings: { t } }: { settings: SettingsPreferences }) {
  return (
    <SettingsSection id="about" icon={Info} title={t('nav.about')} description={t('about.desc')}>
      <SettingsRow icon={Tag} title={t('about.version')} description={t('about.versionDesc')}>
        <span className="admin-pill is-blue font-mono">v1.0.0</span>
      </SettingsRow>
      <SettingsRow icon={Code2} title={t('about.techStack')} description={t('about.techStackDesc')}>
        <span className="admin-pill">React + Go</span>
      </SettingsRow>
    </SettingsSection>
  );
}
