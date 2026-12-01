"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  ClipboardList,
  UserCheck,
  Camera,
  CheckCircle2,
  Plus,
  Compass,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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

export default function SiteDetailPage() {
  const params = useParams<{ projectId: string; siteId: string }>();
  const { sites, dprs, attendances } = useWorkspaceStore();

  const site = sites.find((s) => s.id === params.siteId);
  const siteDprs = dprs.filter((d) => d.siteId === params.siteId);
  const siteAttendances = attendances.filter((a) => a.siteId === params.siteId);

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
              <Badge variant="success">{site.status}</Badge>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {site.name}
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 text-orange-600" />
              {site.latitude.toFixed(4)}°, {site.longitude.toFixed(4)}° · Geofence Radius:{" "}
              {site.geofenceRadius}m
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Link href="/attendance">
            <Button variant="outline" size="sm">
              <UserCheck className="h-4 w-4 text-orange-600" />
              Check In
            </Button>
          </Link>
          <Link href={`/dprs/new?siteId=${params.siteId}`}>
            <Button size="sm">
              <Plus className="h-4 w-4" />
              Create DPR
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

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="dprs">DPRs ({siteDprs.length})</TabsTrigger>
          <TabsTrigger value="attendance">
            Attendance ({siteAttendances.length})
          </TabsTrigger>
          <TabsTrigger value="photos">Photos</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-slate-500">DPRs Submitted</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {siteDprs.length}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-slate-500">Attendance Logs</p>
                <p className="mt-1 text-2xl font-bold text-orange-600">
                  {siteAttendances.length}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-slate-500">Geofence Radius</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {site.geofenceRadius} m
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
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

            <Card>
              <CardHeader>
                <CardTitle>Recent Daily Reports</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {siteDprs.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No daily reports recorded for this site yet.
                  </p>
                ) : (
                  siteDprs.slice(0, 5).map((dpr) => (
                    <div
                      key={dpr.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                    >
                      <div className="flex items-center gap-3">
                        <ClipboardList className="h-4 w-4 text-orange-600" />
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            DPR #{dpr.reportNumber} · {dpr.date}
                          </p>
                          <p className="text-xs text-slate-500">{dpr.authorName}</p>
                        </div>
                      </div>
                      <Badge variant="default">{dpr.status}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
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
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {siteDprs.map((dpr) => (
                      <TableRow key={dpr.id}>
                        <TableCell className="font-mono">#{dpr.reportNumber}</TableCell>
                        <TableCell>{dpr.date}</TableCell>
                        <TableCell>{dpr.authorName}</TableCell>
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
                            <CheckCircle2 className="h-4 w-4" />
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

        <TabsContent value="photos">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
              <Camera className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm">
                Photos attached in Daily Progress Reports for this site will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
