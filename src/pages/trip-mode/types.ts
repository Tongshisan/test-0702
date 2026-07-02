import type { OffGridSystem } from "@/lib/systemData";

export interface TripResult {
  location: string;
  lat: number;
  lon: number;
  avgSunHours: number;
  dailyYieldWh: number;
  dailyLoadWh: number;
  coveragePercent: number;
  autonomyDays: number;
  verdict: "great" | "ok" | "tight" | "insufficient";
  tips: string[];
  monthlyData: { month: number; psh: number }[];
}

export interface HistoryEntry {
  location: string;
  month: number;
  coveragePercent: number;
  verdict: "great" | "ok" | "tight" | "insufficient";
  checkedAt: string;
  lat: number;
  lon: number;
}

export interface CompareResult {
  name: string;
  lat: number;
  lon: number;
  avgSunHours: number;
  dailyYieldWh: number;
  coveragePercent: number;
  autonomyDays: number;
  verdict: "great" | "ok" | "tight" | "insufficient";
  monthlyData: { month: number; psh: number }[];
}

export interface TripModeState {
  systems: OffGridSystem[];
  systemsLoading: boolean;
  selectedSystemId: string | null;
  tripDays: number;
  destination: { name: string; lat: number; lon: number; country?: string } | null;
  month: number;
  result: TripResult | null;
  calculating: boolean;
  calcError: string | null;
  isDemoMode: boolean;
  history: HistoryEntry[];
  healthScore: number | null;
  forecastAdjustedSunHours: number | null;
  drivingHoursPerDay: number;
  selectedLoadProfileWh: number | null;
  forecastMaxTemp: number | null;
  checklistProgress: { complete: number; total: number };
  aiAnalysis: {
    verdict: string;
    biggestFactor: string;
    recommendations: string[];
    worstCase: string;
  } | null;
  aiAnalysisLoading: boolean;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const verdictConfig = {
  great: { color: "#22c55e", label: "Great destination!", icon: "ri-checkbox-circle-fill", bg: "rgba(34,197,94,0.06)", border: "rgba(34,197,94,0.2)" },
  ok: { color: "#84cc16", label: "Should be fine", icon: "ri-checkbox-circle-line", bg: "rgba(132,204,22,0.06)", border: "rgba(132,204,22,0.2)" },
  tight: { color: "#f97316", label: "Will be tight", icon: "ri-alert-line", bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.2)" },
  insufficient: { color: "#f43f5e", label: "Insufficient solar", icon: "ri-close-circle-line", bg: "rgba(244,63,94,0.06)", border: "rgba(244,63,94,0.2)" },
};

export const DEMO_SYSTEM: OffGridSystem = {
  id: "demo-trip-mode",
  name: "Demo Van Build",
  type: "van",
  color: "#f97316",
  voltage: 12,
  powerMode: "ac-dc",
  vehicleMake: "Toyota",
  vehicleModel: "HiAce",
  vehicleYear: "2022",
  alternator: null,
  existingComponents: {
    battery: { brand: "Battle Born", model: "BB10012", ah: 200, qty: 1, chemistry: "lifepo4", voltageV: 12 },
    inverter: { brand: "Victron", model: "Phoenix 12/1200", watts: 1200, type: "pure-sine" },
    panels: { brand: "Renogy", model: "RNG-200D", watts: 200, qty: 2, voc: 24.3, isc: 10.2 },
    mppt: { brand: "Victron", model: "SmartSolar 100/30", maxChargeA: 30, maxPvV: 100 },
    dcdc: { brand: "Victron", model: "Orion-Tr 12/12-30A", outputA: 30 },
  },
  locationProfileIds: [],
  activeLocationProfileId: null,
  buildStatus: "built",
  primaryUse: "weekend",
  locationHint: null,
  autonomyDays: 2,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};