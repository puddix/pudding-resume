import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Clock3, Pencil, Plus, Radio, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  createAdminNotification, deleteAdminNotification, fetchAdminNotifications,
  publishAdminNotification, unpublishAdminNotification, updateAdminNotification,
} from '../../api/admin';
import { useConfirm } from '../../components/common/ConfirmModal';
import { useToast } from '../../components/common/Toast';
import type { NotificationInput, SiteNotification } from '../../types/notification';
import { getErrorMessage } from '../../utils/errors';
import {
  AdminBadge, AdminButton, AdminCard, AdminFormDrawer, AdminFormModalBody,
  AdminFormModalFooter, AdminFormModalHeader, AdminIconButton, AdminInput,
  AdminPage, AdminPageHeader, AdminSelect,
} from './adminStyles';

type NotificationForm = Omit<NotificationInput, 'published_at' | 'expires_at'> & {
  published_at: string;
  expires_at: string;
};

const emptyForm: NotificationForm = {
  title: '', content: '', category: 'notice', status: 'draft', published_at: '', expires_at: '',
};

function toLocalDateTime(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toPayload(form: NotificationForm): NotificationInput {
  return {
    ...form,
    title: form.title.trim(),
    content: form.content.trim(),
    published_at: form.published_at ? new Date(form.published_at).toISOString() : null,
    expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
  };
}

export default function NotificationsPage() {
  const { t, i18n } = useTranslation('admin');
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [items, setItems] = useState<SiteNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<SiteNotification | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState<NotificationForm>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchAdminNotifications());
    } catch (error) {
      showToast(getErrorMessage(error, t('notificationsAdmin.toast.loadFailed')), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    published: items.filter((item) => item.status === 'published').length,
    draft: items.filter((item) => item.status === 'draft').length,
  }), [items]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDrawerOpen(true);
  };

  const openEdit = (item: SiteNotification) => {
    setEditing(item);
    setForm({
      title: item.title, content: item.content, category: item.category, status: item.status,
      published_at: toLocalDateTime(item.published_at), expires_at: toLocalDateTime(item.expires_at),
    });
    setDrawerOpen(true);
  };

  const save = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      showToast(t('notificationsAdmin.toast.required'), 'info');
      return;
    }
    setSaving(true);
    try {
      if (editing) await updateAdminNotification(editing.id, toPayload(form));
      else await createAdminNotification(toPayload(form));
      showToast(t(editing ? 'notificationsAdmin.toast.updated' : 'notificationsAdmin.toast.created'), 'success');
      setDrawerOpen(false);
      await load();
    } catch (error) {
      showToast(getErrorMessage(error, t('notificationsAdmin.toast.saveFailed')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (item: SiteNotification) => {
    try {
      if (item.status === 'published') {
        await unpublishAdminNotification(item.id);
        showToast(t('notificationsAdmin.toast.unpublished'), 'success');
      } else {
        await publishAdminNotification(item.id);
        showToast(t('notificationsAdmin.toast.published'), 'success');
      }
      await load();
    } catch (error) {
      showToast(getErrorMessage(error, t('notificationsAdmin.toast.publishFailed')), 'error');
    }
  };

  const remove = async (item: SiteNotification) => {
    const accepted = await confirm({
      title: t('notificationsAdmin.delete.title'),
      message: t('notificationsAdmin.delete.message', { title: item.title }),
      confirmText: t('notificationsAdmin.delete.confirm'), confirmVariant: 'danger',
    });
    if (!accepted) return;
    try {
      await deleteAdminNotification(item.id);
      showToast(t('notificationsAdmin.toast.deleted'), 'success');
      await load();
    } catch (error) {
      showToast(getErrorMessage(error, t('notificationsAdmin.toast.deleteFailed')), 'error');
    }
  };

  const locale = i18n.resolvedLanguage || i18n.language || 'zh-CN';
  const formatDate = (value?: string | null) => value
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('notificationsAdmin.notSet');

  return (
    <AdminPage>
      <AdminPageHeader
        title={t('notificationsAdmin.title')}
        description={t('notificationsAdmin.subtitle')}
        meta={<div className="flex gap-2"><AdminBadge tone="success">{t('notificationsAdmin.publishedCount', { count: counts.published })}</AdminBadge><AdminBadge>{t('notificationsAdmin.draftCount', { count: counts.draft })}</AdminBadge></div>}
        actions={<AdminButton variant="primary" onClick={openCreate}><Plus className="h-4 w-4" />{t('notificationsAdmin.create')}</AdminButton>}
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((key) => <div key={key} className="h-48 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/5" />)}</div>
      ) : items.length === 0 ? (
        <AdminCard className="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]"><Bell className="h-6 w-6" /></div>
          <h3 className="text-base font-semibold text-slate-800 dark:text-white">{t('notificationsAdmin.empty')}</h3>
          <p className="mt-2 text-sm text-slate-400">{t('notificationsAdmin.emptyHint')}</p>
        </AdminCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <AdminCard key={item.id} className="flex min-h-[190px] flex-col p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <AdminBadge tone={item.status === 'published' ? 'success' : 'neutral'}>{t(`notificationsAdmin.status.${item.status}`)}</AdminBadge>
                    <AdminBadge tone="brand">{t(`notificationsAdmin.category.${item.category}`)}</AdminBadge>
                  </div>
                  <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                </div>
                <div className="flex shrink-0 gap-1">
                  <AdminIconButton aria-label={t('notificationsAdmin.edit')} onClick={() => openEdit(item)}><Pencil className="h-4 w-4" /></AdminIconButton>
                  <AdminIconButton tone="danger" aria-label={t('notificationsAdmin.delete.confirm')} onClick={() => void remove(item)}><Trash2 className="h-4 w-4" /></AdminIconButton>
                </div>
              </div>
              <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-500 dark:text-slate-400">{item.content}</p>
              <div className="mt-auto flex items-end justify-between gap-4 pt-4">
                <div className="space-y-1 text-xs text-slate-400">
                  <p className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{formatDate(item.published_at)}</p>
                  {item.expires_at && <p>{t('notificationsAdmin.expiresAt', { date: formatDate(item.expires_at) })}</p>}
                </div>
                <AdminButton variant={item.status === 'published' ? 'secondary' : 'primary'} className="h-9 px-3" onClick={() => void togglePublish(item)}>
                  {item.status === 'published' ? <RotateCcw className="h-3.5 w-3.5" /> : <Radio className="h-3.5 w-3.5" />}
                  {t(item.status === 'published' ? 'notificationsAdmin.unpublish' : 'notificationsAdmin.publishNow')}
                </AdminButton>
              </div>
            </AdminCard>
          ))}
        </div>
      )}

      <AdminFormDrawer open={drawerOpen} onClose={() => !saving && setDrawerOpen(false)}>
        <AdminFormModalHeader title={t(editing ? 'notificationsAdmin.form.editTitle' : 'notificationsAdmin.form.createTitle')} onClose={() => setDrawerOpen(false)} />
        <AdminFormModalBody className="space-y-5">
          <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('notificationsAdmin.form.title')}</span><AdminInput value={form.title} maxLength={120} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('notificationsAdmin.form.content')}</span><textarea value={form.content} maxLength={5000} rows={8} onChange={(event) => setForm({ ...form, content: event.target.value })} className="admin-input w-full resize-y rounded-xl border border-[#E6EAF2] bg-white px-3.5 py-3 text-sm leading-6 text-slate-700 outline-none transition-colors focus:border-[var(--theme-accent)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('notificationsAdmin.form.category')}</span><AdminSelect value={form.category} onChange={(category) => setForm({ ...form, category: category as NotificationForm['category'] })} options={['notice', 'update', 'maintenance'].map((value) => ({ value, label: t(`notificationsAdmin.category.${value}`) }))} /></label>
            <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('notificationsAdmin.form.status')}</span><AdminSelect value={form.status} onChange={(status) => setForm({ ...form, status: status as NotificationForm['status'] })} options={['draft', 'published'].map((value) => ({ value, label: t(`notificationsAdmin.status.${value}`) }))} /></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('notificationsAdmin.form.publishedAt')}</span><AdminInput type="datetime-local" value={form.published_at} onChange={(event) => setForm({ ...form, published_at: event.target.value })} /></label>
            <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('notificationsAdmin.form.expiresAt')}</span><AdminInput type="datetime-local" value={form.expires_at} onChange={(event) => setForm({ ...form, expires_at: event.target.value })} /></label>
          </div>
          <p className="text-xs leading-5 text-slate-400">{t('notificationsAdmin.form.scheduleHint')}</p>
        </AdminFormModalBody>
        <AdminFormModalFooter><AdminButton variant="secondary" onClick={() => setDrawerOpen(false)}>{t('notificationsAdmin.form.cancel')}</AdminButton><AdminButton variant="primary" disabled={saving} onClick={() => void save()}>{t(saving ? 'notificationsAdmin.form.saving' : 'notificationsAdmin.form.save')}</AdminButton></AdminFormModalFooter>
      </AdminFormDrawer>
    </AdminPage>
  );
}
