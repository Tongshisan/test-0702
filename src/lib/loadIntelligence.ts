/**
 * loadIntelligence.ts
 *
 * The single source of truth for ALL load suggestions across Load Planner.
 *
 * Consolidates what was previously scattered across:
 *   - smartDefaults.ts (TYPE_DEFAULT_LOADS)
 *   - communityLoadSeeder.ts (CURATED_DC, CURATED_AC)
 *   - loads/data.ts (CURATED_DC_DEFAULTS, CURATED_AC_DEFAULTS)
 *   - QuickAddLoads.tsx (COMMUNITY_SUGGESTIONS)
 *   - StarterPackBanner.tsx (STARTER_PACKS)
 *
 * Provides:
 *   1. Named Load Templates — Weekend Warrior, Full-Timer, Overlander, etc.
 *   2. Smart Defaults — auto-populated starting point per setup type
 *   3. Community Aggregation — query real load data from Supabase
 *   4. "Builders Like You" — contextual suggestions based on similar rigs
 */

import { DC_LOAD_PRESETS, AC_LOAD_PRESETS, type LoadPreset, type LoadItem } from "@/pages/rig-hub/loads/data";
import { supabase } from "@/lib/supabase";

// ── Types ───────────────────────────────────────────────────────────────────

export interface LoadTemplate {
  id: string;
  name: string;
  description: string;
  setupTypes: string[];
  dcPresetIds: string[];
  acPresetIds: string[];
  tags: string[];
  /** Estimated daily Wh for this template (DC + AC, with load cycles applied) */
  estimatedDailyWh: number;
  source: "curated" | "community" | "user";
}

export interface SmartDefaultConfig {
  setupType: string;
  dcPresetIds: string[];
  acPresetIds: string[];
  confidenceNote: string;
}

export interface CommunityLoadFrequency {
  presetId: string;
  label: string;
  count: number;
  pct: number;
  type: "dc" | "ac";
}

export interface BuilderSuggestion {
  presetId: string;
  label: string;
  icon: string;
  watts: number;
  type: "dc" | "ac";
  count: number;
  reason: string;
}

// ── Named Load Templates ────────────────────────────────────────────────────

