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
  const { isLoggedIn, username, profile, avatarPending, role, logout } = useAuth();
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
  const [loadedUrl, setLoadedUrl] = useState('');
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
  const showImage = src && src !== failedUrl;
  const loadingAvatar = avatarPending || (showImage && loadedUrl !== src);
  const portrait = showImage ? (
    <img
      key={src}
      src={src}
      alt=""
      className="h-full w-full rounded-full object-cover"
      onLoad={() => setLoadedUrl(src)}
      onError={() => setFailedUrl(src)}
    />
  ) : avatarPending ? null : (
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
        aria-busy={loadingAvatar || undefined}
        aria-expanded={isLoggedIn ? open : undefined}
        aria-controls={open ? panelId : undefined}
        onClick={isLoggedIn ? () => setOpen(!open) : openLogin}
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-gray-600 aria-busy:bg-[var(--theme-accent-soft)] dark:text-white
          motion-safe:transition-transform motion-safe:duration-150 motion-safe:hover:scale-105 motion-safe:active:scale-[0.96] motion-safe:aria-expanded:scale-100
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent)]"
      >
        {portrait}
      </button>
      {isLoggedIn && (
        <div
          hidden={!open}
          id={panelId}
          className="absolute right-0 top-full z-50 mt-3 max-h-[calc(100dvh-5rem)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain glass-panel rounded-2xl p-2 text-left text-sm text-slate-900 dark:text-slate-100"
        >
          {open && <div className="mb-1 flex items-center gap-3 border-b border-[var(--border-soft)] px-3 py-3">
            <div aria-hidden className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--theme-accent-soft)] text-lg font-semibold text-[var(--theme-accent)]">{portrait}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <strong className="truncate" title={name || undefined}>{name}</strong>
                <span className="shrink-0 rounded-md bg-[var(--theme-accent-soft)] px-1.5 py-0.5 text-xs text-[var(--theme-accent)]">
                  {admin ? t('admin:users.admin') : t('admin:users.member')}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400" title={profile?.email}>{profile?.email}</p>
            </div>
          </div>}
          <PuddingSummaryCard
            key={profile?.id ?? username}
            open={open}
            initialBalance={profile?.pudding_balance}
            onDetails={() => setOpen(false)}
          />
          {open && links.map(({ path, label, icon: Icon }) => (
            <Fragment key={path}>
              <Link
                to={path}
                onClick={() => setOpen(false)}
                aria-current={pathname.startsWith(path) ? 'page' : undefined}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-[var(--bg-hover)] aria-[current=page]:text-[var(--theme-accent)]"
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
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-[var(--bg-hover)]"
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
          {open && <div className="mt-1 border-t border-[var(--border-soft)] pt-1">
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
          </div>}
        </div>
      )}
      {notificationsOpen && isLoggedIn && (
        <NotificationDialog state={notices} onClose={() => setNotificationsOpen(false)} />
      )}
      {logoutOpen && <LogoutDialog open onClose={() => setLogoutOpen(false)} onConfirm={signOut} />}
    </div>
  );
}
