import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)] focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "bg-[var(--st-orange-soft)] text-[var(--st-orange)]",
        secondary: "bg-[var(--st-bg-secondary)] text-[var(--st-text-secondary)]",
        destructive: "bg-[var(--st-danger-soft)] text-[var(--st-danger)]",
        outline:
          "border border-[var(--st-border)] bg-transparent text-[var(--st-text-secondary)]",
        success: "bg-[var(--st-success-soft)] text-[var(--st-success)]",
        warning: "bg-[var(--st-warning-soft)] text-[var(--st-warning)]",
        info: "bg-[var(--st-info-soft)] text-[var(--st-info)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
