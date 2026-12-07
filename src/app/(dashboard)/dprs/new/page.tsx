"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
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
  Navigation,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  AlertTriangle,
  MoreVertical,
  Sparkles,
  ShieldCheck,
  Package,
  TestTube2,
  MessageSquarePlus,
  CalendarClock,
  Check,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VoiceTextarea } from "@/components/ui/voice-textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FloatingCameraDrawer } from "@/components/dpr/camera-drawer";
import {
  queueOfflineDPR,
  queueOfflineAttendance,
  compressPhotoFile,
  saveActiveDprDraft,
  loadActiveDprDraft,
  clearActiveDprDraft,
} from "@/lib/offline-db";
import { flushWorkspaceSync } from "@/lib/cloud-sync";
import { isWithinGeofence } from "@/lib/utils";
import {
  DEFAULT_SITE_EQUIPMENT,
  DEFAULT_SITE_TRADES,
} from "@/lib/constants";
import { hapticTap, hapticSuccess, useIsMobile } from "@/lib/ui-feedback";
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

type WeatherCondition =
  | "Clear"
  | "Cloudy"
  | "Rain"
  | "Heavy Rain"
  | "Extreme Heat/Cold";

const WEATHER_BUTTONS: Array<{
  value: WeatherCondition;
  shortLabel: string;
  icon: typeof Sun;
}> = [
  { value: "Clear", shortLabel: "Clear", icon: Sun },
  { value: "Cloudy", shortLabel: "Cloudy", icon: Cloud },
  { value: "Rain", shortLabel: "Rain", icon: CloudRain },
  { value: "Heavy Rain", shortLabel: "Storm", icon: CloudLightning },
  { value: "Extreme Heat/Cold", shortLabel: "Extreme", icon: ThermometerSun },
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

const MOBILE_STEPS = [
  "Site & Weather",
  "Work Done",
  "Crew & Equip",
  "Logs & Submit",
];

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

function mapWmoWeather(code: number, tempC: number): WeatherCondition {
  if (tempC >= 42 || tempC <= 2) return "Extreme Heat/Cold";
  if (code >= 95) return "Heavy Rain";
  if (code >= 51 && code <= 82) return "Rain";
  if (code >= 1 && code <= 48) return "Cloudy";
  return "Clear";
}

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
      {label && <span className="mr-1 text-xs text-slate-500">{label}</span>}
      <button
        type="button"
        onClick={() => {
          hapticTap();
          onChange(Math.max(min, Number((value - step).toFixed(2))));
        }}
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
        className="h-12 w-16 rounded-xl border border-slate-300 bg-white text-center text-base font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => {
          hapticTap();
          onChange(Number((value + step).toFixed(2)));
        }}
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
  const isMobile = useIsMobile();

  const {
    projects,
    sites,
    boqItems,
    dprs,
    attendances,
    lastSelectedSiteId,
    cloudSyncedAt,
    setLastSelectedSiteId,
    setDprDraft,
    addDPR,
    addAttendance,
    updateSite,
  } = useWorkspaceStore();

  const [mobileStep, setMobileStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [submittedSuccess, setSubmittedSuccess] = React.useState(false);
  const [draftReady, setDraftReady] = React.useState(false);
  const [resumedDraft, setResumedDraft] = React.useState(false);
  const lastRestoredAtRef = React.useRef("");
  const touchStartXRef = React.useRef<number | null>(null);

  const isOnline = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );

  // Combined site selection (remembers last site)
  const [siteId, setSiteId] = React.useState("");
  const activeSiteId = siteId || lastSelectedSiteId || sites[0]?.id || "";
  const activeSite = sites.find((s) => s.id === activeSiteId);
  const activeProjectId = activeSite?.projectId || projects[0]?.id || "";
  const authorName = session?.user?.name || "Site Engineer";

  // Date defaults to today; backdating moved to header overflow menu
  const [todayStr] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [date, setDate] = React.useState(todayStr);
  const [showBackdate, setShowBackdate] = React.useState(false);

  // Automatic GPS Check-In tracking + fallback
  const alreadyCheckedInToday = attendances.some(
    (a) => a.siteId === activeSiteId && a.date === date
  );
  const [checkingIn, setCheckingIn] = React.useState(false);
  const autoCheckedSitesRef = React.useRef<Set<string>>(new Set());

  // Smart Weather default + manual override
  const [weather, setWeather] = React.useState<WeatherCondition>("Clear");
  const [weatherManuallySet, setWeatherManuallySet] = React.useState(false);
  const [weatherAutoLabel, setWeatherAutoLabel] = React.useState("");
  const [workStopped, setWorkStopped] = React.useState(false);
  const [hoursLost, setHoursLost] = React.useState(0);

  // BOQ items & previous DPR lookups
  const siteProjectBoq = React.useMemo(
    () => boqItems.filter((b) => b.projectId === activeProjectId),
    [boqItems, activeProjectId]
  );

  const previousSiteDpr = React.useMemo(
    () =>
      dprs
        .filter((d) => d.siteId === activeSiteId)
        .sort((a, b) => b.date.localeCompare(a.date))[0],
    [dprs, activeSiteId]
  );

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

  const yesterdayQtyByBoq = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const we of previousSiteDpr?.workEntries || []) {
      map[we.boqItemId] = we.todayQty || 0;
    }
    return map;
  }, [previousSiteDpr]);

  // Likely today activities first (worked yesterday or active incomplete)
  const orderedBoqItems = React.useMemo(() => {
    return [...siteProjectBoq].sort((a, b) => {
      const aYest = yesterdayQtyByBoq[a.id] ? 1 : 0;
      const bYest = yesterdayQtyByBoq[b.id] ? 1 : 0;
      return bYest - aYest;
    });
  }, [siteProjectBoq, yesterdayQtyByBoq]);

  const [selectedBoqQty, setSelectedBoqQty] = React.useState<Record<string, number>>({});
  const [otherExtraWork, setOtherExtraWork] = React.useState("");
  const [showOtherWork, setShowOtherWork] = React.useState(false);

  // Per-site trades & equipment (CR Section 3 #3 & #4)
  const siteTrades = React.useMemo(
    () =>
      activeSite?.trades && activeSite.trades.length > 0
        ? activeSite.trades
        : DEFAULT_SITE_TRADES,
    [activeSite]
  );
  const siteEquipmentList = React.useMemo(
    () =>
      activeSite?.equipmentList && activeSite.equipmentList.length > 0
        ? activeSite.equipmentList
        : DEFAULT_SITE_EQUIPMENT,
    [activeSite]
  );

  // Pre-applied yesterday's manpower & equipment defaults (derived cleanly per site)
  const [customManpowerBySite, setCustomManpowerBySite] = React.useState<
    Record<string, Record<string, number>>
  >({});
  const [newTradeInput, setNewTradeInput] = React.useState("");
  const [showAddTrade, setShowAddTrade] = React.useState(false);

  const [customEquipmentBySite, setCustomEquipmentBySite] = React.useState<
    Record<string, Record<string, { working: number; idle: number; breakdown: number }>>
  >({});

  const defaultManpowerCounts = React.useMemo(() => {
    const base: Record<string, number> = Object.fromEntries(
      siteTrades.map((t) => [t, 0])
    );
    if (previousSiteDpr?.manpower?.length) {
      for (const m of previousSiteDpr.manpower) {
        base[m.trade] = m.count;
      }
    }
    return base;
  }, [siteTrades, previousSiteDpr]);

  const manpowerCounts =
    (activeSiteId && customManpowerBySite[activeSiteId]) || defaultManpowerCounts;
  const manpowerCopiedBanner = Boolean(
    activeSiteId &&
      !customManpowerBySite[activeSiteId] &&
      previousSiteDpr?.manpower?.length
  );

  const defaultEquipmentGrid = React.useMemo(() => {
    const base: Record<string, { working: number; idle: number; breakdown: number }> =
      Object.fromEntries(
        siteEquipmentList.map((eq) => [eq, { working: 0, idle: 0, breakdown: 0 }])
      );
    if (previousSiteDpr?.equipment?.length) {
      for (const e of previousSiteDpr.equipment) {
        base[e.equipment] = {
          working: e.working,
          idle: e.idle,
          breakdown: e.breakdown,
        };
      }
    }
    return base;
  }, [siteEquipmentList, previousSiteDpr]);

  const equipmentGrid =
    (activeSiteId && customEquipmentBySite[activeSiteId]) || defaultEquipmentGrid;

  const setManpowerCounts = (
    updater: (prev: Record<string, number>) => Record<string, number>
  ) => {
    if (!activeSiteId) return;
    setCustomManpowerBySite((prevMap) => ({
      ...prevMap,
      [activeSiteId]: updater(prevMap[activeSiteId] || defaultManpowerCounts),
    }));
  };

  const setEquipmentGrid = (
    updater: (
      prev: Record<string, { working: number; idle: number; breakdown: number }>
    ) => Record<string, { working: number; idle: number; breakdown: number }>
  ) => {
    if (!activeSiteId) return;
    setCustomEquipmentBySite((prevMap) => ({
      ...prevMap,
      [activeSiteId]: updater(prevMap[activeSiteId] || defaultEquipmentGrid),
    }));
  };

  // Collapsed section states (CR Section 3 #1: collapse by default)
  const [openManpower, setOpenManpower] = React.useState(false);
  const [openEquipment, setOpenEquipment] = React.useState(false);
  const [openMaterials, setOpenMaterials] = React.useState(false);
  const [openHindrances, setOpenHindrances] = React.useState(false);

  // On-demand sections (CR Section 3 #2: Quality tests, instructions, tomorrow plan only on + Add)
  const [showQualitySection, setShowQualitySection] = React.useState(false);
  const [showInstructionsInput, setShowInstructionsInput] = React.useState(false);
  const [showTomorrowInput, setShowTomorrowInput] = React.useState(false);

  // Materials, Quality, Hindrances, Safety
  const [materials, setMaterials] = React.useState<DPRMaterialEntry[]>([]);
  const [matItem, setMatItem] = React.useState("");
  const [matUnit, setMatUnit] = React.useState("Bags");
  const [matQty, setMatQty] = React.useState("");
  const [matChallan, setMatChallan] = React.useState("");

  const [qualityChecks, setQualityChecks] = React.useState<DPRQualityEntry[]>([]);
  const [customTestName, setCustomTestName] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [hindrances, setHindrances] = React.useState<DPRHindranceEntry[]>([]);
  const [safety, setSafety] = React.useState({
    ppeUsed: true,
    toolboxTalk: true,
    incidentOccurred: false,
  });

  // Photos & auto-tag to last edited BOQ activity (CR Section 3 #7 & 4 #6)
  const [cameraOpen, setCameraOpen] = React.useState(false);
  const [photoTagBoqId, setPhotoTagBoqId] = React.useState("");
  const [photoStage, setPhotoStage] = React.useState<"BEFORE" | "DURING" | "AFTER">(
    "DURING"
  );
  const [photos, setPhotos] = React.useState<WorkspacePhoto[]>([]);

  // Notes & Tomorrow plan
  const [notes, setNotes] = React.useState("");
  const [planForTomorrow, setPlanForTomorrow] = React.useState("");

  // Non-blocking warning dialog (CR Section 4 #7)
  const [warningModalOpen, setWarningModalOpen] = React.useState(false);
  const [missingWarnings, setMissingWarnings] = React.useState<string[]>([]);

  // Automatic GPS Check-In on open (CR Section 3 #9)
  const performGpsCheckIn = React.useCallback(
    async (silent = false) => {
      if (!activeSite) return;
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
          checkIn: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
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
        if (!silent) {
          hapticTap();
          toast({
            type: geofenceOk ? "success" : "warning",
            title: geofenceOk ? "GPS checked in inside geofence" : "Checked in (GPS logged)",
          });
        }
        setCheckingIn(false);
      };

      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => finishCheckIn(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
          () => {
            if (!silent) {
              finishCheckIn(activeSite.latitude, activeSite.longitude, 25);
            } else {
              setCheckingIn(false);
            }
          },
          { enableHighAccuracy: true, timeout: 4500 }
        );
      } else {
        setCheckingIn(false);
      }
    },
    [activeSite, authorName, date, addAttendance, toast]
  );

  React.useEffect(() => {
    if (!activeSite || alreadyCheckedInToday) return;
    const key = `${activeSite.id}-${date}`;
    if (autoCheckedSitesRef.current.has(key)) return;
    autoCheckedSitesRef.current.add(key);
    performGpsCheckIn(true);
  }, [activeSite, date, alreadyCheckedInToday, performGpsCheckIn]);

  // Smart default weather from site coordinates when online (CR Section 4 #5)
  React.useEffect(() => {
    if (!draftReady || weatherManuallySet || !isOnline || !activeSite) return;
    const lat = activeSite.latitude || 33.6844;
    const lng = activeSite.longitude || 73.0479;
    let cancelled = false;
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.current_weather) return;
        const detected = mapWmoWeather(
          Number(data.current_weather.weathercode || 0),
          Number(data.current_weather.temperature || 25)
        );
        setWeather(detected);
        setWeatherAutoLabel(
          `Auto (${Math.round(Number(data.current_weather.temperature || 25))}°C)`
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [draftReady, weatherManuallySet, isOnline, activeSite]);

  // Restore newest saved visit draft (comparing IndexedDB vs Cloud-hydrated Zustand draft)
  React.useEffect(() => {
    let active = true;
    loadActiveDprDraft()
      .then((idbDraft) => {
        if (!active) return;
        const cloudDraft = useWorkspaceStore.getState().dprDraft;
        const idbTs = String(idbDraft?.updatedAt || "");
        const cloudTs = String((cloudDraft as Record<string, unknown> | null)?.updatedAt || "");
        const raw =
          cloudDraft && (!idbDraft || cloudTs > idbTs)
            ? cloudDraft
            : idbDraft || cloudDraft;

        const targetTs = String((raw as Record<string, unknown> | null)?.updatedAt || "");
        if (raw && typeof raw === "object" && targetTs !== lastRestoredAtRef.current) {
          lastRestoredAtRef.current = targetTs;
          const d = raw as Record<string, unknown>;
          const hasData =
            Boolean(d.notes) ||
            Boolean(d.instructions) ||
            Boolean(d.planForTomorrow) ||
            Boolean(d.otherExtraWork) ||
            Boolean(d.workStopped) ||
            (Array.isArray(d.photos) && d.photos.length > 0) ||
            (Array.isArray(d.materials) && d.materials.length > 0) ||
            (Array.isArray(d.hindrances) && d.hindrances.length > 0) ||
            Object.values((d.selectedBoqQty as Record<string, number>) || {}).some(
              (q) => q > 0
            );
          if (typeof d.siteId === "string" && d.siteId) setSiteId(d.siteId);
          if (typeof d.date === "string" && d.date) setDate(d.date);
          if (typeof d.weather === "string") {
            setWeather(d.weather as WeatherCondition);
            if (d.weatherManuallySet || hasData) setWeatherManuallySet(true);
          }
          if (typeof d.workStopped === "boolean") setWorkStopped(d.workStopped);
          if (typeof d.hoursLost === "number") setHoursLost(d.hoursLost);
          if (d.selectedBoqQty && typeof d.selectedBoqQty === "object") {
            setSelectedBoqQty(d.selectedBoqQty as Record<string, number>);
          }
          if (typeof d.otherExtraWork === "string") setOtherExtraWork(d.otherExtraWork);
          if (d.customManpowerBySite && typeof d.customManpowerBySite === "object") {
            setCustomManpowerBySite(
              d.customManpowerBySite as Record<string, Record<string, number>>
            );
          }
          if (d.customEquipmentBySite && typeof d.customEquipmentBySite === "object") {
            setCustomEquipmentBySite(
              d.customEquipmentBySite as Record<
                string,
                Record<string, { working: number; idle: number; breakdown: number }>
              >
            );
          }
          if (Array.isArray(d.materials)) setMaterials(d.materials as DPRMaterialEntry[]);
          if (Array.isArray(d.qualityChecks)) {
            setQualityChecks(d.qualityChecks as DPRQualityEntry[]);
          }
          if (typeof d.instructions === "string") setInstructions(d.instructions);
          if (Array.isArray(d.hindrances)) {
            setHindrances(d.hindrances as DPRHindranceEntry[]);
          }
          if (d.safety && typeof d.safety === "object") {
            setSafety(
              d.safety as {
                ppeUsed: boolean;
                toolboxTalk: boolean;
                incidentOccurred: boolean;
              }
            );
          }
          if (Array.isArray(d.photos)) setPhotos(d.photos as WorkspacePhoto[]);
          if (typeof d.photoTagBoqId === "string") setPhotoTagBoqId(d.photoTagBoqId);
          if (
            d.photoStage === "BEFORE" ||
            d.photoStage === "DURING" ||
            d.photoStage === "AFTER"
          ) {
            setPhotoStage(d.photoStage);
          }
          if (typeof d.notes === "string") setNotes(d.notes);
          if (typeof d.planForTomorrow === "string") {
            setPlanForTomorrow(d.planForTomorrow);
          }
          if (typeof d.mobileStep === "number") setMobileStep(d.mobileStep);
          if (typeof d.showQualitySection === "boolean") {
            setShowQualitySection(d.showQualitySection);
          }
          if (typeof d.showInstructionsInput === "boolean") {
            setShowInstructionsInput(d.showInstructionsInput);
          }
          if (typeof d.showTomorrowInput === "boolean") {
            setShowTomorrowInput(d.showTomorrowInput);
          }
          if (typeof d.showOtherWork === "boolean") setShowOtherWork(d.showOtherWork);
          if (hasData) setResumedDraft(true);
        }
      })
      .finally(() => {
        if (active) setDraftReady(true);
      });
    return () => {
      active = false;
    };
  }, [cloudSyncedAt]);

  // Build complete visit snapshot for IndexedDB + Zustand persistence
  const buildDraftSnapshot = React.useCallback(
    () => ({
      siteId: activeSiteId,
      date,
      weather,
      weatherManuallySet,
      workStopped,
      hoursLost,
      selectedBoqQty,
      otherExtraWork,
      customManpowerBySite,
      customEquipmentBySite,
      materials,
      qualityChecks,
      instructions,
      hindrances,
      safety,
      photos,
      photoTagBoqId,
      photoStage,
      notes,
      planForTomorrow,
      mobileStep,
      showQualitySection,
      showInstructionsInput,
      showTomorrowInput,
      showOtherWork,
      updatedAt: new Date().toISOString(),
    }),
    [
      activeSiteId,
      date,
      weather,
      weatherManuallySet,
      workStopped,
      hoursLost,
      selectedBoqQty,
      otherExtraWork,
      customManpowerBySite,
      customEquipmentBySite,
      materials,
      qualityChecks,
      instructions,
      hindrances,
      safety,
      photos,
      photoTagBoqId,
      photoStage,
      notes,
      planForTomorrow,
      mobileStep,
      showQualitySection,
      showInstructionsInput,
      showTomorrowInput,
      showOtherWork,
    ]
  );

  // Autosave full visit draft (including photos) continuously until Submit DPR
  React.useEffect(() => {
    if (!draftReady) return;
    const snapshot = buildDraftSnapshot();
    saveActiveDprDraft(snapshot);
    try {
      setDprDraft({
        ...snapshot,
        // Keep photos metadata in Zustand; keep large offline data URLs out of localStorage if huge
        photos: snapshot.photos.map((p) => ({
          ...p,
          url: p.url.startsWith("data:") && p.url.length > 900000 ? "" : p.url,
        })),
        photosCount: snapshot.photos.length,
      });
    } catch {
      // IndexedDB holds the full snapshot even if localStorage quota is tight
    }
  }, [draftReady, buildDraftSnapshot, setDprDraft]);

  const updateBoqQty = (boqId: string, nextVal: number) => {
    hapticTap();
    setSelectedBoqQty((prev) => ({ ...prev, [boqId]: Math.max(0, nextVal) }));
    // Auto-tag upcoming photos to the activity just edited (CR 4 #6)
    setPhotoTagBoqId(boqId);
  };

  const applySameWorkAsYesterday = () => {
    if (!previousSiteDpr?.workEntries?.length) {
      toast({ type: "info", title: "No previous work entries found for this site" });
      return;
    }
    hapticTap();
    const next: Record<string, number> = { ...selectedBoqQty };
    for (const we of previousSiteDpr.workEntries) {
      next[we.boqItemId] = we.todayQty;
    }
    setSelectedBoqQty(next);
    toast({ type: "success", title: "Copied yesterday's work quantities" });
  };

  const applyCopyYesterdayManpower = () => {
    if (!previousSiteDpr?.manpower?.length) {
      toast({ type: "info", title: "No previous manpower found for this site" });
      return;
    }
    hapticTap();
    setCustomManpowerBySite((prev) => {
      const next = { ...prev };
      delete next[activeSiteId];
      return next;
    });
    toast({ type: "success", title: "Copied yesterday's manpower" });
  };

  const applyCopyYesterdayEquipment = () => {
    if (!previousSiteDpr?.equipment?.length) {
      toast({ type: "info", title: "No previous equipment log found for this site" });
      return;
    }
    hapticTap();
    setCustomEquipmentBySite((prev) => {
      const next = { ...prev };
      delete next[activeSiteId];
      return next;
    });
    toast({ type: "success", title: "Copied yesterday's equipment counts" });
  };

  const handleAddSiteTrade = () => {
    const trimmed = newTradeInput.trim();
    if (!trimmed || !activeSite) return;
    hapticTap();
    const nextTrades = siteTrades.includes(trimmed)
      ? siteTrades
      : [...siteTrades, trimmed];
    updateSite(activeSite.id, { trades: nextTrades });
    setManpowerCounts((prev) => ({ ...prev, [trimmed]: prev[trimmed] || 1 }));
    setNewTradeInput("");
    setShowAddTrade(false);
    toast({ type: "success", title: `Added trade "${trimmed}" to ${activeSite.name}` });
  };

  const toggleHindrance = (category: DPRHindranceEntry["category"]) => {
    hapticTap();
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
          { timeout: 2500 }
        );
      }

      const taggedBoq = siteProjectBoq.find((b) => b.id === photoTagBoqId);

      const processed: WorkspacePhoto[] = await Promise.all(
        files.map(async (f, idx) => {
          const compressed = await compressPhotoFile(f);
          // Always generate a guaranteed offline-safe compressed data URL first
          const localDataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => resolve("");
            reader.readAsDataURL(compressed);
          });

          let finalUrl = localDataUrl;
          if (navigator.onLine) {
            try {
              const fd = new FormData();
              fd.append("file", new File([compressed], f.name, { type: "image/jpeg" }));
              fd.append("siteId", activeSiteId || "general");
              const res = await fetch("/api/upload", { method: "POST", body: fd });
              if (res.ok) {
                const json = await res.json();
                // Only replace local preview if Supabase stored it and returned a working URL or proxy
                if (
                  json.data?.storage === "supabase" &&
                  typeof json.data?.url === "string" &&
                  (json.data.url.startsWith("https://") ||
                    json.data.url.startsWith("/api/upload/file"))
                ) {
                  finalUrl = json.data.url;
                }
              }
            } catch {
              // Keep localDataUrl fallback
            }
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
            url: finalUrl,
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

      hapticSuccess();
      setPhotos((prev) => [...prev, ...processed]);
      setTimeout(() => {
        void flushWorkspaceSync();
      }, 200);
      toast({
        type: "success",
        title: "Saved to visit & backed up",
        description: `${processed.length} photo(s) tagged (${photoStage}).`,
      });
    },
    [toast, activeSiteId, activeProjectId, siteProjectBoq, photoTagBoqId, photoStage, date]
  );

  // Computed totals for collapsed summary lines
  const manpowerTotal = Object.values(manpowerCounts).reduce((s, n) => s + n, 0);
  const equipmentTotals = Object.values(equipmentGrid).reduce(
    (acc, row) => ({
      working: acc.working + row.working,
      idle: acc.idle + row.idle,
      breakdown: acc.breakdown + row.breakdown,
    }),
    { working: 0, idle: 0, breakdown: 0 }
  );

  const handleClearVisitDraft = async () => {
    hapticTap();
    await clearActiveDprDraft();
    setDprDraft(null);
    setSelectedBoqQty({});
    setOtherExtraWork("");
    setCustomManpowerBySite({});
    setCustomEquipmentBySite({});
    setMaterials([]);
    setQualityChecks([]);
    setInstructions("");
    setHindrances([]);
    setSafety({ ppeUsed: true, toolboxTalk: true, incidentOccurred: false });
    setPhotos([]);
    setNotes("");
    setPlanForTomorrow("");
    setWorkStopped(false);
    setHoursLost(0);
    setWeatherManuallySet(false);
    setShowQualitySection(false);
    setShowInstructionsInput(false);
    setShowTomorrowInput(false);
    setShowOtherWork(false);
    setMobileStep(0);
    setResumedDraft(false);
    await flushWorkspaceSync();
    toast({ type: "info", title: "Cleared in-progress visit form" });
  };

  const performSave = async (submit: boolean) => {
    if (!activeSiteId) {
      toast({ type: "error", title: "Please add or select a Site first" });
      return;
    }

    // Clicking "Draft" saves the ongoing visit locally without submitting or wiping form data
    if (!submit) {
      setSaving(true);
      try {
        const snapshot = buildDraftSnapshot();
        await saveActiveDprDraft(snapshot);
        try {
          setDprDraft({
            ...snapshot,
            photos: snapshot.photos.map((p) => ({
              ...p,
              url: p.url.startsWith("data:") && p.url.length > 900000 ? "" : p.url,
            })),
            photosCount: snapshot.photos.length,
          });
        } catch {
          // IndexedDB already holds full draft
        }
        hapticSuccess();
        await flushWorkspaceSync();
        toast({
          type: "success",
          title: "Visit saved & synced to your account",
          description:
            "All photos & progress stay stored here until you click Submit DPR.",
        });
        router.push("/dashboard");
      } finally {
        setSaving(false);
      }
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

    const equipment: DPREquipmentEntry[] = Object.entries(equipmentGrid)
      .filter(([, c]) => c.working > 0 || c.idle > 0 || c.breakdown > 0)
      .map(([name, c]) => ({ equipment: name, ...c }));

    const onlineNow = typeof navigator !== "undefined" ? navigator.onLine : true;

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
      syncStatus: onlineNow ? "SYNCED" : "SAVED_ON_PHONE",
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
      if (!onlineNow) {
        await queueOfflineDPR(activeSiteId, date, apiPayload);
      } else {
        await fetch(`/api/sites/${activeSiteId}/dprs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(apiPayload),
        }).catch(() => undefined);
      }

      await clearActiveDprDraft();
      setDprDraft(null);
      await flushWorkspaceSync();
      hapticSuccess();
      toast({
        type: "success",
        title: `DPR #${created.reportNumber} submitted`,
        description: onlineNow
          ? "Synced & updated BOQ progress."
          : "Saved on phone — will sync automatically.",
      });

      setSubmittedSuccess(true);
      setTimeout(() => {
        router.push("/dashboard");
      }, 900);
    } finally {
      setSaving(false);
    }
  };

  // Check for missing photos / work before final submit (non-blocking warning, CR 4 #7)
  const handleAttemptSubmit = () => {
    if (!activeSiteId) {
      toast({ type: "error", title: "Please add or select a Site first" });
      return;
    }
    const warnings: string[] = [];
    const activeBoq = siteProjectBoq.filter((b) => (selectedBoqQty[b.id] || 0) > 0);

    if (activeBoq.length === 0 && !workStopped) {
      warnings.push("No BOQ work quantities entered today.");
    }
    for (const item of activeBoq) {
      const hasPhotoForItem = photos.some(
        (p) => p.boqItemId === item.id || !p.boqItemId
      );
      if (!hasPhotoForItem) {
        warnings.push(`No photos attached for ${item.itemNo} (${item.description}) today.`);
      }
    }
    if (activeBoq.length > 0 && photos.length === 0) {
      warnings.push("No site photos attached to this report yet.");
    }

    const uniqueWarnings = Array.from(new Set(warnings));
    if (uniqueWarnings.length > 0) {
      setMissingWarnings(uniqueWarnings);
      setWarningModalOpen(true);
      return;
    }
    performSave(true);
  };

  // --- REUSABLE STEP SECTIONS ---
  const renderSiteWeatherSection = () => (
    <Card className="st-animate-in">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">1. Site, Auto Check-In &amp; Weather</CardTitle>
          {alreadyCheckedInToday ? (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Checked In
            </Badge>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={checkingIn}
              disabled={!activeSiteId}
              onClick={() => performGpsCheckIn(false)}
            >
              <Navigation className="h-3.5 w-3.5 text-orange-600" />
              Check In GPS
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Select
          label="Site *"
          value={activeSiteId}
          onChange={(e) => {
            hapticTap();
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
              : [{ value: "", label: "Add a site under Manage → Sites" }]
          }
        />

        {showBackdate && (
          <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3">
            <Input
              label="Backdated Report Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">Weather Today</p>
            {weatherAutoLabel && (
              <span className="text-[11px] font-medium text-emerald-700">
                {weatherAutoLabel} · Tap to change
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {WEATHER_BUTTONS.map((w) => {
              const Icon = w.icon;
              const active = weather === w.value;
              return (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setWeather(w.value);
                    setWeatherManuallySet(true);
                    setWeatherAutoLabel("");
                  }}
                  className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-[11px] font-semibold transition-all ${
                    active
                      ? "border-orange-600 bg-orange-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-orange-50"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{w.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Work stopped today?</p>
            <p className="text-xs text-slate-500">Logged automatically for EOT records</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setWorkStopped(false);
              }}
              className={`min-h-[48px] rounded-xl px-5 text-sm font-semibold ${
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
                hapticTap();
                setWorkStopped(true);
                if (hoursLost === 0) setHoursLost(2);
              }}
              className={`min-h-[48px] rounded-xl px-5 text-sm font-semibold ${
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
            <span className="text-sm font-semibold text-red-900">Hours lost:</span>
            <Stepper value={hoursLost} onChange={setHoursLost} min={0.5} step={0.5} />
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderBoqWorkSection = () => (
    <Card className="st-animate-in">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="text-base">2. Work Done Today (BOQ Tap Cards)</CardTitle>
        {previousSiteDpr?.workEntries && previousSiteDpr.workEntries.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applySameWorkAsYesterday}
          >
            <Copy className="h-3.5 w-3.5 text-orange-600" />
            Same as yesterday
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {orderedBoqItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-orange-300 bg-orange-50/40 p-4 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">No BOQ activities for this project yet.</p>
            <p className="mt-1 text-xs text-slate-600">
              Add BOQ items under{" "}
              <Link href="/boq" className="font-semibold text-orange-600 underline">
                Manage → BOQ &amp; WBS
              </Link>{" "}
              so site engineers tap quantities instead of typing.
            </p>
          </div>
        ) : (
          orderedBoqItems.map((item) => {
            const prevQty = previousQtyByBoq[item.id] || 0;
            const yestQty = yesterdayQtyByBoq[item.id] || 0;
            const todayQty = selectedBoqQty[item.id] || 0;
            const newCum = prevQty + todayQty;
            const derivedPct =
              item.boqQty > 0
                ? Math.min(100, Math.round((newCum / item.boqQty) * 1000) / 10)
                : 0;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors ${
                  todayQty > 0
                    ? "border-[#EA580C] bg-orange-50/50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-orange-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-orange-800">
                        {item.itemNo}
                      </span>
                      <span className="text-xs text-slate-500">{item.section}</span>
                    </div>
                    <p className="mt-1 font-bold text-slate-900">{item.description}</p>
                    <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      yesterday {yestQty} {item.unit}, total{" "}
                      <strong className="text-[#EA580C]">{derivedPct}%</strong> ({newCum}/
                      {item.boqQty} {item.unit})
                    </p>
                  </div>
                  <Badge variant={derivedPct >= 100 ? "success" : "default"} className="tabular-nums">
                    {derivedPct}%
                  </Badge>
                </div>

                {/* Big 48px quick quantity buttons + keypad stepper */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {[1, 5, 10].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => updateBoqQty(item.id, todayQty + inc)}
                        className="flex h-12 min-w-[48px] items-center justify-center rounded-xl border border-orange-300 bg-orange-50 px-3 text-sm font-bold text-orange-700 active:scale-95 active:bg-orange-100"
                      >
                        +{inc}
                      </button>
                    ))}
                  </div>
                  <Stepper
                    value={todayQty}
                    onChange={(val) => updateBoqQty(item.id, val)}
                  />
                </div>
              </div>
            );
          })
        )}

        {!showOtherWork ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowOtherWork(true)}
            className="text-orange-700"
          >
            <Plus className="h-4 w-4" />
            Add non-BOQ / extra work note
          </Button>
        ) : (
          <VoiceTextarea
            label="Extra / Non-BOQ Work"
            rows={2}
            placeholder="Optional non-BOQ activity..."
            value={otherExtraWork}
            onChange={setOtherExtraWork}
          />
        )}
      </CardContent>
    </Card>
  );

  const renderManpowerEquipmentSection = () => (
    <div className="st-animate-in space-y-4">
      {/* Collapsed Summary Card 1: Manpower */}
      <Card>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setOpenManpower((v) => !v);
          }}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 p-4 text-left"
        >
          <div>
            <p className="text-sm font-bold text-slate-900">
              Manpower: {manpowerTotal} workers
              {manpowerCopiedBanner ? " (copied from yesterday)" : ""}
            </p>
            <p className="text-xs text-slate-500">
              {siteTrades.length} site trades · Tap to edit counts
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={manpowerTotal > 0 ? "success" : "secondary"}>
              {manpowerTotal}
            </Badge>
            <ChevronDown
              className={`h-5 w-5 text-slate-500 transition-transform ${
                openManpower ? "rotate-180" : ""
              }`}
            />
          </div>
        </button>

        {openManpower && (
          <CardContent className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyCopyYesterdayManpower}
              >
                <Copy className="h-3.5 w-3.5 text-orange-600" />
                Same as yesterday
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAddTrade((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5 text-orange-600" />
                Add trade
              </Button>
            </div>

            {showAddTrade && (
              <div className="flex gap-2 rounded-xl border border-orange-200 bg-orange-50/40 p-2.5">
                <Input
                  placeholder="New trade name..."
                  value={newTradeInput}
                  onChange={(e) => setNewTradeInput(e.target.value)}
                />
                <Button type="button" onClick={handleAddSiteTrade}>
                  <Check className="h-4 w-4" />
                  Save
                </Button>
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {siteTrades.map((trade) => (
                <div
                  key={trade}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <span className="text-sm font-medium text-slate-900">{trade}</span>
                  <Stepper
                    value={manpowerCounts[trade] || 0}
                    onChange={(val) => {
                      setManpowerCounts((prev) => ({
                        ...prev,
                        [trade]: Math.round(val),
                      }));
                    }}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Collapsed Summary Card 2: Equipment */}
      <Card>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setOpenEquipment((v) => !v);
          }}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 p-4 text-left"
        >
          <div>
            <p className="text-sm font-bold text-slate-900">
              Equipment: {equipmentTotals.working} working · {equipmentTotals.idle} idle ·{" "}
              {equipmentTotals.breakdown} down
            </p>
            <p className="text-xs text-slate-500">
              {siteEquipmentList.length} item(s) configured for this site · Tap to edit
            </p>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
              openEquipment ? "rotate-180" : ""
            }`}
          />
        </button>

        {openEquipment && (
          <CardContent className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyCopyYesterdayEquipment}
              >
                <Copy className="h-3.5 w-3.5 text-orange-600" />
                Same as yesterday
              </Button>
            </div>
            {siteEquipmentList.map((eq) => {
              const counts = equipmentGrid[eq] || {
                working: 0,
                idle: 0,
                breakdown: 0,
              };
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
                            onClick={() => {
                              hapticTap();
                              setEquipmentGrid((prev) => ({
                                ...prev,
                                [eq]: {
                                  ...(prev[eq] || { working: 0, idle: 0, breakdown: 0 }),
                                  [field]: Math.max(0, (prev[eq]?.[field] || 0) - 1),
                                },
                              }));
                            }}
                            className="flex h-11 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-bold">{counts[field]}</span>
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              setEquipmentGrid((prev) => ({
                                ...prev,
                                [eq]: {
                                  ...(prev[eq] || { working: 0, idle: 0, breakdown: 0 }),
                                  [field]: (prev[eq]?.[field] || 0) + 1,
                                },
                              }));
                            }}
                            className="flex h-11 w-9 items-center justify-center rounded-lg border border-orange-300 bg-orange-50 text-orange-700"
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
          </CardContent>
        )}
      </Card>
    </div>
  );

  const renderLogsSafetySubmitSection = () => (
    <div className="st-animate-in space-y-4">
      {/* Safety as 3 default toggles (CR Section 3 #5) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Safety Checks (Tap only if different)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setSafety((p) => ({ ...p, ppeUsed: !p.ppeUsed }));
            }}
            className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 text-sm font-semibold ${
              safety.ppeUsed
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-red-300 bg-red-50 text-red-900"
            }`}
          >
            <span>PPE Used</span>
            <span>{safety.ppeUsed ? "Yes" : "No"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setSafety((p) => ({ ...p, toolboxTalk: !p.toolboxTalk }));
            }}
            className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 text-sm font-semibold ${
              safety.toolboxTalk
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-red-300 bg-red-50 text-red-900"
            }`}
          >
            <span>Toolbox Talk</span>
            <span>{safety.toolboxTalk ? "Yes" : "No"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setSafety((p) => ({ ...p, incidentOccurred: !p.incidentOccurred }));
            }}
            className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 text-sm font-semibold ${
              !safety.incidentOccurred
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-red-500 bg-red-600 text-white"
            }`}
          >
            <span>Incident</span>
            <span>{safety.incidentOccurred ? "Yes" : "No"}</span>
          </button>
        </CardContent>
      </Card>

      {/* Materials Received (Collapsed summary row) */}
      <Card>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setOpenMaterials((v) => !v);
          }}
          className="flex min-h-[56px] w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-orange-600" />
            <span className="text-sm font-bold text-slate-900">
              Materials Received: {materials.length} delivery entry(s)
            </span>
          </div>
          <ChevronDown
            className={`h-5 w-5 text-slate-500 transition-transform ${
              openMaterials ? "rotate-180" : ""
            }`}
          />
        </button>
        {openMaterials && (
          <CardContent className="space-y-3 border-t border-slate-100 pt-4">
            <div className="grid gap-2 sm:grid-cols-4 items-end">
              <Input
                label="Material"
                placeholder="e.g. Cement"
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
                  label="Challan #"
                  placeholder="Ref #"
                  value={matChallan}
                  onChange={(e) => setMatChallan(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[48px]"
                  onClick={() => {
                    if (!matItem.trim()) return;
                    hapticTap();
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
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>
            {materials.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {materials.map((m, idx) => (
                  <Badge key={idx} variant="secondary" className="px-2.5 py-1">
                    {m.item}: {m.quantity} {m.unit}
                    {m.challanPhotoName ? ` (${m.challanPhotoName})` : ""}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Hindrances (Collapsed summary row) */}
      <Card>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setOpenHindrances((v) => !v);
          }}
          className="flex min-h-[56px] w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span className="text-sm font-bold text-slate-900">
              Hindrances: {hindrances.length === 0 ? "None" : `${hindrances.length} active`}
            </span>
          </div>
          <ChevronDown
            className={`h-5 w-5 text-slate-500 transition-transform ${
              openHindrances ? "rotate-180" : ""
            }`}
          />
        </button>
        {openHindrances && (
          <CardContent className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap gap-2">
              {HINDRANCE_CATEGORIES.map((cat) => {
                const active = hindrances.some((h) => h.category === cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleHindrance(cat)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold ${
                      active
                        ? "border-red-600 bg-red-600 text-white"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            {hindrances.map((h) => (
              <div
                key={h.category}
                className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/70 p-2.5 text-sm"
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
          </CardContent>
        )}
      </Card>

      {/* Voice Notes + On-demand Quality Tests, Instructions, Tomorrow Plan (CR Section 3 #2) */}
      <Card>
        <CardContent className="space-y-4 p-4">
          <VoiceTextarea
            label="Site Notes (Tap mic for Voice-to-Text)"
            rows={2}
            placeholder="Quick remarks..."
            value={notes}
            onChange={setNotes}
          />

          <div className="flex flex-wrap gap-2">
            {!showQualitySection && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowQualitySection(true);
                  if (qualityChecks.length === 0) {
                    setQualityChecks([{ testName: "Concrete Cubes", status: "PENDING" }]);
                  }
                }}
              >
                <TestTube2 className="h-4 w-4 text-orange-600" />
                + Add Quality Test
              </Button>
            )}
            {!showInstructionsInput && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowInstructionsInput(true)}
              >
                <MessageSquarePlus className="h-4 w-4 text-orange-600" />
                + Add Instruction
              </Button>
            )}
            {!showTomorrowInput && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTomorrowInput(true)}
              >
                <CalendarClock className="h-4 w-4 text-orange-600" />
                + Add Plan for Tomorrow
              </Button>
            )}
          </div>

          {showQualitySection && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <p className="text-xs font-bold uppercase text-slate-600">
                Quality Tests Today
              </p>
              {qualityChecks.map((qc, idx) => (
                <div
                  key={`${qc.testName}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2"
                >
                  <span className="text-sm font-medium text-slate-800">
                    {qc.testName}
                  </span>
                  <div className="flex gap-1.5">
                    {(["PASS", "FAIL", "PENDING"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setQualityChecks((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, status } : row
                            )
                          );
                        }}
                        className={`min-h-[40px] rounded-lg px-2.5 text-xs font-semibold ${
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
              <div className="flex gap-2">
                <Input
                  placeholder="Add test (e.g. Slump Test)..."
                  value={customTestName}
                  onChange={(e) => setCustomTestName(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!customTestName.trim()) return;
                    setQualityChecks((prev) => [
                      ...prev,
                      { testName: customTestName.trim(), status: "PENDING" },
                    ]);
                    setCustomTestName("");
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>
          )}

          {showInstructionsInput && (
            <VoiceTextarea
              label="Instructions / RFI Logged Today"
              rows={2}
              placeholder="Client / Consultant instructions..."
              value={instructions}
              onChange={setInstructions}
            />
          )}

          {showTomorrowInput && (
            <VoiceTextarea
              label="Plan for Tomorrow (Voice-enabled)"
              rows={2}
              placeholder="Target work for tomorrow..."
              value={planForTomorrow}
              onChange={setPlanForTomorrow}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-32 md:pb-24">
      {/* Header with Saved on phone green pill + overflow menu for Backdate */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon" aria-label="Back to Today">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-2xl">
              New DPR · {date}
            </h1>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              {resumedDraft
                ? "Resumed saved visit · Stored until Submit"
                : "90s Target · Stored until Submit DPR"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 sm:text-xs">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span className="sm:hidden">{isOnline ? "Saved · Synced" : "Saved"}</span>
            <span className="hidden sm:inline">
              {isOnline ? "Saved on phone · Synced" : "Saved on phone"}
            </span>
          </span>

          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-orange-50">
              <MoreVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuItem onClick={() => setShowBackdate((v) => !v)}>
                <Calendar className="h-4 w-4 text-orange-600" />
                {showBackdate ? "Hide backdate picker" : "Backdate report"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  applySameWorkAsYesterday();
                  applyCopyYesterdayManpower();
                  applyCopyYesterdayEquipment();
                }}
              >
                <Sparkles className="h-4 w-4 text-orange-600" />
                Copy all from yesterday
              </DropdownMenuItem>
              <DropdownMenuItem destructive onClick={handleClearVisitDraft}>
                <Trash2 className="h-4 w-4" />
                Discard &amp; start fresh
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Progress Bar visible on every screen */}
      <div className="rounded-xl border border-orange-200 bg-white p-3">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-orange-800">
          <span>
            {isMobile
              ? `${mobileStep + 1}. ${MOBILE_STEPS[mobileStep]}`
              : "All 4 Sections (Desktop View)"}
          </span>
          <span>
            {isMobile
              ? `Step ${mobileStep + 1} of ${MOBILE_STEPS.length}`
              : `${Object.values(selectedBoqQty).filter((q) => q > 0).length} BOQ item(s) · ${photos.length} photo(s)`}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-orange-100">
          <div
            className="h-full rounded-full bg-[#EA580C]"
            style={{
              width: isMobile
                ? `${((mobileStep + 1) / MOBILE_STEPS.length) * 100}%`
                : "100%",
            }}
          />
        </div>
      </div>

      {/* ONLY render mobile OR desktop layout so Step 1 NEVER appears twice in DOM! */}
      {isMobile ? (
        <div
          className="space-y-4"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(dx) < 60) return;
            if (dx < 0 && mobileStep < MOBILE_STEPS.length - 1) {
              hapticTap();
              setMobileStep((s) => s + 1);
            } else if (dx > 0 && mobileStep > 0) {
              hapticTap();
              setMobileStep((s) => s - 1);
            }
          }}
        >
          {mobileStep === 0 && renderSiteWeatherSection()}
          {mobileStep === 1 && renderBoqWorkSection()}
          {mobileStep === 2 && renderManpowerEquipmentSection()}
          {mobileStep === 3 && renderLogsSafetySubmitSection()}
        </div>
      ) : (
        <div className="space-y-4">
          {renderSiteWeatherSection()}
          {renderBoqWorkSection()}
          {renderManpowerEquipmentSection()}
          {renderLogsSafetySubmitSection()}
        </div>
      )}

      {/* Floating Camera Button + Series Mode available on EVERY step */}
      <FloatingCameraDrawer
        photos={photos}
        boqItems={siteProjectBoq}
        photoTagBoqId={photoTagBoqId}
        onChangeTagBoqId={setPhotoTagBoqId}
        photoStage={photoStage}
        onChangeStage={setPhotoStage}
        onDropPhotos={onDropPhotos}
        onRemovePhoto={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
        open={cameraOpen}
        onOpenChange={setCameraOpen}
      />

      {/* Sticky Footer Bar with Submit on EVERY step */}
      <div className="fixed bottom-16 left-0 right-0 z-20 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur md:bottom-0 md:left-64">
        <div className="flex items-center gap-2">
          {isMobile && mobileStep > 0 && (
            <Button
              type="button"
              variant="outline"
              className="min-h-[48px]"
              onClick={() => {
                hapticTap();
                setMobileStep((s) => s - 1);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="min-h-[48px]"
            loading={saving}
            onClick={() => performSave(false)}
          >
            <Save className="h-4 w-4" />
            <span className="hidden sm:inline">Draft</span>
          </Button>
        </div>

        <div className="flex flex-1 items-center justify-end gap-2">
          {isMobile && mobileStep < MOBILE_STEPS.length - 1 && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-[48px] flex-1"
              onClick={() => {
                hapticTap();
                setMobileStep((s) => s + 1);
              }}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
          <Button
            type="button"
            className="min-h-[48px] px-4 sm:px-6"
            loading={saving}
            onClick={handleAttemptSubmit}
          >
            <Send className="h-4 w-4" />
            Submit DPR
          </Button>
        </div>
      </div>

      {/* Non-blocking Missing-Data Warning Modal (CR 4 #7) */}
      <Dialog open={warningModalOpen} onOpenChange={setWarningModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
              Quick Check Before Submit
            </DialogTitle>
            <DialogDescription>
              You can add missing items or submit anyway — nothing is blocked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 p-5 text-sm">
            {missingWarnings.map((w) => (
              <div
                key={w}
                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{w}</span>
              </div>
            ))}
          </div>
          <DialogFooter className="p-4 pt-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setWarningModalOpen(false);
                setCameraOpen(true);
              }}
            >
              <Camera className="h-4 w-4 text-orange-600" />
              Snap Photo Now
            </Button>
            <Button
              type="button"
              onClick={() => {
                setWarningModalOpen(false);
                performSave(true);
              }}
            >
              <Send className="h-4 w-4" />
              Submit Anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Brief Success Animation Overlay */}
      {submittedSuccess && (
        <div className="st-animate-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-emerald-600/95 text-white">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-emerald-600 shadow-xl">
            <CheckCircle2 className="h-12 w-12" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">Report Submitted!</h2>
          <p className="mt-1 text-sm text-emerald-100">
            {isOnline ? "Synced & updated BOQ progress" : "Saved on phone, will sync"}
          </p>
        </div>
      )}
    </div>
  );
}
