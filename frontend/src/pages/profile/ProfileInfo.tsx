import { useTranslation } from 'react-i18next';
import type { LoginMethodsState } from './useLoginMethods';
import { Github, Fingerprint, CalendarDays, Clock3, Pencil } from 'lucide-react';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';
import type { UserProfile } from '../../types/auth';
import { AvatarSection } from './AvatarSection';

export function ProfileInfo({
  profile,
  methods,
  onManage,
  onAvatarUpdate,
  onEdit,
}: {
  profile: UserProfile;
  methods: LoginMethodsState;
  onManage: () => void;
  onAvatarUpdate: (profile: UserProfile) => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation('auth');

  return (
    <section
      aria-label={t('profile.personalInfo')}
      className={`admin-list col-span-full p-4 sm:p-6 ${workspaceCardClass}`}
    >
      <div className="profile-info">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <AvatarSection profile={profile} onAvatarUpdate={onAvatarUpdate} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="break-words text-lg font-semibold tracking-tight sm:text-xl">
                {profile.username}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {t('profile.active')}
              </span>
            </div>
            <p className="profile-email mt-1 text-[13px] text-[var(--list-muted)] sm:text-sm">
              {profile.email}
            </p>
            {methods.failed && (
              <div className="profile-signin-links">
                <button type="button" onClick={onManage}>{t('methods.manage')}</button>
              </div>
            )}
            {methods.ready && (
              <div className="profile-signin-links">
                {methods.githubEnabled && (
                  <button type="button" onClick={onManage} title={t('methods.manage')}>
                    <Github size={14} aria-hidden />
                    <span>{methods.github ? `@${methods.github.label}` : t('methods.link')}</span>
                  </button>
                )}
                {methods.passkeyEnabled && (
                  <button type="button" onClick={onManage} title={t('methods.manage')}>
                    <Fingerprint size={14} aria-hidden />
                    {methods.keys.length ? t('methods.keyCount', { count: methods.keys.length }) : t('methods.add')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <dl className="profile-dates tabular-nums">
          <div>
            <dt><CalendarDays size={15} aria-hidden />{t('profile.registeredAt')}</dt>
            <dd>{profile.created_at}</dd>
          </div>
          <div>
            <dt><Clock3 size={15} aria-hidden />{t('profile.lastLogin')}</dt>
            <dd>{profile.last_login_at || t('profile.noLoginRecord')}</dd>
          </div>
        </dl>

        <button
          type="button"
          className="profile-primary profile-edit"
          onClick={onEdit}
          aria-label={t('profile.editProfile')}
          title={t('profile.editProfile')}
        >
          <Pencil size={15} aria-hidden />
          <span>{t('profile.editProfile')}</span>
        </button>
      </div>
    </section>
  );
}
