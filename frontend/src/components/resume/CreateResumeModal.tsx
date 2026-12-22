import { useEffect, useCallback, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FileText, LayoutTemplate, Loader2 } from 'lucide-react';
import { DEFAULT_LAYOUT_ID } from '../../config/defaults';
import { getLayoutDefaultColor } from '../../registry/layouts';
import { getAuthToken } from '../../utils/api';
import { createResume, setResumeCache } from '../../api/resumes';
import { createEmptyResumeData, createInitialThemeSettings } from '../../utils/resumeDraft';
import { isLocalStorageEnabled } from '../../context/AuthContext';
import { generateLocalId, saveResumeToLocal } from '../../utils/localStorage';
import { setPreviewCache } from '../../utils/previewCache';
import {
  clearResumeLaunchSession,
  stageDraftResumeLaunch,
  stageLocalResumeLaunch,
} from '../../utils/resumeLaunch';
import { lockModalScroll } from '../../utils/modalScrollLock';
import { useToast } from '../common/Toast';
import { StandardModal } from '../common/StandardModal';
import { removeUnavailableDefaultAvatar } from '../../utils/resumePhoto';

interface CreateResumeModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateResumeModal({ open, onClose }: CreateResumeModalProps) {
  const navigate = useNavigate();
  const { t } = useTranslation('resume');
  const { showToast } = useToast();
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (open) setIsCreating(false);
  }, [open]);

  useEffect(() => {
    if (open && isCreating) return lockModalScroll({ preserveScrollbarGutter: true });
  }, [open, isCreating]);

  const handleCreate = useCallback(async () => {
    if (isCreating) return;

    const layoutId = DEFAULT_LAYOUT_ID;

    if (!layoutId) return;

    clearResumeLaunchSession();

    const themeColor = getLayoutDefaultColor(layoutId);
    const settings = createInitialThemeSettings(layoutId, themeColor);
    const resumeName = t('list.unnamedResume');

    flushSync(() => setIsCreating(true));

    try {
      const resumeData = await removeUnavailableDefaultAvatar(createEmptyResumeData());

      if (getAuthToken()) {
        const created = await createResume(resumeData, resumeName, settings);
        setResumeCache(created.id, {
          id: created.id,
          name: created.name,
          content: created.content || resumeData,
          settings: created.settings || settings,
        });
        navigate(`/resume/${created.id}`);
        return;
      }

      if (isLocalStorageEnabled()) {
        const localId = generateLocalId();
        const saved = await saveResumeToLocal({
          id: localId,
          name: resumeName,
          content: resumeData,
          settings,
          updated_at: new Date().toISOString(),
        });

        if (!saved) {
          throw new Error(t('list.saveFailedRetry'));
        }

        stageLocalResumeLaunch({ id: localId, name: resumeName, data: resumeData, settings });
        setPreviewCache(localId, resumeData, settings);
        navigate(`/resume/${localId}`);
        return;
      }

      stageDraftResumeLaunch({
        layoutId,
        themeColor,
      });
      navigate('/resume');
    } catch (error) {
      const message = error instanceof Error ? error.message : t('list.saveFailedRetry');
      showToast(message, 'error');
      setIsCreating(false);
    }
  }, [isCreating, navigate, showToast, t]);

  const handleBrowseTemplates = useCallback(() => {
    onClose();
    navigate('/templates');
  }, [navigate, onClose]);

  if (!open) return null;

  if (isCreating) {
    return createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-50 dark:bg-[color:var(--bg-page)]">
        <div className="flex flex-col items-center gap-3 text-gray-400">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--theme-accent)]" />
          <span className="text-sm">{t('create.enteringEditor')}</span>
        </div>
      </div>,
      document.body,
    );
  }

  const options = [
    { icon: FileText, title: t('create.blank.title'), description: t('create.blank.description'), action: t('create.createNow'), onClick: handleCreate },
    { icon: LayoutTemplate, title: t('create.fromTemplate.title'), description: t('create.fromTemplate.description'), action: t('create.fromTemplate.browse'), onClick: handleBrowseTemplates },
  ];

  return (
    <StandardModal
      open={open}
      onClose={onClose}
      title={t('list.newResume')}
      description={t('create.description')}
      className="max-w-[640px]"
    >
      <div className="space-y-3">
        {options.map(({ icon: Icon, title, description, action, onClick }) => (
          <button
            key={title}
            type="button"
            onClick={onClick}
            className="group flex w-full flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition-colors hover:border-[var(--theme-accent)] hover:bg-[var(--theme-accent-soft)] dark:border-slate-700"
          >
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]">
              <Icon size={21} />
            </span>
            <span className="min-w-[120px] flex-1">
              <span className="block text-sm font-semibold">{title}</span>
              <span className="mt-1 block text-sm leading-5 text-slate-500 dark:text-slate-400">{description}</span>
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-[var(--theme-accent)]">
              {action}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        ))}
      </div>
    </StandardModal>
  );
}
