"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  MapPin,
  Calendar,
  FolderKanban,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PROJECT_STATUS_COLORS } from "@/lib/constants";
import { useWorkspaceStore } from "@/lib/workspace-store";

export default function ProjectsPage() {
  const router = useRouter();
  const { projects, sites } = useWorkspaceStore();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");

  const filtered = React.useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.code.toLowerCase().includes(search.toLowerCase()) ||
        p.client.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            Add your own construction projects and manage their sites
          </p>
        </div>
        <Link href="/projects/new">
          <Button>
            <Plus className="h-4 w-4" />
            Add Project
          </Button>
        </Link>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search by project name, code, or client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "PLANNING", label: "Planning" },
              { value: "ACTIVE", label: "Active" },
              { value: "ON_HOLD", label: "On Hold" },
              { value: "COMPLETED", label: "Completed" },
            ]}
          />
        </CardContent>
      </Card>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Click Add Project to enter your project name, code, and scope of work."
          action={{
            label: "Add Your First Project",
            onClick: () => router.push("/projects/new"),
          }}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filtered.map((project) => {
            const projectSitesCount = sites.filter(
              (s) => s.projectId === project.id
            ).length;
            return (
              <Card
                key={project.id}
                className="group transition-all hover:border-orange-300 hover:shadow-md"
              >
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-orange-50 px-2 py-0.5 font-mono text-xs font-semibold text-orange-700">
                          {project.code}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            PROJECT_STATUS_COLORS[project.status] ||
                            "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {project.status}
                        </span>
                      </div>
                      <Link
                        href={`/projects/${project.id}`}
                        className="mt-2 inline-flex items-center gap-1 text-lg font-semibold text-slate-900 group-hover:text-orange-600"
                      >
                        {project.name}
                        <ArrowUpRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                      {project.client && (
                        <p className="text-sm text-slate-500">{project.client}</p>
                      )}
                    </div>
                  </div>

                  {project.scopeOfWork && (
                    <p className="line-clamp-2 text-xs text-slate-600">
                      <strong>Scope:</strong> {project.scopeOfWork}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Contract Value</p>
                      <p className="font-semibold text-slate-900">
                        {project.contractValue
                          ? formatCurrency(project.contractValue, project.currency)
                          : "Not set"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Sites Added</p>
                      <p className="inline-flex items-center gap-1 font-semibold text-slate-900">
                        <MapPin className="h-3.5 w-3.5 text-orange-600" />
                        {projectSitesCount} Site{projectSitesCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <ProgressBar
                    value={project.physicalProgress}
                    label="Physical Progress"
                    color="orange"
                  />

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(project.startDate)} – {formatDate(project.endDate)}
                    </span>
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-medium text-orange-600 hover:underline"
                    >
                      Open Project →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
