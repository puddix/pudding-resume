import { useEffect, useState, type FormEvent } from 'react';
import { Globe2, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchFontSettings, updateFontSettings } from '../../api/fontSettings';
import { useToast } from '../../components/common/Toast';
import { getErrorMessage } from '../../utils/errors';
import { AdminButton, AdminCard, AdminInput, AdminPage, AdminPageHeader } from './adminStyles';

function isFontCDNURL(value: string): boolean {
  if (!value) return true;
  if (value.length > 2048 || /[\\\s]/.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') &&
      Boolean(url.hostname) && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export default function FontSettingsPage() {
  const { t } = useTranslation('admin', { keyPrefix: 'fontSettings' });
  const { showToast } = useToast();
  const [saved, setSaved] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loadFailed) return;
    let active = true;
    fetchFontSettings().then(settings => {
      if (!active) return;
      const value = settings.font_cdn_base_url?.trim() ?? '';
      setSaved(value);
      setDraft(value);
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [loadFailed]);

  if (draft === null) {
    return (
      <AdminPage>
        <AdminPageHeader title={t('title')} description={t('subtitle')} />
        {loadFailed ? (
          <AdminCard className="admin-list p-6">
            <p role="alert" className="mb-4 text-sm text-slate-500 dark:text-slate-400">{t('loadFailed')}</p>
            <AdminButton onClick={() => setLoadFailed(false)}>{t('retry')}</AdminButton>
          </AdminCard>
        ) : <AdminCard className="admin-list h-48 animate-pulse"><span /></AdminCard>}
      </AdminPage>
    );
  }

  const dirty = draft !== saved;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || saving) return;
    const value = draft.trim().replace(/\/+$/, '');
    if (!isFontCDNURL(value)) {
      showToast(t('invalidUrl'), 'error');
      return;
    }
    setSaving(true);
    try {
      const settings = await updateFontSettings(value);
      const next = settings.font_cdn_base_url?.trim() ?? '';
      setSaved(next);
      setDraft(next);
      showToast(t('saved'), 'success');
    } catch (error) {
      showToast(getErrorMessage(error, t('saveFailed')), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage>
      <AdminPageHeader
        title={t('title')}
        description={t('subtitle')}
        meta={<span className={`admin-pill ${dirty ? 'is-amber' : 'is-green'}`}>{dirty ? t('changed') : t('unchanged')}</span>}
        actions={<>
          <AdminButton disabled={!dirty || saving} onClick={() => setDraft(saved)}>{t('discard')}</AdminButton>
          <AdminButton variant="primary" type="submit" form="font-settings-form" disabled={!dirty || saving}>
            <Save size={16} />{t(saving ? 'saving' : 'save')}
          </AdminButton>
        </>}
      />
      <AdminCard className="admin-list p-6">
        <form id="font-settings-form" onSubmit={save} noValidate>
          <fieldset disabled={saving} className="max-w-3xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="admin-record-icon"><Globe2 size={17} /></span>
              <div>
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t('fieldTitle')}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{t('hint')}</p>
              </div>
            </div>
            <label className="block min-w-0">
              <span className="admin-label">{t('field')}</span>
              <AdminInput
                type="url"
                value={draft}
                maxLength={2048}
                placeholder="https://cdn.example.com/fonts"
                onChange={event => setDraft(event.target.value)}
              />
            </label>
            <p className="text-xs leading-5 text-slate-400 dark:text-slate-500">{t('emptyHint')}</p>
          </fieldset>
        </form>
      </AdminCard>
    </AdminPage>
  );
}
