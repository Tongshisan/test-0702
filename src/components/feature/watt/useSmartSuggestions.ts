import { useMemo } from "react";
import { getActiveSystem } from "@/lib/systemData";

// ── Smart suggestion pools by context ─────────────────────────────────────

const BATTERY_TEMPLATES = [
  "Can my {battery} handle {days} days off-grid?",
  "How long will my {battery} last with {dailyLoad}Wh/day?",
  "My battery dropped to {soc}% — is that normal?",
  "Should I upgrade from {battery} to something bigger?",
  "What C-rate is safe for my {battery}?",
  "How much do I need to charge {battery} to get through winter?",
];

const SOLAR_TEMPLATES = [
  "Is my {solar} enough for winter in {region}?",
  "How much power will my {solar} make tomorrow?",
  "Should I add another panel to my {solar} setup?",
  "My {solar} barely charged today — why?",
  "What's the best tilt angle for my {solar}?",
  "Can I add {solar} without a bigger charge controller?",
];

const WIRING_TEMPLATES = [
  "What size cable from my MPPT to battery?",
  "Do I need a fuse between my battery and inverter?",
  "What's the voltage drop on my {battery} to inverter run?",
  "Is my existing cable gauge safe for {maxAmp}A?",
  "How do I wire {voltage}V panels in series?",
];

const TRIP_TEMPLATES = [
  "Is my rig ready for my trip?",
  "How long will my battery last on this trip?",
  "What loads should I leave behind for {tripDuration}?",
  "Will I have enough solar on the road?",
  "Should I bring a generator for backup?",
];

const LOAD_TEMPLATES = [
  "What's my biggest power hog?",
  "How much does my fridge use overnight?",
  "Can I run my {load} and inverter at the same time?",
  "What happens if I turn everything on at once?",
  "How many hours can I run my {load} on battery?",
];

const HEALTH_TEMPLATES = [
  "How healthy is my system overall?",
  "Why is my battery draining faster than usual?",
  "Is my solar charge controller working properly?",
  "My inverter keeps shutting off — why?",
  "What should I check before my next trip?",
];

const COMMUNITY_TEMPLATES = [
  "What's the best battery brand for cold weather?",
  "How do I winterise my solar setup?",
  "What are people using for {voltage}V fridge systems?",
  "Any tips for first-time off-grid in winter?",
];

// ── Build suggestions from rig data ────────────────────────────────────────

export interface RigContext {
  batteryAh?: number;
  batteryChemistry?: string;
  batteryQty?: number;
  solarW?: number;
  solarQty?: number;
  mpptA?: number;
  inverterW?: number;
  inverterType?: string;
  voltage?: number;
  dcdcA?: number;
  rigName?: string;
  rigType?: string;
  region?: string;
  autonomyDays?: number;
  dailyLoadWh?: number;
  hasTrips?: boolean;
  hasSupportTickets?: boolean;
  hasActiveProject?: boolean;
  hasUnreadCommunity?: boolean;
  healthScore?: number;
  topLoad?: string;
  topLoadWatts?: number;
  season?: string;
  mountType?: string;
}

