import React, { createContext, useContext, useState, useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { lockModalScroll } from '../../utils/modalScrollLock';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: 'danger' | 'primary' | 'theme';
}

interface ConfirmContextType {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation('common');
  const [state, setState] = useState<ConfirmState | null>(null);
  const messageId = useId();
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setState({
        ...options,
        resolve,
      });
    });
  }, []);

  const handleClose = useCallback(
    (result: boolean) => {
      if (state) {
        state.resolve(result);
        setState(null);
      }
    },
    [state],
  );

  useEffect(() => {
    if (!state) return;
    const unlock = lockModalScroll({
      preserveScrollbarGutter: true,
      gutterBackground: 'color-mix(in srgb, var(--bg-page) 70%, black 30%)',
    });
    const previousFocus = document.activeElement;
    cancelButton.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || (event.key !== 'Escape' && event.key !== 'Tab')) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        if (!event.repeat) handleClose(false);
      } else {
        const next = document.activeElement === cancelButton.current ? confirmButton : cancelButton;
        next.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      unlock();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [state, handleClose]);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {state &&
        createPortal(
          <div
            data-confirm-modal
            className="fixed inset-0 z-[10001] flex items-center justify-center"
            onClick={() => handleClose(false)}
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/30 backdrop-blur-sm modal-backdrop-enter" />

            {/* Dialog */}
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label={state.title}
              aria-describedby={messageId}
              className="relative bg-[var(--bg-card)] rounded-[22px] shadow-2xl p-6 w-[380px] max-w-[90vw] modal-dialog-enter"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Title */}
              <h3 className="text-base font-semibold text-gray-800 mb-2">{state.title}</h3>

              {/* Message */}
              <p id={messageId} className="text-sm text-gray-500 leading-relaxed mb-6">{state.message}</p>

              {/* Buttons */}
              <div className="flex justify-end gap-3">
                <button
                  ref={cancelButton}
                  onClick={() => handleClose(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  {state.cancelText || t('button.cancel')}
                </button>
                <button
                  ref={confirmButton}
                  onClick={() => handleClose(true)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-[color,background-color,filter] ${
                    state.confirmVariant === 'danger'
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : state.confirmVariant === 'theme'
                        ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] hover:brightness-105 active:brightness-95'
                        : 'bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] hover:opacity-90'
                  }`}
                >
                  {state.confirmText || t('button.confirm')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ConfirmContext.Provider>
  );
}
