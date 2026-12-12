"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="st-form-label">
            {label}
          </label>
        )}
        <input
          type={type}
          id={inputId}
          className={cn(
            "flex h-11 w-full rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-3.5 py-2 text-base text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] transition-colors focus:border-[var(--st-orange)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]/25 disabled:cursor-not-allowed disabled:bg-[var(--st-bg-secondary)] disabled:text-[var(--st-text-secondary)] sm:text-sm",
            error &&
              "border-[var(--st-danger)] focus:border-[var(--st-danger)] focus:ring-[var(--st-danger)]/25",
            className
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="mt-1.5 text-xs font-medium text-[var(--st-danger)]">{error}</p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };
