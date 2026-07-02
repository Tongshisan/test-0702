export type PhotoLabel = "vehicle_exterior" | "engine_bay" | "solar_panels" | "components" | "fuse_wiring";

export interface ParsedResult {
  vehicleMake?: string | null;
  vehicleModel?: string | null;
  vehicleYear?: string | null;
  vehicleColor?: string | null;
  alternatorAmps?: number | null;
  alternatorType?: "standard" | "smart" | "variable" | null;
  engineType?: "diesel" | "petrol" | "outboard" | "inboard" | null;
  usageLocation?: string | null;
  primaryUse?: "weekend" | "fulltime" | "touring" | null;
  panelBrand?: string | null;
  panelModel?: string | null;
  panelWatts?: number | null;
  panelQty?: number | null;
  panelVoc?: number | null;
  panelIsc?: number | null;
  panelTiltEstimate?: number | null;
  panelMount?: "roof_fixed" | "portable" | "folding" | null;
  batteryBrand?: string | null;
  batteryModel?: string | null;
  batteryAh?: number | null;
  batteryQty?: number | null;
  batteryChemistry?: "lifepo4" | "agm" | "lead-acid" | "gel" | null;
  batteryVoltage?: number | null;
  inverterBrand?: string | null;
  inverterModel?: string | null;
  inverterWatts?: number | null;
  inverterType?: "pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one" | null;
  mpptBrand?: string | null;
  mpptModel?: string | null;
  mpptMaxChargeA?: number | null;
  mpptMaxPvV?: number | null;
  dcdcBrand?: string | null;
  dcdcModel?: string | null;
  dcdcOutputA?: number | null;
  photoQuality?: "great" | "ok" | "poor" | null;
  photoFeedback?: string | null;
  retakeAngleHint?: string | null;
  confidence: {
    vehicle: number;
    panels: number;
    battery: number;
    inverter: number;
    mppt: number;
    dcdc: number;
  };
  detectedGaps: string[];
  suggestedQuestions: string[];
  rawSummary: string;
}

export interface CapturedPhoto {
  id: string;
  label: PhotoLabel;
  labelDisplay: string;
  file: File;
  preview: string;
  parsed?: ParsedResult;
  parsing?: boolean;
  error?: string;
  skipped?: boolean;
  usedForSupport?: boolean;
}

export type IntakeStep = "welcome" | "photos" | "text_fallback" | "gaps" | "summary";
export type InputMode = "photo" | "text" | null;

export const INTAKE_TYPES = [
  { id: "van",            label: "Van / Campervan",    emoji: "🚐", color: "#f97316", icon: "ri-car-line" },
  { id: "camper_trailer", label: "Camper Trailer",     emoji: "🏕️", color: "#f59e0b", icon: "ri-roadster-line" },
  { id: "caravan",        label: "Caravan",            emoji: "🚌", color: "#10b981", icon: "ri-caravan-line" },
  { id: "motorhome",      label: "Motorhome / RV",     emoji: "🚍", color: "#8b5cf6", icon: "ri-bus-line" },
  { id: "slide_on",       label: "Slide-On Camper",   emoji: "🛻", color: "#ef4444", icon: "ri-truck-line" },
  { id: "ute",            label: "Ute / 4WD",          emoji: "🛻", color: "#dc2626", icon: "ri-truck-line" },
  { id: "cabin",          label: "Off-Grid Cabin",     emoji: "🏡", color: "#22c55e", icon: "ri-home-3-line" },
  { id: "marine",         label: "Boat / Marine",      emoji: "⛵", color: "#38bdf8", icon: "ri-ship-line" },
  { id: "shed",           label: "Shed / Workshop",    emoji: "🔧", color: "#a78bfa", icon: "ri-tools-line" },
] as const;

// Pre-built rig types — these have manufacturer model selection
export const PREBUILT_RIG_TYPES = ["camper_trailer", "caravan", "motorhome", "slide_on"] as const;
export type PrebuiltRigType = typeof PREBUILT_RIG_TYPES[number];
export function isPrebuiltRig(type: string): type is PrebuiltRigType {
  return PREBUILT_RIG_TYPES.includes(type as PrebuiltRigType);
}

export const PHOTO_STEPS: {
  id: PhotoLabel;
  label: string;
  description: string;
  icon: string;
  whatClaudeSees: string[];
  tipText: string;
  coachingAngle: string;
  required: boolean;
  supportValue: string;
}[] = [
  {
    id: "vehicle_exterior",
    label: "Full vehicle / exterior",
    description: "Step back — full vehicle from side or front-quarter angle",
    icon: "ri-car-line",
    whatClaudeSees: ["Vehicle make & model", "Body style & year", "Roof space & panel mounting", "Build style"],
    tipText: "Get the whole vehicle in frame — side shot works best",
    coachingAngle: "Stand ~5m back, slightly front-left, so roof is visible",
    required: true,
    supportValue: "Gives remote helpers full context on the build",
  },
  {
    id: "engine_bay",
    label: "Engine bay / alternator",
    description: "Open the bonnet — get close to the alternator amp label",
    icon: "ri-settings-3-line",
    whatClaudeSees: ["Alternator amp rating", "Smart vs standard", "Diesel vs petrol", "Engine size"],
    tipText: "Alternator label: \"120A\" or \"ALT 90A\" — get close!",
    coachingAngle: "Straight-on shot of alternator label from 30-40cm, avoid glare",
    required: false,
    supportValue: "Critical for diagnosing charging and DC-DC sizing",
  },
  {
    id: "solar_panels",
    label: "Solar panels",
    description: "Panels from above or side showing labels and wiring",
    icon: "ri-sun-line",
    whatClaudeSees: ["Panel brand & wattage", "Panel count", "Tilt angle", "Series vs parallel"],
    tipText: "Capture the label sticker — it shows brand, model & watts",
    coachingAngle: "45° from above so panel surface and label are both visible",
    required: false,
    supportValue: "Helps verify panel sizing and wiring config remotely",
  },
  {
    id: "components",
    label: "Battery, inverter & controller",
    description: "All main electrical gear — battery, inverter, MPPT, DC-DC",
    icon: "ri-cpu-line",
    whatClaudeSees: ["Battery brand, Ah & chemistry", "Inverter make & watts", "MPPT model & amps", "DC-DC if present"],
    tipText: "All gear in one shot — label stickers are gold",
    coachingAngle: "Straight-on ~1m back so labels face you",
    required: true,
    supportValue: "Most useful single photo for remote support diagnostics",
  },
  {
    id: "fuse_wiring",
    label: "Fuse box & cable runs",
    description: "Fuse box, breakers, and main cable runs from battery to busbar",
    icon: "ri-git-branch-line",
    whatClaudeSees: ["Fuse ratings & positions", "Cable gauge & routing", "Missing protection", "Busbar connections"],
    tipText: "Main fuse between battery + and first connection — safety check",
    coachingAngle: "Straight-on so fuse ratings are legible, include cable run to battery",
    required: false,
    supportValue: "Top reason for support questions — catches safety issues fast",
  },
];