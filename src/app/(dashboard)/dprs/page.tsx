"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, AlertTriangle, CheckCircle2, Clock, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DPR_STATUS_COLORS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { useRouter } from "next/navigation";

export default function DPRsPage() {
  const router = useRouter();
  const { projects, sites, dprs } = useWorkspaceStore();
  const [projectFilter, setProjectFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Daily Progress Reports (DPR)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Simple daily reporting for your sites, manpower, and photos
          </p>
        </div>
        <Link href="/dprs/new">
          <Button>
            <Plus className="h-4 w-4" />
            Create DPR
          </Button>
        </Link>
      </div>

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
          description="Select one of your sites and submit your first Daily Progress Report."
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
                  <TableHead>Submitted By</TableHead>
                  <TableHead className="text-right">Manpower</TableHead>
                  <TableHead className="text-right">Photos</TableHead>
                  <TableHead>Status</TableHead>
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
                      <TableCell className="text-right">{dpr.manpowerTotal}</TableCell>
                      <TableCell className="text-right">{dpr.photosCount}</TableCell>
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
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
