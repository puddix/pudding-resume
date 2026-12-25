import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, BarChart3, ChevronRight, LogOut, Shield, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../common/Toast';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationDialog } from '../common/NotificationCenter';
import { PuddingSummaryCard } from './PuddingSummaryCard';
import { LogoutDialog } from './LogoutDialog';

export function AccountMenu({ openLogin }: { openLogin: () => void }) {
  const { isLoggedIn, username, profile, role, logout } = useAuth();
  const { t } = useTranslation(['auth', 'admin', 'resume']);
  const { showToast } = useToast();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notices = useNotifications(isLoggedIn);
  const { unreadCount } = notices;
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [failedUrl, setFailedUrl] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const signOut = async () => {
    setLogoutOpen(false);
    await logout();
    showToast(t('logoutSuccess'), 'info');
    navigate('/', { replace: true });
  };

  const name = isLoggedIn ? profile?.username || username : null;
  const avatar = isLoggedIn && profile?.avatar;
  const src = avatar && !avatar.startsWith('http') ? `${import.meta.env.VITE_API_BASE || ''}${avatar}` : avatar;
  const portrait = src && src !== failedUrl ? (
    <img src={src} alt="" className="h-full w-full rounded-full object-cover" onError={() => setFailedUrl(src)} />
  ) : (
    (name && Array.from(name.trim())[0]?.toUpperCase()) || <User size={20} strokeWidth={3.6} />
  );
  const admin = role === 'admin';
  const links = [
    { path: '/profile', label: t('profile.title'), icon: User },
    { path: '/ai-usage', label: t('resume:aiUsage.title'), icon: BarChart3 },
    ...(admin ? [{ path: '/admin', label: t('admin:layout.title'), icon: Shield }] : []),
  ];

  return (
    <div ref={root} className="relative flex shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-label={name || t('login.title')}
        aria-expanded={isLoggedIn ? open : undefined}
        aria-controls={open ? panelId : undefined}
        onClick={isLoggedIn ? () => setOpen(!open) : openLogin}
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-gray-600 outline-offset-2 transition-shadow hover:ring-2 aria-expanded:ring-2 ring-[var(--theme-accent)] ring-offset-2 dark:text-white dark:ring-offset-slate-900"
      >
        {portrait}
      </button>
      {open && isLoggedIn && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-3 max-h-[calc(100dvh-5rem)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-2 text-left text-sm text-slate-900 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="mb-1 flex items-center gap-3 border-b border-slate-200 px-3 py-3 dark:border-slate-700">
            <div aria-hidden className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 text-lg font-semibold text-blue-600 dark:bg-blue-950 dark:text-blue-300">{portrait}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <strong className="truncate" title={name || undefined}>{name}</strong>
                <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {admin ? t('admin:users.admin') : t('admin:users.member')}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400" title={profile?.email}>{profile?.email}</p>
            </div>
          </div>
          <PuddingSummaryCard key={profile?.id} onDetails={() => setOpen(false)} />
          {links.map(({ path, label, icon: Icon }) => (
            <Fragment key={path}>
              <Link
                to={path}
                onClick={() => setOpen(false)}
                aria-current={pathname.startsWith(path) ? 'page' : undefined}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-slate-100 aria-[current=page]:text-blue-600 dark:hover:bg-slate-800 dark:aria-[current=page]:text-blue-300"
              >
                <Icon size={17} aria-hidden />{label}<ChevronRight size={15} aria-hidden className="ml-auto text-slate-400" />
              </Link>
              {path === '/profile' && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setOpen(false);
                    trigger.current?.focus();
                    setNotificationsOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Bell size={17} aria-hidden />
                  {t('notifications.center')}
                  <span className="ml-auto flex items-center gap-2">
                    {unreadCount > 0 && (
                      <>
                        <span aria-hidden className="h-2 w-2 rounded-full bg-rose-500" />
                        <span className="sr-only">{t('notifications.unread', { count: unreadCount })}</span>
                      </>
                    )}
                    <ChevronRight size={15} aria-hidden className="text-slate-400" />
                  </span>
                </button>
              )}
            </Fragment>
          ))}
          <div className="mt-1 border-t border-slate-200 pt-1 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
                setLogoutOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut size={17} aria-hidden />{t('logout')}
            </button>
          </div>
        </div>
      )}
      {notificationsOpen && isLoggedIn && (
        <NotificationDialog state={notices} onClose={() => setNotificationsOpen(false)} />
      )}
      {logoutOpen && <LogoutDialog open onClose={() => setLogoutOpen(false)} onConfirm={signOut} />}
    </div>
  );
}
