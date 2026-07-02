/**
 * LoadSpecEditor — Double-click modal for editing appliance brand/model specs
 * Allows users to override the generic preset with a specific brand/model,
 * which updates watts, duty cycle, and fuel modes from the appliance database.
 * IMPORTANT: changes here ONLY affect this user's personal load profile.
 * They do NOT modify the shared appliance database.
 */
import { useState, useEffect, useRef } from "react";
import { LoadItem, FuelMode, FuelSource } from "@/pages/rig-hub/loads/data";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ApplianceSpec {
  id: string;
  label: string;
  brand: string;
  model: string;
  watts: number;
  continuousWatts?: number;
  peakWatts?: number;
  loadCycle?: number;
  fuelModes?: FuelMode[];
  defaultFuelIndex?: number;
  notes?: string;
  category: string;
  type: "dc" | "ac";
}

interface Props {
  load: LoadItem;
  color: string;
  onSave: (updated: LoadItem) => void;
  onClose: () => void;
}

// ── Fuel source display helpers ───────────────────────────────────────────────

const FUEL_ICONS: Record<FuelSource, string> = {
  gas: "ri-fire-line",
  electric_ac: "ri-flashlight-line",
  electric_dc: "ri-plug-line",
  mixed: "ri-contrast-2-line",
  none: "ri-close-circle-line",
};

const FUEL_COLORS: Record<FuelSource, string> = {
  gas: "#f97316",
  electric_ac: "#0ea5e9",
  electric_dc: "#8b5cf6",
  mixed: "#10b981",
  none: "#9ca3af",
};

const FUEL_LABELS: Record<FuelSource, string> = {
  gas: "Gas / LPG",
  electric_ac: "240V AC Electric",
  electric_dc: "12V DC Electric",
  mixed: "Mixed (Gas + Electric)",
  none: "None",
};

// ── Appliance DB is loaded from Supabase — no hardcoded presets ─────────────
let APPLIANCE_DB: ApplianceSpec[] = [];

async function fetchApplianceDb(): Promise<ApplianceSpec[]> {
  if (APPLIANCE_DB.length > 0) return APPLIANCE_DB;
  try {
    const { data } = await supabase
      .from("appliance_specs")
      .select("id, label, brand, model, watts, continuous_watts, peak_watts, load_cycle, fuel_modes, default_fuel_index, notes, category, type")
      .eq("verified", true)
      .not("brand", "is", null)
      .not("model", "is", null)
      .order("label", { ascending: true });
    if (data) {
      APPLIANCE_DB = (data as Array<Record<string, unknown>>).map((row) => ({
        id: String(row.id ?? ""),
        label: String(row.label ?? ""),
        brand: String(row.brand ?? ""),
        model: String(row.model ?? ""),
        watts: Number(row.watts ?? 0),
        continuousWatts: row.continuous_watts != null ? Number(row.continuous_watts) : undefined,
        peakWatts: row.peak_watts != null ? Number(row.peak_watts) : undefined,
        loadCycle: row.load_cycle != null ? Number(row.load_cycle) : undefined,
        fuelModes: Array.isArray(row.fuel_modes) ? row.fuel_modes as FuelMode[] : undefined,
        defaultFuelIndex: row.default_fuel_index != null ? Number(row.default_fuel_index) : undefined,
        notes: row.notes != null ? String(row.notes) : undefined,
        category: String(row.category ?? "Other"),
        type: (row.type === "ac" ? "ac" : "dc") as "dc" | "ac",
      }));
    }
  } catch {
    // fallback to empty — user can still manually type
  }
  return APPLIANCE_DB;
}

// ── Fuel mode editor ──────────────────────────────────────────────────────────

