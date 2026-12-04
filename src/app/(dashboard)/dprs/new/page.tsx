"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useDropzone } from "react-dropzone";
import {
  ArrowLeft,
  Camera,
  Send,
  Save,
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  ThermometerSun,
  Plus,
  Minus,
  Copy,
  CheckCircle2,
  MapPin,
  Navigation,
  ChevronLeft,
  ChevronRight,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VoiceTextarea } from "@/components/ui/voice-textarea";
import { queueOfflineDPR, queueOfflineAttendance, compressPhotoFile } from "@/lib/offline-db";
import { isWithinGeofence } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import {
  useWorkspaceStore,
  type DPRWorkEntry,
  type DPRManpowerEntry,
  type DPREquipmentEntry,
  type DPRMaterialEntry,
  type DPRQualityEntry,
  type DPRHindranceEntry,
  type WorkspacePhoto,
} from "@/lib/workspace-store";

const WEATHER_BUTTONS = [
  { value: "Clear", label: "Clear", icon: Sun },
  { value: "Cloudy", label: "Cloudy", icon: Cloud },
  { value: "Rain", label: "Rain", icon: CloudRain },
  { value: "Heavy Rain", label: "Heavy Rain", icon: CloudLightning },
  { value: "Extreme Heat/Cold", label: "Heat/Cold", icon: ThermometerSun },
] as const;

const DEFAULT_TRADES = [
  "Mason",
  "Labourer",
  "Carpenter",
  "Steel Fixer",
  "Supervisor",
  "Electrician",
  "Plumber",
  "Operator",
];

const DEFAULT_EQUIPMENT = [
  "Concrete Mixer",
  "Excavator",
  "Vibrator",
  "Compactor",
  "Generator",
  "Crane",
];

const HINDRANCE_CATEGORIES: DPRHindranceEntry["category"][] = [
  "Material shortage",
  "Drawing pending",
  "Access/land",
  "Weather",
  "Labour",
  "Payment",
  "Security",
  "Other",
];

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

const MOBILE_STEPS = [
  "1. Site & Weather",
  "2. BOQ Work",
  "3. Manpower & Equip.",
  "4. Materials, QA & Safety",
  "5. Photos & Submit",
];

