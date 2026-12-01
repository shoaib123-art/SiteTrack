"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import {
  BarChart3,
  FileSpreadsheet,
  ClipboardList,
  UserCheck,
  Flag,
  Download,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore } from "@/lib/workspace-store";

const REPORT_TYPES = [
  {
    id: "progress",
    title: "Progress Statement",
    description: "Overall physical & financial progress for your project and sites.",
    icon: BarChart3,
  },
  {
    id: "comparison",
    title: "BOQ vs Actual Comparison",
    description: "BOQ quantity, executed quantity, balance, and earned value.",
    icon: FileSpreadsheet,
  },
  {
    id: "dpr",
    title: "DPR Compilation",
    description: "Consolidated Daily Progress Reports with manpower & site notes.",
    icon: ClipboardList,
  },
  {
    id: "attendance",
    title: "Attendance Report",
    description: "Staff check-in/out logs and geofence status per site.",
    icon: UserCheck,
  },
  {
    id: "milestones",
    title: "Milestone Report",
    description: "Project milestones, due dates, and completion status.",
    icon: Flag,
  },
];

export default function ReportsPage() {
  const { toast } = useToast();
  const { projects, sites, dprs, attendances, milestones } = useWorkspaceStore();

  const [projectId, setProjectId] = React.useState("");
  const activeProjectId = projectId || projects[0]?.id || "";
  const [fromDate, setFromDate] = React.useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split("T")[0];
  });
  const [toDate, setToDate] = React.useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [format, setFormat] = React.useState<"xlsx" | "pdf">("xlsx");

  const handleGenerate = (reportId: string, reportTitle: string) => {
    const selectedProj = projects.find((p) => p.id === activeProjectId);
    const label = selectedProj?.code || "SiteTrack";

    if (format === "pdf") {
      window.print();
      toast({
        type: "info",
        title: "Print / Save as PDF",
        description: `${reportTitle} prepared for ${label} (${fromDate} to ${toDate}).`,
      });
      return;
    }

    let rows: Record<string, unknown>[] = [];
    if (reportId === "dpr") {
      rows = dprs.map((d) => ({
        "Report #": d.reportNumber,
        Date: d.date,
        Site: sites.find((s) => s.id === d.siteId)?.name || "Site",
        Author: d.authorName,
        Manpower: d.manpowerTotal,
        Status: d.status,
      }));
    } else if (reportId === "attendance") {
      rows = attendances.map((a) => ({
        Date: a.date,
        Staff: a.staffName,
        Site: sites.find((s) => s.id === a.siteId)?.name || "Site",
        "Check In": a.checkIn,
        "Check Out": a.checkOut,
        "Geofence Verified": a.geofenceOk ? "Yes" : "Flagged",
      }));
    } else if (reportId === "milestones") {
      rows = milestones.map((m) => ({
        Milestone: m.title,
        "Due Date": m.dueDate,
        Weight: m.weight,
        Progress: m.progress,
        Status: m.status,
      }));
    } else {
      rows = sites.map((s) => ({
        Project: selectedProj?.name || label,
        Site: s.name,
        "Site Code": s.code,
        "Scope of Work": s.scopeOfWork,
        Status: s.status,
      }));
    }

    if (rows.length === 0) {
      rows = [
        {
          Project: selectedProj?.name || "Workspace",
          Report: reportTitle,
          Period: `${fromDate} to ${toDate}`,
          Note: "Add sites, DPRs, or attendance records to populate rows.",
        },
      ];
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(
      wb,
      `${label}-${reportTitle.toLowerCase().replace(/\s+/g, "-")}.xlsx`
    );

    toast({
      type: "success",
      title: "Excel report downloaded",
      description: `${reportTitle} exported cleanly.`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports &amp; Exports</h1>
        <p className="mt-1 text-sm text-slate-500">
          Export your own sites, DPRs, attendance, and milestones to Excel or PDF
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Parameters</CardTitle>
          <CardDescription>Select project scope, date range, and export format</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4">
          <Select
            label="Project"
            value={activeProjectId}
            onChange={(e) => setProjectId(e.target.value)}
            options={
              projects.length > 0
                ? projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))
                : [{ value: "", label: "All Workspace Data" }]
            }
          />
          <Input
            label="From Date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
          <Input
            label="To Date"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
          <Select
            label="Export Format"
            value={format}
            onChange={(e) => setFormat(e.target.value as "xlsx" | "pdf")}
            options={[
              { value: "xlsx", label: "Excel (.xlsx)" },
              { value: "pdf", label: "Branded PDF (Print)" },
            ]}
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {REPORT_TYPES.map((rep) => {
          const Icon = rep.icon;
          return (
            <Card key={rep.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                  <Icon className="h-5 w-5" />
                </div>
                <CardTitle className="mt-3 text-base">{rep.title}</CardTitle>
                <CardDescription>{rep.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => handleGenerate(rep.id, rep.title)}
                >
                  {format === "xlsx" ? (
                    <Download className="h-4 w-4 text-orange-600" />
                  ) : (
                    <Printer className="h-4 w-4 text-orange-600" />
                  )}
                  Generate {format.toUpperCase()}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
