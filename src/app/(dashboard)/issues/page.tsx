"use client";

import * as React from "react";
import { Plus, Calendar, ArrowRight, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PRIORITY_COLORS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore, type WorkspaceIssue } from "@/lib/workspace-store";

const COLUMNS: Array<{ status: WorkspaceIssue["status"]; label: string }> = [
  { status: "OPEN", label: "Open" },
  { status: "IN_PROGRESS", label: "In Progress" },
  { status: "RESOLVED", label: "Resolved" },
  { status: "CLOSED", label: "Closed" },
];

export default function IssuesPage() {
  const { toast } = useToast();
  const { projects, sites, issues, addIssue, updateIssueStatus } =
    useWorkspaceStore();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [priority, setPriority] =
    React.useState<WorkspaceIssue["priority"]>("MEDIUM");
  const [siteId, setSiteId] = React.useState("");
  const [assigneeName, setAssigneeName] = React.useState("");
  const [dueDate, setDueDate] = React.useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [description, setDescription] = React.useState("");

  const [nowMs] = React.useState(() => Date.now());
  const activeProjectId = projects[0]?.id || "";
  const activeSiteId = siteId || sites[0]?.id || "";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addIssue({
      projectId: activeProjectId,
      siteId: activeSiteId,
      title: title.trim(),
      priority,
      status: "OPEN",
      assigneeName: assigneeName.trim() || "Unassigned",
      dueDate,
      description: description.trim(),
    });
    toast({ type: "success", title: "Issue / RFI logged" });
    setModalOpen(false);
    setTitle("");
    setDescription("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Issues, Risks &amp; RFIs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Log site issues or questions and track them to resolution
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          New Issue
        </Button>
      </div>

      {issues.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No issues or RFIs logged"
          description="Log site issues, material delays, or engineering questions to track them across stages."
          action={{
            label: "Log First Issue",
            onClick: () => setModalOpen(true),
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colIssues = issues.filter((i) => i.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-xl border border-slate-200 bg-slate-100/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-slate-800">
                    {col.label}
                  </h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-sm">
                    {colIssues.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {colIssues.map((issue) => {
                    const site = sites.find((s) => s.id === issue.siteId);
                    const proj = projects.find((p) => p.id === issue.projectId);
                    const ageDays = Math.max(
                      0,
                      Math.floor(
                        (nowMs - new Date(issue.createdAt || nowMs).getTime()) /
                          86400000
                      )
                    );
                    return (
                      <Card key={issue.id} className="shadow-sm">
                        <CardContent className="space-y-2.5 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                PRIORITY_COLORS[issue.priority]
                              }`}
                            >
                              {issue.priority}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                                ageDays > 7
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {ageDays > 7 ? `⚠ Open ${ageDays}d` : `Open ${ageDays}d`}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-900">
                            {issue.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {proj?.name || "Project"}
                            {site ? ` · ${site.name}` : ""}
                          </p>
                          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                            <span>{issue.assigneeName}</span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {formatDate(issue.dueDate)}
                            </span>
                          </div>
                          {col.status !== "CLOSED" && (
                            <button
                              type="button"
                              onClick={() => {
                                const order: WorkspaceIssue["status"][] = [
                                  "OPEN",
                                  "IN_PROGRESS",
                                  "RESOLVED",
                                  "CLOSED",
                                ];
                                const next = order[order.indexOf(col.status) + 1];
                                if (next) updateIssueStatus(issue.id, next);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline"
                            >
                              Advance stage <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Site Issue / RFI</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 p-6">
            <Input
              label="Issue Title *"
              placeholder="Describe the issue briefly"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as WorkspaceIssue["priority"])
                }
                options={[
                  { value: "LOW", label: "Low" },
                  { value: "MEDIUM", label: "Medium" },
                  { value: "HIGH", label: "High" },
                  { value: "CRITICAL", label: "Critical" },
                ]}
              />
              <Select
                label="Site"
                value={activeSiteId}
                onChange={(e) => setSiteId(e.target.value)}
                options={
                  sites.length > 0
                    ? sites.map((s) => ({ value: s.id, label: s.name }))
                    : [{ value: "", label: "General" }]
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Assigned To"
                placeholder="Staff name"
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
              />
              <Input
                label="Due Date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <Textarea
              label="Description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <DialogFooter className="p-0 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Issue</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
