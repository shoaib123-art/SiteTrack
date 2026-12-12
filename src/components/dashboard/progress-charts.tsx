"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, FilterX } from "lucide-react";
import type {
  WorkspaceBOQItem,
  WorkspaceDPR,
  WorkspaceIssue,
  WorkspaceProject,
  WorkspaceSite,
} from "@/lib/workspace-store";
import { formatCurrency } from "@/lib/utils";
import { useIsMobile, hapticTap } from "@/lib/ui-feedback";
import { useSidebarStore, resolveIsDark } from "@/components/layout/sidebar-store";

export interface ChartFeedFilter {
  eventType: string;
  keyword?: string;
  label: string;
}

interface ProgressChartsProps {
  project?: WorkspaceProject;
  site?: WorkspaceSite;
  boqItems: WorkspaceBOQItem[];
  dprs: WorkspaceDPR[];
  issues: WorkspaceIssue[];
  actualPct: number;
  plannedPct: number;
  activeFilter: ChartFeedFilter | null;
  onSelectFilter: (filter: ChartFeedFilter | null) => void;
}

const SLICE_COLORS = ["#F36B16", "#21A179", "#E5A52D", "#3987CC", "#64748B"];

function AnimatedProgressRing({
  actualPct,
  plannedPct,
}: {
  actualPct: number;
  plannedPct: number;
}) {
  const r = 46;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, actualPct));
  const offset = circ - (clamped / 100) * circ;
  const diff = actualPct - plannedPct;
  const ringStroke =
    diff < -10 ? "#D94F4F" : diff < -2 ? "#E5A52D" : "#21A179";

  return (
    <div className="flex items-center gap-5">
      <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
        <svg viewBox="0 0 110 110" className="h-28 w-28 -rotate-90">
          <circle
            cx="55"
            cy="55"
            r={r}
            stroke="var(--st-border)"
            strokeWidth="10"
            fill="none"
          />
          <circle
            cx="55"
            cy="55"
            r={r}
            stroke={ringStroke}
            strokeWidth="10"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-extrabold text-slate-900">
            {actualPct}%
          </span>
          <span className="text-[10px] font-medium text-slate-500">
            Actual
          </span>
        </div>
      </div>

      <div className="space-y-1 text-xs">
        <p className="font-semibold text-slate-900">
          Planned: <span className="text-slate-700">{plannedPct}%</span>
        </p>
        <p className="font-semibold text-slate-900">
          Variance:{" "}
          <span
            className={
              diff >= 0
                ? "text-emerald-700"
                : diff < -10
                  ? "text-red-700"
                  : "text-amber-700"
            }
          >
            {diff >= 0 ? `+${diff.toFixed(1)}%` : `${diff.toFixed(1)}%`}
          </span>
        </p>
        <Badge
          variant={
            diff < -10 ? "destructive" : diff < -2 ? "warning" : "success"
          }
        >
          {diff < -10 ? "Behind Plan" : diff < -2 ? "Slightly Behind" : "On Schedule"}
        </Badge>
      </div>
    </div>
  );
}

