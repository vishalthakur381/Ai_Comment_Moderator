import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { EASE_LUXE, SPRING_SNAPPY } from '../../utils/motion';

export type ToastVariant = 'safe' | 'review' | 'toxic' | 'info';

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, variant = 'info', durationMs = 3400 }: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Fixed Bottom-Right Cream Glass Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const Icon =
              toast.variant === 'safe'
                ? CheckCircle2
                : toast.variant === 'review'
                  ? AlertTriangle
                  : toast.variant === 'toxic'
                    ? ShieldAlert
                    : Info;

            const badgeClass =
              toast.variant === 'safe'
                ? 'text-[#166534] bg-[#DCFCE7]/90'
                : toast.variant === 'review'
                  ? 'text-[#92400E] bg-[#FEF3C7]/90'
                  : toast.variant === 'toxic'
                    ? 'text-[#991B1B] bg-[#FEE2E2]/90'
                    : 'text-[#4F46E5] bg-[#E0E7FF]/90';

            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ ...SPRING_SNAPPY, duration: 0.22, ease: EASE_LUXE }}
                className="glass-elevated pointer-events-auto flex items-start gap-3 rounded-2xl p-3.5 shadow-lg"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}
                >
                  <Icon className="h-4 w-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#1E1B18]">
                    {toast.title}
                  </p>
                  {toast.description && (
                    <p className="mt-0.5 text-[11px] leading-snug text-[#57534E]">
                      {toast.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => dismissToast(toast.id)}
                  className="cursor-pointer rounded-lg p-1 text-[#57534E] hover:bg-white/80 hover:text-[#1E1B18]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

