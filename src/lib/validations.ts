import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must contain at least one uppercase letter")
    .regex(/[0-9]/, "Must contain at least one number"),
  confirmPassword: z.string(),
  organisationName: z.string().min(2, "Organisation name is required"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export const projectSchema = z.object({
  name: z.string().min(2, "Project name is required"),
  code: z.string().min(1, "Project code is required").max(20),
  client: z.string().optional(),
  consultant: z.string().optional(),
  contractor: z.string().optional(),
  fundingSource: z.string().optional(),
  contractNumber: z.string().optional(),
  contractType: z.string().optional(),
  contractValue: z.number().min(0).optional(),
  currency: z.string().default("PKR"),
  startDate: z.string(),
  endDate: z.string(),
  location: z.string().optional(),
  district: z.string().optional(),
  province: z.string().optional(),
  scopeOfWork: z.string().optional(),
});

export const siteSchema = z.object({
  name: z.string().min(2, "Site name is required"),
  code: z.string().min(1, "Site code is required"),
  address: z.string().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  geofenceRadius: z.number().min(10).max(10000).default(100),
  accessNotes: z.string().optional(),
  contactPerson: z.string().optional(),
  scopeDescription: z.string().optional(),
  budget: z.number().min(0).optional(),
});

export const dprSchema = z.object({
  siteId: z.string(),
  date: z.string(),
  weather: z.string().optional(),
  temperature: z.string().optional(),
  notes: z.string().optional(),
  planForTomorrow: z.string().optional(),
  workExecuted: z.array(z.object({
    activityId: z.string(),
    qtyExecuted: z.number().optional(),
    percent: z.number().min(0).max(100).optional(),
    notes: z.string().optional(),
  })).optional(),
  manpower: z.array(z.object({
    trade: z.string(),
    count: z.number().int().min(0),
    hours: z.number().min(0).optional(),
  })).optional(),
  equipment: z.array(z.object({
    equipment: z.string(),
    count: z.number().int().min(0),
    hoursUsed: z.number().min(0).optional(),
    remarks: z.string().optional(),
  })).optional(),
  materials: z.array(z.object({
    material: z.string(),
    unit: z.string(),
    quantityReceived: z.number().min(0).optional(),
    quantityUsed: z.number().min(0).optional(),
    remarks: z.string().optional(),
  })).optional(),
});

export const progressEntrySchema = z.object({
  activityId: z.string(),
  boqItemId: z.string().optional(),
  date: z.string(),
  qtyExecuted: z.number().min(0).optional(),
  percent: z.number().min(0).max(100).optional(),
  notes: z.string().optional(),
});

export const attendanceSchema = z.object({
  siteId: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0),
  selfieUrl: z.string().optional(),
});

export const milestoneSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().optional(),
  dueDate: z.string(),
  weight: z.number().min(0).max(100).default(0),
});

export const staffSchema = z.object({
  name: z.string().min(2, "Name is required"),
  designation: z.string(),
  organisation: z.string(),
  organisationType: z.enum(["CLIENT", "CONSULTANT", "CONTRACTOR"]),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  qualification: z.string().optional(),
});

export const inviteUserSchema = z.object({
  email: z.string().email("Valid email is required"),
  name: z.string().min(2, "Name is required"),
  role: z.enum(["ORG_ADMIN", "PROJECT_MANAGER", "PLANNER", "CONSULTANT", "CONTRACTOR", "VIEWER"]),
  projectIds: z.array(z.string()).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ProjectInput = z.infer<typeof projectSchema>;
export type SiteInput = z.infer<typeof siteSchema>;
export type DPRInput = z.infer<typeof dprSchema>;
export type ProgressEntryInput = z.infer<typeof progressEntrySchema>;
export type AttendanceInput = z.infer<typeof attendanceSchema>;
export type MilestoneInput = z.infer<typeof milestoneSchema>;
export type StaffInput = z.infer<typeof staffSchema>;
export type InviteUserInput = z.infer<typeof inviteUserSchema>;
