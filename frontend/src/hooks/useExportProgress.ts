import { useEffect, useState } from 'react';
import type { ExportProgressState } from '../types/export';

export type SetExportProgress = (progress: ExportProgressState | null) => void;

export function useExportProgress() {
  const [exportProgress, setExportProgress] = useState<ExportProgressState | null>(null);

  useEffect(() => {
    if (!exportProgress || exportProgress.status === 'running') return;
    const delay = exportProgress.status === 'success' ? 2600 : 4200;
    const timer = window.setTimeout(() => setExportProgress(null), delay);
    return () => window.clearTimeout(timer);
  }, [exportProgress]);

  return { exportProgress, setExportProgress };
}
