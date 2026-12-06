"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Plus,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  Camera,
  ClipboardList,
  Activity,
  BarChart2,
  Flag,
  FolderKanban,
  Users,
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  ThermometerSun,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useWorkspaceStore } from "@/lib/workspace-store";
import type { ChartFeedFilter } from "@/components/dashboard/progress-charts";
import { hapticTap } from "@/lib/ui-feedback";
import { isRenderableImageUrl } from "@/lib/utils";

const LazyProgressCharts = dynamic(
  () => import("@/components/dashboard/progress-charts").then((m) => m.ProgressCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-60 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
          />
        ))}
      </div>
    ),
  }
);

function daysBetween(dateStr: string, nowMs: number): number {
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((nowMs - t) / 86400000));
}

function WeatherGlyph({ weather }: { weather?: string }) {
  if (weather === "Cloudy") return <Cloud className="h-6 w-6" />;
  if (weather === "Rain") return <CloudRain className="h-6 w-6" />;
  if (weather === "Heavy Rain") return <CloudLightning className="h-6 w-6" />;
  if (weather === "Extreme Heat/Cold") return <ThermometerSun className="h-6 w-6" />;
  return <Sun className="h-6 w-6" />;
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const userName = session?.user?.name || "Today";
  const {
    projects,
    sites,
    boqItems,
    dprs,
    photos,
    attendances,
    milestones,
    issues,
    activityLogs,
    lastSelectedSiteId,
    setLastSelectedSiteId,
    dprDraft,
  } = useWorkspaceStore();

  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [todayStr] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [yesterdayStr] = React.useState(
    () => new Date(Date.now() - 86400000).toISOString().split("T")[0]
  );

  // Filters for Activity Feed & Charts
  const [siteFilter, setSiteFilter] = React.useState("ALL");
  const [districtFilter, setDistrictFilter] = React.useState("ALL");
  const [eventFilter, setEventFilter] = React.useState("ALL");
  const [dateFilter, setDateFilter] = React.useState("");
  const [chartFilter, setChartFilter] = React.useState<ChartFeedFilter | null>(null);
  const [groupByDistrict, setGroupByDistrict] = React.useState(true);

  // Selected site for Hero Status Header & Mini Dashboard
  const [miniSiteId, setMiniSiteId] = React.useState("");
  const activeMiniSiteId = miniSiteId || lastSelectedSiteId || sites[0]?.id || "";
  const activeMiniSite = sites.find((s) => s.id === activeMiniSiteId);
  const activeMiniProject = projects.find((p) => p.id === activeMiniSite?.projectId);

  const [showPulseCharts, setShowPulseCharts] = React.useState(false);

  const districts = React.useMemo(() => {
    const set = new Set<string>();
    sites.forEach((s) => {
      if (s.district?.trim()) set.add(s.district.trim());
    });
    return Array.from(set);
  }, [sites]);

  // Compute per-site structured health & BOQ-weighted progress
  const siteSummaries = React.useMemo(() => {
    return sites.map((site) => {
      const siteDprs = dprs
        .filter((d) => d.siteId === site.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      const latestDpr = siteDprs[0];
      const todayDpr = siteDprs.find((d) => d.date === todayStr);
      const lastDprDate = latestDpr?.date || null;
      const daysWithoutDpr = lastDprDate ? daysBetween(lastDprDate, nowMs) : 999;

      const projBoq = boqItems.filter((b) => b.projectId === site.projectId);
      const totalAmt = projBoq.reduce((s, b) => s + b.amount, 0);
      let earned = 0;
      for (const item of projBoq) {
        const cum = siteDprs
          .flatMap((d) => d.workEntries || [])
          .filter((w) => w.boqItemId === item.id)
          .reduce((s, w) => s + w.todayQty, 0);
        const pct = item.boqQty > 0 ? Math.min(1, cum / item.boqQty) : 0;
        earned += pct * item.amount;
      }
      const actualPct =
        totalAmt > 0 ? Math.round((earned / totalAmt) * 1000) / 10 : 0;
      const plannedPct = site.plannedPercent ?? 0;
      const variance = Math.round((actualPct - plannedPct) * 10) / 10;

      const openSiteIssues = issues.filter(
        (i) => i.siteId === site.id && i.status !== "CLOSED" && i.status !== "RESOLVED"
      );
      const oldestIssueDays = openSiteIssues.reduce(
        (max, iss) => Math.max(max, daysBetween(iss.createdAt, nowMs)),
        0
      );

      const stoppedDays = siteDprs.slice(0, 2).filter((d) => d.workStopped).length;
      const overdueMilestone = milestones.some(
        (m) => m.projectId === site.projectId && m.status === "OVERDUE"
      );

      const needsAttentionReasons: string[] = [];
      if (daysWithoutDpr >= 1) {
        needsAttentionReasons.push(
          lastDprDate ? `No DPR in ${daysWithoutDpr} day(s)` : "No DPR submitted yet"
        );
      }
      if (stoppedDays >= 2) needsAttentionReasons.push("Work stopped 2+ days");
      if (overdueMilestone) needsAttentionReasons.push("Milestone overdue");
      if (oldestIssueDays > 7)
        needsAttentionReasons.push(`Issue open ${oldestIssueDays} days`);
      if (plannedPct - actualPct > 10)
        needsAttentionReasons.push(`${Math.round(plannedPct - actualPct)}% behind plan`);

      const health: "RED" | "AMBER" | "GREEN" =
        needsAttentionReasons.length >= 2 ||
        stoppedDays >= 2 ||
        plannedPct - actualPct > 10 ||
        todayDpr?.workStopped
          ? "RED"
          : needsAttentionReasons.length === 1 || !todayDpr
            ? "AMBER"
            : "GREEN";

      return {
        site,
        todayDpr,
        latestDpr,
        lastDprDate,
        daysWithoutDpr,
        actualPct,
        plannedPct,
        variance,
        openIssuesCount: openSiteIssues.length,
        oldestIssueDays,
        needsAttentionReasons,
        health,
      };
    });
  }, [sites, dprs, boqItems, issues, milestones, todayStr, nowMs]);

  const redList = siteSummaries.filter((s) => s.needsAttentionReasons.length > 0);
  const heroSummary =
    siteSummaries.find((s) => s.site.id === activeMiniSiteId) || siteSummaries[0];

  // Since yesterday summary
  const todayDprs = dprs.filter((d) => d.date === todayStr);
  const yesterdayDprs = dprs.filter((d) => d.date === yesterdayStr);
  const newIssuesToday = issues.filter((i) => i.createdAt.startsWith(todayStr)).length;
  const closedIssues = issues.filter(
    (i) => i.status === "RESOLVED" || i.status === "CLOSED"
  ).length;
  const stoppedToday = todayDprs.filter((d) => d.workStopped);

  // Structured AI Daily Digest (strictly structured fields)
  const digestLines = React.useMemo(() => {
    if (sites.length === 0) {
      return ["Add your first project and site to start tracking daily reports."];
    }
    return [
      `${todayDprs.length} of ${sites.length} site(s) reported today (${
        sites.length > 0 ? Math.round((todayDprs.length / sites.length) * 100) : 0
      }% compliance).`,
      stoppedToday.length > 0
        ? `${stoppedToday.length} site(s) stopped: ${stoppedToday
            .map((d) => d.hindrances[0]?.category || d.weather)
            .join(", ")}.`
        : "All reporting sites are active with zero stoppages.",
      `Workforce today: ${todayDprs.reduce((s, d) => s + d.manpowerTotal, 0)} worker(s) · ${todayDprs.reduce((s, d) => s + d.photosCount, 0)} photo(s).`,
      redList.length > 0
        ? `${redList.length} site(s) flagged on Needs Attention list.`
        : "No sites flagged on Needs Attention list.",
      `Issues: ${
        issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS").length
      } open (${closedIssues} resolved/closed).`,
    ];
  }, [sites, todayDprs, stoppedToday, redList, issues, closedIssues]);

  // Activity Feed combining user filters + interactive Chart tap filter
  const filteredFeed = React.useMemo(() => {
    return activityLogs.filter((log) => {
      if (siteFilter !== "ALL" && log.siteId !== siteFilter) return false;
      if (eventFilter !== "ALL" && log.eventType !== eventFilter) return false;
      if (dateFilter && !log.timestamp.startsWith(dateFilter)) return false;
      if (districtFilter !== "ALL") {
        const s = sites.find((st) => st.id === log.siteId);
        if (!s || s.district !== districtFilter) return false;
      }
      if (chartFilter) {
        if (log.eventType !== chartFilter.eventType) return false;
        if (
          chartFilter.keyword &&
          !log.title.toLowerCase().includes(chartFilter.keyword.toLowerCase())
        ) {
          return false;
        }
      }
      return true;
    });
  }, [activityLogs, siteFilter, eventFilter, dateFilter, districtFilter, chartFilter, sites]);

  // Mini site slice data
  const miniSiteDprs = dprs.filter((d) => d.siteId === activeMiniSiteId);
  const miniSiteBoq = boqItems.filter((b) => b.projectId === activeMiniSite?.projectId);
  const miniSiteIssues = issues.filter((i) => i.siteId === activeMiniSiteId);
  const miniStaffCheckedIn = attendances.filter(
    (a) => a.siteId === activeMiniSiteId && a.date === todayStr
  ).length;
  const miniTodayOutputs = heroSummary?.todayDpr?.workEntries?.slice(0, 5) || [];
  const miniPhotos = photos.filter((p) => p.siteId === activeMiniSiteId).slice(0, 6);
  const miniMilestones = milestones
    .filter((m) => m.projectId === activeMiniSite?.projectId)
    .slice(0, 3);

  // Portfolio District grouping
  const groupedPortfolio = React.useMemo(() => {
    const groups = new Map<string, typeof siteSummaries>();
    for (const row of siteSummaries) {
      const key = row.site.district?.trim() || "Unassigned District";
      const arr = groups.get(key) || [];
      arr.push(row);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [siteSummaries]);

  // Big Status Header colors (CR Section 7: Green on track, Amber slightly behind/pending, Red behind/stopped)
  const heroTone =
    !heroSummary
      ? "amber"
      : heroSummary.health === "GREEN"
        ? "green"
        : heroSummary.health === "RED"
          ? "red"
          : "amber";

  const heroStyles = {
    green: "border-[#16A34A] bg-[#16A34A] text-white",
    amber: "border-[#F59E0B] bg-[#F59E0B] text-slate-950",
    red: "border-[#DC2626] bg-[#DC2626] text-white",
  }[heroTone];

  const portfolioAvgPct =
    siteSummaries.length > 0
      ? Math.round(
          (siteSummaries.reduce((s, r) => s + r.actualPct, 0) / siteSummaries.length) * 10
        ) / 10
      : 0;
  const openIssuesTotal = issues.filter(
    (i) => i.status === "OPEN" || i.status === "IN_PROGRESS"
  ).length;
  const oldestOpenDays = issues
    .filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS")
    .reduce((m, i) => Math.max(m, daysBetween(i.createdAt, nowMs)), 0);

  const heroPct = heroSummary?.actualPct || 0;
  const heroCircumference = 2 * Math.PI * 26;
  const heroDashOffset =
    heroCircumference - (Math.min(100, heroPct) / 100) * heroCircumference;

  return (
    <div className="space-y-5">
      {/* Header Title + Pull/Tap Refresh + New DPR */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {userName} · Today
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            10-second site status, progress ring &amp; structured metrics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[44px]"
            onClick={() => {
              hapticTap();
              setNowMs(Date.now());
            }}
          >
            <RefreshCw className="h-4 w-4 text-orange-600" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Link href="/dprs/new">
            <Button className="min-h-[44px]">
              <Plus className="h-4 w-4" />
              New DPR
            </Button>
          </Link>
        </div>
      </div>

      {/* In-Progress Site Visit Banner when engineer has unsent photos/data saved on phone */}
      {dprDraft &&
        (Number((dprDraft as Record<string, unknown>).photosCount || 0) > 0 ||
          Object.values(
            ((dprDraft as Record<string, unknown>).selectedBoqQty as Record<string, number>) || {}
          ).some((q) => q > 0) ||
          Boolean((dprDraft as Record<string, unknown>).notes)) && (
          <Link
            href="/dprs/new"
            className="st-animate-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-3 text-sm hover:bg-orange-100/70"
          >
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 shrink-0 text-orange-600" />
              <div>
                <p className="font-bold text-orange-950">
                  In-progress DPR visit saved on phone
                </p>
                <p className="text-xs text-orange-800">
                  {Number((dprDraft as Record<string, unknown>).photosCount || 0)} photo(s) ·{" "}
                  {
                    Object.values(
                      ((dprDraft as Record<string, unknown>).selectedBoqQty as Record<
                        string,
                        number
                      >) || {}
                    ).filter((q) => q > 0).length
                  }{" "}
                  BOQ item(s) waiting for Submit DPR
                </p>
              </div>
            </div>
            <Badge variant="default">Resume Visit →</Badge>
          </Link>
        )}

      {/* Empty State with Blueprint Illustration + 1 Big Button when no projects/sites exist */}
      {sites.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? "Welcome to SiteTrack" : "Add your first site"}
          description={
            projects.length === 0
              ? "Add your first construction project and site to unlock BOQ tracking, 90-second DPRs, and live progress charts."
              : "Your project is ready. Add a site with its scope of work to start recording daily reports."
          }
          action={{
            label: projects.length === 0 ? "Add First Project" : "Add First Site",
            icon: Plus,
            onClick: () =>
              router.push(projects.length === 0 ? "/projects/new" : "/sites"),
          }}
        />
      ) : (
        <>
          {/* Top Site Selector Bar (Remembers last selected site, matches Figma Mobile/Web Header) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex flex-1 items-center gap-2 min-w-[200px]">
              <MapPin className="h-4 w-4 shrink-0 text-[#EA580C]" />
              <select
                value={activeMiniSiteId}
                onChange={(e) => {
                  hapticTap();
                  setMiniSiteId(e.target.value);
                  setLastSelectedSiteId(e.target.value);
                }}
                aria-label="Active site"
                className="w-full max-w-xs bg-transparent text-sm font-bold text-slate-900 focus:outline-none"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.district ? ` · ${s.district}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {todayStr}
            </span>
          </div>

          {/* BIG COLOURED STATUS HEADER (Readable at arm's length, Figma Mobile 2 + CR Section 7) */}
          <div
            className={`st-animate-in rounded-2xl border p-4 shadow-md sm:p-5 ${heroStyles}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Animated Progress Ring */}
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/95 shadow-sm">
                  <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      stroke="#e2e8f0"
                      strokeWidth="6"
                      fill="none"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      stroke={
                        heroTone === "green"
                          ? "#16a34a"
                          : heroTone === "red"
                            ? "#dc2626"
                            : "#ea580c"
                      }
                      strokeWidth="6"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={heroCircumference}
                      strokeDashoffset={heroDashOffset}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <span className="absolute text-sm font-extrabold text-slate-900 tabular-nums">
                    {heroPct}%
                  </span>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider opacity-90">
                    {heroSummary?.site.name}
                  </p>
                  <h2 className="text-xl font-extrabold sm:text-2xl">
                    {heroSummary?.todayDpr
                      ? heroSummary.todayDpr.workStopped
                        ? "■ Work Stopped Today"
                        : "Report Submitted ✓"
                      : "○ No Report Yet"}
                  </h2>
                  <p className="text-xs font-medium opacity-95 tabular-nums">
                    Actual {heroSummary?.actualPct || 0}% vs Planned{" "}
                    {heroSummary?.plannedPct || 0}% · {heroSummary?.todayDpr?.manpowerTotal ?? 0} workers · {heroSummary?.todayDpr?.weather || "Clear"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
                      {(heroSummary?.variance || 0) >= 0
                        ? `● +${heroSummary?.variance || 0}% On Track`
                        : `▲ ${Math.abs(heroSummary?.variance || 0)}% Behind Plan`}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-slate-900 tabular-nums">
                      {todayDprs.length} / {sites.length} Sites Today
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {!heroSummary?.todayDpr && (
                  <Link href="/dprs/new">
                    <Button className="min-h-[48px] bg-white text-[#EA580C] hover:bg-orange-50 shadow-sm">
                      <Plus className="h-4 w-4" />
                      Start DPR
                    </Button>
                  </Link>
                )}
                <div className="flex items-center gap-2 rounded-xl bg-white/20 px-3 py-2 backdrop-blur-xs">
                  <WeatherGlyph weather={heroSummary?.todayDpr?.weather} />
                  <div className="text-left text-xs font-bold">
                    <p>{heroSummary?.todayDpr?.weather || "Clear"}</p>
                    <p className="opacity-85 tabular-nums">
                      {heroSummary?.todayDpr?.manpowerTotal ?? 0} crew
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Card Figma Portfolio KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Sites Reporting Today</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl">
                  {todayDprs.length} / {sites.length}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-emerald-700 tabular-nums">
                  {sites.length > 0 ? Math.round((todayDprs.length / sites.length) * 100) : 0}% compliance
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Overall Progress</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl">
                  {portfolioAvgPct}%
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#EA580C]">
                  BOQ-weighted average
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Needs Attention</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl">
                  {redList.length} {redList.length === 1 ? "Site" : "Sites"}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-red-700">
                  {redList.length > 0 ? "Missed DPR / behind / stopped" : "All sites green"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Open Issues</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl">
                  {openIssuesTotal} Open
                </p>
                <p className="mt-0.5 text-xs font-semibold text-amber-700 tabular-nums">
                  {openIssuesTotal > 0 ? `Oldest open ${oldestOpenDays}d` : "Zero open issues"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Needs Attention (Red List) visible immediately above fold + AI Digest */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-red-200">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base text-red-700">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    Needs Attention ({redList.length})
                  </span>
                  <Badge variant={redList.length > 0 ? "destructive" : "success"}>
                    {redList.length > 0 ? "Action Required" : "All Clear"}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {redList.length === 0 ? (
                  <p className="py-2 text-xs text-slate-500">
                    No red-list flags right now (reporting up to date, zero stoppages).
                  </p>
                ) : (
                  redList.slice(0, 4).map((entry) => (
                    <Link
                      key={entry.site.id}
                      href={`/projects/${entry.site.projectId}/sites/${entry.site.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/60 px-3 py-2 hover:bg-red-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {entry.site.name}
                        </p>
                        <p className="truncate text-xs text-red-800">
                          {entry.needsAttentionReasons.join(" · ")}
                        </p>
                      </div>
                      <Badge variant="destructive">{entry.health}</Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-orange-200 bg-orange-50/40">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-orange-600" />
                    AI Daily Digest (Structured Data)
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {todayDprs.length} today vs {yesterdayDprs.length} yesterday · +{newIssuesToday} issues
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-xs text-slate-700">
                  {digestLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-600" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Main Dashboard Tabs */}
          <Tabs defaultValue="pulse">
            <TabsList className="flex h-auto flex-wrap gap-1">
              <TabsTrigger value="pulse">Today&apos;s Pulse &amp; Feed</TabsTrigger>
              <TabsTrigger value="mini">Site Charts (All 10)</TabsTrigger>
              <TabsTrigger value="portfolio">Portfolio ({sites.length})</TabsTrigger>
            </TabsList>

            {/* TAB 1: PULSE + OPTIONAL INTERACTIVE CHARTS + LIVE FEED */}
            <TabsContent value="pulse" className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">
                  Tap a chart bar/slice to filter the feed below, or open all 10 charts
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    hapticTap();
                    setShowPulseCharts((v) => !v);
                  }}
                >
                  <BarChart2 className="h-4 w-4 text-orange-600" />
                  {showPulseCharts ? "Hide Charts" : "Show Interactive Charts"}
                </Button>
              </div>

              {showPulseCharts && (
                <LazyProgressCharts
                  project={activeMiniProject}
                  site={activeMiniSite}
                  boqItems={miniSiteBoq}
                  dprs={miniSiteDprs}
                  issues={miniSiteIssues}
                  actualPct={heroSummary?.actualPct || 0}
                  plannedPct={heroSummary?.plannedPct || 0}
                  activeFilter={chartFilter}
                  onSelectFilter={setChartFilter}
                />
              )}

              {/* Live Activity Feed */}
              <Card>
                <CardHeader className="space-y-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5 text-orange-600" />
                      Live Activity Feed
                    </CardTitle>
                    <CardDescription>
                      Tap any update to open its DPR, BOQ item, issue, or photo
                    </CardDescription>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Select
                      value={siteFilter}
                      onChange={(e) => setSiteFilter(e.target.value)}
                      options={[
                        { value: "ALL", label: "All Sites" },
                        ...sites.map((s) => ({ value: s.id, label: s.name })),
                      ]}
                    />
                    <Select
                      value={districtFilter}
                      onChange={(e) => setDistrictFilter(e.target.value)}
                      options={[
                        { value: "ALL", label: "All Districts" },
                        ...districts.map((d) => ({ value: d, label: d })),
                      ]}
                    />
                    <Select
                      value={eventFilter}
                      onChange={(e) => setEventFilter(e.target.value)}
                      options={[
                        { value: "ALL", label: "All Events" },
                        { value: "DPR", label: "DPR Submitted" },
                        { value: "PROGRESS", label: "Progress Update" },
                        { value: "MATERIAL", label: "Material Received" },
                        { value: "ISSUE", label: "Issue Raised/Closed" },
                        { value: "INSTRUCTION", label: "Instruction / RFI" },
                        { value: "PHOTO", label: "Photos Added" },
                        { value: "CHECKIN", label: "Check-In" },
                      ]}
                    />
                    <Input
                      type="date"
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {filteredFeed.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                      No matching activity updates yet.
                    </p>
                  ) : (
                    filteredFeed.slice(0, 15).map((item) => (
                      <Link
                        key={item.id}
                        href={item.href || "/dashboard"}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:border-orange-300 hover:bg-orange-50/40"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          {item.status === "success" ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          ) : item.status === "warning" ? (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                          ) : (
                            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {item.actor} · {item.time}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          {item.eventType}
                        </Badge>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Today's Pulse Cards per Site */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {siteSummaries.map((s) => (
                  <Card key={s.site.id} className="hover:border-orange-300">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/projects/${s.site.projectId}/sites/${s.site.id}`}
                            className="font-semibold text-slate-900 hover:text-orange-600"
                          >
                            {s.site.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {s.todayDpr
                              ? s.todayDpr.workStopped
                                ? `Stopped (${s.todayDpr.hindrances[0]?.category || s.todayDpr.weather})`
                                : `Working · ${s.todayDpr.createdAt.slice(11, 16)}`
                              : "No report yet today"}
                          </p>
                        </div>
                        <Badge
                          variant={
                            s.health === "GREEN"
                              ? "success"
                              : s.health === "RED"
                                ? "destructive"
                                : "warning"
                          }
                        >
                          {s.todayDpr
                            ? s.todayDpr.workStopped
                              ? "Stopped"
                              : "Working"
                            : "Pending"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-orange-600" />
                          Crew: <strong>{s.todayDpr?.manpowerTotal ?? 0}</strong>
                        </span>
                        <span>
                          Physical: <strong>{s.actualPct}%</strong>
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* TAB 2: ALL 10 CHARTS + SITE MINI DETAILS */}
            <TabsContent value="mini" className="space-y-5">
              <div className="w-full sm:w-80">
                <Select
                  label="Select Site"
                  value={activeMiniSiteId}
                  onChange={(e) => setMiniSiteId(e.target.value)}
                  options={sites.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Card>
                  <CardContent className="p-3.5">
                    <p className="text-xs text-slate-500">DPR Today</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {heroSummary?.todayDpr ? "Yes" : "No"}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <p className="text-xs text-slate-500">Staff Checked In</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniStaffCheckedIn}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <p className="text-xs text-slate-500">Today&apos;s Output</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniTodayOutputs.length} item(s)
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <p className="text-xs text-slate-500">Milestones</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniMilestones.length} tracked
                    </p>
                  </CardContent>
                </Card>
              </div>

              <LazyProgressCharts
                project={activeMiniProject}
                site={activeMiniSite}
                boqItems={miniSiteBoq}
                dprs={miniSiteDprs}
                issues={miniSiteIssues}
                actualPct={heroSummary?.actualPct || 0}
                plannedPct={heroSummary?.plannedPct || 0}
                activeFilter={chartFilter}
                onSelectFilter={setChartFilter}
              />

              {/* Next Milestones + Latest Photos */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-1.5 text-sm">
                      <Flag className="h-4 w-4 text-orange-600" />
                      Next Milestones
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {miniMilestones.length === 0 ? (
                      <p className="text-slate-500">No milestones added yet.</p>
                    ) : (
                      miniMilestones.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                        >
                          <span className="truncate font-medium">{m.title}</span>
                          <Badge
                            variant={m.status === "OVERDUE" ? "destructive" : "outline"}
                          >
                            {m.dueDate}
                          </Badge>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm">Latest Photos</CardTitle>
                    <Link
                      href="/photos"
                      className="text-xs font-medium text-orange-600 hover:underline"
                    >
                      View gallery →
                    </Link>
                  </CardHeader>
                  <CardContent>
                    {miniPhotos.length === 0 ? (
                      <p className="text-xs text-slate-500">No photos captured yet.</p>
                    ) : (
                      <div className="flex gap-2.5 overflow-x-auto pb-1">
                        {miniPhotos.map((ph) => (
                          <div
                            key={ph.id}
                            className="w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200"
                          >
                            <div className="flex h-16 items-center justify-center bg-slate-100">
                              {isRenderableImageUrl(ph.url) ? (
                                <img
                                  src={ph.url}
                                  alt={ph.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Camera className="h-4 w-4 text-slate-400" />
                              )}
                            </div>
                            <p className="truncate p-1 text-[10px] font-medium">
                              {ph.workItemLabel || ph.name}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* TAB 3: PORTFOLIO VIEW GROUPED BY DISTRICT + MAP PINS */}
            <TabsContent value="portfolio" className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <ClipboardList className="h-5 w-5 text-orange-600" />
                  Site Portfolio ({sites.length} site(s))
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setGroupByDistrict((v) => !v)}
                >
                  <MapPin className="h-4 w-4 text-orange-600" />
                  {groupByDistrict ? "Show Flat Table" : "Group by District"}
                </Button>
              </div>

              {(groupByDistrict ? groupedPortfolio : [["All Sites", siteSummaries]] as const).map(
                ([districtTitle, rows]) => (
                  <Card key={districtTitle}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold text-orange-800">
                        {districtTitle} ({rows.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Site</TableHead>
                            <TableHead className="text-right">Actual %</TableHead>
                            <TableHead className="text-right">Planned %</TableHead>
                            <TableHead className="text-right">Variance</TableHead>
                            <TableHead>Last DPR</TableHead>
                            <TableHead>No DPR</TableHead>
                            <TableHead className="text-right">Open Issues</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {rows.map((row) => (
                            <TableRow key={row.site.id}>
                              <TableCell className="font-medium">
                                <Link
                                  href={`/projects/${row.site.projectId}/sites/${row.site.id}`}
                                  className="text-orange-700 hover:underline"
                                >
                                  {row.site.name}
                                </Link>
                              </TableCell>
                              <TableCell className="text-right font-semibold">
                                {row.actualPct}%
                              </TableCell>
                              <TableCell className="text-right">
                                {row.plannedPct}%
                              </TableCell>
                              <TableCell className="text-right">
                                {row.variance >= 0
                                  ? `+${row.variance}%`
                                  : `${row.variance}%`}
                              </TableCell>
                              <TableCell>{row.lastDprDate || "Never"}</TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    row.daysWithoutDpr >= 2
                                      ? "destructive"
                                      : row.daysWithoutDpr === 1
                                        ? "warning"
                                        : "success"
                                  }
                                >
                                  {row.lastDprDate
                                    ? row.daysWithoutDpr === 0
                                      ? "Today"
                                      : `${row.daysWithoutDpr}d`
                                    : "None"}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                {row.openIssuesCount}
                              </TableCell>
                              <TableCell>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                    row.health === "GREEN"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : row.health === "RED"
                                        ? "bg-red-100 text-red-800"
                                        : "bg-amber-100 text-amber-900"
                                  }`}
                                >
                                  {row.health === "GREEN"
                                    ? "● On Track"
                                    : row.health === "RED"
                                      ? "■ Critical"
                                      : "▲ Behind"}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                )
              )}

              {/* Map Pins coloured by Red/Amber/Green status */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MapPin className="h-5 w-5 text-orange-600" />
                    Site Status Map Pins
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {siteSummaries.map((row) => (
                    <a
                      key={row.site.id}
                      href={`https://www.openstreetmap.org/?mlat=${row.site.latitude}&mlon=${row.site.longitude}#map=15/${row.site.latitude}/${row.site.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs hover:border-orange-300"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-3 w-3 shrink-0 rounded-full ${
                            row.health === "GREEN"
                              ? "bg-emerald-500"
                              : row.health === "RED"
                                ? "bg-red-500"
                                : "bg-amber-500"
                          }`}
                        />
                        <span className="truncate font-semibold text-slate-900">
                          {row.site.name}
                        </span>
                      </div>
                      <span className="text-orange-600">Map →</span>
                    </a>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
