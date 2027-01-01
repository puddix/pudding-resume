import { ProgressPill } from './ProgressPill';
import { useTranslation } from 'react-i18next';
import type { ExportProgressState } from '../../types/export';

export function ExportProgressDock({ progress }: { progress: ExportProgressState | null }) {
  const { t } = useTranslation('editor');

  if (!progress?.active) return null;

  // Export failures already have a dedicated toast with the full error.
  if (progress.status === 'error') return null;
  const format = progress.format.startsWith('word') ? 'Word' : progress.format.toUpperCase();
  return (
    <ProgressPill
      key={progress.format}
      taskType="export"
      status={progress.status === 'success' ? 'success' : 'loading'}
      title={t('export.progressRunning', { format })}
      result={progress.message}
      progress={progress.progress}
      excludeId="export-progress-dock"
    />
  );
}
