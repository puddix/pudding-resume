import { CalendarDays, Clock3, KeyRound, LogOut, Mail, ShieldCheck, UserRoundX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';
import type { UserProfile } from '../../types/auth';
import { ChangePasswordForm } from './ChangePasswordForm';

const panel = `admin-list profile-panel ${workspaceCardClass}`;

export function AccountSecurity({
  profile,
  onPasswordChanged,
  onLogout,
  onDeactivate,
}: {
  profile: UserProfile;
  onPasswordChanged: () => Promise<void>;
  onLogout: () => void;
  onDeactivate: () => void;
}) {
  const { t } = useTranslation('auth');

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
      <section aria-labelledby="change-password-title" className={panel}>
        <header className="admin-record-heading">
          <span className="admin-record-icon" aria-hidden><KeyRound size={19} /></span>
          <h2 id="change-password-title">{t('profile.changePasswordTitle')}</h2>
        </header>
        <ChangePasswordForm onSuccess={onPasswordChanged} />
      </section>

      <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-rows-[1fr_auto]">
        <section aria-labelledby="account-info-title" className={panel}>
          <header className="admin-record-heading">
            <span className="admin-record-icon !text-teal-600 dark:!text-teal-400" aria-hidden>
              <ShieldCheck size={20} />
            </span>
            <h2 id="account-info-title">{t('profile.accountInfo')}</h2>
          </header>
          <dl className="profile-account-details">
            <div>
              <dt><Mail size={16} aria-hidden />{t('profile.email')}</dt>
              <dd className="profile-email">{profile.email}</dd>
            </div>
            <div>
              <dt><CalendarDays size={16} aria-hidden />{t('profile.registeredAt')}</dt>
              <dd>{profile.created_at}</dd>
            </div>
            <div>
              <dt><Clock3 size={16} aria-hidden />{t('profile.lastLogin')}</dt>
              <dd>{profile.last_login_at || t('profile.noLoginRecord')}</dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="logout-title" className={panel}>
          <div className="profile-account-action">
            <span className="admin-record-icon !text-slate-500 dark:!text-slate-400" aria-hidden>
              <LogOut size={19} />
            </span>
            <div>
              <h2 id="logout-title">{t('logout')}</h2>
              <p id="logout-hint">{t('profile.logoutHint')}</p>
            </div>
            <button type="button" className="admin-list-control" onClick={onLogout}
              aria-haspopup="dialog" aria-describedby="logout-hint">
              {t('logout')}
            </button>
          </div>
        </section>
      </div>

      <section aria-labelledby="deactivate-title" className={`${panel} col-span-full`}>
        <div className="profile-account-action profile-deactivate">
          <span className="admin-record-icon" aria-hidden><UserRoundX size={19} /></span>
          <div>
            <h2 id="deactivate-title">{t('profile.deactivateAccount')}</h2>
            <p id="deactivate-hint">{t('profile.deactivateDescription')}</p>
          </div>
          <button type="button" className="admin-list-control" onClick={onDeactivate}
            aria-haspopup="dialog" aria-describedby="deactivate-hint">
            {t('profile.deactivateAccount')}
          </button>
        </div>
      </section>
    </div>
  );
}
