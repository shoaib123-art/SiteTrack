"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Plus,
  FileSpreadsheet,
  Users,
  ExternalLink,
  Navigation,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils";
import { useWorkspaceStore } from "@/lib/workspace-store";

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const { toast } = useToast();
  const { projects, sites, staff, dprs, addSite, deleteSite } = useWorkspaceStore();

  const project = projects.find((p) => p.id === projectId);
  const projectSites = sites.filter((s) => s.projectId === projectId);
  const projectStaff = staff.filter((m) => m.projectId === projectId);

  const [siteModalOpen, setSiteModalOpen] = React.useState(false);
  const [siteName, setSiteName] = React.useState("");
  const [siteCode, setSiteCode] = React.useState("");
  const [siteDistrict, setSiteDistrict] = React.useState("");
  const [siteScope, setSiteScope] = React.useState("");
  const [siteAddress, setSiteAddress] = React.useState("");
  const [siteLat, setSiteLat] = React.useState("33.6844");
  const [siteLng, setSiteLng] = React.useState("73.0479");
  const [siteRadius, setSiteRadius] = React.useState("100");
  const [contactPerson, setContactPerson] = React.useState("");

  const handleUseMyLocation = () => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSiteLat(pos.coords.latitude.toFixed(5));
        setSiteLng(pos.coords.longitude.toFixed(5));
        toast({ type: "success", title: "GPS coordinates updated" });
      },
      () => {
        toast({ type: "warning", title: "Could not read device GPS" });
      }
    );
  };

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim() || !siteScope.trim()) {
      toast({
        type: "error",
        title: "Site Name and Scope of Work are required",
      });
      return;
    }

    const finalCode = siteCode.trim() || `SITE-${projectSites.length + 1}`;
    const created = addSite({
      projectId,
      name: siteName.trim(),
      code: finalCode,
      district: siteDistrict.trim() || undefined,
      scopeOfWork: siteScope.trim(),
      address: siteAddress.trim(),
      latitude: parseFloat(siteLat) || 0,
      longitude: parseFloat(siteLng) || 0,
      geofenceRadius: parseFloat(siteRadius) || 100,
      contactPerson: contactPerson.trim(),
      status: "ACTIVE",
    });

    await fetch(`/api/projects/${projectId}/sites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: created.name,
        code: created.code,
        address: created.address || undefined,
        latitude: created.latitude,
        longitude: created.longitude,
        geofenceRadius: created.geofenceRadius,
        scopeDescription: created.scopeOfWork,
        contactPerson: created.contactPerson || undefined,
      }),
    }).catch(() => undefined);

    toast({
      type: "success",
      title: "Site added",
      description: `"${created.name}" with its scope of work has been saved.`,
    });

    setSiteModalOpen(false);
    setSiteName("");
    setSiteCode("");
    setSiteDistrict("");
    setSiteScope("");
    setSiteAddress("");
    setContactPerson("");
  };

  if (!project) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Project not found</h1>
        <p className="text-sm text-slate-500">
          Select one of your projects or create a new project first.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/projects">
            <Button variant="outline">Back to Projects</Button>
          </Link>
          <Link href="/projects/new">
            <Button>Add Project</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/projects">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-orange-50 px-2 py-0.5 font-mono text-xs font-semibold text-orange-700">
                {project.code}
              </span>
              <Badge variant="default">{project.status}</Badge>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {project.name}
            </h1>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/boq">
            <Button variant="outline" size="sm">
              <FileSpreadsheet className="h-4 w-4 text-orange-600" />
              Import BOQ
            </Button>
          </Link>
          <Button size="sm" onClick={() => setSiteModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Site &amp; Scope
          </Button>
        </div>
      </div>

      <Tabs defaultValue="sites">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="sites">Sites ({projectSites.length})</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="team">Staff ({projectStaff.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="sites" className="space-y-4">
          {projectSites.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <MapPin className="mx-auto h-9 w-9 text-orange-500" />
                <h3 className="font-semibold text-slate-900">No sites added yet</h3>
                <p className="mx-auto max-w-md text-sm text-slate-500">
                  Add your own site name and scope of work so site staff can submit Daily Reports and Attendance.
                </p>
                <Button onClick={() => setSiteModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Add Site &amp; Scope of Work
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {projectSites.map((site) => {
                const siteDprs = dprs.filter((d) => d.siteId === site.id);
                return (
                  <Card key={site.id} className="hover:border-orange-300 transition-colors">
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
                            {site.code}
                          </span>
                          <h3 className="mt-1 font-semibold text-slate-900">
                            {site.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteSite(site.id)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Remove site"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                        <p className="font-semibold text-slate-800">Scope of Work:</p>
                        <p className="mt-1 line-clamp-3">{site.scopeOfWork}</p>
                      </div>

                      <div className="space-y-1 text-xs text-slate-500">
                        {site.address && <p>{site.address}</p>}
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-orange-600" />
                          Geofence: {site.geofenceRadius} m · {siteDprs.length} DPR(s)
                        </p>
                      </div>

                      <Link
                        href={`/projects/${projectId}/sites/${site.id}`}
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
        </TabsContent>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">Contract Value</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {project.contractValue
                    ? formatCurrency(project.contractValue, project.currency)
                    : "Not specified"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">Physical Progress</p>
                <p className="mt-1 text-xl font-bold text-orange-600">
                  {project.physicalProgress}%
                </p>
                <ProgressBar
                  value={project.physicalProgress}
                  showValue={false}
                  size="sm"
                  className="mt-2"
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">Total Sites</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {projectSites.length}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Project Scope of Work</CardTitle>
              <CardDescription>
                Client: {project.client || "Not specified"} · Location:{" "}
                {project.location || "Not specified"}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-slate-700">
              {project.scopeOfWork || "No overall scope description entered."}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Assigned Staff Members</CardTitle>
                <CardDescription>Staff linked to this project</CardDescription>
              </div>
              <Link href="/staff">
                <Button variant="outline" size="sm">
                  <Users className="h-4 w-4 text-orange-600" />
                  Manage Staff
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {projectStaff.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No staff assigned to this project yet. Add members from the Staff page.
                </p>
              ) : (
                <div className="space-y-2">
                  {projectStaff.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{member.name}</p>
                        <p className="text-xs text-slate-500">{member.designation}</p>
                      </div>
                      <Badge variant="outline">{member.organisationType}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Site Modal */}
      <Dialog open={siteModalOpen} onOpenChange={setSiteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Site with Scope of Work</DialogTitle>
            <DialogDescription>
              Enter your site name and describe the work to be performed at this site.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSite} className="space-y-4 p-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Site Name *"
                placeholder="e.g. Site A - Main Block"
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
                label="District / Area"
                placeholder="Optional"
                value={siteDistrict}
                onChange={(e) => setSiteDistrict(e.target.value)}
              />
            </div>

            <Textarea
              label="Scope of Work *"
              rows={3}
              placeholder="e.g. Foundation excavation, PCC, RCC frame, brickwork, plastering, and MEP..."
              value={siteScope}
              onChange={(e) => setSiteScope(e.target.value)}
              required
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Site Address / Area"
                placeholder="Optional address"
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
              />
              <Input
                label="Site In-charge / Contact"
                placeholder="Optional contact name"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
              />
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  Location &amp; Geofence (Optional)
                </span>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline"
                >
                  <Navigation className="h-3 w-3" />
                  Use My Current GPS
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="Latitude"
                  type="number"
                  step="0.00001"
                  value={siteLat}
                  onChange={(e) => setSiteLat(e.target.value)}
                />
                <Input
                  label="Longitude"
                  type="number"
                  step="0.00001"
                  value={siteLng}
                  onChange={(e) => setSiteLng(e.target.value)}
                />
                <Input
                  label="Radius (m)"
                  type="number"
                  value={siteRadius}
                  onChange={(e) => setSiteRadius(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="p-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSiteModalOpen(false)}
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
