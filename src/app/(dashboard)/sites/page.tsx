"use client";

import * as React from "react";
import Link from "next/link";
import { MapPin, Plus, Trash2, ExternalLink, Navigation } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { flushWorkspaceSync } from "@/lib/cloud-sync";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_SITE_TRADES,
  DEFAULT_SITE_EQUIPMENT,
  TRADES,
  EQUIPMENT_TYPES,
} from "@/lib/constants";

export default function SitesPage() {
  const { toast } = useToast();
  const { projects, sites, dprs, addProject, addSite, deleteSite } =
    useWorkspaceStore();

  const [search, setSearch] = React.useState("");
  const [modalOpen, setModalOpen] = React.useState(false);

  const [selectedProjectId, setSelectedProjectId] = React.useState("");
  const activeProjectId = selectedProjectId || projects[0]?.id || "";
  const [quickProjectName, setQuickProjectName] = React.useState("");
  const [siteName, setSiteName] = React.useState("");
  const [siteCode, setSiteCode] = React.useState("");
  const [district, setDistrict] = React.useState("");
  const [plannedPercent, setPlannedPercent] = React.useState("0");
  const [scopeOfWork, setScopeOfWork] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [latitude, setLatitude] = React.useState("33.6844");
  const [longitude, setLongitude] = React.useState("73.0479");
  const [geofenceRadius, setGeofenceRadius] = React.useState("100");
  const [siteTrades, setSiteTrades] = React.useState<string[]>(DEFAULT_SITE_TRADES);
  const [siteEquipment, setSiteEquipment] = React.useState<string[]>(
    DEFAULT_SITE_EQUIPMENT
  );

  const todayStr = new Date().toISOString().split("T")[0];

  const filtered = sites.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.scopeOfWork.toLowerCase().includes(search.toLowerCase())
  );

  const handleUseMyLocation = () => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        toast({ type: "success", title: "GPS coordinates updated" });
      },
      () => {
        toast({ type: "warning", title: "Could not read GPS from device" });
      }
    );
  };

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim() || !scopeOfWork.trim()) {
      toast({
        type: "error",
        title: "Site Name and Scope of Work are required",
      });
      return;
    }

    let targetProjectId = activeProjectId;
    if (!targetProjectId) {
      const pName = quickProjectName.trim() || "Main Project";
      const createdProj = addProject({
        name: pName,
        code: `PRJ-${Date.now().toString().slice(-3)}`,
        client: "",
        contractValue: 0,
        currency: "PKR",
        status: "ACTIVE",
        startDate: todayStr,
        endDate: todayStr,
        location: address.trim(),
        scopeOfWork: scopeOfWork.trim(),
      });
      targetProjectId = createdProj.id;
    }

    const created = addSite({
      projectId: targetProjectId,
      name: siteName.trim(),
      code: siteCode.trim() || `SITE-${sites.length + 1}`,
      district: district.trim() || undefined,
      plannedPercent: parseFloat(plannedPercent) || 0,
      scopeOfWork: scopeOfWork.trim(),
      address: address.trim(),
      latitude: parseFloat(latitude) || 0,
      longitude: parseFloat(longitude) || 0,
      geofenceRadius: parseFloat(geofenceRadius) || 100,
      trades: siteTrades,
      equipmentList: siteEquipment,
      contactPerson: "",
      status: "ACTIVE",
    });

    void flushWorkspaceSync();

    toast({
      type: "success",
      title: "Site added",
      description: `"${created.name}" has been added with its scope of work.`,
    });

    setModalOpen(false);
    setSiteName("");
    setSiteCode("");
    setDistrict("");
    setPlannedPercent("0");
    setScopeOfWork("");
    setAddress("");
    setQuickProjectName("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Sites &amp; Scope of Work
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Every user adds their own sites, scope of work, and geofence boundary
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-64">
            <Input
              placeholder="Search site or scope..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Site
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No sites added yet"
          description="Add your own site name and scope of work to start tracking daily reports and attendance."
          action={{
            label: "Add Your First Site",
            onClick: () => setModalOpen(true),
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((site) => {
            const project = projects.find((p) => p.id === site.projectId);
            const hasTodayDpr = dprs.some(
              (d) => d.siteId === site.id && d.date === todayStr
            );
            return (
              <Card
                key={site.id}
                className="hover:border-orange-300 transition-colors"
              >
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-orange-700">
                        {site.code}
                      </span>
                      <h3 className="mt-1 font-semibold text-slate-900">
                        {site.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {project?.name || "Project"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant={hasTodayDpr ? "success" : "warning"}>
                        {hasTodayDpr ? "DPR Today" : "DPR Pending"}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => deleteSite(site.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Delete site"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <p className="font-semibold text-slate-800">Scope of Work:</p>
                    <p className="mt-1 line-clamp-3">{site.scopeOfWork}</p>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1">
                    {site.address && <p>{site.address}</p>}
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-orange-600" />
                      Geofence: {site.geofenceRadius} m ({site.latitude.toFixed(4)},{" "}
                      {site.longitude.toFixed(4)})
                    </p>
                  </div>

                  <Link
                    href={`/projects/${site.projectId}/sites/${site.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-orange-600 hover:underline"
                  >
                    Open Site Console
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Site</DialogTitle>
            <DialogDescription>
              Enter your site name and its scope of work.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSite} className="space-y-4 p-6">
            {projects.length > 0 ? (
              <Select
                label="Project *"
                value={activeProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                options={projects.map((p) => ({
                  value: p.id,
                  label: `${p.code} · ${p.name}`,
                }))}
              />
            ) : (
              <Input
                label="Project Name *"
                placeholder="e.g. Main Construction Project"
                value={quickProjectName}
                onChange={(e) => setQuickProjectName(e.target.value)}
                required
              />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Site Name *"
                placeholder="e.g. Block A / Zone 1"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                required
              />
              <Input
                label="Site Code"
                placeholder="e.g. S-01 (auto if blank)"
                value={siteCode}
                onChange={(e) => setSiteCode(e.target.value)}
              />
              <Input
                label="District / Zone"
                placeholder="Optional district for grouping"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
              <Input
                label="Planned Progress %"
                type="number"
                min={0}
                max={100}
                value={plannedPercent}
                onChange={(e) => setPlannedPercent(e.target.value)}
              />
            </div>

            <Textarea
              label="Scope of Work *"
              rows={3}
              placeholder="Describe the exact work scope for this site..."
              value={scopeOfWork}
              onChange={(e) => setScopeOfWork(e.target.value)}
              required
            />

            <Input
              label="Address / Location"
              placeholder="Optional site address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  Geofence &amp; GPS (Optional)
                </span>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline"
                >
                  <Navigation className="h-3 w-3" />
                  Use My Location
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="Lat"
                  type="number"
                  step="0.00001"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                />
                <Input
                  label="Lng"
                  type="number"
                  step="0.00001"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                />
                <Input
                  label="Radius (m)"
                  type="number"
                  value={geofenceRadius}
                  onChange={(e) => setGeofenceRadius(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Trades Used on This Site (only these appear in DPR)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TRADES.slice(0, 10).map((t) => {
                    const active = siteTrades.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          setSiteTrades((prev) =>
                            prev.includes(t)
                              ? prev.filter((x) => x !== t)
                              : [...prev, t]
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          active
                            ? "bg-orange-600 text-white"
                            : "border border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Equipment on This Site (only these appear in DPR)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {EQUIPMENT_TYPES.slice(0, 10).map((eq) => {
                    const active = siteEquipment.includes(eq);
                    return (
                      <button
                        key={eq}
                        type="button"
                        onClick={() =>
                          setSiteEquipment((prev) =>
                            prev.includes(eq)
                              ? prev.filter((x) => x !== eq)
                              : [...prev, eq]
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          active
                            ? "bg-orange-600 text-white"
                            : "border border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {eq}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <DialogFooter className="p-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Site</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
