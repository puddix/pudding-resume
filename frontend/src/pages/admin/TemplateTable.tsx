import { useTranslation } from 'react-i18next';
import { CircleCheck, FilePenLine, Pencil, RefreshCw, Send, Trash2 } from 'lucide-react';
import { getLayoutDefaultColor, resolveLayout } from '../../registry/layouts';
import type { AdminTemplateItem } from '../../types/admin';
import { ListColumns, ListSearch, ListSelect } from './AdminListControls';

export function TemplateStatus({ status, pending = false }: { status: AdminTemplateItem['status']; pending?: boolean }) {
  const { t } = useTranslation('admin');
  const Icon = status === 'draft' ? FilePenLine : pending ? Send : CircleCheck;
  return (
    <span className={`template-status is-${status}`}>
      <Icon size={13} aria-hidden />{t(`templatesAdmin.${pending ? 'afterSave' : 'status'}.${status}`)}
    </span>
  );
}

// A lightweight layout glyph keeps large pages from rendering a full resume per row.
export function LayoutGlyph({ layout }: { layout: string }) {
  const sidebar = resolveLayout(layout).signature.layout === 'double-column';
  return (
    <svg className="template-glyph" viewBox="0 0 34 44" aria-hidden style={{ color: getLayoutDefaultColor(layout) }}>
      <rect x=".5" y=".5" width="33" height="43" rx="4" fill="white" stroke="#dbe2ed" />
      {sidebar && <path d="M4 4h8v36H4z" fill="currentColor" opacity=".17" />}
      <circle cx="8.5" cy="8.5" r="3.5" fill="currentColor" opacity=".8" />
      <g strokeLinecap="round" strokeWidth="1.6">
        <path stroke="currentColor" d="M15 7h10 M15 11h6" />
        <g transform={sidebar ? 'translate(12 0) scale(.6 1)' : undefined}>
          <path stroke="currentColor" d="M5 17h10 M5 29h10" />
          <path stroke="#cbd5e1" d="M5 21h24 M5 24.5h18 M5 33h24 M5 36.5h21" />
        </g>
      </g>
    </svg>
  );
}

const columns = ['theme', 'categories', 'sortOrder', 'updated'] as const;
export type TemplateColumn = typeof columns[number];

interface TemplateToolbarProps {
  search: string;
  status: string;
  loading: boolean;
  pending: boolean;
  canPublish: boolean;
  selected: number;
  hidden: TemplateColumn[];
  onHidden: (columns: TemplateColumn[]) => void;
  onFilter: (search: string, status: string) => void;
  onRefresh: () => void;
  onPublish: () => void;
  onRemove: () => void;
  onClear: () => void;
}

export function TemplateToolbar({
  search, status, loading, pending, canPublish, selected, hidden, onHidden,
  onFilter, onRefresh, onPublish, onRemove, onClear,
}: TemplateToolbarProps) {
  const { t } = useTranslation('admin');
  return (
    <>
      <div className="template-toolbar">
        <ListSearch
          value={search}
          placeholder={t('templatesAdmin.search')}
          clearLabel={t('users.clearSearch')}
          onChange={text => onFilter(text, status)}
        />
        <ListSelect
          label={t('templatesAdmin.form.status')}
          buttonLabel={t('templatesAdmin.form.status')}
          value={status}
          options={[['', t('templatesAdmin.status.all')], ['published', t('templatesAdmin.status.published')], ['draft', t('templatesAdmin.status.draft')]]}
          onChange={value => onFilter(search, value)}
        />
        <div className="template-bulk">
          <button type="button" className="admin-list-control template-delete" disabled={pending || !selected} onClick={onRemove}>
            <Trash2 size={15} />{t('templatesAdmin.batchDelete.action')}
          </button>
          <button type="button" className="admin-list-control" disabled={!canPublish} onClick={onPublish}>
            <Send size={15} />{t('templatesAdmin.publishAll.action')}
          </button>
        </div>
        <div className="template-tools">
          <button type="button" className="admin-list-control" disabled={loading || pending} onClick={onRefresh}
            aria-label={t('users.refresh')} title={t('users.refresh')}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <ListColumns<TemplateColumn>
            columns={columns.map(column => [column, t(`templatesAdmin.table.${column}`)])}
            hidden={hidden}
            onChange={onHidden}
          />
        </div>
      </div>
      {selected > 0 && (
        <div className="template-selection" role="status">
          {t('templatesAdmin.selection.count', { count: selected })}
          <button type="button" disabled={pending} onClick={onClear}>{t('templatesAdmin.selection.clear')}</button>
        </div>
      )}
    </>
  );
}

