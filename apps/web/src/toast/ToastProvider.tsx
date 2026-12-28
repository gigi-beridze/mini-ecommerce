import { useCallback, useRef, useState, type AnimationEvent, type ReactNode } from 'react';
import { CloseIcon } from '../components/icons';
import { ProductImage } from '../components/ProductImage';
import { ToastContext, type Toast, type ToastInput } from './context';

const TOAST_DURATION_MS = 5000;
const MAX_VISIBLE_TOASTS = 3;

interface ToastState extends Toast {
  leaving: boolean;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastState[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)));
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((input: ToastInput) => {
    const id = ++nextId.current;
    setToasts((current) => {
      const active = current.filter((toast) => !toast.leaving);
      const overflow = new Set(active.slice(0, active.length - (MAX_VISIBLE_TOASTS - 1)).map((toast) => toast.id));
      return [
        ...current.map((toast) => (overflow.has(toast.id) ? { ...toast, leaving: true } : toast)),
        { ...input, id, leaving: false },
      ];
    });
  }, []);

  const handleAnimationEnd = (toast: ToastState) => (event: AnimationEvent<HTMLDivElement>) => {
    if (toast.leaving && event.target === event.currentTarget) remove(toast.id);
  };

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.variant} ${toast.leaving ? 'is-leaving' : ''}`}
            onAnimationEnd={handleAnimationEnd(toast)}
          >
            {toast.imageUrl !== undefined && (
              <ProductImage className="toast-image" src={toast.imageUrl} name={toast.description ?? toast.title} />
            )}
            <div className="toast-content">
              <p className="toast-title">{toast.title}</p>
              {toast.description && <p className="toast-description">{toast.description}</p>}
            </div>
            {toast.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" className="icon-button toast-close" aria-label="Dismiss" onClick={() => dismiss(toast.id)}>
              <CloseIcon size={16} />
            </button>
            {!toast.leaving && (
              <span
                className="toast-progress"
                style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}
                onAnimationEnd={() => dismiss(toast.id)}
              />
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
