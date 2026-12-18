import { useTranslation } from 'react-i18next';
import {
  ArrowDown, ArrowUp, ChevronsUpDown, CircleCheck, CircleMinus, Copy, KeyRound, MoreHorizontal,
  RotateCcw, ShieldCheck, SlidersHorizontal, Trash2, UserRound, UserRoundMinus,
} from 'lucide-react';
import { useToast } from '../../components/common/Toast';
import type { AdminUserItem, AdminUserQuery } from '../../types/admin';
import { ListDropdown } from './AdminListControls';

export type UserColumn = 'role' | 'email' | 'resumes' | 'registeredAt' | 'lastLogin';
export type UserAction = 'quota' | 'password' | 'delete' | 'restore' | 'permanent-delete';
type SortField = Required<AdminUserQuery>['sort'];

interface UserTableProps {
  users: AdminUserItem[];
  query: Required<AdminUserQuery>;
  hidden: UserColumn[];
  onSort: (field: SortField) => void;
  onAction: (action: UserAction, user: AdminUserItem) => void;
}

function UserIdentity({ user, showEmail }: { user: AdminUserItem; showEmail: boolean }) {
  const { t } = useTranslation('admin');
  const { showToast } = useToast();
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(user.email);
      showToast(t('users.copied'), 'success');
    } catch {
      showToast(t('users.copyFailed'), 'error');
    }
  };
  return (
    <div className="users-profile">
      {user.avatar ? <img className="users-avatar" src={user.avatar} alt="" /> : (
        <span className="users-avatar" aria-hidden>{Array.from(user.username)[0]?.toUpperCase()}</span>
      )}
      <div className="users-name font-semibold" title={user.username}>{user.username}</div>
      {showEmail && user.email && (
        <div className="users-email">
          <span title={user.email}>{user.email}</span>
          <button type="button" onClick={copyEmail} aria-label={t('users.copyEmail')} title={t('users.copyEmail')}>
            <Copy size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

function UserActions({ user, onAction }: Pick<UserTableProps, 'onAction'> & { user: AdminUserItem }) {
  const { t } = useTranslation('admin');
  const deleted = user.status === 'deleted';
  const label = t(deleted ? 'users.actionLabels.restore' : 'users.actionLabels.quota');
  return (
    <div className="users-row-actions">
      <button
        type="button"
        className="admin-list-control users-primary"
        aria-label={label}
        title={label}
        onClick={() => onAction(deleted ? 'restore' : 'quota', user)}
      >
        {deleted ? <RotateCcw size={14} /> : <SlidersHorizontal size={14} />}
        <span>{label}</span>
      </button>
      <ListDropdown label={t('users.more', { username: user.username })} trigger={<MoreHorizontal size={17} />}>
        {close => (
          <>
            {!deleted && (
              <button type="button" onClick={() => { close(); onAction('password', user); }}>
                <KeyRound size={15} /> {t('users.actionLabels.resetPassword')}
              </button>
            )}
            <button
              type="button"
              className="admin-list-danger"
              onClick={() => { close(); onAction(deleted ? 'permanent-delete' : 'delete', user); }}
            >
              {deleted ? <Trash2 size={15} /> : <UserRoundMinus size={15} />}
              {t(deleted ? 'users.actionLabels.permanentDelete' : 'users.actionLabels.delete')}
            </button>
          </>
        )}
      </ListDropdown>
    </div>
  );
}

function AccountTime({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation('admin');
  const date = value?.slice(0, 10);
  return (
    <td className="users-time">
      <span className="users-field-label">{label}</span>
      {date ? <time dateTime={date}>{date}</time> :
        <span className="text-slate-500">{t('users.never')}</span>}
    </td>
  );
}

export function UserTable({ users, query, hidden, onSort, onAction }: UserTableProps) {
  const { t } = useTranslation('admin');
  const visible = (column: UserColumn) => !hidden.includes(column);
  const sortHeader = (field: SortField, label: string, className: string) => {
    const active = query.sort === field;
    const ascending = query.direction === 'asc';
    const Icon = !active ? ChevronsUpDown : ascending ? ArrowUp : ArrowDown;
    return (
      <th scope="col" className={className} aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined}>
        <button type="button" onClick={() => onSort(field)}>{label} <Icon size={13} aria-hidden /></button>
      </th>
    );
  };

  return (
    <table className="users-table" aria-label={t('users.title')}>
      <thead>
        <tr>
          {sortHeader('username', t('users.table.user'), 'users-identity')}
          <th scope="col" className="users-status">{t('users.table.status')}</th>
          {visible('role') && <th scope="col" className="users-role">{t('users.table.role')}</th>}
          {visible('resumes') && <th scope="col" className="users-resumes">{t('users.table.resumes')}</th>}
          {visible('registeredAt') && sortHeader('created_at', t('users.table.registeredAt'), 'users-time')}
          {visible('lastLogin') && sortHeader('last_login_at', t('users.table.lastLogin'), 'users-time')}
          <th scope="col" className="users-actions">{t('users.table.actions')}</th>
        </tr>
      </thead>
      <tbody>
        {users.map(user => {
          const deleted = user.status === 'deleted';
          const isAdmin = user.role === 'admin';
          const usage = user.max_resumes > 0 ? Math.min(100, user.resume_count / user.max_resumes * 100) : 0;
          return (
            <tr key={user.id}>
              <td className="users-identity"><UserIdentity user={user} showEmail={visible('email')} /></td>
              <td className="users-status">
                <span className={deleted ? 'users-inactive' : 'users-active'} title={user.deleted_at || undefined}>
                  {deleted ? <CircleMinus size={13} /> : <CircleCheck size={13} />}
                  {t(deleted ? 'users.deleted' : 'users.active')}
                </span>
              </td>
              {visible('role') && (
                <td className="users-role">
                  <span className={isAdmin ? 'users-admin' : ''}>
                    {isAdmin ? <ShieldCheck size={14} /> : <UserRound size={14} />}
                    {t(isAdmin ? 'users.admin' : 'users.member')}
                  </span>
                </td>
              )}
              {visible('resumes') && (
                <td className="users-resumes">
                  <span className="users-field-label">{t('users.table.resumes')}</span>
                  <span><strong>{user.resume_count}</strong> / {user.max_resumes}</span>
                  <div className="users-meter" aria-hidden><div style={{ width: `${usage}%` }} /></div>
                </td>
              )}
              {visible('registeredAt') && <AccountTime label={t('users.table.registeredAt')} value={user.created_at} />}
              {visible('lastLogin') && <AccountTime label={t('users.table.lastLogin')} value={user.last_login_at} />}
              <td className="users-actions"><UserActions user={user} onAction={onAction} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
