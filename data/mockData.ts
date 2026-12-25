export type PortalMode = "customer" | "factory";
export type ServiceTierId = "basic" | "interior" | "signature";
export type VehicleSize = "hatch_sedan" | "compact_suv" | "mpv_suv";
export type BayStage =
  | "checked_in"
  | "washing_completed"
  | "polishing"
  | "qc"
  | "ready";
export type ShiftStatus = "Absent" | "Present" | "On Break" | "Off Shift";
export type PaymentStatus = "advance_paid" | "Paid";
export type DirtSeverity = "Light" | "Moderate" | "Heavy";
export type QueryStatus = "New" | "Replied" | "Resolved";

export interface CustomerQuery {
  id: string;
  supabaseId?: string;
  customerName: string;
  contactInfo: string;
  vehiclePlate: string;
  message: string;
  status: QueryStatus;
  replyNote: string;
  createdAtLabel: string;
}

export interface ScanAnnotation {
  id: string;
  xPercent: number;
  yPercent: number;
  zone: string;
  finding: string;
  severityPercent: number;
}

export interface SampleVehicle {
  id: string;
  name: string;
  category: string;
  vehicleSize: VehicleSize;
  plate: string;
  imagePath: string;
  scanTimeSec: number;
  dirtLevel: DirtSeverity;
  annotations: ScanAnnotation[];
  recommendedTierId: ServiceTierId;
  recommendedAddonIds: string[];
  aiSummary: string;
}

export interface ServiceTierConfig {
  id: ServiceTierId;
  name: string;
  tagline: string;
  benchmarkInrRange: string;
  benchmarkUsdRange: string;
  pricesBySize: Record<VehicleSize, number>;
  durationMins: number;
  features: string[];
}

export interface AddOnItem {
  id: string;
  name: string;
  description: string;
  priceInr: number;
  durationMins: number;
}

export interface StaffMember {
  id: string;
  supabaseId?: string;
  name: string;
  role: string;
  initials: string;
  assignedBay: string;
  status: ShiftStatus;
  checkedInAt: string | null;
  faceIdConfidence: number;
  photoUrl?: string | null;
  snapshotUrl?: string | null;
}

export interface IntakeReport {
  id: string;
  supabaseId?: string;
  plate: string;
  vehicleName: string;
  customerName: string;
  imageUrl: string;
  uploadedAt: string;
  slotLabel: string;
  dirtLevel: DirtSeverity;
  issues: string[];
  suggestedAddOns: string[];
  recommendedTierId: ServiceTierId;
  linkedJobId?: string;
}

export interface StockItem {
  id: string;
  supabaseId?: string;
  name: string;
  category: string;
  percent: number;
  unitLabel: string;
  reorderThreshold: number;
}

export interface JobCard {
  id: string;
  supabaseId?: string;
  plate: string;
  vehicleName: string;
  customerName: string;
  bayNumber: string;
  stage: BayStage;
  tierId: ServiceTierId;
  addonIds: string[];
  technician: string;
  elapsedMinutes: number;
  totalInr: number;
  advancePaid: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
  slotLabel: string;
  statusMessage: string;
  statusUpdatedAt: string;
  beforeImageUrl?: string | null;
  afterImageUrl?: string | null;
}

export const BOTTLENECK_THRESHOLD_MINS = 45;
export const DAILY_REVENUE_TARGET_INR = 50000;

export const INITIAL_STOCK_ITEMS: StockItem[] = [
  {
    id: "STK-SNOW",
    name: "Active Snow Foam",
    category: "Wash Chemistry",
    percent: 68,
    unitLabel: "34 / 50 L",
    reorderThreshold: 20,
  },
  {
    id: "STK-SHAMPOO",
    name: "pH Neutral Shampoo",
    category: "Wash Chemistry",
    percent: 42,
    unitLabel: "21 / 50 L",
    reorderThreshold: 20,
  },
  {
    id: "STK-CERAMIC",
    name: "Ceramic Coat Kits",
    category: "Protection",
    percent: 16,
    unitLabel: "4 / 25 Kits",
    reorderThreshold: 20,
  },
  {
    id: "STK-MICRO",
    name: "Microfiber Packs",
    category: "Consumables",
    percent: 74,
    unitLabel: "37 / 50 Packs",
    reorderThreshold: 20,
  },
];

export const NEXT_STAGE_MAP: Record<BayStage, BayStage> = {
  checked_in: "washing_completed",
  washing_completed: "polishing",
  polishing: "qc",
  qc: "ready",
  ready: "ready",
};

