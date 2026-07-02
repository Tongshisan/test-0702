/**
 * ManualComponentEntry — shown when search returns zero results.
 * Auto-detects component type from user query (300W → solar, 100/50 → MPPT, etc.)
 * Collects identity + core specs only. Configuration (series/parallel, qty,
 * chemistry, mounting) happens in the same config panel as database products.
 */

import { useState, useCallback, useEffect, useMemo } from "react";
import { type ComponentType, TYPE_META } from "./types";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { uid } from "./utils";
import { computeManualSanity, detectTypeFromPrefill } from "./manualEntrySanity";

interface Props {
  query: string;
  onAdd: (result: ComponentResult) => void;
  onCancel: () => void;
  dbProducts?: ComponentResult[];
  prefillData?: Record<string, unknown>;
}

const CATEGORY_FIELDS: Record<ComponentType, Array<{
  key: string;
  label: string;
  unit: string;
  type: "number" | "text" | "select";
  required?: boolean;
  options?: string[];
  placeholder?: string;
}>> = {
  battery: [
    { key: "voltage_v",    label: "Nominal voltage",    unit: "V",  type: "number", required: true, placeholder: "12" },
    { key: "capacity_ah",  label: "Capacity",           unit: "Ah", type: "number", required: true, placeholder: "100" },
    { key: "max_charge_current_a",    label: "Max charge current",    unit: "A", type: "number", placeholder: "50" },
    { key: "max_discharge_current_a", label: "Max discharge current", unit: "A", type: "number", placeholder: "100" },
  ],
  solar: [
    { key: "watt_peak_wp", label: "Watts per panel",   unit: "W",  type: "number", required: true, placeholder: "200" },
    { key: "voc_v",        label: "Voc (open circuit)", unit: "V",  type: "number", placeholder: "24.3" },
    { key: "isc_a",        label: "Isc (short circuit)", unit: "A", type: "number", placeholder: "9.8" },
    { key: "vmp_v",        label: "Vmp (max power)",   unit: "V",  type: "number", placeholder: "20.5" },
    { key: "imp_a",        label: "Imp (max power)",   unit: "A",  type: "number", placeholder: "9.2" },
  ],
  mppt: [
    { key: "mppt_charge_current_a", label: "Max charge current", unit: "A",  type: "number", required: true, placeholder: "40" },
    { key: "max_pv_voltage_v",      label: "Max PV voltage",     unit: "V",  type: "number", placeholder: "100" },
    { key: "max_pv_input_watts",    label: "Max PV input",       unit: "W",  type: "number", placeholder: "600" },
  ],
  inverter: [
    { key: "continuous_watts", label: "Continuous power", unit: "W",  type: "number", required: true, placeholder: "2000" },
    { key: "peak_watts",       label: "Surge / peak",     unit: "W",  type: "number", placeholder: "4000" },
    { key: "voltage_v",        label: "Input voltage",    unit: "V",  type: "number", placeholder: "12" },
    { key: "inverter_type",    label: "Type",             unit: "",   type: "select", options: ["inverter", "inverter_charger", "power_hub"] },
  ],
  dcdc: [
    { key: "output_current_a", label: "Output current",  unit: "A",  type: "number", required: true, placeholder: "40" },
    { key: "smart_alternator_compatible", label: "Smart alternator compatible", unit: "", type: "select", options: ["yes", "no", "unknown"] },
  ],
  ac_charger: [
    { key: "output_current_a", label: "Output current", unit: "A", type: "number", required: true, placeholder: "30" },
    { key: "input_voltage_v", label: "Input voltage", unit: "V", type: "number", placeholder: "240" },
  ],
  monitoring: [
    { key: "voltage_v", label: "Voltage", unit: "V", type: "number", placeholder: "12" },
    { key: "bluetooth", label: "Has Bluetooth", unit: "", type: "select", options: ["yes", "no"] },
  ],
  shore: [],
  integrated: [],
};

const INVERTER_TYPE_LABELS: Record<string, string> = {
  pure_sine: "Pure Sine Wave",
  modified_sine: "Modified Sine Wave",
  inverter_charger: "Inverter / Charger Combo",
};

