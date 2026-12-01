export type Locale = "en" | "ur";

export const TRANSLATIONS: Record<Locale, Record<string, string>> = {
  en: {
    dashboard: "Dashboard",
    projects: "Projects",
    sites: "Sites",
    boq: "BOQ & Progress",
    dprs: "Daily Reports",
    attendance: "Attendance",
    staff: "Staff",
    milestones: "Milestones",
    reports: "Reports",
    issues: "Issues",
    settings: "Settings",
    newProject: "New Project",
    uploadBoq: "Upload BOQ",
    createDpr: "Create DPR",
    checkIn: "Check In",
    checkOut: "Check Out",
    offlineMode: "Offline Mode",
    onlineSynced: "Online",
  },
  ur: {
    dashboard: "ڈیش بورڈ",
    projects: "منصوبے",
    sites: "سائٹس",
    boq: "بی او کیو اور پیش رفت",
    dprs: "روزانہ رپورٹس",
    attendance: "حاضری",
    staff: "عملہ",
    milestones: "اہم مراحل",
    reports: "رپورٹس",
    issues: "مسائل",
    settings: "ترتیبات",
    newProject: "نیا منصوبہ",
    uploadBoq: "بی او کیو اپ لوڈ",
    createDpr: "روزانہ رپورٹ بنائیں",
    checkIn: "چیک ان",
    checkOut: "چیک آؤٹ",
    offlineMode: "آف لائن موڈ",
    onlineSynced: "آن لائن",
  },
};

export function isRTL(locale: Locale): boolean {
  return locale === "ur";
}