export function buildStageStatusMessage(
  nextStage: BayStage,
  technicianName: string,
  time12Hour: string
): string {
  switch (nextStage) {
    case "washing_completed":
      return `Washing completed — preparing next bay stage by ${technicianName} at ${time12Hour}`;
    case "polishing":
      return `Washing completed — now moving to Polishing & Detailing by ${technicianName} at ${time12Hour}`;
    case "qc":
      return `Polishing & Detailing finished — entering Quality Control by ${technicianName} at ${time12Hour}`;
    case "ready":
      return `Quality Control passed — Ready for Pickup (verified by ${technicianName} at ${time12Hour})`;
    default:
      return `Vehicle checked in at bay — assigned to ${technicianName} at ${time12Hour}`;
  }
}

export const INR_PER_USD = 83;
export const BOOKING_ADVANCE_INR = 1000;

export function formatUsdApprox(inr: number): string {
  const usd = Math.round(inr / INR_PER_USD);
  return `~$${usd}`;
}

export function formatInr(inr: number): string {
  return `₹${inr.toLocaleString("en-IN")}`;
}

/**
 * Normalizes any Date, 24-hour ("21:00", "08:00"), or 12-hour string
 * strictly into 12-hour AM/PM format (e.g., "09:00 PM").
 */
export function formatTo12Hour(input?: Date | string | null): string {
  if (!input) {
    return new Date()
      .toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
      .toUpperCase();
  }

  if (input instanceof Date) {
    return input
      .toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
      .toUpperCase();
  }

  const trimmed = input.trim();
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    const h = String(Number(ampmMatch[1])).padStart(2, "0");
    return `${h}:${ampmMatch[2]} ${ampmMatch[3].toUpperCase()}`;
  }

  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    let hour = Number(match24[1]);
    const mins = match24[2];
    const period = hour >= 12 ? "PM" : "AM";
    hour = hour % 12;
    if (hour === 0) hour = 12;
    return `${String(hour).padStart(2, "0")}:${mins} ${period}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed
      .toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
      .toUpperCase();
  }

  return trimmed;
}

export const STUDIO_OPEN_TIME = formatTo12Hour("08:00");
export const STUDIO_CLOSE_TIME = formatTo12Hour("21:00");

export const BAY_OPTIONS = [
  "BAY 01",
  "BAY 02",
  "BAY 03",
  "BAY 04",
  "BAY 05",
  "BAY 06",
];

const RAW_SLOTS_24H = [
  "09:30",
  "11:00",
  "12:30",
  "14:30",
  "16:00",
  "17:30",
  "19:00",
];

export const TIME_SLOTS = RAW_SLOTS_24H.map((t) => formatTo12Hour(t));

export const SERVICE_TIERS: ServiceTierConfig[] = [
  {
    id: "basic",
    name: "Basic / Foam Wash",
    tagline: "Exterior pH-neutral snow foam wash & microfiber dry",
    benchmarkInrRange: "₹350 – ₹600",
    benchmarkUsdRange: "~$4 – $7 USD",
    pricesBySize: {
      hatch_sedan: 350,
      compact_suv: 480,
      mpv_suv: 600,
    },
    durationMins: 25,
    features: [
      "Pre-wash traffic film remover",
      "Exterior pH-neutral snow foam blanket",
      "Alloy wheel & brake dust rinse",
      "Spot-free microfiber dry",
    ],
  },
  {
    id: "interior",
    name: "Interior Detailing",
    tagline: "Deep vacuuming, dashboard polish & seat shampoo",
    benchmarkInrRange: "₹600 – ₹1,200",
    benchmarkUsdRange: "~$7 – $14 USD",
    pricesBySize: {
      hatch_sedan: 650,
      compact_suv: 900,
      mpv_suv: 1200,
    },
    durationMins: 45,
    features: [
      "Deep HEPA vacuuming & crevice air purge",
      "Dashboard polish & satin trim care",
      "Seat shampoo & upholstery conditioning",
      "Dry-steam AC vent sanitization",
    ],
  },
  {
    id: "signature",
    name: "Signature Detailing",
    tagline: "Machine rubbing, paint correction & protective wax",
    benchmarkInrRange: "₹2,500+",
    benchmarkUsdRange: "~$30+ USD",
    pricesBySize: {
      hatch_sedan: 2500,
      compact_suv: 3200,
      mpv_suv: 4000,
    },
    durationMins: 95,
    features: [
      "Clay-bar & iron fallout decontamination",
      "Multi-stage machine rubbing & paint correction",
      "Protective wax & hydrophobic seal",
      "Glass & satin tire finish",
    ],
  },
];

export const ADD_ONS: AddOnItem[] = [
  {
    id: "headlight-polishing",
    name: "Headlight Polishing",
    description: "UV oxidation restoration & optical clear-coat seal.",
    priceInr: 450,
    durationMins: 20,
  },
  {
    id: "ceramic-topup",
    name: "Ceramic Top-Up",
    description: "SiO2 gloss booster for hydrophobic water beading.",
    priceInr: 850,
    durationMins: 25,
  },
  {
    id: "odor-removal",
    name: "Odor Removal",
    description: "Ozone cabin neutralization & fresh mist purge.",
    priceInr: 500,
    durationMins: 15,
  },
];

export function tierIdFromName(name: string): ServiceTierId {
  const lower = name.toLowerCase();
  if (lower.includes("signature")) return "signature";
  if (lower.includes("interior")) return "interior";
  return "basic";
}

export function addonIdsFromNames(names: string[]): string[] {
  return ADD_ONS.filter((a) =>
    names.some((n) => n.toLowerCase() === a.name.toLowerCase())
  ).map((a) => a.id);
}

export const SAMPLE_VEHICLES: SampleVehicle[] = [
  {
    id: "swift",
    name: "Maruti Suzuki Swift",
    category: "Hatchback · Metallic Granite",
    vehicleSize: "hatch_sedan",
    plate: "TN-07-CM-4821",
    imagePath: "/samples/swift.png",
    scanTimeSec: 3.9,
    dirtLevel: "Light",
    annotations: [
      {
        id: "s1",
        xPercent: 48,
        yPercent: 42,
        zone: "Hood & Roof",
        finding: "Light Urban Dust Film",
        severityPercent: 28,
      },
      {
        id: "s2",
        xPercent: 31,
        yPercent: 60,
        zone: "Lower Bumper",
        finding: "Light Road Splash",
        severityPercent: 34,
      },
    ],
    recommendedTierId: "basic",
    recommendedAddonIds: [],
    aiSummary:
      "Light daily commute dust and lower bumper splash with intact clear coat. Basic / Foam Wash is sufficient.",
  },
  {
    id: "creta",
    name: "Hyundai Creta",
    category: "Compact SUV · Phantom Black",
    vehicleSize: "compact_suv",
    plate: "KA-03-MK-9210",
    imagePath: "/samples/creta.png",
    scanTimeSec: 4.4,
    dirtLevel: "Moderate",
    annotations: [
      {
        id: "c1",
        xPercent: 52,
        yPercent: 34,
        zone: "Cabin & Glass",
        finding: "Interior Haze & Seat Wear",
        severityPercent: 52,
      },
      {
        id: "c2",
        xPercent: 62,
        yPercent: 64,
        zone: "Wheel Arches",
        finding: "Moderate Brake Dust & Mud",
        severityPercent: 58,
      },
    ],
    recommendedTierId: "interior",
    recommendedAddonIds: ["odor-removal"],
    aiSummary:
      "Moderate urban mud around lower cladding and cabin moisture haze. Recommending Interior Detailing + Odor Removal.",
  },
  {
    id: "nexon",
    name: "Tata Nexon",
    category: "Compact SUV · Daytona Grey",
    vehicleSize: "compact_suv",
    plate: "TN-09-BX-2145",
    imagePath: "/samples/nexon.png",
    scanTimeSec: 4.8,
    dirtLevel: "Heavy",
    annotations: [
      {
        id: "n1",
        xPercent: 27,
        yPercent: 52,
        zone: "Front Headlights",
        finding: "Heavy UV Lens Oxidation",
        severityPercent: 76,
      },
      {
        id: "n2",
        xPercent: 48,
        yPercent: 44,
        zone: "Paint Clear Coat",
        finding: "Deep Swirl Marks & Grime",
        severityPercent: 68,
      },
      {
        id: "n3",
        xPercent: 69,
        yPercent: 57,
        zone: "Quarter Panel",
        finding: "Baked-On Hard Water Spots",
        severityPercent: 61,
      },
    ],
    recommendedTierId: "signature",
    recommendedAddonIds: ["headlight-polishing", "ceramic-topup"],
    aiSummary:
      "Heavy monsoon grime, hard water etching, and UV headlight haze detected. Recommending Signature Detailing + Headlight Polishing.",
  },
];

export const INITIAL_STAFF_MEMBERS: StaffMember[] = [
  {
    id: "EMP-101",
    name: "Karthik Subramanian",
    role: "Lead Paint Correction Specialist",
    initials: "KS",
    assignedBay: "BAY 01",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-102",
    name: "Arjun Murugan",
    role: "Interior & Steam Technician",
    initials: "AM",
    assignedBay: "BAY 02",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-103",
    name: "Pranav Venkatesh",
    role: "Optical QC Inspector",
    initials: "PV",
    assignedBay: "BAY 03",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-104",
    name: "Deepak Rajendran",
    role: "Foam & Ceramic Detailer",
    initials: "DR",
    assignedBay: "BAY 04",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-105",
    name: "Sanjay Krishnan",
    role: "Headlight Restoration Tech",
    initials: "SK",
    assignedBay: "BAY 05",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-106",
    name: "Naveen Kumar",
    role: "Wheel & Underbody Tech",
    initials: "NK",
    assignedBay: "BAY 02",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-107",
    name: "Harish Balaji",
    role: "Showroom Bay Supervisor",
    initials: "HB",
    assignedBay: "BAY 01",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-108",
    name: "Raghavendra Rao",
    role: "Ozone & Leather Care Tech",
    initials: "RR",
    assignedBay: "BAY 03",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-109",
    name: "Vikram Karthikeyan",
    role: "Senior Machine Polisher",
    initials: "VK",
    assignedBay: "BAY 05",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
  {
    id: "EMP-110",
    name: "Surya Narayanan",
    role: "Evening QC Specialist",
    initials: "SN",
    assignedBay: "BAY 06",
    status: "Absent",
    checkedInAt: null,
    faceIdConfidence: 0,
  },
];

export const INITIAL_INTAKE_REPORTS: IntakeReport[] = [
  {
    id: "INT-4821",
    plate: "TN-07-CM-4821",
    vehicleName: "Maruti Suzuki Swift",
    customerName: "Vikramaditya Rao",
    imageUrl: "/samples/swift.png",
    uploadedAt: formatTo12Hour("15:45"),
    slotLabel: `Today · ${formatTo12Hour("16:00")}`,
    dirtLevel: "Light",
    issues: [
      "Hood & Roof: Light urban dust film",
      "Lower Bumper: Light road splash near wheel well",
    ],
    suggestedAddOns: [],
    recommendedTierId: "basic",
    linkedJobId: "JC-4821",
  },
  {
    id: "INT-9210",
    plate: "KA-03-MK-9210",
    vehicleName: "Hyundai Creta",
    customerName: "Ananya Subramanian",
    imageUrl: "/samples/creta.png",
    uploadedAt: formatTo12Hour("14:15"),
    slotLabel: `Today · ${formatTo12Hour("14:30")}`,
    dirtLevel: "Moderate",
    issues: [
      "Wheel Arches: Moderate brake dust & highway mud",
      "Cabin & Glass: Interior haze & fabric dust",
    ],
    suggestedAddOns: ["Odor Removal"],
    recommendedTierId: "interior",
    linkedJobId: "JC-9210",
  },
  {
    id: "INT-2145",
    plate: "TN-09-BX-2145",
    vehicleName: "Tata Nexon",
    customerName: "Rohan Deshmukh",
    imageUrl: "/samples/nexon.png",
    uploadedAt: formatTo12Hour("12:15"),
    slotLabel: `Today · ${formatTo12Hour("12:30")}`,
    dirtLevel: "Heavy",
    issues: [
      "Front Headlights: Heavy UV lens oxidation",
      "Paint Clear Coat: Deep swirl marks & hard water spots",
    ],
    suggestedAddOns: ["Headlight Polishing", "Ceramic Top-Up"],
    recommendedTierId: "signature",
    linkedJobId: "JC-2145",
  },
];

export const INITIAL_JOB_CARDS: JobCard[] = [
  {
    id: "JC-4821",
    plate: "TN-07-CM-4821",
    vehicleName: "Maruti Suzuki Swift",
    customerName: "Vikramaditya Rao",
    bayNumber: "BAY 01",
    stage: "checked_in",
    tierId: "basic",
    addonIds: ["ceramic-topup"],
    technician: "Karthik Subramanian",
    elapsedMinutes: 6,
    totalInr: 1200,
    advancePaid: 1000,
    balanceDue: 200,
    paymentStatus: "advance_paid",
    slotLabel: formatTo12Hour("16:00"),
    statusMessage: `Vehicle checked in — assigned to Karthik Subramanian at ${formatTo12Hour("16:02")}`,
    statusUpdatedAt: formatTo12Hour("16:02"),
    beforeImageUrl: "/samples/swift.png",
    afterImageUrl: null,
  },
  {
    id: "JC-9210",
    plate: "KA-03-MK-9210",
    vehicleName: "Hyundai Creta",
    customerName: "Ananya Subramanian",
    bayNumber: "BAY 02",
    stage: "washing_completed",
    tierId: "interior",
    addonIds: ["odor-removal"],
    technician: "Arjun Murugan",
    elapsedMinutes: 24,
    totalInr: 1400,
    advancePaid: 1000,
    balanceDue: 400,
    paymentStatus: "advance_paid",
    slotLabel: formatTo12Hour("14:30"),
    statusMessage: `Washing completed — now moving to polishing by Arjun Murugan at ${formatTo12Hour("14:52")}`,
    statusUpdatedAt: formatTo12Hour("14:52"),
    beforeImageUrl: "/samples/creta.png",
    afterImageUrl: null,
  },
  {
    id: "JC-2145",
    plate: "TN-09-BX-2145",
    vehicleName: "Tata Nexon",
    customerName: "Rohan Deshmukh",
    bayNumber: "BAY 03",
    stage: "polishing",
    tierId: "signature",
    addonIds: ["headlight-polishing", "ceramic-topup"],
    technician: "Pranav Venkatesh",
    elapsedMinutes: 48,
    totalInr: 4500,
    advancePaid: 1000,
    balanceDue: 3500,
    paymentStatus: "advance_paid",
    slotLabel: formatTo12Hour("12:30"),
    statusMessage: `Washing completed — now moving to Polishing & Detailing by Pranav Venkatesh at ${formatTo12Hour("13:05")}`,
    statusUpdatedAt: formatTo12Hour("13:05"),
    beforeImageUrl: "/samples/nexon.png",
    afterImageUrl: null,
  },
  {
    id: "JC-8830",
    plate: "TN-22-DK-8830",
    vehicleName: "Honda City",
    customerName: "Siddharth Menon",
    bayNumber: "BAY 04",
    stage: "ready",
    tierId: "signature",
    addonIds: ["ceramic-topup"],
    technician: "Deepak Rajendran",
    elapsedMinutes: 36,
    totalInr: 3350,
    advancePaid: 1000,
    balanceDue: 2350,
    paymentStatus: "advance_paid",
    slotLabel: formatTo12Hour("11:00"),
    statusMessage: `Quality Control passed — Ready for Pickup (verified by Deepak Rajendran at ${formatTo12Hour("12:04")})`,
    statusUpdatedAt: formatTo12Hour("12:04"),
    beforeImageUrl: "/samples/swift.png",
    afterImageUrl: null,
  },
];

export const INITIAL_CUSTOMER_QUERIES: CustomerQuery[] = [
  {
    id: "QRY-901",
    customerName: "Arvind Natarajan",
    contactInfo: "+91 98400 12345",
    vehiclePlate: "TN-07-CM-4821",
    message:
      "Do you use pH-neutral snow foam safe for matte PPF on the front bumper?",
    status: "New",
    replyNote: "",
    createdAtLabel: formatTo12Hour("13:40"),
  },
  {
    id: "QRY-902",
    customerName: "Meenakshi Sundaram",
    contactInfo: "meenakshi.s@z3mail.in",
    vehiclePlate: "TN-10-AC-5519",
    message:
      "Looking to book Interior Detailing + Odor Removal for our Toyota Innova Crysta tomorrow morning.",
    status: "Replied",
    replyNote: "Confirmed 11:00 AM slot availability at Bay 02.",
    createdAtLabel: formatTo12Hour("11:20"),
  },
];

export const BAY_STAGES: { id: BayStage; label: string; shortDesc: string }[] = [
  { id: "checked_in", label: "Checked In", shortDesc: "Intake & Bay Assignment" },
  {
    id: "washing_completed",
    label: "Washing Completed",
    shortDesc: "Foam Wash & Rinse Done",
  },
  {
    id: "polishing",
    label: "Polishing & Detailing",
    shortDesc: "Gloss, Wax & Cabin Care",
  },
  {
    id: "qc",
    label: "Quality Control",
    shortDesc: "LED Swirl & Spot Check",
  },
  {
    id: "ready",
    label: "Ready for Pickup",
    shortDesc: "Final Balance & Handover",
  },
];
