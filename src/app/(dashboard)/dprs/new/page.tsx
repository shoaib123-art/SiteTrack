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
  MapPin,
  Search,
  Images,
  RefreshCw,
  Users,
  Wrench,
  FileText,
  CloudUpload,
  WifiOff,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VoiceTextarea } from "@/components/ui/voice-textarea";
import { ProgressBar } from "@/components/ui/progress-bar";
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
import { isWithinGeofence, isRenderableImageUrl } from "@/lib/utils";
import {
  DEFAULT_SITE_EQUIPMENT,
  DEFAULT_SITE_TRADES,
} from "@/lib/constants";
import { hapticTap, hapticSuccess } from "@/lib/ui-feedback";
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

const DPR_STEPS = [
  { id: 0, short: "Site & Details", title: "Site & Daily Details" },
  { id: 1, short: "Work Progress", title: "Work Progress" },
  { id: 2, short: "Photos & Docs", title: "Photographs & Documentation" },
  { id: 3, short: "Logs & Submit", title: "Logs & Submission" },
] as const;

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
      {label && (
        <span className="mr-1 text-xs font-medium text-[var(--st-text-secondary)]">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          hapticTap();
          onChange(Math.max(min, Number((value - step).toFixed(2))));
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)] transition-colors active:scale-95 hover:border-[var(--st-orange)]"
        aria-label="Decrease"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(Math.max(min, parseFloat(e.target.value) || 0))}
        className="h-11 w-16 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] text-center text-base font-bold tabular-nums text-[var(--st-text)] focus:border-[var(--st-orange)] focus:outline-none sm:text-sm"
      />
      <button
        type="button"
        onClick={() => {
          hapticTap();
          onChange(Number((value + step).toFixed(2)));
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--st-orange)]/40 bg-[var(--st-orange-soft)] text-[var(--st-orange)] transition-colors active:scale-95 hover:brightness-95"
        aria-label="Increase"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

