import { createContext, useContext } from 'react';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

interface ToastContextValue {
  notify: (variant: ToastVariant, message: string, description?: string) => void;
}

export const ToastContext = createContext<ToastContextValue>({
  notify: () => undefined,
});

export function useToast() {
  const { notify } = useContext(ToastContext);
  return {
    success: (message: string, description?: string) => notify('success', message, description),
    error: (message: string, description?: string) => notify('error', message, description),
    info: (message: string, description?: string) => notify('info', message, description),
    warning: (message: string, description?: string) => notify('warning', message, description),
  };
}