export function buildRigContext(system?: {
  name?: string;
  type?: string;
  voltage?: number;
  location?: { region?: string; autonomyDays?: number };
  existingComponents?: {
    battery?: { qty?: number; ah?: number; chemistry?: string } | null;
    panels?: { qty?: number; watts?: number } | null;
    mppt?: { maxChargeA?: number } | null;
    inverter?: { watts?: number; type?: string } | null;
    dcdc?: { outputA?: number } | null;
  };
  atomicInventory?: {
    batteries?: Array<{ qty?: number; ah?: number; nominalAh?: number; chemistry?: string }>;
    solarArrays?: Array<{ qty?: number; wattsPerPanel?: number; isActive?: boolean }>;
    chargeControllers?: Array<{ maxChargeA?: number; brand?: string }>;
    inverters?: Array<{ watts?: number; type?: string; isActive?: boolean }>;
    dcdcChargers?: Array<{ outputA?: number; brand?: string }>;
  };
} | null): RigContext {
  if (!system) return {};

  const ec = system.existingComponents;
  const ai = system.atomicInventory;

  // Get battery data from atomic or existing
  const batteryQty = ec?.battery?.qty ?? (ai?.batteries?.[0]?.qty || 1);
  const batteryAh = ec?.battery?.ah ?? ai?.batteries?.[0]?.ah ?? ai?.batteries?.[0]?.nominalAh ?? 0;
  const batteryChemistry = ec?.battery?.chemistry ?? ai?.batteries?.[0]?.chemistry ?? "lifepo4";

  // Get solar data — prefer atomicInventory, show per-panel watts
  const solarQty = ec?.panels?.qty ?? (ai?.solarArrays?.reduce((s, a) => s + (a.qty ?? 0), 0) || 0);
  const panelWatts = ec?.panels?.watts ?? (ai?.solarArrays?.[0]?.wattsPerPanel ?? 0);
  const solarW = panelWatts;

  // Get MPPT data
  const mpptA = ec?.mppt?.maxChargeA ?? ai?.chargeControllers?.[0]?.maxChargeA ?? 0;

  // Get inverter data
  const inverterW = ec?.inverter?.watts ?? ai?.inverters?.[0]?.watts ?? 0;
  const inverterType = ec?.inverter?.type ?? ai?.inverters?.[0]?.type ?? "";

  // Get DC-DC data
  const dcdcA = ec?.dcdc?.outputA ?? ai?.dcdcChargers?.[0]?.outputA ?? 0;

  // Get loads from load profile
  let topLoad = "";
  let topLoadWatts = 0;
  try {
    const profiles = JSON.parse(localStorage.getItem("load_profiles") ?? "[]");
    const activeProfile = profiles.find((p: Record<string, unknown>) => (p as { setupId?: string }).setupId === system.name);
    if (activeProfile) {
      const all = [
        ...(activeProfile.dcLoads ?? []),
        ...(activeProfile.acLoads ?? []),
      ].filter((l: { enabled?: boolean; watts?: number }) => l.enabled);
      if (all.length > 0) {
        const sorted = all.sort((a: { watts?: number }, b: { watts?: number }) => (b.watts ?? 0) - (a.watts ?? 0));
        topLoad = sorted[0]?.label ?? "";
        topLoadWatts = sorted[0]?.watts ?? 0;
      }
    }
  } catch {
    // ignore
  }

  // Calculate approximate daily load
  const dailyLoadWh = topLoadWatts > 0
    ? Math.round(allLoadWh(system.name ?? ""))
    : 0;

  return {
    batteryAh: batteryAh * batteryQty,
    batteryChemistry,
    batteryQty,
    solarW,
    solarQty,
    mpptA,
    inverterW,
    inverterType,
    voltage: system.voltage,
    dcdcA,
    rigName: system.name,
    rigType: system.type,
    region: system.location?.region ?? "",
    autonomyDays: system.location?.autonomyDays ?? 3,
    dailyLoadWh,
    topLoad,
    topLoadWatts,
  };
}

// Helper: sum all load Wh
function allLoadWh(rigId: string): number {
  try {
    const profiles = JSON.parse(localStorage.getItem("load_profiles") ?? "[]");
    const activeProfile = profiles.find((p: Record<string, unknown>) => (p as { setupId?: string }).setupId === rigId);
    if (!activeProfile) return 0;
    const all = [
      ...(activeProfile.dcLoads ?? []),
      ...(activeProfile.acLoads ?? []),
    ];
    return all.reduce((sum: number, l: { watts?: number; hoursPerDay?: number; qty?: number }) => {
      const w = (l.watts ?? 0) * (l.qty ?? 1);
      const h = l.hoursPerDay ?? 1;
      return sum + w * h;
    }, 0);
  } catch {
    return 0;
  }
}

// ── Fill templates with real data ────────────────────────────────────────

function fillTemplate(template: string, ctx: RigContext): string {
  return template
    .replace(/{battery}/g, `${ctx.batteryQty ?? 1}x ${ctx.batteryAh ?? "?"}Ah ${(ctx.batteryChemistry ?? "LiFePO4").toUpperCase()}`)
    .replace(/{solar}/g, `${ctx.solarQty ?? 0}x ${ctx.solarW ?? "?"}W`)
    .replace(/{voltage}/g, String(ctx.voltage ?? "12"))
    .replace(/{region}/g, ctx.region || "my region")
    .replace(/{days}/g, String(ctx.autonomyDays ?? "3"))
    .replace(/{dailyLoad}/g, String(ctx.dailyLoadWh ?? "?"))
    .replace(/{maxAmp}/g, String(Math.round((ctx.inverterW ?? 0) / (ctx.voltage ?? 12))))
    .replace(/{load}/g, ctx.topLoad || "biggest load")
    .replace(/{tripDuration}/g, "this trip")
    .replace(/{soc}/g, "40")
    .replace(/{season}/g, "winter")
    .replace(/{mountType}/g, "flat mount");
}

// ── Generate smart suggestions ─────────────────────────────────────────────

