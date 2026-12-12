import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─── Spinner ───────────────────────────────────────────────── */

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg";
}

const spinnerSizes: Record<string, string> = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-10 w-10",
};

function Spinner({ size = "md", className, ...props }: SpinnerProps) {
  return (
    <div className={cn("flex items-center justify-center", className)} {...props}>
      <Loader2 className={cn("animate-spin text-[var(--st-orange)]", spinnerSizes[size])} />
    </div>
  );
}

/* ─── Full Page Loader ──────────────────────────────────────── */

export interface FullPageLoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string;
}

function FullPageLoader({
  message = "Loading...",
  className,
  ...props
}: FullPageLoaderProps) {
  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--st-bg)]/85 backdrop-blur-sm",
        className
      )}
      {...props}
    >
      <Loader2 className="h-10 w-10 animate-spin text-[var(--st-orange)]" />
      {message && (
        <p className="mt-4 text-sm font-medium text-[var(--st-text-secondary)]">
          {message}
        </p>
      )}
    </div>
  );
}

/* ─── Skeleton ──────────────────────────────────────────────── */

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-[var(--st-bg-secondary)]", className)}
      {...props}
    />
  );
}

/* ─── Skeleton helpers ──────────────────────────────────────── */

function SkeletonText({
  lines = 3,
  className,
  ...props
}: { lines?: number } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("space-y-2", className)} {...props}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn("h-4", i === lines - 1 ? "w-3/4" : "w-full")}
        />
      ))}
    </div>
  );
}

function SkeletonCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "space-y-4 rounded-2xl border border-[var(--st-border)] bg-[var(--st-surface)] p-6",
        className
      )}
      {...props}
    >
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-4 w-3/4" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

export { Spinner, FullPageLoader, Skeleton, SkeletonText, SkeletonCard };
