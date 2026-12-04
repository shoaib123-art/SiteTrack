"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Plus,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  Camera,
  ClipboardList,
  Activity,
  BarChart2,
  Flag,
  FolderKanban,
  Users,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useWorkspaceStore } from "@/lib/workspace-store";

function daysBetween(dateStr: string, nowMs: number): number {
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((nowMs - t) / 86400000));
}

export default function DashboardPage() {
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
  } = useWorkspaceStore();

  const [nowMs] = React.useState(() => Date.now());
  const [todayStr] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [yesterdayStr] = React.useState(
    () => new Date(Date.now() - 86400000).toISOString().split("T")[0]
  );

  // Filters for Feed & Portfolio
  const [siteFilter, setSiteFilter] = React.useState("ALL");
  const [districtFilter, setDistrictFilter] = React.useState("ALL");
  const [eventFilter, setEventFilter] = React.useState("ALL");
  const [dateFilter, setDateFilter] = React.useState("");

  // Mini Dashboard site selection & lazy chart toggle (lightweight on mobile)
  const [miniSiteId, setMiniSiteId] = React.useState("");
  const activeMiniSiteId = miniSiteId || lastSelectedSiteId || sites[0]?.id || "";
  const activeMiniSite = sites.find((s) => s.id === activeMiniSiteId);
  const [showCharts, setShowCharts] = React.useState(false);

  const districts = React.useMemo(() => {
    const set = new Set<string>();
    sites.forEach((s) => {
      if (s.district?.trim()) set.add(s.district.trim());
    });
    return Array.from(set);
  }, [sites]);

  // Compute per-site metrics (BOQ-weighted progress, No DPR in X days, Red/Amber/Green status)
  const siteSummaries = React.useMemo(() => {
    return sites.map((site) => {
      const siteDprs = dprs
        .filter((d) => d.siteId === site.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      const latestDpr = siteDprs[0];
      const todayDpr = siteDprs.find((d) => d.date === todayStr);
      const lastDprDate = latestDpr?.date || null;
      const daysWithoutDpr = lastDprDate ? daysBetween(lastDprDate, nowMs) : 999;

      // Calculate BOQ-weighted physical % for project/site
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
        plannedPct - actualPct > 10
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

  // "Since yesterday" structured change summary
  const todayDprs = dprs.filter((d) => d.date === todayStr);
  const yesterdayDprs = dprs.filter((d) => d.date === yesterdayStr);
  const newIssuesToday = issues.filter((i) => i.createdAt.startsWith(todayStr)).length;
  const closedIssues = issues.filter(
    (i) => i.status === "RESOLVED" || i.status === "CLOSED"
  ).length;
  const stoppedToday = todayDprs.filter((d) => d.workStopped);

  // Structured AI Daily Digest (reads only structured DPR/BOQ/hindrance fields)
  const digestLines = React.useMemo(() => {
    if (sites.length === 0) {
      return ["Add your first project and site to generate the daily structured digest."];
    }
    const lines: string[] = [
      `${todayDprs.length} of ${sites.length} site(s) reported today (${
        sites.length > 0 ? Math.round((todayDprs.length / sites.length) * 100) : 0
      }% reporting rate).`,
      stoppedToday.length > 0
        ? `${stoppedToday.length} site(s) reported work stopped (${stoppedToday
            .map((d) => d.hindrances[0]?.category || d.weather)
            .join(", ")}).`
        : "No work stoppages reported today.",
      `Total workforce logged today: ${todayDprs.reduce(
        (s, d) => s + d.manpowerTotal,
        0
      )} across ${todayDprs.reduce((s, d) => s + d.photosCount, 0)} photo(s).`,
      redList.length > 0
        ? `${redList.length} site(s) need attention (${redList
            .slice(0, 2)
            .map((r) => r.site.name)
            .join(", ")}).`
        : "All sites are up to date with no red-list alerts.",
      `Open issues across portfolio: ${
        issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS").length
      } (${closedIssues} resolved/closed).`,
    ];
    return lines;
  }, [sites, todayDprs, stoppedToday, redList, issues, closedIssues]);

  // Filtered Activity Feed
  const filteredFeed = React.useMemo(() => {
    return activityLogs.filter((log) => {
      if (siteFilter !== "ALL" && log.siteId !== siteFilter) return false;
      if (eventFilter !== "ALL" && log.eventType !== eventFilter) return false;
      if (dateFilter && !log.timestamp.startsWith(dateFilter)) return false;
      if (districtFilter !== "ALL") {
        const s = sites.find((st) => st.id === log.siteId);
        if (!s || s.district !== districtFilter) return false;
      }
      return true;
    });
  }, [activityLogs, siteFilter, eventFilter, dateFilter, districtFilter, sites]);

  // Mini Dashboard derived data for activeMiniSite
  const miniSummary = siteSummaries.find((s) => s.site.id === activeMiniSiteId);
  const miniSiteDprs = dprs.filter((d) => d.siteId === activeMiniSiteId);
  const miniStaffCheckedIn = attendances.filter(
    (a) => a.siteId === activeMiniSiteId && a.date === todayStr
  ).length;
  const miniTodayOutputs = miniSummary?.todayDpr?.workEntries?.slice(0, 5) || [];
  const miniPhotos = photos.filter((p) => p.siteId === activeMiniSiteId).slice(0, 6);
  const miniMilestones = milestones
    .filter((m) => m.projectId === activeMiniSite?.projectId)
    .slice(0, 3);

  const manpowerTrendData = React.useMemo(() => {
    const arr: Array<{ day: string; workers: number }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(nowMs - offset * 86400000);
      const iso = d.toISOString().split("T")[0];
      const total = miniSiteDprs
        .filter((r) => r.date === iso)
        .reduce((s, r) => s + r.manpowerTotal, 0);
      arr.push({
        day: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
        workers: total,
      });
    }
    return arr;
  }, [miniSiteDprs, nowMs]);

  const miniPlannedPct = miniSummary?.plannedPct || 0;
  const miniActualPct = miniSummary?.actualPct || 0;

  const sortedMiniDprs = [...miniSiteDprs].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const sCurveData =
    sortedMiniDprs.length === 0
      ? [
          { label: "Start", planned: 0, actual: 0 },
          { label: "Today", planned: miniPlannedPct, actual: miniActualPct },
        ]
      : sortedMiniDprs.map((d, idx) => {
          const avg = d.workEntries?.length
            ? Math.round(
                d.workEntries.reduce((s, w) => s + w.derivedPercent, 0) /
                  d.workEntries.length
              )
            : miniActualPct;
          const plannedStep = Math.round(
            ((idx + 1) / sortedMiniDprs.length) * (miniPlannedPct || avg)
          );
          return { label: d.date.slice(5), planned: plannedStep, actual: avg };
        });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {userName} · Today&apos;s Progress
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            What happened on site today and what changed since yesterday
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/dprs/new">
            <Button className="min-h-[44px]">
              <Plus className="h-4 w-4" />
              New DPR
            </Button>
          </Link>
          {projects.length === 0 && (
            <Link href="/projects/new">
              <Button variant="outline" className="min-h-[44px]">
                <FolderKanban className="h-4 w-4 text-orange-600" />
                Add Project
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Drop Quick Setup Guide once a project exists (per PDF page 3) */}
      {projects.length === 0 && (
        <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-orange-950">
              Quick Setup (3 Steps)
            </CardTitle>
            <CardDescription className="text-orange-800/80">
              Add your first Project, Site (with Scope of Work), and Staff. This guide disappears automatically once a project is created.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <Link
              href="/projects/new"
              className="flex items-center justify-between rounded-xl border border-orange-200 bg-white p-3.5 hover:border-orange-400"
            >
              <div>
                <span className="text-[11px] font-bold uppercase text-orange-600">
                  Step 1
                </span>
                <p className="font-semibold text-slate-900">Add Project</p>
              </div>
              <ArrowRight className="h-4 w-4 text-orange-600" />
            </Link>
            <Link
              href="/sites"
              className="flex items-center justify-between rounded-xl border border-orange-200 bg-white p-3.5 hover:border-orange-400"
            >
              <div>
                <span className="text-[11px] font-bold uppercase text-orange-600">
                  Step 2
                </span>
                <p className="font-semibold text-slate-900">Add Site &amp; Scope</p>
              </div>
              <ArrowRight className="h-4 w-4 text-orange-600" />
            </Link>
            <Link
              href="/staff"
              className="flex items-center justify-between rounded-xl border border-orange-200 bg-white p-3.5 hover:border-orange-400"
            >
              <div>
                <span className="text-[11px] font-bold uppercase text-orange-600">
                  Step 3
                </span>
                <p className="font-semibold text-slate-900">Add Staff</p>
              </div>
              <ArrowRight className="h-4 w-4 text-orange-600" />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Structured AI Daily Digest & Since Yesterday */}
      <Card className="border-orange-200 bg-orange-50/40">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-orange-600" />
              <span className="text-sm font-semibold text-slate-900">
                Daily Digest (From Structured DPR Data)
              </span>
              <Badge variant="default">AI Summary</Badge>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-slate-600">
              <span>
                Since yesterday: <strong>{todayDprs.length}</strong> DPRs today (vs{" "}
                {yesterdayDprs.length} yesterday)
              </span>
              <span>·</span>
              <span>
                <strong>+{newIssuesToday}</strong> new issues
              </span>
              <span>·</span>
              <span>
                <strong>{closedIssues}</strong> resolved
              </span>
            </div>
          </div>
          <ul className="space-y-1 text-xs text-slate-700 sm:text-sm">
            {digestLines.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Main Dashboard Tabs: Today Pulse / Site Mini Dashboard / Portfolio View */}
      <Tabs defaultValue="pulse">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="pulse">Today&apos;s Pulse &amp; Feed</TabsTrigger>
          <TabsTrigger value="mini">Site Mini Dashboard</TabsTrigger>
          <TabsTrigger value="portfolio">Portfolio View ({sites.length})</TabsTrigger>
        </TabsList>

        {/* TAB 1: LIVE ACTIVITY FEED ABOVE STATUS CARDS + RED LIST */}
        <TabsContent value="pulse" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Live Activity Feed (2 cols) */}
            <Card className="lg:col-span-2">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5 text-orange-600" />
                      Live Activity Feed
                    </CardTitle>
                    <CardDescription>
                      Tap any update to jump directly to its DPR, BOQ item, photo, or issue
                    </CardDescription>
                  </div>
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
                      { value: "INSTRUCTION", label: "Instruction" },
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
                    No activity recorded yet. Submit a DPR or check in to see live updates here.
                  </p>
                ) : (
                  filteredFeed.slice(0, 12).map((item) => (
                    <Link
                      key={item.id}
                      href={item.href || "/dashboard"}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:border-orange-300 hover:bg-orange-50/40"
                    >
                      <div className="flex items-start gap-3 min-w-0">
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

            {/* Needs Attention (Red List) */}
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-700">
                  <AlertTriangle className="h-5 w-5" />
                  Needs Attention ({redList.length})
                </CardTitle>
                <CardDescription>
                  No DPR 1+ days, work stopped 2+ days, overdue milestones, issues &gt;7d, or &gt;10% behind plan
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {redList.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No sites flagged on the red list right now.
                  </p>
                ) : (
                  redList.map((entry) => (
                    <Link
                      key={entry.site.id}
                      href={`/projects/${entry.site.projectId}/sites/${entry.site.id}`}
                      className="block rounded-xl border border-red-200 bg-red-50/50 p-3 hover:bg-red-50"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-slate-900">
                          {entry.site.name}
                        </p>
                        <Badge variant="destructive">{entry.health}</Badge>
                      </div>
                      <ul className="mt-1 space-y-0.5 text-xs text-red-800">
                        {entry.needsAttentionReasons.map((r) => (
                          <li key={r}>• {r}</li>
                        ))}
                      </ul>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Today's Pulse Cards per Site */}
          {siteSummaries.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Today&apos;s Site Pulse
              </h2>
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
                                ? `Work stopped (${s.todayDpr.hindrances[0]?.category || s.todayDpr.weather})`
                                : `Working · Updated ${s.todayDpr.createdAt.slice(11, 16)}`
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
                          Manpower: <strong>{s.todayDpr?.manpowerTotal ?? 0}</strong>
                        </span>
                        <span>
                          Physical: <strong>{s.actualPct}%</strong>
                        </span>
                      </div>

                      {s.todayDpr?.workEntries && s.todayDpr.workEntries.length > 0 && (
                        <div className="space-y-1 border-t border-slate-100 pt-2 text-xs">
                          {s.todayDpr.workEntries.slice(0, 2).map((w) => (
                            <div
                              key={w.boqItemId}
                              className="flex items-center justify-between text-slate-700"
                            >
                              <span className="truncate max-w-[170px]">{w.label}</span>
                              <span className="font-semibold text-orange-700">
                                +{w.todayQty} {w.unit} ({w.derivedPercent}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: SITE-LEVEL MINI DASHBOARD (10-second mobile-first RE view) */}
        <TabsContent value="mini" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:w-80">
              <Select
                label="Select Site"
                value={activeMiniSiteId}
                onChange={(e) => setMiniSiteId(e.target.value)}
                options={
                  sites.length > 0
                    ? sites.map((s) => ({ value: s.id, label: s.name }))
                    : [{ value: "", label: "No sites added yet" }]
                }
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCharts((v) => !v)}
            >
              <BarChart2 className="h-4 w-4 text-orange-600" />
              {showCharts ? "Hide Charts" : "Load S-Curve & Manpower Charts"}
            </Button>
          </div>

          {!activeMiniSite ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-500">
                Add a site under <strong>Manage → Sites &amp; Scope</strong> to view its Mini Dashboard.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* 1. Status Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">DPR Today</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniSummary?.todayDpr ? "Yes" : "No"}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Staff Checked In</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniStaffCheckedIn}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Weather</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniSummary?.todayDpr?.weather || "--"}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Work Stopped</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {miniSummary?.todayDpr?.workStopped
                        ? `Yes (${miniSummary.todayDpr.hoursLost}h)`
                        : "No"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* 2. Overall Physical % vs Planned % */}
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-sm font-semibold text-slate-900">
                      Overall Progress (BOQ-Weighted)
                    </p>
                    <ProgressBar
                      value={miniSummary?.actualPct || 0}
                      label={`Actual ${miniSummary?.actualPct || 0}% vs Planned ${
                        miniSummary?.plannedPct || 0
                      }%`}
                      className="mt-2"
                    />
                  </div>
                  <Badge
                    variant={
                      (miniSummary?.variance || 0) > 0
                        ? "success"
                        : (miniSummary?.variance || 0) < -5
                          ? "destructive"
                          : "default"
                    }
                  >
                    {(miniSummary?.variance || 0) > 0
                      ? "Ahead"
                      : (miniSummary?.variance || 0) < -5
                        ? "Behind"
                        : "On Track"}
                  </Badge>
                </CardContent>
              </Card>

              {/* 3. Today's Top Outputs + 5. Milestones + 6. Open Issues */}
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Today&apos;s Output</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {miniTodayOutputs.length === 0 ? (
                      <p className="text-slate-500">No BOQ output entered today.</p>
                    ) : (
                      miniTodayOutputs.map((o) => (
                        <div
                          key={o.boqItemId}
                          className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                        >
                          <span className="truncate max-w-[160px] font-medium">
                            {o.label}
                          </span>
                          <span className="font-semibold text-orange-700">
                            +{o.todayQty} {o.unit}
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-1.5 text-sm">
                      <Flag className="h-4 w-4 text-orange-600" />
                      Next Milestones
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {miniMilestones.length === 0 ? (
                      <p className="text-slate-500">No milestones added.</p>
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
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-1.5 text-sm">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      Open Issues &amp; RFIs
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm">
                    <p className="text-xl font-bold text-slate-900">
                      {miniSummary?.openIssuesCount || 0} open
                    </p>
                    <p className="text-xs text-slate-500">
                      {(miniSummary?.openIssuesCount || 0) > 0
                        ? `Oldest ${miniSummary?.oldestIssueDays || 0} day(s)`
                        : "No open issues on this site"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* 4. S-Curve & 7. 7-Day Manpower Trend (Lazy loaded for low-end phones) */}
              {showCharts && (
                <div className="grid gap-4 md:grid-cols-2">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">
                        S-Curve: Planned vs Actual (%)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={sCurveData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" fontSize={11} />
                          <YAxis fontSize={11} unit="%" />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="planned"
                            stroke="#94a3b8"
                            fill="#e2e8f0"
                          />
                          <Area
                            type="monotone"
                            dataKey="actual"
                            stroke="#ea580c"
                            fill="#fed7aa"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">
                        7-Day Manpower Trend
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={manpowerTrendData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="day" fontSize={11} />
                          <YAxis fontSize={11} />
                          <Tooltip />
                          <Bar dataKey="workers" fill="#ea580c" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* 8. Latest Photos Strip */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Latest Tagged Photos</CardTitle>
                  <Link href="/photos" className="text-xs font-medium text-orange-600 hover:underline">
                    View all →
                  </Link>
                </CardHeader>
                <CardContent>
                  {miniPhotos.length === 0 ? (
                    <p className="text-xs text-slate-500">No photos captured for this site yet.</p>
                  ) : (
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {miniPhotos.map((ph) => (
                        <div
                          key={ph.id}
                          className="w-36 shrink-0 overflow-hidden rounded-lg border border-slate-200"
                        >
                          <div className="flex h-20 items-center justify-center bg-slate-100">
                            {ph.url && (ph.url.startsWith("data:") || ph.url.startsWith("http")) ? (
                              <img
                                src={ph.url}
                                alt={ph.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Camera className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <p className="truncate p-1.5 text-[11px] font-medium text-slate-700">
                            {ph.stage || "SITE"} · {ph.workItemLabel || ph.name}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: PORTFOLIO VIEW (Planning Engineer / Manager Table + Map Pins) */}
        <TabsContent value="portfolio" className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-orange-600" />
                Site Compliance &amp; Progress Matrix
              </CardTitle>
              <CardDescription>
                Includes &quot;No DPR in X days&quot; column to spot missed reporting at a glance
              </CardDescription>
            </CardHeader>
            <CardContent>
              {siteSummaries.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No sites added yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Site</TableHead>
                      <TableHead>District</TableHead>
                      <TableHead className="text-right">Progress %</TableHead>
                      <TableHead className="text-right">Planned %</TableHead>
                      <TableHead className="text-right">Variance</TableHead>
                      <TableHead>Last DPR</TableHead>
                      <TableHead>No DPR in X Days</TableHead>
                      <TableHead className="text-right">Open Issues</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {siteSummaries.map((row) => (
                      <TableRow key={row.site.id}>
                        <TableCell className="font-medium">
                          <Link
                            href={`/projects/${row.site.projectId}/sites/${row.site.id}`}
                            className="text-orange-700 hover:underline"
                          >
                            {row.site.name}
                          </Link>
                        </TableCell>
                        <TableCell>{row.site.district || "--"}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {row.actualPct}%
                        </TableCell>
                        <TableCell className="text-right">{row.plannedPct}%</TableCell>
                        <TableCell className="text-right">
                          {row.variance >= 0 ? `+${row.variance}%` : `${row.variance}%`}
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
                                ? "Reported today"
                                : `${row.daysWithoutDpr} day(s)`
                              : "No DPR yet"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{row.openIssuesCount}</TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.health === "GREEN"
                                ? "bg-emerald-100 text-emerald-800"
                                : row.health === "RED"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {row.health}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Status Pin Overview */}
          {siteSummaries.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="h-5 w-5 text-orange-600" />
                  Site Status Pin Overview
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
                    <div className="flex items-center gap-2 min-w-0">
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
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
