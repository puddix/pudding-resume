import { useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Columns3, RefreshCw, Search, X } from 'lucide-react';
import { AppPagination } from '../../components/common/AppPagination';
import { useOutsideClick } from '../../hooks/useOutsideClick';
import type { AdminUserQuery } from '../../types/admin';
import type { UserColumn } from './UserTable';

interface QueryControls {
  query: Required<AdminUserQuery>;
  onChange: (changes: AdminUserQuery) => void;
}

export function UserDropdown({ label, trigger, children, listboxId }: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  listboxId?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  useOutsideClick({ open, refs: [root], onOutsideClick: () => setOpen(false) });
  const close = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={root}
      className={listboxId ? 'relative users-select' : 'relative'}
      onKeyDown={event => { if (open && event.key === 'Escape') close(); }}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <button
        type="button"
        ref={button}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup={listboxId ? 'listbox' : undefined}
        aria-controls={open ? listboxId : undefined}
        title={label}
        className="users-control"
        onKeyDown={event => {
          if (listboxId && !open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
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

function UserSelect<T extends string | number>({ label, buttonLabel, value, options, onChange }: {
  label: string;
  buttonLabel?: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  const id = useId();
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.find(([key]) => key === value)?.[1] ?? label;

  return (
    <UserDropdown
      label={buttonLabel ?? selected}
      listboxId={id}
      trigger={<>{selected}<ChevronDown size={14} aria-hidden /></>}
    >
      {close => (
        <div id={id} role="listbox" aria-label={label}>
          {options.map(([key, text], index) => (
            <button
              key={key}
              ref={node => { items.current[index] = node; }}
              type="button"
              role="option"
              aria-selected={key === value}
              autoFocus={key === value}
              tabIndex={-1}
              onKeyDown={event => {
                const last = options.length - 1;
                let next: number;
                switch (event.key) {
                  case 'ArrowDown': next = index === last ? 0 : index + 1; break;
                  case 'ArrowUp': next = index === 0 ? last : index - 1; break;
                  case 'Home': next = 0; break;
                  case 'End': next = last; break;
                  default: return;
                }
                event.preventDefault();
                items.current[next]?.focus();
              }}
              onClick={() => {
                if (key !== value) onChange(key);
                close();
              }}
            >
              {text}
              {key === value && <Check size={15} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </UserDropdown>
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
        onChange={status => onChange({ status })}
        options={[['', t('users.allStatuses')], ['active', t('users.active')], ['deleted', t('users.deleted')]]}
      />
      <UserSelect
        label={t('users.table.role')}
        value={query.role}
        onChange={role => onChange({ role })}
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
            buttonLabel={`${t('users.pagination.perPage')} ${size}`}
            value={size}
            options={[10, 20, 50, 100].map(n => [n, String(n)])}
            onChange={size => onChange({ size })}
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
