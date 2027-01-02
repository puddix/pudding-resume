import { MainContentLoading } from '../components/common/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { PageHeading } from '../components/common/PageHeading';
import { buildAuthPath } from '../utils/authNavigation';
import { normalizeLanguage } from '../utils/localSettings';

import { EditProfileModal } from './profile/EditProfileModal';
import { QuotaPanel } from './profile/QuotaPanel';
import { ResumeActivityHeatmap } from './profile/ResumeActivityHeatmap';
import { useLoginMethods } from './profile/useLoginMethods';
import { ProfileInfo } from './profile/ProfileInfo';
import { PuddingWallet } from '../components/PuddingWallet';
import { AccountSecurity } from './profile/AccountSecurity';
import { DeactivateAccountModal } from './profile/DeactivateAccountModal';

const tabs = [
  { id: 'overview', icon: UserRound },
  { id: 'redeem', icon: Wallet },
  { id: 'security', icon: ShieldCheck },
] as const;

export default function ProfilePage() {
  const navigate = useNavigate();
  const { isLoggedIn, profile, profileLoading, sessionLoading, setProfile, refreshProfile, logout } = useAuth();
  const { showToast } = useToast();
  const { t, i18n } = useTranslation('auth');
  const methods = useLoginMethods();
  const [params, setParams] = useSearchParams();
  const tab = tabs.find(item => item.id === params.get('tab'))?.id ?? 'overview';
  const setTab = (id: typeof tabs[number]['id']) => {
    if (params.get('tab') === id) return;
    const next = new URLSearchParams(params);
    next.set('tab', id);
    setParams(next, { preventScrollReset: true });
  };
  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const endingSession = useRef(false);
  const enteredWhileLoggedIn = useRef(false);

  const endSession = async (reason: 'password' | 'deactivate') => {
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
    navigate('/', { replace: true });
  };

  useEffect(() => {
    if (sessionLoading || endingSession.current) return;
    if (isLoggedIn) {
      enteredWhileLoggedIn.current = true;
      return;
    }
    // The account menu already announces logout before its redirect commits.
    if (!enteredWhileLoggedIn.current) {
      showToast(t('profile.pleaseLogin'), 'error');
    }
    navigate('/', { replace: true });
  }, [isLoggedIn, navigate, sessionLoading, showToast, t]);

  // Keep the existing loader until the first layout has all its variable-height rows.
  if (sessionLoading || (profileLoading && !profile) || (tab !== 'redeem' && methods.initialLoading)) {
    return <MainContentLoading />;
  }
  if (!isLoggedIn) {
    return null;
  }

  return (
    <>
      <main className="pb-12">
        <div className="app-content page-content" data-global-toolbar-content>
          <PageHeading title={t('profile.title')} description={t('profile.manageProfile')} />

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
                  methods={methods}
                  onManage={() => {
                    setTab('security');
                    document.getElementById('profile-tab-security')?.focus();
                  }}
                  profile={profile}
                  onAvatarUpdate={setProfile}
                  onEdit={() => setEditOpen(true)}
                />
                {tab === 'overview' && <QuotaPanel key={profile.id} profile={profile} />}
                <ResumeActivityHeatmap />
              </div>
              <div id="profile-panel-redeem" role="tabpanel" aria-labelledby="profile-tab-redeem"
                hidden={tab !== 'redeem'}>
                {tab === 'redeem' && <PuddingWallet />}
              </div>
              <div id="profile-panel-security" role="tabpanel" aria-labelledby="profile-tab-security"
                hidden={tab !== 'security'}>
                {tab === 'security' && (
                  <AccountSecurity
                    methods={methods}
                    profile={profile}
                    onPasswordChanged={() => endSession('password')}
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

      <DeactivateAccountModal
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onDeactivated={() => endSession('deactivate')}
      />
    </>
  );
}
