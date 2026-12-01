"use client";

import * as React from "react";
import { Plus, Flag, Calendar, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore, type WorkspaceMilestone } from "@/lib/workspace-store";

export default function MilestonesPage() {
  const { toast } = useToast();
  const { projects, milestones, addMilestone } = useWorkspaceStore();

  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [modalOpen, setModalOpen] = React.useState(false);

  const [projectId, setProjectId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [dueDate, setDueDate] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [weight, setWeight] = React.useState("10");

  const activeProjectId = projectId || projects[0]?.id || "";

  const filtered = milestones.filter(
    (m) => statusFilter === "ALL" || m.status === statusFilter
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const isPast = new Date(dueDate) < new Date();
    const status: WorkspaceMilestone["status"] = isPast ? "OVERDUE" : "PENDING";

    addMilestone({
      projectId: activeProjectId,
      title: title.trim(),
      dueDate,
      weight: parseFloat(weight) || 10,
      progress: 0,
      status,
    });

    toast({ type: "success", title: "Milestone added" });
    setModalOpen(false);
    setTitle("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Milestones</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track key project deliverables and due dates
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-44">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: "ALL", label: "All Milestones" },
                { value: "COMPLETED", label: "Completed" },
                { value: "IN_PROGRESS", label: "In Progress" },
                { value: "OVERDUE", label: "Overdue" },
                { value: "PENDING", label: "Pending" },
              ]}
            />
          </div>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Milestone
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No milestones added yet"
          description="Add target milestones for your project to track due dates and completion."
          action={{
            label: "Add Milestone",
            onClick: () => setModalOpen(true),
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((m) => {
            const proj = projects.find((p) => p.id === m.projectId);
            return (
              <Card
                key={m.id}
                className={
                  m.status === "OVERDUE"
                    ? "border-red-300 bg-red-50/40"
                    : undefined
                }
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {m.status === "COMPLETED" ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                      ) : m.status === "OVERDUE" ? (
                        <AlertCircle className="mt-0.5 h-5 w-5 text-red-600" />
                      ) : (
                        <Flag className="mt-0.5 h-5 w-5 text-orange-600" />
                      )}
                      <div>
                        <h3 className="font-semibold text-slate-900">{m.title}</h3>
                        <p className="text-xs text-slate-500">
                          {proj?.name || "Project"}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        m.status === "COMPLETED"
                          ? "success"
                          : m.status === "OVERDUE"
                            ? "destructive"
                            : "default"
                      }
                    >
                      {m.status}
                    </Badge>
                  </div>

                  <ProgressBar
                    value={m.progress}
                    label="Progress"
                    color={
                      m.status === "COMPLETED"
                        ? "green"
                        : m.status === "OVERDUE"
                          ? "red"
                          : "orange"
                    }
                  />

                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Due: {formatDate(m.dueDate)}
                    </span>
                    <span className="font-semibold">Weight: {m.weight}%</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Project Milestone</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4 p-6">
            <Select
              label="Project"
              value={activeProjectId}
              onChange={(e) => setProjectId(e.target.value)}
              options={
                projects.length > 0
                  ? projects.map((p) => ({ value: p.id, label: p.name }))
                  : [{ value: "", label: "General Project" }]
              }
            />
            <Input
              label="Milestone Title *"
              placeholder="e.g. Foundation Work Complete"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Due Date *"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
              <Input
                label="Weightage (%)"
                type="number"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <Textarea label="Notes" rows={2} placeholder="Optional criteria" />
            <DialogFooter className="p-0 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Milestone</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