function ExpandableSection({
  title,
  subtitle,
  icon,
  badge,
  open,
  onToggle,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => {
          hapticTap();
          onToggle();
        }}
        className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--st-bg-secondary)]/60"
        aria-expanded={open}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--st-bg-secondary)] text-[var(--st-orange)]">
            {icon}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[var(--st-text)]">{title}</p>
            {subtitle && (
              <p className="truncate text-xs text-[var(--st-text-secondary)]">{subtitle}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {badge}
          <ChevronDown
            className={`h-4 w-4 text-[var(--st-text-secondary)] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>
      {open && (
        <CardContent className="space-y-3 border-t border-[var(--st-border)] pt-4">
          {children}
        </CardContent>
      )}
    </Card>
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
    staff,
    dprs,
    attendances,
    lastSelectedSiteId,
    cloudSyncedAt,
    setLastSelectedSiteId,
    setProjectBOQItems,
    setDprDraft,
    addDPR,
    addAttendance,
    updateSite,
  } = useWorkspaceStore();

  const [activeStep, setActiveStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [uploadingPhotos, setUploadingPhotos] = React.useState(false);
  const [submittedSuccess, setSubmittedSuccess] = React.useState(false);
  const [draftReady, setDraftReady] = React.useState(false);
  const [resumedDraft, setResumedDraft] = React.useState(false);
  const [lastAutosavedAt, setLastAutosavedAt] = React.useState("");
  const lastRestoredAtRef = React.useRef("");

  const cameraCaptureRef = React.useRef<HTMLInputElement | null>(null);
  const galleryInputRef = React.useRef<HTMLInputElement | null>(null);
  const replacePhotoInputRef = React.useRef<HTMLInputElement | null>(null);
  const [replacingPhotoId, setReplacingPhotoId] = React.useState<string | null>(null);

  const isOnline = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );

  // Site selection (searchable + supports ?siteId= query parameter)
  const [siteSearch, setSiteSearch] = React.useState("");
  const [siteId, setSiteId] = React.useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("siteId") || "";
  });

  const activeSiteId =
    (siteId && sites.some((s) => s.id === siteId) ? siteId : "") ||
    lastSelectedSiteId ||
    sites[0]?.id ||
    "";
  const activeSite = sites.find((s) => s.id === activeSiteId);
  const activeProject = projects.find((p) => p.id === activeSite?.projectId) || projects[0];
  const activeProjectId = activeSite?.projectId || projects[0]?.id || "";
  const authorName = session?.user?.name || "Site Engineer";

  const filteredSites = React.useMemo(() => {
    const q = siteSearch.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter((s) => {
      const p = projects.find((pr) => pr.id === s.projectId);
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.district || "").toLowerCase().includes(q) ||
        (p?.name || "").toLowerCase().includes(q)
      );
    });
  }, [sites, projects, siteSearch]);

  const siteContractorNames = React.useMemo(() => {
    const names = staff
      .filter((st) => st.siteId === activeSiteId && st.organisationType === "CONTRACTOR")
      .map((st) => st.organisation)
      .filter(Boolean);
    return Array.from(new Set(names));
  }, [staff, activeSiteId]);

  const [todayStr] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [date, setDate] = React.useState(todayStr);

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

  const orderedBoqItems = React.useMemo(() => {
    return [...siteProjectBoq].sort((a, b) => {
      const aYest = yesterdayQtyByBoq[a.id] ? 1 : 0;
      const bYest = yesterdayQtyByBoq[b.id] ? 1 : 0;
      return bYest - aYest;
    });
  }, [siteProjectBoq, yesterdayQtyByBoq]);

  const [selectedBoqQty, setSelectedBoqQty] = React.useState<Record<string, number>>({});
  const [boqRemarks, setBoqRemarks] = React.useState<Record<string, string>>({});
  const [otherExtraWork, setOtherExtraWork] = React.useState("");
  const [showOtherWork, setShowOtherWork] = React.useState(false);

  // Quick-add BOQ activity inline in Step 2
  const [showQuickAddBoq, setShowQuickAddBoq] = React.useState(false);
  const [quickBoqDesc, setQuickBoqDesc] = React.useState("");
  const [quickBoqUnit, setQuickBoqUnit] = React.useState("Cum");
  const [quickBoqQty, setQuickBoqQty] = React.useState("");

  // Per-site trades & equipment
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

  // Expandable card states
  const [openManpower, setOpenManpower] = React.useState(false);
  const [openEquipment, setOpenEquipment] = React.useState(false);
  const [openSafety, setOpenSafety] = React.useState(true);
  const [openMaterials, setOpenMaterials] = React.useState(false);
  const [openHindrances, setOpenHindrances] = React.useState(false);
  const [openSiteNotes, setOpenSiteNotes] = React.useState(true);
  const [openQuality, setOpenQuality] = React.useState(false);
  const [openInstructions, setOpenInstructions] = React.useState(false);
  const [openTomorrow, setOpenTomorrow] = React.useState(false);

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

  // Photos & auto-tag to last edited BOQ activity
  const [cameraOpen, setCameraOpen] = React.useState(false);
  const [photoTagBoqId, setPhotoTagBoqId] = React.useState("");
  const [photoStage, setPhotoStage] = React.useState<"BEFORE" | "DURING" | "AFTER">(
    "DURING"
  );
  const [photos, setPhotos] = React.useState<WorkspacePhoto[]>([]);

  // Notes & Tomorrow plan
  const [notes, setNotes] = React.useState("");
  const [planForTomorrow, setPlanForTomorrow] = React.useState("");

  // Non-blocking warning dialog & discard confirm
  const [warningModalOpen, setWarningModalOpen] = React.useState(false);
  const [missingWarnings, setMissingWarnings] = React.useState<string[]>([]);

  // Automatic GPS Check-In on open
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

  // Smart default weather from site coordinates when online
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
          if (d.boqRemarks && typeof d.boqRemarks === "object") {
            setBoqRemarks(d.boqRemarks as Record<string, string>);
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
            if ((d.qualityChecks as DPRQualityEntry[]).length > 0) setOpenQuality(true);
          }
          if (typeof d.instructions === "string") {
            setInstructions(d.instructions);
            if (d.instructions.trim()) setOpenInstructions(true);
          }
          if (Array.isArray(d.hindrances)) {
            setHindrances(d.hindrances as DPRHindranceEntry[]);
            if ((d.hindrances as DPRHindranceEntry[]).length > 0) setOpenHindrances(true);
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
            if (d.planForTomorrow.trim()) setOpenTomorrow(true);
          }
          if (typeof d.mobileStep === "number" && d.mobileStep >= 0 && d.mobileStep <= 3) {
            setActiveStep(d.mobileStep);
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
      boqRemarks,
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
      mobileStep: activeStep,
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
      boqRemarks,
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
      activeStep,
      showOtherWork,
    ]
  );

  // Autosave continuously until Submit DPR
  React.useEffect(() => {
    if (!draftReady) return;
    let active = true;
    const snapshot = buildDraftSnapshot();
    saveActiveDprDraft(snapshot).then(() => {
      if (active) {
        setLastAutosavedAt(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
      }
    });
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
      // IndexedDB holds the full snapshot even if localStorage quota is tight
    }
    return () => {
      active = false;
    };
  }, [draftReady, buildDraftSnapshot, setDprDraft]);

  // Unsaved-change browser protection
  const activeBoqCount = Object.values(selectedBoqQty).filter((q) => q > 0).length;
  const hasUnsavedContent =
    activeBoqCount > 0 ||
    photos.length > 0 ||
    Boolean(notes.trim()) ||
    materials.length > 0 ||
    hindrances.length > 0;

  React.useEffect(() => {
    if (!hasUnsavedContent || submittedSuccess) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedContent, submittedSuccess]);

  const updateBoqQty = (boqId: string, nextVal: number) => {
    hapticTap();
    setSelectedBoqQty((prev) => ({ ...prev, [boqId]: Math.max(0, nextVal) }));
    setPhotoTagBoqId(boqId);
  };

  const handleQuickAddBoq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProjectId || !quickBoqDesc.trim()) {
      toast({ type: "error", title: "Enter an activity description" });
      return;
    }
    const existing = boqItems.filter((b) => b.projectId === activeProjectId);
    const nextItemNo = `${existing.length + 1}.1`;
    const qtyNum = parseFloat(quickBoqQty) || 100;
    setProjectBOQItems(activeProjectId, [
      ...existing.map((b) => ({
        itemNo: b.itemNo,
        description: b.description,
        section: b.section,
        unit: b.unit,
        boqQty: b.boqQty,
        rate: b.rate,
        amount: b.amount,
      })),
      {
        itemNo: nextItemNo,
        description: quickBoqDesc.trim(),
        section: "Site Activity",
        unit: quickBoqUnit.trim() || "LS",
        boqQty: qtyNum,
        rate: 0,
        amount: 0,
      },
    ]);
    void flushWorkspaceSync();
    setQuickBoqDesc("");
    setQuickBoqQty("");
    setShowQuickAddBoq(false);
    toast({ type: "success", title: "Work activity added to BOQ" });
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
      return [...prev, { category, hoursLost: 1, notes: "" }];
    });
  };

  const processPhotoFile = React.useCallback(
    async (f: File, idx: number, existingId?: string): Promise<WorkspacePhoto> => {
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
      const compressed = await compressPhotoFile(f);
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
        id: existingId || `ph-${Date.now()}-${idx}`,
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
    },
    [activeProjectId, activeSiteId, siteProjectBoq, photoTagBoqId, photoStage, date]
  );

  const onDropPhotos = React.useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setUploadingPhotos(true);
      try {
        const processed = await Promise.all(
          files.map((f, idx) => processPhotoFile(f, idx))
        );
        hapticSuccess();
        setPhotos((prev) => [...prev, ...processed]);
        setTimeout(() => {
          void flushWorkspaceSync();
        }, 200);
        toast({
          type: "success",
          title: "Saved to visit & backed up",
          description: `${processed.length} photo(s) attached (${photoStage}).`,
        });
      } finally {
        setUploadingPhotos(false);
      }
    },
    [processPhotoFile, photoStage, toast]
  );

  const handleReplacePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replacingPhotoId;
    e.target.value = "";
    setReplacingPhotoId(null);
    if (!file || !targetId) return;
    setUploadingPhotos(true);
    try {
      const replacement = await processPhotoFile(file, 0, targetId);
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === targetId
            ? {
                ...replacement,
                boqItemId: p.boqItemId,
                workItemLabel: p.workItemLabel,
                stage: p.stage,
              }
            : p
        )
      );
      void flushWorkspaceSync();
      toast({ type: "success", title: "Photograph replaced" });
    } finally {
      setUploadingPhotos(false);
    }
  };

  // Computed totals
  const manpowerTotal = Object.values(manpowerCounts).reduce((s, n) => s + n, 0);
  const equipmentTotals = Object.values(equipmentGrid).reduce(
    (acc, row) => ({
      working: acc.working + row.working,
      idle: acc.idle + row.idle,
      breakdown: acc.breakdown + row.breakdown,
    }),
    { working: 0, idle: 0, breakdown: 0 }
  );

  // Step completion indicators
  const stepCompleted = [
    Boolean(activeSiteId && date),
    activeBoqCount > 0 || Boolean(otherExtraWork.trim()) || workStopped,
    photos.length > 0,
    Boolean(notes.trim() || materials.length > 0 || hindrances.length > 0 || qualityChecks.length > 0),
  ];

  const handleClearVisitDraft = async () => {
    hapticTap();
    await clearActiveDprDraft();
    setDprDraft(null);
    setSelectedBoqQty({});
    setBoqRemarks({});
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
    setShowOtherWork(false);
    setActiveStep(0);
    setResumedDraft(false);
    await flushWorkspaceSync();
    toast({ type: "info", title: "Cleared in-progress visit form" });
  };

  const performSave = async (submit: boolean) => {
    if (!activeSiteId) {
      setActiveStep(0);
      toast({ type: "error", title: "Please add or select a Site first" });
      return;
    }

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
          title: "Draft saved & synced to your account",
          description:
            "All photos & progress stay stored until you click Submit DPR.",
        });
        router.push("/dprs");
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
          notes: boqRemarks[item.id]?.trim() || undefined,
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
        router.push("/dprs");
      }, 900);
    } finally {
      setSaving(false);
    }
  };

  const handleAttemptSubmit = () => {
    if (!activeSiteId) {
      setActiveStep(0);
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

  // ── STEP 1: SITE & DAILY DETAILS ──────────────────────────────────────────
  const renderStep1 = () => (
    <div className="st-animate-in space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-4 w-4 text-[var(--st-orange)]" />
                Site &amp; Project Identification
              </CardTitle>
              <p className="mt-0.5 text-xs text-[var(--st-text-secondary)]">
                Required fields marked with * · Site details populate automatically
              </p>
            </div>
            {alreadyCheckedInToday ? (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                GPS Checked In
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
                <Navigation className="h-3.5 w-3.5 text-[var(--st-orange)]" />
                Check In GPS
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {sites.length > 4 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--st-text-secondary)]" />
              <input
                type="search"
                value={siteSearch}
                onChange={(e) => setSiteSearch(e.target.value)}
                placeholder="Search site by name, code, or district..."
                className="h-10 w-full rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] pl-9 pr-3 text-sm text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] focus:border-[var(--st-orange)] focus:outline-none"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Site *"
              value={activeSiteId}
              onChange={(e) => {
                hapticTap();
                setSiteId(e.target.value);
                setLastSelectedSiteId(e.target.value);
              }}
              options={
                filteredSites.length > 0
                  ? filteredSites.map((s) => {
                      const p = projects.find((pr) => pr.id === s.projectId);
                      return {
                        value: s.id,
                        label: p ? `${s.name} (${p.code})` : s.name,
                      };
                    })
                  : [{ value: "", label: "Add a site under Manage → Sites" }]
              }
            />

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="dpr-report-date" className="text-[13px] font-semibold text-[var(--st-text)]">
                  Reporting Date *
                </label>
                {date !== todayStr && (
                  <button
                    type="button"
                    onClick={() => setDate(todayStr)}
                    className="text-xs font-semibold text-[var(--st-orange)] hover:underline"
                  >
                    Reset to Today
                  </button>
                )}
              </div>
              <input
                id="dpr-report-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="flex h-11 w-full rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-3.5 text-base text-[var(--st-text)] focus:border-[var(--st-orange)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]/25 sm:text-sm"
              />
            </div>
          </div>

          {/* Prepopulated Site & Project Metadata */}
          {activeSite ? (
            <div className="grid gap-2.5 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                  Project
                </span>
                <p className="mt-0.5 font-semibold text-[var(--st-text)]">
                  {activeProject ? `${activeProject.name} (${activeProject.code})` : "—"}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                  Site / Building ID
                </span>
                <p className="mt-0.5 font-semibold text-[var(--st-text)]">
                  {activeSite.code}
                  {activeSite.district ? ` · ${activeSite.district}` : ""}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                  Client / Contractor
                </span>
                <p className="mt-0.5 font-semibold text-[var(--st-text)]">
                  {siteContractorNames.length > 0
                    ? siteContractorNames.join(", ")
                    : activeProject?.client || "Not specified"}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                  Reporting Engineer
                </span>
                <p className="mt-0.5 font-semibold text-[var(--st-text)]">{authorName}</p>
              </div>
              {activeSite.scopeOfWork && (
                <div className="sm:col-span-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--st-text-secondary)]">
                    Scope of Work
                  </span>
                  <p className="mt-0.5 line-clamp-2 text-[var(--st-text)]">
                    {activeSite.scopeOfWork}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--st-warning)] bg-[var(--st-warning-soft)] p-3.5 text-xs">
              <div className="flex items-center gap-2 text-[var(--st-text)]">
                <Building2 className="h-4 w-4 shrink-0 text-[var(--st-warning)]" />
                <span>Add a site first to log a Daily Progress Report.</span>
              </div>
              <Link href="/sites">
                <Button size="sm" variant="outline">
                  Add Site
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weather & Work Stoppage Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sun className="h-4 w-4 text-[var(--st-orange)]" />
              Weather &amp; Site Conditions
            </CardTitle>
            {weatherAutoLabel && (
              <Badge variant="success">{weatherAutoLabel}</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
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
                  className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-[11px] font-semibold transition-all ${
                    active
                      ? "border-[var(--st-orange)] bg-[var(--st-orange)] text-white shadow-sm"
                      : "border-[var(--st-border)] bg-[var(--st-bg-secondary)] text-[var(--st-text)] hover:border-[var(--st-orange)]"
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  <span>{w.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3">
            <div>
              <p className="text-sm font-semibold text-[var(--st-text)]">
                Work stopped today?
              </p>
              <p className="text-xs text-[var(--st-text-secondary)]">
                Logged automatically for EOT delay records
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setWorkStopped(false);
                }}
                className={`min-h-[42px] rounded-xl px-4 text-sm font-semibold transition-colors ${
                  !workStopped
                    ? "bg-[var(--st-success)] text-white"
                    : "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]"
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
                className={`min-h-[42px] rounded-xl px-4 text-sm font-semibold transition-colors ${
                  workStopped
                    ? "bg-[var(--st-danger)] text-white"
                    : "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]"
                }`}
              >
                Yes
              </button>
            </div>
          </div>

          {workStopped && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--st-danger)]/40 bg-[var(--st-danger-soft)] p-3">
              <span className="text-sm font-semibold text-[var(--st-danger)]">
                Hours lost today:
              </span>
              <Stepper value={hoursLost} onChange={setHoursLost} min={0.5} step={0.5} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Site Personnel (Manpower) & Plant (Equipment) */}
      <ExpandableSection
        title={`Site Personnel · ${manpowerTotal} workers`}
        subtitle={
          manpowerCopiedBanner
            ? `${siteTrades.length} site trades · Copied from yesterday`
            : `${siteTrades.length} site trades · Tap to edit counts`
        }
        icon={<Users className="h-4 w-4" />}
        badge={
          <Badge variant={manpowerTotal > 0 ? "success" : "secondary"}>
            {manpowerTotal}
          </Badge>
        }
        open={openManpower}
        onToggle={() => setOpenManpower((v) => !v)}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applyCopyYesterdayManpower}
          >
            <Copy className="h-3.5 w-3.5 text-[var(--st-orange)]" />
            Same as yesterday
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddTrade((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5 text-[var(--st-orange)]" />
            Add trade
          </Button>
        </div>

        {showAddTrade && (
          <div className="flex gap-2 rounded-xl border border-[var(--st-orange)]/30 bg-[var(--st-orange-soft)] p-2.5">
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
              className="flex items-center justify-between rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] px-3 py-2"
            >
              <span className="text-sm font-medium text-[var(--st-text)]">{trade}</span>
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
      </ExpandableSection>

      <ExpandableSection
        title={`Site Equipment · ${equipmentTotals.working} working`}
        subtitle={`${equipmentTotals.idle} idle · ${equipmentTotals.breakdown} breakdown`}
        icon={<Wrench className="h-4 w-4" />}
        badge={
          <Badge variant={equipmentTotals.breakdown > 0 ? "destructive" : "secondary"}>
            {equipmentTotals.working + equipmentTotals.idle + equipmentTotals.breakdown}
          </Badge>
        }
        open={openEquipment}
        onToggle={() => setOpenEquipment((v) => !v)}
      >
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applyCopyYesterdayEquipment}
          >
            <Copy className="h-3.5 w-3.5 text-[var(--st-orange)]" />
            Same as yesterday
          </Button>
        </div>
        <div className="space-y-2.5">
          {siteEquipmentList.map((eq) => {
            const counts = equipmentGrid[eq] || {
              working: 0,
              idle: 0,
              breakdown: 0,
            };
            return (
              <div
                key={eq}
                className="flex flex-col gap-2 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-sm font-semibold text-[var(--st-text)]">{eq}</span>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(["working", "idle", "breakdown"] as const).map((field) => (
                    <div key={field} className="flex flex-col items-center gap-1">
                      <span className="capitalize text-[var(--st-text-secondary)]">
                        {field}
                      </span>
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
                          className="flex h-10 w-8 items-center justify-center rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center font-bold tabular-nums text-[var(--st-text)]">
                          {counts[field]}
                        </span>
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
                          className="flex h-10 w-8 items-center justify-center rounded-lg border border-[var(--st-orange)]/40 bg-[var(--st-orange-soft)] text-[var(--st-orange)]"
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
      </ExpandableSection>
    </div>
  );

  // ── STEP 2: WORK PROGRESS ─────────────────────────────────────────────────
  const renderStep2 = () => (
    <div className="st-animate-in space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Work Progress (BOQ Activities)</CardTitle>
            <p className="mt-0.5 text-xs text-[var(--st-text-secondary)]">
              Enter actual daily quantities · Cumulative totals &amp; % update automatically
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {previousSiteDpr?.workEntries && previousSiteDpr.workEntries.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applySameWorkAsYesterday}
              >
                <Copy className="h-3.5 w-3.5 text-[var(--st-orange)]" />
                Same as yesterday
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowQuickAddBoq((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5 text-[var(--st-orange)]" />
              Quick-Add Activity
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {showQuickAddBoq && (
            <form
              onSubmit={handleQuickAddBoq}
              className="grid gap-2.5 rounded-xl border border-[var(--st-orange)]/40 bg-[var(--st-orange-soft)] p-3.5 sm:grid-cols-4 items-end"
            >
              <div className="sm:col-span-2">
                <Input
                  label="Activity Description *"
                  placeholder="e.g. Brick Masonry 1:4"
                  value={quickBoqDesc}
                  onChange={(e) => setQuickBoqDesc(e.target.value)}
                />
              </div>
              <Input
                label="Unit"
                value={quickBoqUnit}
                onChange={(e) => setQuickBoqUnit(e.target.value)}
              />
              <div className="flex items-end gap-2">
                <Input
                  label="Planned Qty"
                  type="number"
                  placeholder="100"
                  value={quickBoqQty}
                  onChange={(e) => setQuickBoqQty(e.target.value)}
                />
                <Button type="submit" size="sm" className="h-11 shrink-0">
                  Add
                </Button>
              </div>
            </form>
          )}

          {orderedBoqItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-5 text-center text-sm">
              <p className="font-semibold text-[var(--st-text)]">
                No BOQ activities for this project yet.
              </p>
              <p className="mt-1 text-xs text-[var(--st-text-secondary)]">
                Use <strong>Quick-Add Activity</strong> above or upload a BOQ PDF/Excel under{" "}
                <Link
                  href="/boq"
                  className="font-semibold text-[var(--st-orange)] underline"
                >
                  Manage → BOQ &amp; WBS
                </Link>
                .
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
              const attachedPhotosCount = photos.filter((p) => p.boqItemId === item.id).length;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    todayQty > 0
                      ? "border-[var(--st-orange)] bg-[var(--st-orange-soft)]/50"
                      : "border-[var(--st-border)] bg-[var(--st-surface)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-lg bg-[var(--st-orange-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--st-orange)]">
                          {item.itemNo}
                        </span>
                        <Badge variant="secondary">{item.section}</Badge>
                        {yestQty > 0 && (
                          <span className="text-[11px] text-[var(--st-text-secondary)]">
                            Yesterday: {yestQty} {item.unit}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[var(--st-text)] sm:text-base">
                        {item.description}
                      </p>
                    </div>
                    <Badge
                      variant={derivedPct >= 100 ? "success" : todayQty > 0 ? "default" : "secondary"}
                      className="tabular-nums"
                    >
                      {derivedPct}%
                    </Badge>
                  </div>

                  {/* Planned vs Cumulative Metrics */}
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-[var(--st-bg-secondary)] px-3 py-2 text-xs tabular-nums">
                    <div>
                      <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                        Planned
                      </span>
                      <p className="font-semibold text-[var(--st-text)]">
                        {item.boqQty} {item.unit}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                        Previous
                      </span>
                      <p className="font-semibold text-[var(--st-text)]">
                        {prevQty} {item.unit}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                        Cumulative
                      </span>
                      <p className="font-bold text-[var(--st-orange)]">
                        {newCum} {item.unit}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5">
                    <ProgressBar
                      value={derivedPct}
                      showValue={false}
                      size="sm"
                      color={derivedPct >= 100 ? "green" : "orange"}
                    />
                  </div>

                  {/* Actual Daily Quantity Controls */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {[1, 5, 10].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          onClick={() => updateBoqQty(item.id, todayQty + inc)}
                          className="flex h-11 min-w-[46px] items-center justify-center rounded-xl border border-[var(--st-orange)]/40 bg-[var(--st-orange-soft)] px-2.5 text-sm font-bold text-[var(--st-orange)] active:scale-95"
                        >
                          +{inc}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoTagBoqId(item.id);
                          setActiveStep(2);
                        }}
                        className="flex h-11 items-center gap-1 rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-2.5 text-xs font-semibold text-[var(--st-text-secondary)] hover:border-[var(--st-orange)] hover:text-[var(--st-orange)]"
                        title="Attach photo for this activity"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>{attachedPhotosCount > 0 ? attachedPhotosCount : "Photo"}</span>
                      </button>
                    </div>
                    <Stepper
                      value={todayQty}
                      onChange={(val) => updateBoqQty(item.id, val)}
                    />
                  </div>

                  {todayQty > 0 && (
                    <div className="mt-2.5">
                      <input
                        type="text"
                        placeholder="Optional activity remark (location, grid, floor)..."
                        value={boqRemarks[item.id] || ""}
                        onChange={(e) =>
                          setBoqRemarks((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] px-3 text-xs text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] focus:border-[var(--st-orange)] focus:outline-none"
                      />
                    </div>
                  )}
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
              className="text-[var(--st-orange)]"
            >
              <Plus className="h-4 w-4" />
              Add non-BOQ / extra work note
            </Button>
          ) : (
            <VoiceTextarea
              label="Extra / Non-BOQ Work"
              rows={2}
              placeholder="Optional non-BOQ activity or variation work..."
              value={otherExtraWork}
              onChange={setOtherExtraWork}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );

  // ── STEP 3: PHOTOGRAPHS & DOCUMENTATION ───────────────────────────────────
  const renderStep3 = () => (
    <div className="st-animate-in space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Camera className="h-4 w-4 text-[var(--st-orange)]" />
                Site Photographs &amp; Evidence ({photos.length})
              </CardTitle>
              <p className="mt-0.5 text-xs text-[var(--st-text-secondary)]">
                Tag to a work activity, capture or upload from gallery, and sync automatically
              </p>
            </div>
            {uploadingPhotos && (
              <Badge variant="info" className="gap-1">
                <RefreshCw className="h-3 w-3 animate-spin" />
                Uploading...
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Hidden camera, gallery & replace inputs */}
          <input
            ref={cameraCaptureRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            onChange={async (e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = "";
              await onDropPhotos(files);
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={async (e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = "";
              await onDropPhotos(files);
            }}
          />
          <input
            ref={replacePhotoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleReplacePhotoFile}
          />

          {/* Activity Tag & Stage Controls */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Associate with Work Activity"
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
              <p className="st-form-label">Photo Category / Stage</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(["BEFORE", "DURING", "AFTER"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setPhotoStage(st);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                      photoStage === st
                        ? "bg-[var(--st-orange)] text-white shadow-xs"
                        : "border border-[var(--st-border)] bg-[var(--st-bg-secondary)] text-[var(--st-text)] hover:border-[var(--st-orange)]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Capture & Gallery Actions */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button
              type="button"
              size="lg"
              loading={uploadingPhotos}
              className="min-h-[52px]"
              onClick={() => cameraCaptureRef.current?.click()}
            >
              <Camera className="h-5 w-5" />
              Take Photo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={uploadingPhotos}
              className="min-h-[52px] border-dashed border-[var(--st-orange)]/60"
              onClick={() => galleryInputRef.current?.click()}
            >
              <Images className="h-5 w-5 text-[var(--st-orange)]" />
              Upload from Gallery
            </Button>
          </div>

          {/* Compact Photo Grid */}
          {photos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--st-border)] bg-[var(--st-bg-secondary)] px-4 py-8 text-center">
              <Camera className="mx-auto h-8 w-8 text-[var(--st-text-secondary)] opacity-60" />
              <p className="mt-2 text-sm font-semibold text-[var(--st-text)]">
                No site photographs attached yet
              </p>
              <p className="mt-0.5 text-xs text-[var(--st-text-secondary)]">
                Photos are compressed automatically, stamped with GPS/time, and stored in your account until submission.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {photos.map((p) => {
                const isCloudSynced =
                  p.url.startsWith("/api/upload/file") || p.url.startsWith("https://");
                return (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-2xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)]"
                  >
                    <div className="relative aspect-[4/3] bg-[var(--st-bg)]">
                      {isRenderableImageUrl(p.url) ? (
                        <img
                          src={p.url}
                          alt={p.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[var(--st-text-secondary)]">
                          Preview queued on device
                        </div>
                      )}
                      <div className="absolute left-2 top-2 flex items-center gap-1">
                        <Badge variant="default" className="bg-slate-950/75 text-white backdrop-blur-xs">
                          {p.stage}
                        </Badge>
                      </div>
                      <div className="absolute right-2 top-2">
                        {isCloudSynced ? (
                          <Badge variant="success" className="gap-1 bg-slate-950/75 backdrop-blur-xs">
                            <CloudUpload className="h-3 w-3" />
                            Synced
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="gap-1 bg-slate-950/75 backdrop-blur-xs">
                            <WifiOff className="h-3 w-3" />
                            Local
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 p-3">
                      <input
                        type="text"
                        value={p.workItemLabel}
                        onChange={(e) =>
                          setPhotos((prev) =>
                            prev.map((row) =>
                              row.id === p.id
                                ? { ...row, workItemLabel: e.target.value }
                                : row
                            )
                          )
                        }
                        placeholder="Caption or activity..."
                        className="h-8 w-full rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] px-2.5 text-xs font-medium text-[var(--st-text)] focus:border-[var(--st-orange)] focus:outline-none"
                      />

                      <div className="flex items-center justify-between text-[11px] text-[var(--st-text-secondary)]">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-[var(--st-orange)]" />
                          {p.gps} · {p.takenAt}
                        </span>
                        <span className="shrink-0 tabular-nums">{p.sizeKb} KB</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setReplacingPhotoId(p.id);
                            replacePhotoInputRef.current?.click();
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] py-1.5 text-xs font-semibold text-[var(--st-text)] hover:border-[var(--st-orange)]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((row) => row.id !== p.id))
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--st-danger)]/30 bg-[var(--st-danger-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--st-danger)] hover:brightness-95"
                          aria-label="Remove photo"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  // ── STEP 4: LOGS & SUBMISSION ─────────────────────────────────────────────
  const renderStep4 = () => (
    <div className="st-animate-in space-y-3.5">
      {/* A. Safety Checks */}
      <ExpandableSection
        title="A. Safety Checks (HSE)"
        subtitle={
          safety.incidentOccurred
            ? "Incident flagged — document details in Site Notes"
            : `PPE: ${safety.ppeUsed ? "Yes" : "No"} · Toolbox Talk: ${safety.toolboxTalk ? "Yes" : "No"}`
        }
        icon={<ShieldCheck className="h-4 w-4 text-[var(--st-success)]" />}
        badge={
          <Badge variant={safety.incidentOccurred ? "destructive" : "success"}>
            {safety.incidentOccurred ? "Incident" : "Compliant"}
          </Badge>
        }
        open={openSafety}
        onToggle={() => setOpenSafety((v) => !v)}
      >
        <div className="grid gap-2.5 sm:grid-cols-3">
          {/* PPE Used */}
          <div className="rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3">
            <p className="text-xs font-semibold text-[var(--st-text)]">PPE Used</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {[true, false].map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setSafety((p) => ({ ...p, ppeUsed: val }));
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                    safety.ppeUsed === val
                      ? val
                        ? "bg-[var(--st-success)] text-white"
                        : "bg-[var(--st-danger)] text-white"
                      : "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text-secondary)]"
                  }`}
                >
                  {val ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>

          {/* Toolbox Talk */}
          <div className="rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3">
            <p className="text-xs font-semibold text-[var(--st-text)]">Toolbox Talk</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {[true, false].map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setSafety((p) => ({ ...p, toolboxTalk: val }));
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                    safety.toolboxTalk === val
                      ? val
                        ? "bg-[var(--st-success)] text-white"
                        : "bg-[var(--st-warning)] text-slate-950"
                      : "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text-secondary)]"
                  }`}
                >
                  {val ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>

          {/* Incident */}
          <div className="rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-3">
            <p className="text-xs font-semibold text-[var(--st-text)]">Incident Occurred</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {[false, true].map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setSafety((p) => ({ ...p, incidentOccurred: val }));
                    if (val) setOpenSiteNotes(true);
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                    safety.incidentOccurred === val
                      ? val
                        ? "bg-[var(--st-danger)] text-white"
                        : "bg-[var(--st-success)] text-white"
                      : "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text-secondary)]"
                  }`}
                >
                  {val ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
        </div>
        {safety.incidentOccurred && (
          <div className="rounded-xl border border-[var(--st-danger)]/40 bg-[var(--st-danger-soft)] p-3 text-xs font-medium text-[var(--st-danger)]">
            Incident reported: please record full details, personnel involved, and immediate action in <strong>D. Site Notes</strong> below.
          </div>
        )}
      </ExpandableSection>

      {/* B. Materials Received */}
      <ExpandableSection
        title="B. Materials Received"
        subtitle={
          materials.length === 0
            ? "No deliveries logged today"
            : `${materials.length} material delivery entry(s)`
        }
        icon={<Package className="h-4 w-4" />}
        badge={<Badge variant={materials.length > 0 ? "info" : "secondary"}>{materials.length}</Badge>}
        open={openMaterials}
        onToggle={() => setOpenMaterials((v) => !v)}
      >
        <div className="grid gap-2.5 sm:grid-cols-4 items-end">
          <Input
            label="Material"
            placeholder="e.g. OPC Cement"
            value={matItem}
            onChange={(e) => setMatItem(e.target.value)}
          />
          <Input
            label="Quantity"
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
          <Input
            label="Supplier / Challan #"
            placeholder="Ref #"
            value={matChallan}
            onChange={(e) => setMatChallan(e.target.value)}
          />
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (!matItem.trim()) {
                toast({ type: "error", title: "Enter material name first" });
                return;
              }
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
            <Plus className="h-4 w-4 text-[var(--st-orange)]" />
            Add Delivery
          </Button>
        </div>

        {materials.length > 0 && (
          <div className="space-y-2">
            {materials.map((m, idx) => (
              <div
                key={`${m.item}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--st-text)]">
                    {m.item} · {m.quantity} {m.unit}
                  </p>
                  <p className="text-[var(--st-text-secondary)]">
                    Delivery Date: {date}
                    {m.challanPhotoName ? ` · Ref: ${m.challanPhotoName}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMaterials((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-[var(--st-text-secondary)] hover:bg-[var(--st-danger-soft)] hover:text-[var(--st-danger)]"
                  aria-label="Remove material"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </ExpandableSection>

      {/* C. Hindrances */}
      <ExpandableSection
        title="C. Hindrances & Delays"
        subtitle={
          hindrances.length === 0
            ? "No active site hindrances"
            : `${hindrances.length} active hindrance(s)`
        }
        icon={<AlertTriangle className="h-4 w-4 text-[var(--st-warning)]" />}
        badge={
          <Badge variant={hindrances.length > 0 ? "warning" : "secondary"}>
            {hindrances.length}
          </Badge>
        }
        open={openHindrances}
        onToggle={() => setOpenHindrances((v) => !v)}
      >
        <div className="flex flex-wrap gap-2">
          {HINDRANCE_CATEGORIES.map((cat) => {
            const active = hindrances.some((h) => h.category === cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleHindrance(cat)}
                className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[var(--st-danger)] bg-[var(--st-danger)] text-white"
                    : "border-[var(--st-border)] bg-[var(--st-bg-secondary)] text-[var(--st-text)] hover:border-[var(--st-orange)]"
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
            className="space-y-2 rounded-xl border border-[var(--st-danger)]/35 bg-[var(--st-danger-soft)] p-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="destructive">OPEN</Badge>
                <span className="text-sm font-bold text-[var(--st-text)]">
                  {h.category}
                </span>
              </div>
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
            <input
              type="text"
              placeholder="Hindrance description / impact / responsible party..."
              value={h.notes || ""}
              onChange={(e) =>
                setHindrances((prev) =>
                  prev.map((row) =>
                    row.category === h.category
                      ? { ...row, notes: e.target.value }
                      : row
                  )
                )
              }
              className="h-9 w-full rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] px-3 text-xs text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] focus:border-[var(--st-orange)] focus:outline-none"
            />
          </div>
        ))}
      </ExpandableSection>

      {/* D. Site Notes */}
      <ExpandableSection
        title="D. Site Notes"
        subtitle="General progress observations, visits, or weather remarks"
        icon={<FileText className="h-4 w-4" />}
        badge={notes.trim() ? <Badge variant="success">Added</Badge> : undefined}
        open={openSiteNotes}
        onToggle={() => setOpenSiteNotes((v) => !v)}
      >
        <VoiceTextarea
          label="Site Engineer Remarks (Voice-to-Text supported)"
          rows={4}
          placeholder="Summarize key site observations, crew productivity, or coordination notes..."
          value={notes}
          onChange={setNotes}
        />
      </ExpandableSection>

      {/* E. Quality Tests */}
      <ExpandableSection
        title="E. Quality Tests"
        subtitle={
          qualityChecks.length === 0
            ? "Concrete cubes, slump, compaction, or lab tests"
            : `${qualityChecks.length} test(s) logged`
        }
        icon={<TestTube2 className="h-4 w-4" />}
        badge={
          <Badge variant={qualityChecks.length > 0 ? "info" : "secondary"}>
            {qualityChecks.length}
          </Badge>
        }
        open={openQuality}
        onToggle={() => {
          setOpenQuality((v) => {
            const next = !v;
            if (next && qualityChecks.length === 0) {
              setQualityChecks([{ testName: "Concrete Cubes", status: "PENDING" }]);
            }
            return next;
          });
        }}
      >
        <div className="space-y-2">
          {qualityChecks.map((qc, idx) => (
            <div
              key={`${qc.testName}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--st-border)] bg-[var(--st-bg-secondary)] p-2.5"
            >
              <span className="text-sm font-semibold text-[var(--st-text)]">
                {qc.testName}
              </span>
              <div className="flex items-center gap-1.5">
                {(["PASS", "FAIL", "PENDING"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setQualityChecks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, status } : row))
                      );
                    }}
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                      qc.status === status
                        ? status === "PASS"
                          ? "bg-[var(--st-success)] text-white"
                          : status === "FAIL"
                            ? "bg-[var(--st-danger)] text-white"
                            : "bg-[var(--st-orange)] text-white"
                        : "border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text-secondary)]"
                    }`}
                  >
                    {status}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setQualityChecks((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-[var(--st-text-secondary)] hover:text-[var(--st-danger)]"
                  aria-label="Remove test"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              placeholder="Add quality test (e.g. Slump Test, Rebar Pull)..."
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
      </ExpandableSection>

      {/* F. Site Instructions */}
      <ExpandableSection
        title="F. Site Instructions & RFIs"
        subtitle="Client, consultant, or structural instructions issued today"
        icon={<MessageSquarePlus className="h-4 w-4" />}
        badge={instructions.trim() ? <Badge variant="info">Logged</Badge> : undefined}
        open={openInstructions}
        onToggle={() => setOpenInstructions((v) => !v)}
      >
        <VoiceTextarea
          label="Instructions / RFI Logged Today"
          rows={3}
          placeholder="Record verbal or written site instructions from client/consultant..."
          value={instructions}
          onChange={setInstructions}
        />
      </ExpandableSection>

      {/* G. Plan for Tomorrow */}
      <ExpandableSection
        title="G. Plan for Tomorrow"
        subtitle="Target activities, crew allocation, and material requirements"
        icon={<CalendarClock className="h-4 w-4" />}
        badge={planForTomorrow.trim() ? <Badge variant="success">Planned</Badge> : undefined}
        open={openTomorrow}
        onToggle={() => setOpenTomorrow((v) => !v)}
      >
        <VoiceTextarea
          label="Tomorrow's Work Plan (Voice-enabled)"
          rows={3}
          placeholder="List priority activities, pours, or inspections scheduled for tomorrow..."
          value={planForTomorrow}
          onChange={setPlanForTomorrow}
        />
      </ExpandableSection>

      {/* H. Photo Summary */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--st-orange-soft)] text-[var(--st-orange)]">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--st-text)]">
                H. Photo Evidence Summary ({photos.length})
              </p>
              <p className="text-xs text-[var(--st-text-secondary)]">
                {photos.length === 0
                  ? "No site photos attached yet"
                  : `${photos.length} photo(s) ready to attach with this DPR`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveStep(2)}
            >
              Open Evidence Gallery
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setCameraOpen(true)}
            >
              <Camera className="h-4 w-4" />
              Quick Snap
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))] md:pb-8">
      {/* Top DPR Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/dprs">
            <Button variant="ghost" size="icon" aria-label="Back to DPRs">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-[var(--st-text)] sm:text-2xl">
              New DPR · {date}
            </h1>
            <p className="truncate text-xs text-[var(--st-text-secondary)]">
              {resumedDraft
                ? "Resumed saved draft · Autosaved until Submit"
                : lastAutosavedAt
                  ? `Autosaved at ${lastAutosavedAt}`
                  : "4-Step Field Inspection · Offline-Ready"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Docked Quick Photo Button (Zero overlap on mobile!) */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCameraOpen(true)}
            className="h-9 px-2.5 sm:px-3"
          >
            <Camera className="h-4 w-4 text-[var(--st-orange)]" />
            <span className="tabular-nums">{photos.length}</span>
          </Button>

          <span className="hidden items-center gap-1 rounded-full bg-[var(--st-success-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--st-success)] sm:inline-flex">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isOnline ? "Synced" : "Saved on phone"}
          </span>

          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)] hover:border-[var(--st-orange)]"
              aria-label="More DPR options"
            >
              <MoreVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuItem
                onClick={() => {
                  applySameWorkAsYesterday();
                  applyCopyYesterdayManpower();
                  applyCopyYesterdayEquipment();
                }}
              >
                <Sparkles className="h-4 w-4 text-[var(--st-orange)]" />
                Copy all from yesterday
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => performSave(false)}>
                <Save className="h-4 w-4 text-[var(--st-orange)]" />
                Save draft &amp; exit
              </DropdownMenuItem>
              <DropdownMenuItem destructive onClick={handleClearVisitDraft}>
                <Trash2 className="h-4 w-4" />
                Discard &amp; start fresh
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Professional 4-Step Interactive Indicator (Mobile & Desktop) */}
      <Card className="p-3 sm:p-4">
        <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
          {DPR_STEPS.map((st) => {
            const isCurrent = activeStep === st.id;
            const isDone = stepCompleted[st.id] && !isCurrent;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  setActiveStep(st.id);
                }}
                className={`flex flex-col items-start gap-1 rounded-xl border p-2 text-left transition-all sm:flex-row sm:items-center sm:gap-2.5 sm:px-3 sm:py-2.5 ${
                  isCurrent
                    ? "border-[var(--st-orange)] bg-[var(--st-orange-soft)] text-[var(--st-text)]"
                    : isDone
                      ? "border-[var(--st-success)]/40 bg-[var(--st-bg-secondary)] text-[var(--st-text)] hover:border-[var(--st-orange)]"
                      : "border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text-secondary)] hover:border-[var(--st-orange)]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrent
                      ? "bg-[var(--st-orange)] text-white"
                      : isDone
                        ? "bg-[var(--st-success)] text-white"
                        : "bg-[var(--st-bg-secondary)] text-[var(--st-text-secondary)]"
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : st.id + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-bold sm:text-xs">
                    {st.short}
                  </p>
                  <p className="hidden truncate text-[10px] text-[var(--st-text-secondary)] lg:block">
                    {isCurrent ? "Current step" : isDone ? "Completed" : "Pending"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Main Content + Desktop Contextual Report Summary Rail */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start">
        <div className="min-w-0 space-y-4">
          {activeStep === 0 && renderStep1()}
          {activeStep === 1 && renderStep2()}
          {activeStep === 2 && renderStep3()}
          {activeStep === 3 && renderStep4()}

          {/* Desktop Inline Step Navigation Bar (never overlaps fields) */}
          <div className="hidden items-center justify-between gap-3 rounded-2xl border border-[var(--st-border)] bg-[var(--st-surface)] p-4 md:flex">
            <div className="flex items-center gap-2">
              {activeStep > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    hapticTap();
                    setActiveStep((s) => s - 1);
                  }}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous Step
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                loading={saving}
                onClick={() => performSave(false)}
              >
                <Save className="h-4 w-4" />
                Save Draft
              </Button>
            </div>
            <div className="flex items-center gap-2">
              {activeStep < DPR_STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setActiveStep((s) => s + 1);
                  }}
                >
                  Continue to {DPR_STEPS[activeStep + 1].short}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  loading={saving}
                  onClick={handleAttemptSubmit}
                >
                  <Send className="h-4 w-4" />
                  Submit DPR
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Sticky Contextual Report Summary */}
        <aside className="hidden space-y-4 lg:sticky lg:top-20 lg:block">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm uppercase tracking-wide text-[var(--st-text-secondary)]">
                Live Report Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="space-y-1.5 rounded-xl bg-[var(--st-bg-secondary)] p-3">
                <p className="font-bold text-[var(--st-text)]">
                  {activeSite?.name || "No site selected"}
                </p>
                <p className="text-[var(--st-text-secondary)]">
                  {date} · {weather}
                  {workStopped ? ` · ${hoursLost}h lost` : ""}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div className="rounded-xl border border-[var(--st-border)] p-2.5">
                  <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                    BOQ Logged
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[var(--st-text)]">
                    {activeBoqCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--st-border)] p-2.5">
                  <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                    Photos
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[var(--st-text)]">
                    {photos.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--st-border)] p-2.5">
                  <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                    Manpower
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[var(--st-text)]">
                    {manpowerTotal}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--st-border)] p-2.5">
                  <span className="text-[10px] uppercase text-[var(--st-text-secondary)]">
                    Hindrances
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[var(--st-text)]">
                    {hindrances.length}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--st-border)] pt-3">
                <Button
                  type="button"
                  className="w-full"
                  loading={saving}
                  onClick={handleAttemptSubmit}
                >
                  <Send className="h-4 w-4" />
                  Submit DPR
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  loading={saving}
                  onClick={() => performSave(false)}
                >
                  <Save className="h-4 w-4" />
                  Save Draft &amp; Exit
                </Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Camera Bottom Sheet (triggered from header/step buttons — NO overlapping floating FAB!) */}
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
        showFloatingButton={false}
      />

      {/* Mobile-Only Sticky Action Bar docked cleanly ABOVE MobileBottomNav */}
      <div className="fixed bottom-[calc(4.05rem+env(safe-area-inset-bottom,0px))] left-0 right-0 z-20 flex items-center justify-between gap-2 border-t border-[var(--st-border)] bg-[var(--st-surface)]/95 px-3 py-2.5 shadow-lg backdrop-blur-md md:hidden">
        <div className="flex items-center gap-1.5">
          {activeStep > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 px-3"
              onClick={() => {
                hapticTap();
                setActiveStep((s) => s - 1);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 px-3"
            loading={saving}
            onClick={() => performSave(false)}
            aria-label="Save Draft"
          >
            <Save className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-1 items-center justify-end gap-1.5">
          {activeStep < DPR_STEPS.length - 1 ? (
            <Button
              type="button"
              className="h-11 flex-1"
              onClick={() => {
                hapticTap();
                setActiveStep((s) => s + 1);
              }}
            >
              Next: {DPR_STEPS[activeStep + 1].short}
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              className="h-11 flex-1"
              loading={saving}
              onClick={handleAttemptSubmit}
            >
              <Send className="h-4 w-4" />
              Submit DPR
            </Button>
          )}
        </div>
      </div>

      {/* Non-blocking Missing-Data Warning Modal */}
      <Dialog open={warningModalOpen} onOpenChange={setWarningModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[var(--st-warning)]">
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
                className="flex items-start gap-2 rounded-xl border border-[var(--st-warning)]/40 bg-[var(--st-warning-soft)] p-3 text-[var(--st-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--st-warning)]" />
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
                setActiveStep(2);
              }}
            >
              <Camera className="h-4 w-4 text-[var(--st-orange)]" />
              Add Photos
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
        <div className="st-animate-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#21A179]/95 text-white">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-[#21A179] shadow-xl">
            <CheckCircle2 className="h-12 w-12" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">Report Submitted!</h2>
          <p className="mt-1 text-sm text-white/90">
            {isOnline ? "Synced & updated BOQ progress" : "Saved on phone, will sync"}
          </p>
        </div>
      )}
    </div>
  );
}
