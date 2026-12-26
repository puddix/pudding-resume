import { useEffect, useState } from 'react';
import {
  ChevronDown, FileInput, FilePlus2, FileText, History, Languages, LoaderCircle, LockKeyhole,
  RotateCcw, Save, ScanSearch, Send, ShieldCheck, Sparkles, SquarePen, Target, Trash2, type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchPrompts, fetchVersions, updatePrompt, type PromptAction, type PromptCatalog, type PromptItem, type PromptVersion } from '../../api/aiPrompts';
import { useConfirm } from '../../components/common/ConfirmModal';
import { useToast } from '../../components/common/Toast';
import { ApiError } from '../../utils/api';
import { getErrorMessage } from '../../utils/errors';
import { AdminButton, AdminCard, AdminPage, AdminPageHeader } from './adminStyles';
import { PromptPreview } from './PromptPreview';

const featureIcons: Record<string, LucideIcon> = {
  polish: Sparkles, translate: Languages, diagnose: ScanSearch,
  ats: Target, import: FileInput, generate: FilePlus2,
};

export default function AIPromptsPage() {
  const { t, i18n } = useTranslation('admin', { keyPrefix: 'prompts' });
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<PromptCatalog>();
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [versions, setVersions] = useState<PromptVersion[]>();
  const [loadingVersions, setLoadingVersions] = useState(false);

  useEffect(() => {
    if (failed) return;
    let active = true;
    fetchPrompts().then(data => {
      if (!active) return;
      const first = data.items[0];
      setSelected(first.key);
      setContent(first.draft || first.published);
      setCatalog(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [failed]);

  const item = catalog?.items.find(row => row.key === selected);
  const dirty = !!item && content !== (item.draft || item.published);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!catalog || !item) return (
    <AdminPage>
      <AdminPageHeader title={t('title')} description={t('subtitle')} />
      {failed ? <AdminButton onClick={() => setFailed(false)}>{t('retry')}</AdminButton>
        : <div className="h-48 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/5" />}
    </AdminPage>
  );

  const choose = async (next: PromptItem) => {
    if (next.key === selected) return;
    if (dirty && !await confirm({ title: t('leave'), message: t('unsaved'), confirmText: t('continue') })) return;
    setSelected(next.key);
    setContent(next.draft || next.published);
    setVersions(undefined);
  };

  const change = async (action: PromptAction, version?: number) => {
    if (action !== 'draft' && !await confirm({
      title: t(action), message: t(action + 'Confirm', { version }), confirmText: t(action),
      confirmVariant: action === 'discard' ? 'danger' : 'theme',
    })) return;
    setSaving(true);
    try {
      const body = action === 'publish' || action === 'draft' ? content.trim() : undefined;
      const next = await updatePrompt(item, action, body, version);
      setCatalog({ ...catalog, items: catalog.items.map(row => row.key === next.key ? next : row) });
      setContent(next.draft || next.published);
      setVersions(undefined);
      showToast(t(action === 'draft' ? 'saved' : action === 'discard' ? 'discarded' : 'published', { version: next.version }), 'success');
    } catch (error) {
      showToast(error instanceof ApiError && error.status === 409 ? t('conflict') : getErrorMessage(error, t('failed')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const history = async () => {
    if (versions) { setVersions(undefined); return; }
    setLoadingVersions(true);
    try {
      setVersions(await fetchVersions(selected));
    } catch (error) {
      showToast(getErrorMessage(error, t('failed')), 'error');
    } finally {
      setLoadingVersions(false);
    }
  };

  const disabled = saving || loadingVersions;
  const valid = !!content.trim() && Array.from(content).length <= 12000;
  const groups = new Map<string, PromptItem[]>();
  for (const row of catalog.items) {
    const feature = row.key.split('-')[0];
    const group = groups.get(feature) ?? [];
    group.push(row);
    groups.set(feature, group);
  }
  const [feature, language] = selected.split('-');
  const variants = groups.get(feature) ?? [];
  const modified = dirty || !!item.draft;

  return (
    <AdminPage className="admin-workspace">
      <AdminPageHeader title={t('title')} description={t('subtitle')}
        actions={<>
          <AdminButton disabled={disabled || !dirty || !valid} onClick={() => change('draft')}>
            <Save size={15} />{t('draft')}
          </AdminButton>
          <AdminButton variant="primary" disabled={disabled || !valid || content.trim() === item.published}
            onClick={() => change('publish')}>
            <Send size={15} />{t('publish')}
          </AdminButton>
        </>}
      />
      <AdminCard className="admin-list prompt-workspace">
        <div className="prompt-features" role="group" aria-label={t('features')}>
          {Array.from(groups, ([key, rows]) => {
            const Icon = featureIcons[key] ?? FileText;
            const drafts = rows.filter(row => row.draft);
            const sameLanguage = language ? rows.find(row => row.key.endsWith('-' + language)) : undefined;
            const target = sameLanguage ?? drafts[0] ?? rows[0];
            return (
              <button key={key} disabled={disabled} aria-pressed={feature === key}
                title={rows.map(row => t('names.' + row.key) + ' · v' + row.version + ' · ' +
                  t(row.published === row.default ? 'builtin' : 'custom') + (row.draft ? ' · ' + t('hasDraft') : '')).join('\n')}
                onClick={() => { if (key !== feature) void choose(target); }}>
                <Icon size={16} />{t('tasks.' + key)}
                {drafts.length > 0 && <span className="prompt-draft-dot"><span className="sr-only">{t('hasDraft')}</span></span>}
              </button>
            );
          })}
        </div>
        <div className="prompt-columns">
          <section className="prompt-panel prompt-editor">
            <div className="prompt-heading">
              <span className="admin-record-icon"><SquarePen size={17} /></span>
              <div>
                <h3>{t('editing')}</h3>
                <div className="admin-caption flex flex-wrap items-center gap-x-2">
                  <span className="prompt-live">{t('live', { version: item.version })}</span>
                  <span>·</span>{t(item.published === item.default ? 'builtin' : 'custom')}
                  {modified && <span className="admin-pill is-amber">{t(dirty ? 'dirty' : 'hasDraft')}</span>}
                </div>
              </div>
              {variants.length > 1 && (
                <div role="group" aria-label={t('language')} className="admin-segments ml-auto">
                  {variants.map(row => (
                    <button key={row.key} disabled={disabled} aria-pressed={selected === row.key} onClick={() => choose(row)}>
                      {t(row.key.endsWith('-en') ? 'english' : 'chinese')}
                      {row.draft && <span className="prompt-draft-dot"><span className="sr-only">{t('hasDraft')}</span></span>}
                    </button>
                  ))}
                </div>
              )}
              {selected === 'translate' && <span className="admin-pill is-blue ml-auto">{t('direction')}</span>}
            </div>
            <div>
              <div className="admin-label">
                <label htmlFor="prompt-editor">{t('editor')}</label>
                <small className="tabular-nums">{Array.from(content).length} / 12000</small>
              </div>
              <textarea id="prompt-editor" key={selected} value={content} disabled={saving} spellCheck={false}
                className="prompt-area" rows={12} maxLength={12000} onChange={e => setContent(e.target.value)} />
              <div className="prompt-tools">
                <button disabled={disabled || content === item.default} onClick={() => setContent(item.default)}>
                  <RotateCcw size={13} />{t('reset')}
                </button>
                {item.draft && <button disabled={disabled} onClick={() => change('discard')}>
                  <Trash2 size={13} />{t('discard')}
                </button>}
              </div>
            </div>
            <div key={selected} className="prompt-folds">
              {content !== item.published && (
                <details>
                  <summary><FileText />{t('online')} · v{item.version}<ChevronDown /></summary>
                  <pre>{item.published}</pre>
                </details>
              )}
              <details>
                <summary><LockKeyhole />{t('rules')}<ChevronDown /></summary>
                <pre>{item.rules}</pre>
              </details>
              <button className="prompt-history" aria-expanded={!!versions} disabled={disabled} onClick={history}>
                <History />{t(versions ? 'hideHistory' : 'history')}
                {loadingVersions ? <LoaderCircle className="animate-spin" /> : <ChevronDown />}
              </button>
              {versions?.length === 0 && <p className="admin-caption pb-3">{t('empty')}</p>}
              {versions?.map(v => (
                <details className="prompt-version" key={v.version}>
                  <summary>
                    <span className="admin-pill is-blue">v{v.version}</span>
                    <span className="truncate">{v.author || t('builtin')}</span>
                    {v.author && <time className="admin-caption" dateTime={v.created_at}>{new Date(v.created_at).toLocaleString(i18n.language)}</time>}
                    <ChevronDown />
                  </summary>
                  <pre>{v.content}</pre>
                  {v.version < item.version && <AdminButton className="mb-3" disabled={disabled} onClick={() => change('rollback', v.version)}>
                    <RotateCcw size={14} />{t('rollback')}
                  </AdminButton>}
                </details>
              ))}
            </div>
          </section>
          <PromptPreview key={selected} item={item} content={content} officialModel={catalog.official_model} />
        </div>
        <p className="prompt-footnote admin-caption"><ShieldCheck size={15} />{t('privacy')}</p>
      </AdminCard>
    </AdminPage>
  );
}
