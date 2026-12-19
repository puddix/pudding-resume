import { useEffect, useState, type FormEvent } from 'react';
import { Eye, Plus, Save, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchFooterSettings, updateFooterSettings } from '../../api/footer';
import { useToast } from '../../components/common/Toast';
import { FooterContent } from '../../components/home/Footer';
import { builtInFooterLabels, githubUsername, isFooterUrl, type FooterLink, type FooterSettings } from '../../config/siteSettings';
import { getErrorMessage } from '../../utils/errors';
import { AdminButton, AdminCard, AdminIconButton, AdminInput, AdminPage, AdminPageHeader } from './adminStyles';

const sections = ['explore', 'social', 'info'] as const;
type Section = typeof sections[number];
type TextField = Exclude<keyof FooterSettings, 'explore_links'>;

export default function FooterPage() {
  const { t } = useTranslation('admin', { keyPrefix: 'footerAdmin' });
  const { t: home } = useTranslation('homepage');
  const { showToast } = useToast();
  const [section, setSection] = useState<Section>('explore');
  const [saved, setSaved] = useState<FooterSettings | null>(null);
  const [draft, setDraft] = useState<FooterSettings | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loadFailed) return;
    let active = true;
    fetchFooterSettings().then(settings => {
      if (!active) return;
      setSaved(settings);
      setDraft(settings);
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [loadFailed]);

  if (!draft) {
    return (
      <AdminPage>
        <AdminPageHeader title={t('title')} />
        {loadFailed ? (
          <AdminCard className="flex items-center justify-between gap-4 p-5">
            <p role="alert" className="text-sm">{t('loadFailed')}</p>
            <AdminButton onClick={() => setLoadFailed(false)}>{t('retry')}</AdminButton>
          </AdminCard>
        ) : <div className="h-72 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/5" />}
      </AdminPage>
    );
  }

  const links = draft.explore_links;
  const updateLink = (index: number, change: Partial<FooterLink>) => {
    setDraft({ ...draft, explore_links: links.map((link, i) => i === index ? { ...link, ...change } : link) });
  };
  const dirty = draft !== saved;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || saving) return;
    const invalidLink = links.findIndex(link => !isFooterUrl(link.url.trim(), true));
    if (invalidLink >= 0) {
      setSection('explore');
      showToast(t('invalidLink', { index: invalidLink + 1 }), 'error');
      return;
    }
    for (const key of ['github_url', 'icp_url', 'police_url'] as const) {
      const value = draft[key].trim();
      if (value && !isFooterUrl(value)) {
        setSection(key === 'github_url' ? 'social' : 'info');
        showToast(t('invalidUrl', { field: t(`fields.${key}`) }), 'error');
        return;
      }
    }
    if (!/^\d{0,20}$/.test(draft.qq_group_number.trim())) {
      setSection('social');
      showToast(t('invalidQQGroupNumber'), 'error');
      return;
    }
    if (draft.email.trim() && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(draft.email.trim())) {
      setSection('social');
      showToast(t('invalidEmail'), 'error');
      return;
    }
    setSaving(true);
    try {
      const settings = await updateFooterSettings(draft);
      setSaved(settings);
      setDraft(settings);
      showToast(t('saved'), 'success');
    } catch (error) {
      showToast(getErrorMessage(error, t('saveFailed')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const field = (name: TextField, maxLength: number, placeholder?: string) => (
    <label className="block min-w-0">
      <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">{t(`fields.${name}`)}</span>
      <AdminInput
        type={name.endsWith('_url') ? 'url' : name === 'email' ? 'email' : 'text'}
        inputMode={name === 'qq_group_number' ? 'numeric' : undefined}
        value={draft[name]}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={event => setDraft({ ...draft, [name]: event.target.value })}
      />
    </label>
  );

  return (
    <AdminPage>
      <AdminPageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={<>
          <AdminButton disabled={!dirty || saving} onClick={() => setDraft(saved)}>{t('discard')}</AdminButton>
          <AdminButton variant="primary" type="submit" form="footer-form" disabled={!dirty || saving}>
            <Save size={16} />{t(saving ? 'saving' : 'save')}
          </AdminButton>
        </>}
      />

      <AdminCard>
        <div className="flex flex-wrap gap-1 border-b border-gray-100 p-3 dark:border-white/10">
          {sections.map(key => (
            <button
              type="button" key={key} aria-pressed={section === key} onClick={() => setSection(key)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${section === key
                ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]'
                : 'text-slate-500 hover:bg-gray-50 dark:text-slate-400 dark:hover:bg-white/5'}`}
            >
              {t(`sections.${key}`)}
            </button>
          ))}
        </div>
        <form id="footer-form" onSubmit={save} noValidate>
          <fieldset disabled={saving} className="min-w-0 space-y-4 p-4 sm:p-6">
            <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">{t(`hints.${section}`)}</p>
            {section === 'explore' && <>
              {field('explore_title', 60, home('footer.exploreTitle'))}
              {links.map(({ label, url }, index) => {
                const labelKey = url.startsWith('/') && builtInFooterLabels[url];
                return (
                  <div key={index} className="flex items-center gap-2">
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[2fr_3fr]">
                      <AdminInput
                        aria-label={t('linkLabel', { index: index + 1 })}
                        placeholder={labelKey ? home(labelKey) : t('namePlaceholder')}
                        maxLength={60} value={label}
                        onChange={event => updateLink(index, { label: event.target.value })}
                      />
                      <AdminInput
                        aria-label={t('linkUrl', { index: index + 1 })}
                        placeholder="/about" maxLength={2048} value={url}
                        onChange={event => updateLink(index, { url: event.target.value })}
                      />
                    </div>
                    <AdminIconButton
                      type="button" tone="danger" aria-label={t('removeLink', { index: index + 1 })}
                      onClick={() => setDraft({ ...draft, explore_links: links.filter((_, i) => i !== index) })}
                    >
                      <Trash2 size={16} />
                    </AdminIconButton>
                  </div>
                );
              })}
              <AdminButton
                type="button" disabled={links.length >= 10}
                onClick={() => setDraft({ ...draft, explore_links: [...links, { label: '', url: '' }] })}
              >
                <Plus size={16} />{t('addLink')}
              </AdminButton>
            </>}
            {section === 'social' && <>
              <div className="grid gap-4 sm:grid-cols-2">
                {field('social_title', 60, home('footer.socialTitle'))}
                {field('email', 254, 'contact@example.com')}
                {field('github_name', 60, githubUsername(draft.github_url))}
                {field('github_url', 2048, 'https://github.com/…')}
                {field('qq_group_number', 20)}
              </div>
            </>}
            {section === 'info' && <>
              {field('info_title', 60, home('footer.infoTitle'))}
              <div className="grid gap-4 sm:grid-cols-2">
                {field('icp_number', 100)}
                {field('icp_url', 2048, 'https://beian.miit.gov.cn/')}
                {field('police_number', 100)}
                {field('police_url', 2048, 'https://beian.mps.gov.cn/…')}
              </div>
              {field('copyright', 300)}
            </>}
          </fieldset>
        </form>
      </AdminCard>

      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Eye size={16} />{t('preview')}
        </h3>
        <div
          className="homepage-root rounded-2xl border border-gray-100 bg-[var(--homepage-paper)] dark:border-white/10"
          onClickCapture={event => { if ((event.target as Element).closest('a')) event.preventDefault(); }}
        >
          <FooterContent settings={draft} />
          <p className="hidden p-8 text-center text-sm text-slate-500 only:block dark:text-slate-400">{t('empty')}</p>
        </div>
      </section>
    </AdminPage>
  );
}
