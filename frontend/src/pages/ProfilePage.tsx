import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { ModalActions, StandardModal } from '../components/common/StandardModal';
import { FloatingHeader } from '../components/common/FloatingHeader';
import { PageHeading } from '../components/common/PageHeading';
import { buildAuthPath } from '../utils/authNavigation';
import { normalizeLanguage } from '../utils/localSettings';

import { EditProfileModal } from './profile/EditProfileModal';
import { QuotaPanel } from './profile/QuotaPanel';
import { ResumeActivityHeatmap } from './profile/ResumeActivityHeatmap';
import { ProfileInfo } from './profile/ProfileInfo';
import { AccountSecurity } from './profile/AccountSecurity';
import { DeactivateAccountModal } from './profile/DeactivateAccountModal';

const tabs = [
  { id: 'overview', icon: UserRound },
  { id: 'security', icon: ShieldCheck },
] as const;

export default function ProfilePage() {
  const navigate = useNavigate();
  const { isLoggedIn, profile, profileLoading, sessionLoading, setProfile, refreshProfile, logout } = useAuth();
  const { showToast } = useToast();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const { t, i18n } = useTranslation('auth');
  const [tab, setTab] = useState<typeof tabs[number]['id']>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const endingSession = useRef(false);

  const endSession = async (reason: 'password' | 'logout' | 'deactivate') => {
    // Auth state can update before the router commits the intentional redirect.
    endingSession.current = true;
    try {
      await logout();
    } catch (error) {
      endingSession.current = false;
      throw error;
    }
    if (reason === 'password') {
      showToast(t('profile.passwordChangeSuccess'), 'success');
      navigate(buildAuthPath(normalizeLanguage(i18n.language), 'login'), { replace: true });
      return;
    }
    if (reason === 'logout') showToast(t('logoutSuccess'), 'info');
    navigate('/', { replace: true });
  };

  // Auth guard: redirect to home if not logged in
  useEffect(() => {
    if (!sessionLoading && !isLoggedIn && !endingSession.current) {
      showToast(t('profile.pleaseLogin'), 'error');
      navigate('/', { replace: true });
    }
  }, [isLoggedIn, navigate, sessionLoading, showToast, t]);

  // Wait for silent session restore before deciding whether the user is logged in.
  if (sessionLoading || !isLoggedIn) {
    return null;
  }

  return (
    <div className="app-layout bg-[var(--bg-page)] text-[var(--text-primary)]">
      <FloatingHeader />

      <main className="pb-12">
        <div className="app-content page-content" data-global-toolbar-content>
          <PageHeading title={t('profile.title')} description={t('profile.manageProfile')} />

          {profileLoading && !profile && (
            <div role="status" className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
              <Loader2 size={18} className="animate-spin" aria-hidden />
              {t('common:loading')}
            </div>
          )}

          {profile && (
            <div className="admin-list space-y-4 sm:space-y-6">
              <div className="admin-segments profile-tabs" role="tablist" aria-label={t('profile.title')}>
                {tabs.map(({ id, icon: Icon }, index) => (
                  <button
                    key={id}
                    id={`profile-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-controls={`profile-panel-${id}`}
                    aria-selected={tab === id}
                    tabIndex={tab === id ? 0 : -1}
                    onClick={() => setTab(id)}
                    onKeyDown={event => {
                      let next: number;
                      switch (event.key) {
                        case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
                        case 'ArrowRight': next = (index + 1) % tabs.length; break;
                        case 'Home': next = 0; break;
                        case 'End': next = tabs.length - 1; break;
                        default: return;
                      }
                      event.preventDefault();
                      setTab(tabs[next].id);
                      document.getElementById(`profile-tab-${tabs[next].id}`)?.focus();
                    }}
                  >
                    <Icon size={16} aria-hidden />
                    {t(`profile.${id}`)}
                  </button>
                ))}
              </div>
              <div id="profile-panel-overview" role="tabpanel" aria-labelledby="profile-tab-overview"
                hidden={tab !== 'overview'} className="space-y-4 sm:space-y-6">
                <ProfileInfo
                  profile={profile}
                  onAvatarUpdate={setProfile}
                  onEdit={() => setEditOpen(true)}
                />
                <QuotaPanel profile={profile} />
                <ResumeActivityHeatmap />
              </div>
              <div id="profile-panel-security" role="tabpanel" aria-labelledby="profile-tab-security"
                hidden={tab !== 'security'}>
                {tab === 'security' && (
                  <AccountSecurity
                    profile={profile}
                    onPasswordChanged={() => endSession('password')}
                    onLogout={() => setLogoutOpen(true)}
                    onDeactivate={() => setDeactivateOpen(true)}
                  />
                )}
              </div>
            </div>
          )}

          {!profileLoading && !profile && (
            <div className="admin-list admin-list-empty" role="alert">
              <UserRound size={32} aria-hidden />
              <p>{t('profile.cantLoadProfile')}</p>
              <button type="button" onClick={refreshProfile} className="admin-list-control">
                <RefreshCw size={14} aria-hidden />
                {t('common:reload')}
              </button>
            </div>
          )}
        </div>
      </main>

      {profile && (
        <EditProfileModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          profile={profile}
          onProfileUpdate={setProfile}
        />
      )}

      <StandardModal
        open={logoutOpen}
        role="alertdialog"
        title={t('common:dialog.logout.title')}
        onClose={() => setLogoutOpen(false)}
        className="max-w-md"
        footer={
          <ModalActions onCancel={() => setLogoutOpen(false)}>
            <button
              type="button"
              onClick={() => {
                setLogoutOpen(false);
                void endSession('logout');
              }}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              {t('common:dialog.logout.confirm')}
            </button>
          </ModalActions>
        }
      >
        <p className="text-sm leading-6">{t('common:dialog.logout.message')}</p>
      </StandardModal>

      <DeactivateAccountModal
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onDeactivated={() => endSession('deactivate')}
      />
    </div>
  );
}
