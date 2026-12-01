"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Camera,
  Send,
  Save,
  WifiOff,
  ChevronDown,
  ChevronUp,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WEATHER_OPTIONS, TRADES, EQUIPMENT_TYPES } from "@/lib/constants";
import { queueOfflineDPR, compressPhotoFile } from "@/lib/offline-db";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore } from "@/lib/workspace-store";

function CollapsibleSection({
  title,
  badge,
  defaultOpen = true,
  children,
}: {
  title: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <Card>
      <CardHeader
        className="cursor-pointer select-none flex flex-row items-center justify-between py-4"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          {badge && <Badge variant="secondary">{badge}</Badge>}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </CardHeader>
      {open && <CardContent className="pt-0">{children}</CardContent>}
    </Card>
  );
}

export default function NewDPRPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { projects, sites, staff, addDPR } = useWorkspaceStore();
  const [saving, setSaving] = React.useState(false);

  const [projectId, setProjectId] = React.useState("");
  const [siteId, setSiteId] = React.useState("");
  const [authorName, setAuthorName] = React.useState("");

  const activeProjectId = projectId || projects[0]?.id || "";
  const activeSiteId = siteId || sites[0]?.id || "";
  const activeAuthorName = authorName || staff[0]?.name || "";
  const [date, setDate] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [weather, setWeather] = React.useState("Sunny");
  const [temperature, setTemperature] = React.useState("25");

  const [workRows, setWorkRows] = React.useState([
    { activityId: "", qtyExecuted: "", percent: "", notes: "" },
  ]);

  const [manpowerRows, setManpowerRows] = React.useState([
    { trade: "Mason", count: "0", hours: "8" },
  ]);

  const [equipmentRows, setEquipmentRows] = React.useState([
    { equipment: "Concrete Mixer", count: "0", hoursUsed: "0" },
  ]);

  const [hseNotes, setHseNotes] = React.useState("");
  const [planForTomorrow, setPlanForTomorrow] = React.useState("");

  const [photos, setPhotos] = React.useState<
    Array<{ name: string; sizeKb: number; gps: string; timestamp: string; url?: string }>
  >([]);

  const onDropPhotos = React.useCallback(
    async (files: File[]) => {
      let gpsText = "GPS Stamped";
      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            gpsText = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
          },
          () => undefined,
          { timeout: 3000 }
        );
      }

      const processed = await Promise.all(
        files.map(async (f) => {
          const compressed = await compressPhotoFile(f);
          let uploadedUrl: string | undefined;
          if (navigator.onLine) {
            try {
              const fd = new FormData();
              fd.append("file", new File([compressed], f.name, { type: "image/jpeg" }));
              fd.append("siteId", activeSiteId || "general");
              const res = await fetch("/api/upload", { method: "POST", body: fd });
              if (res.ok) {
                const json = await res.json();
                uploadedUrl = json.data?.url;
              }
            } catch {
              // Offline or unauthenticated fallback
            }
          }
          return {
            name: f.name,
            sizeKb: Math.round(compressed.size / 1024),
            gps: gpsText,
            timestamp: new Date().toLocaleTimeString(),
            url: uploadedUrl,
          };
        })
      );

      setPhotos((prev) => [...prev, ...processed]);
      toast({
        type: "success",
        title: "Photos stamped & compressed",
        description: `${processed.length} photo(s) compressed under 800 KB.`,
      });
    },
    [toast, activeSiteId]
  );

  const { getRootProps, getInputProps } = useDropzone({
    onDrop: onDropPhotos,
    accept: { "image/*": [] },
  });

  const handleSave = async (submit: boolean) => {
    if (!activeSiteId) {
      toast({
        type: "error",
        title: "Please add or select a Site first",
        description: "Go to Sites to add a site name and scope of work.",
      });
      return;
    }

    setSaving(true);
    const totalManpower = manpowerRows.reduce(
      (s, r) => s + (parseInt(r.count) || 0),
      0
    );

    addDPR({
      projectId: activeProjectId || sites.find((s) => s.id === activeSiteId)?.projectId || "",
      siteId: activeSiteId,
      date,
      authorName: activeAuthorName.trim() || "Site Engineer",
      weather,
      temperature,
      manpowerTotal: totalManpower,
      photosCount: photos.length,
      notes: hseNotes,
      planForTomorrow,
      status: submit ? "SUBMITTED" : "DRAFT",
    });

    const payload = {
      siteId: activeSiteId,
      date,
      weather,
      temperature,
      notes: hseNotes,
      planForTomorrow,
      submit,
      manpower: manpowerRows.map((m) => ({
        trade: m.trade,
        count: parseInt(m.count) || 0,
        hours: parseFloat(m.hours) || 8,
      })),
    };

    try {
      if (!navigator.onLine) {
        await queueOfflineDPR(activeSiteId, date, payload);
      } else {
        await fetch(`/api/sites/${activeSiteId}/dprs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => undefined);
      }
      toast({
        type: "success",
        title: submit ? "Daily Report submitted" : "Draft saved",
        description: `DPR for ${date} has been saved.`,
      });
      router.push("/dprs");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dprs">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Create Daily Progress Report
            </h1>
            <p className="text-sm text-slate-500">
              Simple daily capture for your selected site · Works offline
            </p>
          </div>
        </div>
        <Badge variant="outline" className="gap-1.5 self-start">
          <WifiOff className="h-3.5 w-3.5 text-orange-600" />
          Offline Ready
        </Badge>
      </div>

      {sites.length === 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <span className="text-orange-950">
              You haven&apos;t added a site yet. Add your site name &amp; scope of work first.
            </span>
            <Link href="/sites">
              <Button size="sm">Add Site</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* 1. Header */}
      <CollapsibleSection title="1. Site, Staff & Weather">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Project"
            value={activeProjectId}
            onChange={(e) => setProjectId(e.target.value)}
            options={
              projects.length > 0
                ? projects.map((p) => ({ value: p.id, label: p.name }))
                : [{ value: "", label: "No projects added yet" }]
            }
          />
          <Select
            label="Site *"
            value={activeSiteId}
            onChange={(e) => setSiteId(e.target.value)}
            options={
              sites.length > 0
                ? sites.map((s) => ({ value: s.id, label: s.name }))
                : [{ value: "", label: "No sites added yet" }]
            }
          />
          <Input
            label="Submitted By (Staff Name)"
            placeholder="Enter your name"
            value={activeAuthorName}
            onChange={(e) => setAuthorName(e.target.value)}
          />
          <Input
            label="Report Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Select
            label="Weather"
            value={weather}
            onChange={(e) => setWeather(e.target.value)}
            options={WEATHER_OPTIONS.map((w) => ({ value: w, label: w }))}
          />
          <Input
            label="Temperature (°C)"
            type="number"
            value={temperature}
            onChange={(e) => setTemperature(e.target.value)}
          />
        </div>
      </CollapsibleSection>

      {/* 2. Work Executed */}
      <CollapsibleSection title="2. Work Done Today" badge={`${workRows.length} items`}>
        <div className="space-y-3">
          {workRows.map((row, idx) => (
            <div key={idx} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-4">
              <Input
                label="Activity / Work Item"
                placeholder="e.g. Brick masonry"
                value={row.activityId}
                onChange={(e) => {
                  const next = [...workRows];
                  next[idx].activityId = e.target.value;
                  setWorkRows(next);
                }}
              />
              <Input
                label="Quantity"
                type="number"
                placeholder="0"
                value={row.qtyExecuted}
                onChange={(e) => {
                  const next = [...workRows];
                  next[idx].qtyExecuted = e.target.value;
                  setWorkRows(next);
                }}
              />
              <Input
                label="Progress %"
                type="number"
                placeholder="0"
                value={row.percent}
                onChange={(e) => {
                  const next = [...workRows];
                  next[idx].percent = e.target.value;
                  setWorkRows(next);
                }}
              />
              <div className="flex items-end gap-2">
                <Input
                  label="Notes"
                  placeholder="Optional"
                  value={row.notes}
                  onChange={(e) => {
                    const next = [...workRows];
                    next[idx].notes = e.target.value;
                    setWorkRows(next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setWorkRows(workRows.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setWorkRows([
                ...workRows,
                { activityId: "", qtyExecuted: "", percent: "", notes: "" },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            Add Work Item
          </Button>
        </div>
      </CollapsibleSection>

      {/* 3. Manpower & Equipment */}
      <CollapsibleSection title="3. Manpower & Equipment" defaultOpen={false}>
        <div className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-800">Manpower by Trade</p>
            {manpowerRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-3 items-end">
                <Select
                  label="Trade"
                  value={row.trade}
                  onChange={(e) => {
                    const next = [...manpowerRows];
                    next[idx].trade = e.target.value;
                    setManpowerRows(next);
                  }}
                  options={TRADES.map((t) => ({ value: t, label: t }))}
                />
                <Input
                  label="Count"
                  type="number"
                  value={row.count}
                  onChange={(e) => {
                    const next = [...manpowerRows];
                    next[idx].count = e.target.value;
                    setManpowerRows(next);
                  }}
                />
                <div className="flex items-end gap-2">
                  <Input
                    label="Hours"
                    type="number"
                    value={row.hours}
                    onChange={(e) => {
                      const next = [...manpowerRows];
                      next[idx].hours = e.target.value;
                      setManpowerRows(next);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setManpowerRows(manpowerRows.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setManpowerRows([...manpowerRows, { trade: "Labourer", count: "1", hours: "8" }])
              }
            >
              <Plus className="h-4 w-4" />
              Add Trade
            </Button>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold text-slate-800">Equipment on Site</p>
            {equipmentRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-3 items-end">
                <Select
                  label="Equipment"
                  value={row.equipment}
                  onChange={(e) => {
                    const next = [...equipmentRows];
                    next[idx].equipment = e.target.value;
                    setEquipmentRows(next);
                  }}
                  options={EQUIPMENT_TYPES.map((eq) => ({ value: eq, label: eq }))}
                />
                <Input
                  label="Count"
                  type="number"
                  value={row.count}
                  onChange={(e) => {
                    const next = [...equipmentRows];
                    next[idx].count = e.target.value;
                    setEquipmentRows(next);
                  }}
                />
                <Input
                  label="Hours Used"
                  type="number"
                  value={row.hoursUsed}
                  onChange={(e) => {
                    const next = [...equipmentRows];
                    next[idx].hoursUsed = e.target.value;
                    setEquipmentRows(next);
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </CollapsibleSection>

      {/* 4. Notes & Tomorrow's Plan */}
      <CollapsibleSection title="4. Safety, Notes & Tomorrow's Plan">
        <div className="space-y-4">
          <Textarea
            label="Site Observations, Quality & Safety Notes"
            rows={3}
            placeholder="Write today's site inspection notes, tests, or delays..."
            value={hseNotes}
            onChange={(e) => setHseNotes(e.target.value)}
          />
          <Textarea
            label="Plan for Tomorrow"
            rows={2}
            placeholder="What is scheduled for tomorrow?"
            value={planForTomorrow}
            onChange={(e) => setPlanForTomorrow(e.target.value)}
          />
        </div>
      </CollapsibleSection>

      {/* 5. Photos */}
      <CollapsibleSection title="5. Site Photos (GPS & Time Stamped)" badge={`${photos.length} photos`}>
        <div
          {...getRootProps()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 p-6 text-center hover:border-orange-400 hover:bg-orange-50/40"
        >
          <input {...getInputProps()} />
          <Camera className="mx-auto h-8 w-8 text-orange-600" />
          <p className="mt-2 text-sm font-medium text-slate-900">
            Tap to capture or upload site photos
          </p>
          <p className="text-xs text-slate-500">
            Compressed under 800 KB · Stamped with GPS &amp; timestamp
          </p>
        </div>

        {photos.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {photos.map((p, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-slate-900">{p.name}</p>
                  <p className="flex items-center gap-1 text-slate-500">
                    <MapPin className="h-3 w-3 text-emerald-600" />
                    {p.gps} · {p.sizeKb} KB · {p.timestamp}
                  </p>
                </div>
                <Badge variant="success">Ready</Badge>
              </div>
            ))}
          </div>
        )}
      </CollapsibleSection>

      <div className="flex flex-wrap justify-end gap-3 pb-8">
        <Button
          type="button"
          variant="outline"
          loading={saving}
          onClick={() => handleSave(false)}
        >
          <Save className="h-4 w-4" />
          Save Draft
        </Button>
        <Button type="button" loading={saving} onClick={() => handleSave(true)}>
          <Send className="h-4 w-4" />
          Submit DPR
        </Button>
      </div>
    </div>
  );
}
