"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={textareaId} className="st-form-label">
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          className={cn(
            "flex min-h-[88px] w-full resize-y rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-3.5 py-2.5 text-base text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] transition-colors focus:border-[var(--st-orange)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]/25 disabled:cursor-not-allowed disabled:bg-[var(--st-bg-secondary)] disabled:text-[var(--st-text-secondary)] sm:text-sm",
            error &&
              "border-[var(--st-danger)] focus:border-[var(--st-danger)] focus:ring-[var(--st-danger)]/25",
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1.5 text-xs font-medium text-[var(--st-danger)]">{error}</p>
        )}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
