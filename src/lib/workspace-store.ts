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
  scopeOfWork: string;
  address: string;
  latitude: number;
  longitude: number;
  geofenceRadius: number;
  contactPerson: string;
  status: string;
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

export interface WorkspaceDPR {
  id: string;
  reportNumber: number;
  projectId: string;
  siteId: string;
  date: string;
  authorName: string;
  weather: string;
  temperature: string;
  manpowerTotal: number;
  photosCount: number;
  notes: string;
  planForTomorrow: string;
  status: "DRAFT" | "SUBMITTED" | "VERIFIED" | "APPROVED" | "RETURNED";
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
  description: string;
}

export interface WorkspaceActivityLog {
  id: string;
  title: string;
  actor: string;
  time: string;
  status: "success" | "warning" | "info";
}

interface WorkspaceState {
  projects: WorkspaceProject[];
  sites: WorkspaceSite[];
  staff: WorkspaceStaff[];
  dprs: WorkspaceDPR[];
  attendances: WorkspaceAttendance[];
  milestones: WorkspaceMilestone[];
  issues: WorkspaceIssue[];
  activityLogs: WorkspaceActivityLog[];

  addProject: (project: Omit<WorkspaceProject, "id" | "physicalProgress">) => WorkspaceProject;
  addSite: (site: Omit<WorkspaceSite, "id">) => WorkspaceSite;
  deleteSite: (id: string) => void;
  addStaff: (member: Omit<WorkspaceStaff, "id">) => WorkspaceStaff;
  deleteStaff: (id: string) => void;
  addDPR: (dpr: Omit<WorkspaceDPR, "id" | "reportNumber">) => WorkspaceDPR;
  addAttendance: (record: Omit<WorkspaceAttendance, "id">) => WorkspaceAttendance;
  addMilestone: (milestone: Omit<WorkspaceMilestone, "id">) => WorkspaceMilestone;
  addIssue: (issue: Omit<WorkspaceIssue, "id">) => WorkspaceIssue;
  updateIssueStatus: (id: string, status: WorkspaceIssue["status"]) => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      projects: [],
      sites: [],
      staff: [],
      dprs: [],
      attendances: [],
      milestones: [],
      issues: [],
      activityLogs: [],

      addProject: (input) => {
        const created: WorkspaceProject = {
          ...input,
          id: `proj-${Date.now()}`,
          physicalProgress: 0,
        };
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          title: `Project "${created.name}" created`,
          actor: "Workspace User",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          status: "success",
        };
        set((state) => ({
          projects: [created, ...state.projects],
          activityLogs: [log, ...state.activityLogs].slice(0, 15),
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
          title: `Site "${created.name}" added`,
          actor: "Workspace User",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          status: "info",
        };
        set((state) => ({
          sites: [created, ...state.sites],
          activityLogs: [log, ...state.activityLogs].slice(0, 15),
        }));
        return created;
      },

      deleteSite: (id) =>
        set((state) => ({
          sites: state.sites.filter((s) => s.id !== id),
        })),

      addStaff: (input) => {
        const created: WorkspaceStaff = {
          ...input,
          id: `staff-${Date.now()}`,
        };
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          title: `Staff member "${created.name}" added`,
          actor: "Workspace User",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          status: "info",
        };
        set((state) => ({
          staff: [created, ...state.staff],
          activityLogs: [log, ...state.activityLogs].slice(0, 15),
        }));
        return created;
      },

      deleteStaff: (id) =>
        set((state) => ({
          staff: state.staff.filter((m) => m.id !== id),
        })),

      addDPR: (input) => {
        const existingForSite = get().dprs.filter((d) => d.siteId === input.siteId);
        const created: WorkspaceDPR = {
          ...input,
          id: `dpr-${Date.now()}`,
          reportNumber: existingForSite.length + 1,
        };
        const siteName =
          get().sites.find((s) => s.id === input.siteId)?.name || "Site";
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          title: `DPR #${created.reportNumber} (${created.status}) for ${siteName}`,
          actor: created.authorName || "Site Engineer",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          status: "success",
        };
        set((state) => ({
          dprs: [created, ...state.dprs],
          activityLogs: [log, ...state.activityLogs].slice(0, 15),
        }));
        return created;
      },

      addAttendance: (input) => {
        const created: WorkspaceAttendance = {
          ...input,
          id: `att-${Date.now()}`,
        };
        const siteName =
          get().sites.find((s) => s.id === input.siteId)?.name || "Site";
        const log: WorkspaceActivityLog = {
          id: `log-${Date.now()}`,
          title: `${created.staffName} checked in at ${siteName}`,
          actor: created.staffName,
          time: created.checkIn,
          status: created.geofenceOk ? "success" : "warning",
        };
        set((state) => ({
          attendances: [created, ...state.attendances],
          activityLogs: [log, ...state.activityLogs].slice(0, 15),
        }));
        return created;
      },

      addMilestone: (input) => {
        const created: WorkspaceMilestone = {
          ...input,
          id: `ms-${Date.now()}`,
        };
        set((state) => ({
          milestones: [created, ...state.milestones],
        }));
        return created;
      },

      addIssue: (input) => {
        const created: WorkspaceIssue = {
          ...input,
          id: `iss-${Date.now()}`,
        };
        set((state) => ({
          issues: [created, ...state.issues],
        }));
        return created;
      },

      updateIssueStatus: (id, status) =>
        set((state) => ({
          issues: state.issues.map((i) => (i.id === id ? { ...i, status } : i)),
        })),
    }),
    {
      name: "sitetrack-workspace-v1",
    }
  )
);
