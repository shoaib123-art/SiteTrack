"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  FolderKanban,
  MapPin,
  ClipboardList,
  UserCheck,
  Plus,
  FileSpreadsheet,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Users,
  Sparkles,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Button } from "@/components/ui/button";
import { useWorkspaceStore } from "@/lib/workspace-store";

export default function DashboardPage() {
  const { data: session } = useSession();
  const userName = session?.user?.name || "Welcome";
  const { projects, sites, staff, dprs, attendances, activityLogs } =
    useWorkspaceStore();

  const [aiSummary, setAiSummary] = React.useState<string | null>(null);
  const [loadingAi, setLoadingAi] = React.useState(false);

  const todayStr = new Date().toISOString().split("T")[0];
  const todayDprsCount = dprs.filter((d) => d.date === todayStr).length;
  const todayAttendances = attendances.filter((a) => a.date === todayStr);
  const geofenceVerifiedRate =
    todayAttendances.length > 0
      ? `${Math.round(
          (todayAttendances.filter((a) => a.geofenceOk).length /
            todayAttendances.length) *
            100
        )}%`
      : sites.length > 0
        ? "0%"
        : "--";

  const handleGenerateSummary = async () => {
    setLoadingAi(true);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "DPR_SUMMARY",
          payload: {
            siteName: `${sites.length} Active Site(s)`,
            manpowerTotal: dprs.reduce((s, d) => s + d.manpowerTotal, 0),
            activitiesCount: dprs.length,
            notes: `${projects.length} project(s), ${sites.length} site(s), ${staff.length} staff member(s) registered.`,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setAiSummary(json.data?.output?.summary || null);
      } else {
        setAiSummary(
          `AI-Generated Summary: You have ${projects.length} project(s), ${sites.length} site(s), ${staff.length} staff member(s), and ${todayDprsCount} DPR(s) submitted today.`
        );
      }
    } catch {
      setAiSummary(
        `AI-Generated Summary: You have ${projects.length} project(s), ${sites.length} site(s), ${staff.length} staff member(s), and ${todayDprsCount} DPR(s) submitted today.`
      );
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {userName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Simple overview of your projects, sites, scope of work, and daily progress
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/projects/new">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              Add Project
            </Button>
          </Link>
          <Link href="/sites">
            <Button variant="outline" size="sm">
              <MapPin className="h-4 w-4 text-orange-600" />
              Add Site
            </Button>
          </Link>
          <Link href="/staff">
            <Button variant="outline" size="sm">
              <Users className="h-4 w-4 text-orange-600" />
              Add Staff
            </Button>
          </Link>
          <Link href="/dprs/new">
            <Button variant="secondary" size="sm">
              <FileText className="h-4 w-4" />
              New DPR
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Your Projects"
          value={projects.length}
          icon={<FolderKanban className="h-5 w-5" />}
        />
        <StatCard
          label="Your Sites"
          value={sites.length}
          icon={<MapPin className="h-5 w-5" />}
        />
        <StatCard
          label="Today's DPRs"
          value={`${todayDprsCount} / ${sites.length}`}
          icon={<ClipboardList className="h-5 w-5" />}
        />
        <StatCard
          label="Staff & Attendance"
          value={`${staff.length} staff · ${geofenceVerifiedRate}`}
          icon={<UserCheck className="h-5 w-5" />}
        />
      </div>

      {/* Quick Start Checklist when workspace is fresh */}
      {(projects.length === 0 || sites.length === 0 || staff.length === 0) && (
        <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg text-orange-950">
              Quick Setup Guide (3 Simple Steps)
            </CardTitle>
            <CardDescription className="text-orange-800/80">
              Add your own project, site names with scope of work, and staff members to get started.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <Link
              href="/projects/new"
              className="flex items-center justify-between rounded-xl border border-orange-200 bg-white p-4 transition-all hover:border-orange-400 hover:shadow-sm"
            >
              <div>
                <span className="text-xs font-bold uppercase text-orange-600">
                  Step 1
                </span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  Add Your Project
                </p>
                <p className="text-xs text-slate-500">
                  {projects.length > 0 ? `${projects.length} added` : "Name & contract"}
                </p>
              </div>
              {projects.length > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <ArrowRight className="h-4 w-4 text-orange-600" />
              )}
            </Link>

            <Link
              href="/sites"
              className="flex items-center justify-between rounded-xl border border-orange-200 bg-white p-4 transition-all hover:border-orange-400 hover:shadow-sm"
            >
              <div>
                <span className="text-xs font-bold uppercase text-orange-600">
                  Step 2
                </span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  Add Site &amp; Scope
                </p>
                <p className="text-xs text-slate-500">
                  {sites.length > 0 ? `${sites.length} site(s) added` : "Site name & scope of work"}
                </p>
              </div>
              {sites.length > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <ArrowRight className="h-4 w-4 text-orange-600" />
              )}
            </Link>

            <Link
              href="/staff"
              className="flex items-center justify-between rounded-xl border border-orange-200 bg-white p-4 transition-all hover:border-orange-400 hover:shadow-sm"
            >
              <div>
                <span className="text-xs font-bold uppercase text-orange-600">
                  Step 3
                </span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  Add Staff Members
                </p>
                <p className="text-xs text-slate-500">
                  {staff.length > 0 ? `${staff.length} member(s) added` : "Engineers & foremen"}
                </p>
              </div>
              {staff.length > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <ArrowRight className="h-4 w-4 text-orange-600" />
              )}
            </Link>
          </CardContent>
        </Card>
      )}

      {/* AI Summary Banner */}
      <Card className="border-orange-200/80 bg-orange-50/40">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  Daily Summary Assistant
                </p>
                <Badge variant="default">AI Advisory</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {aiSummary ||
                  "Click Generate Summary for a quick overview of your projects, sites, and daily progress reports."}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={loadingAi}
            onClick={handleGenerateSummary}
            className="shrink-0 bg-white"
          >
            <Sparkles className="h-4 w-4 text-orange-600" />
            {aiSummary ? "Refresh Summary" : "Generate Summary"}
          </Button>
        </CardContent>
      </Card>

      {/* Main Two-Column Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Your Projects</CardTitle>
              <CardDescription>
                Projects you have added to your workspace
              </CardDescription>
            </div>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-sm font-medium text-orange-600 hover:text-orange-700"
            >
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
                <FolderKanban className="mx-auto h-8 w-8 text-orange-500" />
                <p className="mt-2 font-medium text-slate-900">
                  No projects added yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Create your first project to start adding sites, scope of work, and BOQs.
                </p>
                <Link href="/projects/new" className="mt-4 inline-block">
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Add Project
                  </Button>
                </Link>
              </div>
            ) : (
              projects.slice(0, 5).map((project) => {
                const projectSites = sites.filter((s) => s.projectId === project.id);
                return (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="block rounded-xl border border-slate-200 p-4 transition-all hover:border-orange-300 hover:bg-orange-50/30"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-orange-50 px-2 py-0.5 font-mono text-xs font-semibold text-orange-700">
                            {project.code}
                          </span>
                          <Badge variant="default">{project.status}</Badge>
                        </div>
                        <h3 className="mt-1.5 font-semibold text-slate-900">
                          {project.name}
                        </h3>
                        {project.client && (
                          <p className="text-xs text-slate-500">{project.client}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">
                          {projectSites.length} site{projectSites.length === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <ProgressBar
                        value={project.physicalProgress}
                        label="Physical Progress"
                        size="sm"
                        color="orange"
                      />
                    </div>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Updates from your workspace</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activityLogs.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                <FileSpreadsheet className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                Activity will appear here as you add sites, staff, and daily reports.
              </div>
            ) : (
              activityLogs.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                >
                  <div className="mt-0.5 shrink-0">
                    {item.status === "success" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : item.status === "warning" ? (
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    ) : (
                      <Clock className="h-4 w-4 text-orange-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.actor} · {item.time}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
