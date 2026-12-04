export type Locale = "en";

export const TRANSLATIONS: Record<Locale, Record<string, string>> = {
  en: {
    today: "Today",
    newDpr: "New DPR",
    photos: "Photos",
    issues: "Issues",
    manage: "Manage",
    dashboard: "Today",
    projects: "Projects",
    sites: "Sites & Scope",
    boq: "BOQ & WBS",
    dprs: "All DPRs",
    attendance: "Attendance",
    staff: "Staff",
    milestones: "Milestones",
    reports: "Reports",
    settings: "Settings",
    newProject: "Add Project",
    uploadBoq: "Upload BOQ",
    createDpr: "New DPR",
    checkIn: "Check In",
    checkOut: "Check Out",
    offlineMode: "Saved on phone",
    onlineSynced: "Synced",
  },
};

export function isRTL(): boolean {
  return false;
}
