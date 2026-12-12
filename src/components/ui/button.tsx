"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--st-bg)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--st-orange)] text-white shadow-sm hover:bg-[var(--st-orange-hover)] active:bg-[var(--st-orange-active)]",
        destructive:
          "bg-[var(--st-danger)] text-white shadow-sm hover:brightness-95 active:brightness-90",
        outline:
          "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)] shadow-xs hover:border-[var(--st-orange)] hover:bg-[var(--st-orange-soft)]",
        secondary:
          "bg-[var(--st-orange-soft)] text-[var(--st-orange)] shadow-xs hover:brightness-95",
        ghost:
          "text-[var(--st-text-secondary)] hover:bg-[var(--st-bg-secondary)] hover:text-[var(--st-text)]",
        link: "text-[var(--st-orange)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-xl px-3.5 text-xs",
        lg: "h-12 rounded-xl px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading = false, children, disabled, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
