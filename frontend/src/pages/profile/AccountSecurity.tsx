import { CalendarDays, Clock3, KeyRound, Mail, ShieldCheck, UserRoundX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';
import type { UserProfile } from '../../types/auth';
import type { LoginMethodsState } from './useLoginMethods';
import { LoginMethods } from './LoginMethods';
import { ChangePasswordForm } from './ChangePasswordForm';

const panel = `admin-list profile-panel ${workspaceCardClass}`;

export function AccountSecurity({
  profile,
  methods,
  onPasswordChanged,
  onDeactivate,
}: {
  profile: UserProfile;
  methods: LoginMethodsState;
  onPasswordChanged: () => Promise<void>;
  onDeactivate: () => void;
}) {
  const { t } = useTranslation('auth');

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
      <LoginMethods methods={methods} hasPassword={profile.has_password !== false} />
      <section aria-labelledby="change-password-title" className={panel}>
        <header className="admin-record-heading">
          <span className="admin-record-icon" aria-hidden><KeyRound size={19} /></span>
          <h2 id="change-password-title">{t(profile.has_password === false ? 'methods.setPassword' : 'profile.changePasswordTitle')}</h2>
        </header>
        <ChangePasswordForm initial={profile.has_password === false} onSuccess={onPasswordChanged} />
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

        <section aria-labelledby="deactivate-title" className={panel}>
          <div className="profile-account-action profile-deactivate">
            <span className="admin-record-icon" aria-hidden><UserRoundX size={19} /></span>
            <div>
              <h2 id="deactivate-title">{t('profile.deactivateAccount')}</h2>
              <p id="deactivate-hint">{t('profile.deactivateDescription')}</p>
            </div>
            <button type="button" className="admin-list-control" disabled={profile.has_password === false} onClick={onDeactivate}
              aria-haspopup="dialog" aria-describedby="deactivate-hint">
              {t('profile.deactivateAccount')}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
