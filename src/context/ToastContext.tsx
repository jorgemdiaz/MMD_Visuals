import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'warning' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      window.setTimeout(() => {
        removeToast(id);
      }, 4500);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-gutter-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const styles: Record<ToastVariant, string> = {
            success: 'bg-surface-card border-primary text-on-surface',
            warning: 'bg-warning-tint border-warning-border text-on-warning-tint',
            error: 'bg-error-tint border-error-border text-on-error-tint',
            info: 'bg-surface-card border-outline-strong text-on-surface',
          };

          const Icon =
            toast.variant === 'success'
              ? CheckCircle2
              : toast.variant === 'warning'
                ? AlertTriangle
                : toast.variant === 'error'
                  ? XCircle
                  : Info;

          const iconColor =
            toast.variant === 'success'
              ? 'text-primary'
              : toast.variant === 'warning'
                ? 'text-warning'
                : toast.variant === 'error'
                  ? 'text-error'
                  : 'text-primary';

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto border rounded-lg p-gutter-md shadow-2xl flex items-start justify-between gap-gutter-sm transition-all duration-panel-reveal ${styles[toast.variant]}`}
            >
              <div className="flex items-start gap-gutter-sm">
                <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
                <p className="font-body text-body-sm leading-snug">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Cerrar notificación"
                className="text-on-surface-muted hover:text-on-surface shrink-0 p-0.5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de ToastProvider');
  }
  return ctx;
}