export function ProgressCharts({
  project,
  boqItems,
  dprs,
  issues,
  actualPct,
  plannedPct,
  activeFilter,
  onSelectFilter,
}: ProgressChartsProps) {
  const isMobile = useIsMobile();
  const themeMode = useSidebarStore((s) => s.themeMode);
  const isDark = resolveIsDark(themeMode);
  const chartColors = {
    orange: isDark ? "#F36B16" : "#E96816",
    success: "#21A179",
    warning: "#E5A52D",
    danger: "#D94F4F",
    info: "#3987CC",
    grid: isDark ? "#34445A" : "#E1E6ED",
    tick: isDark ? "#AAB9CA" : "#64748B",
    neutralBar: isDark ? "#34445A" : "#94A3B8",
    tooltipStyle: {
      backgroundColor: isDark ? "#26364B" : "#FFFFFF",
      border: `1px solid ${isDark ? "#34445A" : "#E1E6ED"}`,
      borderRadius: "12px",
      color: isDark ? "#F4F7FB" : "#182638",
      fontSize: "12px",
    } satisfies React.CSSProperties,
  };
  const [dailyRange, setDailyRange] = React.useState<7 | 14>(7);
  const [mobileChartIdx, setMobileChartIdx] = React.useState(0);
  const [nowMs] = React.useState(() => Date.now());
  const touchStartX = React.useRef<number | null>(null);

  const sortedDprs = React.useMemo(
    () => [...dprs].sort((a, b) => a.date.localeCompare(b.date)),
    [dprs]
  );

  // 2. Progress by work section (horizontal bars)
  const sectionData = React.useMemo(() => {
    const map = new Map<string, { amount: number; earned: number }>();
    for (const item of boqItems) {
      const sec = item.section || "General";
      const prev = map.get(sec) || { amount: 0, earned: 0 };
      const cumQty = dprs
        .flatMap((d) => d.workEntries || [])
        .filter((w) => w.boqItemId === item.id)
        .reduce((s, w) => s + w.todayQty, 0);
      const pct = item.boqQty > 0 ? Math.min(1, cumQty / item.boqQty) : 0;
      map.set(sec, {
        amount: prev.amount + (item.amount || item.boqQty * item.rate || 1),
        earned: prev.earned + pct * (item.amount || item.boqQty * item.rate || 1),
      });
    }
    return Array.from(map.entries())
      .map(([section, v]) => ({
        section: section.length > 14 ? `${section.slice(0, 12)}..` : section,
        fullSection: section,
        actual: v.amount > 0 ? Math.round((v.earned / v.amount) * 100) : 0,
        planned: Math.round(plannedPct),
      }))
      .slice(0, 6);
  }, [boqItems, dprs, plannedPct]);

  // 3. S-Curve (Line: planned vs actual cumulative)
  const sCurveData = React.useMemo(() => {
    if (sortedDprs.length === 0) {
      return [
        { date: "Start", planned: 0, actual: 0 },
        { date: "Today", planned: plannedPct, actual: actualPct },
      ];
    }
    let running = 0;
    const totalAmt = boqItems.reduce((s, b) => s + (b.amount || 1), 0) || 1;
    const rateMap = new Map(boqItems.map((b) => [b.id, b.rate || 1]));
    return sortedDprs.map((d, idx) => {
      const earnedToday = (d.workEntries || []).reduce(
        (s, w) => s + (w.todayQty || 0) * (rateMap.get(w.boqItemId) || 1),
        0
      );
      running += earnedToday;
      const pct = Math.min(100, Math.round((running / totalAmt) * 1000) / 10);
      const plannedStep = Math.round(((idx + 1) / sortedDprs.length) * (plannedPct || pct));
      return {
        date: d.date.slice(5),
        planned: plannedStep,
        actual: pct || actualPct,
      };
    });
  }, [sortedDprs, boqItems, plannedPct, actualPct]);

  // 4. Daily output (last 7 or 14 days) + 9. Weather lost hours
  const dailyWindow = React.useMemo(() => {
    const arr: Array<{ day: string; iso: string; outputUnits: number; hoursLost: number; workers: number }> = [];
    for (let offset = dailyRange - 1; offset >= 0; offset--) {
      const dt = new Date(nowMs - offset * 86400000);
      const iso = dt.toISOString().split("T")[0];
      const dayDprs = dprs.filter((d) => d.date === iso);
      const outputUnits = dayDprs
        .flatMap((d) => d.workEntries || [])
        .reduce((s, w) => s + (w.todayQty || 0), 0);
      const hoursLost = dayDprs.reduce((s, d) => s + (d.hoursLost || 0), 0);
      const workers = dayDprs.reduce((s, d) => s + (d.manpowerTotal || 0), 0);
      arr.push({
        day: dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
        iso,
        outputUnits: Math.round(outputUnits * 10) / 10,
        hoursLost,
        workers,
      });
    }
    return arr;
  }, [dprs, dailyRange, nowMs]);

  // 5. Manpower by trade today (<= 5 slices)
  const latestDpr = sortedDprs[sortedDprs.length - 1];
  const manpowerPieData = React.useMemo(() => {
    const list = (latestDpr?.manpower || []).filter((m) => m.count > 0);
    const sorted = [...list].sort((a, b) => b.count - a.count);
    const top4 = sorted.slice(0, 4);
    const otherTotal = sorted.slice(4).reduce((s, m) => s + m.count, 0);
    const res = top4.map((m) => ({ name: m.trade, value: m.count }));
    if (otherTotal > 0) res.push({ name: "Other", value: otherTotal });
    return res;
  }, [latestDpr]);

  // 6. Equipment status (stacked bar: working, idle, breakdown)
  const equipmentBarData = React.useMemo(() => {
    return (latestDpr?.equipment || []).map((eq) => ({
      name: eq.equipment.length > 10 ? `${eq.equipment.slice(0, 9)}..` : eq.equipment,
      working: eq.working,
      idle: eq.idle,
      breakdown: eq.breakdown,
    }));
  }, [latestDpr]);

  // 7. Issues by type (<= 5 slices: Material, Drawing, Access, Weather, Other)
  const issuePieData = React.useMemo(() => {
    const counts: Record<string, number> = {
      Material: 0,
      Drawing: 0,
      Access: 0,
      Weather: 0,
      Other: 0,
    };
    const allHindrances = dprs.flatMap((d) => d.hindrances || []);
    for (const h of allHindrances) {
      if (h.category.includes("Material")) counts.Material++;
      else if (h.category.includes("Drawing")) counts.Drawing++;
      else if (h.category.includes("Access")) counts.Access++;
      else if (h.category.includes("Weather")) counts.Weather++;
      else counts.Other++;
    }
    for (const iss of issues) {
      if (iss.sourceDprId) continue; // Already counted from hindrances
      const t = iss.title.toLowerCase();
      if (t.includes("material")) counts.Material++;
      else if (t.includes("drawing")) counts.Drawing++;
      else if (t.includes("access") || t.includes("land")) counts.Access++;
      else if (t.includes("weather") || t.includes("rain")) counts.Weather++;
      else counts.Other++;
    }
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }));
  }, [dprs, issues]);

  // 8. Quality tests (stacked bar: pass, fail, pending)
  const qualitySummary = React.useMemo(() => {
    let pass = 0;
    let fail = 0;
    let pending = 0;
    for (const d of dprs) {
      for (const q of d.qualityChecks || []) {
        if (q.status === "PASS") pass++;
        else if (q.status === "FAIL") fail++;
        else pending++;
      }
    }
    return [{ label: "Site QA Tests", PASS: pass, FAIL: fail, PENDING: pending }];
  }, [dprs]);

  // 10. Cost: Certified vs Budget
  const totalBudget =
    project?.contractValue ||
    boqItems.reduce((s, b) => s + (b.amount || b.boqQty * b.rate), 0);
  const certifiedEarned = Math.round((actualPct / 100) * totalBudget);
  const costData = [
    {
      name: "Budget vs Earned",
      Budget: totalBudget,
      Certified: certifiedEarned,
    },
  ];
  const currency = project?.currency || "PKR";

  const chartCards = [
    {
      id: "overall",
      title: "1. Overall Progress",
      question: "Are we on schedule?",
      node: <AnimatedProgressRing actualPct={actualPct} plannedPct={plannedPct} />,
    },
    {
      id: "section",
      title: "2. Progress by Work Section",
      question: "Which section is lagging?",
      node:
        sectionData.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">
            Add BOQ items with sections to compare actual vs planned.
          </p>
        ) : (
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sectionData}
                layout="vertical"
                onClick={(e) => {
                  const sec = e?.activeLabel;
                  if (sec) {
                    hapticTap();
                    onSelectFilter({
                      eventType: "PROGRESS",
                      label: `Section: ${String(sec)}`,
                    });
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis type="number" domain={[0, 100]} unit="%" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <YAxis type="category" dataKey="section" width={88} fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <Tooltip contentStyle={chartColors.tooltipStyle} />
                <Bar dataKey="actual" name="Actual %" fill={chartColors.orange} radius={[0, 6, 6, 0]} />
                <Bar dataKey="planned" name="Planned %" fill={chartColors.info} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ),
    },
    {
      id: "scurve",
      title: "3. S-Curve (Cumulative)",
      question: "How far ahead or behind over time?",
      node: (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sCurveData}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
              <XAxis dataKey="date" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <YAxis unit="%" domain={[0, 100]} fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <Tooltip contentStyle={chartColors.tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11, color: chartColors.tick }} />
              <Line
                type="monotone"
                dataKey="planned"
                name="Planned %"
                stroke={chartColors.info}
                strokeWidth={2}
                strokeDasharray="4 4"
              />
              <Line
                type="monotone"
                dataKey="actual"
                name="Actual %"
                stroke={chartColors.orange}
                strokeWidth={2.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ),
    },
    {
      id: "dailyOutput",
      title: `4. Daily Output (Last ${dailyRange}d)`,
      question: "Is productivity rising or falling?",
      extra: (
        <div className="flex gap-1">
          {([7, 14] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setDailyRange(n)}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                dailyRange === n
                  ? "bg-[var(--st-orange)] text-white"
                  : "border border-[var(--st-border)] text-[var(--st-text-secondary)]"
              }`}
            >
              {n}d
            </button>
          ))}
        </div>
      ),
      node: (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={dailyWindow}
              onClick={() => {
                hapticTap();
                onSelectFilter({
                  eventType: "PROGRESS",
                  label: "Daily BOQ Output",
                });
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
              <XAxis dataKey="day" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <YAxis fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <Tooltip contentStyle={chartColors.tooltipStyle} />
              <Bar dataKey="outputUnits" name="Output Qty" fill={chartColors.orange} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ),
    },
    {
      id: "manpower",
      title: "5. Manpower by Trade & 7d Bars",
      question: "Who is on site and how many?",
      node: (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="h-44">
            {manpowerPieData.length === 0 ? (
              <p className="py-16 text-center text-xs text-[var(--st-text-secondary)]">
                No manpower logged yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={manpowerPieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={30}
                    outerRadius={55}
                    onClick={(entry) => {
                      hapticTap();
                      onSelectFilter({
                        eventType: "DPR",
                        label: `Crew: ${entry.name}`,
                      });
                    }}
                  >
                    {manpowerPieData.map((_, i) => (
                      <Cell key={i} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chartColors.tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 10, color: chartColors.tick }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyWindow.slice(-7)}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="day" fontSize={9} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <YAxis fontSize={9} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <Tooltip contentStyle={chartColors.tooltipStyle} />
                <Bar dataKey="workers" name="Workers" fill={chartColors.orange} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    {
      id: "equipment",
      title: "6. Equipment Status",
      question: "Is equipment being used?",
      node:
        equipmentBarData.length === 0 ? (
          <p className="py-12 text-center text-xs text-[var(--st-text-secondary)]">
            No equipment counters logged yet.
          </p>
        ) : (
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={equipmentBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="name" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <YAxis fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <Tooltip contentStyle={chartColors.tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 10, color: chartColors.tick }} />
                <Bar dataKey="working" stackId="eq" fill={chartColors.success} name="Working" />
                <Bar dataKey="idle" stackId="eq" fill={chartColors.warning} name="Idle" />
                <Bar dataKey="breakdown" stackId="eq" fill={chartColors.danger} name="Breakdown" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ),
    },
    {
      id: "issues",
      title: "7. Issues by Type",
      question: "What is slowing the work?",
      node:
        issuePieData.length === 0 ? (
          <p className="py-12 text-center text-xs text-[var(--st-text-secondary)]">
            No hindrances or issues raised yet.
          </p>
        ) : (
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={issuePieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={36}
                  outerRadius={64}
                  onClick={(entry) => {
                    hapticTap();
                    onSelectFilter({
                      eventType: "ISSUE",
                      keyword: String(entry.name),
                      label: `Issue Type: ${entry.name}`,
                    });
                  }}
                >
                  {issuePieData.map((_, i) => (
                    <Cell key={i} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={chartColors.tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11, color: chartColors.tick }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ),
    },
    {
      id: "quality",
      title: "8. Quality Tests",
      question: "Are there quality risks?",
      node: (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={qualitySummary}
              layout="vertical"
              onClick={() => {
                hapticTap();
                onSelectFilter({ eventType: "DPR", label: "Quality Inspections" });
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
              <XAxis type="number" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <YAxis type="category" dataKey="label" width={85} fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <Tooltip contentStyle={chartColors.tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 10, color: chartColors.tick }} />
              <Bar dataKey="PASS" stackId="qa" fill={chartColors.success} name="Pass" />
              <Bar dataKey="PENDING" stackId="qa" fill={chartColors.warning} name="Pending" />
              <Bar dataKey="FAIL" stackId="qa" fill={chartColors.danger} name="Fail" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ),
    },
    {
      id: "weatherLost",
      title: "9. Weather & Lost Hours (EOT)",
      question: "What is the weather impact for EOT?",
      node: (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={dailyWindow.slice(-7)}
              onClick={() => {
                hapticTap();
                onSelectFilter({ eventType: "ISSUE", label: "Weather / Lost Hours" });
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
              <XAxis dataKey="day" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <YAxis unit="h" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
              <Tooltip contentStyle={chartColors.tooltipStyle} />
              <Bar dataKey="hoursLost" name="Hours Lost" fill={chartColors.danger} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ),
    },
    {
      id: "cost",
      title: "10. Cost: Certified vs Budget",
      question: "How much is earned?",
      node: (
        <div className="space-y-3">
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span>
              Certified:{" "}
              <strong className="text-[var(--st-success)]">
                {formatCurrency(certifiedEarned, currency)}
              </strong>
            </span>
            <span>
              Budget:{" "}
              <strong className="text-[var(--st-text)]">
                {formatCurrency(totalBudget, currency)}
              </strong>
            </span>
          </div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis type="number" fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <YAxis type="category" dataKey="name" width={100} fontSize={10} tick={{ fill: chartColors.tick }} stroke={chartColors.grid} />
                <Tooltip contentStyle={chartColors.tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 10, color: chartColors.tick }} />
                <Bar dataKey="Certified" fill={chartColors.success} radius={[0, 4, 4, 0]} />
                <Bar dataKey="Budget" fill={chartColors.neutralBar} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
  ];

  const activeMobileCard = chartCards[mobileChartIdx] || chartCards[0];

  return (
    <div className="space-y-3">
      {activeFilter && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--st-orange)]/40 bg-[var(--st-orange-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--st-text)]">
          <span>Feed filtered by chart tap: {activeFilter.label}</span>
          <button
            type="button"
            onClick={() => onSelectFilter(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] px-2.5 py-1 text-[var(--st-orange)] shadow-xs"
          >
            <FilterX className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      )}

      {isMobile ? (
        <div
          className="space-y-3"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) < 50) return;
            hapticTap();
            if (dx < 0) {
              setMobileChartIdx((i) => (i + 1) % chartCards.length);
            } else {
              setMobileChartIdx((i) => (i - 1 + chartCards.length) % chartCards.length);
            }
          }}
        >
          <Card className="st-animate-in">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">{activeMobileCard.title}</CardTitle>
                  <CardDescription className="text-xs">
                    {activeMobileCard.question}
                  </CardDescription>
                </div>
                {activeMobileCard.extra}
              </div>
            </CardHeader>
            <CardContent>{activeMobileCard.node}</CardContent>
          </Card>

          <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setMobileChartIdx((i) => (i - 1 + chartCards.length) % chartCards.length);
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]"
                aria-label="Previous chart"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex gap-1 overflow-x-auto py-1">
                {chartCards.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMobileChartIdx(idx)}
                    className={`h-7 min-w-[28px] rounded-full px-2 text-xs font-bold ${
                      idx === mobileChartIdx
                        ? "bg-[var(--st-orange)] text-white"
                        : "bg-[var(--st-bg-secondary)] text-[var(--st-text-secondary)]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setMobileChartIdx((i) => (i + 1) % chartCards.length);
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]"
                aria-label="Next chart"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
          </div>
          <p className="text-center text-[11px] text-slate-500">
            Swipe card or tap 1–10 · Tap any bar/slice to filter Activity Feed below
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {chartCards.map((card) => (
            <Card key={card.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">{card.title}</CardTitle>
                    <CardDescription className="text-xs">{card.question}</CardDescription>
                  </div>
                  {card.extra}
                </div>
              </CardHeader>
              <CardContent>{card.node}</CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
