/**
 * DbLoadPickerModal — lets users search and add appliances from the Supabase
 * appliance_specs database to their wizard load list.
 *
 * Returns a QuickLoad-compatible object that gets added to the wizard's
 * custom loads list and wired into the timeline.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import Portal from "@/components/base/Portal";
import { supabase } from "@/lib/supabase";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { getLoadColor } from "@/lib/loadColors";
import { type SeasonKey } from "@/lib/seasonDetect";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

// ── Appliance spec shape from DB ─────────────────────────────
interface ApplianceSpec {
  id: string;
  label: string;
  brand: string | null;
  model: string | null;
  category: string | null;
  type: "dc" | "ac" | null;
  watts: number;
  continuous_watts: number | null;
  load_cycle: number | null;
  hours_per_day: number | null;
  notes: string | null;
  priority: string | null;
  usage_mode: string | null;
}

// Icon map for DB categories
const CATEGORY_ICON: Record<string, string> = {
  "Refrigeration":       "ri-fridge-line",
  "Climate":             "ri-temp-cold-line",
  "Heating":             "ri-fire-line",
  "Hot Water":           "ri-drop-line",
  "Thermal / Water Heating": "ri-drop-line",
  "Cooking":             "ri-restaurant-line",
  "Laundry":             "ri-t-shirt-line",
  "Plumbing":            "ri-water-flash-line",
  "Lighting":            "ri-lightbulb-line",
  "Computing":           "ri-computer-line",
  "Entertainment":       "ri-tv-line",
  "Navigation":          "ri-compass-3-line",
  "Marine":              "ri-ship-line",
  "Tools":               "ri-tools-line",
  "Power":               "ri-flashlight-line",
  "Ventilation":         "ri-windy-line",
  "Tools & Power":       "ri-tools-line",
  "Personal Care":       "ri-user-heart-line",
  "Water Systems":       "ri-water-flash-line",
  "Medical":             "ri-first-aid-kit-line",
};

function getCategoryIcon(cat: string | null): string {
  if (!cat) return "ri-plug-line";
  return CATEGORY_ICON[cat] ?? "ri-plug-line";
}

// Derive a sensible QuickLoad id from a DB appliance
function makeLoadId(spec: ApplianceSpec): string {
  const base = (spec.brand ?? spec.label)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `db-${base}-${spec.id.slice(0, 6)}`;
}

// Map DB category names to load-color keys for consistent accent colouring
function categoryToLoadKey(cat: string | null): string {
  if (!cat) return "tools";
  const c = cat.toLowerCase();
  if (c.includes("refrig")) return "fridge";
  if (c.includes("heat") && !c.includes("water")) return "heater";
  if (c.includes("cook")) return "microwave";
  if (c.includes("cool") || c.includes("climate")) return "ac";
  if (c.includes("plumb") || c.includes("water")) return "pump";
  if (c.includes("vent")) return "fan";
  if (c.includes("laundry")) return "washing";
  if (c.includes("medical")) return "phone";
  if (c.includes("personal")) return "phone";
  if (c.includes("entertainment")) return "tv";
  if (c.includes("computing")) return "laptop";
  if (c.includes("lighting")) return "lights";
  if (c.includes("tool") || c.includes("power")) return "tools";
  return "tools";
}

// Convert a DB appliance row into a QuickLoad
function specToQuickLoad(spec: ApplianceSpec): QuickLoad {
  const hoursPerDay = spec.hours_per_day ?? 2;
  const dutyCycle = spec.load_cycle ?? 1;
  const icon = getCategoryIcon(spec.category);

  return {
    id: makeLoadId(spec),
    label: spec.brand && spec.model
      ? `${spec.brand} ${spec.model}`
      : spec.label,
    icon,
    watts: spec.watts,
    hours: hoursPerDay,
    isAc: spec.type === "ac",
    tier: "comfort",
    dutyCycle: dutyCycle < 1 ? dutyCycle : undefined,
    realityNote: spec.notes ?? undefined,
  };
}

// ── Recently-added tracking via localStorage ─────────────────
const RECENTLY_ADDED_KEY = "watt_db_loads_recently_added";
const MAX_RECENT = 6;

function getRecentIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENTLY_ADDED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function pushRecentId(specId: string): void {
  try {
    const prev = getRecentIds().filter((x) => x !== specId);
    localStorage.setItem(RECENTLY_ADDED_KEY, JSON.stringify([specId, ...prev].slice(0, MAX_RECENT)));
  } catch {
    // ignore
  }
}

// ── Props ─────────────────────────────────────────────────────
interface DbLoadPickerModalProps {
  /** Build type — used to filter by setup_types */
  systemType: string;
  /** Currently selected seasons — drives seasonal relevance chips */
  selectedSeasons: SeasonKey[];
  /** Ids already in the wizard so we can mark them as added */
  existingLoadIds: Set<string>;
  /** IDs of loads actively selected/toggled-on in the seasonal profile — used for dupe detection */
  activeSelectedLoadIds?: Set<string>;
  onAdd: (load: QuickLoad) => void;
  onClose: () => void;
}

