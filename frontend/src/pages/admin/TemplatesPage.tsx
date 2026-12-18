import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileJson, Plus, RefreshCw, Tags, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  batchDeleteAdminTemplates, createAdminTemplate, createAdminTemplateCategory, deleteAdminTemplate,
  fetchAdminTemplateCategories, fetchAdminTemplates, importAdminTemplates, publishAllAdminTemplateDrafts, updateAdminTemplate,
} from '../../api/admin';
import { getThemeLibraries } from '../../api/templates';
import { useConfirm } from '../../components/common/ConfirmModal';
import { ListPagination } from './AdminListControls';
import { TemplateDrawer, type TemplateForm, parseTemplateContent } from './TemplateDrawer';
import { TemplateTable, TemplateToolbar, type TemplateColumn } from './TemplateTable';
import { useToast } from '../../components/common/Toast';
import { invalidateResumeTemplateLibraryCache } from '../../components/template/ResumeTemplateLibrary';
import type { AdminCategory, AdminTemplateInput, AdminTemplateItem } from '../../types/admin';
import { DEFAULT_SECTION_ORDER, normalizePersonalInfo, type ResumeData, type ThemeLibraryEntry } from '../../types/resume';
import { getErrorMessage } from '../../utils/errors';
import { AdminButton, AdminCard, AdminPage, AdminPageHeader } from './adminStyles';
import { normalizeImportedTemplate } from './templateImport';
import { TemplateCategoryManager } from './TemplateCategoryManager';

const emptyResume: ResumeData = {
  personalInfo: normalizePersonalInfo(),
  summary: '',
  education: [], workExperience: [], projects: [], skills: '', honors: [], customSections: [],
  sectionConfig: { order: [...DEFAULT_SECTION_ORDER], titleOverrides: {}, hidden: [] },
};

function newForm(): TemplateForm {
  return {
    name: '', category_ids: [],
    content: JSON.stringify(emptyResume, null, 2), layout_id: '',
    status: 'published', sort_order: 0,
  };
}

