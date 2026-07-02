/**
 * AILoadAssistant — 3-step wizard for adding loads.
 *
 * Step 0: Persona — "Browse database" / "I know the specs"
 * Step 0b (browse): Brand picker (session only — appliance brands NOT persisted)
 * Step 1: Search / browse → pick a load
 * Step 2: Configure — choose seasons, start time, duration
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Portal from "@/components/base/Portal";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { DC_LOAD_PRESETS, AC_LOAD_PRESETS } from "@/pages/rig-hub/loads/data";
import { APPLIANCE_DC_PRESETS, APPLIANCE_AC_PRESETS } from "@/pages/rig-hub/loads/appliancePresets";
import { fuzzyFilter, getFuzzySuggestion } from "@/lib/fuzzySearch";
import { getSearchKeywords } from "@/pages/rig-hub/loads/searchKeywords";

// ── Types ────────────────────────────────────────────────────────
export interface LoadSuggestion {
  id: string;
  label: string;
  brand?: string | null;
  model?: string | null;
  category: string;
  type: "dc" | "ac";
  watts: number;
  hoursPerDay?: number;
  loadCycle?: number | null;
  notes?: string | null;
  icon: string;
  isCustom?: boolean;
  configuredSeasons?: string[];
  configuredStartHour?: number;
  configuredDurationHours?: number;
}

type Persona = "browse" | "specs" | null;
type BrowseStep = "brand" | "pick-brands" | "search";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (load: LoadSuggestion) => void;
  systemType?: string;
  selectedSeasons?: string[];
  existingLoadIds?: Set<string>;
  // NOTE: Appliance brand filtering is session-only — we never accept persisted brands
  // because appliance brands (Braemar, Coleman, etc.) are completely different from
  // component brands (Renogy, Victron, etc.).
}

// ── Category icon map ──────────────────────────────────────────
const CATEGORY_ICON: Record<string, string> = {
  "Refrigeration": "ri-temp-cold-line",
  "Climate": "ri-temp-cold-line",
  "Heating": "ri-fire-line",
  "Hot Water": "ri-drop-line",
  "Thermal / Water Heating": "ri-drop-line",
  "Cooking": "ri-restaurant-line",
  "Laundry": "ri-t-shirt-line",
  "Plumbing": "ri-water-flash-line",
  "Lighting": "ri-lightbulb-line",
  "Computing": "ri-computer-line",
  "Entertainment": "ri-tv-line",
  "Navigation": "ri-compass-3-line",
  "Marine": "ri-ship-line",
  "Tools": "ri-tools-line",
  "Power": "ri-flashlight-line",
  "Ventilation": "ri-windy-line",
  "Tools & Power": "ri-tools-line",
  "Personal Care": "ri-user-heart-line",
  "Water Systems": "ri-water-flash-line",
  "Medical": "ri-first-aid-kit-line",
};

function getCategoryIcon(cat: string | null): string {
  return CATEGORY_ICON[cat ?? ""] ?? "ri-plug-line";
}

const QUICK_CATEGORIES = [
  { label: "Fridge", icon: "ri-temp-cold-line", query: "fridge" },
  { label: "Heating", icon: "ri-fire-line", query: "heater" },
  { label: "Lighting", icon: "ri-lightbulb-line", query: "lighting" },
  { label: "Kettle", icon: "ri-cup-line", query: "kettle" },
  { label: "Fan", icon: "ri-windy-line", query: "fan" },
  { label: "Laptop", icon: "ri-computer-line", query: "laptop" },
  { label: "Water Pump", icon: "ri-water-flash-line", query: "pump" },
  { label: "TV", icon: "ri-tv-line", query: "tv television" },
  { label: "Air Con", icon: "ri-temp-hot-line", query: "air conditioner" },
  { label: "Coffee", icon: "ri-cup-line", query: "coffee" },
];

const ALL_SEASONS = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
];

function formatHour(h: number): string {
  if (h === 0) return "12:00 am";
  if (h < 12) return `${h}:00 am`;
  if (h === 12) return "12:00 pm";
  return `${h - 12}:00 pm`;
}

const PERSONA_CARDS = [
  {
    id: "browse" as Persona,
    icon: "ri-search-line",
    title: "Browse the database",
    desc: "Search thousands of appliances — fridges, pumps, lights, and more",
    color: "var(--color-leaf)",
  },
  {
    id: "specs" as Persona,
    icon: "ri-edit-box-line",
    title: "I know the wattage",
    desc: "Just type in the name, watts, and voltage — quick and simple",
    color: "var(--color-build)",
  },
];

// ── Main Component ──────────────────────────────────────────────
export default function AILoadAssistant({
  isOpen, onClose, onAdd, existingLoadIds, selectedSeasons: rigSeasons,
}: Props) {
  const { showToast } = useToast();
  // NOTE: Appliance brands are session-only — we do NOT persist them to profiles.brand_interests
  // because appliance brands (Braemar, Coleman, etc.) are completely different from component brands
  // (Renogy, Victron, etc.) and would pollute the component picker's saved brand list.

  // Wizard state
  const [persona, setPersona] = useState<Persona>(null);
  const [browseStep, setBrowseStep] = useState<BrowseStep>("brand");
  const [wizardStep, setWizardStep] = useState<"search" | "configure">("search");

  // Search state
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LoadSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [dbLoading, setDbLoading] = useState(false);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  // MULTI-BRAND: changed from single activeBrand to activeBrands array
  const [activeBrands, setActiveBrands] = useState<string[]>([]);
  const [didYouMean, setDidYouMean] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Session-only brand picks for appliances (NOT persisted)
  const [pickedBrands, setPickedBrands] = useState<string[]>([]);
  const [sessionBrands, setSessionBrands] = useState<string[]>([]);

  // All available brands from presets — only include brands with enough products
  const allAvailableBrands = useMemo(() => {
    const allPresets = [...APPLIANCE_DC_PRESETS, ...APPLIANCE_AC_PRESETS];
    const brandCounts = new Map<string, number>();
    for (const p of allPresets) {
      if (p.brand && p.brand !== "Generic") {
        brandCounts.set(p.brand, (brandCounts.get(p.brand) ?? 0) + 1);
      }
    }
    // Only show brands with at least 2 products in the preset database
    // Return { brand, count } sorted by count desc then alphabetically
    return [...brandCounts.entries()]
      .filter(([, count]) => count >= 2)
      .map(([brand, count]) => ({ brand, count }))
      .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
  }, []);

  // Effective preferred brands for this session — session picks ONLY.
  // We NEVER use saved component brand preferences here because appliance brands
  // are completely different from component brands.
  const effectivePreferredBrands = useMemo(() => {
    return sessionBrands;
  }, [sessionBrands]);

  // Configure step state
  const [pendingLoad, setPendingLoad] = useState<LoadSuggestion | null>(null);
  const [configSeasons, setConfigSeasons] = useState<string[]>(["summer", "autumn", "winter", "spring"]);
  const [configStartHour, setConfigStartHour] = useState<number>(8);
  const [configDurationHours, setConfigDurationHours] = useState<number>(2);

  // "I know the specs" state
  const [customLabel, setCustomLabel] = useState("");
  const [customWatts, setCustomWatts] = useState(100);
  const [customType, setCustomType] = useState<"dc" | "ac">("dc");

  // ── Pre-build all local presets with keywords for fast search ──
  const allLocalPresets = useMemo(() => {
    return [
      ...DC_LOAD_PRESETS.map((p) => ({
        ...p,
        type: "dc" as const,
        keywords: getSearchKeywords(p.label, p.category ?? "", (p as any).brand, (p as any).model, p.notes),
      })),
      ...AC_LOAD_PRESETS.map((p) => ({
        ...p,
        type: "ac" as const,
        keywords: getSearchKeywords(p.label, p.category ?? "", (p as any).brand, (p as any).model, p.notes),
      })),
      ...APPLIANCE_DC_PRESETS.map((p) => ({
        ...p,
        watts: (p as any).watts,
        hoursPerDay: (p as any).hoursPerDay ?? 2,
        loadCycle: (p as any).loadCycle,
        notes: (p as any).notes,
        type: "dc" as const,
        brand: (p as any).brand,
        model: (p as any).model,
        label: `${(p as any).brand ?? ""} ${(p as any).model ?? p.label}`.trim() || p.label,
        keywords: getSearchKeywords(
          `${(p as any).brand ?? ""} ${(p as any).model ?? p.label}`.trim() || p.label,
          (p as any).category ?? "",
          (p as any).brand,
          (p as any).model,
          (p as any).notes,
        ),
      })),
      ...APPLIANCE_AC_PRESETS.map((p) => ({
        ...p,
        watts: (p as any).watts,
        hoursPerDay: (p as any).hoursPerDay ?? 2,
        loadCycle: (p as any).loadCycle,
        notes: (p as any).notes,
        type: "ac" as const,
        brand: (p as any).brand,
        model: (p as any).model,
        label: `${(p as any).brand ?? ""} ${(p as any).model ?? p.label}`.trim() || p.label,
        keywords: getSearchKeywords(
          `${(p as any).brand ?? ""} ${(p as any).model ?? p.label}`.trim() || p.label,
          (p as any).category ?? "",
          (p as any).brand,
          (p as any).model,
          (p as any).notes,
        ),
      })),
    ];
  }, []);

  // ── Cache DB results (fetch once on first search, reuse on subsequent) ──
  const dbCacheRef = useRef<LoadSuggestion[] | null>(null);
  const dbFetchingRef = useRef(false);
  const [dbReady, setDbReady] = useState(0);

  const fetchDbOnce = useCallback(async () => {
    if (dbCacheRef.current !== null || dbFetchingRef.current) return;
    dbFetchingRef.current = true;
    setDbLoading(true);
    try {
      const { data, error } = await supabase
        .from("appliance_specs")
        .select("id, label, brand, model, category, type, watts, load_cycle, hours_per_day, notes")
        .order("category", { ascending: true })
        .order("label", { ascending: true })
        .limit(200);
      if (!error && data) {
        dbCacheRef.current = data.map((row: {
          id: string; label: string; brand: string | null; model: string | null;
          category: string | null; type: string | null; watts: number;
          load_cycle: number | null; hours_per_day: number | null; notes: string | null;
        }) => ({
          id: `db-${row.id}`,
          label: row.brand && row.model ? `${row.brand} ${row.model}` : row.label,
          brand: row.brand,
          model: row.model,
          category: row.category ?? "Other",
          type: (row.type ?? "dc") as "dc" | "ac",
          watts: row.watts,
          hoursPerDay: row.hours_per_day ?? 2,
          loadCycle: row.load_cycle,
          notes: row.notes,
          icon: getCategoryIcon(row.category),
        }));
      } else {
        dbCacheRef.current = [];
      }
    } catch {
      dbCacheRef.current = [];
    } finally {
      dbFetchingRef.current = false;
      setDbLoading(false);
      setDbReady((n) => n + 1);
    }
  }, []);

  const search = useCallback(async (q: string, brands?: string[]) => {
    const qLower = q.trim().toLowerCase();
    const fuzzyThreshold = qLower.length <= 4 ? 0.72 : qLower.length <= 6 ? 0.58 : 0.45;

    let filtered = allLocalPresets as typeof allLocalPresets;
    // MULTI-BRAND: OR-filter by all selected brands
    if (brands && brands.length > 0) {
      filtered = filtered.filter((p) =>
        p.brand && brands.some((b) => b.toLowerCase() === p.brand.toLowerCase())
      );
    }

    if (qLower) {
      const keywordMatches = filtered.filter((p) =>
        p.keywords.some((kw) => {
          if (kw.includes(qLower) || qLower.includes(kw)) return true;
          if (kw.length >= 4 && qLower.length >= 3) {
            const dist = Math.abs(kw.length - qLower.length);
            if (dist <= 2) {
              let matches = 0;
              const shorter = qLower.length < kw.length ? qLower : kw;
              const longer = qLower.length < kw.length ? kw : qLower;
              for (let i = 0; i < shorter.length; i++) {
                if (longer.includes(shorter[i])) matches++;
              }
              if (matches / longer.length >= fuzzyThreshold) return true;
            }
          }
          return false;
        })
      );

      if (keywordMatches.length > 0) {
        const fuzzyMatches = fuzzyFilter(qLower, filtered, (p) => [p.label, p.brand ?? "", p.model ?? ""], fuzzyThreshold);
        const keywordIds = new Set(keywordMatches.map((p) => p.id));
        const combined = [
          ...keywordMatches,
          ...fuzzyMatches.filter((p) => !keywordIds.has(p.id)),
        ];
        filtered = combined as typeof allLocalPresets;
      } else {
        filtered = fuzzyFilter(qLower, filtered, (p) => [
          p.label, p.brand ?? "", p.model ?? "",
          ...(p.keywords ?? []).slice(0, 5),
        ], fuzzyThreshold) as typeof allLocalPresets;
      }
    }

    let localResults = filtered
      .map((p) => ({
        id: `local-${p.id}`,
        label: (p.brand && (p.model ?? "")) ? `${p.brand} ${p.model ?? ""}`.trim() : p.label,
        brand: (p as any).brand ?? null,
        model: (p as any).model ?? null,
        category: p.category ?? "Other",
        type: p.type as "dc" | "ac",
        watts: p.watts,
        hoursPerDay: (p as any).hoursPerDay ?? 2,
        loadCycle: (p as any).loadCycle ?? null,
        notes: (p as any).notes ?? null,
        icon: getCategoryIcon(p.category),
      }))
      .slice(0, 80);

    if (dbCacheRef.current && dbCacheRef.current.length > 0) {
      let dbResults = dbCacheRef.current;
      // MULTI-BRAND: OR-filter DB results too
      if (brands && brands.length > 0) {
        dbResults = dbResults.filter((r) =>
          r.brand && brands.some((b) => b.toLowerCase() === r.brand.toLowerCase())
        );
      }
      if (qLower) {
        dbResults = dbResults.filter((r) => {
          const haystack = `${r.label} ${r.brand ?? ""} ${r.model ?? ""} ${r.category}`.toLowerCase();
          return haystack.includes(qLower);
        });
      }
      if (dbResults.length > 0) {
        const localLabels = new Set(localResults.map((r) => `${r.label.toLowerCase()}-${r.watts}`));
        const uniqueDb = dbResults.filter((r) => !localLabels.has(`${r.label.toLowerCase()}-${r.watts}`));
        localResults = [...localResults, ...uniqueDb].slice(0, 100);
      }
    }

    setResults(localResults);
    setLoading(false);

    if (qLower && localResults.length === 0) {
      const candidates = [
        ...allLocalPresets.map((p) => p.label),
        "heater", "fridge", "freezer", "pump", "fan", "light", "kettle", "coffee",
        "air conditioner", "air con", "cooking", "washing machine",
      ];
      const suggestion = getFuzzySuggestion(qLower, candidates, 0.5);
      setDidYouMean(suggestion);
    } else {
      setDidYouMean(null);
    }
  }, [allLocalPresets]);

  useEffect(() => {
    if (!isOpen) return;
    if (persona === "browse" && browseStep === "search") {
      const timer = setTimeout(() => search(query, activeBrands), 180);
      return () => clearTimeout(timer);
    }
  }, [query, activeBrands, search, isOpen, persona, browseStep, dbReady]);

  useEffect(() => {
    if (!isOpen) return;
    if (persona === "browse" && browseStep === "search" && dbCacheRef.current === null) {
      fetchDbOnce();
    }
  }, [isOpen, persona, browseStep, fetchDbOnce]);

  // Reset all session state every time the modal opens — appliances never remember
  useEffect(() => {
    if (isOpen) {
      setPersona(null);
      setBrowseStep("brand");
      setQuery("");
      setAddedIds(new Set());
      setWizardStep("search");
      setPendingLoad(null);
      setCustomLabel("");
      setCustomWatts(100);
      setCustomType("dc");
      // MULTI-BRAND: reset to empty array
      setActiveBrands([]);
      setResults([]);
      setDidYouMean(null);
      setPickedBrands([]);
      setSessionBrands([]); // Always start fresh — no remembered appliance brands
      setConfigSeasons(rigSeasons && rigSeasons.length > 0 ? rigSeasons : ["summer", "autumn", "winter", "spring"]);
      setConfigStartHour(8);
      setConfigDurationHours(2);
      setDbReady(0);
      dbCacheRef.current = null;
      dbFetchingRef.current = false;
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, rigSeasons]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (wizardStep === "configure") { setWizardStep("search"); setPendingLoad(null); }
        else if (browseStep === "search") { setBrowseStep("brand"); }
        else if (persona) { setPersona(null); }
        else onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose, wizardStep, persona, browseStep]);

  const handleSelectForConfig = useCallback((load: LoadSuggestion) => {
    if (existingLoadIds?.has(load.id)) {
      showToast(`"${load.label}" is already in your list`, "info");
      return;
    }
    setPendingLoad(load);
    setConfigDurationHours(load.hoursPerDay ?? 2);
    const cat = (load.category ?? "").toLowerCase();
    if (cat.includes("cook") || cat.includes("coffee") || cat.includes("kettle")) setConfigStartHour(7);
    else if (cat.includes("light")) setConfigStartHour(18);
    else if (cat.includes("fridge") || cat.includes("refriger")) { setConfigStartHour(0); setConfigDurationHours(24); }
    else if (cat.includes("heat")) setConfigStartHour(6);
    else if (cat.includes("pump") || cat.includes("water")) setConfigStartHour(8);
    else setConfigStartHour(8);
    setWizardStep("configure");
  }, [existingLoadIds, showToast]);

  const handleConfirmAdd = useCallback(() => {
    if (!pendingLoad) return;
    const configured: LoadSuggestion = {
      ...pendingLoad,
      configuredSeasons: configSeasons,
      configuredStartHour: configStartHour,
      configuredDurationHours: configDurationHours,
      hoursPerDay: configDurationHours,
    };
    onAdd(configured);
    setAddedIds((prev) => new Set([...prev, pendingLoad.id]));
    setWizardStep("search");
    setPendingLoad(null);
  }, [pendingLoad, configSeasons, configStartHour, configDurationHours, onAdd]);

  const handleAddCustom = useCallback(() => {
    if (!customLabel.trim()) return;
    const load: LoadSuggestion = {
      id: `custom-${Date.now()}`,
      label: customLabel.trim(),
      category: "Custom",
      type: customType,
      watts: customWatts,
      hoursPerDay: 2,
      icon: customType === "dc" ? "ri-plug-line" : "ri-flashlight-line",
      isCustom: true,
    };
    setPendingLoad(load);
    setConfigDurationHours(2);
    setConfigStartHour(8);
    setWizardStep("configure");
  }, [customLabel, customType, customWatts]);

  // Session-only: set all picked brands locally, no DB save
  const handleSavePickedBrands = useCallback(() => {
    setSessionBrands(pickedBrands);
    setActiveBrands(pickedBrands);
    setBrowseStep("search");
    search("", pickedBrands);
  }, [pickedBrands, search]);

  const groupedByBrand = useMemo(() => {
    const map = new Map<string, LoadSuggestion[]>();
    for (const r of results) {
      const b = r.brand || "Other";
      if (!map.has(b)) map.set(b, []);
      map.get(b)!.push(r);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [results]);

  const toggleConfigSeason = useCallback((s: string) => {
    setConfigSeasons((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]
    );
  }, []);

  if (!isOpen) return null;

  // ── STEP 2: Configure ──────────────────────────────────────────
  if (wizardStep === "configure" && pendingLoad) {
    return (
      <Portal>
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          onClick={() => { setWizardStep("search"); setPendingLoad(null); }}
          style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
        >
          <div
            className="relative w-full max-w-md rounded-3xl flex flex-col overflow-hidden"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              maxHeight: "min(88vh, 620px)",
              maxWidth: "min(30rem, calc(100vw - 2rem))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
              style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
            >
              <button
                onClick={() => { setWizardStep("search"); setPendingLoad(null); }}
                className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer"
                style={{ background: "rgba(255,255,255,0.10)" }}
              >
                <i className="ri-arrow-left-line text-sm text-white/80" />
              </button>
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                <i className={`${pendingLoad.icon} text-base`} style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-black text-white">{pendingLoad.label}</h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] font-semibold text-white/60">{pendingLoad.watts}W</span>
                  <span
                    className="text-[8px] font-bold px-1 py-0.5 rounded-full uppercase"
                    style={{
                      background: pendingLoad.type === "ac" ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-surface))" : "color-mix(in srgb, var(--color-success) 25%, var(--color-surface))",
                      color: pendingLoad.type === "ac" ? "var(--color-warning)" : "var(--color-success)",
                    }}
                  >
                    {pendingLoad.type.toUpperCase()}
                  </span>
                </div>
              </div>
              <button
                onClick={() => { setWizardStep("search"); setPendingLoad(null); }}
                className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
                style={{ background: "rgba(255,255,255,0.10)" }}
              >
                <i className="ri-close-line text-sm text-white" />
              </button>
            </div>

            <div className="flex items-center px-5 py-2.5 border-b flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black text-white" style={{ background: "var(--color-success)" }}>
                    <i className="ri-check-line text-[8px]" />
                  </div>
                  <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Select</span>
                </div>
                <div className="h-px w-6" style={{ background: "var(--color-success)" }} />
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black text-white" style={{ background: "var(--color-build)" }}>2</div>
                  <span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>Configure</span>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                  <i className="ri-calendar-line mr-1" />When is this used?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_SEASONS.map((s) => {
                    const active = configSeasons.includes(s.key);
                    return (
                      <button
                        key={s.key}
                        onClick={() => toggleConfigSeason(s.key)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          background: active ? `color-mix(in srgb, ${s.color} 10%, var(--color-surface))` : "var(--color-surface-alt)",
                          borderColor: active ? s.color : "var(--color-border)",
                          borderWidth: active ? 2 : 1,
                        }}
                      >
                        <i className={`${s.icon} text-xs flex-shrink-0`} style={{ color: active ? s.color : "var(--color-ink-faint)" }} />
                        <span className="text-xs font-bold" style={{ color: active ? s.color : "var(--color-ink)" }}>{s.label}</span>
                        {active && (
                          <div className="ml-auto w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: s.color }}>
                            <i className="ri-check-line text-[8px] text-white" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => setConfigSeasons(configSeasons.length === 4 ? [] : ["summer", "autumn", "winter", "spring"])}
                  className="mt-2 w-full py-2 rounded-xl border text-[10px] font-bold cursor-pointer"
                  style={{
                    background: configSeasons.length === 4 ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))" : "var(--color-surface-alt)",
                    borderColor: configSeasons.length === 4 ? "var(--color-success)" : "var(--color-border)",
                    color: configSeasons.length === 4 ? "var(--color-success)" : "var(--color-ink-muted)",
                  }}
                >
                  {configSeasons.length === 4 ? "All seasons selected" : "Select all seasons"}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    <i className="ri-time-line mr-1" />Start time
                  </p>
                  <span className="text-xs font-bold" style={{ color: "var(--color-build)" }}>{formatHour(configStartHour)}</span>
                </div>
                <input
                  type="range" min={0} max={23} value={configStartHour}
                  onChange={(e) => setConfigStartHour(parseInt(e.target.value))}
                  className="w-full h-2 rounded-full cursor-pointer"
                  style={{ accentColor: "var(--color-build)" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>12 am</span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>12 pm</span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>11 pm</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    <i className="ri-timer-2-line mr-1" />Duration per day
                  </p>
                  <span className="text-xs font-bold" style={{ color: "var(--color-build)" }}>
                    {configDurationHours === 24 ? "All day" : configDurationHours === 1 ? "1 hour" : configDurationHours < 1 ? `${Math.round(configDurationHours * 60)} min` : `${configDurationHours} hours`}
                  </span>
                </div>
                <input
                  type="range" min={0.5} max={24} step={0.5} value={configDurationHours}
                  onChange={(e) => setConfigDurationHours(parseFloat(e.target.value))}
                  className="w-full h-2 rounded-full cursor-pointer"
                  style={{ accentColor: "var(--color-build)" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>30 min</span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>12 hrs</span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>24 hrs</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-5 py-4 border-t flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
              <button
                onClick={() => { setWizardStep("search"); setPendingLoad(null); }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
              >
                <i className="ri-arrow-left-line text-xs" />Back
              </button>
              <button
                onClick={handleConfirmAdd}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-build)" }}
              >
                <i className="ri-add-line" />Add {pendingLoad.label}
              </button>
            </div>
          </div>
        </div>
      </Portal>
    );
  }

  // ── STEP 0: Persona selection ──────────────────────────────────
  if (!persona) {
    return (
      <Portal>
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          onClick={onClose}
          style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden flex flex-col"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              height: "min(82vh, 540px)",
              maxWidth: "min(34rem, calc(100vw - 2rem))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
              style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                <i className="ri-robot-2-line text-base" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-black text-white">Loads Assistant</h2>
                <p className="text-[10px] text-white/55">How would you like to add an appliance?</p>
              </div>
              <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-close-line text-sm text-white" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
              {PERSONA_CARDS.map((card) => (
                <button
                  key={card.id}
                  onClick={() => {
                    setPersona(card.id);
                    if (card.id === "browse") {
                      setQuery("");
                      setActiveBrands([]);
                      // Has preferred brands → show brand picker gate
                      if (effectivePreferredBrands.length > 0) {
                        setBrowseStep("brand");
                      } else {
                        // No preferred brands → offer brand discovery step
                        setBrowseStep("pick-brands");
                      }
                    }
                  }}
                  className="flex items-start gap-4 p-4 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                  style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}
                >
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${card.color} 12%, var(--color-surface))` }}>
                    <i className={`${card.icon} text-base`} style={{ color: card.color }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{card.title}</p>
                    <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{card.desc}</p>
                  </div>
                  <i className="ri-arrow-right-s-line text-sm flex-shrink-0 mt-2" style={{ color: "var(--color-ink-faint)" }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </Portal>
    );
  }

  // ── Persona: "I know the specs" ───────────────────────────────
  if (persona === "specs") {
    return (
      <Portal>
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          onClick={() => setPersona(null)}
          style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
        >
          <div
            className="w-full max-w-md rounded-3xl overflow-hidden flex flex-col"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              maxHeight: "min(88vh, 560px)",
              maxWidth: "min(28rem, calc(100vw - 2rem))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
              style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
            >
              <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-arrow-left-line text-sm text-white/80" />
              </button>
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                <i className="ri-edit-box-line text-base" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-black text-white">I know the specs</h2>
                <p className="text-[10px] text-white/55">Just tell me what it is and how many watts</p>
              </div>
              <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-close-line text-sm text-white" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Add an appliance that&apos;s not in our database.</p>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Appliance name</label>
                <input
                  type="text" value={customLabel} onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="e.g. Ham Radio Transceiver"
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
                  style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)", fontSize: "14px" }}
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Type</label>
                <div className="flex gap-2">
                  {(["dc", "ac"] as const).map((t) => (
                    <button
                      key={t} onClick={() => setCustomType(t)}
                      className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all"
                      style={customType === t
                        ? { background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))", color: "var(--color-build)", border: "1.5px solid color-mix(in srgb, var(--color-build) 35%, var(--color-border))" }
                        : { background: "var(--color-surface-alt)", color: "var(--color-ink-muted)", border: "1.5px solid var(--color-border)" }
                      }
                    >
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Watts</label>
                <input
                  type="number" value={customWatts} min={1}
                  onChange={(e) => setCustomWatts(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
                  style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)", fontSize: "14px" }}
                />
              </div>
              <button
                onClick={handleAddCustom} disabled={!customLabel.trim()}
                className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer transition-all disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
                style={{ background: "var(--color-build)" }}
              >
                <i className="ri-arrow-right-line" />Next — Configure {customLabel.trim() || "load"}
              </button>
            </div>
          </div>
        </div>
      </Portal>
    );
  }

  // ── Brand picker for users WITH session brands ─────────────
  if (persona === "browse" && browseStep === "brand" && effectivePreferredBrands.length > 0) {
    return (
      <Portal>
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          onClick={() => setPersona(null)}
          style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden flex flex-col"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              height: "min(82vh, 560px)",
              maxWidth: "min(34rem, calc(100vw - 2rem))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
              style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
            >
              <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-arrow-left-line text-sm text-white/80" />
              </button>
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                <i className="ri-price-tag-3-line text-base" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-black text-white">Filter by brand</h2>
                <p className="text-[10px] text-white/55">Pick once — all appliances pre-filtered</p>
              </div>
              <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-close-line text-sm text-white" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setActiveBrands([]); setBrowseStep("search"); search("", []); }}
                  className="flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                  style={{ background: activeBrands.length === 0 ? "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))" : "var(--color-surface-alt)", borderColor: activeBrands.length === 0 ? "var(--color-leaf)" : "var(--color-border)" }}
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-leaf)" }}>
                    <i className="ri-global-line text-base text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>All brands</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Browse everything</p>
                  </div>
                  {activeBrands.length === 0 && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: "var(--color-leaf)" }} />}
                </button>
                {effectivePreferredBrands.map((b) => (
                  <button
                    key={b}
                    onClick={() => {
                      const next = activeBrands.includes(b)
                        ? activeBrands.filter((x) => x !== b)
                        : [...activeBrands, b];
                      setActiveBrands(next);
                      setBrowseStep("search");
                      search("", next);
                    }}
                    className="flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                    style={{
                      background: activeBrands.includes(b) ? "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))" : "var(--color-surface-alt)",
                      borderColor: activeBrands.includes(b) ? "var(--color-leaf)" : "var(--color-border)",
                    }}
                  >
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-build)" }}>
                      <span className="text-[10px] font-extrabold text-white">{b.slice(0, 2).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-extrabold truncate" style={{ color: "var(--color-ink)" }}>{b}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                        {activeBrands.includes(b) ? "Selected" : "Tap to select"}
                      </p>
                    </div>
                    {activeBrands.includes(b) && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: "var(--color-leaf)" }} />}
                  </button>
                ))}
              </div>
              {/* Show selected count + browse button */}
              <button
                onClick={() => { setBrowseStep("search"); search("", activeBrands); }}
                disabled={activeBrands.length === 0}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50"
                style={{ background: activeBrands.length > 0 ? "var(--color-leaf)" : "var(--color-build)" }}
              >
                {activeBrands.length > 0 ? (
                  <><i className="ri-search-line" />Browse {activeBrands.length} filtered appliance{activeBrands.length !== 1 ? "s" : ""}</>
                ) : (
                  <><i className="ri-arrow-right-line" />Browse all brands</>
                )}
              </button>
            </div>
          </div>
        </div>
      </Portal>
    );
  }

  // ── Brand discovery for users with NO preferred brands ────────
  if (persona === "browse" && browseStep === "pick-brands") {
    return (
      <Portal>
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          onClick={() => setPersona(null)}
          style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden flex flex-col"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              height: "min(90vh, 680px)",
              maxWidth: "min(34rem, calc(100vw - 2rem))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
              style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
            >
              <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-arrow-left-line text-sm text-white/80" />
              </button>
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                <i className="ri-price-tag-3-line text-base" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-black text-white">Do you have preferred brands?</h2>
                <p className="text-[10px] text-white/55">Pick your brands — we&apos;ll save them and filter results</p>
              </div>
              <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
                <i className="ri-close-line text-sm text-white" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-star-line mr-1" style={{ color: "var(--color-warning)" }} />
                Select any brands you own or prefer — they&apos;ll be saved to your profile
              </p>
              <div className="grid grid-cols-2 gap-2">
                {allAvailableBrands.map(({ brand: b, count }) => {
                  const picked = pickedBrands.includes(b);
                  return (
                    <button
                      key={b}
                      onClick={() => setPickedBrands((prev) => picked ? prev.filter((x) => x !== b) : [...prev, b])}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                      style={{
                        background: picked ? "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))" : "var(--color-surface-alt)",
                        borderColor: picked ? "var(--color-leaf)" : "var(--color-border)",
                        borderWidth: picked ? 1.5 : 1,
                      }}
                    >
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ background: picked ? "var(--color-leaf)" : "var(--color-surface-muted)" }}
                      >
                        <span className="text-[9px] font-extrabold" style={{ color: picked ? "white" : "var(--color-ink-muted)" }}>
                          {b.slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-xs font-bold flex-1 truncate" style={{ color: "var(--color-ink)" }}>{b}</span>
                      <span className="text-[9px] font-semibold flex-shrink-0 px-1 py-0.5 rounded" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}>{count}</span>
                      {picked && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-leaf)" }} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer always visible — outside scroll */}
            <div className="flex items-center gap-3 px-5 py-4 border-t flex-shrink-0" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
              <button
                onClick={() => { setBrowseStep("search"); search("", []); }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
              >
                Skip
              </button>
              <button
                onClick={handleSavePickedBrands}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: pickedBrands.length > 0 ? "var(--color-leaf)" : "var(--color-build)" }}
              >
                {pickedBrands.length > 0 ? (
                  <><i className="ri-search-line" />Browse {pickedBrands.length} filtered appliance{pickedBrands.length !== 1 ? "s" : ""}</>
                ) : (
                  <><i className="ri-search-line" />Browse all appliances</>
                )}
              </button>
            </div>
          </div>
        </div>
      </Portal>
    );
  }

  // ── Browse: Search screen ──────────────────────────────────────
  return (
    <Portal>
      <div
        className="fixed inset-0 z-[200] flex items-center justify-center p-4"
        onClick={() => setPersona(null)}
        style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
      >
        <div
          className="w-full max-w-lg rounded-3xl overflow-hidden flex flex-col"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            height: "min(82vh, 680px)",
            maxWidth: "min(34rem, calc(100vw - 2rem))",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
            style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
          >
            <button
              onClick={() => setBrowseStep(effectivePreferredBrands.length > 0 ? "brand" : "pick-brands")}
              className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer"
              style={{ background: "rgba(255,255,255,0.10)" }}
            >
              <i className="ri-arrow-left-line text-sm text-white/80" />
            </button>
            <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
              <i className="ri-search-line text-base" style={{ color: "var(--color-leaf)" }} />
            </div>
            <div className="flex-1">
              <h2 className="text-sm font-black text-white">Browse appliances</h2>
              <p className="text-[10px] text-white/55">
                {activeBrands.length > 0
                  ? `Showing ${activeBrands.join(", ")} — tap pill to change`
                  : "Search or tap a category"}
              </p>
            </div>
            <button onClick={() => setPersona(null)} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
              <i className="ri-close-line text-sm text-white" />
            </button>
          </div>

          {/* Search + brand pills */}
          <div className="px-5 pt-3 pb-2 flex-shrink-0 flex flex-col gap-2">
            {dbLoading && results.length > 0 && (
              <div className="flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
                <div className="w-3 h-3 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-ink-faint)", borderTopColor: "transparent" }} />
                <span className="text-[9px] font-semibold">Checking online database...</span>
              </div>
            )}

            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none" style={{ color: "var(--color-ink-faint)" }} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try: heater, fridge, pump, light..."
                className="w-full h-10 pl-9 pr-10 rounded-xl text-sm outline-none border"
                style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)", fontSize: "14px" }}
              />
              {query && (
                <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer z-10" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-close-line text-xs" />
                </button>
              )}
            </div>

            {/* MULTI-BRAND: Brand pills — allow toggling multiple brands */}
            <div className="flex gap-1.5 flex-wrap items-center">
              {effectivePreferredBrands.length > 0 && (
                <>
                  <button
                    onClick={() => { setActiveBrands([]); search(query, []); }}
                    className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                    style={{
                      background: activeBrands.length === 0 ? "var(--color-leaf)" : "var(--color-surface-muted)",
                      color: activeBrands.length === 0 ? "white" : "var(--color-ink-muted)",
                      border: activeBrands.length === 0 ? "none" : "1px solid var(--color-border)",
                    }}
                  >All brands</button>
                  {effectivePreferredBrands.map((b) => (
                    <button
                      key={b}
                      onClick={() => {
                        const next = activeBrands.includes(b)
                          ? activeBrands.filter((x) => x !== b)
                          : [...activeBrands, b];
                        setActiveBrands(next);
                        search(query, next);
                      }}
                      className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                      style={{
                        background: activeBrands.includes(b) ? "var(--color-leaf)" : "var(--color-surface-muted)",
                        color: activeBrands.includes(b) ? "white" : "var(--color-ink-muted)",
                        border: activeBrands.includes(b) ? "none" : "1px solid var(--color-border)",
                      }}
                    >{b}</button>
                  ))}
                  <button
                    onClick={() => setBrowseStep("pick-brands")}
                    className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all ml-1"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px dashed var(--color-border)" }}
                  >
                    <i className="ri-edit-2-line mr-0.5" />Edit filters
                  </button>
                  <button
                    onClick={() => { setSessionBrands([]); setActiveBrands([]); search(query, []); }}
                    className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}
                  >
                    <i className="ri-close-line mr-0.5" />Clear
                  </button>
                </>
              )}
              {effectivePreferredBrands.length === 0 && (
                <button
                  onClick={() => setBrowseStep("pick-brands")}
                  className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px dashed var(--color-border)" }}
                >
                  <i className="ri-filter-3-line mr-0.5" />Filter by brand
                </button>
              )}
            </div>

            {/* Quick chips */}
            {!query.trim() && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_CATEGORIES.slice(0, 8).map((c) => (
                  <button
                    key={c.label}
                    onClick={() => setQuery(c.query)}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold cursor-pointer transition-all"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
                  >
                    <i className={`${c.icon} text-[9px]`} />{c.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto px-5 pb-4">
            {loading && (
              <div className="flex flex-col gap-2 animate-pulse pt-2">
                {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-12 rounded-xl" style={{ background: "var(--color-surface-muted)" }} />)}
              </div>
            )}

            {!loading && results.length === 0 && query.trim() && (
              <div className="text-center py-8">
                <i className="ri-search-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>Nothing found for &ldquo;{query}&rdquo;</p>
                {didYouMean ? (
                  <p className="text-[11px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
                    Did you mean{" "}
                    <button
                      onClick={() => { setQuery(didYouMean); search(didYouMean, activeBrands); }}
                      className="font-extrabold underline cursor-pointer"
                      style={{ color: "var(--color-build)" }}
                    >{didYouMean}</button>?
                  </p>
                ) : (
                  <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-faint)" }}>Try a different term or switch to custom mode</p>
                )}
                <button
                  onClick={() => setPersona("specs")}
                  className="text-xs font-bold cursor-pointer px-3 py-1.5 rounded-lg"
                  style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}
                >
                  <i className="ri-edit-box-line mr-1" />I know the specs
                </button>
              </div>
            )}

            {!loading && groupedByBrand.map(([brand, items]) => (
              <div key={brand} className="mb-4">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{brand}</p>
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface))", color: "var(--color-leaf)" }}>
                    {items.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {items.map((item) => {
                    const isAdded = addedIds.has(item.id) || existingLoadIds?.has(item.id);
                    return isAdded ? (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 px-2.5 py-2.5 rounded-xl border"
                        style={{ background: "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}
                      >
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-success)" }}>
                          <i className="ri-check-line text-[10px] text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                          <p className="text-[8px] font-semibold" style={{ color: "var(--color-success)" }}>{item.watts}W · {item.type.toUpperCase()}</p>
                        </div>
                      </div>
                    ) : (
                      <button
                        key={item.id}
                        onClick={() => handleSelectForConfig(item)}
                        className="flex items-center gap-2 px-2.5 py-2.5 rounded-xl border text-left cursor-pointer transition-all hover:opacity-90"
                        style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
                      >
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface))" }}>
                          <i className={`${item.icon} text-xs`} style={{ color: "var(--color-leaf)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[8px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{item.watts}W</span>
                            <span
                              className="text-[7px] font-bold px-1 py-0.5 rounded-full uppercase"
                              style={{
                                background: item.type === "ac" ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))" : "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))",
                                color: item.type === "ac" ? "var(--color-warning)" : "var(--color-success)",
                              }}
                            >{item.type.toUpperCase()}</span>
                          </div>
                        </div>
                        <i className="ri-arrow-right-s-line text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {!loading && results.length === 0 && !query.trim() && (
              <div className="text-center py-8">
                <i className="ri-search-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>Start typing to search</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Or pick a quick category above</p>
              </div>
            )}
          </div>

          {addedIds.size > 0 && (
            <div
              className="flex items-center justify-between px-5 py-3 border-t flex-shrink-0"
              style={{ borderColor: "var(--color-border)", background: "color-mix(in srgb, var(--color-success) 5%, var(--color-card))" }}
            >
              <div className="flex items-center gap-2">
                <i className="ri-check-double-line text-sm" style={{ color: "var(--color-success)" }} />
                <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>{addedIds.size} load{addedIds.size !== 1 ? "s" : ""} added</p>
              </div>
              <button
                onClick={() => { setPersona(null); onClose(); }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-success)" }}
              >
                <i className="ri-check-line text-xs" /> Done
              </button>
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}