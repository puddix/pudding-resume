import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, CircleCheck, Clock3, Eye, FilePenLine, FileText, Hourglass, Pencil, Save } from 'lucide-react';
import { createAdminNotification, updateAdminNotification } from '../../api/admin';
import { NotificationContent, NotificationIcon } from '../../components/common/NotificationContent';
import { useToast } from '../../components/common/Toast';
import type { NotificationInput, SiteNotification } from '../../types/notification';
import { getErrorMessage } from '../../utils/errors';
import { AdminDateTimePicker, isLocalMinute, localMinute } from './AdminDateTimePicker';
import { AdminSegments, ListSelect, RecordHeading } from './AdminListControls';
import { AdminButton, AdminFormDrawer, AdminInput } from './adminStyles';
import { useDrawerClose } from './useDrawerClose';

export const categories = ['notice', 'update', 'maintenance'] as const;
const statuses = ['draft', 'published'] as const;

export function notificationState(item: Pick<NotificationInput, 'status' | 'published_at' | 'expires_at'>, now: number) {
  if (item.status === 'draft') return 'draft';
  if (item.expires_at && Date.parse(item.expires_at) <= now) return 'expired';
  if (item.published_at && Date.parse(item.published_at) > now) return 'scheduled';
  return 'published';
}

export function NotificationStatus({ state }: { state: ReturnType<typeof notificationState> }) {
  const { t } = useTranslation('admin', { keyPrefix: 'notificationsAdmin' });
  const [Icon, color] = ({
    published: [CircleCheck, 'is-green'], draft: [FilePenLine, 'is-amber'],
    scheduled: [Clock3, 'is-blue'], expired: [Hourglass, ''],
  } as const)[state];
  return <span className={`admin-pill ${color}`}><Icon size={13} />{t(state === 'published' || state === 'draft' ? `status.${state}` : state)}</span>;
}

function initialValues(item: SiteNotification | null) {
  return {
    title: item?.title ?? '', content: item?.content ?? '',
    category: item?.category ?? 'notice', status: item?.status ?? 'draft',
    published_at: localMinute(item?.published_at), expires_at: localMinute(item?.expires_at),
  };
}

