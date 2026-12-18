import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/utils/cn';
import { ToastContext, type ToastVariant } from './toast-context';

interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
  description?: string;
}

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  success: 'border-emerald-200 bg-white text-emerald-800',
  error: 'border-red-200 bg-white text-red-800',
  info: 'border-sky-200 bg-white text-sky-800',
  warning: 'border-amber-200 bg-white text-amber-800',
};

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
} as const;

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<number, number>());
  const reduceMotion = useReducedMotion();

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (variant: ToastVariant, message: string, description?: string) => {
      const id = nextToastId++;
      setToasts((current) => [...current.slice(-3), { id, variant, message, description }]);
      const timer = window.setTimeout(() => dismiss(id), variant === 'error' ? 7000 : 4500);
      timers.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-live="polite"
            aria-atomic="false"
            className="pointer-events-none fixed inset-x-4 bottom-4 z-[120] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[360px]"
          >
            <AnimatePresence initial={false}>
              {toasts.map((toast) => {
                const Icon = ICONS[toast.variant];
                return (
                  <motion.div
                    key={toast.id}
                    role={toast.variant === 'error' ? 'alert' : 'status'}
                    initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      'pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 shadow-lg shadow-zinc-950/10',
                      VARIANT_CLASSES[toast.variant]
                    )}
                  >
                    <Icon size={17} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{toast.message}</p>
                      {toast.description && (
                        <p className="mt-0.5 text-xs leading-5 text-zinc-500">{toast.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => dismiss(toast.id)}
                      aria-label="Cerrar notificación"
                      className="flex size-7 shrink-0 items-center justify-center rounded-md text-current/60 transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                    >
                      <X size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}
