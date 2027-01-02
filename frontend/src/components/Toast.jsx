import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  info: {
    icon: Info,
    label: 'Notice',
    border: 'border border-solid border-[var(--color-border-muted)]',
  },
  success: {
    icon: CheckCircle2,
    label: 'Done',
    border: 'border border-solid border-[var(--color-border-strong)]',
  },
  warning: {
    icon: AlertTriangle,
    label: 'Warning',
    border: 'border border-dashed border-[var(--color-border-strong)]',
  },
  error: {
    icon: XCircle,
    label: 'Error',
    border: 'border-2 border-solid border-[var(--color-border-strong)]',
  },
};

export function Toast({ id, variant = 'info', title, message, onDismiss }) {
  const cfg = TOAST_STYLES[variant] || TOAST_STYLES.info;
  const Icon = cfg.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={[
        'glass-overlay ui-toast-enter flex w-full max-w-sm items-start gap-3 p-4 text-[var(--color-text)]',
        cfg.border,
      ].join(' ')}
    >
      <Icon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          {title || cfg.label}
        </p>
        <p className="mt-0.5 text-sm text-[var(--color-text)]">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={() => onDismiss(id)}
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] hover:bg-[var(--color-hover)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ variant = 'info', title, message, duration = 4200 }) => {
      idRef.current += 1;
      const id = `toast-${idRef.current}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, message }]);
      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  const toastRegion = (
    <div
      aria-label="Notifications"
      className="no-print pointer-events-none fixed bottom-4 right-4 left-4 sm:left-auto z-[60] flex flex-col items-end gap-2"
    >
      {toasts.map((item) => (
        <div key={item.id} className="pointer-events-auto w-full sm:w-auto">
          <Toast {...item} onDismiss={dismissToast} />
        </div>
      ))}
    </div>
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' ? createPortal(toastRegion, document.body) : toastRegion}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
