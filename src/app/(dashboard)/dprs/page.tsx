"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ClipboardList,
  Printer,
  Sparkles,
  WifiOff,
  FileEdit,
  CloudUpload,
  MapPin,
  User,
  Calendar,
  Camera,
  Users,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, isRenderableImageUrl } from "@/lib/utils";
import { getPendingSyncCount } from "@/lib/offline-db";
import { useWorkspaceStore, type WorkspaceDPR } from "@/lib/workspace-store";

function formatShortTime(iso?: string): string {
  if (!iso) return "Just now";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusBadgeVariant(
  status: string
): "success" | "warning" | "destructive" | "info" | "secondary" {
  if (status === "APPROVED" || status === "VERIFIED") return "success";
  if (status === "SUBMITTED") return "info";
  if (status === "RETURNED") return "destructive";
  if (status === "DRAFT") return "warning";
  return "secondary";
}

export default function DPRsPage() {
  const router = useRouter();
  const { projects, sites, staff, dprs, dprDraft } = useWorkspaceStore();

  const [siteFilter, setSiteFilter] = React.useState("ALL");
  const [projectFilter, setProjectFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [dateFilter, setDateFilter] = React.useState("");
  const [contractorFilter, setContractorFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [selectedDpr, setSelectedDpr] = React.useState<WorkspaceDPR | null>(null);
  const [queuedCount, setQueuedCount] = React.useState(0);

  React.useEffect(() => {
    getPendingSyncCount().then(setQueuedCount).catch(() => undefined);
  }, []);

  const todayStr = new Date().toISOString().split("T")[0];
  const sitesMissingDpr = sites.filter(
    (s) => !dprs.some((d) => d.siteId === s.id && d.date === todayStr)
  );

  // Extract distinct contractors from existing staff/project client data (no invented data)
  const contractorOptions = React.useMemo(() => {
    const names = new Set<string>();
    for (const st of staff) {
      if (st.organisationType === "CONTRACTOR" && st.organisation.trim()) {
        names.add(st.organisation.trim());
      }
    }
    for (const p of projects) {
      if (p.client.trim()) names.add(p.client.trim());
    }
    return Array.from(names).sort();
  }, [staff, projects]);

  const draftMeta = React.useMemo(() => {
    if (!dprDraft || typeof dprDraft !== "object") return null;
    const raw = dprDraft as Record<string, unknown>;
    const hasContent =
      Boolean(raw.notes) ||
      Boolean(raw.instructions) ||
      Boolean(raw.planForTomorrow) ||
      Boolean(raw.otherExtraWork) ||
      (Array.isArray(raw.photos) && raw.photos.length > 0) ||
      (Array.isArray(raw.materials) && raw.materials.length > 0) ||
      (Array.isArray(raw.hindrances) && raw.hindrances.length > 0) ||
      Object.values((raw.selectedBoqQty as Record<string, number>) || {}).some((q) => q > 0);
    if (!hasContent) return null;
    const sId = typeof raw.siteId === "string" ? raw.siteId : "";
    const site = sites.find((s) => s.id === sId);
    return {
      siteId: sId,
      siteName: site?.name || "In-Progress Site Visit",
      date: typeof raw.date === "string" ? raw.date : todayStr,
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
      photosCount: Array.isArray(raw.photos) ? raw.photos.length : Number(raw.photosCount || 0),
    };
  }, [dprDraft, sites, todayStr]);

  const submittedCount = dprs.filter((d) => d.status !== "DRAFT").length;
  const draftRecordCount =
    dprs.filter((d) => d.status === "DRAFT").length + (draftMeta ? 1 : 0);
  const pendingSyncCount =
    dprs.filter((d) => d.syncStatus !== "SYNCED").length + queuedCount;

  const filtered = React.useMemo(() => {
    return [...dprs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((d) => {
        const site = sites.find((s) => s.id === d.siteId);
        const proj = projects.find((p) => p.id === d.projectId);
        const siteContractors = staff
          .filter((st) => st.siteId === d.siteId && st.organisationType === "CONTRACTOR")
          .map((st) => st.organisation);

        const matchSite = siteFilter === "ALL" || d.siteId === siteFilter;
        const matchProject = projectFilter === "ALL" || d.projectId === projectFilter;
        const matchStatus = statusFilter === "ALL" || d.status === statusFilter;
        const matchDate = !dateFilter || d.date === dateFilter;
        const matchContractor =
          contractorFilter === "ALL" ||
          proj?.client === contractorFilter ||
          siteContractors.includes(contractorFilter);
        const q = search.trim().toLowerCase();
        const matchSearch =
          !q ||
          (site?.name || "").toLowerCase().includes(q) ||
          (proj?.name || "").toLowerCase().includes(q) ||
          d.authorName.toLowerCase().includes(q) ||
          String(d.reportNumber).includes(q);
        return (
          matchSite &&
          matchProject &&
          matchStatus &&
          matchDate &&
          matchContractor &&
          matchSearch
        );
      });
  }, [
    dprs,
    sites,
    projects,
    staff,
    siteFilter,
    projectFilter,
    statusFilter,
    dateFilter,
    contractorFilter,
    search,
  ]);

  const hasActiveFilters =
    siteFilter !== "ALL" ||
    projectFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    Boolean(dateFilter) ||
    contractorFilter !== "ALL" ||
    Boolean(search.trim());

  const clearFilters = () => {
    setSiteFilter("ALL");
    setProjectFilter("ALL");
    setStatusFilter("ALL");
    setDateFilter("");
    setContractorFilter("ALL");
    setSearch("");
  };

  // Structured weekly narrative summary built strictly from DPR structured fields
  const weeklyNarrative = React.useMemo(() => {
    if (dprs.length === 0) return "";
    const totalStoppedHours = dprs.reduce((s, d) => s + (d.hoursLost || 0), 0);
    const topWork = dprs.flatMap((d) => d.workEntries || []).slice(-1)[0];
    const totalWorkers = dprs.reduce((s, d) => s + d.manpowerTotal, 0);
    return `Structured Summary (${dprs.length} DPRs): ${
      topWork
        ? `${topWork.label} reached ${topWork.derivedPercent}% cumulative`
        : "Site activities logged"
    }, ${totalWorkers} total worker-days deployed, and ${totalStoppedHours} hour(s) lost to delays/weather.`;
  }, [dprs]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="st-page-heading">Daily Progress Reports</h1>
          <p className="mt-1 text-sm text-[var(--st-text-secondary)]">
            Create field inspections, resume drafts, monitor sync status, and export PDFs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 text-[var(--st-orange)]" />
            Export PDF
          </Button>
          <Link href="/dprs/new">
            <Button className="min-h-[42px]">
              <Plus className="h-4 w-4" />
              New DPR
            </Button>
          </Link>
        </div>
      </div>

      {/* Overview KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => router.push("/dprs/new")}
          className="flex flex-col justify-between rounded-2xl border border-[var(--st-orange)]/40 bg-[var(--st-orange-soft)] p-4 text-left transition-colors hover:brightness-95"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--st-orange)]">
              Quick Action
            </span>
            <Plus className="h-4 w-4 text-[var(--st-orange)]" />
          </div>
          <div className="mt-2">
            <p className="text-base font-bold text-[var(--st-text)]">
              {draftMeta ? "Resume / New DPR" : "Start New DPR"}
            </p>
            <p className="text-xs text-[var(--st-text-secondary)]">
              4-step guided site inspection
            </p>
          </div>
        </button>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
              Draft DPRs
            </span>
            <FileEdit className="h-4 w-4 text-[var(--st-warning)]" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-[var(--st-text)]">
            {draftRecordCount}
          </p>
          <p className="text-xs text-[var(--st-text-secondary)]">
            {draftMeta ? "1 active visit in progress" : "No unfinished visit"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
              Submitted
            </span>
            <CheckCircle2 className="h-4 w-4 text-[var(--st-success)]" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-[var(--st-text)]">
            {submittedCount}
          </p>
          <p className="text-xs text-[var(--st-text-secondary)]">
            {sitesMissingDpr.length > 0
              ? `${sitesMissingDpr.length} site(s) due today`
              : "All active sites reported"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
              Pending Sync
            </span>
            <CloudUpload
              className={`h-4 w-4 ${
                pendingSyncCount > 0
                  ? "text-[var(--st-warning)]"
                  : "text-[var(--st-success)]"
              }`}
            />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-[var(--st-text)]">
            {pendingSyncCount}
          </p>
          <p className="text-xs text-[var(--st-text-secondary)]">
            {pendingSyncCount > 0 ? "Queued on device" : "All records synced"}
          </p>
        </Card>
      </div>

      {/* Active Visit Draft Card */}
      {draftMeta && (
        <Card className="border-[var(--st-warning)]/50 bg-[var(--st-warning-soft)]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--st-surface)] text-[var(--st-warning)]">
                <FileEdit className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-[var(--st-text)]">
                    Active Draft · {draftMeta.siteName}
                  </p>
                  <Badge variant="warning">IN PROGRESS</Badge>
                </div>
                <p className="mt-0.5 text-xs text-[var(--st-text-secondary)]">
                  Report Date: {formatDate(draftMeta.date)} · {draftMeta.photosCount}{" "}
                  photo(s) · Last updated {formatShortTime(draftMeta.updatedAt)}
                </p>
              </div>
            </div>
            <Link href="/dprs/new">
              <Button size="sm" className="w-full sm:w-auto">
                Resume Draft
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Pending Today Alert */}
      {sitesMissingDpr.length > 0 && (
        <Card className="border-[var(--st-border)] bg-[var(--st-surface)]">
          <CardContent className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-sm text-[var(--st-text)]">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--st-warning)]" />
              <span>
                <strong>Daily Reports Due Today:</strong> {sitesMissingDpr.length}{" "}
                site(s) ({sitesMissingDpr.map((s) => s.name).slice(0, 2).join(", ")}
                {sitesMissingDpr.length > 2 ? ` +${sitesMissingDpr.length - 2}` : ""})
                have not submitted today&apos;s DPR yet.
              </span>
            </div>
            <Link
              href={`/dprs/new?siteId=${encodeURIComponent(sitesMissingDpr[0]?.id || "")}`}
            >
              <Button variant="outline" size="sm" className="w-full sm:w-auto">
                Start Today&apos;s Report
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Structured Narrative */}
      {weeklyNarrative && (
        <Card className="border-[var(--st-border)] bg-[var(--st-bg-secondary)]">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-[var(--st-text)]">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--st-orange)]" />
            <div>
              <span className="font-semibold">Structured Report Narrative: </span>
              <span className="text-[var(--st-text-secondary)]">{weeklyNarrative}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              placeholder="Search site, engineer, #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              options={[
                { value: "ALL", label: "All Sites" },
                ...sites.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: "ALL", label: "All Statuses" },
                { value: "DRAFT", label: "Draft" },
                { value: "SUBMITTED", label: "Submitted" },
                { value: "VERIFIED", label: "Verified" },
                { value: "APPROVED", label: "Approved" },
                { value: "RETURNED", label: "Returned" },
              ]}
            />
            {contractorOptions.length > 0 ? (
              <Select
                value={contractorFilter}
                onChange={(e) => setContractorFilter(e.target.value)}
                options={[
                  { value: "ALL", label: "All Contractors / Clients" },
                  ...contractorOptions.map((c) => ({ value: c, label: c })),
                ]}
              />
            ) : (
              <Select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                options={[
                  { value: "ALL", label: "All Projects" },
                  ...projects.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            )}
          </div>
          {hasActiveFilters && (
            <div className="flex items-center justify-between text-xs text-[var(--st-text-secondary)]">
              <span>Showing {filtered.length} matching report(s)</span>
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 font-semibold text-[var(--st-orange)] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent DPR History */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={
            dprs.length === 0
              ? "No daily reports submitted yet"
              : "No DPRs match your filters"
          }
          description={
            dprs.length === 0
              ? "Select one of your sites and submit your first BOQ-linked Daily Progress Report."
              : "Try clearing or adjusting your site, date, or status filters."
          }
          action={{
            label: dprs.length === 0 ? "Create Daily Report" : "Reset Filters",
            onClick: () =>
              dprs.length === 0 ? router.push("/dprs/new") : clearFilters(),
          }}
        />
      ) : (
        <>
          {/* Mobile / Compact Report Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((dpr) => {
              const site = sites.find((s) => s.id === dpr.siteId);
              const proj = projects.find((p) => p.id === dpr.projectId);
              return (
                <Card
                  key={dpr.id}
                  className="p-4 transition-colors hover:border-[var(--st-orange)]/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--st-orange)]">
                          #{dpr.reportNumber}
                        </span>
                        <Badge variant={statusBadgeVariant(dpr.status)}>
                          {dpr.status}
                        </Badge>
                      </div>
                      <h3 className="mt-1 truncate text-base font-bold text-[var(--st-text)]">
                        {site?.name || "Site"}
                      </h3>
                      {proj && (
                        <p className="truncate text-xs text-[var(--st-text-secondary)]">
                          {proj.name}
                        </p>
                      )}
                    </div>
                    {dpr.syncStatus === "SYNCED" ? (
                      <Badge variant="success">Synced</Badge>
                    ) : (
                      <Badge variant="warning" className="gap-1">
                        <WifiOff className="h-3 w-3" />
                        Queued
                      </Badge>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[var(--st-bg-secondary)] p-2.5 text-xs text-[var(--st-text-secondary)]">
                    <span className="flex items-center gap-1.5 truncate">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--st-orange)]" />
                      {formatDate(dpr.date)}
                    </span>
                    <span className="flex items-center gap-1.5 truncate">
                      <User className="h-3.5 w-3.5 shrink-0 text-[var(--st-orange)]" />
                      {dpr.authorName}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      {dpr.manpowerTotal} workers
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5 shrink-0" />
                      {dpr.photosCount || dpr.photos?.length || 0} photos
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1 text-[var(--st-text-secondary)]">
                      <Clock className="h-3.5 w-3.5" />
                      Updated {formatShortTime(dpr.createdAt)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedDpr(dpr)}
                    >
                      <Printer className="h-3.5 w-3.5 text-[var(--st-orange)]" />
                      View / PDF
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Structured Table */}
          <Card className="hidden md:block">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Recent DPR History ({filtered.length})</CardTitle>
                  <CardDescription>
                    Draft → Submitted → Verified → Approved
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Report #</TableHead>
                    <TableHead>Site &amp; Project</TableHead>
                    <TableHead>Report Date</TableHead>
                    <TableHead>Reporting Engineer</TableHead>
                    <TableHead>Sync</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Updated</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((dpr) => {
                    const site = sites.find((s) => s.id === dpr.siteId);
                    const proj = projects.find((p) => p.id === dpr.projectId);
                    return (
                      <TableRow key={dpr.id}>
                        <TableCell className="font-mono font-semibold text-[var(--st-orange)]">
                          #{dpr.reportNumber}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--st-text)]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--st-orange)]" />
                            <span>{site?.name || "Site"}</span>
                          </div>
                          <p className="text-xs text-[var(--st-text-secondary)]">
                            {proj?.name || "Project"}
                          </p>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatDate(dpr.date)}
                        </TableCell>
                        <TableCell>{dpr.authorName}</TableCell>
                        <TableCell>
                          {dpr.syncStatus === "SYNCED" ? (
                            <Badge variant="success">Synced</Badge>
                          ) : (
                            <Badge variant="warning" className="gap-1">
                              <WifiOff className="h-3 w-3" />
                              Saved on phone
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant(dpr.status)}>
                            {dpr.status === "APPROVED" ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {dpr.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-[var(--st-text-secondary)] tabular-nums">
                          {formatShortTime(dpr.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedDpr(dpr)}
                          >
                            <Printer className="h-3.5 w-3.5 text-[var(--st-orange)]" />
                            View / PDF
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {/* Printable DPR Modal */}
      <Dialog
        open={Boolean(selectedDpr)}
        onOpenChange={(open) => !open && setSelectedDpr(null)}
      >
        <DialogContent className="max-w-2xl">
          {selectedDpr && (
            <div className="space-y-4 p-6">
              <DialogHeader className="p-0">
                <DialogTitle>
                  Daily Progress Report #{selectedDpr.reportNumber} ·{" "}
                  {formatDate(selectedDpr.date)}
                </DialogTitle>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3.5 text-xs">
                <p>
                  <strong className="text-[var(--st-text)]">Site:</strong>{" "}
                  <span className="text-[var(--st-text-secondary)]">
                    {sites.find((s) => s.id === selectedDpr.siteId)?.name || "Site"}
                  </span>
                </p>
                <p>
                  <strong className="text-[var(--st-text)]">Engineer:</strong>{" "}
                  <span className="text-[var(--st-text-secondary)]">
                    {selectedDpr.authorName}
                  </span>
                </p>
                <p>
                  <strong className="text-[var(--st-text)]">Weather:</strong>{" "}
                  <span className="text-[var(--st-text-secondary)]">
                    {selectedDpr.weather}
                  </span>
                </p>
                <p>
                  <strong className="text-[var(--st-text)]">Work Stopped:</strong>{" "}
                  <span className="text-[var(--st-text-secondary)]">
                    {selectedDpr.workStopped
                      ? `Yes (${selectedDpr.hoursLost}h lost)`
                      : "No"}
                  </span>
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                  Work Executed (BOQ-Linked)
                </h4>
                {selectedDpr.workEntries?.length ? (
                  <ul className="mt-1.5 space-y-1 text-sm text-[var(--st-text)]">
                    {selectedDpr.workEntries.map((w) => (
                      <li key={w.boqItemId} className="tabular-nums">
                        • {w.label}: <strong>+{w.todayQty} {w.unit}</strong> (Cum:{" "}
                        {w.newCumulativeQty}/{w.boqQty} · {w.derivedPercent}%)
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-[var(--st-text-secondary)]">
                    No BOQ entries logged.
                  </p>
                )}
              </div>

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--st-border)] p-3">
                  <h4 className="font-semibold uppercase text-[var(--st-text-secondary)]">
                    Manpower ({selectedDpr.manpowerTotal})
                  </h4>
                  <p className="mt-1 text-[var(--st-text)]">
                    {selectedDpr.manpower
                      ?.map((m) => `${m.trade}: ${m.count}`)
                      .join(", ") || "None"}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--st-border)] p-3">
                  <h4 className="font-semibold uppercase text-[var(--st-text-secondary)]">
                    Materials Received
                  </h4>
                  <p className="mt-1 text-[var(--st-text)]">
                    {selectedDpr.materialsReceived
                      ?.map((m) => `${m.item} (${m.quantity} ${m.unit})`)
                      .join(", ") || "None"}
                  </p>
                </div>
              </div>

              {selectedDpr.photos && selectedDpr.photos.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                    Site Photographs ({selectedDpr.photos.length})
                  </h4>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {selectedDpr.photos.map((p) => (
                      <div
                        key={p.id}
                        className="overflow-hidden rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)]"
                      >
                        {isRenderableImageUrl(p.url) ? (
                          <img
                            src={p.url}
                            alt={p.name}
                            className="h-20 w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-20 items-center justify-center text-xs text-[var(--st-text-secondary)]">
                            Photo
                          </div>
                        )}
                        <p className="truncate px-2 py-1 text-[10px] text-[var(--st-text-secondary)]">
                          {p.stage} · {p.workItemLabel}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedDpr.notes && (
                <div className="rounded-xl border border-[var(--st-border)] p-3 text-xs">
                  <h4 className="font-semibold uppercase text-[var(--st-text-secondary)]">
                    Site Notes
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-[var(--st-text)]">
                    {selectedDpr.notes}
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setSelectedDpr(null)}>
                  Close
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print / Save PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
