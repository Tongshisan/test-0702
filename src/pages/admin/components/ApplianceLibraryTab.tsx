/**
 * ApplianceLibraryTab — Admin canonical appliance/load database
 *
 * The source of truth for default loads in the new rig wizard.
 * Full inline-editable table with seasonal defaults per row (expandable).
 * Seed from hardcoded presets, promote from load_requests.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { DC_LOAD_PRESETS, AC_LOAD_PRESETS } from "@/pages/rig-hub/loads/data";
import type { LoadPreset } from "@/pages/rig-hub/loads/data";

const SEASONS = ["summer", "autumn", "winter", "spring"] as const;
type Season = typeof SEASONS[number];

interface SeasonalDefault {
  times_per_day: number;
  hours_per_use: number;
}

interface ApplianceRecord {
  id: string;
  label: string;
  brand: string;
  model: string;
  grouping_name: string | null;
  category: string;
  type: "dc" | "ac";
  setup_types: string[];
  watts: number;
  continuous_watts: number | null;
  peak_watts: number | null;
  load_cycle: number | null;
  hours_per_day: number | null;
  usage_mode: string;
  cycle_count: number | null;
  cycle_duration_minutes: number | null;
  priority: string;
  concurrent_group: string | null;
  seasons: string[] | null;
  notes: string | null;
  verified: boolean;
  seasonal_defaults: Record<Season, SeasonalDefault> | null;
  times_per: string;
  source: string;
  created_at: string;
  updated_at: string;
}

type EditDraft = Partial<ApplianceRecord> & { _expanded?: boolean };

const CATEGORIES = [
  "Refrigeration", "Cooking", "Lighting", "Electronics", "Climate",
  "Heating", "Ventilation", "Plumbing", "Hot Water", "Thermal / Water Heating",
  "Entertainment", "Navigation", "Safety", "Tools", "Power Tools", "Laundry",
  "Transport", "Other",
];

const SETUP_TYPE_OPTIONS = ["van", "rv", "ute", "cabin", "marine", "shed"];

function smartSeasonalDefaults(p: LoadPreset): Record<Season, SeasonalDefault> {
  const cat = p.category?.toLowerCase() ?? "";
  const label = p.label?.toLowerCase() ?? "";
  const id = p.id?.toLowerCase() ?? "";
  const restrictedSeasons = p.seasons ?? null;

  const build = (
    summer: SeasonalDefault,
    autumn: SeasonalDefault,
    winter: SeasonalDefault,
    spring: SeasonalDefault
  ): Record<Season, SeasonalDefault> => ({ summer, autumn, winter, spring });

  const zero: SeasonalDefault = { times_per_day: 0, hours_per_use: 0 };

  // 24h continuous: fridges, freezers
  if (
    cat.includes("refrigeration") ||
    label.includes("fridge") || label.includes("freezer") ||
    id.includes("fridge") || id.includes("freezer")
  ) {
    return build(
      { times_per_day: 1, hours_per_use: 24 },
      { times_per_day: 1, hours_per_use: 24 },
      { times_per_day: 1, hours_per_use: 24 },
      { times_per_day: 1, hours_per_use: 24 }
    );
  }

  // Diesel / gas heaters — winter/autumn only
  if (
    (cat.includes("heating") || label.includes("heater") || id.includes("heater")) &&
    !label.includes("water") && !label.includes("hot water")
  ) {
    const isSeasonRestricted = restrictedSeasons &&
      (restrictedSeasons.includes("winter") || restrictedSeasons.includes("autumn"));
    if (isSeasonRestricted || p.hoursPerDay >= 4) {
      return build(zero, { times_per_day: 1, hours_per_use: 8 }, { times_per_day: 1, hours_per_use: 10 }, zero);
    }
  }

  // Air conditioning — summer only
  if (
    (cat.includes("climate") && (
      label.includes("air con") || label.includes(" ac") || label.includes("split") ||
      label.includes("rtx") || label.includes("penguin") || label.includes("cool top")
    )) ||
    id.includes("-aircon") || id.includes("rtx")
  ) {
    const isSummerOnly = restrictedSeasons?.includes("summer") ||
      (!restrictedSeasons && (label.includes("air con") || label.includes("split") || label.includes("rtx")));
    if (isSummerOnly) {
      return build({ times_per_day: 1, hours_per_use: 5 }, zero, zero, zero);
    }
  }

  // Ventilation fans
  if (
    (cat.includes("ventilation") || label.includes("roof vent") || label.includes("maxxair") || label.includes("fan-tastic")) &&
    !label.includes("diesel") && !label.includes("bilge")
  ) {
    return build(
      { times_per_day: 1, hours_per_use: 12 },
      { times_per_day: 1, hours_per_use: 1.5 },
      { times_per_day: 1, hours_per_use: 1 },
      { times_per_day: 1, hours_per_use: 6 }
    );
  }

  // Always-on navigation
  if (cat.includes("navigation") || id.includes("nav-light") || id.includes("anchor-light")) {
    return build(
      { times_per_day: 1, hours_per_use: 24 },
      { times_per_day: 1, hours_per_use: 24 },
      { times_per_day: 1, hours_per_use: 24 },
      { times_per_day: 1, hours_per_use: 24 }
    );
  }

  // Washing machines — times_per_day represents times per WEEK (stored in seasonal_defaults but times_per="week")
  // We store ~1 wash per week. In the Wh calc, consumer must divide by 7 when times_per="week"
  if (
    cat.includes("laundry") ||
    label.includes("washing machine") || label.includes("washer")
  ) {
    const cycleDur = p.cycleDurationMinutes ?? 60;
    const hPerUse = Math.round((cycleDur / 60) * 100) / 100;
    // 1 wash per week — store as 1 time per (week unit)
    const washDef: SeasonalDefault = { times_per_day: 1, hours_per_use: hPerUse };
    return build(washDef, washDef, washDef, washDef);
  }

  // Cooking appliances (cyclic)
  if (cat.includes("cooking")) {
    const times = p.cycleCount ?? 1;
    const minsPerUse = p.cycleDurationMinutes ?? (p.hoursPerDay / Math.max(1, times) * 60);
    const hPerUse = Math.round((minsPerUse / 60) * 100) / 100;
    const def: SeasonalDefault = { times_per_day: times, hours_per_use: hPerUse };
    return build(def, def, def, def);
  }

  // Water heating — more in winter
  if (
    cat.includes("hot water") || cat.includes("thermal") ||
    label.includes("water heat") || label.includes("hot water") ||
    id.includes("hotwater") || id.includes("tankless") || id.includes("combi")
  ) {
    return build(
      { times_per_day: 1, hours_per_use: 0.25 },
      { times_per_day: 1, hours_per_use: 0.5 },
      { times_per_day: 1, hours_per_use: 0.75 },
      { times_per_day: 1, hours_per_use: 0.33 }
    );
  }

  // Plumbing / water pumps
  if (cat.includes("plumbing") || label.includes("water pump") || label.includes("pressure pump")) {
    return build(
      { times_per_day: 3, hours_per_use: 0.067 },
      { times_per_day: 3, hours_per_use: 0.067 },
      { times_per_day: 3, hours_per_use: 0.05 },
      { times_per_day: 3, hours_per_use: 0.067 }
    );
  }

  // Lighting — seasonal hours based on night length
  if (cat.includes("lighting") || label.includes("light") || id.includes("light") || id.includes("led-")) {
    return build(
      { times_per_day: 1, hours_per_use: 3 },
      { times_per_day: 1, hours_per_use: 5 },
      { times_per_day: 1, hours_per_use: 7 },
      { times_per_day: 1, hours_per_use: 5 }
    );
  }

  // Electronics / entertainment — more in winter
  if (cat.includes("electronics") || cat.includes("entertainment")) {
    const hoursPerDay = p.hoursPerDay ?? 4;
    const def: SeasonalDefault = { times_per_day: 1, hours_per_use: hoursPerDay };
    return build(
      { times_per_day: 1, hours_per_use: Math.max(1, Math.round(hoursPerDay * 0.8 * 10) / 10) },
      def,
      { times_per_day: 1, hours_per_use: Math.round(hoursPerDay * 1.2 * 10) / 10 },
      def
    );
  }

  // Default: flat across all seasons
  const fallbackH = p.hoursPerDay ?? 1;
  const fallbackTimes = p.cycleCount ?? 1;
  const fallbackHPerUse = p.usageMode === "cyclic" && p.cycleDurationMinutes
    ? p.cycleDurationMinutes / 60
    : fallbackH / Math.max(1, fallbackTimes);
  const fallbackDef: SeasonalDefault = {
    times_per_day: fallbackTimes,
    hours_per_use: Math.round(fallbackHPerUse * 100) / 100,
  };
  return build(fallbackDef, fallbackDef, fallbackDef, fallbackDef);
}

function buildGroupingName(p: LoadPreset): string {
  const cat = p.category ?? "";
  const label = p.label.toLowerCase();
  const id = p.id.toLowerCase();

  if (label.includes("fridge") || label.includes("freezer") || id.includes("fridge") || id.includes("freezer")) {
    if (label.includes("freezer")) return "Compressor Freezer";
    if (label.includes("3-way") || label.includes("absorption")) return "Absorption Fridge";
    if (label.includes("dual") || label.includes("fridge/freezer")) return "Dual Zone Fridge/Freezer";
    return "Compressor Fridge";
  }
  if ((label.includes("heater") || id.includes("heater")) && !label.includes("water")) return "Diesel Heater";
  if (label.includes("split") || label.includes("air con") || label.includes("rtx") || label.includes("cool top")) return "Air Conditioner";
  if (label.includes("evap") || label.includes("swamp") || label.includes("magicool") || label.includes("breezair")) return "Evaporative Cooler";
  if (label.includes("coffee") || label.includes("espresso")) return "Coffee Machine";
  if (label.includes("kettle")) return "Electric Kettle";
  if (label.includes("induction")) return "Induction Cooktop";
  if (label.includes("microwave")) return "Microwave";
  if (label.includes("air fryer") || label.includes("airfryer")) return "Air Fryer";
  if (label.includes("water heater") || label.includes("hot water") || label.includes("tankless") || label.includes("combi")) return "Water Heater";
  if (label.includes("washing machine") || label.includes("washer")) return "Washing Machine";
  if (label.includes("water pump") || label.includes("pressure pump")) return "Water Pump";
  if (label.includes("roof vent") || label.includes("maxxair") || label.includes("fan-tastic")) return "Roof Vent Fan";
  if (label.includes("laptop")) return "Laptop";
  if (label.includes("router") || label.includes("wifi") || label.includes("starlink")) return "Internet Device";
  return cat || p.label;
}

function defaultSeasonalDefaults(hoursPerDay: number | null, cycleCount: number | null, cycleDurationMinutes: number | null, usageMode: string): Record<Season, SeasonalDefault> {
  const dailyH = hoursPerDay ?? 1;
  const times = cycleCount ?? 1;
  const hPerUse = usageMode === "cyclic" && cycleDurationMinutes
    ? cycleDurationMinutes / 60
    : dailyH / Math.max(1, times);
  return {
    summer: { times_per_day: times, hours_per_use: Math.round(hPerUse * 100) / 100 },
    autumn: { times_per_day: times, hours_per_use: Math.round(hPerUse * 100) / 100 },
    winter: { times_per_day: times, hours_per_use: Math.round(hPerUse * 100) / 100 },
    spring: { times_per_day: times, hours_per_use: Math.round(hPerUse * 100) / 100 },
  };
}

function presetToRecord(p: LoadPreset): Omit<ApplianceRecord, "created_at" | "updated_at"> {
  const seasonalDefs = smartSeasonalDefaults(p);
  const groupingName = buildGroupingName(p);
  // Detect weekly appliances (washing machines run ~1x/week, not daily)
  const labelLower = p.label?.toLowerCase() ?? "";
  const catLower = p.category?.toLowerCase() ?? "";
  const isWeekly = labelLower.includes("washing machine") || labelLower.includes("washer") ||
    catLower === "laundry";
  return {
    id: p.id,
    label: p.label,
    brand: p.brand ?? "Generic",
    model: p.model ?? p.label,
    grouping_name: groupingName,
    category: p.category,
    type: p.type,
    setup_types: [...(p.setupTypes as string[])],
    watts: p.watts,
    continuous_watts: p.continuousWatts ?? null,
    peak_watts: p.peakWatts ?? null,
    load_cycle: p.loadCycle ?? null,
    hours_per_day: p.hoursPerDay,
    usage_mode: p.usageMode ?? "continuous",
    cycle_count: p.cycleCount ?? null,
    cycle_duration_minutes: p.cycleDurationMinutes ?? null,
    priority: p.priority ?? "flexible",
    concurrent_group: p.concurrentGroup ?? null,
    seasons: p.seasons ? [...p.seasons] : null,
    notes: p.notes ?? null,
    verified: true,
    seasonal_defaults: seasonalDefs,
    times_per: isWeekly ? "week" : "day",
    source: "curated",
  };
}

// ── Grouping name duplicate/typo detector ────────────────────────────────────
function GroupingHealthPanel({ records }: { records: ApplianceRecord[] }) {
  const missingGrouping = records.filter((r) => !r.grouping_name || r.grouping_name.trim() === "");
  const nullSeasonalDefaults = records.filter((r) => !r.seasonal_defaults);
  
  // Find potential typos: grouping_names that appear only once (singleton groups)
  const groupCounts = new Map<string, number>();
  records.forEach((r) => { if (r.grouping_name) { groupCounts.set(r.grouping_name, (groupCounts.get(r.grouping_name) ?? 0) + 1); } });
  const singletons = records.filter((r) => r.grouping_name && groupCounts.get(r.grouping_name) === 1);
  
  // Find grouping names with inconsistent casing
  const groupingLower = new Map<string, string[]>(); // lowercase -> actual names
  records.forEach((r) => { 
    if (!r.grouping_name) return; 
    const lower = r.grouping_name.toLowerCase(); 
    if (!groupingLower.has(lower)) groupingLower.set(lower, []); 
    groupingLower.get(lower)!.push(r.grouping_name); 
  });
  const casingIssues = Array.from(groupingLower.entries())
    .filter(([, names]) => new Set(names).size > 1)
    .map(([lower, names]) => ({ canonical: lower, variants: [...new Set(names)] }));

  const totalIssues = missingGrouping.length + nullSeasonalDefaults.length + casingIssues.length;
  
  if (totalIssues === 0) return (
    <div className="rounded-xl px-4 py-3 flex items-center gap-2 border" style={{ background: "color-mix(in srgb, var(--color-success) 5%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
      <i className="ri-shield-check-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
      <p className="text-xs font-semibold" style={{ color: "var(--color-success)" }}>All {records.length} appliances healthy — grouping names and seasonal defaults look good</p>
    </div>
  );

  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)" }}>
      <div className="px-4 py-3 border-b flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
        <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-warning)" }} />
        <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>DB Health — {totalIssues} issue{totalIssues !== 1 ? "s" : ""} found</p>
      </div>
      <div className="px-4 py-3 space-y-3" style={{ background: "var(--color-card)" }}>
        {missingGrouping.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-question-mark text-xs mr-1" />Missing grouping_name ({missingGrouping.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {missingGrouping.slice(0, 20).map((r) => (
                <span key={r.id} className="text-[9px] px-2 py-0.5 rounded-full border" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
                  {r.label}
                </span>
              ))}
              {missingGrouping.length > 20 && <span className="text-[9px] text-ink-faint">+{missingGrouping.length - 20} more</span>}
            </div>
          </div>
        )}
        {nullSeasonalDefaults.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-calendar-close-line text-xs mr-1" />Missing seasonal_defaults ({nullSeasonalDefaults.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {nullSeasonalDefaults.slice(0, 20).map((r) => (
                <span key={r.id} className="text-[9px] px-2 py-0.5 rounded-full border" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
                  {r.label}
                </span>
              ))}
            </div>
          </div>
        )}
        {casingIssues.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-text-spacing text-xs mr-1" />Inconsistent grouping_name casing ({casingIssues.length})
            </p>
            <div className="space-y-1">
              {casingIssues.slice(0, 10).map((issue) => (
                <div key={issue.canonical} className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  <span className="font-semibold" style={{ color: "var(--color-warning)" }}>{issue.variants.join(" vs ")}</span>
                  <span className="ml-2 text-ink-faint">— pick one canonical spelling</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {singletons.length > 0 && singletons.length <= 30 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-link-unlink text-xs mr-1" />Singleton groupings (possible typos) ({singletons.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {singletons.map((r) => (
                <span key={r.id} className="text-[9px] px-2 py-0.5 rounded-full border" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-muted)" }}>
                  {r.grouping_name} ({r.label})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ApplianceLibraryTab() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<ApplianceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [editDrafts, setEditDrafts] = useState<Record<string, EditDraft>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"all" | "dc" | "ac">("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterVerified, setFilterVerified] = useState<"all" | "verified" | "unverified">("all");
  const [search, setSearch] = useState("");
  const [loadRequests, setLoadRequests] = useState<Array<{ id: string; load_name: string; load_type: string; typical_watts: number | null; category: string | null; description: string | null; status: string }>>([]);
  const [showPromotePanel, setShowPromotePanel] = useState(false);
  const [showHealthPanel, setShowHealthPanel] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkApplying, setBulkApplying] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("appliance_specs")
      .select("*")
      .order("category", { ascending: true })
      .order("label", { ascending: true });
    if (!error && data) setRecords(data as ApplianceRecord[]);
    setLoading(false);
  }, []);

  const loadPendingRequests = useCallback(async () => {
    const { data } = await supabase
      .from("load_requests")
      .select("id, load_name, load_type, typical_watts, category, description, status")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(50);
    setLoadRequests(data ?? []);
  }, []);

  useEffect(() => {
    loadRecords();
    loadPendingRequests();
  }, [loadRecords, loadPendingRequests]);

  const filtered = records.filter((r) => {
    if (filterType !== "all" && r.type !== filterType) return false;
    if (filterCategory !== "all" && r.category !== filterCategory) return false;
    if (filterVerified === "verified" && !r.verified) return false;
    if (filterVerified === "unverified" && r.verified) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.label.toLowerCase().includes(q) ||
        r.brand.toLowerCase().includes(q) ||
        r.model.toLowerCase().includes(q) ||
        (r.category?.toLowerCase().includes(q) ?? false) ||
        (r.grouping_name?.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const allFilteredSelected = filtered.length > 0 && filtered.every((r) => selectedIds.has(r.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((r) => r.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const BULK_PATTERNS: Record<string, Record<Season, SeasonalDefault>> = {
    "24h-all": {
      summer: { times_per_day: 1, hours_per_use: 24 },
      autumn: { times_per_day: 1, hours_per_use: 24 },
      winter: { times_per_day: 1, hours_per_use: 24 },
      spring: { times_per_day: 1, hours_per_use: 24 },
    },
    "heater": {
      summer: { times_per_day: 0, hours_per_use: 0 },
      autumn: { times_per_day: 1, hours_per_use: 8 },
      winter: { times_per_day: 1, hours_per_use: 10 },
      spring: { times_per_day: 0, hours_per_use: 0 },
    },
    "ac": {
      summer: { times_per_day: 1, hours_per_use: 5 },
      autumn: { times_per_day: 0, hours_per_use: 0 },
      winter: { times_per_day: 0, hours_per_use: 0 },
      spring: { times_per_day: 0, hours_per_use: 0 },
    },
    "lighting": {
      summer: { times_per_day: 1, hours_per_use: 3 },
      autumn: { times_per_day: 1, hours_per_use: 5 },
      winter: { times_per_day: 1, hours_per_use: 7 },
      spring: { times_per_day: 1, hours_per_use: 5 },
    },
    "flat-1h": {
      summer: { times_per_day: 1, hours_per_use: 1 },
      autumn: { times_per_day: 1, hours_per_use: 1 },
      winter: { times_per_day: 1, hours_per_use: 1 },
      spring: { times_per_day: 1, hours_per_use: 1 },
    },
    "flat-4h": {
      summer: { times_per_day: 1, hours_per_use: 4 },
      autumn: { times_per_day: 1, hours_per_use: 4 },
      winter: { times_per_day: 1, hours_per_use: 4 },
      spring: { times_per_day: 1, hours_per_use: 4 },
    },
  };

  const applyBulkPattern = async (patternKey: string) => {
    if (selectedIds.size === 0) return;
    const pattern = BULK_PATTERNS[patternKey];
    if (!pattern) return;
    setBulkApplying(true);
    const ids = Array.from(selectedIds);
    const now = new Date().toISOString();
    // Upsert each row
    let errors = 0;
    const BATCH = 50;
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH);
      const { error } = await supabase
        .from("appliance_specs")
        .update({ seasonal_defaults: pattern, updated_at: now })
        .in("id", chunk);
      if (error) { console.error(error); errors++; }
    }
    if (errors === 0) {
      showToast(`Applied "${patternKey}" pattern to ${selectedIds.size} rows`, "success");
      setSelectedIds(new Set());
      await loadRecords();
    } else {
      showToast(`Applied with ${errors} batch error(s)`, "warning");
    }
    setBulkApplying(false);
  };

  const getDraft = (id: string, field: keyof ApplianceRecord) => {
    const draft = editDrafts[id];
    if (draft && draft[field] !== undefined) return draft[field];
    return records.find((r) => r.id === id)?.[field];
  };

  const setDraftField = (id: string, field: keyof ApplianceRecord, value: unknown) => {
    setEditDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), [field]: value },
    }));
  };

  const setSeasonalDraftField = (id: string, season: Season, key: keyof SeasonalDefault, value: number) => {
    setEditDrafts((prev) => {
      const existing = (prev[id]?.seasonal_defaults as Record<Season, SeasonalDefault> | null | undefined) ??
        records.find((r) => r.id === id)?.seasonal_defaults ??
        defaultSeasonalDefaults(
          records.find((r) => r.id === id)?.hours_per_day ?? 1,
          records.find((r) => r.id === id)?.cycle_count ?? null,
          records.find((r) => r.id === id)?.cycle_duration_minutes ?? null,
          records.find((r) => r.id === id)?.usage_mode ?? "continuous",
        );
      return {
        ...prev,
        [id]: {
          ...(prev[id] ?? {}),
          seasonal_defaults: {
            ...existing,
            [season]: {
              ...(existing[season] ?? { times_per_day: 1, hours_per_use: 1 }),
              [key]: value,
            },
          },
        },
      };
    });
  };

  const hasDraft = (id: string) => !!editDrafts[id] && Object.keys(editDrafts[id]).filter((k) => k !== "_expanded").length > 0;

  const saveRow = async (id: string) => {
    const draft = editDrafts[id];
    if (!draft) return;
    setSaving(id);
    const { _expanded, ...patch } = draft;
    void _expanded;
    const { error } = await supabase
      .from("appliance_specs")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      showToast(`Save failed: ${error.message}`, "error");
    } else {
      setEditDrafts((prev) => { const n = { ...prev }; delete n[id]; return n; });
      await loadRecords();
      showToast("Saved", "success");
    }
    setSaving(null);
  };

  const discardDraft = (id: string) => {
    setEditDrafts((prev) => { const n = { ...prev }; delete n[id]; return n; });
  };

  const toggleExpand = (id: string) => {
    setEditDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), _expanded: !(prev[id]?._expanded) },
    }));
  };

  const toggleVerified = async (id: string, current: boolean) => {
    setSaving(id);
    const { error } = await supabase
      .from("appliance_specs")
      .update({ verified: !current, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (!error) {
      setRecords((prev) => prev.map((r) => r.id === id ? { ...r, verified: !current } : r));
    }
    setSaving(null);
  };

  const deleteRow = async (id: string) => {
    if (!confirm("Delete this appliance from the library? This cannot be undone.")) return;
    setSaving(id);
    const { error } = await supabase.from("appliance_specs").delete().eq("id", id);
    if (!error) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
      showToast("Deleted", "info");
    } else {
      showToast(`Delete failed: ${error.message}`, "error");
    }
    setSaving(null);
  };

  const addNew = async () => {
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();
    const newRow: ApplianceRecord = {
      id,
      label: "New Appliance",
      brand: "",
      model: "",
      grouping_name: null,
      category: "Other",
      type: "dc",
      setup_types: ["van"],
      watts: 50,
      continuous_watts: null,
      peak_watts: null,
      load_cycle: null,
      hours_per_day: 1,
      usage_mode: "continuous",
      cycle_count: null,
      cycle_duration_minutes: null,
      priority: "flexible",
      concurrent_group: null,
      seasons: null,
      notes: null,
      verified: false,
      seasonal_defaults: defaultSeasonalDefaults(1, null, null, "continuous"),
      times_per: "day",
      source: "admin",
      created_at: now,
      updated_at: now,
    };
    const { error } = await supabase.from("appliance_specs").insert(newRow);
    if (!error) {
      setRecords((prev) => [newRow, ...prev]);
      setEditDrafts((prev) => ({ ...prev, [id]: { _expanded: true } }));
      showToast("New row added — fill in the details and save", "info");
    } else {
      showToast(`Failed to add: ${error.message}`, "error");
    }
  };

  const cloneRow = async (record: ApplianceRecord) => {
    const id = `${record.id}-clone-${Date.now()}`;
    const now = new Date().toISOString();
    const cloned: ApplianceRecord = {
      ...record,
      id,
      label: `${record.label} (copy)`,
      verified: false,
      created_at: now,
      updated_at: now,
    };
    const { error } = await supabase.from("appliance_specs").insert(cloned);
    if (!error) {
      setRecords((prev) => [cloned, ...prev]);
      showToast("Cloned — edit and save", "info");
    }
  };

  const seedFromPresets = async () => {
    if (!confirm(`This will upsert ${DC_LOAD_PRESETS.length + AC_LOAD_PRESETS.length} preset appliances into the library. Existing rows with the same ID will be updated. Continue?`)) return;
    setSeeding(true);
    const allPresets = [...DC_LOAD_PRESETS, ...AC_LOAD_PRESETS];
    const rows = allPresets.map(presetToRecord).map((r) => ({
      ...r,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
    // Batch upsert in chunks of 50
    const BATCH = 50;
    let errors = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH);
      const { error } = await supabase.from("appliance_specs").upsert(chunk, { onConflict: "id" });
      if (error) { console.error(error); errors++; }
    }
    if (errors === 0) {
      showToast(`Seeded ${rows.length} appliances from hardcoded presets`, "success");
      await loadRecords();
    } else {
      showToast(`Seeded with ${errors} batch error(s) — check console`, "warning");
    }
    setSeeding(false);
  };

  const promoteFromRequest = async (req: typeof loadRequests[0]) => {
    const id = `promoted-${req.id}`;
    const now = new Date().toISOString();
    const sd = defaultSeasonalDefaults(
      req.typical_watts ? Math.round(req.typical_watts / 50) : 1,
      null, null, "continuous"
    );
    const row: ApplianceRecord = {
      id,
      label: req.load_name,
      brand: "Community",
      model: req.load_name,
      grouping_name: req.category ?? req.load_name,
      category: req.category ?? "Other",
      type: req.load_type === "ac" ? "ac" : "dc",
      setup_types: ["van", "rv"],
      watts: req.typical_watts ?? 50,
      continuous_watts: null,
      peak_watts: null,
      load_cycle: null,
      hours_per_day: 1,
      usage_mode: "continuous",
      cycle_count: null,
      cycle_duration_minutes: null,
      priority: "flexible",
      concurrent_group: null,
      seasons: null,
      notes: req.description ?? null,
      verified: false,
      seasonal_defaults: sd,
      times_per: "day",
      source: "community",
      created_at: now,
      updated_at: now,
    };
    const { error } = await supabase.from("appliance_specs").insert(row);
    if (!error) {
      setRecords((prev) => [row, ...prev]);
      showToast(`Promoted "${req.load_name}" to library — review and verify`, "success");
      await supabase.from("load_requests").update({ status: "promoted" }).eq("id", req.id);
      setLoadRequests((prev) => prev.filter((r) => r.id !== req.id));
    } else {
      showToast(`Promote failed: ${error.message}`, "error");
    }
  };

  const accent = "var(--color-learn)";

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>Appliance Library</h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {records.length} appliances · Canonical DB used for new rig wizard defaults
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowHealthPanel((p) => !p)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
            style={{ border: "1px solid color-mix(in srgb, var(--color-warning) 40%, transparent)", color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-card))" }}
          >
            <i className="ri-heart-pulse-line" />
            DB Health
          </button>
          <button
            onClick={() => setShowPromotePanel((p) => !p)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
            style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
          >
            <i className="ri-upload-2-line" />
            Promote from Requests
            {loadRequests.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)]">
                {loadRequests.length}
              </span>
            )}
          </button>
          <button
            onClick={seedFromPresets}
            disabled={seeding}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid color-mix(in srgb, ${accent} 30%, transparent)`, color: accent, background: `color-mix(in srgb, ${accent} 8%, transparent)` }}
          >
            {seeding ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-database-2-line" />}
            Seed from Hardcoded Presets
          </button>
          <button
            onClick={addNew}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            style={{ background: accent }}
          >
            <i className="ri-add-line" /> Add Appliance
          </button>
        </div>
      </div>

      {/* DB Health panel */}
      {showHealthPanel && (
        <GroupingHealthPanel records={records} />
      )}

      {/* Promote panel */}
      {showPromotePanel && loadRequests.length > 0 && (
        <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Approved load requests — ready to promote to library
          </p>
          <div className="flex flex-col gap-2">
            {loadRequests.map((req) => (
              <div key={req.id} className="flex items-center gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)" }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{req.load_name}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {req.load_type?.toUpperCase()} · {req.typical_watts ?? "?"}W · {req.category ?? "Uncategorised"}
                  </p>
                </div>
                <button
                  onClick={() => promoteFromRequest(req)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}
                >
                  <i className="ri-arrow-up-line text-xs" /> Promote
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {showPromotePanel && loadRequests.length === 0 && (
        <div className="rounded-xl border p-4 text-center" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>No approved load requests waiting to be promoted.</p>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        {/* Select-all checkbox */}
        <button
          onClick={toggleSelectAll}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
          style={{
            background: allFilteredSelected ? "color-mix(in srgb, var(--color-learn) 12%, transparent)" : "var(--color-surface-muted)",
            color: allFilteredSelected ? "var(--color-learn)" : "var(--color-ink-faint)",
            border: `1px solid ${allFilteredSelected ? "color-mix(in srgb, var(--color-learn) 30%, transparent)" : "var(--color-border)"}`,
          }}
          title={allFilteredSelected ? "Deselect all" : "Select all visible rows"}
        >
          <i className={allFilteredSelected ? "ri-checkbox-fill text-sm" : "ri-checkbox-line text-sm"} />
        </button>
        <input
          ref={searchRef}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search label, brand, model..."
          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl text-sm border focus:outline-none"
          style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
        />
        <select value={filterType} onChange={(e) => setFilterType(e.target.value as "all" | "dc" | "ac")}
          className="px-3 py-2 rounded-xl text-xs border cursor-pointer focus:outline-none"
          style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}>
          <option value="all">DC + AC</option>
          <option value="dc">DC only</option>
          <option value="ac">AC only</option>
        </select>
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs border cursor-pointer focus:outline-none"
          style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filterVerified} onChange={(e) => setFilterVerified(e.target.value as "all" | "verified" | "unverified")}
          className="px-3 py-2 rounded-xl text-xs border cursor-pointer focus:outline-none"
          style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}>
          <option value="all">All</option>
          <option value="verified">Verified only</option>
          <option value="unverified">Unverified only</option>
        </select>
        <p className="text-xs ml-auto" style={{ color: "var(--color-ink-faint)" }}>{filtered.length} shown</p>
      </div>

      {/* Bulk actions bar */}
      {selectedIds.size > 0 && (
        <div
          className="flex items-center gap-2 flex-wrap px-4 py-3 rounded-xl border"
          style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-learn) 25%, transparent)" }}
        >
          <i className="ri-checkbox-indeterminate-line text-sm" style={{ color: "var(--color-learn)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>{selectedIds.size} selected</span>
          <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>— Apply pattern to all:</span>
          {[
            { key: "24h-all", label: "24h all seasons", icon: "ri-time-line", color: "var(--color-learn)" },
            { key: "heater", label: "Heater pattern", icon: "ri-fire-line", color: "var(--color-warning)" },
            { key: "ac", label: "AC pattern", icon: "ri-temp-cold-line", color: "var(--color-success)" },
            { key: "lighting", label: "Lighting curve", icon: "ri-lightbulb-line", color: "#fbbf24" },
            { key: "flat-1h", label: "Flat 1h", icon: "ri-bar-chart-line", color: "var(--color-ink-muted)" },
            { key: "flat-4h", label: "Flat 4h", icon: "ri-bar-chart-2-line", color: "var(--color-ink-muted)" },
          ].map(({ key, label, icon, color }) => (
            <button
              key={key}
              onClick={() => applyBulkPattern(key)}
              disabled={bulkApplying}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{ background: `color-mix(in srgb, ${color} 10%, transparent)`, color, border: `1px solid color-mix(in srgb, ${color} 25%, transparent)` }}
            >
              {bulkApplying ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className={`${icon} text-[10px]`} />}
              {label}
            </button>
          ))}
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line text-xs" /> Clear
          </button>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 30%, transparent)", borderTopColor: "var(--color-learn)" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-12 text-center" style={{ borderColor: "var(--color-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-database-2-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No appliances yet</p>
          <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>Seed from hardcoded presets or add manually</p>
          <button onClick={seedFromPresets} disabled={seeding}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ background: "var(--color-learn)" }}>
            Seed from Presets
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((record) => (
            <ApplianceRow
              key={record.id}
              record={record}
              draft={editDrafts[record.id] ?? {}}
              getDraft={getDraft}
              setDraftField={setDraftField}
              setSeasonalDraftField={setSeasonalDraftField}
              hasDraft={hasDraft(record.id)}
              isSaving={saving === record.id}
              onSave={() => saveRow(record.id)}
              onDiscard={() => discardDraft(record.id)}
              onToggleVerified={() => toggleVerified(record.id, record.verified)}
              onDelete={() => deleteRow(record.id)}
              onClone={() => cloneRow(record)}
              onToggleExpand={() => toggleExpand(record.id)}
              isExpanded={!!editDrafts[record.id]?._expanded}
              isSelected={selectedIds.has(record.id)}
              onToggleSelect={() => toggleSelectRow(record.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── ApplianceRow ────────────────────────────────────────────────── */

interface RowProps {
  record: ApplianceRecord;
  draft: EditDraft;
  getDraft: (id: string, field: keyof ApplianceRecord) => unknown;
  setDraftField: (id: string, field: keyof ApplianceRecord, value: unknown) => void;
  setSeasonalDraftField: (id: string, season: Season, key: keyof SeasonalDefault, value: number) => void;
  hasDraft: boolean;
  isSaving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onToggleVerified: () => void;
  onDelete: () => void;
  onClone: () => void;
  onToggleExpand: () => void;
  isExpanded: boolean;
  isSelected: boolean;
  onToggleSelect: () => void;
}

const SEASON_ICONS: Record<Season, string> = { summer: "ri-sun-line", autumn: "ri-leaf-line", winter: "ri-snowflake-line", spring: "ri-seedling-line" };
const SEASON_COLORS: Record<Season, string> = { summer: "#fbbf24", autumn: "#fb923c", winter: "#60a5fa", spring: "#34d399" };

function ApplianceRow({ record, getDraft, setDraftField, setSeasonalDraftField, hasDraft, isSaving, onSave, onDiscard, onToggleVerified, onDelete, onClone, onToggleExpand, isExpanded, isSelected, onToggleSelect }: RowProps) {
  const id = record.id;
  const type = getDraft(id, "type") as string;
  const verified = getDraft(id, "verified") as boolean;
  const seasonalDefaults = (getDraft(id, "seasonal_defaults") as Record<Season, SeasonalDefault> | null) ??
    defaultSeasonalDefaults(record.hours_per_day, record.cycle_count, record.cycle_duration_minutes, record.usage_mode);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        borderColor: isSelected
          ? "color-mix(in srgb, var(--color-learn) 50%, transparent)"
          : hasDraft ? "color-mix(in srgb, var(--color-learn) 40%, transparent)" : "var(--color-border)",
        background: isSelected ? "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))" : "var(--color-card)",
      }}
    >
      {/* Main row */}
      <div className="grid grid-cols-12 gap-2 px-3 py-2.5 items-center">
        {/* Select checkbox + Type badge */}
        <div className="col-span-1 flex items-center gap-1">
          <button
            onClick={onToggleSelect}
            className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
            style={{ color: isSelected ? "var(--color-learn)" : "var(--color-ink-faint)" }}
            title="Select row"
          >
            <i className={isSelected ? "ri-checkbox-fill text-xs" : "ri-checkbox-blank-line text-xs"} />
          </button>
          <span
            className="text-[9px] font-black px-1.5 py-0.5 rounded-full cursor-pointer"
            style={{
              background: type === "dc" ? "color-mix(in srgb, var(--color-warning) 15%, transparent)" : "color-mix(in srgb, var(--color-learn) 15%, transparent)",
              color: type === "dc" ? "var(--color-warning)" : "var(--color-learn)",
            }}
            onClick={() => setDraftField(id, "type", type === "dc" ? "ac" : "dc")}
            title="Click to toggle DC/AC"
          >
            {type?.toUpperCase() ?? "DC"}
          </span>
        </div>

        {/* Label */}
        <div className="col-span-3">
          <input
            value={(getDraft(id, "label") as string) ?? ""}
            onChange={(e) => setDraftField(id, "label", e.target.value)}
            className="w-full text-xs font-semibold bg-transparent focus:outline-none border-b border-transparent focus:border-[color-mix(in_srgb,var(--color-learn)_40%,transparent)] px-1 py-0.5"
            style={{ color: "var(--color-ink)" }}
            placeholder="Label"
          />
        </div>

        {/* Brand + Model */}
        <div className="col-span-2 flex gap-1">
          <input
            value={(getDraft(id, "brand") as string) ?? ""}
            onChange={(e) => setDraftField(id, "brand", e.target.value)}
            className="w-1/2 text-xs bg-transparent focus:outline-none border-b border-transparent focus:border-[color-mix(in_srgb,var(--color-learn)_40%,transparent)] px-1 py-0.5"
            style={{ color: "var(--color-ink-muted)" }}
            placeholder="Brand"
          />
          <input
            value={(getDraft(id, "model") as string) ?? ""}
            onChange={(e) => setDraftField(id, "model", e.target.value)}
            className="w-1/2 text-xs bg-transparent focus:outline-none border-b border-transparent focus:border-[color-mix(in_srgb,var(--color-learn)_40%,transparent)] px-1 py-0.5"
            style={{ color: "var(--color-ink-muted)" }}
            placeholder="Model"
          />
        </div>

        {/* Grouping name */}
        <div className="col-span-2">
          <input
            value={(getDraft(id, "grouping_name") as string) ?? ""}
            onChange={(e) => setDraftField(id, "grouping_name", e.target.value || null)}
            className="w-full text-xs bg-transparent focus:outline-none border-b border-transparent focus:border-[color-mix(in_srgb,var(--color-learn)_40%,transparent)] px-1 py-0.5"
            style={{ color: "var(--color-ink-muted)" }}
            placeholder="Grouping name"
          />
        </div>

        {/* Category */}
        <div className="col-span-1">
          <select
            value={(getDraft(id, "category") as string) ?? "Other"}
            onChange={(e) => setDraftField(id, "category", e.target.value)}
            className="w-full text-[10px] bg-transparent focus:outline-none cursor-pointer"
            style={{ color: "var(--color-ink-muted)" }}
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Watts */}
        <div className="col-span-1">
          <input
            type="number"
            value={(getDraft(id, "watts") as number) ?? 0}
            onChange={(e) => setDraftField(id, "watts", Number(e.target.value))}
            className="w-full text-xs bg-transparent focus:outline-none border-b border-transparent focus:border-[color-mix(in_srgb,var(--color-learn)_40%,transparent)] px-1 py-0.5 text-right"
            style={{ color: "var(--color-ink)" }}
          />
        </div>

        {/* Actions */}
        <div className="col-span-2 flex items-center gap-1.5 justify-end">
          {/* Verified toggle */}
          <button
            onClick={onToggleVerified}
            title={verified ? "Verified — click to unverify" : "Not verified — click to verify"}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer"
            style={{
              background: verified ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "var(--color-surface-muted)",
              color: verified ? "var(--color-success)" : "var(--color-ink-faint)",
            }}
          >
            <i className={`ri-${verified ? "shield-check" : "shield-line"}-line text-xs`} />
          </button>

          {/* Seasonal expand */}
          <button
            onClick={onToggleExpand}
            title="Edit seasonal defaults"
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: isExpanded ? "color-mix(in srgb, var(--color-learn) 12%, transparent)" : "var(--color-surface-muted)", color: isExpanded ? "var(--color-learn)" : "var(--color-ink-faint)" }}
          >
            <i className="ri-calendar-2-line text-xs" />
          </button>

          {hasDraft && (
            <>
              <button onClick={onDiscard} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                <i className="ri-close-line text-xs" />
              </button>
              <button
                onClick={onSave}
                disabled={isSaving}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "var(--color-learn)", color: "#fff" }}
              >
                {isSaving ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-save-line text-[10px]" />}
                Save
              </button>
            </>
          )}

          {/* Clone + Delete */}
          <button onClick={onClone} title="Clone" className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
            <i className="ri-file-copy-line text-xs" />
          </button>
          <button onClick={onDelete} title="Delete" className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-danger)" }}>
            <i className="ri-delete-bin-line text-xs" />
          </button>
        </div>
      </div>

      {/* Expanded: seasonal defaults + extra fields */}
      {isExpanded && (
        <div className="border-t px-4 py-3 flex flex-col gap-4" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)" }}>

          {/* Extra power fields */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FieldInput id={id} field="continuous_watts" label="Continuous W" type="number" getDraft={getDraft} setDraftField={setDraftField} />
            <FieldInput id={id} field="peak_watts" label="Peak W (startup)" type="number" getDraft={getDraft} setDraftField={setDraftField} />
            <FieldInput id={id} field="load_cycle" label="Load Cycle (0–1)" type="number" getDraft={getDraft} setDraftField={setDraftField} step={0.05} min={0} max={1} />
            <FieldInput id={id} field="hours_per_day" label="Hours/Day (legacy)" type="number" getDraft={getDraft} setDraftField={setDraftField} step={0.25} />
          </div>

          {/* Usage mode */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Usage Mode</label>
              <select
                value={(getDraft(id, "usage_mode") as string) ?? "continuous"}
                onChange={(e) => setDraftField(id, "usage_mode", e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg text-xs border cursor-pointer focus:outline-none"
                style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
              >
                <option value="continuous">Continuous</option>
                <option value="cyclic">Cyclic</option>
              </select>
            </div>
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Times Per</label>
              <select
                value={(getDraft(id, "times_per") as string) ?? "day"}
                onChange={(e) => setDraftField(id, "times_per", e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg text-xs border cursor-pointer focus:outline-none"
                style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
              >
                <option value="day">Per Day</option>
                <option value="week">Per Week</option>
                <option value="season">Per Season</option>
              </select>
            </div>
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Priority</label>
              <select
                value={(getDraft(id, "priority") as string) ?? "flexible"}
                onChange={(e) => setDraftField(id, "priority", e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg text-xs border cursor-pointer focus:outline-none"
                style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
              >
                <option value="critical">Critical</option>
                <option value="flexible">Flexible</option>
                <option value="opportunistic">Opportunistic</option>
              </select>
            </div>
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes</label>
              <input
                value={(getDraft(id, "notes") as string) ?? ""}
                onChange={(e) => setDraftField(id, "notes", e.target.value || null)}
                className="w-full px-2 py-1.5 rounded-lg text-xs border focus:outline-none"
                style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                placeholder="Optional notes..."
              />
            </div>
          </div>

          {/* Setup types */}
          <div>
            <label className="block text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Setup Types</label>
            <div className="flex flex-wrap gap-1.5">
              {SETUP_TYPE_OPTIONS.map((st) => {
                const setupTypes = (getDraft(id, "setup_types") as string[]) ?? [];
                const active = setupTypes.includes(st);
                return (
                  <button
                    key={st}
                    onClick={() => {
                      const current = (getDraft(id, "setup_types") as string[]) ?? [];
                      setDraftField(id, "setup_types", active ? current.filter((s) => s !== st) : [...current, st]);
                    }}
                    className="px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                    style={{
                      background: active ? "color-mix(in srgb, var(--color-learn) 15%, transparent)" : "var(--color-card)",
                      color: active ? "var(--color-learn)" : "var(--color-ink-muted)",
                      border: `1px solid ${active ? "color-mix(in srgb, var(--color-learn) 30%, transparent)" : "var(--color-border)"}`,
                    }}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seasonal defaults table */}
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Seasonal Defaults</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                — hours/day = times × hours/use. Fridge: 1 use × 24 hours. Coffee: 2 uses × 0.13h
              </p>
              {/* Quick shortcuts */}
              <div className="flex gap-1.5 ml-auto">
                <button
                  onClick={() => {
                    for (const season of SEASONS) {
                      setSeasonalDraftField(id, season, "times_per_day", 1);
                      setSeasonalDraftField(id, season, "hours_per_use", 24);
                    }
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)" }}
                  title="Set all seasons to 24h continuous (fridges, always-on loads)"
                >
                  <i className="ri-sun-line text-[9px]" /> 24h all seasons
                </button>
                <button
                  onClick={() => {
                    // Reset to zero for summer and spring (heater pattern)
                    setSeasonalDraftField(id, "summer", "times_per_day", 0);
                    setSeasonalDraftField(id, "summer", "hours_per_use", 0);
                    setSeasonalDraftField(id, "spring", "times_per_day", 0);
                    setSeasonalDraftField(id, "spring", "hours_per_use", 0);
                    setSeasonalDraftField(id, "autumn", "times_per_day", 1);
                    setSeasonalDraftField(id, "autumn", "hours_per_use", 8);
                    setSeasonalDraftField(id, "winter", "times_per_day", 1);
                    setSeasonalDraftField(id, "winter", "hours_per_use", 10);
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
                  title="Set heater pattern: 0h summer/spring, 8h autumn, 10h winter"
                >
                  <i className="ri-fire-line text-[9px]" /> Heater pattern
                </button>
                <button
                  onClick={() => {
                    // Summer-only pattern for AC
                    setSeasonalDraftField(id, "summer", "times_per_day", 1);
                    setSeasonalDraftField(id, "summer", "hours_per_use", 5);
                    setSeasonalDraftField(id, "autumn", "times_per_day", 0);
                    setSeasonalDraftField(id, "autumn", "hours_per_use", 0);
                    setSeasonalDraftField(id, "winter", "times_per_day", 0);
                    setSeasonalDraftField(id, "winter", "hours_per_use", 0);
                    setSeasonalDraftField(id, "spring", "times_per_day", 0);
                    setSeasonalDraftField(id, "spring", "hours_per_use", 0);
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}
                  title="Summer-only pattern for AC"
                >
                  <i className="ri-temp-cold-line text-[9px]" /> AC pattern
                </button>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SEASONS.map((season) => {
                const sd = seasonalDefaults[season] ?? { times_per_day: 1, hours_per_use: 1 };
                const timesPerLabel = (getDraft(id, "times_per") as string) ?? "day";
                const isContinuous = sd.hours_per_use >= 23.5 && sd.times_per_day === 1;
                const isZero = sd.times_per_day === 0 || sd.hours_per_use === 0;
                return (
                  <div
                    key={season}
                    className="rounded-lg border p-2.5 flex flex-col gap-2"
                    style={{
                      borderColor: isZero ? "var(--color-border)" : `${SEASON_COLORS[season]}30`,
                      background: isZero ? "var(--color-surface-muted)" : `${SEASON_COLORS[season]}06`,
                      opacity: isZero ? 0.6 : 1,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <i className={`${SEASON_ICONS[season]} text-xs`} style={{ color: isZero ? "var(--color-ink-faint)" : SEASON_COLORS[season] }} />
                        <span className="text-[10px] font-bold capitalize" style={{ color: isZero ? "var(--color-ink-faint)" : SEASON_COLORS[season] }}>{season}</span>
                      </div>
                      {/* 24h toggle */}
                      {!isZero && (
                        <button
                          onClick={() => {
                            if (isContinuous) {
                              // Toggle off: set to 1h
                              setSeasonalDraftField(id, season, "hours_per_use", 1);
                            } else {
                              setSeasonalDraftField(id, season, "times_per_day", 1);
                              setSeasonalDraftField(id, season, "hours_per_use", 24);
                            }
                          }}
                          className="text-[8px] font-black px-1.5 py-0.5 rounded-full cursor-pointer whitespace-nowrap"
                          style={{
                            background: isContinuous ? `${SEASON_COLORS[season]}20` : "var(--color-card)",
                            color: isContinuous ? SEASON_COLORS[season] : "var(--color-ink-faint)",
                            border: `1px solid ${isContinuous ? SEASON_COLORS[season] + "40" : "var(--color-border)"}`,
                          }}
                          title={isContinuous ? "Click to disable 24h continuous" : "Click to set 24h continuous"}
                        >
                          24h
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div>
                        <label className="block text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Times per {timesPerLabel}</label>
                        <input
                          type="number"
                          value={sd.times_per_day}
                          step={0.5}
                          min={0}
                          onChange={(e) => setSeasonalDraftField(id, season, "times_per_day", Number(e.target.value))}
                          className="w-full px-1.5 py-1 rounded-md text-xs border focus:outline-none"
                          style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                        />
                      </div>
                      <div>
                        <label className="block text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Hours per use</label>
                        <input
                          type="number"
                          value={sd.hours_per_use}
                          step={0.05}
                          min={0}
                          max={24}
                          onChange={(e) => setSeasonalDraftField(id, season, "hours_per_use", Number(e.target.value))}
                          className="w-full px-1.5 py-1 rounded-md text-xs border focus:outline-none"
                          style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                        />
                      </div>
                      <div className="text-[9px] font-semibold" style={{ color: isZero ? "var(--color-ink-faint)" : "var(--color-ink-muted)" }}>
                        {isZero ? "Not used" : isContinuous ? "Always on" : `= ${Math.round(sd.times_per_day * sd.hours_per_use * 10) / 10}h/day`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── FieldInput helper ───────────────────────────────────────────── */
interface FieldInputProps {
  id: string;
  field: keyof ApplianceRecord;
  label: string;
  type: string;
  getDraft: (id: string, field: keyof ApplianceRecord) => unknown;
  setDraftField: (id: string, field: keyof ApplianceRecord, value: unknown) => void;
  step?: number;
  min?: number;
  max?: number;
}

function FieldInput({ id, field, label, type, getDraft, setDraftField, step, min, max }: FieldInputProps) {
  return (
    <div>
      <label className="block text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>{label}</label>
      <input
        type={type}
        value={(getDraft(id, field) as number | string) ?? ""}
        step={step}
        min={min}
        max={max}
        onChange={(e) => {
          const v = type === "number" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value;
          setDraftField(id, field, v);
        }}
        className="w-full px-2 py-1.5 rounded-lg text-xs border focus:outline-none"
        style={{ border: "1px solid var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
      />
    </div>
  );
}