import { Fragment } from 'react';
import { Command } from 'lucide-react';
import { SettingsSection } from '../SettingsSection';
import type { SettingsPreferences } from '../useSettingsPreferences';

export function ShortcutsSection({ settings: { t } }: { settings: SettingsPreferences }) {
  const shortcuts = [
    [t('shortcuts.saveResume'), '⌘ / Ctrl + S'],
    [t('shortcuts.undo'), '⌘ / Ctrl + Z'],
    [t('shortcuts.redo'), '⌘ / Ctrl + Shift + Z'],
    [t('shortcuts.exportPdf'), '⌘ / Ctrl + P'],
    [t('shortcuts.bold'), '⌘ / Ctrl + B'],
    [t('shortcuts.italic'), '⌘ / Ctrl + I'],
    [t('shortcuts.underline'), '⌘ / Ctrl + U'],
    [t('shortcuts.moveCanvas'), t('shortcuts.moveCanvasKey')],
    [t('shortcuts.closeOrCancel'), 'Esc'],
  ];

  return (
    <SettingsSection id="shortcuts" icon={Command} title={t('nav.shortcuts')} description={t('shortcuts.desc')}>
      <dl className="settings-shortcuts">
        {shortcuts.map(([description, keys]) => (
          <div key={keys}>
            <dt>{description}</dt>
            <dd>
              {keys.split(' + ').map((key, index) => (
                <Fragment key={key}>
                  {index > 0 && ' + '}
                  <kbd>{key}</kbd>
                </Fragment>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </SettingsSection>
  );
}
