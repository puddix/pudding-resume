import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Columns3, Search, X } from 'lucide-react';
import { AppPagination } from '../../components/common/AppPagination';
import { ListDropdown, ListSelect } from '../../components/common/WorkspaceControls';

export { ListDropdown, ListSelect, SegmentedControl as AdminSegments } from '../../components/common/WorkspaceControls';

export function ListSearch({ value, placeholder, clearLabel, onChange }: {
  value: string;
  placeholder: string;
  clearLabel: string;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="admin-list-search">
      <Search size={16} aria-hidden />
      <input
        ref={input}
        className="admin-list-control"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => { onChange(''); input.current?.focus(); }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export function ListColumns<T extends string>({ columns, hidden, onChange }: {
  columns: [T, string][];
  hidden: T[];
  onChange: (hidden: T[]) => void;
}) {
  const { t } = useTranslation('admin');
  return (
    <ListDropdown
      label={t('users.columns')}
      trigger={<><Columns3 size={15} /><span>{t('users.columns')}</span><ChevronDown size={13} /></>}
    >
      {close => (
        <>
          {columns.map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={!hidden.includes(key)}
                onChange={event => onChange(event.target.checked
                  ? hidden.filter(column => column !== key)
                  : [...hidden, key])}
              />
              {label}
            </label>
          ))}
          <button type="button" disabled={!hidden.length} onClick={() => { onChange([]); close(); }}>
            {t('users.resetColumns')}
          </button>
        </>
      )}
    </ListDropdown>
  );
}

export function ListPagination({ page, size, total, scope, onChange }: {
  page: number;
  size: number;
  total: number;
  scope: 'users' | 'templatesAdmin' | 'notificationsAdmin';
  onChange: (changes: { page?: number; size?: number }) => void;
}) {
  const { t } = useTranslation('admin', { keyPrefix: `${scope}.pagination` });
  return (
    <div className="admin-list-footer">
      <div className="flex flex-wrap items-center gap-3">
        <span>{t('results', { from: (page - 1) * size + 1, to: Math.min(page * size, total), total })}</span>
        <div className="flex items-center gap-2">
          {t('perPage')}
          <ListSelect
            label={t('perPage')}
            buttonLabel={`${t('perPage')} ${size}`}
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
        previousLabel={t('previous')}
        nextLabel={t('next')}
        jumpLabel={t('label')}
        pageLabel={target => t('pageAria', { page: target })}
      />
    </div>
  );
}

export function RecordHeading({ icon, title, badge, subtitle, onClose, disabled }: {
  icon: ReactNode;
  title: string;
  badge?: ReactNode;
  subtitle: string;
  onClose: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation('common');
  return (
    <div className="admin-record-heading">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h2 title={title}>{title}</h2>
          {badge}
        </div>
        <p>{subtitle}</p>
      </div>
      <button type="button" disabled={disabled} aria-label={t('button.close')} onClick={onClose}><X size={18} /></button>
    </div>
  );
}
