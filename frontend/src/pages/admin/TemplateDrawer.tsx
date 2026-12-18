import { lazy, Suspense, useDeferredValue, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlignLeft, Braces, Check, CircleAlert, CircleCheck, Eye, FileText, Monitor,
  Plus, RefreshCw, Save, Settings2, Tags, X,
} from 'lucide-react';
import type { AdminCategory, AdminTemplateInput, AdminTemplateItem } from '../../types/admin';
import type { ResumeData, ThemeLibraryEntry } from '../../types/resume';
import { useConfirm } from '../../components/common/ConfirmModal';
import { AdminButton, AdminFormDrawer, AdminInput } from './adminStyles';
import { ListSelect } from './AdminListControls';
import { LayoutGlyph, TemplateStatus } from './TemplateTable';

const TemplatePreview = lazy(() => import('./TemplatePreview'));

export type TemplateForm = Omit<AdminTemplateInput, 'content'> & { content: string };

function hasChanges(form: TemplateForm, initial: TemplateForm) {
  return form.name !== initial.name || form.content !== initial.content
    || form.layout_id !== initial.layout_id || form.status !== initial.status
    || form.sort_order !== initial.sort_order || form.category_ids.length !== initial.category_ids.length
    || form.category_ids.some(id => !initial.category_ids.includes(id));
}

function hasResumeContent(data: ResumeData) {
  const profile = data.personalInfo;
  return Boolean(profile && Object.values(profile).some(value => typeof value === 'string' && value.trim())
    || profile?.customFields?.length || data.summary || data.skills?.length || data.projects?.length
    || data.education?.length || data.workExperience?.length || data.honors?.length || data.customSections?.length);
}

