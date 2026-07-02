import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

export type ProductCategory = "battery" | "inverter" | "solar_panel" | "mppt_charger" | "dc_dc_charger" | "alternator_charger";

export interface ProductFormData {
  brand: string;
  model_name: string;
  category: ProductCategory | "";
  tier: "premium" | "mid" | "budget";
  price_aud: string;
  affiliate_url: string;
  manual_url: string;
  notes: string;
  pros: string;
  status: "approved" | "pending";
  // Battery
  capacity_ah: string;
  voltage_v: string;
  chemistry: string;
  dod_percent: string;
  max_charge_current_a: string;
  max_discharge_current_a: string;
  series_allowed: boolean;
  max_parallel_strings: string;
  bms_included: boolean;
  cycle_life: string;
  weight_kg: string;
  bluetooth_monitoring: boolean;
  // Inverter
  continuous_watts: string;
  peak_watts: string;
  input_voltage_v: string;
  output_voltage_v: string;
  inverter_type: string;
  efficiency_percent: string;
  shore_power_input: boolean;
  power_assist: boolean;
  // Solar panel
  watt_peak_wp: string;
  voc_v: string;
  vmp_v: string;
  isc_a: string;
  imp_a: string;
  panel_type: string;
  panel_efficiency_percent: string;
  dimensions_mm: string;
  has_built_in_controller: "true" | "false" | "";
  // MPPT charger
  max_pv_input_watts: string;
  max_pv_voltage_v: string;
  mppt_charge_current_a: string;
  battery_voltage_range: string;
  mppt_algorithm: string;
  // DC-DC / Alternator charger
  input_voltage_range_v: string;
  output_current_a: string;
  dual_battery_support: boolean;
  smart_alternator_compatible: boolean;
  charger_type: string;
  warranty_years: string;
  cycle_life_min: string;
}

const EMPTY_FORM: ProductFormData = {
  brand: "", model_name: "", category: "", tier: "mid",
  price_aud: "", affiliate_url: "", manual_url: "", notes: "", pros: "", status: "approved",
  capacity_ah: "", voltage_v: "", chemistry: "LiFePO4", dod_percent: "", max_charge_current_a: "",
  max_discharge_current_a: "", bms_included: false, cycle_life: "", weight_kg: "", bluetooth_monitoring: false,
  series_allowed: true, max_parallel_strings: "",
  continuous_watts: "", peak_watts: "", input_voltage_v: "", output_voltage_v: "240", inverter_type: "pure-sine",
  efficiency_percent: "", shore_power_input: false, power_assist: false,
  watt_peak_wp: "", voc_v: "", vmp_v: "", isc_a: "", imp_a: "", panel_type: "Mono",
  panel_efficiency_percent: "", dimensions_mm: "", has_built_in_controller: "",
  max_pv_input_watts: "", max_pv_voltage_v: "", mppt_charge_current_a: "", battery_voltage_range: "", mppt_algorithm: "",
  input_voltage_range_v: "", output_current_a: "", dual_battery_support: false,
  smart_alternator_compatible: false, charger_type: "",
  warranty_years: "", cycle_life_min: "",
};

interface ValidationResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
  suggestions: string[];
  confidence: "high" | "medium" | "low";
  summary: string;
  knownProduct: boolean;
  knownProductNotes: string | null;
}

interface Props {
  initial?: Partial<ProductFormData> & { id?: string };
  onSaved: () => void;
  onCancel: () => void;
  notifyUrl: string;
  adminEmail: string;
}

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  battery: "Battery",
  inverter: "Inverter",
  solar_panel: "Solar Panel",
  mppt_charger: "MPPT Charger",
  dc_dc_charger: "DC-DC Charger",
  alternator_charger: "Alternator Charger",
};

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-white/50 mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-[10px] text-white/25 mt-1">{hint}</p>}
    </div>
  );
}

function Input({ value, onChange, type = "text", placeholder }: {
  value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors"
    />
  );
}

