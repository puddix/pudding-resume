import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { createAdminTemplateCategory, deleteAdminTemplateCategory, updateAdminTemplateCategory } from '../../api/admin';
import { useConfirm } from '../../components/common/ConfirmModal';
import { useToast } from '../../components/common/Toast';
import type { AdminCategory } from '../../types/admin';
import { getErrorMessage } from '../../utils/errors';
import {
  AdminButton, AdminFormDrawer, AdminFormModalBody, AdminFormModalHeader, AdminFormModalFooter,
  AdminIconButton, AdminInput,
} from './adminStyles';

type Draft = Pick<AdminCategory, 'name' | 'status' | 'sort_order' | 'slug'> & { id?: string };

export function TemplateCategoryManager({ categories, onClose, onChange }: {
  categories: AdminCategory[];
  onClose: () => void;
  onChange: (categories: AdminCategory[]) => void;
}) {
  const { t } = useTranslation('admin');
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const original = categories.find((item) => item.id === draft?.id);
  const invalid = draft?.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug);
  const close = () => { if (!busy) onClose(); };

  async function save() {
    if (!draft || busy || invalid || !draft.name.trim()) return;
    setBusy(true);
    try {
      const input = { name: draft.name.trim(), slug: draft.slug, status: draft.status, sort_order: draft.sort_order };
      const { category } = draft.id
        ? await updateAdminTemplateCategory(draft.id, input)
        : await createAdminTemplateCategory(input);
      const next = [...categories.filter((item) => item.id !== category.id), category];
      onChange(next.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)));
      setDraft(null);
      showToast(t('templatesAdmin.manager.saved'), 'success');
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.manager.failed')), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: AdminCategory) {
    setBusy(true);
    try {
      if (!await confirm({
        title: t('templatesAdmin.manager.remove'), message: t('templatesAdmin.manager.confirm', { name: item.name }),
        confirmText: t('templatesAdmin.delete.confirm'), confirmVariant: 'danger',
      })) return;
      await deleteAdminTemplateCategory(item.id);
      onChange(categories.filter((category) => category.id !== item.id));
      showToast(t('templatesAdmin.manager.saved'), 'success');
    } catch (error) {
      showToast(getErrorMessage(error, t('templatesAdmin.manager.failed')), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminFormDrawer open onClose={close} closeOnBackdrop={!draft}>
      <AdminFormModalHeader title={t(draft ? draft.id ? 'templatesAdmin.manager.edit' : 'templatesAdmin.form.addCategory' : 'templatesAdmin.manager.title')} onClose={close} />
      <AdminFormModalBody>
        {draft ? (
          <fieldset disabled={busy} className="grid min-w-0 gap-5 text-sm">
            <label className="grid gap-2">{t('templatesAdmin.manager.name')}
              <AdminInput maxLength={64} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="grid min-w-0 gap-2">Slug
              <AdminInput maxLength={96} value={draft.slug ?? ''} placeholder={original?.slug || t('templatesAdmin.manager.auto')}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })} />
              {invalid ? <span role="alert" className="text-xs text-red-500">{t('templatesAdmin.manager.invalid')}</span>
                : draft.slug && <span className="break-all text-xs text-slate-500">/templates/category/{draft.slug}</span>}
              {original?.slug && draft.slug && draft.slug !== original.slug &&
                <span className="text-xs text-amber-600">{t('templatesAdmin.manager.warning')}</span>}
            </label>
            <label className="grid gap-2">{t('templatesAdmin.table.sortOrder')}
              <AdminInput type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Math.trunc(Number(e.target.value)) })} />
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-[var(--theme-accent)]" checked={draft.status === 'enabled'}
                onChange={(e) => setDraft({ ...draft, status: e.target.checked ? 'enabled' : 'disabled' })} />
              {t('templatesAdmin.manager.enabled')}
            </label>
          </fieldset>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {!categories.length && <p className="text-sm text-slate-500">{t('templatesAdmin.form.noCategories')}</p>}
            {categories.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="text-xs tabular-nums text-slate-500">{item.sort_order}</span>
                <div className="min-w-0 flex-1 break-all">
                  <div className="font-medium">{item.name}</div>
                  <div className="text-xs text-slate-500">{item.slug}</div>
                </div>
                <span className={item.status === 'enabled' ? 'text-xs text-emerald-600' : 'text-xs text-slate-500'}>
                  {t(`templatesAdmin.manager.${item.status}`)}
                </span>
                <AdminIconButton tone="brand" disabled={busy} onClick={() => setDraft(item)}
                  title={t('templatesAdmin.manager.edit')} aria-label={`${t('templatesAdmin.manager.edit')} ${item.name}`}><Pencil size={16} /></AdminIconButton>
                <AdminIconButton tone="danger" disabled={busy} onClick={() => void remove(item)}
                  title={t('templatesAdmin.manager.remove')} aria-label={`${t('templatesAdmin.manager.remove')} ${item.name}`}><Trash2 size={16} /></AdminIconButton>
              </div>
            ))}
          </div>
        )}
      </AdminFormModalBody>
      <AdminFormModalFooter>
        <div className="flex justify-end gap-3">
          {draft ? <>
            <AdminButton disabled={busy} onClick={() => setDraft(null)}>{t('templatesAdmin.form.cancel')}</AdminButton>
            <AdminButton variant="primary" disabled={busy || !!invalid || !draft.name.trim()} onClick={() => void save()}>{t('templatesAdmin.form.save')}</AdminButton>
          </> : <AdminButton variant="primary" disabled={busy} onClick={() => setDraft({
            name: '', slug: '', status: 'enabled', sort_order: Math.max(0, ...categories.map((item) => item.sort_order)) + 1,
          })}><Plus size={16} />{t('templatesAdmin.form.addCategory')}</AdminButton>}
        </div>
      </AdminFormModalFooter>
    </AdminFormDrawer>
  );
}