/** Auto-detect component type from user query */
function detectTypeFromQuery(query: string): ComponentType | null {
  const q = query.toLowerCase();
  // Solar keywords
  if (/\d+\s*w/.test(q) || /panel|solar|pv|watt/i.test(q)) return "solar";
  // Battery keywords
  if (/\d+\s*ah/i.test(q) || /battery|lifepo4|agm|gel|epoch/i.test(q)) return "battery";
  // MPPT keywords
  if (/\d+\/\d+/.test(q) || /mppt|solar.?controller/i.test(q)) return "mppt";
  // DC-DC keywords
  if (/dcdc|dc-dc|alternator|bcdc/i.test(q)) return "dcdc";
  // AC charger keywords
  if (/ac charger|shore charger|mains charger|battery charger|multiplus charger/i.test(q)) return "ac_charger";
  // Inverter keywords
  if (/inverter|sine|multiplus|phoenix/i.test(q)) return "inverter";
  // Monitoring keywords
  if (/monitor|bms|shunt|display|gauge|smart battery|battery protect|battery monitor/i.test(q)) return "monitoring";
  // Shore
  if (/shore|inlet|240v|110v|ac inlet/i.test(q)) return "shore";
  // All-in-one / integrated
  if (/all.in.one|integrated|power station|riv2400/i.test(q)) return "integrated";
  return null;
}

