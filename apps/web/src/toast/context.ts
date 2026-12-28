import { createContext, useContext } from 'react';

export interface ToastInput {
  variant: 'success' | 'error';
  title: string;
  description?: string;
  imageUrl?: string | null;
  action?: { label: string; onClick: () => void };
}

export interface Toast extends ToastInput {
  id: number;
}

export const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error('useToast must be used inside <ToastProvider>');
  return showToast;
}