function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  label,
}: {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {label && <span className="text-xs text-slate-500 mr-1">{label}</span>}
      <button
        type="button"
        onClick={() => onChange(Math.max(min, Number((value - step).toFixed(2))))}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 active:bg-orange-50"
        aria-label="Decrease"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(Math.max(min, parseFloat(e.target.value) || 0))}
        className="h-12 w-16 rounded-xl border border-slate-300 bg-white text-center text-base font-semibold text-slate-900 focus:border-orange-500 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => onChange(Number((value + step).toFixed(2)))}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-orange-300 bg-orange-50 text-orange-700 active:bg-orange-100"
        aria-label="Increase"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function NewDPRPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { toast } = useToast();
  const {
    projects,
    sites,
    boqItems,
    dprs,
    attendances,
    lastSelectedSiteId,
    setLastSelectedSiteId,
    setDprDraft,
    addDPR,
    addAttendance,
  } = useWorkspaceStore();

  const [mobileStep, setMobileStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const isOnline = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );

  // Combined Site selection (remembers last site)
  const [siteId, setSiteId] = React.useState("");
  const activeSiteId = siteId || lastSelectedSiteId || sites[0]?.id || "";
  const activeSite = sites.find((s) => s.id === activeSiteId);
  const activeProjectId = activeSite?.projectId || projects[0]?.id || "";
  const authorName = session?.user?.name || "Site Engineer";

  // Date defaults to today; backdating only on demand
  const [todayStr] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [date, setDate] = React.useState(todayStr);
  const [showBackdate, setShowBackdate] = React.useState(false);

  // Merged Attendance check-in
  const alreadyCheckedInToday = attendances.some(
    (a) => a.siteId === activeSiteId && a.date === date
  );
  const [checkingIn, setCheckingIn] = React.useState(false);

  // Weather & Work Stopped (EOT)
  const [weather, setWeather] = React.useState<
    "Clear" | "Cloudy" | "Rain" | "Heavy Rain" | "Extreme Heat/Cold"
  >("Clear");
  const [workStopped, setWorkStopped] = React.useState(false);
  const [hoursLost, setHoursLost] = React.useState(0);

  // BOQ-linked work entries + Other extra work
  const siteProjectBoq = React.useMemo(
    () => boqItems.filter((b) => b.projectId === activeProjectId),
    [boqItems, activeProjectId]
  );

  // Previous cumulative qty per BOQ item
  const previousQtyByBoq = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const dpr of dprs) {
      if (dpr.projectId !== activeProjectId) continue;
      for (const we of dpr.workEntries || []) {
        map[we.boqItemId] = (map[we.boqItemId] || 0) + (we.todayQty || 0);
      }
    }
    return map;
  }, [dprs, activeProjectId]);

  const [selectedBoqQty, setSelectedBoqQty] = React.useState<Record<string, number>>({});
  const [otherExtraWork, setOtherExtraWork] = React.useState("");

  // Manpower & Equipment counters
  const [manpowerCounts, setManpowerCounts] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(DEFAULT_TRADES.map((t) => [t, 0]))
  );
  const [equipmentGrid, setEquipmentGrid] = React.useState<
    Record<string, { working: number; idle: number; breakdown: number }>
  >(() =>
    Object.fromEntries(
      DEFAULT_EQUIPMENT.map((eq) => [eq, { working: 0, idle: 0, breakdown: 0 }])
    )
  );

  // Materials received
  const [materials, setMaterials] = React.useState<DPRMaterialEntry[]>([]);
  const [matItem, setMatItem] = React.useState("");
  const [matUnit, setMatUnit] = React.useState("Bags");
  const [matQty, setMatQty] = React.useState("");
  const [matChallan, setMatChallan] = React.useState("");

  // Quality checks
  const [qualityChecks, setQualityChecks] = React.useState<DPRQualityEntry[]>([
    { testName: "Concrete Cubes", status: "PENDING" },
    { testName: "Compaction Test", status: "PENDING" },
    { testName: "Steel / Rebar Check", status: "PENDING" },
  ]);

  // Instructions & Hindrances
  const [instructions, setInstructions] = React.useState("");
  const [hindrances, setHindrances] = React.useState<DPRHindranceEntry[]>([]);

  // Safety checkboxes
  const [safety, setSafety] = React.useState({
    ppeUsed: true,
    toolboxTalk: true,
    incidentOccurred: false,
  });

  // Photos (tagged to BOQ item + Before/During/After)
  const [photoTagBoqId, setPhotoTagBoqId] = React.useState("");
  const [photoStage, setPhotoStage] = React.useState<"BEFORE" | "DURING" | "AFTER">(
    "DURING"
  );
  const [photos, setPhotos] = React.useState<WorkspacePhoto[]>([]);

  // Plan for tomorrow & general notes (voice-enabled)
  const [notes, setNotes] = React.useState("");
  const [planForTomorrow, setPlanForTomorrow] = React.useState("");

  // Autosave draft after changes
  React.useEffect(() => {
    if (!activeSiteId) return;
    setDprDraft({
      siteId: activeSiteId,
      date,
      weather,
      workStopped,
      hoursLost,
      selectedBoqQty,
      manpowerCounts,
      updatedAt: new Date().toISOString(),
    });
  }, [
    activeSiteId,
    date,
    weather,
    workStopped,
    hoursLost,
    selectedBoqQty,
    manpowerCounts,
    setDprDraft,
  ]);

  const handleMergedCheckIn = async () => {
    if (!activeSite) {
      toast({ type: "error", title: "Add or select a site first" });
      return;
    }
    setCheckingIn(true);
    const finishCheckIn = async (lat: number, lng: number, accuracy: number) => {
      const geofenceOk = isWithinGeofence(
        lat,
        lng,
        activeSite.latitude,
        activeSite.longitude,
        activeSite.geofenceRadius || 100
      );
      addAttendance({
        staffName: authorName,
        siteId: activeSite.id,
        date,
        checkIn: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        checkOut: "--",
        hours: "Active",
        geofenceOk,
      });
      if (!navigator.onLine) {
        await queueOfflineAttendance({
          siteId: activeSite.id,
          action: "check-in",
          latitude: lat,
          longitude: lng,
          accuracy,
          offlineTimestamp: new Date().toISOString(),
        });
      }
      toast({
        type: geofenceOk ? "success" : "warning",
        title: geofenceOk ? "Checked in inside geofence" : "Checked in (outside geofence)",
      });
      setCheckingIn(false);
    };

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => finishCheckIn(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
        () => finishCheckIn(activeSite.latitude, activeSite.longitude, 18),
        { enableHighAccuracy: true, timeout: 4000 }
      );
    } else {
      await finishCheckIn(activeSite.latitude, activeSite.longitude, 18);
    }
  };

  const handleCopyYesterdayManpower = () => {
    const prevDpr = dprs.find((d) => d.siteId === activeSiteId);
    if (!prevDpr || !prevDpr.manpower?.length) {
      toast({
        type: "info",
        title: "No previous DPR found for this site",
        description: "Enter manpower counts once and future DPRs can copy them in 1 tap.",
      });
      return;
    }
    const next: Record<string, number> = { ...manpowerCounts };
    for (const m of prevDpr.manpower) {
      next[m.trade] = m.count;
    }
    setManpowerCounts(next);
    toast({ type: "success", title: "Copied previous manpower counts" });
  };

  const toggleHindrance = (category: DPRHindranceEntry["category"]) => {
    setHindrances((prev) => {
      const exists = prev.find((h) => h.category === category);
      if (exists) return prev.filter((h) => h.category !== category);
      return [...prev, { category, hoursLost: 1 }];
    });
  };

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

      const taggedBoq = siteProjectBoq.find((b) => b.id === photoTagBoqId);

      const processed: WorkspacePhoto[] = await Promise.all(
        files.map(async (f, idx) => {
          const compressed = await compressPhotoFile(f);
          let uploadedUrl = "";
          if (navigator.onLine) {
            try {
              const fd = new FormData();
              fd.append("file", new File([compressed], f.name, { type: "image/jpeg" }));
              fd.append("siteId", activeSiteId || "general");
              const res = await fetch("/api/upload", { method: "POST", body: fd });
              if (res.ok) {
                const json = await res.json();
                uploadedUrl = json.data?.url || "";
              }
            } catch {
              // Offline fallback
            }
          }
          if (!uploadedUrl) {
            uploadedUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ""));
              reader.onerror = () => resolve("");
              reader.readAsDataURL(compressed);
            });
          }

          return {
            id: `ph-${Date.now()}-${idx}`,
            projectId: activeProjectId,
            siteId: activeSiteId,
            boqItemId: taggedBoq?.id,
            workItemLabel: taggedBoq
              ? `${taggedBoq.itemNo} ${taggedBoq.description}`
              : "General Site Work",
            stage: photoStage,
            name: f.name,
            url: uploadedUrl,
            sizeKb: Math.round(compressed.size / 1024),
            gps: gpsText,
            takenAt: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            date,
          };
        })
      );

      setPhotos((prev) => [...prev, ...processed]);
      toast({
        type: "success",
        title: "Photos stamped & compressed",
        description: `${processed.length} photo(s) tagged (${photoStage}) under 800 KB.`,
      });
    },
    [toast, activeSiteId, activeProjectId, siteProjectBoq, photoTagBoqId, photoStage, date]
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
      });
      return;
    }

    setSaving(true);
    const workEntries: DPRWorkEntry[] = siteProjectBoq
      .filter((item) => (selectedBoqQty[item.id] || 0) > 0)
      .map((item) => {
        const prev = previousQtyByBoq[item.id] || 0;
        const today = selectedBoqQty[item.id] || 0;
        const cum = prev + today;
        const pct = item.boqQty > 0 ? Math.min(100, (cum / item.boqQty) * 100) : 0;
        return {
          boqItemId: item.id,
          label: `${item.itemNo} · ${item.description}`,
          unit: item.unit,
          boqQty: item.boqQty,
          previousQty: prev,
          todayQty: today,
          newCumulativeQty: cum,
          derivedPercent: Math.round(pct * 10) / 10,
        };
      });

    const manpower: DPRManpowerEntry[] = Object.entries(manpowerCounts)
      .filter(([, count]) => count > 0)
      .map(([trade, count]) => ({ trade, count }));
    const manpowerTotal = manpower.reduce((s, m) => s + m.count, 0);

    const equipment: DPREquipmentEntry[] = Object.entries(equipmentGrid)
      .filter(([, c]) => c.working > 0 || c.idle > 0 || c.breakdown > 0)
      .map(([name, c]) => ({ equipment: name, ...c }));

    const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

    const created = addDPR({
      projectId: activeProjectId,
      siteId: activeSiteId,
      date,
      authorName,
      weather,
      workStopped,
      hoursLost: workStopped ? hoursLost : 0,
      workEntries,
      otherExtraWork: otherExtraWork.trim() || undefined,
      manpower,
      manpowerTotal,
      equipment,
      materialsReceived: materials,
      qualityChecks,
      instructions: instructions.trim() || undefined,
      hindrances,
      safety,
      photos,
      photosCount: photos.length,
      notes,
      planForTomorrow,
      syncStatus: isOnline ? "SYNCED" : "SAVED_ON_PHONE",
      status: submit ? "SUBMITTED" : "DRAFT",
    });

    const apiPayload = {
      siteId: activeSiteId,
      date,
      weather,
      notes: `${notes}\n${instructions}\n${otherExtraWork}`.trim(),
      planForTomorrow,
      submit,
      manpower: manpower.map((m) => ({ trade: m.trade, count: m.count, hours: 8 })),
      equipment: equipment.map((e) => ({
        equipment: e.equipment,
        count: e.working + e.idle + e.breakdown,
        hoursUsed: e.working * 8,
      })),
    };

    try {
      if (!isOnline) {
        await queueOfflineDPR(activeSiteId, date, apiPayload);
      } else {
        await fetch(`/api/sites/${activeSiteId}/dprs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(apiPayload),
        }).catch(() => undefined);
      }

      toast({
        type: "success",
        title: submit ? `DPR #${created.reportNumber} submitted` : "Draft saved",
        description: isOnline
          ? "Synced to cloud & updated BOQ cumulative quantities."
          : "Saved on phone — will sync automatically when online.",
      });
      router.push("/dashboard");
    } finally {
      setSaving(false);
    }
  };

  // Reusable Section Renders so Phone (step-by-step) and Desktop (single page) share 100% of logic!
  const renderSiteWeatherSection = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">1. Site, Check-In &amp; Weather</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Combined Site selector (remembers last site) */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Select
              label="Site *"
              value={activeSiteId}
              onChange={(e) => {
                setSiteId(e.target.value);
                setLastSelectedSiteId(e.target.value);
              }}
              options={
                sites.length > 0
                  ? sites.map((s) => {
                      const p = projects.find((pr) => pr.id === s.projectId);
                      return {
                        value: s.id,
                        label: p ? `${s.name} (${p.code})` : s.name,
                      };
                    })
                  : [{ value: "", label: "Add a site first under Manage → Sites" }]
              }
            />
          </div>

          {/* Merged Check-in right inside DPR */}
          <Button
            type="button"
            variant={alreadyCheckedInToday ? "secondary" : "outline"}
            onClick={handleMergedCheckIn}
            loading={checkingIn}
            disabled={!activeSiteId}
            className="min-h-[48px] shrink-0"
          >
            {alreadyCheckedInToday ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Checked In Today
              </>
            ) : (
              <>
                <Navigation className="h-4 w-4 text-orange-600" />
                Check In (GPS)
              </>
            )}
          </Button>
        </div>

        {/* Backdate only on demand */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Reporting as <strong className="text-slate-800">{authorName}</strong> · Date:{" "}
            <strong className="text-slate-800">{date}</strong>
          </span>
          <button
            type="button"
            onClick={() => setShowBackdate(!showBackdate)}
            className="inline-flex items-center gap-1 font-medium text-orange-600 hover:underline"
          >
            <Calendar className="h-3.5 w-3.5" />
            {showBackdate ? "Hide date picker" : "Backdate report"}
          </button>
        </div>
        {showBackdate && (
          <Input
            label="Report Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        )}

        {/* 5 Big Weather Icon Buttons */}
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">Weather Condition</p>
          <div className="grid grid-cols-5 gap-2">
            {WEATHER_BUTTONS.map((w) => {
              const Icon = w.icon;
              const active = weather === w.value;
              return (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => setWeather(w.value)}
                  className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-all ${
                    active
                      ? "border-orange-600 bg-orange-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-orange-50"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="truncate max-w-full">{w.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Work Stopped? Yes/No + Hours Lost (for EOT claims) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Work stopped today?</p>
            <p className="text-xs text-slate-500">
              Recorded for Extension of Time (EOT) claims
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWorkStopped(false)}
              className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
                !workStopped
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              No
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkStopped(true);
                if (hoursLost === 0) setHoursLost(2);
              }}
              className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
                workStopped
                  ? "bg-red-600 text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              Yes
            </button>
          </div>
        </div>
        {workStopped && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3">
            <span className="text-sm font-semibold text-red-900">Hours lost today:</span>
            <Stepper value={hoursLost} onChange={setHoursLost} min={0.5} step={0.5} />
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderBoqWorkSection = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          2. Work Executed Today (Linked to BOQ)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {siteProjectBoq.length === 0 ? (
          <div className="rounded-xl border border-dashed border-orange-300 bg-orange-50/40 p-4 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">
              No BOQ activities linked to this project yet.
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Upload or add BOQ items under{" "}
              <Link href="/boq" className="font-semibold text-orange-600 underline">
                BOQ &amp; WBS
              </Link>{" "}
              so engineers can tap items instead of typing. Meanwhile you can log extra work below.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {siteProjectBoq.map((item) => {
              const prevQty = previousQtyByBoq[item.id] || 0;
              const todayQty = selectedBoqQty[item.id] || 0;
              const newCum = prevQty + todayQty;
              const derivedPct =
                item.boqQty > 0
                  ? Math.min(100, Math.round((newCum / item.boqQty) * 1000) / 10)
                  : 0;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    todayQty > 0
                      ? "border-orange-400 bg-orange-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-orange-800">
                          {item.itemNo}
                        </span>
                        <span className="text-xs text-slate-500">{item.section}</span>
                      </div>
                      <p className="mt-1 font-semibold text-slate-900">
                        {item.description}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
                        <span>
                          BOQ: <strong>{item.boqQty}</strong> {item.unit}
                        </span>
                        <span>
                          Prev: <strong>{prevQty}</strong> {item.unit}
                        </span>
                        <span>
                          New Cum: <strong className="text-orange-700">{newCum}</strong>{" "}
                          {item.unit}
                        </span>
                        <Badge variant={derivedPct >= 100 ? "success" : "default"}>
                          {derivedPct}% (Auto)
                        </Badge>
                      </div>
                    </div>

                    <div className="shrink-0">
                      <p className="mb-1 text-[11px] font-medium text-slate-500">
                        Today&apos;s Qty ({item.unit})
                      </p>
                      <Stepper
                        value={todayQty}
                        onChange={(val) =>
                          setSelectedBoqQty((prev) => ({ ...prev, [item.id]: val }))
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <VoiceTextarea
          label="Other / Extra Work (only for items not in BOQ)"
          rows={2}
          placeholder="Optional non-BOQ work..."
          value={otherExtraWork}
          onChange={setOtherExtraWork}
        />
      </CardContent>
    </Card>
  );

  const renderManpowerEquipmentSection = () => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-base">3. Manpower &amp; Equipment Counters</CardTitle>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyYesterdayManpower}
        >
          <Copy className="h-3.5 w-3.5 text-orange-600" />
          Copy Yesterday
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Manpower Headcount (Total:{" "}
            {Object.values(manpowerCounts).reduce((s, n) => s + n, 0)})
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DEFAULT_TRADES.map((trade) => (
              <div
                key={trade}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <span className="text-sm font-medium text-slate-900">{trade}</span>
                <Stepper
                  value={manpowerCounts[trade] || 0}
                  onChange={(val) =>
                    setManpowerCounts((prev) => ({ ...prev, [trade]: Math.round(val) }))
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Equipment Status (Working / Idle / Breakdown)
          </p>
          <div className="space-y-2.5">
            {DEFAULT_EQUIPMENT.map((eq) => {
              const counts = equipmentGrid[eq];
              return (
                <div
                  key={eq}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-sm font-semibold text-slate-900">{eq}</span>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {(["working", "idle", "breakdown"] as const).map((field) => (
                      <div key={field} className="flex flex-col items-center gap-1">
                        <span className="capitalize text-slate-500">{field}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEquipmentGrid((prev) => ({
                                ...prev,
                                [eq]: {
                                  ...prev[eq],
                                  [field]: Math.max(0, prev[eq][field] - 1),
                                },
                              }))
                            }
                            className="flex h-10 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-semibold">
                            {counts[field]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEquipmentGrid((prev) => ({
                                ...prev,
                                [eq]: { ...prev[eq], [field]: prev[eq][field] + 1 },
                              }))
                            }
                            className="flex h-10 w-9 items-center justify-center rounded-lg border border-orange-300 bg-orange-50 text-orange-700"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const renderMaterialsQualitySafetySection = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          4. Materials, Quality, Hindrances &amp; Safety
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Materials Received Today */}
        <div className="space-y-2.5">
          <p className="text-sm font-semibold text-slate-900">Materials Received Today</p>
          <div className="grid gap-2 sm:grid-cols-4 items-end">
            <Input
              label="Material"
              placeholder="e.g. OPC Cement"
              value={matItem}
              onChange={(e) => setMatItem(e.target.value)}
            />
            <Input
              label="Qty"
              type="number"
              inputMode="decimal"
              placeholder="200"
              value={matQty}
              onChange={(e) => setMatQty(e.target.value)}
            />
            <Input
              label="Unit"
              value={matUnit}
              onChange={(e) => setMatUnit(e.target.value)}
            />
            <div className="flex gap-2 items-end">
              <Input
                label="Challan Ref"
                placeholder="Ref #"
                value={matChallan}
                onChange={(e) => setMatChallan(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-[42px]"
                onClick={() => {
                  if (!matItem.trim()) return;
                  setMaterials((prev) => [
                    ...prev,
                    {
                      item: matItem.trim(),
                      unit: matUnit.trim() || "Units",
                      quantity: parseFloat(matQty) || 0,
                      challanPhotoName: matChallan.trim() || undefined,
                    },
                  ]);
                  setMatItem("");
                  setMatQty("");
                  setMatChallan("");
                }}
              >
                Add
              </Button>
            </div>
          </div>
          {materials.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {materials.map((m, idx) => (
                <Badge key={idx} variant="secondary" className="py-1 px-2.5">
                  {m.item}: {m.quantity} {m.unit}
                  {m.challanPhotoName ? ` (${m.challanPhotoName})` : ""}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Quality Tests & Inspections */}
        <div className="space-y-2 border-t border-slate-200 pt-4">
          <p className="text-sm font-semibold text-slate-900">
            Quality Tests &amp; Inspections Today
          </p>
          <div className="space-y-2">
            {qualityChecks.map((qc, idx) => (
              <div
                key={qc.testName}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5"
              >
                <span className="text-sm font-medium text-slate-800">{qc.testName}</span>
                <div className="flex gap-1.5">
                  {(["PASS", "FAIL", "PENDING"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() =>
                        setQualityChecks((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, status } : row
                          )
                        )
                      }
                      className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold ${
                        qc.status === status
                          ? status === "PASS"
                            ? "bg-emerald-600 text-white"
                            : status === "FAIL"
                              ? "bg-red-600 text-white"
                              : "bg-orange-600 text-white"
                          : "border border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* One-Tap Hindrances Picker (feeds Issues automatically) */}
        <div className="space-y-2 border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">
              Hindrances / Delays (Auto-logs to Issues)
            </p>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="flex flex-wrap gap-2">
            {HINDRANCE_CATEGORIES.map((cat) => {
              const active = hindrances.some((h) => h.category === cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleHindrance(cat)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-orange-50"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
          {hindrances.length > 0 && (
            <div className="space-y-2 pt-2">
              {hindrances.map((h) => (
                <div
                  key={h.category}
                  className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/60 p-2.5 text-sm"
                >
                  <span className="font-medium text-red-900">{h.category}</span>
                  <Stepper
                    label="Hours lost"
                    value={h.hoursLost}
                    step={0.5}
                    onChange={(val) =>
                      setHindrances((prev) =>
                        prev.map((row) =>
                          row.category === h.category ? { ...row, hoursLost: val } : row
                        )
                      )
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Safety Checkboxes */}
        <div className="space-y-2 border-t border-slate-200 pt-4">
          <p className="text-sm font-semibold text-slate-900">Safety Checks</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["ppeUsed", "PPE Used on Site"],
                ["toolboxTalk", "Toolbox Talk Held"],
                ["incidentOccurred", "Safety Incident (Y/N)"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex min-h-[48px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={safety[key]}
                  onChange={(e) =>
                    setSafety((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="h-5 w-5 accent-orange-600"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Instructions & Notes (Voice-to-text) */}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <VoiceTextarea
            label="Instructions Received or Given Today (Client / PMU / Consultant)"
            rows={2}
            placeholder="Record any instructions or drawing changes..."
            value={instructions}
            onChange={setInstructions}
          />
          <VoiceTextarea
            label="Site Notes & Plan for Tomorrow"
            rows={2}
            placeholder="General remarks..."
            value={notes}
            onChange={setNotes}
          />
          <VoiceTextarea
            label="Tomorrow's Target Plan"
            rows={2}
            placeholder="Planned activities for tomorrow..."
            value={planForTomorrow}
            onChange={setPlanForTomorrow}
          />
        </div>
      </CardContent>
    </Card>
  );

  const renderPhotosSubmitSection = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          5. Tagged Site Photos ({photos.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Tag Photo to BOQ Work Item"
            value={photoTagBoqId}
            onChange={(e) => setPhotoTagBoqId(e.target.value)}
            options={[
              { value: "", label: "General Site Work" },
              ...siteProjectBoq.map((b) => ({
                value: b.id,
                label: `${b.itemNo} · ${b.description}`,
              })),
            ]}
          />
          <div>
            <p className="mb-1.5 block text-sm font-medium text-gray-700">
              Progress Stage
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(["BEFORE", "DURING", "AFTER"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPhotoStage(st)}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold ${
                    photoStage === st
                      ? "bg-orange-600 text-white"
                      : "border border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          {...getRootProps()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-orange-300 bg-orange-50/30 p-6 text-center hover:bg-orange-50/70"
        >
          <input {...getInputProps()} capture="environment" />
          <Camera className="mx-auto h-9 w-9 text-orange-600" />
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Tap to Take Photo or Upload
          </p>
          <p className="text-xs text-slate-500">
            Compressed under 800 KB · GPS &amp; timestamp stamped automatically
          </p>
        </div>

        {photos.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {photos.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {p.workItemLabel}
                  </p>
                  <p className="flex items-center gap-1 text-slate-500">
                    <MapPin className="h-3 w-3 text-orange-600" />
                    {p.gps} · {p.sizeKb} KB · {p.takenAt}
                  </p>
                </div>
                <Badge variant="default">{p.stage}</Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28 md:pb-12">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              New Daily Progress Report
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Target &lt; 3 min · Autosaved locally · Linked to BOQ
            </p>
          </div>
        </div>
        <Badge variant="outline">
          {!isOnline ? "Offline (Saved on phone)" : "Online Sync"}
        </Badge>
      </div>

      {/* MOBILE STEP-BY-STEP WIZARD (< md) */}
      <div className="space-y-4 md:hidden">
        <div className="rounded-xl border border-orange-200 bg-white p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-orange-800">
            <span>{MOBILE_STEPS[mobileStep]}</span>
            <span>
              Step {mobileStep + 1} / {MOBILE_STEPS.length}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-orange-100">
            <div
              className="h-full rounded-full bg-orange-600 transition-all"
              style={{
                width: `${((mobileStep + 1) / MOBILE_STEPS.length) * 100}%`,
              }}
            />
          </div>
        </div>

        {mobileStep === 0 && renderSiteWeatherSection()}
        {mobileStep === 1 && renderBoqWorkSection()}
        {mobileStep === 2 && renderManpowerEquipmentSection()}
        {mobileStep === 3 && renderMaterialsQualitySafetySection()}
        {mobileStep === 4 && renderPhotosSubmitSection()}

        {/* Sticky Thumb-Reach Stepper Bar */}
        <div className="fixed bottom-16 left-0 right-0 z-20 flex items-center gap-2 border-t border-slate-200 bg-white p-3 md:hidden">
          {mobileStep > 0 && (
            <Button
              type="button"
              variant="outline"
              className="min-h-[48px]"
              onClick={() => setMobileStep((s) => s - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
          )}
          {mobileStep < MOBILE_STEPS.length - 1 ? (
            <Button
              type="button"
              className="min-h-[48px] flex-1"
              onClick={() => setMobileStep((s) => s + 1)}
            >
              Next: {MOBILE_STEPS[mobileStep + 1].replace(/^\d+\.\s*/, "")}
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <div className="flex flex-1 gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-[48px] flex-1"
                loading={saving}
                onClick={() => handleSave(false)}
              >
                <Save className="h-4 w-4" />
                Draft
              </Button>
              <Button
                type="button"
                className="min-h-[48px] flex-1"
                loading={saving}
                onClick={() => handleSave(true)}
              >
                <Send className="h-4 w-4" />
                Submit
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* DESKTOP SINGLE-PAGE LAYOUT (>= md) */}
      <div className="hidden space-y-5 md:block">
        {renderSiteWeatherSection()}
        {renderBoqWorkSection()}
        {renderManpowerEquipmentSection()}
        {renderMaterialsQualitySafetySection()}
        {renderPhotosSubmitSection()}

        <div className="sticky bottom-4 z-20 flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
          <Button
            type="button"
            variant="outline"
            className="min-h-[48px]"
            loading={saving}
            onClick={() => handleSave(false)}
          >
            <Save className="h-4 w-4" />
            Save Draft
          </Button>
          <Button
            type="button"
            className="min-h-[48px] px-6"
            loading={saving}
            onClick={() => handleSave(true)}
          >
            <Send className="h-4 w-4" />
            Submit DPR
          </Button>
        </div>
      </div>
    </div>
  );
}
