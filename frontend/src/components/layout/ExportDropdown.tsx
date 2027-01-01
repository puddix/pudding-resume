import type { WordMode } from '../../types/export';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Image, FileCode2, FileJson, FilePenLine } from 'lucide-react';
import { StandardModal } from '../common/StandardModal';

interface ExportDropdownProps {
  isExportingPDF: boolean;
  isExportingPNG: boolean;
  isExportingMD: boolean;
  isExportingJSON: boolean;
  onExportPDF: () => void;
  onExportWord: (mode: WordMode) => void;
  onExportPNG: () => void;
  onExportMD: () => void;
  onExportJSON: () => void;
  compact?: boolean;
}

export function ExportDropdown({ isExportingPDF, isExportingPNG, isExportingMD, isExportingJSON, onExportPDF, onExportWord, onExportPNG, onExportMD, onExportJSON, compact = false }: ExportDropdownProps) {
  const { t } = useTranslation('editor');
  const [open, setOpen] = useState(false);

  const isExporting = isExportingPDF || isExportingPNG || isExportingMD || isExportingJSON;

  useEffect(() => {
    if (isExporting) setOpen(false);
  }, [isExporting]);

  const handleOption = (format: WordMode | 'pdf' | 'png' | 'md' | 'json') => {
    setOpen(false);
    if (format === 'pdf') onExportPDF();
    else if (format === 'png') onExportPNG();
    else if (format === 'wordFixed' || format === 'wordEditable') onExportWord(format);
    else if (format === 'md') onExportMD();
    else onExportJSON();
  };

  return (
    <div className="relative inline-flex">
      {/* Main button */}
      <button
        onClick={() => setOpen(!open)}
        disabled={isExporting}
        data-export-pdf
        aria-label={t('export.action')}
        className={[
          'editor-action-button',
          compact ? 'editor-action-button--compact' : 'editor-action-button--primary',
        ].join(' ')}
      >
        {isExporting ? (
          <>
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {!compact && t('export.action')}
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {!compact && (
              <span className="editor-action-button__label-with-chevron">
                <span>{t('export.action')}</span>
                <svg className="editor-action-button__chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            )}
          </>
        )}
      </button>

      <StandardModal
        open={open}
        onClose={() => setOpen(false)}
        mobileSheet={{ expandLabel: t('export.expandSheet'), collapseLabel: t('export.collapseSheet') }}
        title={t('export.dialogTitle')}
        description={t('export.dialogDescription')}
        className="max-w-[600px]"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            { id: 'pdf', icon: FileText, color: 'text-red-400', badge: 'bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-300', extension: '.pdf', title: t('export.pdf'), description: t('export.options.pdf') },
            { id: 'png', icon: Image, color: 'text-purple-400', badge: 'bg-purple-50 text-purple-500 dark:bg-purple-500/10 dark:text-purple-300', extension: '.png', title: t('export.png'), description: t('export.options.png') },
            { id: 'wordFixed', icon: FileText, color: 'text-blue-500', badge: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300', extension: '.docx', title: t('export.wordFixed'), description: t('export.options.wordFixed') },
            { id: 'wordEditable', icon: FilePenLine, color: 'text-blue-500', badge: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300', extension: '.docx', title: t('export.wordEditable'), description: t('export.options.wordEditable') },
            { id: 'md', icon: FileCode2, color: 'text-green-500', badge: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300', extension: '.md / .markdown', title: t('export.markdown'), description: t('export.options.markdown') },
            { id: 'json', icon: FileJson, color: 'text-amber-500', badge: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300', extension: '.json', title: t('export.json'), description: t('export.options.json') },
          ] as const).map(({ id, icon: Icon, color, badge, extension, title, description }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleOption(id)}
              className="rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:border-[var(--theme-accent)] hover:bg-[var(--theme-accent-soft)] dark:border-slate-700"
            >
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Icon size={18} className={color} />
                {title}
                <span className={`rounded-md px-2 py-1 text-xs font-medium ${badge}`}>{extension}</span>
              </span>
              <span className="mt-2 block text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</span>
            </button>
          ))}
        </div>
      </StandardModal>
    </div>
  );
}
