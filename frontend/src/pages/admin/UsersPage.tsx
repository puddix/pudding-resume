import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/common/Toast';
import { useConfirm } from '../../components/common/ConfirmModal';
import {
  fetchUsers, updateUserQuota, deleteUser, resetUserPassword, restoreUser, permanentlyDeleteUser,
} from '../../api/admin';
import type { AdminUserItem, AdminUserQuery } from '../../types/admin';
import { RefreshCw, Users } from 'lucide-react';
import { AdminButton, AdminCard, AdminInput, AdminModal, AdminPage, AdminPageHeader } from './adminStyles';
import { UserTable, type UserAction, type UserColumn } from './UserTable';
import { ListPagination } from './AdminListControls';
import { GrantPudding, PuddingPrices } from './PuddingControls';
import { UserListToolbar } from './UserListControls';
import { getErrorMessage } from '../../utils/errors';

const initialQuery: Required<AdminUserQuery> = {
  page: 1, size: 10, search: '', status: '', role: '', sort: 'created_at', direction: 'desc',
};

export default function UsersPage() {
  const { isLoggedIn, role } = useAuth();
  const { t } = useTranslation('admin');
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const listRef = useRef<HTMLFieldSetElement>(null);

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState(initialQuery);
  const [hidden, setHidden] = useState<UserColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [quotaModal, setQuotaModal] = useState<{ id: string; username: string } | null>(null);
  const [quotaForm, setQuotaForm] = useState({ max_resumes: '', export_count: '', daily_limit: '', monthly_limit: '' });
  const [passwordModal, setPasswordModal] = useState<{ id: string; username: string } | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const load = () => setRevision(value => value + 1);
  const changeQuery = (changes: AdminUserQuery) => {
    setQuery(current => ({ ...current, page: 1, ...changes }));
  };

  useEffect(() => {
    if (!isLoggedIn || role !== 'admin') return;
    let active = true;
    setLoading(true);
    setFailed(false);
    fetchUsers({ ...query, search: query.search.trim() })
      .then(result => {
        if (!active) return;
        const last = Math.max(1, Math.ceil(result.total / query.size));
        if (query.page > last) {
          setQuery(current => ({ ...current, page: last }));
          return;
        }
        setUsers(result.users);
        setTotal(result.total);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });
    return () => { active = false; };
  }, [isLoggedIn, role, query, revision]);

  // ---- User operations ----
  const handleDelete = async (id: string, username: string) => {
    const ok = await confirm({
      title: t('users.confirm.deleteTitle'),
      message: t('users.confirm.deleteMessage', { username }),
      confirmText: t('users.confirm.deleteConfirm'),
      confirmVariant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteUser(id);
      showToast(t('users.toast.deleted'), 'success');
      load();
    } catch (e: unknown) {
      showToast(getErrorMessage(e, t('users.toast.deleteFailed')), 'error');
    }
  };

  const handleRestore = async (id: string, username: string) => {
    const ok = await confirm({
      title: t('users.confirm.restoreTitle'),
      message: t('users.confirm.restoreMessage', { username }),
      confirmText: t('users.confirm.restoreConfirm'),
    });
    if (!ok) return;
    try {
      await restoreUser(id);
      showToast(t('users.toast.restored'), 'success');
      load();
    } catch (e: unknown) {
      showToast(getErrorMessage(e, t('users.toast.restoreFailed')), 'error');
    }
  };

  const handlePermanentDelete = async (id: string, username: string) => {
    const ok = await confirm({
      title: t('users.confirm.permanentDeleteTitle'),
      message: t('users.confirm.permanentDeleteMessage', { username }),
      confirmText: t('users.confirm.permanentDeleteConfirm'),
      confirmVariant: 'danger',
    });
    if (!ok) return;
    try {
      await permanentlyDeleteUser(id);
      showToast(t('users.toast.permanentlyDeleted'), 'success');
      load();
    } catch (e: unknown) {
      showToast(getErrorMessage(e, t('users.toast.permanentDeleteFailed')), 'error');
    }
  };

  const handleAction = (action: UserAction, user: AdminUserItem) => {
    switch (action) {
      case 'quota':
        openQuotaModal(user);
        break;
      case 'password':
        setNewPassword('');
        setPasswordModal({ id: user.id, username: user.username });
        break;
      case 'delete':
        if (user.status !== 'deleted') {
          handleDelete(user.id, user.username);
        }
        break;
      case 'restore':
        handleRestore(user.id, user.username);
        break;
      case 'permanent-delete':
        handlePermanentDelete(user.id, user.username);
        break;
    }
  };

  const openQuotaModal = (user: AdminUserItem) => {
    setQuotaForm({
      max_resumes: String(user.max_resumes),
      export_count: String(user.export_count),
      daily_limit: String(user.daily_limit_tokens),
      monthly_limit: String(user.monthly_limit_tokens),
    });
    setQuotaModal({ id: user.id, username: user.username });
  };

  const handleQuotaSave = async () => {
    if (!quotaModal) return;
    try {
      await updateUserQuota(quotaModal.id, {
        max_resumes: Number(quotaForm.max_resumes) || undefined,
        export_count: Number(quotaForm.export_count) || undefined,
        daily_limit_tokens: Number(quotaForm.daily_limit) || undefined,
        monthly_limit_tokens: Number(quotaForm.monthly_limit) || undefined,
      });
      showToast(t('users.toast.quotaUpdated'), 'success');
      setQuotaModal(null);
      load();
    } catch (e: unknown) {
      showToast(getErrorMessage(e, t('users.toast.quotaFailed')), 'error');
    }
  };

  const handleResetPassword = async () => {
    if (!passwordModal || newPassword.length < 6) {
      showToast(t('users.toast.passwordTooShort'), 'error');
      return;
    }
    try {
      await resetUserPassword(passwordModal.id, newPassword);
      showToast(t('users.toast.passwordReset'), 'success');
      setPasswordModal(null);
      setNewPassword('');
    } catch (e: unknown) {
      showToast(getErrorMessage(e, t('users.toast.passwordFailed')), 'error');
    }
  };

  const hasFilter = !!(query.search || query.role || query.status);
  const clearFilters = () => changeQuery({ search: '', status: '', role: '' });

  return (
    <AdminPage>
      <AdminPageHeader
        title={t('users.title')}
        meta={!failed && (
          <span className="rounded-full bg-[var(--theme-accent-soft)] px-2.5 py-0.5 text-sm font-semibold tabular-nums text-[var(--theme-accent)]" aria-live="polite">
            {total.toLocaleString()}
          </span>
        )}
        description={t('users.subtitle')}
      />
      <PuddingPrices />
      <AdminCard className="admin-list admin-users p-3 sm:p-4">
        <UserListToolbar
          query={query}
          onChange={changeQuery}
          hidden={hidden}
          onHiddenChange={setHidden}
          loading={loading}
          onRefresh={load}
        />
        <fieldset ref={listRef} className="min-w-0 scroll-mt-40" disabled={loading} aria-busy={loading}>
          {failed || !users.length ? (
            <div className="admin-list-empty" role={failed ? 'alert' : 'status'}>
              {loading ? <RefreshCw size={22} className="animate-spin" /> : <Users size={26} />}
              {loading ? t('users.loading') : failed ? t('users.loadFailed') : hasFilter ? t('users.mobile.noMatch') : t('users.empty')}
              {!loading && (failed || hasFilter) && (
                <button className="admin-list-control" onClick={failed ? load : clearFilters}>
                  {failed ? t('users.retry') : t('users.mobile.clearFilter')}
                </button>
              )}
            </div>
          ) : (
            <UserTable
              users={users}
              query={query}
              hidden={hidden}
              onSort={sort => changeQuery({
                sort,
                direction: query.sort === sort ? (query.direction === 'asc' ? 'desc' : 'asc') :
                  (sort === 'username' ? 'asc' : 'desc'),
              })}
              onAction={handleAction}
            />
          )}
        </fieldset>
        {!failed && total > 0 && (
          <ListPagination
            scope="users"
            page={query.page}
            size={query.size}
            total={total}
            onChange={changes => {
              changeQuery(changes);
              listRef.current?.scrollIntoView?.({ block: 'start' });
            }}
          />
        )}
      </AdminCard>

      {/* ---- Quota Modal ---- */}
      <AdminModal
        open={quotaModal !== null}
        onClose={() => setQuotaModal(null)}
        title={t('users.quota.title')}
        subject={quotaModal?.username}
        footer={
          <>
            <AdminButton onClick={() => setQuotaModal(null)}>
              {t('users.quota.cancel')}
            </AdminButton>
            <AdminButton variant="primary" onClick={handleQuotaSave}>
              {t('users.quota.save')}
            </AdminButton>
          </>
        }
      >
        {quotaModal && <GrantPudding key={quotaModal.id} id={quotaModal.id} username={quotaModal.username} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <QuotaField
            label={t('users.quota.maxResumes')}
            value={quotaForm.max_resumes}
            onChange={v => setQuotaForm(p => ({ ...p, max_resumes: v }))}
          />
          <QuotaField
            label={t('users.quota.exportCount')}
            value={quotaForm.export_count}
            onChange={v => setQuotaForm(p => ({ ...p, export_count: v }))}
          />
        </div>
        <div className="mt-5 rounded-[10px] border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="grid gap-4 sm:grid-cols-2">
            <QuotaField
              label={t('users.quota.dailyLimit')}
              value={quotaForm.daily_limit}
              onChange={v => setQuotaForm(p => ({ ...p, daily_limit: v }))}
            />
            <QuotaField
              label={t('users.quota.monthlyLimit')}
              value={quotaForm.monthly_limit}
              onChange={v => setQuotaForm(p => ({ ...p, monthly_limit: v }))}
            />
          </div>
          <p className="mt-2.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{t('users.quota.limitHint')}</p>
        </div>
      </AdminModal>

      {/* ---- Password Reset Modal ---- */}
      <AdminModal
        open={passwordModal !== null}
        onClose={() => setPasswordModal(null)}
        title={t('users.password.title')}
        subject={passwordModal?.username}
        className="max-w-[440px]"
        footer={
          <>
            <AdminButton onClick={() => setPasswordModal(null)}>
              {t('users.password.cancel')}
            </AdminButton>
            <AdminButton variant="primary" onClick={handleResetPassword}>
              {t('users.password.reset')}
            </AdminButton>
          </>
        }
      >
        <AdminInput
          type="text"
          aria-label={t('users.password.placeholder')}
          placeholder={t('users.password.placeholder')}
          value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
          className="w-full"
        />
        <p className="mt-2.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{t('users.password.hint')}</p>
      </AdminModal>
    </AdminPage>
  );
}

function QuotaField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[13px] font-semibold text-slate-900 dark:text-slate-100">
        {label}
      </label>
      <AdminInput
        id={id}
        type="number"
        min="0"
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full"
      />
    </div>
  );
}
