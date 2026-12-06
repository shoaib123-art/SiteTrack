"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface WorkspaceProject {
  id: string;
  name: string;
  code: string;
  client: string;
  contractValue: number;
  currency: string;
  status: string;
  startDate: string;
  endDate: string;
  location: string;
  scopeOfWork: string;
  physicalProgress: number;
}

export interface WorkspaceSite {
  id: string;
  projectId: string;
  name: string;
  code: string;
  district?: string;
  scopeOfWork: string;
  address: string;
  latitude: number;
  longitude: number;
  geofenceRadius: number;
  contactPerson: string;
  plannedPercent?: number;
  trades?: string[];
  equipmentList?: string[];
  status: string;
}

export interface WorkspaceBOQItem {
  id: string;
  projectId: string;
  itemNo: string;
  description: string;
  section: string;
  unit: string;
  boqQty: number;
  rate: number;
  amount: number;
}

export interface WorkspaceStaff {
  id: string;
  name: string;
  designation: string;
  organisation: string;
  organisationType: "CLIENT" | "CONSULTANT" | "CONTRACTOR";
  phone: string;
  email: string;
  projectId: string;
  siteId: string;
  duties: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface DPRWorkEntry {
  boqItemId: string; // BOQ item id or "OTHER"
  label: string;
  unit: string;
  boqQty: number;
  previousQty: number;
  todayQty: number;
  newCumulativeQty: number;
  derivedPercent: number;
  notes?: string;
}

export interface DPRManpowerEntry {
  trade: string;
  count: number;
}

export interface DPREquipmentEntry {
  equipment: string;
  working: number;
  idle: number;
  breakdown: number;
}

export interface DPRMaterialEntry {
  item: string;
  unit: string;
  quantity: number;
  challanPhotoName?: string;
  challanPhotoUrl?: string;
}

export interface DPRQualityEntry {
  testName: string;
  status: "PASS" | "FAIL" | "PENDING";
  notes?: string;
}

export interface DPRHindranceEntry {
  category:
    | "Material shortage"
    | "Drawing pending"
    | "Access/land"
    | "Weather"
    | "Labour"
    | "Payment"
    | "Security"
    | "Other";
  hoursLost: number;
  notes?: string;
}

export interface WorkspacePhoto {
  id: string;
  dprId?: string;
  projectId: string;
  siteId: string;
  boqItemId?: string;
  workItemLabel?: string;
  stage?: "BEFORE" | "DURING" | "AFTER";
  name: string;
  url: string;
  sizeKb: number;
  gps: string;
  takenAt: string;
  date: string;
}

export interface WorkspaceDPR {
  id: string;
  reportNumber: number;
  projectId: string;
  siteId: string;
  date: string;
  authorName: string;
  weather: "Clear" | "Cloudy" | "Rain" | "Heavy Rain" | "Extreme Heat/Cold";
  workStopped: boolean;
  hoursLost: number;
  workEntries: DPRWorkEntry[];
  otherExtraWork?: string;
  manpower: DPRManpowerEntry[];
  manpowerTotal: number;
  equipment: DPREquipmentEntry[];
  materialsReceived: DPRMaterialEntry[];
  qualityChecks: DPRQualityEntry[];
  instructions?: string;
  hindrances: DPRHindranceEntry[];
  safety: {
    ppeUsed: boolean;
    toolboxTalk: boolean;
    incidentOccurred: boolean;
  };
  photos: WorkspacePhoto[];
  photosCount: number;
  notes: string;
  planForTomorrow: string;
  syncStatus: "SAVED_ON_PHONE" | "SYNCED";
  status: "DRAFT" | "SUBMITTED" | "VERIFIED" | "APPROVED" | "RETURNED";
  createdAt: string;
}

export interface WorkspaceAttendance {
  id: string;
  staffName: string;
  siteId: string;
  date: string;
  checkIn: string;
  checkOut: string;
  hours: string;
  geofenceOk: boolean;
}

export interface WorkspaceMilestone {
  id: string;
  projectId: string;
  title: string;
  dueDate: string;
  weight: number;
  progress: number;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "OVERDUE";
}

export interface WorkspaceIssue {
  id: string;
  projectId: string;
  siteId: string;
  title: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  assigneeName: string;
  dueDate: string;
  createdAt: string;
  description: string;
  sourceDprId?: string;
}

export interface WorkspaceActivityLog {
  id: string;
  eventType:
    | "DPR"
    | "PROGRESS"
    | "MATERIAL"
    | "ISSUE"
    | "INSTRUCTION"
    | "MILESTONE"
    | "PHOTO"
    | "CHECKIN"
    | "SETUP";
  title: string;
  actor: string;
  siteId?: string;
  projectId?: string;
  href: string;
  time: string;
  timestamp: string;
  status: "success" | "warning" | "info";
}

interface WorkspaceState {
  ownerTenantId: string;
  ownerEmail: string;
  localUpdatedAt: string;
  cloudSyncedAt: string;
  projects: WorkspaceProject[];
  sites: WorkspaceSite[];
  boqItems: WorkspaceBOQItem[];
  staff: WorkspaceStaff[];
  dprs: WorkspaceDPR[];
  photos: WorkspacePhoto[];
  attendances: WorkspaceAttendance[];
  milestones: WorkspaceMilestone[];
  issues: WorkspaceIssue[];
  activityLogs: WorkspaceActivityLog[];
  lastSelectedSiteId: string;
  dprDraft: Record<string, unknown> | null;

