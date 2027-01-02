import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, X, XCircle } from 'lucide-react';
import type { TaskProgressStatus, TaskProgressType } from './TaskProgressDock';

export interface ProgressAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
}

interface ProgressProps {
  taskType?: TaskProgressType | 'toast';
  status: TaskProgressStatus | 'info';
  title: string;
  result: string;
  error?: string;
  progress: number;
  excludeId: string;
  actions?: ProgressAction[];
  exiting?: boolean;
  onClose?: () => void;
  closeLabel?: string;
}

function getProgressRoot() {
  let root = document.getElementById('progress-pill-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'progress-pill-root';
    root.className = 'no-print pointer-events-none fixed inset-x-3 top-[var(--global-editor-topbar-height)] z-[10100] flex flex-col items-center gap-2';
    root.dataset.exportExclude = 'progress-pill-root';
    document.body.appendChild(root);
  }
  return root;
}

export function ProgressPill({
  taskType, status, title, result, error, progress, excludeId, actions, exiting, onClose, closeLabel,
}: ProgressProps) {
  const complete = status === 'success';
  const failed = status === 'error';
  const target = complete ? 100 : Math.max(0, Math.min(100, progress));
  const current = useRef(0);
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const from = current.current;
    if (!window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches || target <= from) {
      current.current = target;
      setPercent(target);
      return;
    }

    // Start each update where the previous frame left off, even for bursty server events.
    const start = performance.now();
    const duration = complete ? 240 : Math.min(560, 240 + (target - from) * 8);
    let frame: number;
    function tick(now: number) {
      const elapsed = Math.max(0, Math.min(1, (now - start) / duration));
      current.current = from + (target - from) * (1 - (1 - elapsed) ** 3);
      setPercent(current.current);
      if (elapsed < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, complete]);

  return createPortal(
    <div
      className="app-nav-glass progress-pill"
      data-task-type={taskType}
      data-export-exclude={excludeId}
      data-complete={complete}
      data-error={failed}
      data-exiting={exiting}
    >
      <div
        className="progress-pill-main"
        role={failed ? 'alert' : 'status'}
        data-type={taskType === 'toast' ? status : undefined}
      >
        {status === 'info' ? <Info size={20} aria-hidden="true" /> : failed ? <XCircle size={20} className="shrink-0 text-rose-500" /> : (
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor">
            <circle cx="10" cy="10" r="8" strokeWidth="2.4" opacity=".16" />
            <circle cx="10" cy="10" r="8" strokeWidth="2.4" transform="rotate(-90 10 10)"
              strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - percent} />
            {complete && <path className="progress-pill-check" d="m6.5 10 2.4 2.4 4.8-5" strokeWidth="2"
              pathLength="1" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        )}
        {status === 'loading' ? (
          <span className="progress-pill-running">
            <span className="truncate">{title}</span>
            <span className="w-[4ch] shrink-0 text-right tabular-nums text-[var(--text-secondary)]" aria-hidden="true">
              {Math.round(percent)}%
            </span>
          </span>
        ) : (
          <span className="progress-pill-result whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{failed ? title : result}</span>
        )}
      </div>
      {failed && error && <p className="progress-pill-error">{error}</p>}
      {actions?.map(action => (
        <button key={action.label} type="button" onClick={action.onClick} data-variant={action.variant}>
          {action.label}
        </button>
      ))}
      {onClose && status !== 'loading' && (
        <button type="button" aria-label={closeLabel} onClick={onClose}><X size={16} /></button>
      )}
    </div>,
    getProgressRoot(),
  );
}