function Select({ value, onChange, options }: {
  value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] transition-colors cursor-pointer"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer">
      <div
        onClick={() => onChange(!checked)}
        className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${checked ? "bg-[var(--color-build)]" : "bg-white/10"}`}
      >
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${checked ? "left-4" : "left-0.5"}`} />
      </div>
      <span className="text-sm text-[var(--color-ink-muted)]">{label}</span>
    </label>
  );
}

// ── AI Validation Panel ───────────────────────────────────────────────────────
function ValidationPanel({ result, loading }: { result: ValidationResult | null; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)]">
        <div className="w-4 h-4 border border-[var(--color-build)]/30 border-t-[var(--color-build)] rounded-full animate-spin flex-shrink-0" />
        <p className="text-xs text-[var(--color-ink-muted)]">Running AI spec validation...</p>
      </div>
    );
  }

  if (!result) return null;

  const hasErrors = result.errors.length > 0;
  const hasWarnings = result.warnings.length > 0;
  const borderColor = hasErrors ? "#f43f5e" : hasWarnings ? "#f59e0b" : "#22c55e";
  const bgColor = hasErrors ? "#f43f5e08" : hasWarnings ? "#f59e0b08" : "#22c55e08";
  const icon = hasErrors ? "ri-error-warning-fill" : hasWarnings ? "ri-alert-line" : "ri-checkbox-circle-fill";
  const iconColor = hasErrors ? "#f43f5e" : hasWarnings ? "#f59e0b" : "#22c55e";
  const label = hasErrors ? "Validation failed" : hasWarnings ? "Warnings found" : "Looks good";

  return (
    <div
      className="rounded-xl border p-4 space-y-3"
      style={{ borderColor: `${borderColor}30`, backgroundColor: bgColor }}
    >
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className={`${icon} text-sm`} style={{ color: iconColor }} />
        </div>
        <p className="text-xs font-bold" style={{ color: iconColor }}>{label}</p>
        <span className="text-[9px] text-[var(--color-ink-faint)] ml-auto">
          {result.confidence === "high" ? "Known product" : result.confidence === "medium" ? "Partial match" : "Unknown product"}
        </span>
      </div>

      <p className="text-xs text-white/50 leading-relaxed">{result.summary}</p>

      {/* Known product notes */}
      {result.knownProduct && result.knownProductNotes && (
        <div className="flex items-start gap-2 bg-white/4 rounded-lg px-3 py-2">
          <i className="ri-information-line text-[#38bdf8] text-xs flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-white/50 leading-relaxed">{result.knownProductNotes}</p>
        </div>
      )}

      {/* Errors */}
      {result.errors.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] font-black text-[#f43f5e]/60 uppercase tracking-widest">Errors — must fix</p>
          {result.errors.map((e, i) => (
            <div key={i} className="flex items-start gap-2">
              <i className="ri-close-circle-line text-[#f43f5e] text-xs flex-shrink-0 mt-0.5" />
              <p className="text-xs text-[#f43f5e]/80 leading-relaxed">{e}</p>
            </div>
          ))}
        </div>
      )}

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] font-black text-[#f59e0b]/60 uppercase tracking-widest">Warnings — review</p>
          {result.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <i className="ri-alert-line text-[#f59e0b] text-xs flex-shrink-0 mt-0.5" />
              <p className="text-xs text-[#f59e0b]/80 leading-relaxed">{w}</p>
            </div>
          ))}
        </div>
      )}

      {/* Suggestions */}
      {result.suggestions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] font-black text-white/25 uppercase tracking-widest">Suggestions</p>
          {result.suggestions.map((s, i) => (
            <div key={i} className="flex items-start gap-2">
              <i className="ri-lightbulb-line text-white/30 text-xs flex-shrink-0 mt-0.5" />
              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{s}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductForm({ initial, onSaved, onCancel, notifyUrl, adminEmail }: Props) {
  const { showToast } = useToast();
  const [form, setForm] = useState<ProductFormData>({ ...EMPTY_FORM, ...initial });
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);

  const set = (key: keyof ProductFormData, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const numOrNull = (v: string) => v.trim() === "" ? null : parseFloat(v);
  const intOrNull = (v: string) => v.trim() === "" ? null : parseInt(v);

  // Build product data object for validation
  const buildProductData = useCallback(() => {
    const f = form;
    return {
      brand: f.brand.trim(),
      model_name: f.model_name.trim(),
      category: f.category,
      tier: f.tier,
      // Battery
      ...(f.category === "battery" && {
        capacity_ah: numOrNull(f.capacity_ah),
        voltage_v: intOrNull(f.voltage_v),
        chemistry: f.chemistry,
        dod_percent: numOrNull(f.dod_percent),
        max_charge_current_a: numOrNull(f.max_charge_current_a),
        max_discharge_current_a: numOrNull(f.max_discharge_current_a),
        bms_included: f.bms_included,
        cycle_life: f.cycle_life || null,
        weight_kg: numOrNull(f.weight_kg),
        bluetooth_monitoring: f.bluetooth_monitoring,
        series_allowed: f.series_allowed,
      }),
      // Inverter
      ...(f.category === "inverter" && {
        continuous_watts: intOrNull(f.continuous_watts),
        peak_watts: intOrNull(f.peak_watts),
        input_voltage_v: intOrNull(f.input_voltage_v),
        output_voltage_v: intOrNull(f.output_voltage_v),
        inverter_type: f.inverter_type,
        efficiency_percent: numOrNull(f.efficiency_percent),
        shore_power_input: f.shore_power_input,
        power_assist: f.power_assist,
      }),
      // Solar panel
      ...(f.category === "solar_panel" && {
        watt_peak_wp: intOrNull(f.watt_peak_wp),
        voc_v: numOrNull(f.voc_v),
        vmp_v: numOrNull(f.vmp_v),
        isc_a: numOrNull(f.isc_a),
        imp_a: numOrNull(f.imp_a),
        panel_type: f.panel_type,
        panel_efficiency_percent: numOrNull(f.panel_efficiency_percent),
      }),
      // MPPT
      ...(f.category === "mppt_charger" && {
        max_pv_input_watts: intOrNull(f.max_pv_input_watts),
        max_pv_voltage_v: numOrNull(f.max_pv_voltage_v),
        mppt_charge_current_a: numOrNull(f.mppt_charge_current_a),
        battery_voltage_range: f.battery_voltage_range || null,
      }),
      // DC-DC / Alternator
      ...((f.category === "dc_dc_charger" || f.category === "alternator_charger") && {
        input_voltage_range_v: f.input_voltage_range_v || null,
        output_current_a: numOrNull(f.output_current_a),
        dual_battery_support: f.dual_battery_support,
        smart_alternator_compatible: f.smart_alternator_compatible,
      }),
    };
  }, [form]);

  const runValidation = useCallback(async () => {
    if (!form.category || !form.brand.trim() || !form.model_name.trim()) {
      showToast("Fill in brand, model, and category before validating", "error");
      return;
    }
    setValidating(true);
    setValidationResult(null);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ mode: "product-validate", query: "validate", productData: buildProductData() }),
      });
      const data = await res.json();
      setValidationResult(data);
    } catch {
      showToast("Validation request failed", "error");
    } finally {
      setValidating(false);
    }
  }, [form, buildProductData, showToast]);

  const handleSave = async () => {
    if (!form.brand.trim() || !form.model_name.trim() || !form.category) {
      showToast("Brand, model name, and category are required", "error");
      return;
    }
    setSaving(true);

    const payload = {
      brand: form.brand.trim(),
      model_name: form.model_name.trim(),
      category: form.category,
      tier: form.tier,
      price_aud: numOrNull(form.price_aud),
      affiliate_url: form.affiliate_url.trim() || null,
      manual_url: form.manual_url.trim() || null,
      notes: form.notes.trim() || null,
      pros: form.pros.split(",").map((p) => p.trim()).filter(Boolean),
      status: form.status,
      capacity_ah: numOrNull(form.capacity_ah),
      voltage_v: intOrNull(form.voltage_v),
      chemistry: form.chemistry || null,
      dod_percent: numOrNull(form.dod_percent),
      max_charge_current_a: numOrNull(form.max_charge_current_a),
      max_discharge_current_a: numOrNull(form.max_discharge_current_a),
      max_continuous_discharge_a: numOrNull(form.max_discharge_current_a),
      series_allowed: form.series_allowed,
      max_parallel_strings: intOrNull(form.max_parallel_strings),
      bms_included: form.bms_included,
      cycle_life: form.cycle_life.trim() || null,
      weight_kg: numOrNull(form.weight_kg),
      bluetooth_monitoring: form.bluetooth_monitoring,
      continuous_watts: intOrNull(form.continuous_watts),
      peak_watts: intOrNull(form.peak_watts),
      input_voltage_v: intOrNull(form.input_voltage_v),
      output_voltage_v: intOrNull(form.output_voltage_v),
      inverter_type: form.inverter_type || null,
      efficiency_percent: numOrNull(form.efficiency_percent),
      shore_power_input: form.shore_power_input,
      power_assist: form.power_assist,
      watt_peak_wp: intOrNull(form.watt_peak_wp),
      voc_v: numOrNull(form.voc_v),
      vmp_v: numOrNull(form.vmp_v),
      isc_a: numOrNull(form.isc_a),
      imp_a: numOrNull(form.imp_a),
      panel_type: form.panel_type || null,
      panel_efficiency_percent: numOrNull(form.panel_efficiency_percent),
      dimensions_mm: form.dimensions_mm.trim() || null,
      has_built_in_controller: form.has_built_in_controller === "true" ? true : form.has_built_in_controller === "false" ? false : null,
      max_pv_input_watts: intOrNull(form.max_pv_input_watts),
      max_pv_voltage_v: numOrNull(form.max_pv_voltage_v),
      mppt_charge_current_a: numOrNull(form.mppt_charge_current_a),
      battery_voltage_range: form.battery_voltage_range.trim() || null,
      mppt_algorithm: form.mppt_algorithm.trim() || null,
      input_voltage_range_v: form.input_voltage_range_v.trim() || null,
      output_current_a: numOrNull(form.output_current_a),
      dual_battery_support: form.dual_battery_support,
      smart_alternator_compatible: form.smart_alternator_compatible,
      charger_type: form.charger_type.trim() || null,
      warranty_years: intOrNull(form.warranty_years),
      cycle_life_min: intOrNull(form.cycle_life_min),
      updated_at: new Date().toISOString(),
    };

    let savedId: string | null = null;
    let error = null;

    if (initial?.id) {
      const res = await supabase.from("products").update(payload).eq("id", initial.id);
      error = res.error;
      savedId = initial.id;
    } else {
      const res = await supabase.from("products").insert(payload).select("id").maybeSingle();
      error = res.error;
      savedId = res.data?.id ?? null;
    }

    if (error) {
      showToast(`Save failed: ${error.message}`, "error");
      setSaving(false);
      return;
    }

    if (savedId) {
      try {
        await fetch(notifyUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "user_event",
            record: {
              id: savedId,
              event_type: "product_added",
              message: `Product added: ${form.brand} ${form.model_name} (${form.category})`,
              product_name: form.model_name,
              brand: form.brand,
              category: form.category,
              user_email: adminEmail,
            },
          }),
        });
      } catch {
        // Non-blocking
      }
    }

    showToast(initial?.id ? "Product updated" : "Product added", "success");
    setSaving(false);
    onSaved();
  };

  const cat = form.category as ProductCategory | "";
  const showBattery = cat === "battery";
  const showInverter = cat === "inverter";
  const showPanel = cat === "solar_panel";
  const showMppt = cat === "mppt_charger";
  const showCharger = cat === "dc_dc_charger" || cat === "alternator_charger";

  return (
    <div className="space-y-6">
      {/* Core fields */}
      <div>
        <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">Core Details</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Brand *">
            <Input value={form.brand} onChange={(v) => set("brand", v)} placeholder="e.g. Victron Energy" />
          </Field>
          <Field label="Model Name *">
            <Input value={form.model_name} onChange={(v) => set("model_name", v)} placeholder="e.g. Phoenix 12/1200" />
          </Field>
          <Field label="Category *">
            <Select
              value={form.category}
              onChange={(v) => { set("category", v); setValidationResult(null); }}
              options={[
                { value: "", label: "Select category..." },
                ...Object.entries(CATEGORY_LABELS).map(([v, l]) => ({ value: v, label: l })),
              ]}
            />
          </Field>
          <Field label="Tier">
            <Select
              value={form.tier}
              onChange={(v) => set("tier", v)}
              options={[
                { value: "premium", label: "Premium" },
                { value: "mid", label: "Mid-Range" },
                { value: "budget", label: "Budget" },
              ]}
            />
          </Field>
          <Field label="Price (AUD)" hint="Approximate retail price">
            <Input value={form.price_aud} onChange={(v) => set("price_aud", v)} type="number" placeholder="e.g. 350" />
          </Field>
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(v) => set("status", v)}
              options={[
                { value: "approved", label: "Approved (live)" },
                { value: "pending", label: "Pending review" },
              ]}
            />
          </Field>
          <Field label="Affiliate / Buy URL" hint="Optional link to purchase">
            <Input value={form.affiliate_url} onChange={(v) => set("affiliate_url", v)} placeholder="https://..." />
          </Field>
          <Field label="Manual URL" hint="Link to manufacturer PDF manual">
            <Input value={form.manual_url} onChange={(v) => set("manual_url", v)} placeholder="https://...manual.pdf" />
          </Field>
          <Field label="Warranty (years)">
            <Input value={form.warranty_years} onChange={(v) => set("warranty_years", v)} type="number" placeholder="5" />
          </Field>
          <Field label="Cycle Life Min" hint="Lower bound e.g. 3000 (batteries only)">
            <Input value={form.cycle_life_min} onChange={(v) => set("cycle_life_min", v)} type="number" placeholder="3000" />
          </Field>
          <Field label="Pros" hint="Comma-separated, e.g. Built-in BMS, Bluetooth, 10yr warranty">
            <Input value={form.pros} onChange={(v) => set("pros", v)} placeholder="Built-in BMS, Bluetooth" />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Notes / Description">
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Brief description of this product..."
              rows={2}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors resize-none"
            />
          </Field>
        </div>
      </div>

      {/* Battery fields */}
      {showBattery && (
        <div>
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">Battery Specs</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Capacity (Ah)">
              <Input value={form.capacity_ah} onChange={(v) => set("capacity_ah", v)} type="number" placeholder="100" />
            </Field>
            <Field label="Voltage (V)">
              <Select value={form.voltage_v} onChange={(v) => set("voltage_v", v)} options={[
                { value: "", label: "Select..." },
                { value: "12", label: "12V" },
                { value: "24", label: "24V" },

              ]} />
            </Field>
            <Field label="Chemistry">
              <Select value={form.chemistry} onChange={(v) => set("chemistry", v)} options={[
                { value: "LiFePO4", label: "LiFePO4 Lithium" },
                { value: "AGM", label: "AGM Lead-Acid" },
                { value: "Gel", label: "Gel Lead-Acid" },
                { value: "Lithium NMC", label: "Lithium NMC" },
              ]} />
            </Field>
            <Field label="DoD %" hint="Usable depth of discharge">
              <Input value={form.dod_percent} onChange={(v) => set("dod_percent", v)} type="number" placeholder="80" />
            </Field>
            <Field label="Max Charge Current (A)">
              <Input value={form.max_charge_current_a} onChange={(v) => set("max_charge_current_a", v)} type="number" placeholder="50" />
            </Field>
            <Field label="Max Continuous Discharge (A)">
              <Input value={form.max_discharge_current_a} onChange={(v) => set("max_discharge_current_a", v)} type="number" placeholder="100" />
            </Field>
            <Field label="Max Parallel Strings" hint="Leave blank if unrestricted">
              <Input value={form.max_parallel_strings} onChange={(v) => set("max_parallel_strings", v)} type="number" placeholder="4" />
            </Field>
            <Field label="Cycle Life" hint="e.g. 3000-5000">
              <Input value={form.cycle_life} onChange={(v) => set("cycle_life", v)} placeholder="3000-5000" />
            </Field>
            <Field label="Weight (kg)">
              <Input value={form.weight_kg} onChange={(v) => set("weight_kg", v)} type="number" placeholder="12.7" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 mt-4">
            <Toggle label="BMS Included" checked={form.bms_included} onChange={(v) => set("bms_included", v)} />
            <Toggle label="Bluetooth Monitoring" checked={form.bluetooth_monitoring} onChange={(v) => set("bluetooth_monitoring", v)} />
            <Toggle label="Series Connection Allowed" checked={form.series_allowed} onChange={(v) => set("series_allowed", v)} />
          </div>
        </div>
      )}

      {/* Inverter fields */}
      {showInverter && (
        <div>
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">Inverter Specs</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Continuous Watts">
              <Input value={form.continuous_watts} onChange={(v) => set("continuous_watts", v)} type="number" placeholder="1000" />
            </Field>
            <Field label="Peak / Surge Watts">
              <Input value={form.peak_watts} onChange={(v) => set("peak_watts", v)} type="number" placeholder="2000" />
            </Field>
            <Field label="Input Voltage (V)">
              <Select value={form.input_voltage_v} onChange={(v) => set("input_voltage_v", v)} options={[
                { value: "", label: "Select..." },
                { value: "12", label: "12V" },
                { value: "24", label: "24V" },

              ]} />
            </Field>
            <Field label="Output Voltage (V)">
              <Input value={form.output_voltage_v} onChange={(v) => set("output_voltage_v", v)} type="number" placeholder="240" />
            </Field>
            <Field label="Inverter Type">
              <Select value={form.inverter_type} onChange={(v) => set("inverter_type", v)} options={[
                { value: "pure-sine", label: "Pure Sine Wave" },
                { value: "inverter-charger", label: "Inverter-Charger" },
                { value: "modified-sine", label: "Modified Sine Wave" },
                { value: "hybrid", label: "Hybrid / Grid-Tie" },
              ]} />
            </Field>
            <Field label="Efficiency %">
              <Input value={form.efficiency_percent} onChange={(v) => set("efficiency_percent", v)} type="number" placeholder="93" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 mt-4">
            <Toggle label="Shore Power Input" checked={form.shore_power_input} onChange={(v) => set("shore_power_input", v)} />
            <Toggle label="PowerAssist" checked={form.power_assist} onChange={(v) => set("power_assist", v)} />
          </div>
        </div>
      )}

      {/* Solar panel fields */}
      {showPanel && (
        <div>
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">Solar Panel Specs</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Watt Peak (Wp)">
              <Input value={form.watt_peak_wp} onChange={(v) => set("watt_peak_wp", v)} type="number" placeholder="400" />
            </Field>
            <Field label="Panel Type">
              <Select value={form.panel_type} onChange={(v) => set("panel_type", v)} options={[
                { value: "Mono", label: "Monocrystalline" },
                { value: "Poly", label: "Polycrystalline" },
                { value: "Flexible", label: "Flexible" },
                { value: "Bifacial", label: "Bifacial" },
                { value: "PERC", label: "PERC" },
                { value: "Portable", label: "Portable (foldable, with/without controller)" },
                { value: "Suitcase", label: "Suitcase (briefcase style)" },
                { value: "Folding", label: "Folding (MC4 output, no controller)" },
              ]} />
            </Field>
            <Field label="Panel Efficiency %">
              <Input value={form.panel_efficiency_percent} onChange={(v) => set("panel_efficiency_percent", v)} type="number" placeholder="21.5" />
            </Field>
            <Field label="Voc (V)" hint="Open circuit voltage">
              <Input value={form.voc_v} onChange={(v) => set("voc_v", v)} type="number" placeholder="48.5" />
            </Field>
            <Field label="Vmp (V)" hint="Max power voltage">
              <Input value={form.vmp_v} onChange={(v) => set("vmp_v", v)} type="number" placeholder="40.2" />
            </Field>
            <Field label="Isc (A)" hint="Short circuit current">
              <Input value={form.isc_a} onChange={(v) => set("isc_a", v)} type="number" placeholder="10.5" />
            </Field>
            <Field label="Imp (A)" hint="Max power current">
              <Input value={form.imp_a} onChange={(v) => set("imp_a", v)} type="number" placeholder="9.95" />
            </Field>
            <Field label="Dimensions (mm)">
              <Input value={form.dimensions_mm} onChange={(v) => set("dimensions_mm", v)} placeholder="1755 x 1038 x 35" />
            </Field>
            <Field label="Weight (kg)">
              <Input value={form.weight_kg} onChange={(v) => set("weight_kg", v)} type="number" placeholder="20.5" />
            </Field>
            <Field label="Built-in Controller?">
              <Select
                value={form.has_built_in_controller}
                onChange={(v) => set("has_built_in_controller", v)}
                options={[
                  { value: "", label: "Unknown / N/A" },
                  { value: "true", label: "Yes — has built-in PWM/MPPT controller" },
                  { value: "false", label: "No — bare panel, needs external MPPT" },
                ]}
              />
            </Field>
          </div>
        </div>
      )}

      {/* MPPT charger fields */}
      {showMppt && (
        <div>
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">MPPT Charger Specs</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Max PV Input (W)">
              <Input value={form.max_pv_input_watts} onChange={(v) => set("max_pv_input_watts", v)} type="number" placeholder="800" />
            </Field>
            <Field label="Max PV Voltage (V)">
              <Input value={form.max_pv_voltage_v} onChange={(v) => set("max_pv_voltage_v", v)} type="number" placeholder="150" />
            </Field>
            <Field label="Max Charge Current (A)">
              <Input value={form.mppt_charge_current_a} onChange={(v) => set("mppt_charge_current_a", v)} type="number" placeholder="40" />
            </Field>
            <Field label="Battery Voltage Range">
              <Input value={form.battery_voltage_range} onChange={(v) => set("battery_voltage_range", v)} placeholder="12/24V auto" />
            </Field>
            <Field label="MPPT Algorithm">
              <Input value={form.mppt_algorithm} onChange={(v) => set("mppt_algorithm", v)} placeholder="e.g. True MPPT" />
            </Field>
          </div>
        </div>
      )}

      {/* DC-DC / Alternator charger fields */}
      {showCharger && (
        <div>
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">
            {cat === "dc_dc_charger" ? "DC-DC Charger" : "Alternator Charger"} Specs
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Input Voltage Range (V)" hint="e.g. 9-32V">
              <Input value={form.input_voltage_range_v} onChange={(v) => set("input_voltage_range_v", v)} placeholder="9-32V" />
            </Field>
            <Field label="Output Current (A)">
              <Input value={form.output_current_a} onChange={(v) => set("output_current_a", v)} type="number" placeholder="40" />
            </Field>
            <Field label="Charger Type">
              <Input value={form.charger_type} onChange={(v) => set("charger_type", v)} placeholder="e.g. DC-DC MPPT" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 mt-4">
            <Toggle label="Dual Battery Support" checked={form.dual_battery_support} onChange={(v) => set("dual_battery_support", v)} />
            <Toggle label="Smart Alternator Compatible" checked={form.smart_alternator_compatible} onChange={(v) => set("smart_alternator_compatible", v)} />
          </div>
        </div>
      )}

      {/* AI Validation section */}
      {form.category && (
        <div className="border-t border-[var(--color-border)] pt-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">AI Spec Validation</p>
              <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5">Claude checks specs for errors, inconsistencies, and known product mismatches</p>
            </div>
            <button
              onClick={runValidation}
              disabled={validating || !form.brand.trim() || !form.model_name.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-build)]/15 hover:bg-[var(--color-build)]/25 border border-[var(--color-build)]/25 text-[var(--color-build)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {validating ? (
                <div className="w-3 h-3 border border-[var(--color-build)]/30 border-t-[var(--color-build)] rounded-full animate-spin" />
              ) : (
                <i className="ri-robot-2-line text-xs" />
              )}
              {validating ? "Validating..." : "Validate Specs"}
            </button>
          </div>
          <ValidationPanel result={validationResult} loading={validating} />
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-4 border-t border-[var(--color-border)]">
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-white/50 hover:text-white hover:border-white/20 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap hover:opacity-90"
          style={{ background: "var(--color-build)" }}
        >
          {saving ? (
            <>
              <div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <i className="ri-save-3-line" />
              {initial?.id ? "Update Product" : "Add Product"}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
