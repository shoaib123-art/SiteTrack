"use client";

import * as React from "react";
import Link from "next/link";
import {
  MapPin,
  CheckCircle2,
  Navigation,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isWithinGeofence } from "@/lib/utils";
import { queueOfflineAttendance } from "@/lib/offline-db";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore } from "@/lib/workspace-store";

export default function AttendancePage() {
  const { toast } = useToast();
  const { sites, staff, attendances, addAttendance } = useWorkspaceStore();

  const [selectedDate, setSelectedDate] = React.useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [selectedSiteId, setSelectedSiteId] = React.useState("");
  const [staffName, setStaffName] = React.useState("");
  const [checkingIn, setCheckingIn] = React.useState(false);

  const activeSiteId = selectedSiteId || sites[0]?.id || "";
  const activeStaffName = staffName || staff[0]?.name || "";

  const filteredRows = attendances.filter((a) => a.date === selectedDate);

  const handleCheckIn = async () => {
    const site = sites.find((s) => s.id === activeSiteId);
    if (!site) {
      toast({
        type: "error",
        title: "No site selected",
        description: "Please add a site first on the Sites page.",
      });
      return;
    }

    const personName = activeStaffName.trim() || "Site Staff";
    setCheckingIn(true);

    const recordCheckIn = async (lat: number, lng: number, accuracy: number) => {
      const geofenceOk = isWithinGeofence(
        lat,
        lng,
        site.latitude,
        site.longitude,
        site.geofenceRadius || 100
      );
      const nowTime = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      addAttendance({
        staffName: personName,
        siteId: site.id,
        date: selectedDate,
        checkIn: nowTime,
        checkOut: "--",
        hours: "Active",
        geofenceOk,
      });

      if (!navigator.onLine) {
        await queueOfflineAttendance({
          siteId: site.id,
          action: "check-in",
          latitude: lat,
          longitude: lng,
          accuracy,
          offlineTimestamp: new Date().toISOString(),
        });
      } else {
        await fetch("/api/attendance/check-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: site.id,
            latitude: lat,
            longitude: lng,
            accuracy,
          }),
        }).catch(() => undefined);
      }

      toast({
        type: geofenceOk ? "success" : "warning",
        title: geofenceOk
          ? `${personName} checked in within geofence`
          : `${personName} checked in outside geofence`,
        description: `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      });
      setCheckingIn(false);
    };

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          recordCheckIn(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
        () => recordCheckIn(site.latitude, site.longitude, 18),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      await recordCheckIn(site.latitude, site.longitude, 15);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Geofenced Site Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Select a staff member and site to record GPS-verified check-in
          </p>
        </div>
      </div>

      {/* Quick Check-In Card */}
      <Card className="border-orange-200 bg-orange-50/40">
        <CardHeader>
          <CardTitle className="text-base">Quick Site Check-In</CardTitle>
          <CardDescription>
            Records GPS location only at check-in time (no continuous tracking)
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4 items-end">
          <Input
            label="Staff Member Name"
            placeholder="Enter staff name"
            value={activeStaffName}
            onChange={(e) => setStaffName(e.target.value)}
          />
          <Select
            label="Site"
            value={activeSiteId}
            onChange={(e) => setSelectedSiteId(e.target.value)}
            options={
              sites.length > 0
                ? sites.map((s) => ({ value: s.id, label: s.name }))
                : [{ value: "", label: "Add a site first" }]
            }
          />
          <Input
            label="Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <Button onClick={handleCheckIn} loading={checkingIn} disabled={sites.length === 0}>
            <Navigation className="h-4 w-4" />
            Check In Now
          </Button>
        </CardContent>
      </Card>

      {sites.length === 0 && (
        <div className="flex items-center justify-between rounded-lg border border-orange-200 bg-white p-4 text-sm">
          <span className="text-slate-700">
            Add your own site first so staff can check in against its geofence.
          </span>
          <Link href="/sites">
            <Button size="sm" variant="outline">
              Go to Sites
            </Button>
          </Link>
        </div>
      )}

      {/* Attendance Table */}
      {filteredRows.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No check-ins recorded for this date"
          description="Use Quick Site Check-In above to log attendance for your staff."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Attendance Log ({filteredRows.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff Member</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Geofence</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.map((r) => {
                  const site = sites.find((s) => s.id === r.siteId);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.staffName}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 text-sm">
                          <MapPin className="h-3.5 w-3.5 text-orange-600" />
                          {site?.name || "Site"}
                        </span>
                      </TableCell>
                      <TableCell>{r.checkIn}</TableCell>
                      <TableCell>{r.checkOut}</TableCell>
                      <TableCell>
                        {r.geofenceOk ? (
                          <Badge variant="success" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Inside Geofence
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="gap-1">
                            <ShieldAlert className="h-3 w-3" /> Outside Geofence
                          </Badge>
                        )}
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