export const LOAD_TEMPLATES: LoadTemplate[] = [
  // ── VAN ─────────────────────────────────────────────────────────────────
  {
    id: "van-weekend",
    name: "Weekend Warrior",
    description: "Light setup for weekend getaways — fridge, lights, charging, fan",
    setupTypes: ["van"],
    dcPresetIds: ["12v-fridge-40l", "led-strip", "usb-charging", "roof-fan", "4g-router", "laptop-12v"],
    acPresetIds: ["induction-cooktop", "coffee-machine", "laptop-ac"],
    tags: ["weekend", "light", "starter"],
    estimatedDailyWh: 520,
    source: "curated",
  },
  {
    id: "van-fulltime",
    name: "Full-Timer",
    description: "Everything you need for living in a van full-time",
    setupTypes: ["van"],
    dcPresetIds: ["12v-fridge-60l", "led-strip", "led-reading", "laptop-12v", "4g-router", "roof-fan", "water-pump-12v", "usb-charging", "12v-fan", "dash-cam"],
    acPresetIds: ["induction-cooktop", "coffee-machine", "laptop-ac", "microwave-small"],
    tags: ["full-time", "living", "comprehensive"],
    estimatedDailyWh: 780,
    source: "curated",
  },
  {
    id: "van-remote",
    name: "Remote Worker",
    description: "Work from anywhere — reliable internet, laptop power, quiet fridge",
    setupTypes: ["van"],
    dcPresetIds: ["laptop-12v", "4g-router", "starlink", "usb-charging", "led-strip", "12v-fridge-40l", "tablet"],
    acPresetIds: ["laptop-ac", "coffee-machine"],
    tags: ["work", "internet", "productivity"],
    estimatedDailyWh: 650,
    source: "curated",
  },
  {
    id: "van-minimal",
    name: "Minimalist",
    description: "Bare essentials — phone, lights, small fridge, no inverter needed",
    setupTypes: ["van"],
    dcPresetIds: ["12v-fridge-40l", "led-strip", "usb-charging", "12v-fan"],
    acPresetIds: [],
    tags: ["minimal", "dc-only", "budget"],
    estimatedDailyWh: 280,
    source: "curated",
  },
  {
    id: "van-overland",
    name: "Overlander",
    description: "Remote adventure ready — comms, navigation, robust power",
    setupTypes: ["van"],
    dcPresetIds: ["12v-fridge-60l", "led-strip", "usb-charging", "4g-router", "ham-radio", "roof-fan", "water-pump-12v", "12v-kettle"],
    acPresetIds: ["induction-cooktop", "coffee-machine", "laptop-ac"],
    tags: ["overland", "remote", "adventure"],
    estimatedDailyWh: 720,
    source: "curated",
  },

  // ── RV ────────────────────────────────────────────────────────────────────
  {
    id: "rv-family",
    name: "Family Touring",
    description: "Family road trip essentials — entertainment, comfort, cooking",
    setupTypes: ["rv"],
    dcPresetIds: ["12v-fridge-60l", "led-downlight", "exterior-led", "12v-tv", "wifi-router", "water-pump-12v", "usb-charging", "roof-fan", "stereo-12v"],
    acPresetIds: ["microwave-small", "induction-cooktop", "tv-32", "coffee-machine", "fridge-ac-180l"],
    tags: ["family", "touring", "comfort"],
    estimatedDailyWh: 950,
    source: "curated",
  },
  {
    id: "rv-grey",
    name: "Grey Nomad",
    description: "Long-haul touring comfort — full amenities for extended travel",
    setupTypes: ["rv"],
    dcPresetIds: ["12v-fridge-80l", "led-downlight", "exterior-led", "12v-tv", "wifi-router", "water-pump-12v", "stereo-12v", "usb-charging", "roof-fan"],
    acPresetIds: ["microwave-small", "induction-cooktop", "tv-32", "coffee-machine", "fridge-ac-180l", "air-con-small"],
    tags: ["long-haul", "comfort", "retirement"],
    estimatedDailyWh: 1150,
    source: "curated",
  },
  {
    id: "rv-weekend",
    name: "Weekend Caravan",
    description: "Light RV setup for weekend escapes",
    setupTypes: ["rv"],
    dcPresetIds: ["12v-fridge-60l", "led-downlight", "usb-charging", "wifi-router", "water-pump-12v"],
    acPresetIds: ["induction-cooktop", "coffee-machine", "tv-32"],
    tags: ["weekend", "light", "starter"],
    estimatedDailyWh: 680,
    source: "curated",
  },

  // ── UTE ───────────────────────────────────────────────────────────────────
  {
    id: "ute-touring",
    name: "Touring 4WD",
    description: "Classic touring ute — fridge, comms, lights, basic tools",
    setupTypes: ["ute"],
    dcPresetIds: ["ute-dual-fridge", "ute-canopy-light", "uhf-cb-radio", "gps-unit", "usb-charging", "tyre-inflator", "12v-kettle", "dual-battery-monitor"],
    acPresetIds: ["laptop-ac", "microwave-small", "kettle-ac"],
    tags: ["touring", "4wd", "classic"],
    estimatedDailyWh: 420,
    source: "curated",
  },
  {
    id: "ute-trade",
    name: "Trade Ute",
    description: "Work site power — lights, comms, tool charging",
    setupTypes: ["ute"],
    dcPresetIds: ["ute-work-light", "usb-charging", "uhf-cb-radio", "dual-battery-monitor", "ute-air-compressor-12v", "ute-dash-cam-4k"],
    acPresetIds: ["ute-battery-charger-240v", "ute-drill-impact", "ute-laptop-charger"],
    tags: ["trade", "work", "tools"],
    estimatedDailyWh: 380,
    source: "curated",
  },
  {
    id: "ute-overland",
    name: "Overlander",
    description: "Remote adventure ready — full comms, recovery, comfort",
    setupTypes: ["ute"],
    dcPresetIds: ["ute-dual-fridge", "ute-canopy-light", "ute-work-light", "uhf-cb-radio", "gps-unit", "sat-communicator", "usb-charging", "tyre-inflator", "ute-air-compressor-12v", "diesel-heater-full", "ute-rooftop-tent-fan"],
    acPresetIds: ["kettle-ac", "induction-cooktop", "coffee-machine", "toaster-oven", "laptop-ac", "ute-battery-charger-240v", "ute-drill-impact", "ebike-charger"],
    tags: ["overland", "remote", "adventure"],
    estimatedDailyWh: 650,
    source: "curated",
  },

  // ── MARINE ──────────────────────────────────────────────────────────────
  {
    id: "marine-day",
    name: "Day Sailor",
    description: "Day sailing essentials — nav, comms, small fridge",
    setupTypes: ["marine"],
    dcPresetIds: ["anchor-light", "nav-lights", "vhf-radio", "usb-charging", "12v-fridge-40l", "depth-sounder"],
    acPresetIds: ["laptop-ac", "battery-charger-ac"],
    tags: ["day", "sailing", "starter"],
    estimatedDailyWh: 380,
    source: "curated",
  },
  {
    id: "marine-offshore",
    name: "Offshore Cruiser",
    description: "Blue water cruising — full nav, autopilot, watermaker",
    setupTypes: ["marine"],
    dcPresetIds: ["anchor-light", "nav-lights", "nav-electronics", "vhf-radio", "ais-transponder", "autopilot", "12v-fridge-60l", "watermaker-12v", "usb-charging", "bilge-pump", "radar", "sat-phone"],
    acPresetIds: ["laptop-ac", "battery-charger-ac", "marine-watermaker-ac", "starlink-ac"],
    tags: ["offshore", "cruising", "blue-water"],
    estimatedDailyWh: 820,
    source: "curated",
  },
  {
    id: "marine-liveaboard",
    name: "Liveaboard",
    description: "Living on the water — comfort, cooking, entertainment",
    setupTypes: ["marine"],
    dcPresetIds: ["anchor-light", "nav-lights", "12v-fridge-60l", "usb-charging", "laptop-12v", "nav-electronics", "vhf-radio", "water-pump-12v", "stereo-12v"],
    acPresetIds: ["laptop-ac", "coffee-machine", "tv-32", "battery-charger-ac"],
    tags: ["liveaboard", "comfort", "living"],
    estimatedDailyWh: 720,
    source: "curated",
  },

  // ── CABIN ─────────────────────────────────────────────────────────────
  {
    id: "cabin-weekend",
    name: "Weekend Retreat",
    description: "Off-grid weekend cabin — lights, water, basic cooking",
    setupTypes: ["cabin"],
    dcPresetIds: ["cabin-lighting", "usb-charging", "laptop-12v", "wifi-router", "pump-pressure-cabin"],
    acPresetIds: ["fridge-ac-180l", "induction-cooktop", "microwave", "tv-32", "laptop-ac"],
    tags: ["weekend", "retreat", "starter"],
    estimatedDailyWh: 850,
    source: "curated",
  },
  {
    id: "cabin-fulltime",
    name: "Full-Time Off-Grid",
    description: "Permanent off-grid living — all amenities, laundry, hot water",
    setupTypes: ["cabin"],
    dcPresetIds: ["cabin-lighting", "exterior-led", "usb-charging", "laptop-12v", "wifi-router", "security-cam", "pump-pressure-cabin", "alarm-system"],
    acPresetIds: ["fridge-ac-300l", "induction-cooktop", "microwave", "tv-55", "laptop-ac", "desktop-pc", "washing-machine", "air-con-small", "heat-pump-hw", "starlink-ac", "slow-cooker-ac"],
    tags: ["full-time", "living", "comprehensive"],
    estimatedDailyWh: 1650,
    source: "curated",
  },
  {
    id: "cabin-workshop",
    name: "Workshop Cabin",
    description: "Work-focused cabin — tools, computers, good lighting",
    setupTypes: ["cabin"],
    dcPresetIds: ["cabin-lighting", "exterior-led", "usb-charging", "laptop-12v", "wifi-router", "security-cam"],
    acPresetIds: ["fridge-ac-180l", "desktop-pc", "monitor", "printer", "induction-cooktop", "microwave", "laptop-ac"],
    tags: ["workshop", "work", "tools"],
    estimatedDailyWh: 1100,
    source: "curated",
  },

  // ── SHED ────────────────────────────────────────────────────────────────
  {
    id: "shed-workshop",
    name: "Workshop",
    description: "Off-grid workshop — power tools, charging, good lighting",
    setupTypes: ["shed"],
    dcPresetIds: ["workshop-led", "usb-charging", "laptop-12v", "wifi-router", "battery-charger-12v", "security-cam", "alarm-system"],
    acPresetIds: ["laptop-ac", "angle-grinder", "air-compressor-small", "bench-grinder", "dust-extractor", "3d-printer", "drill-press", "table-saw"],
    tags: ["workshop", "tools", "maker"],
    estimatedDailyWh: 1200,
    source: "curated",
  },
  {
    id: "shed-studio",
    name: "Studio / Office",
    description: "Creative workspace — computers, lighting, climate control",
    setupTypes: ["shed"],
    dcPresetIds: ["workshop-led", "usb-charging", "laptop-12v", "wifi-router", "security-cam"],
    acPresetIds: ["laptop-ac", "desktop-pc", "monitor", "printer", "3d-printer", "laser-cutter", "air-con-small", "fridge-ac-180l"],
    tags: ["studio", "office", "creative"],
    estimatedDailyWh: 950,
    source: "curated",
  },
];

