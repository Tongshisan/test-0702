// ── Log Device Modal — Quick log existing gear into the Rig Hub ─────────────
// Adapts fields based on the category being logged.

import { useState, useCallback } from "react";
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

// Field config per category
const FIELD_CONFIG: Record<string, { label: string; key: string; type: "text" | "number" | "select"; options?: string[]; placeholder?: string; unit?: string }[]> = {
  power_storage: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Battle Born" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. BB10012" },
    { label: "Capacity (Ah)", key: "ah", type: "number", placeholder: "100", unit: "Ah" },
    { label: "Voltage", key: "voltage", type: "select", options: ["12", "24", "48"], unit: "V" },
    { label: "Chemistry", key: "chemistry", type: "select", options: ["LiFePO4", "AGM", "Gel", "Flooded", "Lithium NMC"] },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  power_conversion: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. MultiPlus 12/3000" },
    { label: "Type", key: "type", type: "select", options: ["Inverter", "Inverter/Charger", "All-in-One"] },
    { label: "Wattage", key: "watts", type: "number", placeholder: "3000", unit: "W" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  solar_charging: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. SmartSolar MPPT 100/50" },
    { label: "Max PV Voltage", key: "maxPvV", type: "number", placeholder: "100", unit: "V" },
    { label: "Max Charge Current", key: "maxChargeA", type: "number", placeholder: "50", unit: "A" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  dc_charging: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Redarc" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. BCDC1225D" },
    { label: "Output Current", key: "outputA", type: "number", placeholder: "25", unit: "A" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  ac_charging: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. Blue Smart IP22" },
    { label: "Charge Current", key: "chargeA", type: "number", placeholder: "30", unit: "A" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  power_generation: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Renogy" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. 175W Mono" },
    { label: "Wattage", key: "watts", type: "number", placeholder: "175", unit: "W" },
    { label: "Voc", key: "voc", type: "number", placeholder: "24.5", unit: "V" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "2" },
  ],
  power_distribution: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Blue Sea" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. ST Blade 6-circuit" },
    { label: "Type", key: "type", type: "select", options: ["Fuse Block", "Busbar", "Breaker", "Isolator", "Shunt", "Cable Run", "Combiner Box"] },
    { label: "Rating", key: "rating", type: "text", placeholder: "e.g. 150A / 6 circuits" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  monitoring: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. BMV-712 Smart" },
    { label: "Type", key: "type", type: "select", options: ["Battery Monitor", "Smart Shunt", "Display", "BMS", "Auto-start Controller"] },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  ac_distribution: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. Transfer Switch" },
    { label: "Type", key: "type", type: "select", options: ["Transfer Switch", "ATS", "AC Breaker Panel", "Surge Protector"] },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  safety_protection: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. Smart Battery Protect" },
    { label: "Type", key: "type", type: "select", options: ["LVD", "Temperature Sensor", "Battery Heater", "Grounding Kit", "Surge Protector"] },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
  automation: [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. Venus GX" },
    { label: "Type", key: "type", type: "select", options: ["Auto-start Controller", "Generator Trigger", "Smart Relay", "Remote Monitoring"] },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ],
};

const CATEGORY_TO_TYPE: Record<string, string> = {
  power_storage: "battery",
  power_conversion: "inverter_charger",
  solar_charging: "standalone_mppt",
  dc_charging: "standalone_dcdc",
  ac_charging: "standalone_ac_charger",
  power_generation: "solar_panel",
  power_distribution: "fuse_block",
  monitoring: "battery_monitor",
  ac_distribution: "transfer_switch",
  safety_protection: "lvd",
  automation: "auto_start_controller",
};

