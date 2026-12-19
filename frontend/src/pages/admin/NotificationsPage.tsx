import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Pencil, Plus, RefreshCw, RotateCcw, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  deleteAdminNotification, fetchAdminNotifications, publishAdminNotification, unpublishAdminNotification,
} from '../../api/admin';
import { useConfirm } from '../../components/common/ConfirmModal';
import { NotificationIcon } from '../../components/common/NotificationContent';
import { useToast } from '../../components/common/Toast';
import type { SiteNotification } from '../../types/notification';
import { getErrorMessage } from '../../utils/errors';
import { AdminButton, AdminCard, AdminPage, AdminPageHeader } from './adminStyles';
import { ListColumns, ListPagination, ListSearch, ListSelect } from './AdminListControls';
import { localMinute } from './AdminDateTimePicker';
import { categories, NotificationDrawer, NotificationStatus, notificationState } from './NotificationDrawer';

const columns = ['category', 'publishedAt', 'expiresAt'] as const;
type Column = typeof columns[number];
const states = ['published', 'draft', 'scheduled', 'expired'] as const;
const defaults = { search: '', category: '', status: '', page: 1, size: 10 };

function NoticeTime({ value, fallback, label }: { value?: string | null; fallback: string; label: string }) {
  const [date, time] = localMinute(value).split('T');
  return <span className="notice-time">
    <span>{label}</span>
    {value ? <time dateTime={value}>{date} <small>{time}</small></time> : fallback}
  </span>;
}

