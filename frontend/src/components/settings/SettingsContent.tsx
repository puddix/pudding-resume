import type { UserProfile } from '../../types/auth';
import { useSettingsPreferences } from './useSettingsPreferences';
import { PreferencesSection } from './sections/PreferencesSection';
import { StorageSection } from './sections/StorageSection';
import { AIServiceSection } from './sections/AIServiceSection';
import { ShortcutsSection } from './sections/ShortcutsSection';

export function SettingsContent({ isLoggedIn, profile }: { isLoggedIn: boolean; profile: UserProfile | null }) {
  const settings = useSettingsPreferences(isLoggedIn, profile);

  return (
    <>
      <PreferencesSection settings={settings} />
      <StorageSection settings={settings} />
      <AIServiceSection key={profile?.id} settings={settings} accountId={isLoggedIn ? profile?.id : undefined} />
      <ShortcutsSection settings={settings} />
    </>
  );
}
