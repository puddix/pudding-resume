import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { lockModalScroll } from '../../utils/modalScrollLock';
import { MobileSheetHandle, type SheetLabels } from './MobileSheetHandle';

export function StandardModal({
  open, title, description, onClose, children, footer, className = '', mobileSheet,
  closeDisabled = false, danger = false, role = 'dialog',
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  mobileSheet?: SheetLabels;
  closeDisabled?: boolean;
  danger?: boolean;
  role?: 'dialog' | 'alertdialog';
}) {
  const { t } = useTranslation('common');
  const titleId = useId();
  const [expanded, setExpanded] = useState(true);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) {
      setExpanded(true);
      return;
    }
    if (!panel.current) return;
    const dialog = panel.current;
    const previous = document.activeElement;
    const unlock = lockModalScroll({ preserveScrollbarGutter: true });
    const initial = dialog.querySelector<HTMLElement>('[data-initial-focus], [role="alertdialog"] footer button');
    (initial ?? dialog).focus({ preventScroll: true });
    return () => {
      unlock();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented) return;
      if (event.key === 'Escape' && !closeDisabled && !event.repeat) {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab' || !panel.current) return;
      const controls = Array.from(panel.current.querySelectorAll<HTMLElement>(
        'button:enabled, input:enabled, textarea:enabled, select:enabled, a[href], [tabindex="0"]',
      )).filter(element => getComputedStyle(element).display !== 'none');
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || document.activeElement === panel.current ||
          !panel.current.contains(document.activeElement) ||
          document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [open, closeDisabled, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className={`fixed inset-0 z-[10000] flex items-center justify-center p-4 ${mobileSheet ? 'mobile-sheet-layer' : ''}`}
      onClick={event => {
        event.stopPropagation();
        if (event.target === event.currentTarget && !closeDisabled) onClose();
      }}
    >
      <div className="modal-backdrop pointer-events-none absolute inset-0" />
      <section
        ref={panel}
        data-expanded={mobileSheet && expanded}
        tabIndex={-1}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? `${titleId}-description` : undefined}
        className={`modal-panel ${mobileSheet ? 'mobile-sheet' : ''} relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden text-slate-900 outline-none dark:text-slate-100 ${danger ? 'modal-panel-danger' : ''} ${className}`}
      >
        {mobileSheet && (
          <MobileSheetHandle
            dialogRef={panel}
            expanded={expanded}
            setExpanded={setExpanded}
            onDismiss={closeDisabled ? undefined : onClose}
            {...mobileSheet}
          />
        )}
        <header className="mx-4 flex shrink-0 items-center justify-between gap-3 border-b border-[var(--glass-line)] pb-4 pt-5 sm:mx-[22px]">
          <h2 id={titleId} className="text-lg font-semibold tracking-[-0.01em]">{title}</h2>
          <button
            type="button"
            disabled={closeDisabled}
            onClick={onClose}
            aria-label={t('close')}
            className="modal-close grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-[18px] sm:px-[22px]">
          {description && (
            <p id={`${titleId}-description`} className="mb-4 text-sm leading-5 text-slate-600 dark:text-slate-300">{description}</p>
          )}
          {children}
        </div>
        {footer && (
          <footer className="flex shrink-0 justify-end gap-3 border-t border-[var(--glass-line)] px-4 pb-[18px] pt-3.5 sm:px-[22px]">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}

export function ModalActions({ onCancel, children, disabled, cancelLabel }: {
  onCancel: () => void;
  children?: ReactNode;
  disabled?: boolean;
  cancelLabel?: string;
}) {
  const { t } = useTranslation('common');
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={onCancel}
        className="glass-control rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors disabled:opacity-50 dark:text-slate-300"
      >
        {cancelLabel ?? t('button.cancel')}
      </button>
      {children}
    </>
  );
}