function formToPayload(form: TemplateForm): AdminTemplateInput {
  const content = parseTemplateContent(form.content);
  if (!content) throw new Error('content');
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
  const [loadingThemes, setLoadingThemes] = useState(true);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [hidden, setHidden] = useState<TemplateColumn[]>([]);
  const [failed, setFailed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [templateActionPending, setTemplateActionPending] = useState(false);
  const [reloadVersion, refreshTemplates] = useReducer((version: number) => version + 1, 0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminTemplateItem | null | undefined>(undefined);
  const [draft, setDraft] = useState<TemplateForm | null>(null);
  const initialForm = useMemo(() => {
    const initial = editing ? itemToForm(editing) : newForm();
    const theme = editing ? themes.find(entry => entry.id === editing.default_theme_id) : themes[0];
    initial.layout_id ||= theme?.layoutId ?? '';
    return initial;
  }, [editing, themes]);
  const form = draft ? { ...draft, layout_id: draft.layout_id || initialForm.layout_id } : initialForm;
  const [managingCategories, setManagingCategories] = useState(false);
  const templateActionBlocked = managingCategories || editing !== undefined || templateActionPending;
  const canPublishAll = !templateActionBlocked && !importing;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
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
        setFailed(true);
        setLoading(false);
        showToast(getErrorMessage(error, t('templatesAdmin.toast.loadFailed')), 'error');
      });
    return () => { active = false; };
  }, [page, pageSize, search, status, reloadVersion, showToast, t]);

  useEffect(() => {
    if (!loadingThemes) return;
    let active = true;
    getThemeLibraries()
      .catch(() => [])
      .then(items => {
        if (!active) return;
        setThemes(items);
        setLoadingThemes(false);
      });
    return () => { active = false; };
  }, [loadingThemes]);
  useEffect(() => {
    fetchAdminTemplateCategories()
      .then(setCategories)
      .catch((error) => showToast(getErrorMessage(error, t('templatesAdmin.toast.categoryLoadFailed')), 'error'));
  }, [showToast, t]);

  const openForm = (item: AdminTemplateItem | null) => {
    setDraft(null);
    setEditing(item);
    setFormOpen(true);
  };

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
      setFormOpen(false);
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
      setDraft(current => {
        const previous = current ?? initialForm;
        return { ...previous, category_ids: [...new Set([...previous.category_ids, result.category.id])] };
      });
      invalidateResumeTemplateLibraryCache();
      showToast(t('templatesAdmin.toast.categoryCreated'), 'success');
      return true;
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.toast.categoryCreateFailed')), 'error');
      return false;
    }
  };

  const changeFilters = (text: string, nextStatus: string) => {
    setSearch(text);
    setStatus(nextStatus);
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
    <AdminPage className="template-admin">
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
        meta={!failed && <span className="template-count" aria-live="polite">{total.toLocaleString()}</span>}
        actions={<div className="template-commands">
          <AdminButton disabled={importing || templateActionBlocked} onClick={() => setManagingCategories(true)}>
            <Tags size={16} />{t('templatesAdmin.manager.title')}
          </AdminButton>
          <input ref={fileRef} type="file" accept="application/json,.json" multiple className="hidden" onChange={(event) => void handleImport(event.target.files)} />
          <AdminButton disabled={importing || templateActionBlocked} onClick={() => fileRef.current?.click()}>
            <Upload size={16} aria-hidden="true" />
            {t(importing ? 'templatesAdmin.importing' : 'templatesAdmin.import')}
          </AdminButton>
          <AdminButton variant="primary" disabled={importing || templateActionBlocked} onClick={() => openForm(null)}><Plus size={16} />{t('templatesAdmin.create')}</AdminButton>
        </div>}
      />

      <AdminCard className="admin-list template-list p-3 sm:p-4">
        <div ref={listRef} className="scroll-mt-24">
          <TemplateToolbar
            search={search} status={status} loading={loading}
            pending={templateActionPending || importing} canPublish={canPublishAll}
            selected={selectedIds.size} hidden={hidden} onHidden={setHidden}
            onFilter={changeFilters} onRefresh={refreshTemplates}
            onPublish={() => void publishAllDrafts()} onRemove={() => void remove()}
            onClear={() => setSelectedIds(new Set())}
          />
        </div>
        {loading || !templates.length ? (
          <div className="admin-list-empty" role={failed ? 'alert' : 'status'}>
            {loading ? <RefreshCw size={22} className="animate-spin" /> : <FileJson size={28} strokeWidth={1.5} />}
            {t(loading ? 'templatesAdmin.loading' : failed ? 'templatesAdmin.toast.loadFailed' : 'templatesAdmin.empty')}
            {!loading && (failed || search || status) && (
              <button type="button" className="admin-list-control" onClick={failed ? refreshTemplates : () => changeFilters('', '')}>
                {t(failed ? 'users.retry' : 'users.mobile.clearFilter')}
              </button>
            )}
          </div>
        ) : (
          <TemplateTable items={templates} themes={themeNames} selected={selectedIds}
            pending={templateActionPending || importing} hidden={hidden}
            onSelect={updateSelection} onEdit={openForm} onDelete={item => void remove(item)} />
        )}
        {!failed && total > 0 && (
          <ListPagination scope="templatesAdmin" page={page} size={pageSize} total={total}
            onChange={({ page: nextPage, size }) => {
              setPage(nextPage ?? 1);
              if (size) setPageSize(size);
              listRef.current?.scrollIntoView?.({ block: 'start' });
            }}
          />
        )}
      </AdminCard>

      {managingCategories && <TemplateCategoryManager categories={categories} onClose={() => setManagingCategories(false)}
        onChange={(next) => {
          setCategories(next);
          invalidateResumeTemplateLibraryCache();
          refreshTemplates();
        }} />}
      {editing !== undefined && (
        <TemplateDrawer open={formOpen} item={editing} initialForm={initialForm} form={form} themes={themes} categories={categories}
          loadingThemes={loadingThemes} onReloadThemes={() => setLoadingThemes(true)}
          onCreateCategory={addCategory} onChange={setDraft}
          saving={saving} onSave={save} onClose={() => setFormOpen(false)} onExited={() => setEditing(undefined)} />
      )}
    </AdminPage>
  );
}