export default function NotificationsPage() {
  const { t } = useTranslation('admin');
  const { t: n } = useTranslation('admin', { keyPrefix: 'notificationsAdmin' });
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [items, setItems] = useState<SiteNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<SiteNotification | null | undefined>();
  const [query, setQuery] = useState(defaults);
  const [hidden, setHidden] = useState<Column[]>([]);
  const [now, setNow] = useState(Date.now);
  const toolbar = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const busy = pending || loading || editing !== undefined;
  const change = (changes: Partial<typeof query>) => setQuery(current => ({ ...current, page: 1, ...changes }));

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setFailed(false);
    try {
      const result = await fetchAdminNotifications();
      if (request.current !== id) return;
      setNow(Date.now());
      setItems(result);
    } catch (error) {
      if (request.current !== id) return;
      setFailed(true);
      showToast(getErrorMessage(error, n('toast.loadFailed')), 'error');
    } finally {
      if (request.current === id) setLoading(false);
    }
  }, [showToast, n]);

  useEffect(() => {
    void load();
    return () => { request.current += 1; };
  }, [load]);

  // Only wake up when a scheduled notification changes visibility.
  useEffect(() => {
    let next = Infinity;
    for (const item of items) {
      if (item.status === 'draft') continue;
      for (const date of [item.published_at, item.expires_at]) {
        const time = date && Date.parse(date);
        if (time && time > now) next = Math.min(time, next);
      }
    }
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(next - Date.now() + 1, 2147483647));
    return () => window.clearTimeout(timer);
  }, [items, now]);

  const perform = async (item: SiteNotification, action: 'toggle' | 'delete') => {
    if (busy) return;
    setPending(true);
    try {
      if (action === 'delete') {
        if (!await confirm({
          title: n('delete.title'), message: n('delete.message', { title: item.title }),
          confirmText: n('delete.confirm'), confirmVariant: 'danger',
        })) return;
        await deleteAdminNotification(item.id);
        showToast(n('toast.deleted'), 'success');
      } else if (item.status === 'published') {
        await unpublishAdminNotification(item.id);
        showToast(n('toast.unpublished'), 'success');
      } else {
        await publishAdminNotification(item.id);
        showToast(n('toast.published'), 'success');
      }
      await load();
    } catch (error) {
      showToast(getErrorMessage(error, n(action === 'delete' ? 'toast.deleteFailed' : 'toast.publishFailed')), 'error');
    } finally {
      setPending(false);
    }
  };

  const search = query.search.trim().toLowerCase();
  const matching = items.filter(item =>
    (!search || item.title.toLowerCase().includes(search) || item.content.toLowerCase().includes(search))
    && (!query.category || item.category === query.category)
    && (!query.status || notificationState(item, now) === query.status));
  const page = Math.min(query.page, Math.max(1, Math.ceil(matching.length / query.size)));
  const rows = matching.slice((page - 1) * query.size, page * query.size);
  const visible = (key: Column) => !hidden.includes(key);
  const published = items.filter(item => notificationState(item, now) === 'published').length;
  const drafts = items.filter(item => item.status === 'draft').length;

  return (
    <AdminPage className="admin-workspace notice-admin">
      <AdminPageHeader title={n('title')} description={n('subtitle')}
        meta={!failed && !loading && <div className="notice-counts">
          <span className="admin-pill is-green">{n('publishedCount', { count: published })}</span>
          <span className="admin-pill is-amber">{n('draftCount', { count: drafts })}</span>
        </div>}
        actions={<AdminButton variant="primary" disabled={pending || editing !== undefined} onClick={() => setEditing(null)}>
          <Plus size={16} />{n('create')}
        </AdminButton>}
      />
      <AdminCard className="admin-list notice-list p-3 sm:p-4">
        <div className="admin-toolbar scroll-mt-24" ref={toolbar}>
          <ListSearch placeholder={n('search')} clearLabel={t('users.clearSearch')} value={query.search}
            onChange={search => change({ search })} />
          <ListSelect label={n('form.status')} value={query.status} onChange={status => change({ status })}
            options={[['', t('users.allStatuses')], ...states.map((key): [string, string] =>
              [key, n(key === 'scheduled' || key === 'expired' ? key : `status.${key}`)])]} />
          <ListSelect label={n('form.category')} value={query.category} onChange={category => change({ category })}
            options={[['', n('allTypes')], ...categories.map((key): [string, string] => [key, n(`category.${key}`)])]} />
          <div className="admin-toolbar-tools">
            <button type="button" className="admin-list-control" aria-label={t('users.refresh')} title={t('users.refresh')}
              disabled={busy} onClick={load}><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /></button>
            <ListColumns<Column> columns={columns.map(key => [key, n(`table.${key}`)])} hidden={hidden} onChange={setHidden} />
          </div>
        </div>
        {loading || failed || !rows.length ? (
          <div className="admin-list-empty" role={failed ? 'alert' : 'status'}>
            {loading ? <RefreshCw size={22} className="animate-spin" /> : <Bell size={28} strokeWidth={1.5} />}
            {loading ? n('loading') : n(failed ? 'toast.loadFailed' : items.length ? 'noMatch' : 'empty')}
            {!loading && (failed || items.length ?
              <button type="button" className="admin-list-control" onClick={failed ? load : () => change({ search: '', category: '', status: '' })}>
                {t(failed ? 'users.retry' : 'users.mobile.clearFilter')}
              </button> : <p className="admin-caption">{n('emptyHint')}</p>)}
          </div>
        ) : (
          <>
            <table className="admin-grid notice-table" aria-label={n('title')}>
              <thead><tr>
                <th scope="col">{n('table.title')}</th>
                {visible('category') && <th scope="col" className="notice-category">{n('table.category')}</th>}
                <th scope="col" className="notice-state">{n('table.status')}</th>
                {visible('publishedAt') && <th scope="col" className="notice-date">{n('table.publishedAt')}</th>}
                {visible('expiresAt') && <th scope="col" className="notice-date">{n('table.expiresAt')}</th>}
                <th scope="col" className="notice-actions">{n('table.actions')}</th>
              </tr></thead>
              <tbody>
                {rows.map(item => {
                  const published = item.status === 'published';
                  const toggle = n(published ? 'unpublish' : 'publishNow');
                  return (
                    <tr key={item.id}>
                      <td className="notice-subject">
                        <div>
                          <NotificationIcon category={item.category} />
                          <div className="min-w-0">
                            <button type="button" disabled={busy} onClick={() => setEditing(item)} title={item.title}>{item.title}</button>
                            <p title={item.content}>{item.content}</p>
                          </div>
                        </div>
                      </td>
                      {visible('category') && <td className="notice-category">{n(`category.${item.category}`)}</td>}
                      <td className="notice-state"><NotificationStatus state={notificationState(item, now)} /></td>
                      {visible('publishedAt') && <td className="notice-date"><NoticeTime value={item.published_at} fallback="—" label={n('table.publishedAt')} /></td>}
                      {visible('expiresAt') && <td className="notice-date"><NoticeTime value={item.expires_at} fallback={n('noExpiry')} label={n('table.expiresAt')} /></td>}
                      <td className="notice-actions">
                        <div>
                          <button type="button" className="admin-list-control notice-edit" disabled={busy} aria-label={n('edit')}
                            title={n('edit')} onClick={() => setEditing(item)}><Pencil size={14} /><span>{n('editAction')}</span></button>
                          <button type="button" className="admin-list-control" disabled={busy} aria-label={toggle}
                            title={toggle} onClick={() => perform(item, 'toggle')}>
                            {published ? <RotateCcw size={14} /> : <Send size={14} />}<span>{toggle}</span>
                          </button>
                          <button type="button" className="admin-list-control notice-delete" disabled={busy} aria-label={n('delete.confirm')}
                            title={n('delete.confirm')} onClick={() => perform(item, 'delete')}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <ListPagination scope="notificationsAdmin" page={page} size={query.size} total={matching.length}
              onChange={updates => { change(updates); toolbar.current?.scrollIntoView?.({ block: 'start' }); }} />
          </>
        )}
      </AdminCard>
      {editing !== undefined && <NotificationDrawer item={editing} onExited={() => setEditing(undefined)} onSaved={load} />}
    </AdminPage>
  );
}
