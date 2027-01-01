import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { lockModalScroll } from '../../utils/modalScrollLock';

export type ExitChoice = 'save' | 'discard' | 'cancel';

interface ExitConfirmOptions {
  isLoggedIn: boolean;
  /** 是否已选择本地存储目录（可据此判断可否保存到本地） */
  localStoragePath?: string;
}

interface ExitConfirmContextType {
  exitConfirm: (options: ExitConfirmOptions) => Promise<ExitChoice>;
}

const ExitConfirmContext = createContext<ExitConfirmContextType | undefined>(undefined);

export function useExitConfirm() {
  const context = useContext(ExitConfirmContext);
  if (!context) {
    throw new Error('useExitConfirm must be used within an ExitConfirmProvider');
  }
  return context;
}

interface PendingState {
  options: ExitConfirmOptions;
  resolve: (choice: ExitChoice) => void;
}

export function ExitConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation('common');
  const [state, setState] = useState<PendingState | null>(null);

  const exitConfirm = useCallback(
    (options: ExitConfirmOptions): Promise<ExitChoice> => {
      return new Promise((resolve) => {
        setState({ options, resolve });
      });
    },
    [],
  );

  const handleChoose = useCallback(
    (choice: ExitChoice) => {
      if (state) {
        state.resolve(choice);
        setState(null);
      }
    },
    [state],
  );

  useEffect(() => {
    if (!state) return;
    const unlock = lockModalScroll();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) handleChoose('cancel');
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      unlock();
    };
  }, [state, handleChoose]);

  return (
    <ExitConfirmContext.Provider value={{ exitConfirm }}>
      {children}
      {state &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center"
            onClick={() => handleChoose('cancel')}
          >
            {/* Backdrop */}
            <div className="modal-backdrop absolute inset-0" />

            {/* Dialog */}
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="exit-confirm-title"
              className={`modal-panel relative p-5 sm:p-6 max-w-[92vw] ${state.options.isLoggedIn ? 'w-[480px]' : 'w-[400px]'}`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Title */}
              <div className="flex items-center gap-2.5 mb-3">
                <div className="flex-shrink-0 w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <h3 id="exit-confirm-title" className="text-base font-semibold text-gray-800">{t('dialog.unsavedChanges.title')}</h3>
              </div>

              {/* Message */}
              <div className="text-sm text-gray-500 leading-relaxed mb-6 space-y-2">
                <p>{t('dialog.unsavedChanges.message')}</p>
                {!state.options.isLoggedIn && !state.options.localStoragePath && (
                  <p className="text-amber-600 font-medium">
                    {t('dialog.unsavedChanges.loginRequiredHint')}
                  </p>
                )}
                {!state.options.isLoggedIn && state.options.localStoragePath && (
                  <p className="text-[var(--theme-accent)] font-medium">
                    {t('dialog.unsavedChanges.localStorageHint')}
                  </p>
                )}
              </div>

              {/* Buttons */}
              <div className={`flex gap-2 text-sm font-medium ${state.options.isLoggedIn ? 'flex-col-reverse sm:flex-row' : 'flex-wrap'}`}>
                <button
                  type="button"
                  onClick={() => handleChoose('discard')}
                  className="min-h-10 rounded-full px-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  {t('button.exitWithoutSaving')}
                </button>

                <button
                  type="button"
                  autoFocus
                  onClick={() => handleChoose('cancel')}
                  className={`min-h-10 rounded-full px-4 ${state.options.isLoggedIn
                    ? 'sm:ml-auto text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10'
                    : 'ml-auto bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] hover:opacity-90'}`}
                >
                  {t('button.continueEditing')}
                </button>
                {state.options.isLoggedIn && (
                  <button
                    type="button"
                    onClick={() => handleChoose('save')}
                    className="min-h-10 rounded-full px-4 bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)] hover:opacity-90"
                  >
                    {t('button.saveAndExit')}
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ExitConfirmContext.Provider>
  );
}
