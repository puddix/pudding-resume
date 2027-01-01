import { useRef, type RefObject, type Dispatch, type SetStateAction } from 'react';

const DISMISS_BELOW_HALF_PX = 56;

export interface SheetLabels {
  expandLabel: string;
  collapseLabel: string;
}

export function MobileSheetHandle({
  dialogRef, expanded, setExpanded, expandLabel, collapseLabel, onDismiss,
}: SheetLabels & {
  dialogRef: RefObject<HTMLElement | null>;
  expanded: boolean;
  setExpanded: Dispatch<SetStateAction<boolean>>;
  onDismiss?: () => void;
}) {
  const drag = useRef<{ id: number; startY: number; height: number } | null>(null);
  const dragged = useRef(false);

  function dismiss(dialog: HTMLElement, remainingHeight: number, close: () => void) {
    if (!dialog.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      close();
      return;
    }

    // Keep the dragged height and offset until unmount so the sheet never snaps back.
    dialog.dataset.dragging = 'true';
    dialog.style.setProperty('--sheet-drag-height', `${remainingHeight}px`);
    dialog.inert = true;
    const duration = Math.min(240, Math.max(120, remainingHeight * 0.65));
    const exit = dialog.animate(
      [{ translate: '0 calc(100% + 64px)' }],
      { duration, easing: 'cubic-bezier(.25, .18, .45, 1)', fill: 'forwards' },
    );
    dialog.parentElement?.querySelector('.modal-backdrop')?.animate(
      [{ opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' },
    );
    const finish = () => {
      if (dialogRef.current === dialog) close();
    };
    exit.finished.then(finish, finish);
  }

  function endDrag(pointerId: number, clientY?: number) {
    const start = drag.current;
    if (!start || start.id !== pointerId) return;
    const distance = clientY === undefined ? 0 : start.startY - clientY;
    drag.current = null;
    const dialog = dialogRef.current;
    const remainingHeight = start.height + distance;
    if (dialog && onDismiss && distance <= -20 && remainingHeight <= window.innerHeight / 2 - DISMISS_BELOW_HALF_PX) {
      dragged.current = true;
      dismiss(dialog, remainingHeight, onDismiss);
      return;
    }
    dialog?.style.removeProperty('--sheet-drag-height');
    dialog?.removeAttribute('data-dragging');
    if (Math.abs(distance) >= 20) {
      dragged.current = true;
      setExpanded(distance > 0);
    }
  }

  return (
    <button
      type="button"
      className="mobile-sheet-handle"
      aria-label={expanded ? collapseLabel : expandLabel}
      aria-expanded={expanded}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || !dialogRef.current) return;
        dragged.current = false;
        drag.current = {
          id: event.pointerId,
          startY: event.clientY,
          height: dialogRef.current.getBoundingClientRect().height,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        const dialog = dialogRef.current;
        if (!start || start.id !== event.pointerId || !dialog) return;
        const distance = start.startY - event.clientY;
        if (!dragged.current && Math.abs(distance) < 5) return;
        dragged.current = true;
        dialog.dataset.dragging = 'true';
        dialog.style.setProperty('--sheet-drag-height', `${start.height + distance}px`);
      }}
      onPointerUp={event => endDrag(event.pointerId, event.clientY)}
      onPointerCancel={event => endDrag(event.pointerId)}
      onLostPointerCapture={event => endDrag(event.pointerId)}
      onClick={event => {
        if (!event.detail || !dragged.current) setExpanded(value => !value);
      }}
    >
      <span />
    </button>
  );
}
