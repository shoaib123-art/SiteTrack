"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  UserCheck,
  Camera,
  CheckCircle2,
  Plus,
  Compass,
  Clock,
  AlertTriangle,
  Package,
  Printer,
  Wrench,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { DEFAULT_SITE_EQUIPMENT, DEFAULT_SITE_TRADES, TRADES, EQUIPMENT_TYPES } from "@/lib/constants";
import { useToast } from "@/components/ui/toast";
import { isRenderableImageUrl } from "@/lib/utils";

export default function SiteDetailPage() {
  const params = useParams<{ projectId: string; siteId: string }>();
  const { toast } = useToast();
  const { sites, dprs, photos, issues, attendances, updateSite } =
    useWorkspaceStore();
  const [newTrade, setNewTrade] = React.useState("");
  const [newEquip, setNewEquip] = React.useState("");

  const site = sites.find((s) => s.id === params.siteId);
  const siteDprs = dprs
    .filter((d) => d.siteId === params.siteId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const sitePhotos = photos.filter((p) => p.siteId === params.siteId);
  const siteIssues = issues.filter((i) => i.siteId === params.siteId);
  const siteAttendances = attendances.filter((a) => a.siteId === params.siteId);

  // Chronological "Whole Story" Timeline combining DPRs, materials, instructions, issues & photos
  const timelineEvents = React.useMemo(() => {
    const events: Array<{
      id: string;
      date: string;
      kind: string;
      title: string;
      detail: string;
      tone: "orange" | "green" | "red";
    }> = [];

    for (const d of siteDprs) {
      events.push({
        id: `tl-dpr-${d.id}`,
        date: d.date,
        kind: `DPR #${d.reportNumber}`,
        title: `${d.authorName} (${d.weather}${d.workStopped ? ` · Work stopped ${d.hoursLost}h` : ""})`,
        detail: `${d.manpowerTotal} workers · ${d.workEntries?.length || 0} BOQ work item(s) · ${d.photosCount} photo(s)`,
        tone: d.workStopped ? "red" : "green",
      });
      for (const m of d.materialsReceived || []) {
        events.push({
          id: `tl-mat-${d.id}-${m.item}`,
          date: d.date,
          kind: "Material",
          title: `${m.item}: ${m.quantity} ${m.unit}`,
          detail: m.challanPhotoName ? `Challan: ${m.challanPhotoName}` : "Delivered to site",
          tone: "orange",
        });
      }
      if (d.instructions) {
        events.push({
          id: `tl-inst-${d.id}`,
          date: d.date,
          kind: "Instruction",
          title: "Site Instruction Logged",
          detail: d.instructions,
          tone: "orange",
        });
      }
    }

    for (const iss of siteIssues) {
      events.push({
        id: `tl-iss-${iss.id}`,
        date: iss.createdAt.slice(0, 10),
        kind: `Issue (${iss.status})`,
        title: iss.title,
        detail: iss.description || `Priority: ${iss.priority}`,
        tone: iss.status === "RESOLVED" || iss.status === "CLOSED" ? "green" : "red",
      });
    }

    return events.sort((a, b) => b.date.localeCompare(a.date));
  }, [siteDprs, siteIssues]);

  if (!site) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Site not found</h1>
        <p className="text-sm text-slate-500">
          Add a site from the Sites page to view its console.
        </p>
        <Link href="/sites">
          <Button>Go to Sites</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href={`/projects/${params.projectId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-orange-50 px-2 py-0.5 font-mono text-xs font-semibold text-orange-700">
                {site.code}
              </span>
              {site.district && <Badge variant="outline">{site.district}</Badge>}
              <Badge variant="success">{site.status}</Badge>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{site.name}</h1>
            <p className="flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 text-orange-600" />
              {site.latitude.toFixed(4)}°, {site.longitude.toFixed(4)}° · Geofence Radius:{" "}
              {site.geofenceRadius}m
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 text-orange-600" />
            Export Site PDF
          </Button>
          <Link href={`/dprs/new?siteId=${params.siteId}`}>
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New DPR
            </Button>
          </Link>
        </div>
      </div>

      <Card className="border-orange-200 bg-orange-50/40">
        <CardContent className="p-4 text-sm">
          <p className="font-semibold text-slate-900">Site Scope of Work</p>
          <p className="mt-1 text-slate-700">{site.scopeOfWork}</p>
        </CardContent>
      </Card>

      <Tabs defaultValue="timeline">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="timeline">
            Whole Story Timeline ({timelineEvents.length})
          </TabsTrigger>
          <TabsTrigger value="dprs">DPRs ({siteDprs.length})</TabsTrigger>
          <TabsTrigger value="photos">Photos ({sitePhotos.length})</TabsTrigger>
          <TabsTrigger value="attendance">
            Attendance ({siteAttendances.length})
          </TabsTrigger>
          <TabsTrigger value="map">Geofence Map</TabsTrigger>
          <TabsTrigger value="settings">Trades &amp; Equipment</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-3">
          {timelineEvents.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-slate-500">
                No site events yet. Submit a DPR to begin recording the chronological story for this site.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="h-5 w-5 text-orange-600" />
                  Chronological Site Timeline (Evidence &amp; History)
                </CardTitle>
                <CardDescription>
                  Combines DPRs, materials, instructions, and issues in chronological order
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {timelineEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="mt-0.5 shrink-0">
                      {ev.tone === "green" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : ev.tone === "red" ? (
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                      ) : (
                        <Package className="h-4 w-4 text-orange-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline">{ev.kind}</Badge>
                        <span className="text-xs text-slate-500">{ev.date}</span>
                      </div>
                      <p className="mt-1 font-semibold text-slate-900 text-sm">
                        {ev.title}
                      </p>
                      <p className="text-xs text-slate-600">{ev.detail}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="dprs">
          <Card>
            <CardContent className="p-6">
              {siteDprs.length === 0 ? (
                <p className="text-sm text-slate-500">No DPRs submitted yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report #</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Author</TableHead>
                      <TableHead>Weather</TableHead>
                      <TableHead>Sync</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {siteDprs.map((dpr) => (
                      <TableRow key={dpr.id}>
                        <TableCell className="font-mono">#{dpr.reportNumber}</TableCell>
                        <TableCell>{dpr.date}</TableCell>
                        <TableCell>{dpr.authorName}</TableCell>
                        <TableCell>{dpr.weather}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              dpr.syncStatus === "SYNCED" ? "success" : "warning"
                            }
                          >
                            {dpr.syncStatus === "SYNCED" ? "Synced" : "Saved on phone"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="default">{dpr.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="photos">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sitePhotos.length === 0 ? (
              <Card className="col-span-full">
                <CardContent className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
                  <Camera className="h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm">
                    Photos attached in Daily Progress Reports for this site will appear here.
                  </p>
                </CardContent>
              </Card>
            ) : (
              sitePhotos.map((ph) => (
                <Card key={ph.id} className="overflow-hidden">
                  <div className="flex h-44 items-center justify-center bg-slate-100">
                    {isRenderableImageUrl(ph.url) ? (
                      <img
                        src={ph.url}
                        alt={ph.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Camera className="h-8 w-8 text-slate-400" />
                    )}
                  </div>
                  <CardContent className="p-3 text-xs">
                    <p className="font-semibold text-slate-900">
                      {ph.stage || "SITE"} · {ph.workItemLabel || ph.name}
                    </p>
                    <p className="text-slate-500">
                      {ph.gps} · {ph.takenAt}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardContent className="p-6">
              {siteAttendances.length === 0 ? (
                <p className="text-sm text-slate-500">No attendance records yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff Member</TableHead>
                      <TableHead>Check In</TableHead>
                      <TableHead>Geofence</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {siteAttendances.map((att) => (
                      <TableRow key={att.id}>
                        <TableCell className="font-medium">{att.staffName}</TableCell>
                        <TableCell>{att.checkIn}</TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <UserCheck className="h-4 w-4" />
                            {att.geofenceOk ? "Verified" : "Flagged"}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="map">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Compass className="h-5 w-5 text-orange-600" />
                Geofence &amp; Location Map
              </CardTitle>
              <CardDescription>
                GPS Center: {site.latitude.toFixed(4)}, {site.longitude.toFixed(4)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-orange-300 bg-orange-50/60 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-orange-500 bg-orange-100/70">
                  <MapPin className="h-7 w-7 text-orange-700" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  Active Geofence Perimeter ({site.geofenceRadius}m)
                </p>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${site.latitude}&mlon=${site.longitude}#map=16/${site.latitude}/${site.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 text-xs font-medium text-orange-600 hover:underline"
                >
                  Open in OpenStreetMap →
                </a>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-orange-600" />
                  Site Manpower Trades
                </CardTitle>
                <CardDescription>
                  Only these trades appear in DPRs for {site.name}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(
                    new Set([
                      ...(site.trades || DEFAULT_SITE_TRADES),
                      ...TRADES.slice(0, 8),
                    ])
                  ).map((trade) => {
                    const current = site.trades || DEFAULT_SITE_TRADES;
                    const active = current.includes(trade);
                    return (
                      <button
                        key={trade}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? current.filter((x) => x !== trade)
                            : [...current, trade];
                          updateSite(site.id, { trades: next });
                        }}
                        className={`min-h-[38px] rounded-full px-3 text-xs font-semibold ${
                          active
                            ? "bg-orange-600 text-white"
                            : "border border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {trade}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Custom trade..."
                    value={newTrade}
                    onChange={(e) => setNewTrade(e.target.value)}
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      const trimmed = newTrade.trim();
                      if (!trimmed) return;
                      const current = site.trades || DEFAULT_SITE_TRADES;
                      if (!current.includes(trimmed)) {
                        updateSite(site.id, { trades: [...current, trimmed] });
                        toast({ type: "success", title: `Added trade: ${trimmed}` });
                      }
                      setNewTrade("");
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Trade
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wrench className="h-4 w-4 text-orange-600" />
                  Site Equipment List
                </CardTitle>
                <CardDescription>
                  Only equipment deployed on {site.name} appears in DPRs
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(
                    new Set([
                      ...(site.equipmentList || DEFAULT_SITE_EQUIPMENT),
                      ...EQUIPMENT_TYPES.slice(0, 8),
                    ])
                  ).map((eq) => {
                    const current = site.equipmentList || DEFAULT_SITE_EQUIPMENT;
                    const active = current.includes(eq);
                    return (
                      <button
                        key={eq}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? current.filter((x) => x !== eq)
                            : [...current, eq];
                          updateSite(site.id, { equipmentList: next });
                        }}
                        className={`min-h-[38px] rounded-full px-3 text-xs font-semibold ${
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
                <div className="flex gap-2">
                  <Input
                    placeholder="Custom equipment..."
                    value={newEquip}
                    onChange={(e) => setNewEquip(e.target.value)}
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      const trimmed = newEquip.trim();
                      if (!trimmed) return;
                      const current = site.equipmentList || DEFAULT_SITE_EQUIPMENT;
                      if (!current.includes(trimmed)) {
                        updateSite(site.id, { equipmentList: [...current, trimmed] });
                        toast({ type: "success", title: `Added equipment: ${trimmed}` });
                      }
                      setNewEquip("");
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Equip
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
