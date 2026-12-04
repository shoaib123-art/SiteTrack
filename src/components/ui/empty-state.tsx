import * as React from "react";
import { cn } from "@/lib/utils";
import { type LucideIcon, Inbox, Plus } from "lucide-react";
import { Button, type ButtonProps } from "./button";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: ButtonProps["variant"];
    icon?: LucideIcon;
  };
}

function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  children,
  ...props
}: EmptyStateProps) {
  const ActionIcon = action?.icon || Plus;

  return (
    <div
      className={cn(
        "st-animate-in flex flex-col items-center justify-center rounded-2xl border border-dashed border-orange-300 bg-orange-50/25 px-6 py-12 text-center",
        className
      )}
      {...props}
    >
      {/* Crisp site/blueprint illustration */}
      <div className="relative mx-auto mb-3 flex h-20 w-24 items-center justify-center">
        <svg
          viewBox="0 0 120 96"
          className="h-20 w-24 text-orange-200"
          fill="none"
          aria-hidden="true"
        >
          <rect x="10" y="18" width="100" height="66" rx="12" fill="currentColor" fillOpacity="0.45" />
          <path d="M26 70V42l22-12 22 12v28H26z" stroke="#ea580c" strokeWidth="2.5" fill="#fff7ed" />
          <path d="M70 70V50h22v20H70z" stroke="#ea580c" strokeWidth="2.5" fill="#ffedd5" />
          <circle cx="90" cy="28" r="7" fill="#ea580c" fillOpacity="0.25" />
        </svg>
        <div className="absolute bottom-0 right-1 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-slate-500">{description}</p>
      )}
      {action && (
        <Button
          size="lg"
          className="mt-6 min-h-[48px] px-6 text-base"
          variant={action.variant || "default"}
          onClick={action.onClick}
        >
          <ActionIcon className="h-5 w-5" />
          {action.label}
        </Button>
      )}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}

export { EmptyState };
