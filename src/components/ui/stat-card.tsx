"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon?: React.ReactNode;
  sparklineData?: number[];
}

function StatCard({
  label,
  value,
  change,
  changeLabel,
  icon,
  sparklineData,
  className,
  ...props
}: StatCardProps) {
  const trend =
    change === undefined || change === 0
      ? "neutral"
      : change > 0
        ? "up"
        : "down";

  const trendColor = {
    up: "text-[var(--st-success)] bg-[var(--st-success-soft)]",
    down: "text-[var(--st-danger)] bg-[var(--st-danger-soft)]",
    neutral: "text-[var(--st-text-secondary)] bg-[var(--st-bg-secondary)]",
  }[trend];

  const TrendIcon = {
    up: TrendingUp,
    down: TrendingDown,
    neutral: Minus,
  }[trend];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[var(--st-border)] bg-[var(--st-surface)] p-5 shadow-[var(--st-shadow-card)] transition-colors sm:p-6",
        className
      )}
      {...props}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
            {label}
          </p>
          <p className="tabular-nums text-2xl font-bold text-[var(--st-text)]">
            {value}
          </p>
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--st-orange-soft)] text-[var(--st-orange)]">
            {icon}
          </div>
        )}
      </div>

      {change !== undefined && (
        <div className="mt-3 flex items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              trendColor
            )}
          >
            <TrendIcon className="h-3 w-3" />
            {Math.abs(change)}%
          </span>
          {changeLabel && (
            <span className="text-xs text-[var(--st-text-secondary)]">{changeLabel}</span>
          )}
        </div>
      )}

      {sparklineData && sparklineData.length > 1 && (
        <div className="mt-4">
          <Sparkline data={sparklineData} trend={trend} />
        </div>
      )}
    </div>
  );
}

/* ─── Mini Sparkline SVG ───────────────────────────────────── */

function Sparkline({
  data,
  trend,
}: {
  data: number[];
  trend: "up" | "down" | "neutral";
}) {
  const width = 200;
  const height = 40;
  const padding = 2;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((v, i) => {
    const x = padding + (i / (data.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((v - min) / range) * (height - 2 * padding);
    return `${x},${y}`;
  });

  const linePath = `M${points.join(" L")}`;
  const areaPath = `${linePath} L${width - padding},${height} L${padding},${height} Z`;

  const strokeColor = {
    up: "#21A179",
    down: "#D94F4F",
    neutral: "#64748B",
  }[trend];

  const fillColor = {
    up: "rgba(33, 161, 121, 0.14)",
    down: "rgba(217, 79, 79, 0.14)",
    neutral: "rgba(100, 116, 139, 0.12)",
  }[trend];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      preserveAspectRatio="none"
    >
      <path d={areaPath} fill={fillColor} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export { StatCard };
