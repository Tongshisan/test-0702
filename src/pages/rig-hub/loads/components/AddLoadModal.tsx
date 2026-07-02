import { useState, useEffect, useRef, useMemo } from "react";
import { LoadPreset, LoadItem, LoadType, UsageMode } from "@/pages/rig-hub/loads/data";
import { DC_LOAD_PRESETS, AC_LOAD_PRESETS } from "@/pages/rig-hub/loads/data";
import PriorityBadge from "@/pages/rig-hub/loads/components/PriorityBadge";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import LoginModal from "@/components/feature/LoginModal";
import { useEscClose } from "@/hooks/useEscClose";
import { useIsMobile } from "@/hooks/useMediaQuery";
import WattModalIntroChip from "@/components/feature/watt/WattModalIntroChip";
import { safeParseJson } from "@/lib/safeStorage";
import { getLoadImageForPreset } from "@/lib/loadImages";
import { fuzzyFilter, getFuzzySuggestion } from "@/lib/fuzzySearch";

// ── Synonym map — "fridge" finds "Refrigerator", "cooler", etc. ──────────────
const SYNONYM_MAP: Record<string, string[]> = {
  fridge: ["refrigerator", "cooler", "compressor fridge", "refrigeration", "icebox", "cold"],
  refrigerator: ["fridge", "cooler", "compressor fridge", "refrigeration"],
  cooler: ["fridge", "refrigerator", "refrigeration"],
  freezer: ["fridge", "frozen", "compressor"],
  fan: ["ventilation", "roof vent", "blower", "airflow", "maxxair"],
  heater: ["diesel heater", "heating", "warmth", "diesel", "airtronic", "webasto"],
  light: ["lighting", "led", "lamp", "illumination", "downlight", "strip"],
  pump: ["water pump", "plumbing", "pressure pump", "shurflo", "bilge"],
  kettle: ["boiler", "hot water", "tea", "coffee"],
  air: ["aircon", "air conditioner", "ac unit", "climate", "cooling"],
  tv: ["television", "screen", "monitor"],
  charger: ["charging", "usb", "phone", "power"],
  solar: ["panel", "photovoltaic"],
  laptop: ["computer", "notebook", "macbook"],
  router: ["wifi", "internet", "modem", "4g", "5g"],
  inverter: ["ac power", "240v"],
  induction: ["cooktop", "stove", "cooking plate"],
  microwave: ["oven", "cooking"],
  coffee: ["espresso", "percolator", "pod machine"],
  shower: ["hot water", "ablution"],
  washing: ["laundry", "clothes washer", "laundromat"],
};

function expandQuery(raw: string): string[] {
  const q = raw.toLowerCase().trim();
  const expanded = [q];
  for (const [key, synonyms] of Object.entries(SYNONYM_MAP)) {
    if (q.includes(key) || synonyms.some((s) => q.includes(s))) {
      expanded.push(key, ...synonyms);
    }
  }
  return [...new Set(expanded)];
}

// ── Load sanity check via Claude ─────────────────────────────────────────────
interface SanityFlag {
  flag: boolean;
  severity?: "warning" | "error";
  message?: string;
  suggestion?: string;
  suggestedWatts?: number | null;
}

