export const APP_NAME = "SiteTrack";
export const APP_DESCRIPTION = "Construction Monitoring & Supervision SaaS";
export const DEFAULT_CURRENCY = "PKR";
export const DEFAULT_TIMEZONE = "Asia/Karachi";
export const DEFAULT_GEOFENCE_RADIUS = 100; // meters
export const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
export const MAX_PHOTO_SIZE = 800 * 1024; // 800 KB compressed target
export const PHOTO_QUALITY = 0.8;

export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ORG_ADMIN: "ORG_ADMIN",
  PROJECT_MANAGER: "PROJECT_MANAGER",
  PLANNER: "PLANNER",
  CONSULTANT: "CONSULTANT",
  CONTRACTOR: "CONTRACTOR",
  VIEWER: "VIEWER",
} as const;

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ORG_ADMIN: "Organisation Admin",
  PROJECT_MANAGER: "Project Manager",
  PLANNER: "Planner / Project Controls",
  CONSULTANT: "Consultant Engineer",
  CONTRACTOR: "Contractor Engineer",
  VIEWER: "Viewer / Auditor",
};

export const PROJECT_STATUS_COLORS: Record<string, string> = {
  PLANNING: "bg-blue-100 text-blue-800",
  ACTIVE: "bg-green-100 text-green-800",
  ON_HOLD: "bg-yellow-100 text-yellow-800",
  COMPLETED: "bg-gray-100 text-gray-800",
  CLOSED: "bg-red-100 text-red-800",
};

export const DPR_STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-800",
  SUBMITTED: "bg-blue-100 text-blue-800",
  VERIFIED: "bg-purple-100 text-purple-800",
  APPROVED: "bg-green-100 text-green-800",
  RETURNED: "bg-red-100 text-red-800",
};

export const PRIORITY_COLORS: Record<string, string> = {
  LOW: "bg-gray-100 text-gray-700",
  MEDIUM: "bg-yellow-100 text-yellow-800",
  HIGH: "bg-orange-100 text-orange-800",
  CRITICAL: "bg-red-100 text-red-800",
};

export const WEATHER_OPTIONS = [
  "Sunny", "Partly Cloudy", "Cloudy", "Light Rain", "Heavy Rain",
  "Thunderstorm", "Fog", "Windy", "Hot", "Cold", "Snow",
];

export const TRADES = [
  "Mason", "Steel Fixer", "Carpenter", "Plumber", "Electrician",
  "Painter", "Tiler", "Labourer", "Skilled Labourer", "Welder",
  "Heavy Equipment Operator", "Surveyor", "Safety Officer", "Supervisor",
  "Foreman", "Helper",
];

export const EQUIPMENT_TYPES = [
  "Excavator", "Loader", "Bulldozer", "Crane", "Concrete Mixer",
  "Concrete Pump", "Vibrator", "Compactor", "Generator", "Water Tanker",
  "Dump Truck", "Tipper", "Transit Mixer", "Scaffolding", "Welding Machine",
  "Bar Bending Machine", "Bar Cutting Machine", "Batching Plant",
];

export const DEFAULT_SITE_TRADES = [
  "Mason",
  "Labourer",
  "Steel Fixer",
  "Carpenter",
  "Supervisor",
];

export const DEFAULT_SITE_EQUIPMENT = [
  "Concrete Mixer",
  "Vibrator",
  "Compactor",
  "Generator",
];

export const WORK_SECTIONS = [
  "Earthwork", "Concrete", "Masonry", "Plastering", "Flooring",
  "Roofing", "Steel Structure", "Reinforcement", "Formwork",
  "Waterproofing", "Painting", "Electrical", "Plumbing",
  "HVAC", "Fire Safety", "Finishing", "Landscaping", "Road Work",
  "Drainage", "Foundation",
];

export const SUBSCRIPTION_PLANS = {
  FREE_TRIAL: {
    name: "Free Trial",
    maxProjects: 1,
    maxUsers: 5,
    maxStorageMb: 500,
    aiCredits: 10,
    durationDays: 14,
  },
  STANDARD: {
    name: "Standard",
    maxProjects: 5,
    maxUsers: 25,
    maxStorageMb: 5000,
    aiCredits: 100,
    priceMonthly: 4999,
  },
  PROFESSIONAL: {
    name: "Professional",
    maxProjects: 20,
    maxUsers: 100,
    maxStorageMb: 25000,
    aiCredits: 500,
    priceMonthly: 14999,
  },
  ENTERPRISE: {
    name: "Enterprise",
    maxProjects: -1, // unlimited
    maxUsers: -1,
    maxStorageMb: 100000,
    aiCredits: 2000,
    priceMonthly: 49999,
  },
};