// ── Smart Defaults ──────────────────────────────────────────────────────────

export const SMART_DEFAULTS: Record<string, SmartDefaultConfig> = {
  van: {
    setupType: "van",
    dcPresetIds: ["12v-fridge-40l", "led-strip", "usb-charging", "laptop-12v", "4g-router", "roof-fan", "water-pump-12v"],
    acPresetIds: ["induction-cooktop", "coffee-machine", "laptop-ac"],
    confidenceNote: "Typical 12V van build — 100Ah LiFePO4, 2×100W solar, ~520Wh/day",
  },
  rv: {
    setupType: "rv",
    dcPresetIds: ["12v-fridge-60l", "led-downlight", "exterior-led", "usb-charging", "laptop-12v", "wifi-router", "roof-fan", "water-pump-12v", "12v-tv", "stereo-12v"],
    acPresetIds: ["induction-cooktop", "microwave-small", "coffee-machine", "tv-32", "laptop-ac", "fridge-ac-180l"],
    confidenceNote: "Typical 12V caravan — 120Ah LiFePO4, 2×100W solar, ~780Wh/day",
  },
  cabin: {
    setupType: "cabin",
    dcPresetIds: ["cabin-lighting", "exterior-led", "usb-charging", "laptop-12v", "wifi-router", "security-cam", "pump-pressure-cabin"],
    acPresetIds: ["induction-cooktop", "microwave", "fridge-ac-300l", "tv-55", "laptop-ac", "desktop-pc", "washing-machine", "air-con-small", "heat-pump-hw"],
    confidenceNote: "Typical 24V cabin — 200Ah LiFePO4, 2×300W solar, ~1400Wh/day",
  },
  marine: {
    setupType: "marine",
    dcPresetIds: ["anchor-light", "nav-lights", "12v-fridge-60l", "usb-charging", "laptop-12v", "nav-electronics", "vhf-radio", "ais-transponder", "autopilot", "water-pump-12v", "bilge-pump"],
    acPresetIds: ["laptop-ac", "battery-charger-ac", "marine-watermaker-ac", "starlink-ac"],
    confidenceNote: "Typical 12V marine — 100Ah AGM, 2×100W solar, ~620Wh/day",
  },
  ute: {
    setupType: "ute",
    dcPresetIds: ["ute-dual-fridge", "ute-canopy-light", "usb-charging", "uhf-cb-radio", "gps-unit", "4g-router", "sat-communicator", "dual-battery-monitor", "tyre-inflator", "ute-air-compressor-12v", "ute-water-pump-12v", "battery-charger-12v", "12v-kettle", "12v-fan", "diesel-heater-full"],
    acPresetIds: ["kettle-ac", "induction-cooktop", "coffee-machine", "toaster-oven", "laptop-ac", "ute-laptop-charger", "ute-battery-charger-240v", "ute-drill-impact", "ebike-charger"],
    confidenceNote: "Typical 12V ute — 100Ah LiFePO4, 2×80W solar, ~480Wh/day",
  },
  shed: {
    setupType: "shed",
    dcPresetIds: ["workshop-led", "usb-charging", "laptop-12v", "wifi-router", "battery-charger-12v", "security-cam", "alarm-system"],
    acPresetIds: ["laptop-ac", "angle-grinder", "air-compressor-small", "bench-grinder", "dust-extractor", "3d-printer"],
    confidenceNote: "Typical 24V shed — 200Ah LiFePO4, 2×300W solar, ~1100Wh/day",
  },
};

