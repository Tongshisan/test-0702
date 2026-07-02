/**
 * LogDeviceDrawer — Conversational device logging experience
 *
 * Replaces the old form modal with a smart, step-by-step assistant.
 * Feels like talking to an expert, not filling out a form.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import LoginModal from "@/components/feature/LoginModal";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categoryId: string;
  categoryLabel: string;
  systemId: string;
  onSaved: () => void;
}

// ── Category metadata ─────────────────────────────────────────────────────────
const CATEGORY_META: Record<string, {
  icon: string;
  color: string;
  tagline: string;
  popularBrands: string[];
  specFields: SpecField[];
  deviceType: string;
}> = {
  power_storage: {
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    tagline: "The heart of your system — let's log your battery bank.",
    popularBrands: ["Battle Born", "Victron", "Renogy", "Epoch", "SOK", "Ampere Time", "LiTime"],
    deviceType: "battery",
    specFields: [
      { key: "ah", label: "Capacity", unit: "Ah", type: "number", placeholder: "100", hint: "Per battery — we'll multiply by quantity" },
      { key: "voltage", label: "Voltage", unit: "V", type: "chips", options: ["12", "24", "48"] },
      { key: "chemistry", label: "Chemistry", type: "chips", options: ["LiFePO4", "AGM", "Gel", "Flooded"] },
      { key: "qty", label: "How many batteries?", type: "stepper", defaultValue: "1" },
    ],
  },
  power_generation: {
    icon: "ri-sun-line",
    color: "var(--color-warning)",
    tagline: "Log your solar panels — we'll check if they cover your loads.",
    popularBrands: ["Renogy", "Rich Solar", "Victron", "SunPower", "Newpowa", "HQST"],
    deviceType: "solar_panel",
    specFields: [
      { key: "watts", label: "Panel wattage", unit: "W", type: "number", placeholder: "200", hint: "Per panel" },
      { key: "voc", label: "Open circuit voltage (Voc)", unit: "V", type: "number", placeholder: "24.3", hint: "On the panel label — critical for MPPT sizing" },
      { key: "qty", label: "How many panels?", type: "stepper", defaultValue: "2" },
    ],
  },
  solar_charging: {
    icon: "ri-cpu-line",
    color: "var(--color-warning)",
    tagline: "Your MPPT is the brain of your solar system.",
    popularBrands: ["Victron", "Renogy", "EPever", "Morningstar", "Outback"],
    deviceType: "standalone_mppt",
    specFields: [
      { key: "maxPvV", label: "Max PV input voltage", unit: "V", type: "number", placeholder: "100", hint: "From the spec sheet — must exceed your panel Voc" },
      { key: "maxChargeA", label: "Max charge current", unit: "A", type: "number", placeholder: "50", hint: "e.g. 50A for a 100/50 MPPT" },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  dc_charging: {
    icon: "ri-car-line",
    color: "#38bdf8",
    tagline: "Charges your battery from your vehicle's alternator.",
    popularBrands: ["Redarc", "Victron", "Renogy", "Sterling", "CTEK"],
    deviceType: "standalone_dcdc",
    specFields: [
      { key: "outputA", label: "Output current", unit: "A", type: "number", placeholder: "25", hint: "e.g. 25A for a BCDC1225" },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  ac_charging: {
    icon: "ri-plug-2-line",
    color: "#8b5cf6",
    tagline: "Charges from shore power or a generator.",
    popularBrands: ["Victron", "NOCO", "CTEK", "Renogy", "Xantrex"],
    deviceType: "standalone_ac_charger",
    specFields: [
      { key: "chargeA", label: "Charge current", unit: "A", type: "number", placeholder: "30", hint: "Higher = faster charging from shore power" },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  power_conversion: {
    icon: "ri-flashlight-line",
    color: "var(--color-warning)",
    tagline: "Converts DC battery power to AC for appliances.",
    popularBrands: ["Victron", "Renogy", "Xantrex", "Aims", "Giandel"],
    deviceType: "standalone_inverter",
    specFields: [
      { key: "watts", label: "Continuous wattage", unit: "W", type: "number", placeholder: "2000", hint: "Continuous rating — not peak" },
      { key: "type", label: "Type", type: "chips", options: ["Inverter", "Inverter/Charger", "All-in-One"] },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  power_distribution: {
    icon: "ri-node-tree",
    color: "#6b7280",
    tagline: "Fuses, busbars, and breakers — the nervous system.",
    popularBrands: ["Blue Sea", "Victron", "Bussman", "Littelfuse", "Wago"],
    deviceType: "fuse_block",
    specFields: [
      { key: "type", label: "Component type", type: "chips", options: ["Fuse Block", "Busbar", "Breaker", "Isolator", "Shunt"] },
      { key: "rating", label: "Rating", type: "text", placeholder: "e.g. 150A / 6 circuits" },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  monitoring: {
    icon: "ri-dashboard-3-line",
    color: "#8b5cf6",
    tagline: "Know your state of charge at a glance.",
    popularBrands: ["Victron", "Renogy", "Simarine", "Balmar", "Xantrex"],
    deviceType: "battery_monitor",
    specFields: [
      { key: "type", label: "Monitor type", type: "chips", options: ["Battery Monitor", "Smart Shunt", "BMS Display", "Auto-start Controller"] },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  safety_protection: {
    icon: "ri-shield-check-line",
    color: "var(--color-danger)",
    tagline: "Protect your system and your rig.",
    popularBrands: ["Victron", "Blue Sea", "Littelfuse", "Tyco"],
    deviceType: "lvd",
    specFields: [
      { key: "type", label: "Device type", type: "chips", options: ["LVD", "Temperature Sensor", "Battery Heater", "Grounding Kit"] },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
  automation: {
    icon: "ri-robot-2-line",
    color: "#6366f1",
    tagline: "Smart control for your off-grid system.",
    popularBrands: ["Victron", "Wakespeed", "Balmar", "Xantrex"],
    deviceType: "auto_start_controller",
    specFields: [
      { key: "type", label: "Device type", type: "chips", options: ["Auto-start Controller", "Generator Trigger", "Smart Relay", "Remote Monitor"] },
      { key: "qty", label: "Quantity", type: "stepper", defaultValue: "1" },
    ],
  },
};

interface SpecField {
  key: string;
  label: string;
  unit?: string;
  type: "number" | "text" | "chips" | "stepper";
  options?: string[];
  placeholder?: string;
  hint?: string;
  defaultValue?: string;
}

// ── Step types ────────────────────────────────────────────────────────────────
type Step = "brand" | "model" | "specs" | "confirm";

// ── Chip selector ─────────────────────────────────────────────────────────────
function ChipSelector({ options, value, onChange, color }: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  color: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
            style={active
              ? { background: color, color: "#fff" }
              : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
            }
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

// ── Stepper ───────────────────────────────────────────────────────────────────
function Stepper({ value, onChange, color }: { value: number; onChange: (v: number) => void; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => onChange(Math.max(1, value - 1))}
        className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer transition-all font-bold text-lg"
        style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#faf8f4" }}
      >
        −
      </button>
      <span className="text-2xl font-extrabold w-10 text-center" style={{ color: "var(--color-ink)" }}>{value}</span>
      <button
        onClick={() => onChange(value + 1)}
        className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer transition-all font-bold text-lg"
        style={{ borderColor: color, color, background: `${color}10` }}
      >
        +
      </button>
    </div>
  );
}

// ── Main Drawer ───────────────────────────────────────────────────────────────
export default function LogDeviceDrawer({
  isOpen, onClose, categoryId, categoryLabel, systemId, onSaved,
}: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const meta = CATEGORY_META[categoryId];
  const color = meta?.color ?? "#a0a89e";

  const [step, setStep] = useState<Step>("brand");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [specs, setSpecs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showBrandSuggestions, setShowBrandSuggestions] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const brandInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setStep("brand");
      setBrand("");
      setModel("");
      setSpecs({});
      setSaving(false);
      setTimeout(() => brandInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Auto-focus model input when step changes
  useEffect(() => {
    if (step === "model") {
      setTimeout(() => modelInputRef.current?.focus(), 100);
    }
  }, [step]);

  const handleSpecChange = useCallback((key: string, val: string) => {
    setSpecs((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!user) { setLoginOpen(true); return; }
    setSaving(true);
    try {
      const specObj: Record<string, string | number> = {};
      meta?.specFields?.forEach((f) => {
        if (f.key !== "qty" && specs[f.key]) {
          const numVal = parseFloat(specs[f.key]);
          specObj[f.key] = isNaN(numVal) ? specs[f.key] : numVal;
        }
      });

      const qty = parseInt(specs.qty || "1", 10) || 1;

      const { error } = await supabase.from("system_devices").insert({
        setup_id: systemId,
        user_id: user.id,
        type: meta?.deviceType ?? "battery",
        brand: brand.trim(),
        model: model.trim(),
        qty,
        primary_category: categoryId,
        specs: specObj,
        status: "active",
      });

      if (error) throw error;
      showToast(`${brand} ${model} logged`, "success");
      onSaved();
      onClose();
    } catch {
      showToast("Failed to save device", "error");
    } finally {
      setSaving(false);
    }
  }, [user, brand, model, specs, meta, categoryId, systemId, showToast, onSaved, onClose]);

  const handleLoginSuccess = useCallback(() => {
    setLoginOpen(false);
    setTimeout(() => handleSave(), 200);
  }, [handleSave]);

  if (!isOpen) return null;

  const qty = parseInt(specs.qty || "1", 10) || 1;
  const filteredBrands = meta?.popularBrands?.filter((b) =>
    brand.length > 0 && b.toLowerCase().includes(brand.toLowerCase()) && b.toLowerCase() !== brand.toLowerCase()
  ) ?? [];

  // ── Step: Brand ──
  const renderBrandStep = () => (
    <div className="space-y-5">
      <div>
        <p className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Who made it?</p>
        <p className="text-xs" style={{ color: "#7a8a7c" }}>Type the brand name, or pick from popular ones below.</p>
      </div>

      <div className="relative">
        <input
          ref={brandInputRef}
          type="text"
          value={brand}
          onChange={(e) => { setBrand(e.target.value); setShowBrandSuggestions(true); }}
          onFocus={() => setShowBrandSuggestions(true)}
          placeholder="e.g. Victron, Battle Born, Renogy..."
          className="w-full px-4 py-3 rounded-xl border text-sm font-semibold"
          style={{ borderColor: brand ? color : "#e0dbd0", background: "#faf8f4", color: "#1c1c1c", outline: "none" }}
          onKeyDown={(e) => { if (e.key === "Enter" && brand.trim()) { setShowBrandSuggestions(false); setStep("model"); } }}
        />
        {/* Inline suggestions */}
        {showBrandSuggestions && filteredBrands.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border overflow-hidden z-10" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            {filteredBrands.slice(0, 4).map((b) => (
              <button
                key={b}
                onClick={() => { setBrand(b); setShowBrandSuggestions(false); setStep("model"); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left cursor-pointer transition-all"
                style={{ color: "var(--color-ink)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f5f2ec"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <i className="ri-building-line text-xs" style={{ color: "#a0a89e" }} />
                <span className="text-sm font-semibold">{b}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Popular brands */}
      {brand.length === 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Popular brands</p>
          <div className="flex flex-wrap gap-2">
            {(meta?.popularBrands ?? []).map((b) => (
              <button
                key={b}
                onClick={() => { setBrand(b); setStep("model"); }}
                className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all"
                style={{ background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${color}12`; (e.currentTarget as HTMLElement).style.color = color; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => { if (brand.trim()) { setShowBrandSuggestions(false); setStep("model"); } }}
        disabled={!brand.trim()}
        className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        style={{ background: color }}
      >
        Continue <i className="ri-arrow-right-line" />
      </button>
    </div>
  );

  // ── Step: Model ──
  const renderModelStep = () => (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: `${color}15`, color }}>{brand}</span>
        </div>
        <p className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>What&apos;s the model?</p>
        <p className="text-xs" style={{ color: "#7a8a7c" }}>The model number is usually on the label or in the manual.</p>
      </div>

      <input
        ref={modelInputRef}
        type="text"
        value={model}
        onChange={(e) => setModel(e.target.value)}
        placeholder={
          categoryId === "power_storage" ? "e.g. BB10012, 100Ah LiFePO4" :
          categoryId === "solar_charging" ? "e.g. SmartSolar MPPT 100/50" :
          categoryId === "power_generation" ? "e.g. 200W Mono, RNG-200D" :
          categoryId === "power_conversion" ? "e.g. MultiPlus 12/3000/120" :
          "e.g. model number or description"
        }
        className="w-full px-4 py-3 rounded-xl border text-sm font-semibold"
        style={{ borderColor: model ? color : "#e0dbd0", background: "#faf8f4", color: "#1c1c1c", outline: "none" }}
        onKeyDown={(e) => { if (e.key === "Enter" && model.trim()) setStep("specs"); }}
      />

      <p className="text-[11px] leading-relaxed p-3 rounded-xl" style={{ background: "#f5f2ec", color: "#6b7c6e" }}>
        <i className="ri-lightbulb-line mr-1" style={{ color: "#f59e0b" }} />
        Don&apos;t know the exact model? A description works too — &quot;200W panel&quot; or &quot;100Ah LiFePO4&quot; is fine.
      </p>

      <div className="flex gap-3">
        <button
          onClick={() => setStep("brand")}
          className="flex-1 py-3 rounded-xl text-sm font-semibold border cursor-pointer"
          style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
        >
          <i className="ri-arrow-left-line mr-1" />Back
        </button>
        <button
          onClick={() => { if (model.trim()) setStep("specs"); }}
          disabled={!model.trim()}
          className="flex-[2] py-3 rounded-xl text-sm font-bold text-white cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          style={{ background: color }}
        >
          Continue <i className="ri-arrow-right-line" />
        </button>
      </div>
    </div>
  );

  // ── Step: Specs ──
  const renderSpecsStep = () => {
    const fields = meta?.specFields ?? [];
    const allFilled = fields.every((f) => {
      if (f.key === "qty") return true; // has default
      if (f.type === "chips") return !!specs[f.key];
      if (f.type === "number") return !!specs[f.key];
      return true; // text fields optional
    });

    return (
      <div className="space-y-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: `${color}15`, color }}>{brand} {model}</span>
          </div>
          <p className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>A few quick specs</p>
          <p className="text-xs" style={{ color: "#7a8a7c" }}>These drive your readiness score and sizing checks.</p>
        </div>

        <div className="space-y-4">
          {fields.map((field) => {
            if (field.key === "qty") return null; // handled separately
            return (
              <div key={field.key}>
                <div className="flex items-center gap-1.5 mb-2">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{field.label}</p>
                  {field.unit && <span className="text-[10px]" style={{ color: "#a0a89e" }}>({field.unit})</span>}
                </div>
                {field.hint && (
                  <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-faint)" }}>{field.hint}</p>
                )}
                {field.type === "chips" && field.options ? (
                  <ChipSelector
                    options={field.options}
                    value={specs[field.key] ?? ""}
                    onChange={(v) => handleSpecChange(field.key, v)}
                    color={color}
                  />
                ) : field.type === "number" ? (
                  <div className="relative">
                    <input
                      type="number"
                      value={specs[field.key] ?? ""}
                      onChange={(e) => handleSpecChange(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full px-4 py-3 rounded-xl border text-sm font-semibold"
                      style={{ borderColor: specs[field.key] ? color : "#e0dbd0", background: "#faf8f4", color: "#1c1c1c", outline: "none" }}
                    />
                    {field.unit && (
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold" style={{ color: "#a0a89e" }}>{field.unit}</span>
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={specs[field.key] ?? ""}
                    onChange={(e) => handleSpecChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="w-full px-4 py-3 rounded-xl border text-sm font-semibold"
                    style={{ borderColor: specs[field.key] ? color : "#e0dbd0", background: "#faf8f4", color: "#1c1c1c", outline: "none" }}
                  />
                )}
              </div>
            );
          })}

          {/* Quantity stepper */}
          <div>
            <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>
              {fields.find((f) => f.key === "qty")?.label ?? "Quantity"}
            </p>
            <Stepper
              value={qty}
              onChange={(v) => handleSpecChange("qty", String(v))}
              color={color}
            />
            {qty > 1 && categoryId === "power_storage" && specs.ah && (
              <p className="text-xs mt-2 font-semibold" style={{ color }}>
                Total: {qty * parseFloat(specs.ah)}Ah bank
              </p>
            )}
            {qty > 1 && categoryId === "power_generation" && specs.watts && (
              <p className="text-xs mt-2 font-semibold" style={{ color }}>
                Total: {qty * parseFloat(specs.watts)}W array
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setStep("model")}
            className="flex-1 py-3 rounded-xl text-sm font-semibold border cursor-pointer"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
          >
            <i className="ri-arrow-left-line mr-1" />Back
          </button>
          <button
            onClick={() => setStep("confirm")}
            className="flex-[2] py-3 rounded-xl text-sm font-bold text-white cursor-pointer transition-all flex items-center justify-center gap-2"
            style={{ background: color }}
          >
            Review <i className="ri-arrow-right-line" />
          </button>
        </div>
      </div>
    );
  };

  // ── Step: Confirm ──
  const renderConfirmStep = () => {
    const specEntries = Object.entries(specs).filter(([k, v]) => k !== "qty" && v);
    return (
      <div className="space-y-5">
        <div>
          <p className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Looks good?</p>
          <p className="text-xs" style={{ color: "#7a8a7c" }}>Review before saving to your rig.</p>
        </div>

        {/* Summary card */}
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: `${color}30`, background: `${color}05` }}>
          <div className="flex items-center gap-3 p-4 border-b" style={{ borderColor: `${color}20` }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}15` }}>
              <i className={`${meta?.icon ?? "ri-cpu-line"} text-lg`} style={{ color }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{brand} {model}</p>
              <p className="text-[10px]" style={{ color: "#7a8a7c" }}>{categoryLabel} · {qty > 1 ? `×${qty}` : "1 unit"}</p>
            </div>
          </div>
          {specEntries.length > 0 && (
            <div className="p-4 grid grid-cols-2 gap-2">
              {specEntries.map(([k, v]) => {
                const field = meta?.specFields?.find((f) => f.key === k);
                return (
                  <div key={k}>
                    <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>{field?.label ?? k}</p>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{v}{field?.unit ? ` ${field.unit}` : ""}</p>
                  </div>
                );
              })}
              {qty > 1 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>Quantity</p>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>×{qty}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setStep("specs")}
            className="flex-1 py-3 rounded-xl text-sm font-semibold border cursor-pointer"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
          >
            <i className="ri-pencil-line mr-1" />Edit
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-[2] py-3 rounded-xl text-sm font-bold text-white cursor-pointer transition-all disabled:opacity-60 flex items-center justify-center gap-2"
            style={{ background: color }}
          >
            {saving ? (
              <><i className="ri-loader-4-line animate-spin" />Saving...</>
            ) : (
              <><i className="ri-check-line" />Save to my rig</>
            )}
          </button>
        </div>
      </div>
    );
  };

  // ── Step indicator ────────────────────────────────────────────────────────
  const STEPS: { id: Step; label: string }[] = [
    { id: "brand", label: "Brand" },
    { id: "model", label: "Model" },
    { id: "specs", label: "Specs" },
    { id: "confirm", label: "Review" },
  ];
  const currentStepIdx = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center" onClick={onClose}>
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
      />

      {/* Drawer */}
      <div
        className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col"
        style={{ background: "#fff", maxHeight: "90vh", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4 flex-shrink-0">
          {/* Drag handle (mobile) */}
          <div className="w-10 h-1 rounded-full mx-auto mb-4 sm:hidden" style={{ background: "#e0dbd0" }} />

          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${color}12` }}>
                <i className={`${meta?.icon ?? "ri-cpu-line"} text-lg`} style={{ color }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Log {categoryLabel}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{meta?.tagline ?? "Add what you have installed"}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
              style={{ background: "#f0ece4", color: "#6b7c6e" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Step progress */}
          <div className="flex items-center gap-1">
            {STEPS.map((s, i) => {
              const done = i < currentStepIdx;
              const active = i === currentStepIdx;
              return (
                <div key={s.id} className="flex items-center gap-1 flex-1">
                  <div className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="h-1 w-full rounded-full transition-all duration-300"
                      style={{ background: done || active ? color : "#f0ece4" }}
                    />
                    <span
                      className="text-[9px] font-bold"
                      style={{ color: active ? color : done ? "#a0b0a4" : "#d0c9bc" }}
                    >
                      {s.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {step === "brand" && renderBrandStep()}
          {step === "model" && renderModelStep()}
          {step === "specs" && renderSpecsStep()}
          {step === "confirm" && renderConfirmStep()}
        </div>
      </div>

      {/* Login CTA for unauthenticated users */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        contextMessage={`Log your ${categoryLabel} and get component recommendations tailored to your rig.`}
        onSuccess={handleLoginSuccess}
      />
    </div>
  );
}
