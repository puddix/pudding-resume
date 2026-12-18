import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Columns3, RefreshCw, Search, X } from 'lucide-react';
import { AppPagination } from '../../components/common/AppPagination';
import { useOutsideClick } from '../../hooks/useOutsideClick';
import type { AdminUserQuery } from '../../types/admin';
import type { UserColumn } from './UserTable';

interface QueryControls {
  query: Required<AdminUserQuery>;
  onChange: (changes: AdminUserQuery) => void;
}

export function UserDropdown({ label, trigger, children }: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  useOutsideClick({ open, refs: [root], onOutsideClick: () => setOpen(false) });
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={event => { if (open && event.key === 'Escape') close(); }}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <button
        type="button"
        ref={button}
        aria-label={label}
        aria-expanded={open}
        title={label}
        className="users-control"
        onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          setAbove(window.innerHeight - rect.bottom < 235 && rect.top > 235);
          setOpen(!open);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div className={`users-dropdown ${above ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

function UserSelect({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <select className="users-control" aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <ChevronDown aria-hidden size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
    </div>
  );
}

interface ToolbarProps extends QueryControls {
  hidden: UserColumn[];
  onHiddenChange: (value: UserColumn[]) => void;
  loading: boolean;
  onRefresh: () => void;
}

const columns: UserColumn[] = ['email', 'role', 'resumes', 'registeredAt', 'lastLogin'];

export function UserListToolbar({ query, onChange, hidden, onHiddenChange, loading, onRefresh }: ToolbarProps) {
  const { t } = useTranslation('admin');
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="users-toolbar">
      <div className="users-search">
        <Search size={16} aria-hidden />
        <input
          ref={input}
          className="users-control"
          aria-label={t('users.searchPlaceholder')}
          placeholder={t('users.searchPlaceholder')}
          value={query.search}
          onChange={event => onChange({ search: event.target.value })}
        />
        {query.search && (
          <button
            type="button"
            aria-label={t('users.clearSearch')}
            onClick={() => { onChange({ search: '' }); input.current?.focus(); }}
          >
            <X size={15} />
          </button>
        )}
      </div>
      <UserSelect
        label={t('users.table.status')}
        value={query.status}
        onChange={status => onChange({ status: status as AdminUserQuery['status'] })}
        options={[['', t('users.allStatuses')], ['active', t('users.active')], ['deleted', t('users.deleted')]]}
      />
      <UserSelect
        label={t('users.table.role')}
        value={query.role}
        onChange={role => onChange({ role: role as AdminUserQuery['role'] })}
        options={[['', t('users.allRoles')], ['user', t('users.member')], ['admin', t('users.admin')]]}
      />
      <div className="users-tools">
        <button type="button" className="users-control" disabled={loading} onClick={onRefresh} aria-label={t('users.refresh')} title={t('users.refresh')}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>{t('users.refresh')}</span>
        </button>
        <UserDropdown
          label={t('users.columns')}
          trigger={<><Columns3 size={15} /><span>{t('users.columns')}</span><ChevronDown size={13} /></>}
        >
          {close => (
            <>
              {columns.map(column => (
                <label key={column}>
                  <input
                    type="checkbox"
                    checked={!hidden.includes(column)}
                    onChange={event => onHiddenChange(event.target.checked
                      ? hidden.filter(key => key !== column)
                      : [...hidden, column])}
                  />
                  {t(`users.table.${column}`)}
                </label>
              ))}
              <button type="button" disabled={!hidden.length} onClick={() => { onHiddenChange([]); close(); }}>
                {t('users.resetColumns')}
              </button>
            </>
          )}
        </UserDropdown>
      </div>
    </div>
  );
}

export function UserListFooter({ query, total, onChange }: QueryControls & { total: number }) {
  const { t } = useTranslation('admin');
  const { page, size } = query;
  return (
    <div className="users-footer">
      <div className="flex flex-wrap items-center gap-3">
        <span>{t('users.pagination.results', { from: (page - 1) * size + 1, to: Math.min(page * size, total), total })}</span>
        <div className="flex items-center gap-2">
          {t('users.pagination.perPage')}
          <UserSelect
            label={t('users.pagination.perPage')}
            value={String(size)}
            options={[10, 20, 50, 100].map(n => [String(n), String(n)])}
            onChange={value => onChange({ size: Number(value) })}
          />
        </div>
      </div>
      <AppPagination
        compact
        currentPage={page}
        totalPages={Math.ceil(total / size)}
        onPageChange={target => onChange({ page: target })}
        previousLabel={t('users.pagination.previous')}
        nextLabel={t('users.pagination.next')}
        jumpLabel={t('users.pagination.label')}
        pageLabel={target => t('users.pagination.pageAria', { page: target })}
      />
    </div>
  );
}