async function checkLoadSanity(label: string, watts: number, category: string, type: string, hoursPerDay: number, qty: number): Promise<SanityFlag> {
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/validate-load`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, watts, category, type, hoursPerDay, qty }),
      }
    );
    if (!res.ok) return { flag: false };
    return await res.json();
  } catch {
    return { flag: false };
  }
}

const DC_CATS = ["Lighting","Refrigeration","Electronics","Ventilation","Heating","Plumbing","Navigation","Safety","Entertainment","Tools","Cooking","Climate"];
const AC_CATS = ["Cooking","Refrigeration","Climate","Hot Water","Entertainment","Electronics","Laundry","Power Tools","Plumbing","Transport"];

function SearchableSelect({ value, onChange, options, placeholder }: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const filtered = options.filter((o) => o.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button type="button" onClick={() => setOpen((v) => !v)}
        className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-left flex items-center justify-between gap-2 focus:outline-none transition-colors cursor-pointer"
        style={{ color: value ? "#1c2b1e" : "#a0b0a4" }}>
        <span className="truncate">{value || (placeholder ?? "Select...")}</span>
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-ink-faint flex-shrink-0`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setSearch(""); }} />
          <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-card border border-surface-border rounded-xl shadow-xl overflow-hidden">
            <div className="p-2 border-b border-surface-border">
              <div className="relative">
                <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint text-xs" />
                <input autoFocus type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..."
                  className="w-full bg-surface-subtle border border-surface-border rounded-lg pl-7 pr-3 py-1.5 text-xs text-ink placeholder-ink-faint focus:outline-none" />
              </div>
            </div>
            <div className="max-h-44 overflow-y-auto">
              {value && (
                <button type="button" onClick={() => { onChange(""); setOpen(false); setSearch(""); }}
                  className="w-full text-left px-3 py-2 text-xs text-ink-faint hover:bg-surface-subtle transition-colors cursor-pointer border-b border-surface-border">
                  Clear selection
                </button>
              )}
              {filtered.length === 0 ? (
                <p className="px-3 py-3 text-xs text-ink-faint text-center">No matches</p>
              ) : (
                filtered.map((opt) => (
                  <button key={opt} type="button" onClick={() => { onChange(opt); setOpen(false); setSearch(""); }}
                    className="w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer flex items-center justify-between hover:bg-surface-subtle"
                    style={{ color: value === opt ? "var(--color-learn)" : "#1c2b1e" }}>
                    {opt}
                    {value === opt && <i className="ri-check-line text-[var(--color-learn)] text-xs" />}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function SuggestLoadPanel({ loadType, color, onDone }: { loadType: LoadType; color: string; onDone: () => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [loginOpen, setLoginOpen] = useState(false);
  const [loadName, setLoadName] = useState("");
  const [lType, setLType] = useState<"dc"|"ac">(loadType);
  const [watts, setWatts] = useState("");
  const [category, setCategory] = useState("");
  const [desc, setDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const cats = lType === "dc" ? DC_CATS : AC_CATS;

  const handleSubmit = async () => {
    if (!user) { setLoginOpen(true); return; }
    if (!loadName.trim()) { showToast("Load name is required", "error"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("load_requests").insert({
      user_id: user.id, submitter_email: user.email ?? null,
      load_name: loadName.trim(), load_type: lType,
      typical_watts: watts ? parseInt(watts) : null,
      category: category || null, description: desc.trim() || null, status: "pending",
    });
    if (error) showToast("Failed to submit", "error");
    else { setDone(true); showToast("Load suggestion submitted!", "success"); }
    setSubmitting(false);
  };

  if (done) return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="w-12 h-12 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl mb-3">
        <i className="ri-check-double-line text-[var(--color-success)] text-xl" />
      </div>
      <p className="text-base font-bold text-ink mb-1">Suggestion submitted!</p>
      <p className="text-xs text-ink-muted mb-5">We&apos;ll review and add it to the database.</p>
      <button onClick={onDone} className="px-5 py-2 rounded-xl bg-surface-subtle border border-surface-border text-ink-muted hover:text-ink text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap">Done</button>
    </div>
  );

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 flex items-center justify-center bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/20 rounded-xl flex-shrink-0">
            <i className="ri-lightbulb-line text-[var(--color-warning)] text-lg" />
          </div>
          <div>
            <p className="text-sm font-bold text-ink">Suggest a Missing Load</p>
            <p className="text-xs text-ink-muted">We&apos;ll add it to the database for everyone</p>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Load Name <span className="text-[var(--color-warning)]">*</span></label>
          <input type="text" value={loadName} onChange={(e) => setLoadName(e.target.value)} placeholder="e.g. Diesel Transfer Pump"
            className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none transition-colors" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Type</label>
          <div className="flex gap-2">
            {(["dc","ac"] as const).map((t) => (
              <button key={t} onClick={() => { setLType(t); setCategory(""); }}
                className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${lType===t ? "" : "bg-surface-subtle border-surface-border text-ink-muted hover:text-ink"}`}
                style={lType===t ? { backgroundColor: `${color}10`, borderColor: `${color}30`, color } : {}}>
                {t.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Typical Watts</label>
            <input type="number" value={watts} onChange={(e) => setWatts(e.target.value)} placeholder="e.g. 120" min={1}
              className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none transition-colors" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Category</label>
            <SearchableSelect value={category} onChange={setCategory} options={cats} placeholder="Optional" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Notes</label>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Duty cycle, peak watts, typical use case..." rows={2} maxLength={500}
            className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none transition-colors resize-none" />
        </div>
        {!user && (
          <div className="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl p-3 flex items-center gap-3">
            <i className="ri-lock-line text-[var(--color-warning)] text-sm flex-shrink-0" />
            <p className="text-xs text-[var(--color-warning)] flex-1">Sign in to track your submissions</p>
            <button onClick={() => setLoginOpen(true)} className="text-xs font-bold text-[var(--color-warning)] cursor-pointer whitespace-nowrap">Sign in</button>
          </div>
        )}
        <button onClick={handleSubmit} disabled={submitting || !user}
          className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
          style={{ backgroundColor: color }}>
          {submitting ? <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Submitting...</> : <><i className="ri-send-plane-line" />Submit Suggestion</>}
        </button>
      </div>
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAddMultiple: (items: LoadItem[]) => void;
  setupType: string;
  selectedSeasons: string[];
  type: LoadType;
  color: string;
  existingPresetIds: string[];
}

function buildItem(preset: LoadPreset): LoadItem {
  return {
    id: `${preset.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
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
    fuelModes: preset.fuelModes,
    selectedFuelIndex: preset.defaultFuelIndex,
    customBrand: preset.brand,
    customModel: preset.model,
  };
}

// All presets combined (DC + AC) for cross-type search — DB is now the source of truth
// appliancePresets.ts is seed-only; we only use the base wizard presets here
const ALL_PRESETS: LoadPreset[] = [
  ...DC_LOAD_PRESETS,
  ...AC_LOAD_PRESETS,
];

// Deduplicate by id
const DEDUPED_PRESETS: LoadPreset[] = ALL_PRESETS.reduce((acc, p) => {
  if (!acc.find((a) => a.id === p.id)) acc.push(p as LoadPreset);
  return acc;
}, [] as LoadPreset[]);

export default function AddLoadModal({
  isOpen, onClose, onAddMultiple, setupType, selectedSeasons, type, color, existingPresetIds,
}: Props) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "dc" | "ac">("all");
  const [customMode, setCustomMode] = useState(false);
  const [suggestMode, setSuggestMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const isMobile = useIsMobile();
  const searchRef = useRef<HTMLInputElement>(null);

  // Recently added loads
  const recentlyAdded: LoadPreset[] = (() => {
    try {
      const raw = sessionStorage.getItem("offgrid_recently_added_loads");
      if (!raw) return [];
      const ids: string[] = safeParseJson(raw, [] as string[]);
      return ids.map((id) => DEDUPED_PRESETS.find((p) => p.id === id)).filter(Boolean) as LoadPreset[];
    } catch { return []; }
  })();

  const [customLabel, setCustomLabel] = useState("");
  const [customWatts, setCustomWatts] = useState(100);
  const [customHours, setCustomHours] = useState(2);
  const [customMinutes, setCustomMinutes] = useState(0);
  const [customQty, setCustomQty] = useState(1);
  const [customUsageMode, setCustomUsageMode] = useState<UsageMode>("continuous");
  const [customCycleCount, setCustomCycleCount] = useState(3);
  const [customCycleDuration, setCustomCycleDuration] = useState(5);
  const [customType, setCustomType] = useState<LoadType>(type);
  const [sanityFlag, setSanityFlag] = useState<SanityFlag | null>(null);
  const [sanityChecking, setSanityChecking] = useState(false);
  const sanityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setSelected(new Set());
      setTypeFilter("all");
      setCustomMode(false);
      setSuggestMode(false);
      setCustomType(type);
      setTimeout(() => searchRef.current?.focus(), 100);
    }
  }, [isOpen, type]);

  useEffect(() => {
    if (!customMode || !customLabel.trim() || customWatts <= 0) { setSanityFlag(null); return; }
    if (sanityTimer.current) clearTimeout(sanityTimer.current);
    sanityTimer.current = setTimeout(async () => {
      setSanityChecking(true);
      const result = await checkLoadSanity(customLabel, customWatts, "Custom", customType, (customHours * 60 + customMinutes) / 60, customQty);
      setSanityFlag(result.flag ? result : null);
      setSanityChecking(false);
    }, 1200);
    return () => { if (sanityTimer.current) clearTimeout(sanityTimer.current); };
  }, [customWatts, customLabel, customMode, customType, customHours, customMinutes, customQty]);

  useEscClose(onClose, {
    enabled: isOpen,
    confirmIfDirty: true,
    isDirty: customMode && customLabel.trim().length > 0,
    confirmMessage: "You have unsaved load data. Are you sure you want to close?",
  });

  const isRelevant = (p: LoadPreset) => {
    if (!p.setupTypes.includes(setupType)) return false;
    if (p.seasons && p.seasons.length > 0 && selectedSeasons.length > 0) {
      return p.seasons.some((s) => selectedSeasons.includes(s));
    }
    return true;
  };

  // Base pool: deduplicated, filtered by showAll / setup relevance
  const basePool = showAll
    ? DEDUPED_PRESETS
    : DEDUPED_PRESETS.filter((p) => p.setupTypes.includes(setupType));

  // Type filter
  const typeFiltered = typeFilter === "all"
    ? basePool
    : basePool.filter((p) => p.type === typeFilter);

  // Fuzzy search with synonym expansion
  const filtered: LoadPreset[] = useMemo(() => {
    if (!search.trim()) return typeFiltered;
    const queries = expandQuery(search);
    // Try exact/substring first across all queries
    const scoreMap = new Map<string, number>();
    for (const p of typeFiltered) {
      let best = 0;
      const fields = [p.label, p.category, p.notes ?? "", (p as LoadPreset & {brand?: string}).brand ?? ""].map(s => s.toLowerCase());
      for (const q of queries) {
        for (const field of fields) {
          if (field.includes(q)) best = Math.max(best, 0.7 + 0.3 * (q.length / field.length));
        }
      }
      if (best > 0) scoreMap.set(p.id, best);
    }
    // If no direct hits, run fuzzy
    if (scoreMap.size === 0) {
      const primary = queries[0];
      const fuzzyResults = fuzzyFilter(primary, typeFiltered, (p) => [
        p.label, p.category, p.notes ?? "",
      ], 0.40);
      fuzzyResults.forEach((p) => { if (!scoreMap.has(p.id)) scoreMap.set(p.id, 0.5); });
    }
    return typeFiltered
      .filter((p) => scoreMap.has(p.id))
      .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0));
  }, [search, typeFiltered]);

  // Did you mean suggestion when empty results
  const didYouMean = useMemo(() => {
    if (!search.trim() || filtered.length > 0) return null;
    const allLabels = typeFiltered.map((p) => p.label);
    return getFuzzySuggestion(search, allLabels, 0.45);
  }, [search, filtered, typeFiltered]);

  if (!isOpen) return null;

  const grouped: Record<string, LoadPreset[]> = {};
  filtered.forEach((p) => {
    if (!grouped[p.category]) grouped[p.category] = [];
    grouped[p.category].push(p);
  });

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddSelected = () => {
    const items: LoadItem[] = [];
    filtered.forEach((p) => {
      if (selected.has(p.id) && !existingPresetIds.includes(p.id)) items.push(buildItem(p));
    });
    if (items.length > 0) {
      onAddMultiple(items);
      try {
        const ids = Array.from(selected).slice(0, 5);
        const existing: string[] = safeParseJson(sessionStorage.getItem("offgrid_recently_added_loads") ?? "[]", [] as string[]);
        const merged = [...new Set([...ids, ...existing])].slice(0, 5);
        sessionStorage.setItem("offgrid_recently_added_loads", JSON.stringify(merged));
      } catch { /* ignore */ }
    }
    setSelected(new Set());
    onClose();
  };

  const handleAddCustom = () => {
    if (!customLabel.trim()) return;
    const isCyclic = customUsageMode === "cyclic";
    const hoursPerDay = isCyclic
      ? parseFloat(((customCycleCount * customCycleDuration) / 60).toFixed(4))
      : parseFloat(((customHours * 60 + customMinutes) / 60).toFixed(4));
    const item: LoadItem = {
      id: `custom-${Date.now()}`,
      presetId: null,
      label: customLabel.trim(),
      icon: customType === "dc" ? "ri-plug-line" : "ri-flashlight-line",
      watts: customWatts,
      hoursPerDay,
      qty: customQty,
      type: customType,
      category: "Custom",
      enabled: true,
      priority: "flexible",
      usageMode: customUsageMode,
      cycleCount: isCyclic ? customCycleCount : undefined,
      cycleDurationMinutes: isCyclic ? customCycleDuration : undefined,
    };
    onAddMultiple([item]);
    setCustomLabel(""); setCustomWatts(100); setCustomHours(2); setCustomMinutes(0); setCustomQty(1); setCustomUsageMode("continuous");
    onClose();
  };

  const selectedCount = Array.from(selected).filter((id) => !existingPresetIds.includes(id)).length;
  const customDailyWh = customUsageMode === "cyclic"
    ? customWatts * ((customCycleCount * customCycleDuration) / 60) * customQty
    : customWatts * ((customHours * 60 + customMinutes) / 60) * customQty;

  return (
    <div className="fixed inset-0 z-[100]" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(8px)" }} onClick={onClose}>
      <div
        className={`fixed z-[100] bg-card border border-surface-border flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile ? "bottom-0 left-0 right-0 max-h-[90vh] rounded-t-2xl" : "top-0 right-0 h-full w-full max-w-2xl"
        }`}
        style={{ borderWidth: isMobile ? "1px 0 0 0" : "0 0 0 1px" }}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "var(--color-surface-border)" }} />
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}15` }}>
              <i className="ri-plug-2-line text-base" style={{ color }} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">Add Loads</h3>
              <p className="text-xs text-ink-muted">Search DC &amp; AC loads, or add a custom one</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-subtle transition-colors cursor-pointer">
            <i className="ri-close-line text-ink-muted" />
          </button>
        </div>

        {/* Watt chip */}
        <div className="px-5 pt-3 flex-shrink-0">
          <WattModalIntroChip pagePath="/rigs" />
        </div>

        {/* Mode tabs */}
        <div className="flex gap-1.5 px-5 pt-4 flex-shrink-0">
          {[
            { key: "common", label: "Common Loads", icon: "ri-list-check-2", active: !customMode && !suggestMode },
            { key: "custom", label: "Custom Load", icon: "ri-add-circle-line", active: customMode && !suggestMode },
            { key: "suggest", label: "Suggest", icon: "ri-lightbulb-line", active: suggestMode },
          ].map(({ key, label, icon, active }) => (
            <button key={key}
              onClick={() => { setCustomMode(key === "custom"); setSuggestMode(key === "suggest"); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border`}
              style={active
                ? { backgroundColor: key === "suggest" ? "#e8a020" + "15" : `${color}10`, borderColor: key === "suggest" ? "#e8a02030" : `${color}30`, color: key === "suggest" ? "#e8a020" : color }
                : { background: "transparent", borderColor: "transparent", color: "#6b7c6e" }
              }>
              <i className={`${icon} text-xs`} />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {suggestMode ? (
            <SuggestLoadPanel loadType={type} color={color} onDone={() => setSuggestMode(false)} />
          ) : !customMode ? (
            <>
              {/* Recently added */}
              {recentlyAdded.length > 0 && !search && (
                <div className="mb-4 p-3 rounded-xl border border-surface-border bg-surface">
                  <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <i className="ri-history-line" />Recently added
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recentlyAdded.map((p) => {
                      const alreadyAdded = existingPresetIds.includes(p.id);
                      return (
                        <button key={p.id} onClick={() => !alreadyAdded && toggleSelect(p.id)} disabled={alreadyAdded}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
                          style={selected.has(p.id) ? { backgroundColor: `${color}15`, borderColor: `${color}35`, color } : { backgroundColor: "#fff", borderColor: "#e0dbd0", color: "#1c2b1e" }}>
                          <i className={`${p.icon} text-xs`} />
                          {p.label}
                          {alreadyAdded && <span className="text-[9px] text-ink-faint">added</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Search row */}
              <div className="flex flex-col gap-2 mb-3">
                <div className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
                      <i className="ri-search-line text-ink-faint text-sm" />
                    </div>
                    <input ref={searchRef} type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search loads... fridge, fan, kettle, refrihgerator..."
                      className="w-full bg-surface border border-surface-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-ink placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-surface-border)_150%,transparent)] transition-colors" />
                    {search && (
                      <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center text-ink-faint hover:text-ink-muted cursor-pointer">
                        <i className="ri-close-line text-xs" />
                      </button>
                    )}
                  </div>
                  <button onClick={() => setShowAll((v) => !v)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap`}
                    style={showAll ? { backgroundColor: `${color}10`, borderColor: `${color}30`, color } : { background: "transparent", borderColor: "#e0dbd0", color: "#6b7c6e" }}>
                    {showAll ? "All types" : "My setup"}
                  </button>
                </div>

                {/* DC / AC type filter chips */}
                <div className="flex gap-1.5">
                  {(["all", "dc", "ac"] as const).map((f) => (
                    <button key={f} onClick={() => setTypeFilter(f)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap`}
                      style={typeFilter === f
                        ? { backgroundColor: `${color}15`, borderColor: `${color}35`, color }
                        : { background: "#f0ece4", borderColor: "#e0dbd0", color: "#6b7c6e" }
                      }>
                      {f === "all" ? "All" : f.toUpperCase()}
                    </button>
                  ))}
                  <div className="flex items-center gap-3 ml-2 text-[10px] text-ink-faint">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm inline-block" style={{ backgroundColor: `${color}40` }} />Your setup</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] inline-block" />Startup peak</span>
                  </div>
                </div>
              </div>

              {/* Did you mean */}
              {didYouMean && (
                <div className="mb-3 p-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-info)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-info)_20%,transparent)] flex items-center gap-2">
                  <i className="ri-search-eye-line text-[var(--color-info)] text-sm flex-shrink-0" />
                  <p className="text-xs text-[var(--color-info)] flex-1">
                    Did you mean <button onClick={() => setSearch(didYouMean)} className="font-bold underline cursor-pointer">{didYouMean}</button>?
                  </p>
                </div>
              )}

              {/* Results */}
              {Object.keys(grouped).length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-12 h-12 flex items-center justify-center bg-surface-subtle rounded-xl mx-auto mb-3">
                    <i className="ri-search-line text-ink-faint text-xl" />
                  </div>
                  <p className="text-sm font-semibold text-ink mb-1">No loads found</p>
                  <p className="text-xs text-ink-muted mb-4">Try a different search or add a custom load</p>
                  <div className="flex gap-2 justify-center">
                    <button onClick={() => setCustomMode(true)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ backgroundColor: color }}>
                      <i className="ri-add-line" />Add Custom
                    </button>
                    <button onClick={() => setSuggestMode(true)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-[var(--color-warning)]/30 text-[var(--color-warning)] bg-[var(--color-warning)]/8 cursor-pointer whitespace-nowrap">
                      <i className="ri-lightbulb-line" />Suggest It
                    </button>
                  </div>
                </div>
              ) : (
                Object.entries(grouped).map(([cat, presets]) => (
                  <div key={cat} className="mb-5">
                    <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-2">{cat}</p>
                    <div className="flex flex-col gap-1.5">
                      {presets.map((p) => {
                        const alreadyAdded = existingPresetIds.includes(p.id);
                        const isChecked = selected.has(p.id);
                        const relevant = isRelevant(p);
                        const hasPeak = p.peakWatts && p.peakWatts > p.watts;
                        const hasCycle = p.loadCycle !== undefined && p.loadCycle < 1;
                        const imgUrl = getLoadImageForPreset(p.id, p.category, p.label);

                        return (
                          <button key={p.id} onClick={() => !alreadyAdded && toggleSelect(p.id)} disabled={alreadyAdded}
                            className={`flex items-start gap-3 rounded-xl border text-left transition-all w-full ${
                              alreadyAdded ? "bg-surface border-surface-border opacity-40 cursor-not-allowed"
                                : isChecked ? "cursor-pointer"
                                : relevant ? "bg-card border-surface-border hover:border-[var(--color-ink-faint)] cursor-pointer"
                                : "bg-surface-subtle border-surface-border hover:border-[var(--color-ink-faint)] cursor-pointer"
                            }`}
                            style={{ minHeight: "44px", padding: "10px 12px", ...(isChecked ? { backgroundColor: `${color}08`, borderColor: `${color}30` } : {}) }}>
                            {/* Checkbox */}
                            <div className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all mt-0.5"
                              style={isChecked ? { backgroundColor: color, borderColor: color }
                                : alreadyAdded ? { backgroundColor: "#f0ece4", borderColor: "#e0dbd0" }
                                : { backgroundColor: "transparent", borderColor: "#d0ccc4" }}>
                              {isChecked && <i className="ri-check-line text-white text-[10px]" />}
                              {alreadyAdded && <i className="ri-check-line text-ink-faint text-[10px]" />}
                            </div>

                            {/* Icon / Image */}
                            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 overflow-hidden"
                              style={!imgUrl ? { backgroundColor: relevant ? `${color}12` : "#f0ece4" } : {}}>
                              {imgUrl ? (
                                <img src={imgUrl} alt={p.label} className="w-full h-full object-cover object-center" loading="lazy" draggable={false} />
                              ) : (
                                <i className={`${p.icon} text-sm`} style={{ color: relevant ? color : "#a0b0a4" }} />
                              )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                <p className="text-sm font-medium text-ink">{p.label}</p>
                                {/* DC/AC badge */}
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${p.type === "dc" ? "bg-[var(--color-primary-10)] text-[var(--color-primary)]" : "bg-[var(--color-warning)]/8 text-[var(--color-warning)]"}`}>
                                  {p.type.toUpperCase()}
                                </span>
                                {p.priority && <PriorityBadge priority={p.priority} size="xs" />}
                                {relevant && !alreadyAdded && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ backgroundColor: `${color}12`, color }}>Suggested</span>
                                )}
                                {hasPeak && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] text-[var(--color-warning)] flex-shrink-0">Peak {p.peakWatts}W</span>
                                )}
                                {hasCycle && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--color-info)]/8 text-[var(--color-info)] flex-shrink-0">{Math.round((p.loadCycle ?? 1) * 100)}% cycle</span>
                                )}
                              </div>
                              <p className="text-[10px] text-ink-faint">
                                {p.watts}W
                                {p.continuousWatts && p.continuousWatts !== p.watts ? ` · ${p.continuousWatts}W cont.` : ""}
                                {p.usageMode === "cyclic" && p.cycleCount && p.cycleDurationMinutes
                                  ? ` · ${p.cycleCount}×${p.cycleDurationMinutes}min`
                                  : ` · ${Math.floor(p.hoursPerDay)}h ${Math.round((p.hoursPerDay % 1) * 60)}m/day`}
                                {" · "}qty {p.qty}
                              </p>
                              {p.notes && <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5 leading-relaxed line-clamp-1">{p.notes}</p>}
                              {(p as LoadPreset & {brand?: string}).brand && (
                                <p className="text-[9px] text-ink-faint mt-0.5 flex items-center gap-1">
                                  <i className="ri-building-line text-[9px]" />{[(p as LoadPreset & {brand?: string}).brand, (p as LoadPreset & {model?: string}).model].filter(Boolean).join(" ")}
                                </p>
                              )}
                            </div>

                            {alreadyAdded && <span className="text-[10px] text-ink-faint flex-shrink-0">Added</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </>
          ) : (
            /* Custom load form */
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Load Name</label>
                <input type="text" value={customLabel} onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="e.g. Ham Radio Transceiver"
                  className="w-full bg-card border border-surface-border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-surface-border)_150%,transparent)] transition-colors" autoFocus />
              </div>

              {/* DC/AC type for custom */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Type</label>
                <div className="flex gap-2">
                  {(["dc", "ac"] as const).map((t) => (
                    <button key={t} onClick={() => setCustomType(t)}
                      className="flex-1 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer"
                      style={customType === t ? { backgroundColor: `${color}10`, borderColor: `${color}30`, color } : { background: "#f8f6f1", borderColor: "#e0dbd0", color: "#6b7c6e" }}>
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Watts</label>
                  <input type="number" inputMode="decimal" value={customWatts} min={1}
                    onChange={(e) => setCustomWatts(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-[color-mix(in_srgb,var(--color-surface-border)_150%,transparent)] transition-colors" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Qty</label>
                  <input type="number" inputMode="numeric" value={customQty} min={1}
                    onChange={(e) => setCustomQty(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-[color-mix(in_srgb,var(--color-surface-border)_150%,transparent)] transition-colors" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Usage Mode</label>
                <div className="flex gap-2">
                  {(["continuous", "cyclic"] as UsageMode[]).map((mode) => (
                    <button key={mode} type="button" onClick={() => setCustomUsageMode(mode)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        customUsageMode === mode ? "border-[var(--color-info)]/30 bg-[var(--color-info)]/8 text-[var(--color-info)]"
                          : "border-surface-border bg-surface text-ink-muted hover:text-ink"
                      }`}>
                      <i className={`${mode === "cyclic" ? "ri-repeat-line" : "ri-time-line"} text-xs`} />
                      {mode === "cyclic" ? "Cyclic" : "Continuous"}
                    </button>
                  ))}
                </div>
              </div>

              {customUsageMode === "continuous" ? (
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Duration Per Day</label>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      <input type="number" value={customHours} min={0} max={24}
                        onChange={(e) => setCustomHours(Math.max(0, Math.min(24, parseInt(e.target.value) || 0)))}
                        className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-[color-mix(in_srgb,var(--color-surface-border)_150%,transparent)] transition-colors" />
                      <span className="text-sm text-ink-muted whitespace-nowrap">hours</span>
                    </div>
                    <div className="flex items-center gap-2 flex-1">
                      <input type="number" value={customMinutes} min={0} max={59}
                        onChange={(e) => setCustomMinutes(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                        className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-[color-mix(in_srgb,var(--color-surface-border)_150%,transparent)] transition-colors" />
                      <span className="text-sm text-ink-muted whitespace-nowrap">mins</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Cyclic Usage</label>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      <input type="number" value={customCycleCount} min={1} max={50}
                        onChange={(e) => setCustomCycleCount(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full bg-card border border-[var(--color-info)]/20 rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none transition-colors" />
                      <span className="text-sm text-ink-muted whitespace-nowrap">uses/day</span>
                    </div>
                    <span className="text-ink-muted text-sm">×</span>
                    <div className="flex items-center gap-2 flex-1">
                      <input type="number" value={customCycleDuration} min={1} max={120}
                        onChange={(e) => setCustomCycleDuration(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full bg-card border border-[var(--color-info)]/20 rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none transition-colors" />
                      <span className="text-sm text-ink-muted whitespace-nowrap">min each</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-[var(--color-info)]/70 mt-1">= {((customCycleCount * customCycleDuration) / 60).toFixed(2)} hours/day total</p>
                </div>
              )}

              <div className="bg-surface border border-surface-border rounded-xl p-3 flex items-center justify-between">
                <span className="text-xs text-ink-muted">Daily consumption</span>
                <div className="flex items-center gap-2">
                  {sanityChecking && <div className="w-3 h-3 border border-[#a0b0a4] border-t-[#1c2b1e] rounded-full animate-spin" />}
                  <span className="text-sm font-bold" style={{ color }}>
                    {customDailyWh >= 1000 ? `${(customDailyWh / 1000).toFixed(2)} kWh` : `${Math.round(customDailyWh)} Wh`}
                  </span>
                </div>
              </div>

              {sanityFlag && sanityFlag.flag && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl"
                  style={{ background: sanityFlag.severity === "error" ? "rgba(244,63,94,0.06)" : "rgba(234,179,8,0.06)", border: `1px solid ${sanityFlag.severity === "error" ? "rgba(244,63,94,0.2)" : "rgba(234,179,8,0.2)"}` }}>
                  <i className={`${sanityFlag.severity === "error" ? "ri-error-warning-fill" : "ri-alert-line"} text-sm flex-shrink-0 mt-0.5`}
                    style={{ color: sanityFlag.severity === "error" ? "#f43f5e" : "#eab308" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold mb-0.5" style={{ color: sanityFlag.severity === "error" ? "#f43f5e" : "#eab308" }}>AI check: {sanityFlag.message}</p>
                    {sanityFlag.suggestion && <p className="text-[10px] text-ink-muted">{sanityFlag.suggestion}</p>}
                    {sanityFlag.suggestedWatts && (
                      <button type="button" onClick={() => { setCustomWatts(sanityFlag.suggestedWatts!); setSanityFlag(null); }}
                        className="text-[10px] font-bold mt-1 cursor-pointer" style={{ color: sanityFlag.severity === "error" ? "#f43f5e" : "#eab308" }}>
                        Use {sanityFlag.suggestedWatts}W instead →
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => setSanityFlag(null)} className="text-ink-faint hover:text-ink-muted cursor-pointer flex-shrink-0">
                    <i className="ri-close-line text-xs" />
                  </button>
                </div>
              )}

              <button onClick={handleAddCustom} disabled={!customLabel.trim()}
                className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ backgroundColor: color }}>
                <i className="ri-add-line mr-2" />Add Custom Load
              </button>
            </div>
          )}
        </div>

        {/* Footer — only for common loads mode */}
        {!customMode && !suggestMode && (
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-surface-border flex-shrink-0">
            <p className="text-xs text-ink-faint">
              {selectedCount > 0 ? `${selectedCount} load${selectedCount !== 1 ? "s" : ""} selected` : "Tap any load to select it"}
            </p>
            <div className="flex gap-2">
              <button onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-ink-muted border border-surface-border hover:border-[var(--color-ink-faint)] hover:text-ink transition-all cursor-pointer whitespace-nowrap">
                Cancel
              </button>
              <button onClick={handleAddSelected} disabled={selectedCount === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                style={{ backgroundColor: color }}>
                <i className="ri-add-line" />
                Add {selectedCount > 0 ? `${selectedCount} Load${selectedCount !== 1 ? "s" : ""}` : "Loads"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}