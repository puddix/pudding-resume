import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, FileJson, FileText, FileCode2, FileType2, Info } from 'lucide-react';
import { useToast } from '../common/Toast';
import { TaskProgressDock, type TaskProgressStatus } from '../common/TaskProgressDock';
import { importFromJSON, importFromPDF, importFromWord, importFromMarkdown } from '../../utils/importResume';
import { getAuthToken } from '../../utils/api';
import { createResume } from '../../api/resumes';
import { generateLocalId, saveResumeToLocal } from '../../utils/localStorage';
import { isLocalStorageEnabled } from '../../context/AuthContext';
import type { ImportProgressUpdate, ImportResult } from '../../utils/importResume';
import { StandardModal } from '../common/StandardModal';

interface ImportButtonProps {
  onImportComplete: () => void;
}

interface ImportTaskState {
  status: TaskProgressStatus;
  title: string;
  description: string;
  progress: number;
}

const formats = [
  { id: 'pdf', label: 'PDF', accept: '.pdf', icon: FileText, color: 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300' },
  { id: 'json', label: 'JSON', accept: '.json', icon: FileJson, color: 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300' },
  { id: 'word', label: 'Word', accept: '.doc,.docx', icon: FileType2, color: 'bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300' },
  { id: 'markdown', label: 'Markdown', accept: '.md,.markdown', icon: FileCode2, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' },
] as const;

type FormatOption = typeof formats[number];

export function ImportButton({ onImportComplete }: ImportButtonProps) {
  const { showToast } = useToast();
  const { t } = useTranslation(['resume', 'common']);
  const [open, setOpen] = useState(false);
  const [importFormat, setImportFormat] = useState<FormatOption | null>(null);
  const [importTask, setImportTask] = useState<ImportTaskState | null>(null);
  const inputs = useRef<Partial<Record<FormatOption['id'], HTMLInputElement | null>>>({});
  const importing = importFormat !== null;

  const handleFile = async (file: File, option: FormatOption) => {
    setOpen(false);
    const format = option.id;
    // 未登录且未配置本地存储：无法保存，提前拒绝避免浪费 AI 调用
    if (!getAuthToken() && !isLocalStorageEnabled()) {
      showToast(t('import.storageRequired'), 'info');
      return;
    }

    setImportFormat(option);
    const taskTitle = t('import.progress.title', { format: option.label });
    setImportTask({
      status: 'loading',
      title: taskTitle,
      description: t('import.progress.reading'),
      progress: 4,
    });

    const handleProgress = (update: ImportProgressUpdate) => {
      const description = update.stage === 'extracting' && (update.current ?? 0) > 0 && update.total
        ? t('import.progress.extractingPage', { current: update.current, total: update.total })
        : t(`import.progress.${update.stage}`);
      setImportTask((current) => ({
        status: 'loading',
        title: current?.title ?? taskTitle,
        description,
        progress: Math.max(current?.progress ?? 0, update.progress),
      }));
    };

    let result: ImportResult;
    try {
      if (format === 'json') {
        result = await importFromJSON(file, handleProgress);
      } else if (format === 'pdf') {
        result = await importFromPDF(file, handleProgress);
      } else if (format === 'word') {
        result = await importFromWord(file, handleProgress);
      } else {
        result = await importFromMarkdown(file, handleProgress);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : t('import.failedRetry');
      showToast(message, 'error');
      setImportTask({ status: 'error', title: taskTitle, description: message, progress: 100 });
      setImportFormat(null);
      return;
    }

    const handleSuccess = (message: string) => {
      showToast(message, 'success');
      setImportTask({
        status: 'success',
        title: taskTitle,
        description: t('import.progress.success'),
        progress: 100,
      });
      onImportComplete();
    };

    const handleFailure = (message: string) => {
      showToast(message, 'error');
      setImportTask({ status: 'error', title: taskTitle, description: message, progress: 100 });
    };

    try {
      setImportTask((current) => current && {
        ...current,
        description: t('import.progress.saving'),
        progress: 94,
      });

      // JSON 导入：如果开启了本地存储，直接存本地（不存云端）
      if (format === 'json' && isLocalStorageEnabled()) {
        const localId = generateLocalId();
        await saveResumeToLocal({
          id: localId,
          name: result.resumeName,
          content: result.resumeData,
          settings: result.settings || undefined,
          updated_at: new Date().toISOString(),
          cloud_uuid: result.sourceUuid || undefined,
        });
        handleSuccess(t('import.savedLocal', { name: result.resumeName }));
        return;
      }

      // Try saving to cloud first (pass settings so preview + editor show the correct theme)
      await createResume(result.resumeData, result.resumeName, result.settings || undefined);

      // Also save locally if local storage is enabled
      if (isLocalStorageEnabled()) {
        const localId = generateLocalId();
        await saveResumeToLocal({
          id: localId,
          name: result.resumeName,
          content: result.resumeData,
          settings: result.settings || undefined,
          updated_at: new Date().toISOString(),
        }).catch(() => {
          // Local save is optional, don't fail the whole import
        });
      }

      handleSuccess(t('import.imported', { name: result.resumeName }));
    } catch (error) {
      // JSON 导入的本地保存失败，不重试
      if (format === 'json' && isLocalStorageEnabled()) {
        handleFailure(t('import.saveLocalFailed'));
        return;
      }

      // If cloud save fails, try local only
      if (isLocalStorageEnabled()) {
        try {
          const localId = generateLocalId();
          const ok = await saveResumeToLocal({
            id: localId,
            name: result.resumeName,
            content: result.resumeData,
            settings: result.settings || undefined,
            updated_at: new Date().toISOString(),
          });
          if (ok) {
            handleSuccess(t('import.savedLocal', { name: result.resumeName }));
          } else {
            throw new Error(t('import.saveFailed'));
          }
        } catch {
          const message = error instanceof Error ? error.message : t('import.saveFailedRetry');
          handleFailure(message);
        }
      } else {
        const message = error instanceof Error ? error.message : t('import.saveFailedRetry');
        handleFailure(message);
      }
    } finally {
      setImportFormat(null);
    }
  };

  return (
    <div className="relative flex w-full sm:inline-flex sm:w-auto">
      {importTask && (
        <TaskProgressDock
          visible
          taskType="import"
          status={importTask.status}
          title={importTask.title}
          description={importTask.description}
          progress={importTask.progress}
          excludeId="import-progress-dock"
          closeLabel={t('import.progress.close')}
          duration={importTask.status === 'error' ? 4800 : importTask.status === 'success' ? 3200 : undefined}
          onClose={() => setImportTask(null)}
        />
      )}
      {formats.map(option => (
        <input
          key={option.id}
          id={`import-${option.id}`}
          ref={node => { inputs.current[option.id] = node; }}
          type="file"
          accept={option.accept}
          className="hidden"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file, option);
            event.target.value = '';
          }}
        />
      ))}

      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        disabled={importing}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)] bg-transparent px-4 text-sm font-medium text-[var(--theme-accent)] shadow-none transition-colors hover:bg-[var(--theme-accent-soft)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {importing ? (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span>{t('import.parsingFormat', { format: importFormat.label })}</span>
          </>
        ) : (
          <>
            <Upload className="w-4 h-4" />
            <span>{t('import.button')}</span>
          </>
        )}
      </button>

      <StandardModal
        open={open}
        mobileSheet={{ expandLabel: t('import.expandSheet'), collapseLabel: t('import.collapseSheet') }}
        onClose={() => setOpen(false)}
        title={t('import.dialogTitle')}
        description={t('import.dialogDescription')}
        className="max-w-[600px]"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {formats.map(({ id, accept, icon: Icon, color }) => (
            <button
              key={id}
              type="button"
              onClick={() => inputs.current[id]?.click()}
              className="rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:border-[var(--theme-accent)] hover:bg-[var(--theme-accent-soft)] dark:border-slate-700"
            >
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Icon size={18} />
                {t(`import.options.${id}.title`)}
                <span className={`rounded-md px-2 py-1 text-xs font-medium ${color}`}>{accept.replace(',', ' / ')}</span>
              </span>
              <span className="mt-2 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                {t(`import.options.${id}.description`)}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Info size={16} className="mt-0.5 shrink-0" />
          {t('import.qualityHint')}
        </p>
      </StandardModal>
    </div>
  );
}
