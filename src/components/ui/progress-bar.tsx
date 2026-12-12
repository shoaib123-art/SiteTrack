"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  color?: "orange" | "blue" | "green" | "red" | "yellow" | "purple";
  size?: "sm" | "md" | "lg";
}

const colorMap: Record<string, string> = {
  orange: "bg-[var(--st-orange)]",
  blue: "bg-[var(--st-info)]",
  green: "bg-[var(--st-success)]",
  red: "bg-[var(--st-danger)]",
  yellow: "bg-[var(--st-warning)]",
  purple: "bg-[var(--st-info)]",
};

const sizeMap: Record<string, string> = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-4",
};

function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  color = "orange",
  size = "md",
  className,
  ...props
}: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className={cn("w-full", className)} {...props}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between">
          {label && (
            <span className="text-sm font-medium text-[var(--st-text)]">{label}</span>
          )}
          {showValue && (
            <span className="tabular-nums text-sm font-semibold text-[var(--st-text-secondary)]">
              {Math.round(percentage)}%
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          "w-full overflow-hidden rounded-full bg-[var(--st-bg-secondary)]",
          sizeMap[size]
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 ease-out",
            colorMap[color]
          )}
          style={{ width: `${percentage}%` }}
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
        />
      </div>
    </div>
  );
}

export { ProgressBar };
