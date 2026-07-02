/**
 * useDbLoads — Fetches authoritative appliance data from the `appliance_specs`
 * Supabase table and returns it in the `QuickLoad` shape used by the wizard.
 *
 * Architecture:
 *  - DB is the single source of truth for all appliance specs
 *  - Loads are keyed by `id` so they never duplicate the local preset list
 *  - A "starter" query returns one representative per grouping_name + setup_type
 *    (the verified one, or lowest-watt if multiple verified)
 *  - Offline fallback: IndexedDB cache (30-minute TTL)
 *  - The hook filters by rig_type so only relevant appliances load
 *
 * DB schema used:
 *   appliance_specs(id, label, grouping_name, category, type, setup_types[],
 *                   watts, continuous_watts, load_cycle, hours_per_day,
 *                   seasonal_defaults jsonb, times_per, verified,
 *                   priority, usage_mode, cycle_count, cycle_duration_minutes,
 *                   concurrent_group, seasons[], notes, brand, model)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import type { QuickLoad } from "@/lib/rigTypeConfig";

// ── DB row shape ──────────────────────────────────────────────────────
interface ApplianceRow {
  id: string;
  label: string;
  brand: string | null;
  model: string | null;
  grouping_name: string | null;
  category: string | null;
  type: "dc" | "ac";
  setup_types: string[];
  watts: number;
  continuous_watts: number | null;
  load_cycle: number | null;
  hours_per_day: number | null;
  seasonal_defaults: Record<string, { times_per_day: number; hours_per_use: number }> | null;
  times_per: string | null;
  priority: string | null;
  usage_mode: string | null;
  cycle_count: number | null;
  cycle_duration_minutes: number | null;
  concurrent_group: string | null;
  seasons: string[] | null;
  notes: string | null;
  verified: boolean | null;
}

// ── Category → icon mapping ───────────────────────────────────────────
const CATEGORY_ICON_MAP: Record<string, string> = {
  "Refrigeration":            "ri-fridge-line",
  "Climate":                  "ri-temp-cold-line",
  "Heating":                  "ri-fire-line",
  "Hot Water":                "ri-drop-line",
  "Thermal / Water Heating":  "ri-drop-line",
  "Cooking":                  "ri-restaurant-line",
  "Laundry":                  "ri-t-shirt-line",
  "Plumbing":                 "ri-water-flash-line",
  "Lighting":                 "ri-lightbulb-line",
  "Computing":                "ri-computer-line",
  "Entertainment":            "ri-tv-line",
  "Electronics":              "ri-smartphone-line",
  "Navigation":               "ri-compass-3-line",
  "Safety":                   "ri-shield-check-line",
  "Tools":                    "ri-tools-line",
  "Power Tools":              "ri-tools-line",
  "Marine":                   "ri-ship-line",
  "Ventilation":              "ri-windy-line",
  "Water Systems":            "ri-water-flash-line",
  "Personal Care":            "ri-user-heart-line",
  "Medical":                  "ri-first-aid-kit-line",
  "Transport":                "ri-car-line",
};

function getIconForCategory(cat: string | null): string {
  if (!cat) return "ri-plug-line";
  return CATEGORY_ICON_MAP[cat] ?? "ri-plug-line";
}

// ── Convert DB row → QuickLoad (wizard-compatible) ─────────────────
export function applianceRowToQuickLoad(row: ApplianceRow): QuickLoad {
  // Determine effective hours from seasonal_defaults fallback → hours_per_day
  const hoursPerDay = row.hours_per_day ?? 1;

  // Compute seasonalHours from seasonal_defaults if present
  type SeasonKey = "summer" | "autumn" | "winter" | "spring";
  let seasonalHours: Partial<Record<SeasonKey, number>> | undefined;
  if (row.seasonal_defaults) {
    const sd = row.seasonal_defaults;
    const seasons: SeasonKey[] = ["summer", "autumn", "winter", "spring"];
    const mapped: Partial<Record<SeasonKey, number>> = {};
    let hasVariance = false;

    for (const s of seasons) {
      const entry = sd[s];
      if (entry) {
        const daily =
          row.times_per === "week"
            ? (entry.times_per_day * entry.hours_per_use) / 7
            : entry.times_per_day * entry.hours_per_use;
        mapped[s] = Math.min(24, Math.max(0, daily));
      } else {
        mapped[s] = hoursPerDay;
      }
    }

    // Only attach if there's meaningful seasonal variance (>15 min difference)
    const vals = Object.values(mapped) as number[];
    if (vals.length > 0) {
      const max = Math.max(...vals);
      const min = Math.min(...vals);
      hasVariance = (max - min) * 60 > 15; // 15-minute threshold
    }

    if (hasVariance) seasonalHours = mapped;
  }

  const icon = getIconForCategory(row.category);

  return {
    id: row.id,
    label: row.brand && row.model ? `${row.brand} ${row.model}` : row.label,
    icon,
    watts: row.watts,
    hours: hoursPerDay,
    isAc: row.type === "ac",
    tier: row.priority === "critical" ? "essential" : row.priority === "opportunistic" ? "luxury" : "comfort",
    dutyCycle: row.load_cycle ?? undefined,
    realityNote: row.notes ?? undefined,
    seasonalHours,
  };
}

// ── IndexedDB cache helpers (30-min TTL) ──────────────────────────────
const DB_CACHE_KEY = "watt_db_loads_cache_v3";
const CACHE_TTL_MS = 30 * 60 * 1000;

interface CacheEntry {
  ts: number;
  rows: ApplianceRow[];
  rigType: string;
}

async function readCache(rigType: string): Promise<ApplianceRow[] | null> {
  try {
    const raw = localStorage.getItem(`${DB_CACHE_KEY}_${rigType}`);
    if (!raw) return null;
    const entry: CacheEntry = JSON.parse(raw);
    if (Date.now() - entry.ts > CACHE_TTL_MS) return null;
    if (entry.rigType !== rigType) return null;
    return entry.rows;
  } catch {
    return null;
  }
}

async function writeCache(rigType: string, rows: ApplianceRow[]): Promise<void> {
  try {
    const entry: CacheEntry = { ts: Date.now(), rows, rigType };
    localStorage.setItem(`${DB_CACHE_KEY}_${rigType}`, JSON.stringify(entry));
  } catch {
    // ignore quota errors — cache is best-effort
  }
}

// ── Rig type mapping (wizard → DB setup_types) ────────────────────────
const RIG_TYPE_MAP: Record<string, string> = {
  van:            "van",
  rv:             "rv",
  caravan:        "rv",
  truck:          "ute",
  ute:            "ute",
  cabin:          "cabin",
  marine:         "marine",
  skoolie:        "rv",
  rooftop_tent:   "van",
  camper_trailer: "van",
};

// ── Starter set: grouping_name priority per rig type ─────────────────
// These are the grouping_names that should appear as "default selected" loads
// in the wizard's load step, arranged in the order they'll appear.
// The DB query selects the best representative for each group.
const STARTER_GROUPINGS_BY_RIG: Record<string, { dc: string[]; ac: string[] }> = {
  van: {
    dc: ["Compressor Fridge", "LED Lights", "Phone Charger", "Roof Vent Fan", "Water Pump", "Diesel Heater", "Router", "12V Kettle"],
    ac: ["Induction Cooktop", "Coffee Machine", "Microwave", "Toaster", "Air Fryer", "Air Conditioner"],
  },
  rv: {
    dc: ["Compressor Fridge", "LED Lights", "Water Pump", "Roof Vent Fan", "Diesel Heater", "Router", "Hot Water Heater"],
    ac: ["Induction Cooktop", "Coffee Machine", "Microwave", "Toaster", "Air Conditioner", "Washing Machine"],
  },
  ute: {
    dc: ["Compressor Fridge", "LED Lights", "UHF Radio", "GPS", "Air Compressor", "Diesel Heater"],
    ac: ["Electric Kettle", "Coffee Machine", "Induction Cooktop", "Tool Battery Charger"],
  },
  cabin: {
    dc: ["LED Lights", "Router", "Water Pump", "Diesel Heater"],
    ac: ["Compressor Fridge", "Induction Cooktop", "Microwave", "Washing Machine", "Air Conditioner", "Coffee Machine", "Electric Kettle"],
  },
  marine: {
    dc: ["Marine Fridge", "Navigation", "VHF Radio", "Bilge Pump", "LED Lights", "Router"],
    ac: ["Coffee Machine", "Microwave"],
  },
};

function getStarterGroupings(rigType: string): { dc: string[]; ac: string[] } {
  const dbType = RIG_TYPE_MAP[rigType] ?? "van";
  return STARTER_GROUPINGS_BY_RIG[dbType] ?? STARTER_GROUPINGS_BY_RIG.van;
}

// ── Main hook ─────────────────────────────────────────────────────────

export interface UseDbLoadsResult {
  /** All appliances for this rig type (full catalog) */
  allLoads: QuickLoad[];
  /** Starter subset — one per category grouping, ideal for pre-selection */
  starterLoads: QuickLoad[];
  /** Starter load IDs that should be pre-selected by default */
  defaultSelectedIds: Set<string>;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useDbLoads(rigType: string, enabled = true): UseDbLoadsResult {
  const [allLoads, setAllLoads] = useState<QuickLoad[]>([]);
  const [starterLoads, setStarterLoads] = useState<QuickLoad[]>([]);
  const [defaultSelectedIds, setDefaultSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchRef = useRef(false);

  const dbType = RIG_TYPE_MAP[rigType] ?? "van";

  const fetchLoads = useCallback(async () => {
    if (!enabled) return;
    if (fetchRef.current) return;
    fetchRef.current = true;
    setLoading(true);
    setError(null);

    try {
      // Check cache first
      const cached = await readCache(dbType);
      if (cached && cached.length > 0) {
        processRows(cached);
        setLoading(false);
        fetchRef.current = false;
        return;
      }

      // Fetch from Supabase — all verified appliances for this rig type
      const { data, error: dbError } = await supabase
        .from("appliance_specs")
        .select("id, label, brand, model, grouping_name, category, type, setup_types, watts, continuous_watts, load_cycle, hours_per_day, seasonal_defaults, times_per, priority, usage_mode, cycle_count, cycle_duration_minutes, concurrent_group, seasons, notes, verified")
        .contains("setup_types", [dbType])
        .eq("verified", true)
        .order("category", { ascending: true })
        .order("label", { ascending: true });

      if (dbError) throw new Error(dbError.message);

      const rows = (data ?? []) as ApplianceRow[];
      await writeCache(dbType, rows);
      processRows(rows);
    } catch (err) {
      console.error("[useDbLoads] fetch error:", err);
      setError(err instanceof Error ? err.message : "Failed to load appliances");
    } finally {
      setLoading(false);
      fetchRef.current = false;
    }
  }, [dbType, enabled]);

  function processRows(rows: ApplianceRow[]) {
    // Convert all rows to QuickLoad
    const all = rows.map(applianceRowToQuickLoad);
    setAllLoads(all);

    // Build starter set: for each category group, pick best representative
    // Priority: fewest watts (most efficient) within grouping_name + type
    const grouped = new Map<string, ApplianceRow[]>();
    for (const row of rows) {
      const key = `${row.grouping_name ?? row.category}_${row.type}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(row);
    }

    // Pick the representative (median-watt appliance) per group
    const representatives: ApplianceRow[] = [];
    for (const group of grouped.values()) {
      const sorted = [...group].sort((a, b) => a.watts - b.watts);
      // Pick the median — not the cheapest (too weak) or the most expensive (overkill)
      const idx = Math.floor(sorted.length / 2);
      representatives.push(sorted[idx]);
    }

    const starterQuickLoads = representatives.map(applianceRowToQuickLoad);
    setStarterLoads(starterQuickLoads);

    // Determine default selected IDs based on rig-type starter groupings
    const { dc: dcGroups, ac: acGroups } = getStarterGroupings(rigType);
    const allTargetGroups = new Set([...dcGroups, ...acGroups]);

    const selectedIds = new Set<string>();
    for (const row of representatives) {
      const groupName = row.grouping_name ?? row.category ?? "";
      // Check if any target group is a substring match (handles "Compressor Fridge" matching "Fridge" group etc)
      const isMatch = Array.from(allTargetGroups).some((target) =>
        groupName.toLowerCase().includes(target.toLowerCase()) ||
        target.toLowerCase().includes(groupName.toLowerCase())
      );
      if (isMatch) {
        selectedIds.add(row.id);
      }
    }

    setDefaultSelectedIds(selectedIds);
  }

  useEffect(() => {
    fetchRef.current = false;
    fetchLoads();
  }, [fetchLoads]);

  return {
    allLoads,
    starterLoads,
    defaultSelectedIds,
    loading,
    error,
    refetch: () => {
      fetchRef.current = false;
      fetchLoads();
    },
  };
}

// ── Expose rig type mapper for external use ───────────────────────────
export { RIG_TYPE_MAP };

/**
 * Legacy preset ID fallback map.
 * Old saved rigs may reference preset IDs from the old appliancePresets.ts hardcoded file.
 * This resolves them to their current DB appliance_specs IDs so rig hubs load correctly.
 */
export const LEGACY_PRESET_ID_MAP: Record<string, string> = {
  // DC water pumps (old appliancePresets IDs → DB IDs)
  "shurflo-2088":              "water-pump-shurflo",
  "shurflo-4008":              "water-pump-shurflo",
  "jabsco-par-max":            "water-pump-shurflo",
  "flojet-4300":               "water-pump-shurflo",
  // DC water heaters
  "truma-combi-6e":            "truma-combi-gas",
  "generic-12v-tankless":      "renogy-water-heater-12v",
  "bosch-compact-wh":          "renogy-water-heater-12v",
  // Evap coolers → vent fan fallback
  "convair-magicool-12v-dc":   "roof-vent-fan-generic",
  "bonaire-12v-swampy":        "roof-vent-fan-generic",
  // AC evap coolers
  "braemar-lc-q":              "roof-vent-fan-generic",
  "coolbreeze-cbd-240v":       "roof-vent-fan-generic",
};

/**
 * Resolve a saved preset ID to its current DB ID.
 * Returns the original ID if no mapping exists (already in DB or custom load).
 */
export function resolvePresetId(savedId: string): string {
  return LEGACY_PRESET_ID_MAP[savedId] ?? savedId;
}