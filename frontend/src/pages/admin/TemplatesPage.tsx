import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileJson, FileText, Pencil, Plus, Search, Send,
  Tags, Trash2, Upload, X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  batchDeleteAdminTemplates, createAdminTemplate, createAdminTemplateCategory, deleteAdminTemplate,
  fetchAdminTemplateCategories, fetchAdminTemplates, importAdminTemplates, publishAllAdminTemplateDrafts, updateAdminTemplate,
} from '../../api/admin';
import { getThemeLibraries } from '../../api/templates';
import { useConfirm } from '../../components/common/ConfirmModal';
import { AppPagination } from '../../components/common/AppPagination';
import { useToast } from '../../components/common/Toast';
import { invalidateResumeTemplateLibraryCache } from '../../components/template/ResumeTemplateLibrary';
import type { AdminCategory, AdminTemplateInput, AdminTemplateItem } from '../../types/admin';
import { DEFAULT_SECTION_ORDER, normalizePersonalInfo, type ResumeData, type ThemeLibraryEntry } from '../../types/resume';
import { getErrorMessage } from '../../utils/errors';
import {
  AdminBadge, AdminButton, AdminCard, AdminFormDrawer, AdminFormModalBody,
  AdminFormModalFooter, AdminFormModalHeader, AdminIconButton, AdminInput,
  AdminPage, AdminPageHeader, AdminSelect,
} from './adminStyles';
import { normalizeImportedTemplate } from './templateImport';
import { TemplateCategoryManager } from './TemplateCategoryManager';

type TemplateForm = Omit<AdminTemplateInput, 'content'> & {
  content: string;
};

const pageSize = 10;
const selectionCheckboxClass = 'h-4 w-4 shrink-0 cursor-pointer accent-[var(--theme-accent)] disabled:cursor-not-allowed';

const emptyResume: ResumeData = {
  personalInfo: normalizePersonalInfo(),
  summary: '',
  education: [], workExperience: [], projects: [], skills: '', honors: [], customSections: [],
  sectionConfig: { order: [...DEFAULT_SECTION_ORDER], titleOverrides: {}, hidden: [] },
};

function newForm(layoutId = ''): TemplateForm {
  return {
    name: '', category_ids: [],
    content: JSON.stringify(emptyResume, null, 2), layout_id: layoutId,
    status: 'published', sort_order: 0,
  };
}

function formToPayload(form: TemplateForm): AdminTemplateInput {
  const content = JSON.parse(form.content) as ResumeData;
  if (!content || Array.isArray(content) || typeof content !== 'object') throw new Error('content');
  return {
    ...form,
    name: form.name.trim(), category_ids: form.category_ids,
    content, sort_order: Number(form.sort_order) || 0,
  };
}

function itemToForm(item: AdminTemplateItem): TemplateForm {
  return {
    name: item.name, category_ids: item.category_ids ?? [],
    content: JSON.stringify(item.content, null, 2), layout_id: item.default_theme?.layout_id ?? '',
    status: item.status, sort_order: item.sort_order,
  };
}