export default function LogDeviceModal({ isOpen, onClose, categoryId, categoryLabel, systemId, onSaved }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loginOpen, setLoginOpen] = useState(false);

  const fields = FIELD_CONFIG[categoryId] ?? [
    { label: "Brand", key: "brand", type: "text", placeholder: "e.g. Victron" },
    { label: "Model", key: "model", type: "text", placeholder: "e.g. SmartSolar 100/50" },
    { label: "Quantity", key: "qty", type: "number", placeholder: "1" },
  ];

  const handleChange = useCallback((key: string, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!user) { setLoginOpen(true); return; }
    const brand = values.brand?.trim();
    const model = values.model?.trim();
    if (!brand || !model) { showToast("Brand and model are required", "error"); return; }

    setSaving(true);
    try {
      const specs: Record<string, string | number> = {};
      fields.forEach((f) => {
        if (f.key !== "brand" && f.key !== "model" && f.key !== "qty" && values[f.key]) {
          const numVal = parseFloat(values[f.key]);
          specs[f.key] = isNaN(numVal) ? values[f.key] : numVal;
        }
      });

      const { error } = await supabase.from("system_devices").insert({
        setup_id: systemId,
        user_id: user.id,
        type: CATEGORY_TO_TYPE[categoryId] ?? "battery",
        brand,
        model,
        qty: parseInt(values.qty || "1", 10) || 1,
        primary_category: categoryId,
        specs,
        status: "active",
      });

      if (error) throw error;
      showToast(`${brand} ${model} logged`, "success");
      setValues({});
      onSaved();
      onClose();
    } catch {
      showToast("Failed to save device", "error");
    } finally {
      setSaving(false);
    }
  }, [user, values, fields, categoryId, systemId, showToast, onSaved, onClose]);

  const handleLoginSuccess = useCallback(() => {
    setLoginOpen(false);
    // After login, re-attempt save since user is now authenticated
    setTimeout(() => handleSave(), 200);
  }, [handleSave]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      {/* Card */}
      <div
        className="relative w-full rounded-2xl overflow-hidden flex flex-col"
        style={{
          maxWidth: "28rem",
          maxHeight: "calc(100vh - 48px)",
          background: "#ffffff",
          border: "1px solid #e0dbd0",
          animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
              <i className="ri-save-line text-base" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Log {categoryLabel}</h3>
              <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Add what you already have installed</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer transition-colors"
            style={{ color: "#a0a89e" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {/* Form */}
        <div className="px-5 py-4 flex flex-col gap-3 overflow-y-auto">
          {fields.map((field) => (
            <div key={field.key}>
              <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "#6b7c6e" }}>
                {field.label}
                {field.unit && <span className="ml-1 font-normal normal-case" style={{ color: "#a0a89e" }}>({field.unit})</span>}
              </label>
              {field.type === "select" ? (
                <select
                  value={values[field.key] || ""}
                  onChange={(e) => handleChange(field.key, e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm cursor-pointer"
                  style={{ borderColor: "#e0dbd0", background: "#faf8f4", color: "#1c1c1c" }}
                >
                  <option value="">Select...</option>
                  {field.options?.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : (
                <div className="relative">
                  <input
                    type={field.type}
                    value={values[field.key] || ""}
                    onChange={(e) => handleChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2.5 rounded-xl border text-sm"
                    style={{ borderColor: "#e0dbd0", background: "#faf8f4", color: "#1c1c1c" }}
                  />
                  {field.unit && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold" style={{ color: "#a0a89e" }}>{field.unit}</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="px-5 py-4 border-t flex items-center gap-3" style={{ borderColor: "#f0ece4", background: "#fafaf8" }}>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer transition-all whitespace-nowrap"
            style={{ borderColor: "#e0dbd0", color: "#7a8a7c" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !values.brand?.trim() || !values.model?.trim()}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap flex items-center justify-center gap-2"
            style={{ background: "var(--color-learn)" }}
          >
            {saving ? (
              <span className="flex items-center justify-center gap-1.5">
                <i className="ri-loader-4-line animate-spin text-xs" />Saving...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1.5">
                <i className="ri-save-line text-xs" />Save Device
              </span>
            )}
          </button>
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
