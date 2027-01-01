import { ProgressPill, type ProgressAction } from './ProgressPill';
import { useCallback, useEffect, useRef, useState } from 'react';

export type TaskProgressStatus = 'loading' | 'success' | 'error';
export type TaskProgressType = 'translate' | 'diagnosis' | 'ats' | 'export' | 'import';

interface TaskProgressDockProps {
  visible: boolean;
  taskType?: TaskProgressType;
  status: TaskProgressStatus;
  title: string;
  description: string;
  successMessage?: string;
  errorMessage?: string;
  progress?: number;
  excludeId?: string;
  onClose?: () => void;
  closeLabel?: string;
  duration?: number;
  actions?: ProgressAction[];
}

const EXIT_ANIMATION_DURATION = 190;

export function TaskProgressDock({
  visible,
  taskType,
  status,
  title,
  description,
  successMessage,
  errorMessage,
  progress,
  excludeId = 'task-progress-dock',
  onClose,
  closeLabel = 'Close',
  duration,
  actions,
}: TaskProgressDockProps) {
  const [exiting, setExiting] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const beginClose = useCallback(() => {
    if (!onClose || exiting) return;
    setExiting(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, EXIT_ANIMATION_DURATION);
  }, [exiting, onClose]);

  useEffect(() => {
    setExiting(false);
  }, [status, visible]);

  useEffect(() => {
    if (!visible || status === 'loading' || !duration || !onClose) return;
    const timer = window.setTimeout(beginClose, duration);
    return () => window.clearTimeout(timer);
  }, [beginClose, duration, onClose, status, visible]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
  }, []);

  if (!visible || typeof document === 'undefined') return null;

  const normalizedProgress = Math.max(0, Math.min(100, Math.round(progress ?? (status === 'loading' ? 24 : 100))));
  const resolvedDescription = status === 'success' && successMessage
    ? successMessage
    : status === 'error' && errorMessage
      ? errorMessage
      : description;

  return (
    <ProgressPill
      taskType={taskType}
      status={status}
      title={title}
      result={taskType === 'import' || taskType === 'diagnosis' ? resolvedDescription : title}
      error={resolvedDescription}
      progress={normalizedProgress}
      excludeId={excludeId}
      actions={actions}
      exiting={exiting}
      onClose={onClose ? beginClose : undefined}
      closeLabel={closeLabel}
    />
  );
}
