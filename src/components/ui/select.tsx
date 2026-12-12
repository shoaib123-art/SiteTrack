"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, options, placeholder, id, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="st-form-label">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            id={selectId}
            ref={ref}
            className={cn(
              "flex h-11 w-full appearance-none rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-3.5 py-2 pr-9 text-base font-medium text-[var(--st-text)] transition-colors focus:border-[var(--st-orange)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]/25 disabled:cursor-not-allowed disabled:bg-[var(--st-bg-secondary)] disabled:text-[var(--st-text-secondary)] sm:text-sm",
              error &&
                "border-[var(--st-danger)] focus:border-[var(--st-danger)] focus:ring-[var(--st-danger)]/25",
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--st-text-secondary)]" />
        </div>
        {error && (
          <p className="mt-1.5 text-xs font-medium text-[var(--st-danger)]">{error}</p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