export function generateSmartSuggestions(ctx: RigContext, extra?: { hasTrips?: boolean; hasSupport?: boolean; hasProjects?: boolean; hasCommunity?: boolean; healthScore?: number }): string[] {
  const suggestions: string[] = [];

  // Battery-aware suggestions
  if (ctx.batteryAh && ctx.batteryAh > 0) {
    const batteryTemplates = ctx.batteryQty === 1
      ? BATTERY_TEMPLATES.filter(t => !t.includes("battery"))
      : BATTERY_TEMPLATES;
    suggestions.push(fillTemplate(batteryTemplates[0], ctx));
    suggestions.push(fillTemplate(batteryTemplates[1], ctx));
    suggestions.push(fillTemplate(batteryTemplates[2], ctx));
  }

  // Solar-aware suggestions
  if (ctx.solarW && ctx.solarW > 0) {
    suggestions.push(fillTemplate(SOLAR_TEMPLATES[0], ctx));
    suggestions.push(fillTemplate(SOLAR_TEMPLATES[1], ctx));
    suggestions.push(fillTemplate(SOLAR_TEMPLATES[3], ctx));
  }

  // Wiring suggestions
  if (ctx.mpptA && ctx.mpptA > 0) {
    suggestions.push(fillTemplate(WIRING_TEMPLATES[0], ctx));
    suggestions.push(fillTemplate(WIRING_TEMPLATES[1], ctx));
  }

  // Load suggestions
  if (ctx.dailyLoadWh && ctx.dailyLoadWh > 0) {
    suggestions.push(fillTemplate(LOAD_TEMPLATES[0], ctx));
    suggestions.push(fillTemplate(LOAD_TEMPLATES[2], ctx));
  }

  // Health suggestions
  if (ctx.healthScore !== undefined && ctx.healthScore !== null) {
    if (ctx.healthScore < 60) {
      suggestions.push("My system health score is low — what should I fix first?");
    }
  }
  suggestions.push(fillTemplate(HEALTH_TEMPLATES[1], ctx));
  suggestions.push(fillTemplate(HEALTH_TEMPLATES[3], ctx));

  // Trip-aware suggestions
  if (extra?.hasTrips) {
    suggestions.push(fillTemplate(TRIP_TEMPLATES[0], ctx));
    suggestions.push(fillTemplate(TRIP_TEMPLATES[1], ctx));
  }

  // Support-aware suggestions
  if (extra?.hasSupport) {
    suggestions.push("I have a support ticket — is there an update?");
    suggestions.push("Help me troubleshoot my open issue");
  }

  // Project-aware suggestions
  if (extra?.hasProjects) {
    suggestions.push("What's next in my build project?");
    suggestions.push("Review my project progress so far");
  }

  // Community-aware suggestions
  if (extra?.hasCommunity) {
    suggestions.push("What's the community saying about cold-weather setups?");
    suggestions.push("Show me recent builds similar to mine");
  }

  // Fallback: always include some generic-but-smart suggestions
  const fallbacks = [
    "What should I check before my next trip?",
    "How can I make my system more efficient?",
    "What's the most common mistake people make with {voltage}V systems?",
    "Can I add more solar without replacing my charge controller?",
    "Why is my battery voltage reading different from my SOC?",
  ];

  // Fill voltage in fallbacks
  const filledFallbacks = fallbacks.map(t =>
    t.replace(/{voltage}/g, String(ctx.voltage ?? "12"))
  );

  // Combine and shuffle
  const all = [...suggestions, ...filledFallbacks];
  // Shuffle with a stable seed (rigName) so it's consistent per rig
  const seed = (ctx.rigName || "default").split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const shuffled = all
    .map((s, i) => ({ s, key: ((seed + i * 31) % 997) / 997 }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.s);

  // Return top 10 unique suggestions
  return Array.from(new Set(shuffled)).slice(0, 10);
}

// ── Hook ─────────────────────────────────────────────────────────────────

export function useSmartSuggestions(
  system?: Parameters<typeof buildRigContext>[0],
  extra?: { hasTrips?: boolean; hasSupport?: boolean; hasProjects?: boolean; hasCommunity?: boolean; healthScore?: number }
): string[] {
  const ctx = useMemo(() => buildRigContext(system), [system?.name, system?.type, system?.voltage, system?.atomicInventory?.batteries?.length, system?.atomicInventory?.solarArrays?.length]);
  return useMemo(() => generateSmartSuggestions(ctx, extra), [ctx, extra?.hasTrips, extra?.hasSupport, extra?.hasProjects, extra?.hasCommunity, extra?.healthScore]);
}