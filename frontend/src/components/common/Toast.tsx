import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ProgressPill } from './ProgressPill';

export type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

function ToastNotification({ toast, remove }: { toast: ToastItem; remove: (id: number) => void }) {
  const { t } = useTranslation('common');
  const [exiting, setExiting] = useState(false);
  const { id, type, message } = toast;

  useEffect(() => {
    const duration = type === 'success' ? 2400 : 5000;
    const timer = window.setTimeout(() => {
      if (exiting) remove(id);
      else setExiting(true);
    }, exiting ? 190 : duration);
    return () => window.clearTimeout(timer);
  }, [exiting, id, remove, type]);

  return (
    <ProgressPill
      taskType="toast"
      status={type}
      title={message}
      result={message}
      progress={type === 'success' ? 100 : 0}
      excludeId="toast"
      exiting={exiting}
      onClose={() => setExiting(true)}
      closeLabel={t('closeNotification')}
    />
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = ++idRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.map(toast => <ToastNotification key={toast.id} toast={toast} remove={removeToast} />)}
    </ToastContext.Provider>
  );
}
