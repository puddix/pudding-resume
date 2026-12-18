import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import type { AdminUserQuery } from '../../types/admin';
import type { UserColumn } from './UserTable';
import { ListColumns, ListSearch, ListSelect } from './AdminListControls';

interface ToolbarProps {
  query: Required<AdminUserQuery>;
  onChange: (changes: AdminUserQuery) => void;
  hidden: UserColumn[];
  onHiddenChange: (value: UserColumn[]) => void;
  loading: boolean;
  onRefresh: () => void;
}

const columns: UserColumn[] = ['email', 'role', 'resumes', 'registeredAt', 'lastLogin'];

export function UserListToolbar({ query, onChange, hidden, onHiddenChange, loading, onRefresh }: ToolbarProps) {
  const { t } = useTranslation('admin');
  return (
    <div className="users-toolbar">
      <ListSearch
        value={query.search}
        placeholder={t('users.searchPlaceholder')}
        clearLabel={t('users.clearSearch')}
        onChange={search => onChange({ search })}
      />
      <ListSelect
        label={t('users.table.status')}
        value={query.status}
        onChange={status => onChange({ status })}
        options={[['', t('users.allStatuses')], ['active', t('users.active')], ['deleted', t('users.deleted')]]}
      />
      <ListSelect
        label={t('users.table.role')}
        value={query.role}
        onChange={role => onChange({ role })}
        options={[['', t('users.allRoles')], ['user', t('users.member')], ['admin', t('users.admin')]]}
      />
      <div className="users-tools">
        <button type="button" className="admin-list-control" disabled={loading} onClick={onRefresh} aria-label={t('users.refresh')} title={t('users.refresh')}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>{t('users.refresh')}</span>
        </button>
        <ListColumns
          columns={columns.map(column => [column, t(`users.table.${column}`)])}
          hidden={hidden}
          onChange={onHiddenChange}
        />
      </div>
    </div>
  );
}
