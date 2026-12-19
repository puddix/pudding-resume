import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Compass, Copyright, Eye, Link2, Monitor, Plus, Save, Share2, Smartphone, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchFooterSettings, updateFooterSettings } from '../../api/footer';
import { useToast } from '../../components/common/Toast';
import { FooterContent } from '../../components/home/Footer';
import { builtInFooterLabels, githubUsername, isFooterUrl, type FooterLink, type FooterSettings } from '../../config/siteSettings';
import { getErrorMessage } from '../../utils/errors';
import { AdminSegments } from './AdminListControls';
import { AdminButton, AdminCard, AdminIconButton, AdminInput, AdminPage, AdminPageHeader } from './adminStyles';

const sections = ['explore', 'social', 'info'] as const;
type Section = typeof sections[number];
type TextField = Exclude<keyof FooterSettings, 'explore_links'>;

const sectionIcons = { explore: Compass, social: Share2, info: Copyright };

export default function FooterPage() {
  const { t } = useTranslation('admin', { keyPrefix: 'footerAdmin' });
  const { t: home } = useTranslation('homepage');
  const { showToast } = useToast();
  const [section, setSection] = useState<Section>('explore');
  const [saved, setSaved] = useState<FooterSettings | null>(null);
  const [draft, setDraft] = useState<FooterSettings | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'wide' | 'narrow'>('wide');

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

  if (!draft || !saved) {
    return (
      <AdminPage className="admin-workspace footer-admin">
        <AdminPageHeader title={t('title')} description={t('subtitle')} />
        {loadFailed ? (
          <AdminCard className="admin-list footer-load-error">
            <p role="alert">{t('loadFailed')}</p>
            <AdminButton onClick={() => setLoadFailed(false)}>{t('retry')}</AdminButton>
          </AdminCard>
        ) : <div className="admin-list-empty h-72 animate-pulse" role="status" />}
      </AdminPage>
    );
  }

  const links = draft.explore_links;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const SectionIcon = sectionIcons[section];
  const updateLink = (index: number, change: Partial<FooterLink>) => {
    setDraft({ ...draft, explore_links: links.map((link, i) => i === index ? { ...link, ...change } : link) });
  };
  const moveLink = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= links.length) return;
    const reordered = [...links];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setDraft({ ...draft, explore_links: reordered });
  };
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
      <span className="admin-label">{t(`fields.${name}`)}</span>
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
    <AdminPage className="admin-workspace footer-admin">
      <AdminPageHeader
        title={t('title')}
        description={t('subtitle')}
        meta={<span className={`admin-pill ${dirty ? 'is-amber' : 'is-green'}`}>{dirty ? t('changed') : t('unchanged')}</span>}
        actions={<>
          <AdminButton disabled={!dirty || saving} onClick={() => setDraft(saved)}>{t('discard')}</AdminButton>
          <AdminButton variant="primary" type="submit" form="footer-form" disabled={!dirty || saving}>
            <Save size={16} />{t(saving ? 'saving' : 'save')}
          </AdminButton>
        </>}
      />

      <AdminCard className="admin-list footer-editor">
        <div className="footer-editor-header">
          <AdminSegments label={t('title')} value={section} onChange={setSection}
            options={sections.map(key => [key, t(`sections.${key}`), sectionIcons[key]])} />
          <span className="admin-caption">{t('defaultTitle')}</span>
        </div>
        <form id="footer-form" onSubmit={save} noValidate>
          <fieldset disabled={saving} className="admin-form footer-fields">
            <div className="footer-section-heading">
              <div><span className="admin-record-icon"><SectionIcon size={17} /></span><div><h3>{t(`sections.${section}`)}</h3><p>{t(`hints.${section}`)}</p></div></div>
              {section === 'explore' && <span className="admin-pill">{links.length} / 10</span>}
            </div>
            {section === 'explore' && <>
              <label className="block min-w-0"><span className="admin-label">{t('fields.explore_title')}</span>
                <AdminInput value={draft.explore_title} placeholder={home('footer.exploreTitle')} maxLength={60}
                  onChange={event => setDraft({ ...draft, explore_title: event.target.value })} />
              </label>
              <div className="footer-link-table" role="list" aria-label={t('links')}>
                <div className="footer-link-table-head" aria-hidden>
                  <span>{t('order')}</span><span>{t('name')}</span><span>{t('address')}</span><span>{t('actions')}</span>
                </div>
                {links.map(({ label, url }, index) => {
                  const labelKey = url.startsWith('/') && builtInFooterLabels[url];
                  return (
                    <div className="footer-link-row" role="listitem" key={index}>
                      <span className="footer-link-order">{index + 1}</span>
                      <AdminInput aria-label={t('linkLabel', { index: index + 1 })} placeholder={labelKey ? home(labelKey) : t('namePlaceholder')}
                        maxLength={60} value={label} onChange={event => updateLink(index, { label: event.target.value })} />
                      <div className="footer-address-field">
                        <AdminInput aria-label={t('linkUrl', { index: index + 1 })} placeholder="/about" maxLength={2048} value={url}
                          onChange={event => updateLink(index, { url: event.target.value })} />
                        {isFooterUrl(url, true) && <Link2 size={14} aria-hidden />}
                      </div>
                      <div className="footer-link-actions">
                        <AdminIconButton type="button" aria-label={t('moveUp', { index: index + 1 })} disabled={index === 0} onClick={() => moveLink(index, -1)}><ArrowUp size={15} /></AdminIconButton>
                        <AdminIconButton type="button" aria-label={t('moveDown', { index: index + 1 })} disabled={index === links.length - 1} onClick={() => moveLink(index, 1)}><ArrowDown size={15} /></AdminIconButton>
                        <AdminIconButton type="button" tone="danger" aria-label={t('removeLink', { index: index + 1 })} onClick={() => setDraft({ ...draft, explore_links: links.filter((_, i) => i !== index) })}><Trash2 size={15} /></AdminIconButton>
                      </div>
                    </div>
                  );
                })}
                {!links.length && <p className="footer-link-empty">{t('noLinks')}</p>}
              </div>
              <AdminButton type="button" disabled={links.length >= 10} onClick={() => setDraft({ ...draft, explore_links: [...links, { label: '', url: '' }] })}><Plus size={16} />{t('addLink')}</AdminButton>
            </>}
            {section === 'social' && <>
              <div className="footer-form-grid">
                {field('social_title', 60, home('footer.socialTitle'))}
                {field('email', 254, 'contact@example.com')}
                {field('github_name', 60, githubUsername(draft.github_url))}
                {field('github_url', 2048, 'https://github.com/…')}
                {field('qq_group_number', 20)}
              </div>
            </>}
            {section === 'info' && <>
              {field('info_title', 60, home('footer.infoTitle'))}
              <div className="footer-form-grid">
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

      <section className="footer-preview-section">
        <div className="footer-preview-heading">
          <div><Eye size={16} /><h3>{t('preview')}</h3></div>
          <AdminSegments label={t('devices')} value={previewDevice} onChange={setPreviewDevice}
            options={[['wide', t('wide'), Monitor], ['narrow', t('narrow'), Smartphone]]} />
        </div>
        <div className={`homepage-root footer-viewport footer-preview-canvas is-${previewDevice}`} onClickCapture={event => { if ((event.target as Element).closest('a')) event.preventDefault(); }}>
          <FooterContent settings={draft} />
          <p className="footer-preview-empty">{t('empty')}</p>
        </div>
      </section>
    </AdminPage>
  );
}
