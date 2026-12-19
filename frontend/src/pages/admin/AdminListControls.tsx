import { useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Columns3, Search, X, type LucideIcon } from 'lucide-react';
import { AppPagination } from '../../components/common/AppPagination';
import { useOutsideClick } from '../../hooks/useOutsideClick';

export function ListDropdown({ label, trigger, children, listboxId }: {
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
      className={listboxId ? 'relative admin-list-select' : 'relative'}
      onKeyDown={event => { if (open && event.key === 'Escape') { event.stopPropagation(); close(); } }}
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
        className="admin-list-control"
        onKeyDown={event => {
          if (listboxId && !open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
        onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          const bounds = root.current?.closest('[data-list-scroll]')?.getBoundingClientRect();
          const below = (bounds?.bottom ?? window.innerHeight) - rect.bottom;
          const above = rect.top - (bounds?.top ?? 0);
          const upwards = below < 240 && above > below;
          setAbove(upwards);
          root.current?.style.setProperty('--menu-space', `${Math.max(72, (upwards ? above : below) - 12)}px`);
          setOpen(!open);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div className={`admin-list-dropdown ${above ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function ListSelect<T extends string | number>({ label, buttonLabel, value, options, onChange }: {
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
    <ListDropdown
      label={buttonLabel ?? selected}
      listboxId={id}
      trigger={<><span className="truncate">{selected}</span><ChevronDown size={14} aria-hidden /></>}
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
              autoFocus={key === value || (index === 0 && !options.some(([option]) => option === value))}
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
              <span className="truncate">{text}</span>
              {key === value && <Check size={15} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </ListDropdown>
  );
}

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

export function AdminSegments<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: [T, string, LucideIcon][];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="admin-segments" role="group" aria-label={label}>
      {options.map(([key, title, Icon]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          <Icon size={15} aria-hidden />{title}
        </button>
      ))}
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
