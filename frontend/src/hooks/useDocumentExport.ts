import type { SetExportProgress } from './useExportProgress';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useResume, useAppUI } from '../context/ResumeContext';
import { useToast } from '../components/common/Toast';
import { useAuth } from '../context/AuthContext';
import { exportResumeWithProgress, recordLocalExport } from '../api/export';
import { extractSelfContainedHTML, collectDocumentStyles, processElementHTML, wrapAsDocument } from '../utils/exportHTML';
import { getLayoutCSS } from '../registry/layouts';
import { generateExportFontCSS, waitForFontsReady } from '../config/fontRegistry';
import type { WordMode } from '../types/export';
import {
  buildExportThemeCSS,
  createExportSnapshot,
  downloadExportBlob,
  sanitizeExportFileName,
  waitForPaginationReady,
} from '../utils/exportPipeline';

export function useDocumentExport(setExportProgress: SetExportProgress) {
  const [isExporting, setIsExporting] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const { data: resumeData } = useResume();
  const { ui } = useAppUI();
  const { showToast } = useToast();
  const { refreshProfile } = useAuth();
  const { t, i18n } = useTranslation(['resume', 'editor']);

  const exportDocument = useCallback(async (format: 'pdf' | WordMode, resumeId?: string) => {
    if (!resumeData) {
      console.warn('No resume data to export');
      return;
    }

    const setProgress = (progress: number, message: string, stage?: string) => {
      setExportProgress({
        active: true,
        format,
        status: 'running',
        progress,
        message,
        stage,
      });
    };
    const getServerProgressMessage = (stage?: string, serverMessage?: string) => {
      if (format === 'wordFixed') return t('editor:export.progressFixed');
      const localizedMessage = (() => {
        switch (stage) {
          case 'connected':
          case 'queued':
            return t('editor:export.progressConnected');
          case 'prepare':
            return t('editor:export.progressServerPrepare');
          case 'fonts':
            return t('editor:export.progressServerFonts');
          case 'page':
            return t('editor:export.progressServerPage');
          case 'render':
            return t('editor:export.progressRenderingPdf');
          case 'download':
            return t('editor:export.progressDownload');
          default:
            return t('editor:export.progressRenderingPdf');
        }
      })();

      return i18n.language.toLowerCase().startsWith('zh')
        ? serverMessage || localizedMessage
        : localizedMessage;
    };

    setIsExporting(true);
    setProgress(4, format === 'pdf' ? t('editor:export.progressPreparePdf') : t('editor:export.progressPrepareWord'), 'prepare');

    try {
      const container = previewRef.current;
      if (!container) {
        throw new Error(t('export.previewNotFound'));
      }

      await waitForFontsReady();
      setProgress(8, t('editor:export.progressFontsReady'), 'fonts');
      await waitForPaginationReady(container);
      setProgress(14, t('editor:export.progressPagination'), 'pagination');

      const { snapshot, dispose } = createExportSnapshot(container);
      setProgress(18, t('editor:export.progressClone'), 'clone');

      try {
        const resumeName = sanitizeExportFileName(ui.resumeMeta?.name, t('list.unnamedResume'));
        let output: Blob;
        let fontTimedOut = false;
        if (format === 'wordEditable') {
          setProgress(40, t('editor:export.progressEditable'), 'render');
          const { exportEditableWord } = await import('../utils/exportWord/editable');
          output = await exportEditableWord(snapshot, ui.theme).catch(error => {
            console.error('Editable Word generation failed', error);
            throw new Error(t('editor:export.wordFailed'));
          });
        } else {
          const fontCSS = generateExportFontCSS(ui.theme.typography.fontFamily);
          const layoutCSS = getLayoutCSS(ui.theme.layoutId);
          const documentStyles = collectDocumentStyles(layoutCSS, buildExportThemeCSS(ui.theme));
          const papers = snapshot.querySelectorAll<HTMLElement>('.resume-paper');
          let html: string;

          if (papers.length > 1) {
            const paperBodies: string[] = [];
            const paperList = Array.from(papers);
            for (let index = 0; index < paperList.length; index += 1) {
              paperBodies.push(await processElementHTML(paperList[index]));
              setProgress(
                Math.min(28, 20 + Math.round(((index + 1) / paperList.length) * 8)),
                t('editor:export.progressProcessPage', { current: index + 1, total: paperList.length }),
                'html',
              );
            }
            html = wrapAsDocument(paperBodies.join(''), documentStyles, fontCSS);
          } else {
            html = await extractSelfContainedHTML(snapshot, documentStyles, fontCSS);
            setProgress(28, t('editor:export.progressBuildPage'), 'html');
          }

          setProgress(30, t('editor:export.progressUpload'), 'upload');

          const result = await exportResumeWithProgress(
            'pdf',
            html,
            resumeName,
            resumeId,
            (event) => {
              if (event.type !== 'progress') return;
              const serverProgress = typeof event.progress === 'number' ? event.progress : 0;
              setProgress(
                Math.min(98, 30 + Math.round(serverProgress * (format === 'pdf' ? 0.68 : 0.4))),
                getServerProgressMessage(event.stage, event.message),
                event.stage,
              );
            },
          );

          fontTimedOut = result.fontTimedOut;
          output = result.blob;
          if (format === 'wordFixed') {
            const { exportFixedWord } = await import('../utils/exportWord/fixed');
            output = await exportFixedWord(output, (current, total) => {
              setProgress(70 + Math.round(current / total * 28), t('editor:export.progressProcessPage', { current, total }), 'render');
            });
          }
        }

        if (format === 'wordEditable') await recordLocalExport();
        await refreshProfile();

        const filename = format === 'pdf'
          ? resumeName + '.pdf'
          : resumeName + '-' + t('editor:export.suffix.' + format) + '.docx';
        downloadExportBlob(output, filename);

        if (fontTimedOut) {
          showToast(t('export.fontLoadTimeout', { format: format === 'pdf' ? 'PDF' : 'Word' }), 'error');
        }

        setExportProgress({
          active: true,
          format,
          status: 'success',
          progress: 100,
          message: format === 'pdf' ? t('editor:export.progressCompletePdf') : t('editor:export.progressCompleteWord'),
          stage: 'complete',
        });
      } finally {
        dispose();
      }
    } catch (e) {
      const fallback = format === 'pdf' ? t('export.pdfFailed') : t('editor:export.wordFailed');
      const message = e instanceof Error ? e.message : fallback;
      setExportProgress({
        active: true,
        format,
        status: 'error',
        progress: 100,
        message,
        stage: 'error',
      });
      showToast(message, 'error');
    } finally {
      setIsExporting(false);
    }
  }, [i18n.language, resumeData, setExportProgress, showToast, t, ui]);

  const exportPDF = useCallback((resumeId?: string) => exportDocument('pdf', resumeId), [exportDocument]);
  const exportWord = useCallback((mode: WordMode, resumeId?: string) => exportDocument(mode, resumeId), [exportDocument]);
  return { previewRef, exportPDF, exportWord, isExporting };
}
