"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, MapPin, Plus, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspaceStore, type WorkspacePhoto } from "@/lib/workspace-store";
import { loadActiveDprDraft } from "@/lib/offline-db";

export default function PhotosPage() {
  const router = useRouter();
  const { photos, sites, dprDraft } = useWorkspaceStore();

  const [siteFilter, setSiteFilter] = React.useState("ALL");
  const [stageFilter, setStageFilter] = React.useState("ALL");
  const [draftPhotos, setDraftPhotos] = React.useState<WorkspacePhoto[]>([]);

  React.useEffect(() => {
    let active = true;
    loadActiveDprDraft()
      .then((idb) => {
        if (!active) return;
        const raw = idb || dprDraft;
        const list =
          raw && Array.isArray((raw as Record<string, unknown>).photos)
            ? ((raw as Record<string, unknown>).photos as WorkspacePhoto[])
            : [];
        setDraftPhotos(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [dprDraft]);

  const filtered = photos.filter((p) => {
    const matchSite = siteFilter === "ALL" || p.siteId === siteFilter;
    const matchStage = stageFilter === "ALL" || p.stage === stageFilter;
    return matchSite && matchStage;
  });

  const filteredDraft = draftPhotos.filter((p) => {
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
            {draftPhotos.length > 0 ? `Resume Visit (${draftPhotos.length} photos)` : "Add Photos in DPR"}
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

      {/* In-progress visit photos saved on phone before Submit DPR */}
      {filteredDraft.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-orange-300 bg-orange-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-600" />
              <h2 className="text-sm font-bold text-orange-950">
                In-Progress Site Visit ({filteredDraft.length} photo(s) waiting for Submit DPR)
              </h2>
            </div>
            <Link href="/dprs/new">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Resume &amp; Submit DPR
              </Button>
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDraft.map((photo) => {
              const site = sites.find((s) => s.id === photo.siteId);
              const validSrc =
                typeof photo.url === "string" &&
                (photo.url.startsWith("data:") || photo.url.startsWith("http"));
              return (
                <Card key={photo.id} className="overflow-hidden border-orange-200">
                  <div className="relative flex h-44 items-center justify-center bg-slate-100">
                    {validSrc ? (
                      <img
                        src={photo.url}
                        alt={photo.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Camera className="h-10 w-10 text-slate-400" />
                    )}
                    <Badge variant="warning" className="absolute left-2 top-2">
                      Draft Visit
                    </Badge>
                    {photo.stage && (
                      <Badge variant="default" className="absolute right-2 top-2">
                        {photo.stage}
                      </Badge>
                    )}
                  </div>
                  <CardContent className="space-y-1 p-3 text-xs">
                    <p className="truncate font-semibold text-slate-900">
                      {photo.workItemLabel || photo.name}
                    </p>
                    <p className="text-slate-600">{site?.name || "Current Visit"}</p>
                    <div className="flex items-center justify-between text-slate-500">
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
        </div>
      )}

      {filtered.length === 0 && filteredDraft.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No site photos captured yet"
          description="Photos attached inside Daily Reports appear here automatically with GPS coordinates, work item tags, and Before/During/After stages."
          action={{
            label: "Open New DPR",
            onClick: () => router.push("/dprs/new"),
          }}
        />
      ) : filtered.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((photo) => {
            const site = sites.find((s) => s.id === photo.siteId);
            const validSrc =
              typeof photo.url === "string" &&
              (photo.url.startsWith("data:") || photo.url.startsWith("http"));
            return (
              <Card key={photo.id} className="overflow-hidden">
                <div className="relative flex h-48 items-center justify-center bg-slate-100">
                  {validSrc ? (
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
                  <p className="truncate font-semibold text-slate-900">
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
      ) : null}
    </div>
  );
}
