"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle2, AlertCircle, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

interface ToastContextType {
  toast: (params: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextType>({
  toast: () => {},
  dismiss: () => {},
});

export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

const toastIcons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="h-5 w-5 text-[var(--st-success)]" />,
  error: <AlertCircle className="h-5 w-5 text-[var(--st-danger)]" />,
  warning: <AlertTriangle className="h-5 w-5 text-[var(--st-warning)]" />,
  info: <Info className="h-5 w-5 text-[var(--st-info)]" />,
};

const toastStyles: Record<ToastType, string> = {
  success: "border-[var(--st-success)]/40 bg-[var(--st-surface-elevated)]",
  error: "border-[var(--st-danger)]/40 bg-[var(--st-surface-elevated)]",
  warning: "border-[var(--st-warning)]/40 bg-[var(--st-surface-elevated)]",
  info: "border-[var(--st-info)]/40 bg-[var(--st-surface-elevated)]",
};

function ToastItem({
  toast: t,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: string) => void;
}) {
  const [isExiting, setIsExiting] = React.useState(false);

  React.useEffect(() => {
    const duration = t.duration ?? 5000;
    const exitTimer = setTimeout(() => setIsExiting(true), duration - 300);
    const removeTimer = setTimeout(() => onDismiss(t.id), duration);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(removeTimer);
    };
  }, [t.id, t.duration, onDismiss]);

  return (
    <div
      className={cn(
        "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border p-4 text-[var(--st-text)] shadow-[var(--st-shadow-elevated)] transition-all duration-300",
        toastStyles[t.type],
        isExiting ? "opacity-0 translate-x-4" : "opacity-100 translate-x-0"
      )}
      role="alert"
    >
      <div className="shrink-0 mt-0.5">{toastIcons[t.type]}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--st-text)]">{t.title}</p>
        {t.description && (
          <p className="mt-1 text-sm text-[var(--st-text-secondary)]">{t.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(t.id)}
        className="shrink-0 rounded-lg p-1 text-[var(--st-text-secondary)] hover:bg-[var(--st-bg-secondary)] hover:text-[var(--st-text)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

let toastCounter = 0;
const emptySubscribe = () => () => {};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const addToast = React.useCallback((params: Omit<Toast, "id">) => {
    const id = `toast-${++toastCounter}-${Date.now()}`;
    setToasts((prev) => [...prev, { ...params, id }]);
  }, []);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const contextValue = React.useMemo(
    () => ({ toast: addToast, dismiss }),
    [addToast, dismiss]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {mounted &&
        createPortal(
          <div className="pointer-events-none fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-0 z-[100] flex max-h-screen w-full flex-col gap-2 p-4 md:bottom-0 sm:max-w-[420px]">
            {toasts.map((t) => (
              <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
            ))}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}