export default function ManualComponentEntry({ query, onAdd, onCancel, dbProducts = [], prefillData }: Props) {
  const detectedType = detectTypeFromQuery(query);
  const [selectedType, setSelectedType] = useState<ComponentType | null>(detectedType);
  const [brand, setBrand] = useState(() => {
    // If prefillData has a brand, use that. Otherwise try to split the query.
    if (prefillData?.brand && typeof prefillData.brand === "string") return prefillData.brand;
    const words = query.trim().split(/\s+/);
    // Only use first word as brand if there are multiple words
    return words.length > 1 ? words[0] : "";
  });
  const [model, setModel] = useState(() => {
    // If prefillData has model_name, use that.
    if (prefillData?.model_name && typeof prefillData.model_name === "string") return prefillData.model_name;
    if (prefillData?.model && typeof prefillData.model === "string") return prefillData.model;
    const words = query.trim().split(/\s+/);
    // Single word (product code like "RBC40D1S-AU") — treat entire query as model
    if (words.length === 1) return words[0];
    // Multiple words: everything after the first word is the model
    return words.slice(1).join(" ");
  });
  const [specs, setSpecs] = useState<Record<string, string>>();
  const [errors, setErrors] = useState<Record<string, string>>();

  // Prefill from photo extraction or other external data
  useEffect(() => {
    if (!prefillData || Object.keys(prefillData).length === 0) return;
    const prefillType = detectTypeFromPrefill(prefillData);
    if (prefillType && ["battery", "solar", "mppt", "inverter", "dcdc", "ac_charger", "monitoring", "integrated"].includes(prefillType)) {
      setSelectedType(prefillType as ComponentType);
    }
    if (prefillData.brand && typeof prefillData.brand === "string") {
      setBrand(prefillData.brand);
    }
    if (prefillData.model_name && typeof prefillData.model_name === "string") {
      setModel(prefillData.model_name);
    } else if (prefillData.model && typeof prefillData.model === "string") {
      setModel(prefillData.model);
    }
    const newSpecs: Record<string, string> = {};
    const specMap: Record<string, string> = {
      voltage_v: "voltage_v",
      capacity_ah: "capacity_ah",
      watt_peak_wp: "watt_peak_wp",
      voc_v: "voc_v",
      isc_a: "isc_a",
      vmp_v: "vmp_v",
      imp_a: "imp_a",
      mppt_charge_current_a: "mppt_charge_current_a",
      max_pv_voltage_v: "max_pv_voltage_v",
      max_pv_input_watts: "max_pv_input_watts",
      continuous_watts: "continuous_watts",
      peak_watts: "peak_watts",
      output_current_a: "output_current_a",
      input_voltage_v: "input_voltage_v",
      inverter_type: "inverter_type",
    };
    for (const [dbKey, formKey] of Object.entries(specMap)) {
      const val = prefillData[dbKey];
      if (val != null) {
        newSpecs[formKey] = String(val);
      }
    }
    setSpecs((prev) => ({ ...prev, ...newSpecs }));
    setErrors({});
  }, [prefillData]);

  // Compute sanity warnings against the database
  const sanityWarnings = useMemo(() => {
    if (!selectedType || dbProducts.length === 0) return [];
    return computeManualSanity(brand, model, selectedType, specs, dbProducts);
  }, [brand, model, selectedType, specs, dbProducts]);

  const brandSuggestion = sanityWarnings.find((w) => w.field === "brand" && w.severity === "info");
  const modelExistsWarning = sanityWarnings.find((w) => w.field === "model" && w.severity === "info");
  const generalWarnings = sanityWarnings.filter((w) => w.severity === "warn");

  // Auto-populate watts from query for solar
  useEffect(() => {
    if (detectedType === "solar") {
      const match = query.match(/(\d+)\s*[wW]/);
      if (match) {
        setSpecs((prev) => ({ ...prev, watt_peak_wp: match[1] }));
      }
    }
    if (detectedType === "battery") {
      const ahMatch = query.match(/(\d+)\s*[aA][hH]/);
      const vMatch = query.match(/(\d+)\s*[vV]/);
      if (ahMatch) setSpecs((prev) => ({ ...prev, capacity_ah: ahMatch[1] }));
      if (vMatch) setSpecs((prev) => ({ ...prev, voltage_v: vMatch[1] }));
    }
    if (detectedType === "mppt") {
      const match = query.match(/(\d+)\/(\d+)/);
      if (match) {
        setSpecs((prev) => ({ ...prev, max_pv_voltage_v: match[1], mppt_charge_current_a: match[2] }));
      }
    }
  }, [detectedType, query]);

  const handleTypeSelect = useCallback((type: ComponentType) => {
    setSelectedType(type);
    setSpecs({});
    setErrors({});
  }, []);

  const handleSpecChange = useCallback((key: string, value: string) => {
    setSpecs((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const validate = useCallback((): boolean => {
    if (!selectedType) return false;
    const newErrors: Record<string, string> = {};
    if (!brand.trim()) newErrors.brand = "Brand is required";
    if (!model.trim()) newErrors.model = "Model is required";
    const fields = CATEGORY_FIELDS[selectedType] ?? [];
    for (const field of fields) {
      if (field.required && !specs[field.key]?.trim()) {
        newErrors[field.key] = `${field.label} is required`;
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [selectedType, brand, model, specs]);

  const handleSubmit = useCallback(() => {
    if (!selectedType || !validate()) return;

    const getNum = (key: string): number | null => {
      const v = specs[key];
      if (!v) return null;
      const n = parseFloat(v);
      return isNaN(n) ? null : n;
    };

    const getBool = (key: string): boolean | null => {
      const v = specs[key];
      if (v === "yes") return true;
      if (v === "no") return false;
      return null;
    };

    // Build capabilities array so config panels can identify the type
    const capabilities: string[] = [];
    if (selectedType === "battery") capabilities.push("battery_storage");
    if (selectedType === "solar") capabilities.push("solar_generation");
    if (selectedType === "mppt") capabilities.push("mppt_charging");
    if (selectedType === "inverter") capabilities.push("ac_inversion");
    if (selectedType === "dcdc") capabilities.push("dc_dc_charging");
    if (selectedType === "ac_charger") capabilities.push("ac_charging");
    if (selectedType === "monitoring") capabilities.push("monitoring");
    if (selectedType === "integrated") capabilities.push("portable_power_station");

    const stub: ComponentResult = {
      id: uid("manual"),
      brand: brand.trim(),
      model_name: model.trim(),
      category: selectedType === "solar" ? "solar_panel" : selectedType === "mppt" ? "mppt_charger" : selectedType === "dcdc" ? "dc_dc_charger" : selectedType === "ac_charger" ? "ac_charger" : selectedType === "monitoring" ? "monitoring" : selectedType === "integrated" ? "integrated_system" : selectedType,
      tier: "community",
      price_aud: null,
      voltage_v: getNum("voltage_v"),
      capacity_ah: getNum("capacity_ah"),
      continuous_watts: getNum("continuous_watts"),
      peak_watts: getNum("peak_watts"),
      max_pv_input_watts: getNum("max_pv_input_watts"),
      mppt_charge_current_a: getNum("mppt_charge_current_a"),
      output_current_a: getNum("output_current_a"),
      chemistry: null,
      warranty_years: null,
      image_url: null,
      notes: `Manually entered by user. Original search: "${query}"`,
      score: 0,
      max_discharge_current_a: getNum("max_discharge_current_a"),
      max_charge_current_a: getNum("max_charge_current_a"),
      voc_v: getNum("voc_v"),
      isc_a: getNum("isc_a"),
      vmp_v: getNum("vmp_v"),
      imp_a: getNum("imp_a"),
      watt_peak_wp: getNum("watt_peak_wp"),
      input_voltage_v: getNum("input_voltage_v"),
      output_voltage_v: null,
      inverter_type: specs.inverter_type ?? null,
      max_pv_voltage_v: getNum("max_pv_voltage_v"),
      battery_voltage_range: null,
      input_voltage_range_v: null,
      dual_battery_support: null,
      smart_alternator_compatible: getBool("smart_alternator_compatible"),
      series_allowed: null,
      max_parallel_strings: null,
      capabilities,
      specs: [],
      ecosystemWarnings: [],
      supported_system_voltages: selectedType === "battery" || selectedType === "inverter" || selectedType === "mppt" || selectedType === "dcdc"
        ? [getNum("voltage_v") ?? 12]
        : null,
    };

    onAdd(stub);
  }, [selectedType, brand, model, specs, query, validate, onAdd]);

  const fields = selectedType ? (CATEGORY_FIELDS[selectedType] ?? []) : [];

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-border-light)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-tools-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Not in database — add manually</span>
        </div>
        <button onClick={onCancel} className="w-6 h-6 flex items-center justify-center rounded cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Info banner */}
        <div className="rounded-lg p-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" }}>
          <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
            Specs you enter here are used for wiring calculations only. We&apos;ll flag this as unverified in your diagram.
          </p>
        </div>

        {/* Auto-detected type hint */}
        {detectedType && !selectedType && (
          <div className="rounded-lg p-2 flex items-center gap-2" style={{ background: `color-mix(in srgb, ${TYPE_META[detectedType].color} 5%, var(--color-surface))`, border: `1px solid color-mix(in srgb, ${TYPE_META[detectedType].color} 15%, var(--color-surface-border))` }}>
            <i className={`${TYPE_META[detectedType].icon} text-xs`} style={{ color: TYPE_META[detectedType].color }} />
            <span className="text-[11px] font-semibold" style={{ color: TYPE_META[detectedType].color }}>
              We detected <strong>{TYPE_META[detectedType].label}</strong> from &quot;{query}&quot;
            </span>
          </div>
        )}

        {/* Component type selector */}
        {!selectedType && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>What type of component?</p>
            <div className="grid grid-cols-2 gap-2">
              {(["battery", "solar", "mppt", "dcdc", "ac_charger", "inverter", "monitoring", "integrated"] as ComponentType[]).map((t) => {
                const meta = TYPE_META[t];
                const isDetected = detectedType === t;
                return (
                  <button
                    key={t}
                    onClick={() => handleTypeSelect(t)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl border cursor-pointer transition-all hover:opacity-80"
                    style={{
                      background: isDetected ? `color-mix(in srgb, ${meta.color} 10%, var(--color-surface))` : `color-mix(in srgb, ${meta.color} 5%, var(--color-surface))`,
                      borderColor: isDetected ? meta.color : `color-mix(in srgb, ${meta.color} 20%, var(--color-surface-border))`,
                      color: meta.color,
                    }}
                  >
                    <i className={`${meta.icon} text-sm`} />
                    <span className="text-xs font-semibold">{meta.label}</span>
                    {isDetected && <i className="ri-sparkling-line text-[10px] ml-auto" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Type selected — show form */}
        {selectedType && (
          <>
            {/* Type badge + change */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${TYPE_META[selectedType].color} 8%, var(--color-surface))` }}>
                  <i className={`${TYPE_META[selectedType].icon} text-xs`} style={{ color: TYPE_META[selectedType].color }} />
                </div>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{TYPE_META[selectedType].label}</span>
              </div>
              <button
                onClick={() => { setSelectedType(null); setSpecs({}); setErrors({}); }}
                className="text-[10px] font-semibold cursor-pointer hover:opacity-70"
                style={{ color: "var(--color-ink-muted)" }}
              >
                Change type
              </button>
            </div>

            {/* Brand + Model */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  Brand <span style={{ color: "var(--color-danger)" }}>*</span>
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => { setBrand(e.target.value); setErrors((p) => { const n = { ...p }; delete n.brand; return n; }); }}
                  placeholder="e.g. Victron, Renogy"
                  className="w-full px-3 py-2 rounded-lg text-sm border outline-none"
                  style={{
                    background: errors.brand ? "color-mix(in srgb, var(--color-danger) 5%, var(--color-card))" : "var(--color-surface-alt)",
                    borderColor: errors.brand ? "color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" : "var(--color-border)",
                    color: "var(--color-ink)",
                  }}
                />
                {errors.brand && <p className="text-[9px] mt-0.5" style={{ color: "var(--color-danger)" }}>{errors.brand}</p>}
                {brandSuggestion && (
                  <button
                    onClick={() => {
                      const suggested = brandSuggestion.message.match(/"([^"]+)"/)?.[1];
                      if (suggested) setBrand(suggested);
                    }}
                    className="mt-1 flex items-center gap-1 text-[10px] font-semibold cursor-pointer hover:opacity-80"
                    style={{ color: "var(--color-learn)" }}
                  >
                    <i className="ri-lightbulb-line text-[9px]" />
                    {brandSuggestion.message}
                  </button>
                )}
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  Model <span style={{ color: "var(--color-danger)" }}>*</span>
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => { setModel(e.target.value); setErrors((p) => { const n = { ...p }; delete n.model; return n; }); }}
                  placeholder="e.g. SmartSolar 100/50"
                  className="w-full px-3 py-2 rounded-lg text-sm border outline-none"
                  style={{
                    background: errors.model ? "color-mix(in srgb, var(--color-danger) 5%, var(--color-card))" : "var(--color-surface-alt)",
                    borderColor: errors.model ? "color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" : "var(--color-border)",
                    color: "var(--color-ink)",
                  }}
                />
                {errors.model && <p className="text-[9px] mt-0.5" style={{ color: "var(--color-danger)" }}>{errors.model}</p>}
                {modelExistsWarning && (
                  <div className="mt-1 flex items-start gap-1 text-[10px]" style={{ color: "var(--color-learn)" }}>
                    <i className="ri-information-line text-[9px] mt-0.5" />
                    <span>{modelExistsWarning.message}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Spec fields */}
            {fields.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                {fields.map((field) => (
                  <div key={field.key}>
                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                      {field.label}
                      {field.unit && <span className="ml-1 font-normal" style={{ color: "var(--color-ink-faint)" }}>({field.unit})</span>}
                      {field.required && <span style={{ color: "var(--color-danger)" }}> *</span>}
                    </label>
                    {field.type === "select" ? (
                      <select
                        value={specs[field.key] ?? ""}
                        onChange={(e) => handleSpecChange(field.key, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-sm border outline-none cursor-pointer"
                        style={{
                          background: errors[field.key] ? "color-mix(in srgb, var(--color-danger) 5%, var(--color-card))" : "var(--color-surface-alt)",
                          borderColor: errors[field.key] ? "color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" : "var(--color-border)",
                          color: "var(--color-ink)",
                        }}
                      >
                        <option value="">Select…</option>
                        {field.options?.map((opt) => (
                          <option key={opt} value={opt}>
                            {field.key === "inverter_type" ? (INVERTER_TYPE_LABELS[opt] ?? opt)
                              : opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        value={specs[field.key] ?? ""}
                        onChange={(e) => handleSpecChange(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        step="any"
                        className="w-full px-3 py-2 rounded-lg text-sm border outline-none"
                        style={{
                          background: errors[field.key] ? "color-mix(in srgb, var(--color-danger) 5%, var(--color-card))" : "var(--color-surface-alt)",
                          borderColor: errors[field.key] ? "color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" : "var(--color-border)",
                          color: "var(--color-ink)",
                        }}
                      />
                    )}
                    {errors[field.key] && <p className="text-[9px] mt-0.5" style={{ color: "var(--color-danger)" }}>{errors[field.key]}</p>}
                  </div>
                ))}
              </div>
            )}

            {/* Unverified badge */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
              <i className="ri-error-warning-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                This component will be marked <strong>unverified</strong> in your diagram. Calculations use your entered specs.
              </p>
            </div>

            {/* Sanity check warnings */}
            {generalWarnings.length > 0 && (
              <div className="space-y-2">
                {generalWarnings.map((w, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 px-3 py-2 rounded-lg"
                    style={{
                      background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))",
                      border: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-border))",
                    }}
                  >
                    <i className="ri-error-warning-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)" }}>{w.message}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={handleSubmit}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: TYPE_META[selectedType].color }}
              >
                <i className="ri-add-line mr-1" />
                Use this {TYPE_META[selectedType].label}
              </button>
              <button
                onClick={onCancel}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}