export function NotificationDrawer({ item, onExited, onSaved }: {
  item: SiteNotification | null;
  onExited: () => void;
  onSaved: () => void;
}) {
  const { t, i18n } = useTranslation('admin', { keyPrefix: 'notificationsAdmin' });
  const { t: admin } = useTranslation('admin');
  const { showToast } = useToast();
  const [open, setOpen] = useState(true);
  const [initial] = useState(() => initialValues(item));
  const [form, setForm] = useState(initial);
  const [panel, setPanel] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const dirty = (Object.keys(form) as (keyof typeof form)[]).some(key => form[key] !== initial[key]);
  const close = useDrawerClose({ busy: saving, dirty, message: t('discardMessage'), onClose: () => setOpen(false) });
  const title = t(item ? 'form.editTitle' : 'form.createTitle');
  // Keep the original instant when a minute-resolution field is untouched.
  const published_at = form.published_at === initial.published_at ? item?.published_at : form.published_at;
  const expires_at = form.expires_at === initial.expires_at ? item?.expires_at : form.expires_at;
  const invalidStart = !!form.published_at && !isLocalMinute(form.published_at);
  const invalidEnd = !!form.expires_at && !isLocalMinute(form.expires_at);
  const state = notificationState({
    status: form.status, published_at: invalidStart ? null : published_at, expires_at: invalidEnd ? null : expires_at,
  }, Date.now());
  const changesStatus = !item || form.status !== initial.status || form.published_at !== initial.published_at;
  const timeError = () => {
    if (invalidStart || invalidEnd) return admin('dateTime.invalid');
    const start = published_at ? Date.parse(published_at) : form.status === 'published' ? Date.now() : -Infinity;
    return expires_at && Date.parse(expires_at) <= start ? t('invalidTime') : '';
  };
  const error = timeError();

  const save = async () => {
    if (saving) return;
    const invalid = timeError();
    if (!form.title.trim() || !form.content.trim() || invalid) {
      setPanel('write');
      showToast(invalid || t('toast.required'), 'info');
      return;
    }
    setSaving(true);
    try {
      const payload: NotificationInput = {
        ...form, title: form.title.trim(), content: form.content.trim(),
        published_at: published_at ? new Date(published_at).toISOString() : null,
        expires_at: expires_at ? new Date(expires_at).toISOString() : null,
      };
      if (item) await updateAdminNotification(item.id, payload);
      else await createAdminNotification(payload);
      showToast(t(item ? 'toast.updated' : 'toast.created'), 'success');
      setOpen(false);
      onSaved();
    } catch (error) {
      showToast(getErrorMessage(error, t('toast.saveFailed')), 'error');
      setSaving(false);
    }
  };

  return (
    <AdminFormDrawer open={open} onClose={close} onExited={onExited} ariaLabel={title} className="admin-list admin-record notice-drawer">
      <header>
        <RecordHeading
          icon={<NotificationIcon category={form.category} />} title={form.title.trim() || title}
          subtitle={form.title.trim() ? `${title} · ${t(`category.${form.category}`)}` : t(`category.${form.category}`)}
          badge={!error && (changesStatus && state === 'published' ? <span className="admin-pill is-blue">{t('immediate')}</span> : <NotificationStatus state={state} />)}
          onClose={close} disabled={saving}
        />
        <AdminSegments label={title} value={panel} onChange={setPanel}
          options={[[ 'write', t('write'), Pencil ], [ 'preview', t('preview'), Eye ]]} />
      </header>
      <div className="admin-record-body" key={panel} data-list-scroll>
        {panel === 'write' ? (
          <fieldset disabled={saving} className="admin-form min-w-0">
            <section>
              <h3 className="admin-section-title"><FileText />{t('editor')}</h3>
              <div>
                <label className="admin-label" htmlFor="notice-title">{t('form.title')}<small aria-hidden>{form.title.length} / 120</small></label>
                <AdminInput id="notice-title" autoFocus={!item} placeholder={t('titleHint')} value={form.title} maxLength={120}
                  onChange={event => setForm({ ...form, title: event.target.value })} />
              </div>
              <div>
                <label className="admin-label" htmlFor="notice-body">{t('form.content')}<small aria-hidden>{form.content.length} / 5000</small></label>
                <textarea className="admin-input" id="notice-body" value={form.content} placeholder={t('bodyHint')} maxLength={5000}
                  onChange={event => setForm({ ...form, content: event.target.value })} />
              </div>
            </section>
            <section>
              <h3 className="admin-section-title"><CalendarClock />{t('publication')}</h3>
              <div className="notice-options">
                <div>
                  <span className="admin-label">{t('form.category')}</span>
                  <ListSelect label={t('form.category')} buttonLabel={t('form.category')} value={form.category}
                    options={categories.map(key => [key, t(`category.${key}`)])} onChange={category => setForm({ ...form, category })} />
                </div>
                <div>
                  <span className="admin-label">{t('form.status')}</span>
                  <ListSelect label={t('form.status')} buttonLabel={t('form.status')} value={form.status}
                    options={statuses.map(key => [key, t(`status.${key}`)])} onChange={status => setForm({ ...form, status })} />
                </div>
                <AdminDateTimePicker label={t('form.publishedAt')} value={form.published_at} invalid={invalidStart}
                  onChange={published_at => setForm({ ...form, published_at })} />
                <AdminDateTimePicker label={t('form.expiresAt')} value={form.expires_at} invalid={invalidEnd || (!invalidStart && !!error)}
                  onChange={expires_at => setForm({ ...form, expires_at })} />
              </div>
              {error ? <p className="text-xs text-red-500" role="alert">{error}</p>
                : <p className="admin-caption">{t('form.scheduleHint')}</p>}
            </section>
          </fieldset>
        ) : (
          <section className="notice-preview">
            <h3 className="admin-section-title"><Eye />{t('preview')}</h3>
            <p className="admin-caption">{t('previewHint')}</p>
            <div className="notice-example">
              <NotificationContent isRead={false} locale={i18n.resolvedLanguage || i18n.language}
                item={{ ...form, published_at: invalidStart ? null : published_at, title: form.title.trim() || t('form.title'), content: form.content.trim() || t('form.content'), created_at: new Date().toISOString() }} />
            </div>
            {error ? <p className="text-xs text-red-500" role="alert">{error}</p>
              : state === 'scheduled' && <p className="admin-caption">{t('schedule', { time: form.published_at.replace('T', ' ') })}</p>}
          </section>
        )}
      </div>
      <footer>
        {dirty && <span className="admin-caption mr-auto">{t('changed')}</span>}
        <AdminButton disabled={saving} onClick={close}>{t('form.cancel')}</AdminButton>
        <AdminButton variant="primary" disabled={saving} onClick={save}>
          <Save size={15} />{t(saving ? 'form.saving' : 'form.save')}
        </AdminButton>
      </footer>
    </AdminFormDrawer>
  );
}