// ── Component ─────────────────────────────────────────────────
export default function DbLoadPickerModal({
  systemType,
  selectedSeasons,
  existingLoadIds,
  activeSelectedLoadIds,
  onAdd,
  onClose,
}: DbLoadPickerModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApplianceSpec[]>([]);
  const [loading, setLoading] = useState(false);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [recentIds] = useState<string[]>(() => getRecentIds());
  const [seasonFilter, setSeasonFilter] = useState<"all" | "summer" | "winter">("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  // Shake animation state — which spec id is currently shaking
  const [shakingId, setShakingId] = useState<string | null>(null);
  // Request-a-load state
  const [showRequest, setShowRequest] = useState(false);
  const [requestName, setRequestName] = useState("");
  const [requestWatts, setRequestWatts] = useState("");
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestDone, setRequestDone] = useState(false);

  // Map wizard systemType to DB setup_type values
  const setupTypeMap: Record<string, string> = {
    van:            "van",
    rv:             "rv",
    caravan:        "rv",
    truck:          "ute",
    cabin:          "cabin",
    marine:         "marine",
    rooftop_tent:   "van",
    skoolie:        "rv",
    camper_trailer: "van",
  };
  const dbSetupType = setupTypeMap[systemType] ?? "van";

  const search = useCallback(async (q: string) => {
    setLoading(true);
    try {
      // No hard limit — fetch all appliances so the user sees the full database.
      // For search queries we match on label/brand/model across all records.
      // For browse (no query) we prefer appliances matching the rig's setup_type
      // but fall back to ALL appliances so nothing is silently hidden.
      let dbQuery = supabase
        .from("appliance_specs")
        .select("id, label, brand, model, category, type, watts, continuous_watts, load_cycle, hours_per_day, notes, priority, usage_mode")
        .order("category", { ascending: true })
        .order("label", { ascending: true });

      if (q.trim()) {
        // Full-text style: match label, brand, or model
        dbQuery = dbQuery.or(
          `label.ilike.%${q.trim()}%,brand.ilike.%${q.trim()}%,model.ilike.%${q.trim()}%`
        );
      }
      // When browsing (no query) we show everything — no setup_type gate.
      // Appliances with matching setup_types will still appear; we just don't
      // silently drop appliances with empty/null setup_types fields.

      const { data, error } = await dbQuery;
      if (!error && data) {
        // Sort: rig-type matches first, then alphabetical by category/label
        const sorted = (data as ApplianceSpec[]).sort((a, b) => {
          const aMatch = Array.isArray((a as any).setup_types) && (a as any).setup_types.includes(dbSetupType);
          const bMatch = Array.isArray((b as any).setup_types) && (b as any).setup_types.includes(dbSetupType);
          if (aMatch && !bMatch) return -1;
          if (!aMatch && bMatch) return 1;
          const catCmp = (a.category ?? "").localeCompare(b.category ?? "");
          if (catCmp !== 0) return catCmp;
          return (a.label).localeCompare(b.label);
        });
        setResults(sorted);
      } else {
        setResults([]);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [dbSetupType]);

  // Debounce search
  useEffect(() => {
    const id = setTimeout(() => search(query), 300);
    return () => clearTimeout(id);
  }, [query, search]);

  // Initial load
  useEffect(() => { search(""); }, [search]);

  const triggerShake = useCallback((specId: string) => {
    setShakingId(specId);
    setTimeout(() => setShakingId((current) => current === specId ? null : current), 600);
  }, []);

  const handleAdd = (spec: ApplianceSpec) => {
    const load = specToQuickLoad(spec);
    const loadId = makeLoadId(spec);

    // ── Duplicate detection: load already active in seasonal profile ──
    // existingLoadIds tracks all loads in the pool (added to wizard).
    // activeSelectedLoadIds tracks loads that are toggled ON (in the profile).
    // We warn when the load is already selected/active — adding it again is accidental.
    if (activeSelectedLoadIds && activeSelectedLoadIds.has(loadId)) {
      triggerShake(spec.id);
      showToast(
        `"${spec.brand && spec.model ? `${spec.brand} ${spec.model}` : spec.label}" is already in your load profile — no need to add it twice.`,
        "warning"
      );
      return;
    }

    // Secondary check: if it's in the pool AND already added this session
    if (addedIds.has(spec.id) || existingLoadIds.has(loadId)) {
      triggerShake(spec.id);
      showToast(
        `"${spec.brand && spec.model ? `${spec.brand} ${spec.model}` : spec.label}" is already in your list.`,
        "info"
      );
      return;
    }

    onAdd(load);
    setAddedIds((prev) => new Set([...prev, spec.id]));
    pushRecentId(spec.id);
  };

  // Seasonal relevance: which categories matter for each season filter.
  // Includes ALL 15 categories so nothing is accidentally dropped.
  // Summer emphasises cooling/comfort; winter emphasises heating/insulation.
  // Neutral categories (Plumbing, Lighting, Computing, etc.) appear in both.
  const SUMMER_CATEGORIES = new Set([
    "Climate", "Refrigeration", "Entertainment", "Computing", "Lighting",
    "Ventilation", "Cooking", "Plumbing", "Water Systems", "Personal Care",
    "Tools & Power", "Tools", "Power", "Navigation", "Marine",
  ]);
  const WINTER_CATEGORIES = new Set([
    "Heating", "Hot Water", "Thermal / Water Heating", "Climate",
    "Entertainment", "Computing", "Lighting", "Cooking", "Plumbing",
    "Water Systems", "Personal Care", "Tools & Power", "Tools", "Power",
    "Navigation", "Marine", "Medical", "Laundry",
  ]);

  const filteredResults = useMemo(() => {
    let r = results;
    if (seasonFilter !== "all") {
      const relevant = seasonFilter === "summer" ? SUMMER_CATEGORIES : WINTER_CATEGORIES;
      r = r.filter((s) => relevant.has(s.category ?? "Other"));
    }
    if (categoryFilter) {
      r = r.filter((s) => (s.category ?? "Other") === categoryFilter);
    }
    // Sort: recently added first (only when no active search / category filter)
    if (!query.trim() && !categoryFilter && recentIds.length > 0) {
      const recentSet = new Set(recentIds);
      const recent = r.filter((s) => recentSet.has(s.id));
      const rest = r.filter((s) => !recentSet.has(s.id));
      // Preserve original order within recent items (most recent first)
      const recentOrdered = recentIds.map((id) => recent.find((s) => s.id === id)).filter(Boolean) as ApplianceSpec[];
      r = [...recentOrdered, ...rest];
    }
    return r;
  }, [results, seasonFilter, categoryFilter, query, recentIds]);

  const handleRequestSubmit = async () => {
    if (!requestName.trim()) return;
    setRequestSubmitting(true);
    const { error } = await supabase.from("load_requests").insert({
      user_id: user?.id ?? null,
      submitter_email: user?.email ?? null,
      load_name: requestName.trim(),
      load_type: "dc",
      typical_watts: requestWatts ? parseInt(requestWatts) : null,
      status: "pending",
    });
    setRequestSubmitting(false);
    if (error) {
      showToast("Failed to submit — try again", "error");
    } else {
      setRequestDone(true);
      showToast("Request submitted!", "success");
    }
  };

  // All distinct categories in the current result set
  const allCategories = useMemo(() => {
    const cats = new Set(results.map((r) => r.category ?? "Other"));
    return Array.from(cats).sort();
  }, [results]);

  const showSummerChip = selectedSeasons.includes("summer") || selectedSeasons.includes("spring");
  const showWinterChip = selectedSeasons.includes("winter") || selectedSeasons.includes("autumn");
  const grouped = (categoryFilter ? filteredResults : filteredResults).reduce<Record<string, ApplianceSpec[]>>((acc, s) => {
    const cat = s.category ?? "Other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  // Helper: is this spec a duplicate (already active in profile)?
  const isDuplicateInProfile = (spec: ApplianceSpec): boolean => {
    if (!activeSelectedLoadIds) return false;
    const loadId = makeLoadId(spec);
    return activeSelectedLoadIds.has(loadId);
  };

  // Inline shake keyframe — scoped to this component
  const shakeKeyframes = `
    @keyframes db-load-shake {
      0%, 100% { transform: translateX(0); }
      15% { transform: translateX(-5px); }
      30% { transform: translateX(5px); }
      45% { transform: translateX(-4px); }
      60% { transform: translateX(4px); }
      75% { transform: translateX(-2px); }
      90% { transform: translateX(2px); }
    }
  `;

  return (
    <Portal>
      <style>{shakeKeyframes}</style>
      <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-md mx-0 sm:mx-4 rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 p-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}
            >
              <i className="ri-database-2-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Add from appliance database</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Brand-specific specs from real manufacturer data</p>
            </div>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Search */}
          <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search brand, model, or type..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-sm outline-none"
                style={{
                  background: "var(--color-surface-muted)",
                  border: "1.5px solid var(--color-border)",
                  color: "var(--color-ink)",
                  fontSize: "14px",
                }}
                autoFocus
              />
            </div>
          </div>

          {/* Season relevance toggles */}
          {(showSummerChip || showWinterChip) && (
            <div className="flex items-center gap-2 px-4 pb-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Filter</span>
              {showSummerChip && (
                <button
                  onClick={() => setSeasonFilter((f) => f === "summer" ? "all" : "summer")}
                  className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                  style={{
                    background: seasonFilter === "summer" ? "color-mix(in srgb, var(--color-warning) 15%, var(--color-surface))" : "var(--color-surface-muted)",
                    color: seasonFilter === "summer" ? "var(--color-warning)" : "var(--color-ink-muted)",
                    border: `1px solid ${seasonFilter === "summer" ? "color-mix(in srgb, var(--color-warning) 30%, var(--color-border))" : "var(--color-border-light)"}`,
                  }}
                >
                  <i className="ri-sun-line" /> Summer only
                </button>
              )}
              {showWinterChip && (
                <button
                  onClick={() => setSeasonFilter((f) => f === "winter" ? "all" : "winter")}
                  className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                  style={{
                    background: seasonFilter === "winter" ? "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))" : "var(--color-surface-muted)",
                    color: seasonFilter === "winter" ? "var(--color-learn)" : "var(--color-ink-muted)",
                    border: `1px solid ${seasonFilter === "winter" ? "color-mix(in srgb, var(--color-learn) 30%, var(--color-border))" : "var(--color-border-light)"}`,
                  }}
                >
                  <i className="ri-snowy-line" /> Winter only
                </button>
              )}
              {seasonFilter !== "all" && (
                <button
                  onClick={() => setSeasonFilter("all")}
                  className="text-[10px] font-bold cursor-pointer px-1.5 py-0.5 rounded-md transition-all hover:opacity-80"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {/* Category quick-filter chips */}
          {!loading && allCategories.length > 1 && (
            <div className="px-4 pb-2 border-b overflow-x-auto" style={{ borderColor: "var(--color-border-light)" }}>
              <div className="flex items-center gap-1.5 min-w-max py-1">
                <button
                  onClick={() => setCategoryFilter(null)}
                  className="flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold cursor-pointer transition-all whitespace-nowrap"
                  style={{
                    background: !categoryFilter ? "var(--color-learn)" : "var(--color-surface-muted)",
                    color: !categoryFilter ? "#fff" : "var(--color-ink-muted)",
                    border: "1px solid transparent",
                  }}
                >
                  All
                </button>
                {allCategories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter((f) => f === cat ? null : cat)}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold cursor-pointer transition-all whitespace-nowrap"
                    style={{
                      background: categoryFilter === cat
                        ? "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))"
                        : "var(--color-surface-muted)",
                      color: categoryFilter === cat ? "var(--color-learn)" : "var(--color-ink-muted)",
                      border: `1px solid ${categoryFilter === cat ? "color-mix(in srgb, var(--color-learn) 30%, var(--color-border))" : "var(--color-border-light)"}`,
                    }}
                  >
                    <i className={`${getCategoryIcon(cat)} text-[8px]`} />
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Results */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {/* Recently used section */}
            {!loading && !query.trim() && !categoryFilter && recentIds.length > 0 && (
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-learn)" }}>
                  <i className="ri-history-line mr-1" />Recently added
                </p>
                <div className="space-y-1.5">
                  {recentIds.map((rid) => {
                    const spec = results.find((s) => s.id === rid);
                    if (!spec) return null;
                    const loadId = makeLoadId(spec);
                    const isAdded = addedIds.has(spec.id) || existingLoadIds.has(loadId);
                    const isDupe = isDuplicateInProfile(spec);
                    const isShaking = shakingId === spec.id;
                    const accentColor = getLoadColor(categoryToLoadKey(spec.category));
                    return (
                      <div
                        key={spec.id}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
                        style={{
                          background: isDupe
                            ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))"
                            : isAdded
                            ? "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))"
                            : "var(--color-surface-muted)",
                          border: `1px solid ${
                            isDupe
                              ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))"
                              : isAdded
                              ? "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))"
                              : "var(--color-border-light)"
                          }`,
                          animation: isShaking ? "db-load-shake 0.6s ease-in-out" : undefined,
                        }}
                      >
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${accentColor} 12%, var(--color-surface))` }}>
                          <i className={`${getCategoryIcon(spec.category)} text-xs`} style={{ color: accentColor }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{spec.brand && spec.model ? `${spec.brand} ${spec.model}` : spec.label}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-semibold" style={{ color: accentColor }}>{spec.watts}W</span>
                            {spec.type && <span className="text-[8px] font-bold px-1 py-0.5 rounded-full uppercase" style={{ background: spec.type === "ac" ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))" : "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: spec.type === "ac" ? "var(--color-warning)" : "var(--color-learn)" }}>{spec.type.toUpperCase()}</span>}
                            {isDupe && (
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>
                                <i className="ri-alert-line text-[7px]" /> In profile
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => handleAdd(spec)}
                          disabled={isAdded && !isDupe}
                          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-80 disabled:cursor-default flex-shrink-0"
                          style={{
                            background: isDupe ? "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" : isAdded ? "var(--color-learn)" : "var(--color-surface-muted)",
                            border: `1.5px solid ${isDupe ? "color-mix(in srgb, var(--color-warning) 40%, var(--color-border))" : isAdded ? "var(--color-learn)" : "var(--color-border)"}`,
                          }}
                          title={isDupe ? "Already in your load profile" : isAdded ? "Already added" : "Add to your loads"}
                        >
                          <i
                            className={`${isDupe ? "ri-alert-line" : isAdded ? "ri-check-line" : "ri-add-line"} text-xs`}
                            style={{ color: isDupe ? "var(--color-warning)" : isAdded ? "#fff" : "var(--color-ink-muted)" }}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {loading && (
              <div className="flex items-center justify-center py-8">
                <div className="w-5 h-5 rounded-full border-2 animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-learn)" }} />
              </div>
            )}
            {!loading && filteredResults.length === 0 && !showRequest && (
              <div className="text-center py-8">
                <i className="ri-search-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  {query ? `No results for "${query}"` : categoryFilter ? `No ${categoryFilter} appliances` : seasonFilter !== "all" ? `No ${seasonFilter}-relevant appliances` : "No appliances found"}
                </p>
                <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-faint)" }}>Can&apos;t find what you need?</p>
                <button
                  onClick={() => { setRequestName(query); setShowRequest(true); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all hover:opacity-80 mx-auto"
                  style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, var(--color-border))" }}
                >
                  <i className="ri-add-line" /> Request this appliance
                </button>
              </div>
            )}

            {/* Request form */}
            {showRequest && (
              <div className="rounded-xl p-4 mb-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                {requestDone ? (
                  <div className="text-center py-4">
                    <i className="ri-check-double-line text-2xl block mb-2" style={{ color: "var(--color-learn)" }} />
                    <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Request submitted!</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>We&apos;ll review it and add it to the database.</p>
                    <button onClick={() => { setShowRequest(false); setRequestDone(false); setRequestName(""); setRequestWatts(""); }} className="mt-3 text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-learn)" }}>Close</button>
                  </div>
                ) : (
                  <>
                    <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>Request a missing appliance</p>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={requestName}
                        onChange={(e) => setRequestName(e.target.value)}
                        placeholder="Appliance name (e.g. Diesel Transfer Pump)"
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                        style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)", fontSize: "13px" }}
                      />
                      <input
                        type="number"
                        value={requestWatts}
                        onChange={(e) => setRequestWatts(e.target.value)}
                        placeholder="Typical watts (optional)"
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                        style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)", fontSize: "13px" }}
                      />
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => setShowRequest(false)} className="flex-1 py-2 rounded-lg text-[10px] font-bold cursor-pointer" style={{ background: "var(--color-card)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}>Cancel</button>
                      <button
                        onClick={handleRequestSubmit}
                        disabled={requestSubmitting || !requestName.trim()}
                        className="flex-1 py-2 rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1"
                        style={{ background: "var(--color-learn)", color: "#fff" }}
                      >
                        {requestSubmitting ? <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Sending...</> : <><i className="ri-send-plane-line" />Submit</>}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {!loading && Object.entries(grouped).map(([cat, specs]) => (
              <div key={cat}>
                <p
                  className="text-[9px] font-black uppercase tracking-widest mb-2"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  {cat}
                </p>
                <div className="space-y-1.5">
                  {specs.map((spec) => {
                    const loadId = makeLoadId(spec);
                    const isAdded = addedIds.has(spec.id) || existingLoadIds.has(loadId);
                    const isDupe = isDuplicateInProfile(spec);
                    const isShaking = shakingId === spec.id;
                    const accentColor = getLoadColor(
                      categoryToLoadKey(spec.category)
                    );

                    return (
                      <div
                        key={spec.id}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
                        style={{
                          background: isDupe
                            ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))"
                            : isAdded
                            ? "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))"
                            : "var(--color-surface-muted)",
                          border: `1px solid ${
                            isDupe
                              ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))"
                              : isAdded
                              ? "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))"
                              : "var(--color-border-light)"
                          }`,
                          animation: isShaking ? "db-load-shake 0.6s ease-in-out" : undefined,
                        }}
                      >
                        <div
                          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                          style={{ background: `color-mix(in srgb, ${accentColor} 12%, var(--color-surface))` }}
                        >
                          <i className={`${getCategoryIcon(spec.category)} text-xs`} style={{ color: accentColor }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                            {spec.brand && spec.model ? `${spec.brand} ${spec.model}` : spec.label}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-semibold" style={{ color: accentColor }}>
                              {spec.watts}W
                            </span>
                            {spec.type && (
                              <span
                                className="text-[8px] font-bold px-1 py-0.5 rounded-full uppercase"
                                style={{
                                  background: spec.type === "ac"
                                    ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))"
                                    : "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))",
                                  color: spec.type === "ac" ? "var(--color-warning)" : "var(--color-learn)",
                                }}
                              >
                                {spec.type.toUpperCase()}
                              </span>
                            )}
                            {spec.load_cycle && spec.load_cycle < 1 && (
                              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                                ~{Math.round(spec.load_cycle * 100)}% duty
                              </span>
                            )}
                            {isDupe && (
                              <span
                                className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
                                style={{
                                  background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))",
                                  color: "var(--color-warning)",
                                }}
                              >
                                <i className="ri-alert-line text-[7px]" /> Already active
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => handleAdd(spec)}
                          disabled={isAdded && !isDupe}
                          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-80 disabled:cursor-default flex-shrink-0"
                          style={{
                            background: isDupe
                              ? "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))"
                              : isAdded
                              ? "var(--color-learn)"
                              : "var(--color-surface-muted)",
                            border: `1.5px solid ${
                              isDupe
                                ? "color-mix(in srgb, var(--color-warning) 40%, var(--color-border))"
                                : isAdded
                                ? "var(--color-learn)"
                                : "var(--color-border)"
                            }`,
                          }}
                          title={
                            isDupe
                              ? "Already active in your profile — click to see warning"
                              : isAdded
                              ? "Already added"
                              : "Add to your loads"
                          }
                        >
                          <i
                            className={`${isDupe ? "ri-alert-line" : isAdded ? "ri-check-line" : "ri-add-line"} text-xs`}
                            style={{
                              color: isDupe
                                ? "var(--color-warning)"
                                : isAdded
                                ? "#fff"
                                : "var(--color-ink-muted)",
                            }}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 py-3 border-t flex items-center justify-between gap-3" style={{ borderColor: "var(--color-border-light)" }}>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-0.5" />
              {filteredResults.length} appliance{filteredResults.length !== 1 ? "s" : ""} — adjust runtime &amp; timing inline after adding
            </p>
            {!showRequest && (
              <button
                onClick={() => { setShowRequest(true); setRequestName(query); }}
                className="flex items-center gap-1 text-[9px] font-bold cursor-pointer whitespace-nowrap hover:opacity-70"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-add-circle-line" /> Request missing
              </button>
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}