export default function AdminTemplatesPage() {
  const { t } = useTranslation('admin');
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const importInFlight = useRef(false);
  const fileDragDepth = useRef(0);
  const [importing, setImporting] = useState(false);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [templates, setTemplates] = useState<AdminTemplateItem[]>([]);
  const [themes, setThemes] = useState<ThemeLibraryEntry[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [templateActionPending, setTemplateActionPending] = useState(false);
  const [reloadVersion, refreshTemplates] = useReducer((version: number) => version + 1, 0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<AdminTemplateItem | null | undefined>(undefined);
  const [form, setForm] = useState<TemplateForm>(() => newForm());
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageSelectionCount = templates.filter((item) => selectedIds.has(item.id)).length;
  const allPageSelected = templates.length > 0 && pageSelectionCount === templates.length;
  const [managingCategories, setManagingCategories] = useState(false);
  const templateActionBlocked = managingCategories || editing !== undefined || templateActionPending;
  const canPublishAll = !templateActionBlocked && !importing;

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAdminTemplates({ page, size: pageSize, search: search || undefined, status: status || undefined })
      .then((result) => {
        if (!active) return;
        setTotal(result.total);
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setTemplates(result.templates ?? []);
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        setTemplates([]);
        setLoading(false);
        showToast(getErrorMessage(error, t('templatesAdmin.toast.loadFailed')), 'error');
      });
    return () => { active = false; };
  }, [page, search, status, reloadVersion, showToast, t]);

  useEffect(() => {
    getThemeLibraries().then((items) => {
      setThemes(items);
      setForm((current) => current.layout_id || !items[0]
        ? current : { ...current, layout_id: items[0].layoutId });
    }).catch(() => undefined);
  }, []);
  useEffect(() => {
    fetchAdminTemplateCategories()
      .then(setCategories)
      .catch((error) => showToast(getErrorMessage(error, t('templatesAdmin.toast.categoryLoadFailed')), 'error'));
  }, [showToast, t]);

  const openCreate = () => {
    setForm(newForm(themes[0]?.layoutId));
    setEditing(null);
  };
  const openEdit = (item: AdminTemplateItem) => {
    setForm(itemToForm(item));
    setEditing(item);
  };
  const closeForm = () => { if (!saving) setEditing(undefined); };

  const save = async () => {
    if (!form.name.trim() || !form.layout_id || form.category_ids.length === 0) {
      showToast(t('templatesAdmin.toast.required'), 'error');
      return;
    }
    let payload: AdminTemplateInput;
    try {
      payload = formToPayload(form);
    } catch {
      showToast(t('templatesAdmin.toast.invalidContent'), 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) await updateAdminTemplate(editing.id, payload);
      else await createAdminTemplate(payload);
      showToast(t(editing ? 'templatesAdmin.toast.updated' : 'templatesAdmin.toast.created'), 'success');
      setEditing(undefined);
      invalidateResumeTemplateLibraryCache();
      refreshTemplates();
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.toast.saveFailed')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const addCategory = async (name: string) => {
    try {
      const result = await createAdminTemplateCategory({ name, status: 'enabled', sort_order: categories.length });
      setCategories((current) => [...current, result.category]);
      setForm((current) => ({
        ...current,
        category_ids: [...new Set([...current.category_ids, result.category.id])],
      }));
      invalidateResumeTemplateLibraryCache();
      showToast(t('templatesAdmin.toast.categoryCreated'), 'success');
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.toast.categoryCreateFailed')), 'error');
    }
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
    setSelectedIds(new Set());
  };

  const updateSelection = (ids: string[], checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const remove = async (item?: AdminTemplateItem) => {
    if (templateActionPending || (!item && selectedIds.size === 0)) return;
    const ids = item ? [item.id] : [...selectedIds];
    setTemplateActionPending(true);
    try {
      const accepted = await confirm({
        title: t(item ? 'templatesAdmin.delete.title' : 'templatesAdmin.batchDelete.title'),
        message: item
          ? t('templatesAdmin.delete.message', { name: item.name })
          : t('templatesAdmin.batchDelete.message', { count: ids.length }),
        confirmText: t('templatesAdmin.delete.confirm'), confirmVariant: 'danger',
      });
      if (!accepted) return;

      if (item) {
        await deleteAdminTemplate(item.id);
        showToast(t('templatesAdmin.toast.deleted'), 'success');
      } else {
        const { count } = await batchDeleteAdminTemplates(ids);
        showToast(t('templatesAdmin.batchDelete.deleted', { count }), 'success');
      }
      updateSelection(ids, false);
      invalidateResumeTemplateLibraryCache();
      refreshTemplates();
    } catch (error) {
      showToast(getErrorMessage(error, t(item ? 'templatesAdmin.toast.deleteFailed' : 'templatesAdmin.batchDelete.failed')), 'error');
    } finally {
      setTemplateActionPending(false);
    }
  };

  const publishAllDrafts = async () => {
    if (!canPublishAll) return;
    setTemplateActionPending(true);
    try {
      const accepted = await confirm({
        title: t('templatesAdmin.publishAll.title'),
        message: t('templatesAdmin.publishAll.message'),
        confirmText: t('templatesAdmin.publishAll.confirm'),
        confirmVariant: 'theme',
      });
      if (!accepted) return;

      const { count } = await publishAllAdminTemplateDrafts();
      if (count > 0) showToast(t('templatesAdmin.publishAll.published', { count }), 'success');
      else showToast(t('templatesAdmin.publishAll.noDrafts'), 'info');
      setSelectedIds(new Set());
      invalidateResumeTemplateLibraryCache();
      refreshTemplates();
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.publishAll.failed')), 'error');
    } finally {
      setTemplateActionPending(false);
    }
  };

  const handleImport = useCallback(async (files?: FileList | null) => {
    if (!files?.length || importInFlight.current) return;
    importInFlight.current = true;
    setImporting(true);
    try {
      const selectedFiles = Array.from(files);
      if (selectedFiles.some((file) => !/\.json$/i.test(file.name) && file.type !== 'application/json')) {
        showToast(t('templatesAdmin.importJsonOnly'), 'error');
        return;
      }
      const payloads = (await Promise.all(selectedFiles.map(async (file) => {
        const raw = JSON.parse(await file.text()) as unknown;
        const candidates = Array.isArray(raw)
          ? raw
          : raw && typeof raw === 'object' && 'templates' in raw
            ? (raw as { templates: unknown }).templates
            : [raw];
        if (!Array.isArray(candidates) || candidates.length === 0) throw new Error('empty');
        const fileName = file.name.replace(/\.json$/i, '');
        return candidates.map((candidate, index) => normalizeImportedTemplate(
          candidate,
          themes,
          candidates.length === 1 ? fileName : `${fileName}-${index + 1}`,
        ));
      }))).flat();
      const result = await importAdminTemplates(payloads);
      void fetchAdminTemplateCategories().then(setCategories).catch(() => undefined);
      showToast(t('templatesAdmin.toast.imported', { count: result.count }), 'success');
      invalidateResumeTemplateLibraryCache();
      setPage(1);
      refreshTemplates();
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.toast.invalidFile')), 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
      importInFlight.current = false;
      setImporting(false);
    }
  }, [showToast, t, themes]);

  useEffect(() => {
    const resetDrag = () => {
      fileDragDepth.current = 0;
      setDraggingFiles(false);
    };
    const dragEnter = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      fileDragDepth.current += 1;
      setDraggingFiles(true);
    };
    const dragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = templateActionBlocked || importInFlight.current ? 'none' : 'copy';
    };
    const dragLeave = () => {
      if (fileDragDepth.current === 0) return;
      fileDragDepth.current -= 1;
      if (fileDragDepth.current === 0) setDraggingFiles(false);
    };
    const drop = (event: DragEvent) => {
      const transfer = event.dataTransfer;
      if (!transfer || (!transfer.files.length && !transfer.types.includes('Files'))) return;
      event.preventDefault();
      resetDrag();
      if (!templateActionBlocked) void handleImport(transfer.files);
    };

    window.addEventListener('dragenter', dragEnter);
    window.addEventListener('dragover', dragOver);
    window.addEventListener('dragleave', dragLeave);
    window.addEventListener('drop', drop);
    window.addEventListener('dragend', resetDrag);
    return () => {
      window.removeEventListener('dragenter', dragEnter);
      window.removeEventListener('dragover', dragOver);
      window.removeEventListener('dragleave', dragLeave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('dragend', resetDrag);
    };
  }, [templateActionBlocked, handleImport]);

  const themeNames = useMemo(() => new Map(themes.map((theme) => [theme.id, theme.name])), [themes]);

  return (
    <AdminPage>
      {draggingFiles && !templateActionBlocked && !importing && createPortal(
        <div className="pointer-events-none fixed inset-0 z-[1000] grid place-items-center bg-slate-950/25 p-4">
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[color:var(--theme-accent)] bg-[var(--bg-card)] px-8 py-8 text-center shadow-xl sm:px-14">
            <Upload size={30} aria-hidden="true" className="text-[var(--theme-accent)]" />
            <p role="status" className="text-base font-semibold text-[var(--text-primary)]">{t('templatesAdmin.importDrop')}</p>
          </div>
        </div>,
        document.body,
      )}
      <AdminPageHeader
        title={t('templatesAdmin.title')}
        description={t('templatesAdmin.subtitle')}
        meta={<AdminBadge tone="brand">{t('templatesAdmin.count', { count: total })}</AdminBadge>}
        actions={<>
          <AdminButton disabled={importing || templateActionBlocked} onClick={() => setManagingCategories(true)}>
            <Tags size={16} />{t('templatesAdmin.manager.title')}
          </AdminButton>
          <input ref={fileRef} type="file" accept="application/json,.json" multiple className="hidden" onChange={(event) => void handleImport(event.target.files)} />
          <AdminButton disabled={importing || templateActionBlocked} onClick={() => fileRef.current?.click()}>
            <Upload size={16} aria-hidden="true" />
            {t(importing ? 'templatesAdmin.importing' : 'templatesAdmin.import')}
          </AdminButton>
          <AdminButton variant="primary" onClick={openCreate}><Plus size={16} />{t('templatesAdmin.create')}</AdminButton>
        </>}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:min-w-48 sm:max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <AdminInput value={search} onChange={(event) => changeSearch(event.target.value)} placeholder={t('templatesAdmin.search')} className="w-full pl-9 pr-9" />
          {search && <button type="button" onClick={() => changeSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"><X size={15} /></button>}
        </div>
        <AdminSelect
          value={status}
          options={[
            { value: '', label: t('templatesAdmin.status.all') },
            { value: 'published', label: t('templatesAdmin.status.published') },
            { value: 'draft', label: t('templatesAdmin.status.draft') },
          ]}
          onChange={(value) => {
            if (value === status) return;
            setStatus(value);
            setPage(1);
            setSelectedIds(new Set());
          }}
          ariaLabel={t('templatesAdmin.form.status')}
          className="w-full sm:w-[132px]"
        />
        <div className="flex flex-wrap items-center justify-end gap-2 sm:ml-auto">
          <span role="status" className="text-sm text-slate-500 dark:text-slate-400">
            {selectedIds.size > 0 && t('templatesAdmin.selection.count', { count: selectedIds.size })}
          </span>
          {selectedIds.size > 0 && (
            <AdminButton variant="ghost" disabled={templateActionPending} onClick={() => setSelectedIds(new Set())}>
              {t('templatesAdmin.selection.clear')}
            </AdminButton>
          )}
          <AdminButton variant="danger" disabled={templateActionPending || selectedIds.size === 0} onClick={() => void remove()}>
            <Trash2 size={16} aria-hidden="true" />
            {t('templatesAdmin.batchDelete.action')}
          </AdminButton>
          <AdminButton variant="primary" disabled={!canPublishAll} onClick={() => void publishAllDrafts()}>
            <Send size={16} aria-hidden="true" />
            {t('templatesAdmin.publishAll.action')}
          </AdminButton>
        </div>
      </div>

      {loading ? (
        <AdminCard className="flex min-h-64 items-center justify-center text-sm text-slate-400">{t('templatesAdmin.loading')}</AdminCard>
      ) : templates.length === 0 ? (
        <AdminCard className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-400">
          <FileJson size={34} strokeWidth={1.5} /><p className="text-sm">{t('templatesAdmin.empty')}</p>
        </AdminCard>
      ) : (
        <AdminCard className="overflow-hidden">
          <div className="grid-cols-[minmax(0,1.7fr)_minmax(140px,0.75fr)_108px_72px_76px] items-center gap-5 border-b border-gray-100 bg-[#F9FAFB] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:border-white/[0.08] dark:bg-white/[0.025] sm:px-5 md:grid">
            <div className="flex items-center gap-3.5">
              <label className="flex cursor-pointer items-center gap-3.5" title={t('templatesAdmin.selection.selectPage')}>
                <input
                  type="checkbox"
                  className={selectionCheckboxClass}
                  aria-label={t('templatesAdmin.selection.selectPage')}
                  checked={allPageSelected}
                  disabled={templateActionPending}
                  ref={(input) => { if (input) input.indeterminate = pageSelectionCount > 0 && !allPageSelected; }}
                  onChange={(event) => updateSelection(templates.map((item) => item.id), event.target.checked)}
                />
                <span className="md:hidden">{t('templatesAdmin.selection.selectPage')}</span>
              </label>
              <span className="hidden md:inline">{t('templatesAdmin.table.template')}</span>
            </div>
            <span className="hidden md:inline">{t('templatesAdmin.table.categories')}</span>
            <span className="hidden md:inline">{t('templatesAdmin.table.status')}</span>
            <span className="hidden md:inline">{t('templatesAdmin.table.sortOrder')}</span>
            <span className="hidden text-right md:inline">{t('templatesAdmin.table.actions')}</span>
          </div>
          {templates.map((item) => (
            <div
              key={item.id}
              className="relative border-b border-gray-100 px-4 py-4 transition-colors last:border-b-0 hover:bg-[#FAFBFF] dark:border-white/[0.08] dark:hover:bg-white/[0.025] sm:px-5 md:grid md:grid-cols-[minmax(0,1.7fr)_minmax(140px,0.75fr)_108px_72px_76px] md:items-center md:gap-5 md:py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3.5 pr-20 md:pr-0">
                <input
                  type="checkbox"
                  className={selectionCheckboxClass}
                  aria-label={t('templatesAdmin.selection.selectTemplate', { name: item.name })}
                  checked={selectedIds.has(item.id)}
                  disabled={templateActionPending}
                  onChange={(event) => updateSelection([item.id], event.target.checked)}
                />
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[color:var(--theme-accent)]/15 bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]">
                  <FileText size={18} strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white" title={item.name}>{item.name}</h3>
                  <p className="mt-1 truncate text-xs text-slate-400 dark:text-slate-500">
                    {item.default_theme?.name || themeNames.get(item.default_theme_id) || '-'}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 md:mt-0 md:block md:truncate">
                <span className="mr-1 text-slate-400 md:hidden">{t('templatesAdmin.table.categories')}</span>
                {item.categories.length > 0
                  ? item.categories.map((tag, index) => (
                    <span key={tag} className="whitespace-nowrap">
                      {index > 0 && <span className="mr-1.5 text-slate-300 dark:text-slate-600">/</span>}
                      {tag}
                    </span>
                  ))
                  : <span>-</span>}
              </div>

              <div className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 md:mt-0">
                <span className={`h-1.5 w-1.5 rounded-full ${item.status === 'published' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                {t(`templatesAdmin.status.${item.status}`)}
              </div>

              <div className="mt-2 text-xs tabular-nums text-slate-400 md:mt-0 md:text-sm">
                <span className="mr-1 md:hidden">{t('templatesAdmin.table.sortOrder')}</span>
                {item.sort_order}
              </div>

              <div className="absolute right-3 top-3 flex shrink-0 items-center justify-end gap-0.5 rounded-lg bg-white/90 p-0.5 shadow-sm ring-1 ring-slate-900/[0.05] backdrop-blur-sm dark:bg-slate-900/90 dark:ring-white/[0.08] md:static md:bg-transparent md:p-0 md:shadow-none md:ring-0 md:backdrop-blur-none">
                <AdminIconButton className="h-8 w-8 rounded-lg disabled:opacity-50" tone="brand" disabled={templateActionPending} onClick={() => openEdit(item)} aria-label={t('templatesAdmin.edit')} title={t('templatesAdmin.edit')}>
                  <Pencil size={15} />
                </AdminIconButton>
                <AdminIconButton className="h-8 w-8 rounded-lg disabled:opacity-50" tone="danger" disabled={templateActionPending} onClick={() => void remove(item)} aria-label={t('templatesAdmin.delete.confirm')} title={t('templatesAdmin.delete.confirm')}>
                  <Trash2 size={15} />
                </AdminIconButton>
              </div>
            </div>
          ))}
        </AdminCard>
      )}

      <AppPagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
        previousLabel={t('templatesAdmin.pagination.previous')}
        nextLabel={t('templatesAdmin.pagination.next')}
        jumpLabel={t('templatesAdmin.pagination.label')}
        pageLabel={(targetPage) => t('templatesAdmin.pagination.pageAria', { page: targetPage })}
      />

      {managingCategories && <TemplateCategoryManager categories={categories} onClose={() => setManagingCategories(false)}
        onChange={(next) => {
          setCategories(next);
          invalidateResumeTemplateLibraryCache();
          refreshTemplates();
        }} />}
      <AdminFormDrawer open={editing !== undefined} onClose={closeForm} closeOnBackdrop={false}>
        <AdminFormModalHeader title={t(editing ? 'templatesAdmin.form.editTitle' : 'templatesAdmin.form.createTitle')} onClose={closeForm} />
        <AdminFormModalBody><TemplateFields form={form} themes={themes} categories={categories} onCreateCategory={addCategory} onChange={setForm} t={t} /></AdminFormModalBody>
        <AdminFormModalFooter><div className="flex justify-end gap-3"><AdminButton onClick={closeForm}>{t('templatesAdmin.form.cancel')}</AdminButton><AdminButton variant="primary" disabled={saving} onClick={() => void save()}>{saving ? t('templatesAdmin.form.saving') : t('templatesAdmin.form.save')}</AdminButton></div></AdminFormModalFooter>
      </AdminFormDrawer>
    </AdminPage>
  );
}

function TemplateFields({ form, themes, categories, onCreateCategory, onChange, t }: {
  form: TemplateForm;
  themes: ThemeLibraryEntry[];
  categories: AdminCategory[];
  onCreateCategory: (name: string) => Promise<void>;
  onChange: (form: TemplateForm) => void;
  t: (key: string) => string;
}) {
  const update = <K extends keyof TemplateForm>(key: K, value: TemplateForm[K]) => onChange({ ...form, [key]: value });
  const fieldClass = 'w-full';
  const [categoryName, setCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const createCategory = async () => {
    const name = categoryName.trim();
    if (!name || creatingCategory) return;
    setCreatingCategory(true);
    try {
      await onCreateCategory(name);
      setCategoryName('');
    } finally {
      setCreatingCategory(false);
    }
  };
  const toggleCategory = (id: string) => {
    update('category_ids', form.category_ids.includes(id)
      ? form.category_ids.filter((categoryId) => categoryId !== id)
      : [...form.category_ids, id]);
  };
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <Field label={t('templatesAdmin.form.name')}><AdminInput className={fieldClass} value={form.name} onChange={(e) => update('name', e.target.value)} /></Field>
    <Field label={t('templatesAdmin.form.theme')}><AdminSelect className="w-full" value={form.layout_id} options={themes.map((theme) => ({ value: theme.layoutId, label: theme.name }))} onChange={(value) => update('layout_id', value)} /></Field>
    <div className="sm:col-span-2"><Field label={t('templatesAdmin.form.categories')} hint={t('templatesAdmin.form.categoriesHint')}>
      <div className="rounded-[12px] border border-[#E6EAF2] p-3 dark:border-slate-700">
        <div className="flex flex-wrap gap-2">
          {categories.filter((category) => category.status === 'enabled').map((category) => {
            const checked = form.category_ids.includes(category.id);
            return <button key={category.id} type="button" onClick={() => toggleCategory(category.id)} className={`rounded-lg border px-3 py-1.5 text-xs transition ${checked ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]' : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'}`}>{category.name}</button>;
          })}
          {categories.length === 0 && <span className="text-xs text-slate-400">{t('templatesAdmin.form.noCategories')}</span>}
        </div>
        <div className="mt-3 flex gap-2">
          <AdminInput
            className="min-w-0 flex-1"
            value={categoryName}
            onChange={(event) => setCategoryName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              void createCategory();
            }}
            placeholder={t('templatesAdmin.form.newCategoryPlaceholder')}
          />
          <AdminButton disabled={!categoryName.trim() || creatingCategory} onClick={() => void createCategory()}>{t('templatesAdmin.form.addCategory')}</AdminButton>
        </div>
      </div>
    </Field></div>
    <div className="grid grid-cols-2 gap-3">
      <Field label={t('templatesAdmin.form.status')}><AdminSelect className="w-full" value={form.status} options={[{ value: 'published', label: t('templatesAdmin.status.published') }, { value: 'draft', label: t('templatesAdmin.status.draft') }]} onChange={(value) => update('status', value as TemplateForm['status'])} /></Field>
      <Field label={t('templatesAdmin.form.sortOrder')}><AdminInput type="number" className={fieldClass} value={form.sort_order} onChange={(e) => update('sort_order', Number(e.target.value))} /></Field>
    </div>
    <div className="sm:col-span-2"><Field label={t('templatesAdmin.form.content')} hint={t('templatesAdmin.form.contentHint')}><textarea spellCheck={false} value={form.content} onChange={(e) => update('content', e.target.value)} className="min-h-72 w-full resize-y rounded-[12px] border border-[#E6EAF2] bg-slate-50 p-4 font-mono text-xs leading-5 text-slate-700 outline-none transition focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent-soft)] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300" /></Field></div>
  </div>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="block"><div className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">{label}</div>{children}{hint && <div className="mt-1 text-[11px] text-slate-400">{hint}</div>}</div>;
}
