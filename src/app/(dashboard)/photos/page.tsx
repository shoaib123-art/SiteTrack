"use client";

import * as React from "react";
import Link from "next/link";
import { Camera, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { useRouter } from "next/navigation";

export default function PhotosPage() {
  const router = useRouter();
  const { photos, sites } = useWorkspaceStore();

  const [siteFilter, setSiteFilter] = React.useState("ALL");
  const [stageFilter, setStageFilter] = React.useState("ALL");

  const filtered = photos.filter((p) => {
    const matchSite = siteFilter === "ALL" || p.siteId === siteFilter;
    const matchStage = stageFilter === "ALL" || p.stage === stageFilter;
    return matchSite && matchStage;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Site Photos</h1>
          <p className="mt-1 text-sm text-slate-500">
            GPS-stamped, compressed site evidence tagged by work item and stage
          </p>
        </div>
        <Link href="/dprs/new">
          <Button>
            <Plus className="h-4 w-4" />
            Add Photos in DPR
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
          <Select
            label="Filter by Site"
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Sites" },
              ...sites.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <Select
            label="Work Stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Stages" },
              { value: "BEFORE", label: "Before" },
              { value: "DURING", label: "During" },
              { value: "AFTER", label: "After" },
            ]}
          />
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No site photos captured yet"
          description="Photos attached inside Daily Reports appear here automatically with GPS coordinates, work item tags, and Before/During/After stages."
          action={{
            label: "Open New DPR",
            onClick: () => router.push("/dprs/new"),
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((photo) => {
            const site = sites.find((s) => s.id === photo.siteId);
            return (
              <Card key={photo.id} className="overflow-hidden">
                <div className="relative flex h-48 items-center justify-center bg-slate-100">
                  {photo.url && photo.url.startsWith("data:") || photo.url.startsWith("http") ? (
                    <img
                      src={photo.url}
                      alt={photo.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera className="h-10 w-10 text-slate-400" />
                  )}
                  {photo.stage && (
                    <Badge
                      variant="default"
                      className="absolute right-2 top-2 shadow-sm"
                    >
                      {photo.stage}
                    </Badge>
                  )}
                </div>
                <CardContent className="space-y-1.5 p-4 text-xs">
                  <p className="font-semibold text-slate-900 truncate">
                    {photo.workItemLabel || photo.name}
                  </p>
                  <p className="text-slate-600">{site?.name || "Site"}</p>
                  <div className="flex items-center justify-between pt-1 text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-orange-600" />
                      {photo.gps}
                    </span>
                    <span>
                      {photo.sizeKb} KB · {photo.takenAt}
                    </span>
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