interface TableProps {
  items: AdminTemplateItem[];
  selected: Set<string>;
  themes: Map<string, string>;
  pending: boolean;
  hidden: TemplateColumn[];
  onSelect: (ids: string[], checked: boolean) => void;
  onEdit: (item: AdminTemplateItem) => void;
  onDelete: (item: AdminTemplateItem) => void;
}

export function TemplateTable({ items, selected, themes, pending, hidden, onSelect, onEdit, onDelete }: TableProps) {
  const { t } = useTranslation('admin');
  const selectionCount = items.filter(item => selected.has(item.id)).length;
  const all = selectionCount === items.length;
  const visible = (column: TemplateColumn) => !hidden.includes(column);
  return (
    <table className="template-table" aria-label={t('templatesAdmin.title')}>
      <thead>
        <tr>
          <th scope="col" className="template-check">
            <label title={t('templatesAdmin.selection.selectPage')}>
              <input type="checkbox" checked={all} disabled={pending} aria-label={t('templatesAdmin.selection.selectPage')}
                ref={input => { if (input) input.indeterminate = selectionCount > 0 && !all; }}
                onChange={event => onSelect(items.map(item => item.id), event.target.checked)} />
              <span>{t('templatesAdmin.selection.selectPage')}</span>
            </label>
          </th>
          <th scope="col">{t('templatesAdmin.table.template')}</th>
          {visible('categories') && <th scope="col" className="template-tags">{t('templatesAdmin.table.categories')}</th>}
          <th scope="col" className="template-state">{t('templatesAdmin.table.status')}</th>
          {visible('sortOrder') && <th scope="col" className="template-order">{t('templatesAdmin.table.sortOrder')}</th>}
          {visible('updated') && <th scope="col" className="template-date">{t('templatesAdmin.table.updated')}</th>}
          <th scope="col" className="template-actions">{t('templatesAdmin.table.actions')}</th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.id} className={selected.has(item.id) ? 'is-selected' : ''}>
            <td className="template-check">
              <input type="checkbox" checked={selected.has(item.id)} disabled={pending}
                aria-label={t('templatesAdmin.selection.selectTemplate', { name: item.name })}
                onChange={event => onSelect([item.id], event.target.checked)} />
            </td>
            <td className="template-title">
              <div className="flex min-w-0 items-center gap-3">
                <LayoutGlyph layout={item.default_theme?.layout_id ?? ''} />
                <div className="min-w-0">
                  <button type="button" disabled={pending} title={item.name} onClick={() => onEdit(item)}>{item.name}</button>
                  {visible('theme') && <span>{item.default_theme?.name || themes.get(item.default_theme_id) || '—'}</span>}
                </div>
              </div>
            </td>
            {visible('categories') && (
              <td className="template-tags">
                <div>{item.categories.length ? item.categories.map(tag => <span key={tag} title={tag}>{tag}</span>) : '—'}</div>
              </td>
            )}
            <td className="template-state"><TemplateStatus status={item.status} /></td>
            {visible('sortOrder') && <td className="template-order"><span>{t('templatesAdmin.table.sortOrder')}</span>{item.sort_order}</td>}
            {visible('updated') && <td className="template-date"><span>{t('templatesAdmin.table.updated')}</span>{item.updated_at?.slice(0, 10) || '—'}</td>}
            <td className="template-actions">
              <div>
                <button type="button" className="admin-list-control template-edit" disabled={pending}
                  aria-label={t('templatesAdmin.edit')} title={t('templatesAdmin.edit')} onClick={() => onEdit(item)}>
                  <Pencil size={14} /><span>{t('templatesAdmin.shortEdit')}</span>
                </button>
                <button type="button" className="admin-list-control template-delete" disabled={pending}
                  aria-label={t('templatesAdmin.delete.confirm')} title={t('templatesAdmin.delete.confirm')} onClick={() => onDelete(item)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