export function parseTemplateContent(value: string): ResumeData | null {
  try {
    const data = JSON.parse(value);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

const panels = [
  ['settings', Settings2], ['json', Braces], ['preview', Eye],
] as const;

interface DrawerProps {
  open: boolean;
  item: AdminTemplateItem | null;
  initialForm: TemplateForm;
  form: TemplateForm;
  themes: ThemeLibraryEntry[];
  loadingThemes: boolean;
  onReloadThemes: () => void;
  categories: AdminCategory[];
  onCreateCategory: (name: string) => Promise<boolean>;
  onChange: (form: TemplateForm) => void;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
  onExited: () => void;
}

export function TemplateDrawer({
  open, item, initialForm, form, themes, loadingThemes, onReloadThemes, categories, onCreateCategory,
  onChange, saving, onSave, onClose, onExited,
}: DrawerProps) {
  const { t } = useTranslation('admin', { keyPrefix: 'templatesAdmin' });
  const { confirm } = useConfirm();
  const confirming = useRef(false);
  const [panel, setPanel] = useState<typeof panels[number][0]>('settings');
  const [categoryName, setCategoryName] = useState('');
  const [creating, setCreating] = useState(false);
  const busy = creating || saving;
  const content = useMemo(() => parseTemplateContent(form.content), [form.content]);
  const preview = useDeferredValue(content);
  const themeOptions: [string, string][] = themes.map(entry => [entry.layoutId, entry.name]);
  const original = item?.default_theme;
  if (original && !themeOptions.some(([layout]) => layout === original.layout_id)) {
    themeOptions.unshift([original.layout_id, original.name]);
  }
  const themeName = themeOptions.find(([layout]) => layout === form.layout_id)?.[1];
  const available = categories.filter(category => category.status === 'enabled' || form.category_ids.includes(category.id));
  const update = <K extends keyof TemplateForm>(key: K, value: TemplateForm[K]) => onChange({ ...form, [key]: value });
  const title = t(item ? 'form.editTitle' : 'form.createTitle');
  const close = async () => {
    if (busy || confirming.current) return;
    if (categoryName.trim() || hasChanges(form, initialForm)) {
      confirming.current = true;
      try {
        const discard = await confirm({
          title: t('discard.title'),
          message: t('discard.message'),
          cancelText: t('discard.cancel'),
          confirmText: t('discard.confirm'),
          confirmVariant: 'danger',
        });
        if (!discard) return;
      } finally {
        confirming.current = false;
      }
    }
    onClose();
  };
  const createCategory = async () => {
    const name = categoryName.trim();
    if (!name || busy) return;
    setCreating(true);
    try {
      if (await onCreateCategory(name)) setCategoryName('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AdminFormDrawer open={open} onClose={close} onExited={onExited} ariaLabel={title} className="admin-list template-drawer">
      <header>
        <div className="template-heading">
          <LayoutGlyph layout={form.layout_id} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 title={form.name}>{form.name.trim() || title}</h2>
              <TemplateStatus status={form.status} pending={item?.status !== form.status} />
            </div>
            <p>{item ? title : t('form.newHint')}{item?.updated_at && ` · ${t('form.lastUpdate', { date: item.updated_at.slice(0, 10) })}`}</p>
          </div>
          <button type="button" className="template-close" disabled={busy} aria-label={t('form.close')} onClick={close}><X size={18} /></button>
        </div>
        <div className="template-tabs" role="group" aria-label={title}>
          {panels.map(([key, Icon]) => (
            <button key={key} type="button" aria-pressed={panel === key} onClick={() => setPanel(key)}>
              <Icon size={15} />{t(`form.${key}`)}
              {key === 'json' && !content && <CircleAlert size={14} className="text-red-500" />}
            </button>
          ))}
        </div>
      </header>
      <div className="template-workspace" data-panel={panel}>
        {panel !== 'preview' && (
          <div className="template-fields" key={panel} data-list-scroll>
            {panel === 'settings' ? (
              <fieldset disabled={busy}>
                <section>
                  <h3><FileText />{t('form.details')}</h3>
                  <label htmlFor="template-name">{t('form.name')}</label>
                  <AdminInput id="template-name" autoFocus={!item} placeholder={t('form.namePlaceholder')}
                    value={form.name} onChange={event => update('name', event.target.value)} />
                  <div className="template-field">
                    <span>{t('form.theme')}</span>
                    {themeOptions.length > 0 && (
                      <ListSelect
                        label={t('form.theme')} buttonLabel={t('form.theme')}
                        value={form.layout_id} options={themeOptions}
                        onChange={value => update('layout_id', value)}
                      />
                    )}
                    {!themes.length && (
                      <button type="button" className="admin-list-control" disabled={loadingThemes} onClick={onReloadThemes}>
                        <RefreshCw size={14} className={loadingThemes ? 'animate-spin' : ''} />
                        {t(loadingThemes ? 'form.loadingThemes' : 'form.retryThemes')}
                      </button>
                    )}
                  </div>
                </section>
                <section>
                  <h3><Tags />{t('table.categories')}<small>{t('form.multi')}</small></h3>
                  <div className="template-chips">
                    {available.map(category => {
                      const active = form.category_ids.includes(category.id);
                      return (
                        <button key={category.id} type="button" aria-pressed={active}
                          onClick={() => update('category_ids', active
                            ? form.category_ids.filter(id => id !== category.id)
                            : [...form.category_ids, category.id])}>
                          {active && <Check size={13} />}{category.name}
                          {category.status === 'disabled' && ` (${t('manager.disabled')})`}
                        </button>
                      );
                    })}
                    {!available.length && <p>{t('form.noCategories')}</p>}
                  </div>
                  <div className="template-new-category">
                    <AdminInput value={categoryName} onChange={event => setCategoryName(event.target.value)}
                      aria-label={t('manager.name')} placeholder={t('form.newCategoryPlaceholder')}
                      onKeyDown={event => {
                        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        void createCategory();
                      }} />
                    <button className="admin-list-control" type="button" disabled={!categoryName.trim()} onClick={createCategory}>
                      <Plus size={14} />{t('form.addCategory')}
                    </button>
                  </div>
                </section>
                <section>
                  <h3><Settings2 />{t('form.publication')}</h3>
                  <div className="template-pair">
                    <div>
                      <span>{t('form.status')}</span>
                      <ListSelect
                        label={t('form.status')} buttonLabel={t('form.status')}
                        value={form.status} onChange={value => update('status', value)}
                        options={[['published', t('status.published')], ['draft', t('status.draft')]]}
                      />
                    </div>
                    <div>
                      <label htmlFor="template-order">{t('form.sortOrder')}</label>
                      <AdminInput id="template-order" type="number" step={1} value={form.sort_order}
                        onChange={event => update('sort_order', Math.trunc(Number(event.target.value)))} />
                    </div>
                  </div>
                  <p>{t('form.orderHint')}</p>
                </section>
              </fieldset>
            ) : (
              <section className="template-code">
                <h3><Braces />{t('form.content')}
                  <button type="button" className="admin-list-control" disabled={!content || busy}
                    onClick={() => update('content', JSON.stringify(content, null, 2))}>
                    <AlignLeft size={14} />{t('form.format')}
                  </button>
                </h3>
                <textarea spellCheck={false} disabled={busy} aria-label={t('form.content')} aria-invalid={!content}
                  value={form.content} onChange={event => update('content', event.target.value)} />
                {content ? <p>{t('form.contentHint')}</p> : <p role="alert">{t('toast.invalidContent')}</p>}
              </section>
            )}
          </div>
        )}
        <div className="template-preview">
          <div className="template-preview-heading"><Monitor size={15} />{t('form.preview')}<span>{themeName}</span></div>
          <div className="template-preview-scroll">
            {preview && !hasResumeContent(preview) ? (
              <div className="template-preview-empty">
                <FileText size={32} strokeWidth={1.4} />
                <p>{t('form.emptyPreview')}</p>
                {panel !== 'json' && (
                  <button type="button" className="admin-list-control" onClick={() => setPanel('json')}>
                    <Braces size={15} />{t('form.enterContent')}
                  </button>
                )}
              </div>
            ) : preview && form.layout_id ? (
              <Suspense fallback={<p>{t('form.rendering')}</p>}>
                <TemplatePreview layout={form.layout_id} content={preview} />
              </Suspense>
            ) : <p>{t(preview ? 'form.noTheme' : 'form.fixJson')}</p>}
          </div>
        </div>
      </div>
      <footer>
        <span className={content ? '' : 'is-invalid'}>
          {content ? <CircleCheck size={14} /> : <CircleAlert size={14} />}
          {t(content ? 'form.valid' : 'form.invalid')}
        </span>
        <AdminButton disabled={busy} onClick={close}>{t('form.cancel')}</AdminButton>
        <AdminButton variant="primary" disabled={busy || !content} onClick={() => {
          if (!form.name.trim() || !form.layout_id || !form.category_ids.length) setPanel('settings');
          onSave();
        }}>
          <Save size={15} />{t(saving ? 'form.saving' : 'form.save')}
        </AdminButton>
      </footer>
    </AdminFormDrawer>
  );
}
