import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { workspaceCardClass } from '../common/WorkspaceControls';
import type { SettingsSectionId } from './settingsNavigation';

interface SettingsSectionProps {
  id: SettingsSectionId;
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: ReactNode;
  children: ReactNode;
}

export function SettingsSection({ id, icon: Icon, title, description, badge, children }: SettingsSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`admin-list settings-card ${workspaceCardClass}`}>
      <header className="admin-record-heading">
        <span className="admin-record-icon" aria-hidden><Icon size={19} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id={`${id}-title`}>{title}</h2>
            {badge}
          </div>
          <p>{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

interface SettingsRowProps {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  children: ReactNode;
}

export function SettingsRow({ icon: Icon, title, description, children }: SettingsRowProps) {
  return (
    <div className="settings-row">
      <div className="settings-row-label">
        <Icon size={17} aria-hidden />
        <div className="min-w-0">
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