  hydrateFromCloud: (payload: {
    tenantId: string;
    email: string;
    workspace: Record<string, unknown>;
    updatedAt?: string;
  }) => void;
  clearWorkspaceForSwitch: (tenantId: string, email: string) => void;
  markCloudSynced: (updatedAt: string, tenantId?: string, email?: string) => void;
  setLastSelectedSiteId: (siteId: string) => void;
  setDprDraft: (draft: Record<string, unknown> | null) => void;

  addProject: (
    project: Omit<WorkspaceProject, "id" | "physicalProgress">
  ) => WorkspaceProject;
  addSite: (site: Omit<WorkspaceSite, "id">) => WorkspaceSite;
  updateSite: (id: string, patch: Partial<WorkspaceSite>) => void;
  deleteSite: (id: string) => void;
  setProjectBOQItems: (
    projectId: string,
    items: Omit<WorkspaceBOQItem, "id" | "projectId">[]
  ) => void;
  addStaff: (member: Omit<WorkspaceStaff, "id">) => WorkspaceStaff;
  deleteStaff: (id: string) => void;
  addDPR: (
    dpr: Omit<WorkspaceDPR, "id" | "reportNumber" | "createdAt">
  ) => WorkspaceDPR;
  markDprSynced: (id: string) => void;
  addAttendance: (record: Omit<WorkspaceAttendance, "id">) => WorkspaceAttendance;
  addMilestone: (milestone: Omit<WorkspaceMilestone, "id">) => WorkspaceMilestone;
  addIssue: (
    issue: Omit<WorkspaceIssue, "id" | "createdAt">
  ) => WorkspaceIssue;
  updateIssueStatus: (id: string, status: WorkspaceIssue["status"]) => void;
}

function nowTimeStr() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (rawSet, get) => {
      const touch = () => ({ localUpdatedAt: new Date().toISOString() });
      const set: typeof rawSet = (partial, replace) => {
        if (typeof partial === "function") {
          return rawSet((state) => {
            const next = (partial as (s: WorkspaceState) => Partial<WorkspaceState>)(state);
            const skipTouch = "cloudSyncedAt" in next && !("projects" in next);
            return skipTouch ? next : { ...touch(), ...next };
          }, replace as never);
        }
        const obj = partial as Partial<WorkspaceState>;
        const skipTouch = "cloudSyncedAt" in obj && !("projects" in obj);
        return rawSet((skipTouch ? obj : { ...touch(), ...obj }) as never, replace as never);
      };

      return {
      ownerTenantId: "",
      ownerEmail: "",
      localUpdatedAt: "",
      cloudSyncedAt: "",
      projects: [],
      sites: [],
      boqItems: [],
      staff: [],
      dprs: [],
      photos: [],
      attendances: [],
      milestones: [],
      issues: [],
      activityLogs: [],
      lastSelectedSiteId: "",
      dprDraft: null,

      hydrateFromCloud: ({ tenantId, email, workspace, updatedAt }) =>
        set({
          ownerTenantId: tenantId,
          ownerEmail: email,
          cloudSyncedAt: updatedAt || new Date().toISOString(),
          localUpdatedAt: updatedAt || new Date().toISOString(),
          projects: Array.isArray(workspace.projects)
            ? (workspace.projects as WorkspaceProject[])
            : [],
          sites: Array.isArray(workspace.sites)
            ? (workspace.sites as WorkspaceSite[])
            : [],
          boqItems: Array.isArray(workspace.boqItems)
            ? (workspace.boqItems as WorkspaceBOQItem[])
            : [],
          staff: Array.isArray(workspace.staff)
            ? (workspace.staff as WorkspaceStaff[])
            : [],
          dprs: Array.isArray(workspace.dprs)
            ? (workspace.dprs as WorkspaceDPR[])
            : [],
          photos: Array.isArray(workspace.photos)
            ? (workspace.photos as WorkspacePhoto[])
            : [],
          attendances: Array.isArray(workspace.attendances)
            ? (workspace.attendances as WorkspaceAttendance[])
            : [],
          milestones: Array.isArray(workspace.milestones)
            ? (workspace.milestones as WorkspaceMilestone[])
            : [],
          issues: Array.isArray(workspace.issues)
            ? (workspace.issues as WorkspaceIssue[])
            : [],
          activityLogs: Array.isArray(workspace.activityLogs)
            ? (workspace.activityLogs as WorkspaceActivityLog[])
            : [],
          lastSelectedSiteId:
            typeof workspace.lastSelectedSiteId === "string"
              ? workspace.lastSelectedSiteId
              : "",
          dprDraft:
            workspace.dprDraft && typeof workspace.dprDraft === "object"
              ? (workspace.dprDraft as Record<string, unknown>)
              : null,
        }),

      clearWorkspaceForSwitch: (tenantId, email) =>
        set({
          ownerTenantId: tenantId,
          ownerEmail: email,
          localUpdatedAt: "",
          cloudSyncedAt: "",
          projects: [],
          sites: [],
          boqItems: [],
          staff: [],
          dprs: [],
          photos: [],
          attendances: [],
          milestones: [],
          issues: [],
          activityLogs: [],
          lastSelectedSiteId: "",
          dprDraft: null,
        }),

      markCloudSynced: (updatedAt, tenantId, email) =>
        set((state) => ({
          cloudSyncedAt: updatedAt,
          ownerTenantId: tenantId ?? state.ownerTenantId,
          ownerEmail: email ?? state.ownerEmail,
        })),

      setLastSelectedSiteId: (siteId) =>
        set({ lastSelectedSiteId: siteId, ...touch() }),
      setDprDraft: (draft) => set({ dprDraft: draft, ...touch() }),

      addProject: (input) => {
        const created: WorkspaceProject = {
          ...input,
          id: `proj-${Date.now()}`,
          physicalProgress: 0,
        };
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          eventType: "SETUP",
          title: `Project "${created.name}" created`,
          actor: "Workspace User",
          projectId: created.id,
          href: `/projects/${created.id}`,
          time: nowTimeStr(),
          timestamp: new Date().toISOString(),
          status: "success",
        };
        set((state) => ({
          projects: [created, ...state.projects],
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
        return created;
      },

      addSite: (input) => {
        const created: WorkspaceSite = {
          ...input,
          id: `site-${Date.now()}`,
        };
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          eventType: "SETUP",
          title: `Site "${created.name}" added`,
          actor: "Workspace User",
          siteId: created.id,
          projectId: created.projectId,
          href: `/projects/${created.projectId}/sites/${created.id}`,
          time: nowTimeStr(),
          timestamp: new Date().toISOString(),
          status: "info",
        };
        set((state) => ({
          sites: [created, ...state.sites],
          lastSelectedSiteId: state.lastSelectedSiteId || created.id,
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
        return created;
      },

      updateSite: (id, patch) =>
        set((state) => ({
          sites: state.sites.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        })),

      deleteSite: (id) =>
        set((state) => ({
          sites: state.sites.filter((s) => s.id !== id),
        })),

      setProjectBOQItems: (projectId, items) => {
        const mapped: WorkspaceBOQItem[] = items.map((it, idx) => ({
          ...it,
          id: `boq-${projectId}-${idx}-${Date.now()}`,
          projectId,
        }));
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          eventType: "PROGRESS",
          title: `BOQ committed (${mapped.length} items ready for DPR selection)`,
          actor: "Planner",
          projectId,
          href: "/boq",
          time: nowTimeStr(),
          timestamp: new Date().toISOString(),
          status: "success",
        };
        set((state) => ({
          boqItems: [
            ...state.boqItems.filter((b) => b.projectId !== projectId),
            ...mapped,
          ],
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
      },

      addStaff: (input) => {
        const created: WorkspaceStaff = {
          ...input,
          id: `staff-${Date.now()}`,
        };
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          eventType: "SETUP",
          title: `Staff member "${created.name}" added`,
          actor: "Workspace User",
          siteId: created.siteId,
          projectId: created.projectId,
          href: "/staff",
          time: nowTimeStr(),
          timestamp: new Date().toISOString(),
          status: "info",
        };
        set((state) => ({
          staff: [created, ...state.staff],
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
        return created;
      },

      deleteStaff: (id) =>
        set((state) => ({
          staff: state.staff.filter((m) => m.id !== id),
        })),

      addDPR: (input) => {
        const state = get();
        const existingForSite = state.dprs.filter((d) => d.siteId === input.siteId);
        const created: WorkspaceDPR = {
          ...input,
          id: `dpr-${Date.now()}`,
          reportNumber: existingForSite.length + 1,
          createdAt: new Date().toISOString(),
        };

        const site = state.sites.find((s) => s.id === input.siteId);
        const siteName = site?.name || "Site";
        const newLogs: WorkspaceActivityLog[] = [];
        const ts = new Date().toISOString();
        const tStr = nowTimeStr();

        newLogs.push({
          id: `log-dpr-${Date.now()}`,
          eventType: "DPR",
          title: `${created.authorName} ${created.status === "SUBMITTED" ? "submitted" : "saved"} DPR #${created.reportNumber}, ${siteName}`,
          actor: created.authorName,
          siteId: created.siteId,
          projectId: created.projectId,
          href: `/projects/${created.projectId}/sites/${created.siteId}`,
          time: tStr,
          timestamp: ts,
          status: created.workStopped ? "warning" : "success",
        });

        created.workEntries.forEach((we, idx) => {
          if (we.todayQty > 0) {
            newLogs.push({
              id: `log-prog-${Date.now()}-${idx}`,
              eventType: "PROGRESS",
              title: `${we.label} +${we.todayQty} ${we.unit} today, cumulative ${we.derivedPercent.toFixed(0)}%`,
              actor: created.authorName,
              siteId: created.siteId,
              projectId: created.projectId,
              href: "/boq",
              time: tStr,
              timestamp: ts,
              status: "info",
            });
          }
        });

        created.materialsReceived.forEach((mat, idx) => {
          if (mat.item && mat.quantity > 0) {
            newLogs.push({
              id: `log-mat-${Date.now()}-${idx}`,
              eventType: "MATERIAL",
              title: `${mat.item} ${mat.quantity} ${mat.unit} received at ${siteName}`,
              actor: created.authorName,
              siteId: created.siteId,
              projectId: created.projectId,
              href: "/dprs",
              time: tStr,
              timestamp: ts,
              status: "info",
            });
          }
        });

        if (created.instructions?.trim()) {
          newLogs.push({
            id: `log-inst-${Date.now()}`,
            eventType: "INSTRUCTION",
            title: `Instruction logged at ${siteName}: ${created.instructions.slice(0, 70)}`,
            actor: created.authorName,
            siteId: created.siteId,
            projectId: created.projectId,
            href: `/projects/${created.projectId}/sites/${created.siteId}`,
            time: tStr,
            timestamp: ts,
            status: "info",
          });
        }

        if (created.photos.length > 0) {
          newLogs.push({
            id: `log-ph-${Date.now()}`,
            eventType: "PHOTO",
            title: `${created.photos.length} photo(s) added to ${siteName}`,
            actor: created.authorName,
            siteId: created.siteId,
            projectId: created.projectId,
            href: "/photos",
            time: tStr,
            timestamp: ts,
            status: "info",
          });
        }

        // Auto-feed hindrances into Issues module
        const createdIssues: WorkspaceIssue[] = created.hindrances.map((h, idx) => {
          const issId = `iss-${Date.now()}-${idx}`;
          newLogs.push({
            id: `log-iss-${Date.now()}-${idx}`,
            eventType: "ISSUE",
            title: `${h.category} (${h.hoursLost}h lost) raised at ${siteName}`,
            actor: created.authorName,
            siteId: created.siteId,
            projectId: created.projectId,
            href: "/issues",
            time: tStr,
            timestamp: ts,
            status: "warning",
          });
          return {
            id: issId,
            projectId: created.projectId,
            siteId: created.siteId,
            title: `${h.category} — ${h.hoursLost}h lost (${siteName})`,
            priority: h.hoursLost >= 4 ? "HIGH" : "MEDIUM",
            status: "OPEN",
            assigneeName: created.authorName,
            dueDate: created.date,
            createdAt: ts,
            description: h.notes || `Auto-logged from DPR #${created.reportNumber}`,
            sourceDprId: created.id,
          };
        });

        // Recalculate project physical progress from BOQ-weighted cumulative quantities
        const nextDprs = [created, ...state.dprs];
        const nextProjects = state.projects.map((proj) => {
          const projBoq = state.boqItems.filter((b) => b.projectId === proj.id);
          if (projBoq.length === 0) return proj;
          const totalAmount = projBoq.reduce((s, b) => s + b.amount, 0);
          let earned = 0;
          for (const item of projBoq) {
            const cumQty = nextDprs
              .filter((d) => d.projectId === proj.id)
              .flatMap((d) => d.workEntries)
              .filter((w) => w.boqItemId === item.id)
              .reduce((s, w) => s + w.todayQty, 0);
            const pct = item.boqQty > 0 ? Math.min(1, cumQty / item.boqQty) : 0;
            earned += pct * item.amount;
          }
          const physicalProgress =
            totalAmount > 0 ? Math.round((earned / totalAmount) * 1000) / 10 : 0;
          return { ...proj, physicalProgress };
        });

        const taggedPhotos: WorkspacePhoto[] = created.photos.map((p) => ({
          ...p,
          dprId: created.id,
        }));

        set((curr) => ({
          dprs: [created, ...curr.dprs],
          photos: [...taggedPhotos, ...curr.photos],
          issues: [...createdIssues, ...curr.issues],
          projects: nextProjects,
          lastSelectedSiteId: created.siteId,
          dprDraft: null,
          activityLogs: [...newLogs, ...curr.activityLogs].slice(0, 40),
        }));

        return created;
      },

      markDprSynced: (id) =>
        set((state) => ({
          dprs: state.dprs.map((d) =>
            d.id === id ? { ...d, syncStatus: "SYNCED" } : d
          ),
        })),

      addAttendance: (input) => {
        const created: WorkspaceAttendance = {
          ...input,
          id: `att-${Date.now()}`,
        };
        const site = get().sites.find((s) => s.id === input.siteId);
        const siteName = site?.name || "Site";
        const log: WorkspaceActivityLog = {
          id: `log-att-${Date.now()}`,
          eventType: "CHECKIN",
          title: `${created.staffName} checked in at ${siteName} (${created.checkIn})`,
          actor: created.staffName,
          siteId: created.siteId,
          projectId: site?.projectId,
          href: "/attendance",
          time: created.checkIn,
          timestamp: new Date().toISOString(),
          status: created.geofenceOk ? "success" : "warning",
        };
        set((state) => ({
          attendances: [created, ...state.attendances],
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
        return created;
      },

      addMilestone: (input) => {
        const created: WorkspaceMilestone = {
          ...input,
          id: `ms-${Date.now()}`,
        };
        const log: WorkspaceActivityLog = {
          id: `log-ms-${Date.now()}`,
          eventType: "MILESTONE",
          title: `Milestone "${created.title}" (${created.status})`,
          actor: "Project Controls",
          projectId: created.projectId,
          href: "/milestones",
          time: nowTimeStr(),
          timestamp: new Date().toISOString(),
          status: created.status === "COMPLETED" ? "success" : "info",
        };
        set((state) => ({
          milestones: [created, ...state.milestones],
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
        return created;
      },

      addIssue: (input) => {
        const created: WorkspaceIssue = {
          ...input,
          id: `iss-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        const siteName =
          get().sites.find((s) => s.id === created.siteId)?.name || "Site";
        const log: WorkspaceActivityLog = {
          id: `log-iss-${Date.now()}`,
          eventType: "ISSUE",
          title: `Issue raised at ${siteName}: ${created.title}`,
          actor: created.assigneeName || "Site Staff",
          siteId: created.siteId,
          projectId: created.projectId,
          href: "/issues",
          time: nowTimeStr(),
          timestamp: new Date().toISOString(),
          status: "warning",
        };
        set((state) => ({
          issues: [created, ...state.issues],
          activityLogs: [log, ...state.activityLogs].slice(0, 40),
        }));
        return created;
      },

      updateIssueStatus: (id, status) =>
        set((state) => {
          const target = state.issues.find((i) => i.id === id);
          const log: WorkspaceActivityLog | null = target
            ? {
                id: `log-iss-up-${Date.now()}`,
                eventType: "ISSUE",
                title: `Issue "${target.title}" marked ${status}`,
                actor: "Workspace User",
                siteId: target.siteId,
                projectId: target.projectId,
                href: "/issues",
                time: nowTimeStr(),
                timestamp: new Date().toISOString(),
                status:
                  status === "RESOLVED" || status === "CLOSED"
                    ? "success"
                    : "info",
              }
            : null;
          return {
            ...touch(),
            issues: state.issues.map((i) => (i.id === id ? { ...i, status } : i)),
            activityLogs: log
              ? [log, ...state.activityLogs].slice(0, 40)
              : state.activityLogs,
          };
        }),
      };
    },
    {
      name: "sitetrack-workspace-v2",
    }
  )
);