// ── Resolution Functions ──────────────────────────────────────────────────

function presetToLoadItem(preset: LoadPreset, suffix: string): LoadItem {
  return {
    id: `${preset.id}-${suffix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    presetId: preset.id,
    label: preset.label,
    icon: preset.icon,
    watts: preset.watts,
    continuousWatts: preset.continuousWatts,
    peakWatts: preset.peakWatts,
    loadCycle: preset.loadCycle,
    hoursPerDay: preset.hoursPerDay,
    qty: preset.qty,
    type: preset.type,
    category: preset.category,
    enabled: true,
    notes: preset.notes,
    priority: preset.priority ?? "flexible",
    usageMode: preset.usageMode ?? "continuous",
    cycleCount: preset.cycleCount,
    cycleDurationMinutes: preset.cycleDurationMinutes,
    concurrentGroup: preset.concurrentGroup,
  };
}

export function resolvePresetIdsToLoads(presetIds: string[], type: "dc" | "ac", suffix: string): LoadItem[] {
  const presets = type === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS;
  return presetIds
    .map((id) => presets.find((p) => p.id === id))
    .filter((p): p is LoadPreset => p !== undefined)
    .map((p) => presetToLoadItem(p, suffix));
}

/** Resolve a template to actual LoadItem arrays */
export function resolveTemplateToLoads(template: LoadTemplate): { dc: LoadItem[]; ac: LoadItem[] } {
  return {
    dc: resolvePresetIdsToLoads(template.dcPresetIds, "dc", template.id),
    ac: resolvePresetIdsToLoads(template.acPresetIds, "ac", template.id),
  };
}

/** Resolve smart defaults to actual LoadItem arrays */
export function resolveSmartDefaultsToLoads(config: SmartDefaultConfig): { dc: LoadItem[]; ac: LoadItem[] } {
  return {
    dc: resolvePresetIdsToLoads(config.dcPresetIds, "dc", "smart"),
    ac: resolvePresetIdsToLoads(config.acPresetIds, "ac", "smart"),
  };
}

/** Get all templates matching a setup type */
export function getTemplatesForSetupType(setupType: string): LoadTemplate[] {
  return LOAD_TEMPLATES.filter((t) => t.setupTypes.includes(setupType));
}

/** Get smart defaults for a setup type */
export function getSmartDefaultsForSetupType(setupType: string): SmartDefaultConfig {
  return SMART_DEFAULTS[setupType] ?? SMART_DEFAULTS.van;
}

/** Get the "starter" template for a setup type (lowest estimatedDailyWh) */
export function getStarterTemplateForSetupType(setupType: string): LoadTemplate | null {
  const templates = getTemplatesForSetupType(setupType);
  return templates.sort((a, b) => a.estimatedDailyWh - b.estimatedDailyWh)[0] ?? null;
}

// ── Community Aggregation ───────────────────────────────────────────────────

/**
 * Query Supabase for the most common loads across all load profiles
 * matching a given setup type. Returns frequency data for community insights.
 */
export async function getCommunityLoadAggregation(
  setupType: string,
  limit = 10
): Promise<CommunityLoadFrequency[]> {
  try {
    // First, get all saved_systems of this type
    const { data: systems, error: sysErr } = await supabase
      .from("saved_systems")
      .select("id")
      .eq("system_type", setupType)
      .is("deleted_at", null)
      .limit(100);

    if (sysErr || !systems || systems.length === 0) return [];

    const systemIds = systems.map((s) => s.id as string);

    // Get all load profiles for these systems
    const { data: profiles, error: profErr } = await supabase
      .from("load_profiles")
      .select("dc_loads, ac_loads")
      .in("system_id", systemIds);

    if (profErr || !profiles || profiles.length === 0) return [];

    // Count preset IDs
    const counts = new Map<string, { count: number; type: "dc" | "ac"; label: string }>();

    for (const profile of profiles) {
      const dcLoads = (profile.dc_loads ?? []) as Array<{ presetId?: string; label?: string }>;
      const acLoads = (profile.ac_loads ?? []) as Array<{ presetId?: string; label?: string }>;

      for (const load of dcLoads) {
        const pid = load.presetId;
        if (!pid) continue;
        const existing = counts.get(pid);
        if (existing) {
          existing.count++;
        } else {
          counts.set(pid, { count: 1, type: "dc", label: load.label ?? pid });
        }
      }

      for (const load of acLoads) {
        const pid = load.presetId;
        if (!pid) continue;
        const existing = counts.get(pid);
        if (existing) {
          existing.count++;
        } else {
          counts.set(pid, { count: 1, type: "ac", label: load.label ?? pid });
        }
      }
    }

    const totalProfiles = profiles.length;
    const allPresets = [...DC_LOAD_PRESETS, ...AC_LOAD_PRESETS];

    const result: CommunityLoadFrequency[] = Array.from(counts.entries())
      .map(([presetId, info]) => {
        const preset = allPresets.find((p) => p.id === presetId);
        return {
          presetId,
          label: preset?.label ?? info.label,
          count: info.count,
          pct: Math.round((info.count / totalProfiles) * 100),
          type: info.type,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return result;
  } catch {
    return [];
  }
}

// ── "Builders Like You" Suggestions ─────────────────────────────────────────

/**
 * Find loads that builders with similar rigs (same type, similar voltage)
 * have added, that the current user hasn't added yet.
 *
 * This powers the "Builders with a 200Ah LiFePO4 van also typically add..."
 * feature.
 */
export async function getBuildersLikeYouLoadSuggestions(
  setupType: string,
  voltage: number,
  existingPresetIds: string[],
  limit = 5
): Promise<BuilderSuggestion[]> {
  try {
    // Find similar systems (same type, voltage within ±6V)
    const { data: similarSystems, error: sysErr } = await supabase
      .from("saved_systems")
      .select("id, voltage_num")
      .eq("system_type", setupType)
      .is("deleted_at", null)
      .gte("voltage_num", voltage - 6)
      .lte("voltage_num", voltage + 6)
      .limit(50);

    if (sysErr || !similarSystems || similarSystems.length === 0) return [];

    const systemIds = similarSystems.map((s) => s.id as string);

    // Get load profiles for these systems
    const { data: profiles, error: profErr } = await supabase
      .from("load_profiles")
      .select("dc_loads, ac_loads")
      .in("system_id", systemIds);

    if (profErr || !profiles || profiles.length === 0) return [];

    // Count preset IDs across all similar builds
    const counts = new Map<string, { count: number; type: "dc" | "ac"; label: string; icon: string; watts: number }>();

    for (const profile of profiles) {
      const dcLoads = (profile.dc_loads ?? []) as Array<{ presetId?: string; label?: string; icon?: string; watts?: number }>;
      const acLoads = (profile.ac_loads ?? []) as Array<{ presetId?: string; label?: string; icon?: string; watts?: number }>;

      for (const load of dcLoads) {
        const pid = load.presetId;
        if (!pid) continue;
        const existing = counts.get(pid);
        if (existing) {
          existing.count++;
        } else {
          counts.set(pid, {
            count: 1,
            type: "dc",
            label: load.label ?? pid,
            icon: load.icon ?? "ri-plug-line",
            watts: load.watts ?? 0,
          });
        }
      }

      for (const load of acLoads) {
        const pid = load.presetId;
        if (!pid) continue;
        const existing = counts.get(pid);
        if (existing) {
          existing.count++;
        } else {
          counts.set(pid, {
            count: 1,
            type: "ac",
            label: load.label ?? pid,
            icon: load.icon ?? "ri-flashlight-line",
            watts: load.watts ?? 0,
          });
        }
      }
    }

    // Filter out loads the user already has, sort by popularity
    const allPresets = [...DC_LOAD_PRESETS, ...AC_LOAD_PRESETS];
    const existingSet = new Set(existingPresetIds);

    const suggestions: BuilderSuggestion[] = Array.from(counts.entries())
      .filter(([presetId]) => !existingSet.has(presetId))
      .map(([presetId, info]) => {
        const preset = allPresets.find((p) => p.id === presetId);
        const pct = Math.round((info.count / profiles.length) * 100);
        return {
          presetId,
          label: preset?.label ?? info.label,
          icon: preset?.icon ?? info.icon,
          watts: preset?.watts ?? info.watts,
          type: info.type,
          count: info.count,
          reason: pct >= 50
            ? `Added by ${pct}% of similar ${setupType} builds`
            : `Popular in ${setupType} builds`,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return suggestions;
  } catch {
    return [];
  }
}

// ── Template-aware Smart Defaults ───────────────────────────────────────────

/**
 * Get smart defaults that are aware of the rig's battery size and location.
 * A 400Ah van in Queensland gets different suggestions than a 100Ah van in Scotland.
 */
export function getContextualSmartDefaults(
  setupType: string,
  batteryAh: number,
  locationCountry?: string,
  sunHours?: number
): SmartDefaultConfig {
  const base = getSmartDefaultsForSetupType(setupType);

  // Large battery = suggest more loads
  const isLargeBattery = batteryAh >= 200;
  const isVeryLargeBattery = batteryAh >= 400;

  // High sun = suggest more AC loads (more solar to recharge)
  const isHighSun = (sunHours ?? 4.5) >= 5.5;

  let extraDc: string[] = [];
  let extraAc: string[] = [];

  if (setupType === "van" || setupType === "rv") {
    if (isLargeBattery) {
      extraDc = ["12v-fridge-80l", "starlink", "12v-tv"];
      extraAc = ["microwave-small", "toaster-oven"];
    }
    if (isVeryLargeBattery && isHighSun) {
      extraAc = [...extraAc, "air-con-small"];
    }
  }

  if (setupType === "cabin") {
    if (isLargeBattery) {
      extraDc = ["security-cam", "alarm-system"];
      extraAc = ["washing-machine", "heat-pump-hw"];
    }
  }

  if (setupType === "ute") {
    if (isLargeBattery) {
      extraDc = ["ute-work-light", "ute-spotlights"];
      extraAc = ["ute-angle-grinder", "ute-welder-inverter"];
    }
  }

  // Deduplicate
  const dcSet = new Set([...base.dcPresetIds, ...extraDc]);
  const acSet = new Set([...base.acPresetIds, ...extraAc]);

  return {
    setupType,
    dcPresetIds: Array.from(dcSet),
    acPresetIds: Array.from(acSet),
    confidenceNote: base.confidenceNote + (isLargeBattery ? " — expanded for larger battery bank" : ""),
  };
}

// ── Export helpers for backward compatibility ───────────────────────────────

/** Get curated DC preset IDs for a setup type (replaces CURATED_DC in communityLoadSeeder.ts) */
export function getCuratedDcIds(setupType: string): string[] {
  return SMART_DEFAULTS[setupType]?.dcPresetIds ?? SMART_DEFAULTS.van.dcPresetIds;
}

/** Get curated AC preset IDs for a setup type (replaces CURATED_AC in communityLoadSeeder.ts) */
export function getCuratedAcIds(setupType: string): string[] {
  return SMART_DEFAULTS[setupType]?.acPresetIds ?? SMART_DEFAULTS.van.acPresetIds;
}

/** Get starter pack preset IDs for a setup type (replaces STARTER_PACKS in StarterPackBanner.tsx) */
export function getStarterPackIds(setupType: string): { dc: string[]; ac: string[] } {
  const template = getStarterTemplateForSetupType(setupType);
  if (!template) {
    const defaults = getSmartDefaultsForSetupType(setupType);
    return { dc: defaults.dcPresetIds.slice(0, 6), ac: defaults.acPresetIds.slice(0, 4) };
  }
  return { dc: template.dcPresetIds, ac: template.acPresetIds };
}