function FuelModeEditor({
  modes,
  onChange,
  color,
}: {
  modes: FuelMode[];
  onChange: (modes: FuelMode[]) => void;
  color: string;
}) {
  const addMode = () => {
    onChange([...modes, { fuel: "gas", watts: 10, dutyCycle: 0.30, label: "New mode" }]);
  };

  const updateMode = (idx: number, patch: Partial<FuelMode>) => {
    const next = modes.map((m, i) => i === idx ? { ...m, ...patch } : m);
    onChange(next);
  };

  const removeMode = (idx: number) => {
    onChange(modes.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      {modes.map((mode, idx) => (
        <div key={idx} className="flex items-start gap-2 p-2.5 rounded-xl border border-surface-border bg-surface-subtle">
          {/* Fuel type */}
          <div className="flex-shrink-0">
            <select
              value={mode.fuel}
              onChange={(e) => updateMode(idx, { fuel: e.target.value as FuelSource })}
              className="bg-card border border-surface-border rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-primary/40 cursor-pointer"
            >
              {(["gas", "electric_ac", "electric_dc", "mixed"] as FuelSource[]).map((f) => (
                <option key={f} value={f}>{FUEL_LABELS[f]}</option>
              ))}
            </select>
          </div>
          {/* Watts */}
          <div className="flex flex-col gap-0.5 flex-shrink-0">
            <span className="text-[9px] text-ink-faint uppercase tracking-wider">Watts</span>
            <input
              type="number"
              value={mode.watts}
              min={1}
              onChange={(e) => updateMode(idx, { watts: Math.max(1, parseInt(e.target.value) || 1) })}
              className="w-16 bg-card border border-surface-border rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-primary/40"
            />
          </div>
          {/* Duty cycle */}
          <div className="flex flex-col gap-0.5 flex-shrink-0">
            <span className="text-[9px] text-ink-faint uppercase tracking-wider">Duty %</span>
            <input
              type="number"
              value={Math.round(mode.dutyCycle * 100)}
              min={5}
              max={100}
              step={5}
              onChange={(e) => updateMode(idx, { dutyCycle: Math.min(100, Math.max(5, parseInt(e.target.value) || 5)) / 100 })}
              className="w-14 bg-card border border-surface-border rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-primary/40"
            />
          </div>
          {/* Label */}
          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
            <span className="text-[9px] text-ink-faint uppercase tracking-wider">Label</span>
            <input
              type="text"
              value={mode.label}
              onChange={(e) => updateMode(idx, { label: e.target.value })}
              className="w-full bg-card border border-surface-border rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-primary/40"
            />
          </div>
          {/* Remove */}
          <button
            onClick={() => removeMode(idx)}
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-ink-faint hover:text-[var(--color-danger)] transition-all cursor-pointer flex-shrink-0 mt-4"
          >
            <i className="ri-delete-bin-line text-xs" />
          </button>
        </div>
      ))}
      <button
        onClick={addMode}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-surface-border text-xs text-ink-muted hover:text-ink hover:border-[#c8d4ca] transition-all cursor-pointer"
      >
        <i className="ri-add-line text-xs" />
        Add fuel mode
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

function SuggestCorrectionModal({ load, onClose, color }: { load: LoadItem; onClose: () => void; color: string }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!note.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from("load_requests").insert({
      user_id: user?.id ?? null,
      submitter_email: user?.email ?? null,
      load_name: load.label,
      load_type: load.type,
      typical_watts: load.watts,
      description: `Correction suggestion for "${load.label}": ${note.trim()}`,
      status: "pending",
    });
    if (error) showToast("Failed to submit", "error");
    else { setDone(true); showToast("Correction submitted — thanks!", "success"); }
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-surface-border rounded-2xl w-full max-w-sm p-5 shadow-xl">
        {done ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="w-12 h-12 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl mb-3">
              <i className="ri-check-double-line text-[var(--color-success)] text-xl" />
            </div>
            <p className="text-sm font-bold text-ink mb-1">Thanks for the correction!</p>
            <p className="text-xs text-ink-muted mb-4">Our team will review and update the database.</p>
            <button onClick={onClose} className="px-5 py-2 rounded-xl bg-surface-subtle border border-[var(--color-surface-border)] text-ink-muted hover:text-ink text-sm font-semibold cursor-pointer">Done</button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}15` }}>
                <i className="ri-edit-2-line text-sm" style={{ color }} />
              </div>
              <div>
                <p className="text-sm font-bold text-ink">Suggest a Correction</p>
                <p className="text-xs text-ink-muted">Help improve data for everyone</p>
              </div>
            </div>
            <p className="text-xs text-ink-muted mb-3 leading-relaxed">
              Think the database values for <strong>{load.label}</strong> are wrong? Tell us what the correct values should be.
            </p>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={400}
              placeholder={`e.g. "The rated watts should be 55W not 65W — measured with a power meter"`}
              className="w-full bg-card border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[#c8d4ca] transition-colors resize-none mb-3" />
            <div className="flex gap-2">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-ink-muted border border-[var(--color-surface-border)] hover:border-[#c8d4ca] transition-all cursor-pointer">
                Cancel
              </button>
              <button onClick={handleSubmit} disabled={!note.trim() || submitting}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5"
                style={{ backgroundColor: color }}>
                {submitting ? <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Sending...</> : <><i className="ri-send-plane-line text-xs" />Submit</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function LoadSpecEditor({ load, color, onSave, onClose }: Props) {
  const [label, setLabel] = useState(load.label);
  const [watts, setWatts] = useState(load.watts);
  const [continuousWatts, setContinuousWatts] = useState(load.continuousWatts ?? load.watts);
  const [peakWatts, setPeakWatts] = useState(load.peakWatts ?? load.watts);
  const [loadCycle, setLoadCycle] = useState(Math.round((load.loadCycle ?? 1) * 100));
  const [fuelModes, setFuelModes] = useState<FuelMode[]>(load.fuelModes ?? []);
  const [customBrand, setCustomBrand] = useState(load.customBrand ?? "");
  const [customModel, setCustomModel] = useState(load.customModel ?? "");
  const [notes, setNotes] = useState(load.notes ?? "");
  const [tab, setTab] = useState<"specs" | "fuel" | "brand">("specs");

  // Brand/model search
  const [brandSearch, setBrandSearch] = useState(load.customBrand ?? "");
  const [modelSearch, setModelSearch] = useState(load.customModel ?? "");
  const [brandResults, setBrandResults] = useState<string[]>([]);
  const [modelResults, setModelResults] = useState<ApplianceSpec[]>([]);
  const [showBrandDrop, setShowBrandDrop] = useState(false);
  const [showModelDrop, setShowModelDrop] = useState(false);
  const brandRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (brandRef.current && !brandRef.current.contains(e.target as Node)) setShowBrandDrop(false);
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) setShowModelDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Brand search (async from DB)
  useEffect(() => {
    if (!brandSearch.trim()) { setBrandResults([]); return; }
    const q = brandSearch.toLowerCase();
    fetchApplianceDb().then((db) => {
      const brands = [...new Set(
        db
          .filter((a) => a.brand.toLowerCase().includes(q) || a.category.toLowerCase().includes(q))
          .map((a) => a.brand)
      )].slice(0, 8);
      setBrandResults(brands);
      setShowBrandDrop(brands.length > 0);
    });
  }, [brandSearch]);

  // Model search (filtered by brand if set, async from DB)
  useEffect(() => {
    if (!modelSearch.trim()) { setModelResults([]); return; }
    const q = modelSearch.toLowerCase();
    fetchApplianceDb().then((db) => {
      const results = db
        .filter((a) => {
          const brandMatch = !customBrand || a.brand.toLowerCase() === customBrand.toLowerCase();
          const modelMatch = a.model.toLowerCase().includes(q) || a.label.toLowerCase().includes(q);
          return brandMatch && modelMatch;
        })
        .slice(0, 8);
      setModelResults(results);
      setShowModelDrop(results.length > 0);
    });
  }, [modelSearch, customBrand]);

  const applySpec = (spec: ApplianceSpec) => {
    setLabel(spec.label);
    setWatts(spec.watts);
    setContinuousWatts(spec.continuousWatts ?? spec.watts);
    setPeakWatts(spec.peakWatts ?? spec.watts);
    setLoadCycle(Math.round((spec.loadCycle ?? 1) * 100));
    setFuelModes(spec.fuelModes ? [...spec.fuelModes] : []);
    setCustomBrand(spec.brand);
    setCustomModel(spec.model);
    setBrandSearch(spec.brand);
    setModelSearch(spec.model);
    setNotes(spec.notes ?? "");
    setShowModelDrop(false);
    setShowBrandDrop(false);
    setTab("specs");
  };

  const handleSave = () => {
    const updated: LoadItem = {
      ...load,
      label: label.trim() || load.label,
      watts,
      continuousWatts: continuousWatts !== watts ? continuousWatts : undefined,
      peakWatts: peakWatts > watts ? peakWatts : undefined,
      loadCycle: loadCycle < 100 ? loadCycle / 100 : undefined,
      fuelModes: fuelModes.length > 0 ? fuelModes : undefined,
      customBrand: customBrand.trim() || undefined,
      customModel: customModel.trim() || undefined,
      notes: notes.trim() || undefined,
    };
    onSave(updated);
  };

  const dailyWh = watts * load.hoursPerDay * load.qty * (loadCycle / 100);
  const [showSuggestCorrection, setShowSuggestCorrection] = useState(false);

  return (
    <>
    {showSuggestCorrection && (
      <SuggestCorrectionModal load={load} color={color} onClose={() => setShowSuggestCorrection(false)} />
    )}
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 md:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-surface-border rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: "90vh" }}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-surface-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}15` }}>
              <i className={`${load.icon} text-base`} style={{ color }} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">Edit Appliance Specs</h3>
              <p className="text-xs text-ink-muted truncate max-w-[220px]">{load.label}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-subtle transition-colors cursor-pointer">
            <i className="ri-close-line text-ink-muted" />
          </button>
        </div>

        {/* Personal override notice */}
        <div className="mx-5 mt-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-[color-mix(in_srgb,var(--color-info)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-info)_20%,transparent)] flex-shrink-0">
          <i className="ri-user-line text-[var(--color-info)] text-xs flex-shrink-0" />
          <p className="text-[10px] text-[var(--color-info)] flex-1 leading-relaxed">
            These changes only apply to <strong>your load profile</strong> — the shared appliance database is not modified.
          </p>
          <button onClick={() => setShowSuggestCorrection(true)}
            className="text-[10px] font-bold text-[var(--color-info)] hover:underline cursor-pointer whitespace-nowrap flex-shrink-0">
            Suggest correction →
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-5 pt-4 flex-shrink-0">
          {([
            { key: "brand", label: "Brand / Model", icon: "ri-search-line" },
            { key: "specs", label: "Power Specs", icon: "ri-flashlight-line" },
            { key: "fuel", label: "Fuel Modes", icon: "ri-fire-line" },
          ] as const).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                tab === t.key
                  ? ""
                  : "bg-transparent border-transparent text-ink-muted hover:text-ink"
              }`}
              style={tab === t.key ? { backgroundColor: `${color}10`, borderColor: `${color}30`, color } : {}}
            >
              <i className={`${t.icon} text-xs`} />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

          {/* ── Brand / Model tab ── */}
          {tab === "brand" && (
            <div className="space-y-4">
              <div className="bg-surface-subtle border border-surface-border rounded-xl p-3">
                <p className="text-xs text-ink-muted leading-relaxed">
                  Search for your specific appliance brand and model to auto-fill accurate power specs.
                  This helps the calculator give you more precise energy estimates.
                </p>
              </div>

              {/* Brand search */}
              <div ref={brandRef} className="relative">
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Brand</label>
                <div className="relative">
                  <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint text-sm" />
                  <input
                    type="text"
                    value={brandSearch}
                    onChange={(e) => { setBrandSearch(e.target.value); setCustomBrand(e.target.value); }}
                    onFocus={() => brandSearch && setShowBrandDrop(true)}
                    placeholder="e.g. Dometic, Engel, ARB..."
                    className="w-full bg-card border border-surface-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-primary/40 transition-colors"
                  />
                </div>
                {showBrandDrop && brandResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-card border border-surface-border rounded-xl shadow-xl overflow-hidden">
                    {brandResults.map((brand) => (
                      <button
                        key={brand}
                        onClick={() => { setCustomBrand(brand); setBrandSearch(brand); setShowBrandDrop(false); setModelSearch(""); }}
                        className="w-full text-left px-3 py-2.5 text-sm text-ink hover:bg-surface-subtle transition-colors cursor-pointer flex items-center gap-2"
                      >
                        <i className="ri-building-line text-ink-faint text-xs" />
                        {brand}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Model search */}
              <div ref={modelRef} className="relative">
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Model</label>
                <div className="relative">
                  <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint text-sm" />
                  <input
                    type="text"
                    value={modelSearch}
                    onChange={(e) => { setModelSearch(e.target.value); setCustomModel(e.target.value); }}
                    onFocus={() => modelSearch && setShowModelDrop(true)}
                    placeholder="e.g. CFX3 55, MT45F..."
                    className="w-full bg-card border border-surface-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-primary/40 transition-colors"
                  />
                </div>
                {showModelDrop && modelResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-card border border-surface-border rounded-xl shadow-xl overflow-hidden">
                    {modelResults.map((spec) => (
                      <button
                        key={spec.id}
                        onClick={() => applySpec(spec)}
                        className="w-full text-left px-3 py-2.5 hover:bg-surface-subtle transition-colors cursor-pointer border-b border-[var(--color-surface-border)] last:border-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-ink">{spec.brand} {spec.model}</p>
                            <p className="text-[10px] text-ink-faint">
                              {spec.watts}W rated
                              {spec.continuousWatts && spec.continuousWatts !== spec.watts ? ` · ${spec.continuousWatts}W continuous` : ""}
                              {spec.peakWatts && spec.peakWatts > spec.watts ? ` · ${spec.peakWatts}W peak` : ""}
                              {spec.loadCycle ? ` · ${Math.round(spec.loadCycle * 100)}% duty` : ""}
                              {spec.fuelModes && spec.fuelModes.length > 0 ? ` · ${spec.fuelModes.length} fuel modes` : ""}
                            </p>
                          </div>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-surface-subtle text-ink-faint flex-shrink-0">
                            {spec.category}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Current brand/model display */}
              {(customBrand || customModel) && (
                <div className="flex items-center gap-2 p-3 rounded-xl border border-surface-border bg-surface-subtle">
                  <i className="ri-checkbox-circle-line text-[var(--color-success)] text-sm flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-ink">
                      {customBrand} {customModel}
                    </p>
                    <p className="text-[10px] text-ink-faint">Saved to this load</p>
                  </div>
                  <button
                    onClick={() => { setCustomBrand(""); setCustomModel(""); setBrandSearch(""); setModelSearch(""); }}
                    className="text-ink-faint hover:text-ink-muted cursor-pointer"
                  >
                    <i className="ri-close-line text-xs" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Power Specs tab ── */}
          {tab === "specs" && (
            <div className="space-y-4">
              {/* Label */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Display Name</label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-primary/40 transition-colors"
                />
              </div>

              {/* Watts grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Rated Watts</label>
                  <input
                    type="number"
                    value={watts}
                    min={1}
                    onChange={(e) => setWatts(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-primary/40 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Continuous Watts</label>
                  <input
                    type="number"
                    value={continuousWatts}
                    min={1}
                    onChange={(e) => setContinuousWatts(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-primary/40 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Peak / Startup Watts</label>
                  <input
                    type="number"
                    value={peakWatts}
                    min={1}
                    onChange={(e) => setPeakWatts(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-primary/40 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Duty Cycle %</label>
                  <input
                    type="number"
                    value={loadCycle}
                    min={5}
                    max={100}
                    step={5}
                    onChange={(e) => setLoadCycle(Math.min(100, Math.max(5, parseInt(e.target.value) || 5)))}
                    className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-primary/40 transition-colors"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={200}
                  placeholder="e.g. Runs on LPG, startup peak lasts ~30s..."
                  className="w-full bg-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-primary/40 transition-colors resize-none"
                />
              </div>

              {/* Daily Wh preview */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-subtle border border-surface-border">
                <span className="text-xs text-ink-muted">Estimated daily consumption</span>
                <span className="text-sm font-bold" style={{ color }}>
                  {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(2)} kWh` : `${Math.round(dailyWh)} Wh`}
                </span>
              </div>
            </div>
          )}

          {/* ── Fuel Modes tab ── */}
          {tab === "fuel" && (
            <div className="space-y-4">
              <div className="bg-surface-subtle border border-surface-border rounded-xl p-3">
                <p className="text-xs text-ink-muted leading-relaxed">
                  Fuel modes let you switch between gas, electric, or mixed operation for dual-fuel appliances
                  like water heaters. The selected mode determines the power draw used in calculations.
                </p>
              </div>

              {fuelModes.length === 0 ? (
                <div className="text-center py-6">
                  <div className="w-10 h-10 flex items-center justify-center bg-surface-subtle border border-surface-border rounded-xl mx-auto mb-3">
                    <i className="ri-fire-line text-ink-faint text-lg" />
                  </div>
                  <p className="text-sm font-semibold text-ink mb-1">No fuel modes configured</p>
                  <p className="text-xs text-ink-muted mb-4">Add fuel modes for dual-fuel appliances like water heaters</p>
                  <button
                    onClick={() => setFuelModes([{ fuel: "gas", watts: 10, dutyCycle: 0.30, label: "Gas only (~10W DC)" }])}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-dashed border-surface-border text-xs text-ink-muted hover:text-ink hover:border-[#c8d4ca] transition-all cursor-pointer mx-auto"
                  >
                    <i className="ri-add-line text-xs" />
                    Add first fuel mode
                  </button>
                </div>
              ) : (
                <FuelModeEditor modes={fuelModes} onChange={setFuelModes} color={color} />
              )}

              {/* Fuel mode preview */}
              {fuelModes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">Preview</p>
                  {fuelModes.map((mode, idx) => {
                    const fuelColor = FUEL_COLORS[mode.fuel];
                    return (
                      <div key={idx} className="flex items-center gap-2.5 p-2 rounded-lg border" style={{ borderColor: `${fuelColor}25`, background: `${fuelColor}06` }}>
                        <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${fuelColor}15` }}>
                          <i className={`${FUEL_ICONS[mode.fuel]} text-[10px]`} style={{ color: fuelColor }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold text-ink">{mode.label}</p>
                          <p className="text-[9px] text-ink-faint">
                            {mode.watts}W · {Math.round(mode.dutyCycle * 100)}% duty · {Math.round(mode.watts * mode.dutyCycle * 24)}Wh/day
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-surface-border flex-shrink-0">
          <button onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-ink-muted border border-[var(--color-surface-border)] hover:border-[#c8d4ca] hover:text-ink transition-all cursor-pointer whitespace-nowrap">
            Cancel
          </button>
          <button onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: color }}>
            <i className="ri-save-line" />
            Save to My Profile
          </button>
        </div>
      </div>
    </div>
    </>
  );
}