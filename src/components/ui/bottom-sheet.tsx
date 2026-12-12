"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

const emptySubscribe = () => () => {};

/**
 * Reusable mobile-first BottomSheet (renders as a slide-up sheet on mobile
 * and centered elevated sheet on desktop) with Android safe-area handling.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: BottomSheetProps) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  React.useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", handleEsc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "";
    };
  }, [open, onOpenChange]);

  if (!open || !mounted) return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm transition-opacity"
        onClick={() => onOpenChange(false)}
      />
      <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center sm:inset-0 sm:items-center sm:p-4">
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "st-animate-in st-safe-bottom relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--st-border)] bg-[var(--st-surface-elevated)] text-[var(--st-text)] shadow-[var(--st-shadow-elevated)] sm:max-w-lg sm:rounded-2xl",
            className
          )}
        >
          {/* Mobile drag handle */}
          <div className="flex justify-center pt-2.5 sm:hidden">
            <span className="h-1 w-10 rounded-full bg-[var(--st-border)]" />
          </div>

          {(title || description) && (
            <div className="flex items-start justify-between gap-3 border-b border-[var(--st-border)] px-5 py-4">
              <div className="min-w-0">
                {title && (
                  <h2 className="text-base font-semibold text-[var(--st-text)]">
                    {title}
                  </h2>
                )}
                {description && (
                  <p className="mt-0.5 text-xs text-[var(--st-text-secondary)]">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="rounded-lg p-1.5 text-[var(--st-text-secondary)] hover:bg-[var(--st-bg-secondary)] hover:text-[var(--st-text)]"
                aria-label="Close sheet"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="overflow-y-auto overscroll-contain px-5 py-4">
            {children}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
