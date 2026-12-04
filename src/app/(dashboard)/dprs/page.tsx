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
import { DPR_STATUS_COLORS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { useWorkspaceStore, type WorkspaceDPR } from "@/lib/workspace-store";

export default function DPRsPage() {
  const router = useRouter();
  const { projects, sites, dprs } = useWorkspaceStore();
  const [projectFilter, setProjectFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [selectedDpr, setSelectedDpr] = React.useState<WorkspaceDPR | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];
  const sitesMissingDpr = sites.filter(
    (s) => !dprs.some((d) => d.siteId === s.id && d.date === todayStr)
  );

  const filtered = dprs.filter((d) => {
    const siteName = sites.find((s) => s.id === d.siteId)?.name || "";
    const matchProject = projectFilter === "ALL" || d.projectId === projectFilter;
    const matchStatus = statusFilter === "ALL" || d.status === statusFilter;
    const matchSearch =
      !search ||
      siteName.toLowerCase().includes(search.toLowerCase()) ||
      d.authorName.toLowerCase().includes(search.toLowerCase());
    return matchProject && matchStatus && matchSearch;
  });

  // Structured weekly narrative summary built strictly from DPR structured fields
  const weeklyNarrative = React.useMemo(() => {
    if (dprs.length === 0) return "";
    const totalStoppedHours = dprs.reduce((s, d) => s + (d.hoursLost || 0), 0);
    const topWork = dprs
      .flatMap((d) => d.workEntries || [])
      .slice(-1)[0];
    const totalWorkers = dprs.reduce((s, d) => s + d.manpowerTotal, 0);
    return `Structured Summary (${dprs.length} DPRs): ${
      topWork
        ? `${topWork.label} reached ${topWork.derivedPercent}% cumulative`
        : "Site activities logged"
    }, ${totalWorkers} total worker-days deployed, and ${totalStoppedHours} hour(s) lost to delays/weather.`;
  }, [dprs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Daily Progress Reports (DPR)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track sync status, structured summaries, and one-click PDF exports
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4 text-orange-600" />
            Export Weekly/Monthly PDF
          </Button>
          <Link href="/dprs/new">
            <Button>
              <Plus className="h-4 w-4" />
              New DPR
            </Button>
          </Link>
        </div>
      </div>

      {weeklyNarrative && (
        <Card className="border-orange-200 bg-orange-50/40">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-slate-800">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
            <div>
              <span className="font-semibold text-slate-900">
                AI Structured Report Narrative:{" "}
              </span>
              {weeklyNarrative}
            </div>
          </CardContent>
        </Card>
      )}

      {sitesMissingDpr.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-sm text-amber-900">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              <span>
                <strong>Daily Reports Pending:</strong> {sitesMissingDpr.length}{" "}
                site(s) ({sitesMissingDpr.map((s) => s.name).slice(0, 2).join(", ")})
                have not submitted today&apos;s DPR yet.
              </span>
            </div>
            <Link href="/dprs/new">
              <Button variant="outline" size="sm" className="bg-white">
                Submit Now
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
          <Input
            placeholder="Search site or author..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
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
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No daily reports submitted yet"
          description="Select one of your sites and submit your first BOQ-linked Daily Progress Report."
          action={{
            label: "Create Daily Report",
            onClick: () => router.push("/dprs/new"),
          }}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Submitted Reports ({filtered.length})</CardTitle>
            <CardDescription>
              Draft &gt; Submitted &gt; Verified &gt; Approved
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Report #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Site &amp; Project</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Sync Badge</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">PDF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((dpr) => {
                  const site = sites.find((s) => s.id === dpr.siteId);
                  const proj = projects.find((p) => p.id === dpr.projectId);
                  return (
                    <TableRow key={dpr.id}>
                      <TableCell className="font-mono font-semibold">
                        #{dpr.reportNumber}
                      </TableCell>
                      <TableCell>{formatDate(dpr.date)}</TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-900">
                          {site?.name || "Site"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {proj?.name || "Project"}
                        </p>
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
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            DPR_STATUS_COLORS[dpr.status] ||
                            "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {dpr.status === "APPROVED" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {dpr.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedDpr(dpr)}
                        >
                          <Printer className="h-3.5 w-3.5 text-orange-600" />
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
      )}

      {/* Printable DPR Modal */}
      <Dialog
        open={Boolean(selectedDpr)}
        onOpenChange={(open) => !open && setSelectedDpr(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedDpr && (
            <div className="space-y-4 p-6">
              <DialogHeader className="p-0">
                <DialogTitle>
                  Daily Progress Report #{selectedDpr.reportNumber} ·{" "}
                  {selectedDpr.date}
                </DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <p>
                  <strong>Site:</strong>{" "}
                  {sites.find((s) => s.id === selectedDpr.siteId)?.name || "Site"}
                </p>
                <p>
                  <strong>Author:</strong> {selectedDpr.authorName}
                </p>
                <p>
                  <strong>Weather:</strong> {selectedDpr.weather}
                </p>
                <p>
                  <strong>Work Stopped:</strong>{" "}
                  {selectedDpr.workStopped
                    ? `Yes (${selectedDpr.hoursLost}h lost)`
                    : "No"}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500">
                  Work Executed (BOQ-Linked)
                </h4>
                {selectedDpr.workEntries?.length ? (
                  <ul className="mt-1 space-y-1 text-sm">
                    {selectedDpr.workEntries.map((w) => (
                      <li key={w.boqItemId}>
                        • {w.label}: +{w.todayQty} {w.unit} (Cum:{" "}
                        {w.newCumulativeQty} / {w.boqQty} · {w.derivedPercent}%)
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">No BOQ entries logged.</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <h4 className="font-semibold uppercase text-slate-500">
                    Manpower ({selectedDpr.manpowerTotal})
                  </h4>
                  <p className="mt-1">
                    {selectedDpr.manpower
                      ?.map((m) => `${m.trade}: ${m.count}`)
                      .join(", ") || "None"}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold uppercase text-slate-500">
                    Materials Received
                  </h4>
                  <p className="mt-1">
                    {selectedDpr.materialsReceived
                      ?.map((m) => `${m.item} (${m.quantity} ${m.unit})`)
                      .join(", ") || "None"}
                  </p>
                </div>
              </div>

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
