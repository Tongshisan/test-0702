import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { usePalette } from "@/hooks/usePalette";
import {
  ProductCapability,
  CAPABILITY_LABELS,
  PRIMARY_CATEGORY_MAP,
} from "@/lib/productCapabilities";
import ProductConnectionsTab from "./ProductConnectionsTab";
import ProductRegionsTab from "./ProductRegionsTab";
import { usePhotoUpload, validatePhotoFile } from "@/hooks/usePhotoUpload";

// ── Types ──────────────────────────────────────────────────────────────────

export interface ProductSpecEntry {
  key: string;
  value: number | null;
  text: string | null;
  unit: string | null;
}

export interface ProductFormV2Data {
  id?: string;
  brand: string;
  model_name: string;
  category: string;
  tier: "premium" | "mid" | "budget";
  price_aud: string;
  affiliate_url: string;
  manual_url: string;
  notes: string;
  status: "approved" | "pending";
  capabilities: ProductCapability[];
  specs: ProductSpecEntry[];
  discontinued: boolean;
  image_url: string;
  canonical_product_id: string;
  sku: string;
}

interface Props {
  initial?: Partial<ProductFormV2Data> & { id?: string };
  onSaved: () => void;
  onCancel: () => void;
  notifyUrl: string;
  adminEmail: string;
}

// ── Defaults ───────────────────────────────────────────────────────────────

const EMPTY_FORM: ProductFormV2Data = {
  brand: "",
  model_name: "",
  category: "",
  tier: "mid",
  price_aud: "",
  affiliate_url: "",
  manual_url: "",
  notes: "",
  status: "approved",
  capabilities: [],
  specs: [],
  discontinued: false,
  image_url: "",
  canonical_product_id: "",
  sku: "",
};

const CATEGORIES = [
  { value: "battery", label: "Battery", icon: "ri-battery-2-charge-line" },
  { value: "inverter", label: "Inverter", icon: "ri-flashlight-line" },
  { value: "solar_panel", label: "Solar Panel", icon: "ri-sun-line" },
  { value: "mppt_charger", label: "MPPT Charger", icon: "ri-cpu-line" },
  { value: "dc_dc_charger", label: "DC-DC Charger", icon: "ri-car-line" },
  { value: "alternator_charger", label: "Alternator Charger", icon: "ri-car-line" },
  { value: "monitoring", label: "Monitoring", icon: "ri-dashboard-line" },
  { value: "accessory", label: "Accessory", icon: "ri-puzzle-line" },
];

// Capability groups for visual organisation
const CAPABILITY_GROUPS = [
  {
    title: "Core Function",
    items: [
      "battery_storage",
      "solar_generation",
      "ac_inversion",
      "mppt_charging",
      "dc_dc_charging",
      "ac_charging",
      "shore_passthrough",
      "power_assist",
      "monitoring",
      "shunt",
      "monitoring_hub",
      "accessory",
    ] as ProductCapability[],
  },
  {
    title: "Communication",
    items: [
      "bluetooth",
      "bluetooth_bms",
      "bluetooth_gateway",
      "ve_bus",
      "ve_direct",
      "can_bus",
      "wifi",
      "app_compatible",
    ] as ProductCapability[],
  },
  {
    title: "Battery Features",
    items: [
      "battery_management",
      "dual_battery_charging",
      "smart_alternator_compatible",
      "temperature_sensor",
      "heat_pads",
    ] as ProductCapability[],
  },
  {
    title: "Ports & Outputs",
    items: [
      "cig_socket",
      "usb_a",
      "usb_c",
      "wireless_charging",
      "remote_panel",
      "rj45",
      "rs485",
      "dry_contact",
    ] as ProductCapability[],
  },
  {
    title: "Protection & Control",
    items: [
      "lvd",
      "surge_protection",
      "generator_control",
      "auto_start",
      "transfer_switch",
    ] as ProductCapability[],
  },
];

// Quick-add spec presets by category
const SPEC_PRESETS: Record<string, Array<{ key: string; unit: string }>> = {
  battery: [
    { key: "capacity_ah", unit: "Ah" },
    { key: "voltage", unit: "V" },
    { key: "max_charge_current", unit: "A" },
    { key: "max_discharge_current", unit: "A" },
    { key: "weight", unit: "kg" },
    { key: "cycle_life", unit: "cycles" },
  ],
  inverter: [
    { key: "continuous_watts", unit: "W" },
    { key: "peak_watts", unit: "W" },
    { key: "input_voltage", unit: "V" },
    { key: "output_voltage", unit: "V" },
    { key: "efficiency", unit: "%" },
  ],
  solar_panel: [
    { key: "watt_peak", unit: "Wp" },
    { key: "voc", unit: "V" },
    { key: "vmp", unit: "V" },
    { key: "isc", unit: "A" },
    { key: "imp", unit: "A" },
    { key: "panel_efficiency", unit: "%" },
    { key: "weight", unit: "kg" },
  ],
  mppt_charger: [
    { key: "max_pv_input", unit: "W" },
    { key: "max_pv_voltage", unit: "V" },
    { key: "charge_current", unit: "A" },
    { key: "efficiency", unit: "%" },
  ],
  dc_dc_charger: [
    { key: "output_current", unit: "A" },
    { key: "input_voltage_min", unit: "V" },
    { key: "input_voltage_max", unit: "V" },
    { key: "efficiency", unit: "%" },
  ],
  alternator_charger: [
    { key: "output_current", unit: "A" },
    { key: "input_voltage_min", unit: "V" },
    { key: "input_voltage_max", unit: "V" },
    { key: "efficiency", unit: "%" },
  ],
  monitoring: [
    { key: "max_current", unit: "A" },
    { key: "display_type", unit: "" },
  ],
  accessory: [
    { key: "length", unit: "mm" },
    { key: "weight", unit: "kg" },
  ],
};

// ── Sub-components ─────────────────────────────────────────────────────────

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-ink-faint mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-[10px] text-ink-faint mt-1 opacity-70">{hint}</p>}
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
      {options.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

function Toggle({ label, checked, onChange, accentColor }: { label: string; checked: boolean; onChange: (v: boolean) => void; accentColor?: string }) {
  const fillColor = accentColor || "var(--color-build)";
  return (
    <label className="flex items-center gap-2.5 cursor-pointer">
      <div
        onClick={() => onChange(!checked)}
        className="w-9 h-5 rounded-full transition-colors relative flex-shrink-0"
        style={{ background: checked ? fillColor : "rgb(255 255 255 / 0.1)" }}
      >
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${checked ? "left-4" : "left-0.5"}`} />
      </div>
      <span className="text-sm" style={{ color: "var(--color-ink-muted)" }}>{label}</span>
    </label>
  );
}

// ── Photo Upload Panel ─────────────────────────────────────────────────────

function ProductPhotoUpload({
  imageUrl,
  onImageUrlChange,
  productId,
  accentColor,
}: {
  imageUrl: string;
  onImageUrlChange: (url: string) => void;
  productId?: string;
  accentColor?: string;
}) {
  const { showToast } = useToast();
  const { upload: uploadToStorage, uploading } = usePhotoUpload("product-images");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const ac = accentColor || "var(--color-build)";

  const doUpload = useCallback(async (file: File) => {
    setLastError(null);

    const validation = validatePhotoFile(file, 5);
    if (!validation.valid) {
      setLastError(validation.error);
      showToast(validation.error!, "error");
      return;
    }

    setUploadProgress(0);

    // Simulate upload progress (edge function doesn't stream progress)
    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => Math.min(prev + 12, 80));
    }, 180);

    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const uploadPath = `products/${productId ?? "new"}/${Date.now()}.${ext}`;

      const { publicUrl } = await uploadToStorage(uploadPath, file, { upsert: false });

      clearInterval(progressTimer);
      onImageUrlChange(publicUrl);
      setUploadProgress(100);
      showToast("Photo uploaded", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setLastError(msg);
      showToast(msg, "error");
    } finally {
      clearInterval(progressTimer);
      setDragOver(false);
      setUploadProgress(0);
    }
  }, [productId, onImageUrlChange, showToast, uploadToStorage]);

  const handleExternalUrl = useCallback(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(trimmed)) {
      setLastError("URL must point to a JPG, PNG, WebP, or GIF image file.");
      showToast("Invalid image URL", "error");
      return;
    }
    onImageUrlChange(trimmed);
    setUrlInput("");
    setShowUrlInput(false);
    setLastError(null);
    showToast("Image URL set", "success");
  }, [urlInput, onImageUrlChange, showToast]);

  return (
    <div>
      {/* Visually hidden file input — works in all browsers including Safari */}
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0,0,0,0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) doUpload(file);
          e.currentTarget.value = "";
        }}
      />

      {imageUrl ? (
        <div className="relative rounded-xl overflow-hidden border group" style={{ borderColor: "var(--color-border)" }}>
          <div className="aspect-[4/3] w-full max-h-[200px] overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <img src={imageUrl} alt="Product" className="w-full h-full object-contain" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-2 flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 via-black/20 to-transparent">
            <p className="text-[10px] font-bold text-white drop-shadow">Product photo</p>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap backdrop-blur-sm bg-white/15 hover:bg-white/25 transition-colors"
              >
                {uploading ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-camera-line" />}
                Replace
              </button>
              <button
                onClick={() => { onImageUrlChange(""); setLastError(null); }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap backdrop-blur-sm bg-red-500/30 hover:bg-red-500/50 transition-colors"
              >
                <i className="ri-delete-bin-line" /> Remove
              </button>
            </div>
          </div>
          {/* Aspect ratio hint */}
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[8px] font-bold backdrop-blur-sm bg-black/30 text-white/70">
            4:3 ratio recommended
          </div>
        </div>
      ) : (
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) doUpload(f);
          }}
          className="w-full flex flex-col items-center justify-center gap-2 py-8 rounded-xl border-2 border-dashed transition-all cursor-pointer"
          style={{
            borderColor: dragOver ? `color-mix(in srgb, ${ac} 50%, transparent)` : "var(--color-border)",
            background: dragOver ? `color-mix(in srgb, ${ac} 5%, transparent)` : "var(--color-surface-alt)",
          }}
        >
          {uploading ? (
            <>
              <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Uploading{uploadProgress > 0 ? ` ${uploadProgress}%` : "..."}
              </p>
              {uploadProgress > 0 && (
                <div className="w-32 h-1 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${uploadProgress}%`, background: ac }}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${ac} 10%, transparent)` }}>
                <i className="ri-camera-line text-lg" style={{ color: ac }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>Add product photo</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Click or drag &amp; drop · JPG, PNG, WebP · Max 5MB</p>
              <div className="flex items-center gap-1 mt-1">
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>or</span>
                <span
                  onClick={(e) => { e.stopPropagation(); setShowUrlInput(!showUrlInput); }}
                  className="text-[9px] font-bold cursor-pointer hover:underline"
                  style={{ color: ac }}
                >
                  paste an image URL
                </span>
              </div>
            </>
          )}
        </button>
      )}

      {/* External URL input */}
      {showUrlInput && !imageUrl && (
        <div className="mt-2 flex gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleExternalUrl()}
            placeholder="https://example.com/product-image.jpg"
            className="flex-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors"
          />
          <button
            onClick={handleExternalUrl}
            className="px-3 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ background: ac, color: "white" }}
          >
            Set URL
          </button>
        </div>
      )}

      {/* Last error display */}
      {lastError && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-2" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
          <i className="ri-error-warning-line text-[11px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-danger)" }}>{lastError}</p>
        </div>
      )}
    </div>
  );
}

// ── Capability Toggle ──────────────────────────────────────────────────────

function CapabilityToggle({
  cap,
  active,
  onToggle,
}: {
  cap: ProductCapability;
  active: boolean;
  onToggle: () => void;
}) {
  const meta = CAPABILITY_LABELS[cap];
  if (!meta) return null;

  return (
    <button
      onClick={onToggle}
      className="flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
      style={active
        ? { borderColor: `color-mix(in srgb, ${meta.color} 40%, transparent)`, background: `color-mix(in srgb, ${meta.color} 10%, transparent)`, color: "var(--color-ink)" }
        : { borderColor: "var(--color-border)", background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }
      }
    >
      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
        <i className={`${meta.icon} text-sm`} style={{ color: active ? meta.color : "rgba(255,255,255,0.3)" }} />
      </div>
      {meta.label}
    </button>
  );
}

// ── Spec Row ───────────────────────────────────────────────────────────────

function SpecRow({
  spec,
  onChange,
  onRemove,
}: {
  spec: ProductSpecEntry;
  onChange: (s: ProductSpecEntry) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        value={spec.key}
        onChange={(e) => onChange({ ...spec, key: e.target.value })}
        placeholder="e.g. capacity_ah"
        className="flex-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] min-w-0"
      />
      <input
        type="number"
        value={spec.value?.toString() ?? ""}
        onChange={(e) => onChange({ ...spec, value: e.target.value === "" ? null : parseFloat(e.target.value) })}
        placeholder="Value"
        className="w-24 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
      />
      <input
        value={spec.unit ?? ""}
        onChange={(e) => onChange({ ...spec, unit: e.target.value || null })}
        placeholder="Unit"
        className="w-16 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
      />
      <input
        value={spec.text ?? ""}
        onChange={(e) => onChange({ ...spec, text: e.target.value || null })}
        placeholder="Text"
        className="w-28 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
      />
      <button
        onClick={onRemove}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--color-ink-faint)] hover:text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] transition-colors cursor-pointer flex-shrink-0"
      >
        <i className="ri-close-line" />
      </button>
    </div>
  );
}

// ── Canonical Product Search ───────────────────────────────────────────────
function CanonicalProductSearch({
  value,
  onChange,
  excludeId,
}: {
  value: string;
  onChange: (id: string, label: string) => void;
  excludeId?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; brand: string; model_name: string; sku: string | null }>>([]);
  const [selectedLabel, setSelectedLabel] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState(false);

  // Load the label for the current value on mount
  useEffect(() => {
    if (!value) { setSelectedLabel(""); return; }
    setLoadingLabel(true);
    supabase.from("products").select("brand, model_name, sku").eq("id", value).maybeSingle().then(({ data }) => {
      if (data) setSelectedLabel(`${data.brand} ${data.model_name}${data.sku ? ` (${data.sku})` : ""}`);
      setLoadingLabel(false);
    });
  }, [value]);

  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.from("products")
        .select("id, brand, model_name, sku")
        .or(`brand.ilike.%${query}%,model_name.ilike.%${query}%,sku.ilike.%${query}%`)
        .neq("id", excludeId ?? "00000000-0000-0000-0000-000000000000")
        .eq("status", "approved")
        .limit(8);
      setResults((data as Array<{ id: string; brand: string; model_name: string; sku: string | null }>) ?? []);
      setOpen(true);
    }, 200);
    return () => clearTimeout(t);
  }, [query, excludeId]);

  return (
    <div className="relative">
      {value && selectedLabel ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface-alt))", borderColor: "var(--color-build)" }}>
          <i className="ri-link text-sm flex-shrink-0" style={{ color: "var(--color-build)" }} />
          <span className="text-sm flex-1 truncate" style={{ color: "var(--color-ink)" }}>
            {loadingLabel ? "Loading..." : selectedLabel}
          </span>
          <button
            onClick={() => { onChange("", ""); setSelectedLabel(""); setQuery(""); }}
            className="w-5 h-5 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
            style={{ background: "var(--color-surface-muted)" }}
          >
            <i className="ri-close-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
          </button>
        </div>
      ) : (
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.length >= 2 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Search brand or model to link as canonical..."
          className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors"
        />
      )}
      {open && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border z-50 shadow-lg" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          {results.map((r) => (
            <button
              key={r.id}
              onMouseDown={() => {
                const label = `${r.brand} ${r.model_name}${r.sku ? ` (${r.sku})` : ""}`;
                onChange(r.id, label);
                setSelectedLabel(label);
                setQuery("");
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2.5 text-sm cursor-pointer hover:opacity-80 transition-opacity border-b last:border-0"
              style={{ color: "var(--color-ink)", borderColor: "var(--color-border)" }}
            >
              <span className="font-semibold">{r.brand}</span> {r.model_name}
              {r.sku && <span className="ml-2 text-[10px] font-mono" style={{ color: "var(--color-ink-faint)" }}>{r.sku}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Form ────────────────────────────────────────────────────────────

export default function ProductFormV2({ initial, onSaved, onCancel, notifyUrl, adminEmail }: Props) {
  const { showToast } = useToast();
  const palette = usePalette();
  const accentColor = palette.warning || palette.build || "var(--color-build)";
  const [form, setForm] = useState<ProductFormV2Data>({ ...EMPTY_FORM, ...initial });
  const [activeTab, setActiveTab] = useState<"identity" | "capabilities" | "specs" | "connections" | "regions">("identity");
  const [saving, setSaving] = useState(false);

  const setField = useCallback(<K extends keyof ProductFormV2Data>(key: K, value: ProductFormV2Data[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleCapability = useCallback((cap: ProductCapability) => {
    setForm((prev) => {
      const has = prev.capabilities.includes(cap);
      const next = has
        ? prev.capabilities.filter((c) => c !== cap)
        : [...prev.capabilities, cap];
      return { ...prev, capabilities: next };
    });
  }, []);

  const addSpec = useCallback((preset?: { key: string; unit: string }) => {
    setForm((prev) => ({
      ...prev,
      specs: [
        ...prev.specs,
        { key: preset?.key ?? "", value: null, unit: preset?.unit ?? null, text: null },
      ],
    }));
  }, []);

  const updateSpec = useCallback((idx: number, spec: ProductSpecEntry) => {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.map((s, i) => (i === idx ? spec : s)),
    }));
  }, []);

  const removeSpec = useCallback((idx: number) => {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.filter((_, i) => i !== idx),
    }));
  }, []);

  // Auto-suggest capabilities when category changes
  const handleCategoryChange = useCallback((cat: string) => {
    setForm((prev) => {
      const suggested = PRIMARY_CATEGORY_MAP[cat] ?? [];
      // Merge suggested with existing, don't remove user-selected extras
      const merged = [...new Set([...prev.capabilities, ...suggested])];
      return { ...prev, category: cat, capabilities: merged };
    });
  }, []);

  // Capability badge preview
  const badgePreview = useMemo(() => {
    return form.capabilities
      .map((cap) => CAPABILITY_LABELS[cap])
      .filter(Boolean)
      .slice(0, 6);
  }, [form.capabilities]);

  const handleSave = async () => {
    if (!form.brand.trim() || !form.model_name.trim() || !form.category) {
      showToast("Brand, model name, and category are required", "error");
      setActiveTab("identity");
      return;
    }
    setSaving(true);

    const price = form.price_aud.trim() === "" ? null : parseFloat(form.price_aud);

    // ── 1. Save core product ─────────────────────────────────────────────
    // For updates, only include identity fields (brand/model/category) if they
    // actually changed. This avoids duplicate-key errors when another product
    // already has the same brand+model+category and the admin hasn't touched
    // these fields.
    const identityChanged =
      !initial?.id ||
      form.brand.trim() !== (initial.brand ?? "").trim() ||
      form.model_name.trim() !== (initial.model_name ?? "").trim() ||
      form.category !== (initial.category ?? "");

    const productPayload: Record<string, unknown> = {
      tier: form.tier,
      price_aud: price,
      affiliate_url: form.affiliate_url.trim() || null,
      manual_url: form.manual_url.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status,
      discontinued: form.discontinued,
      image_url: form.image_url.trim() || null,
      canonical_product_id: form.canonical_product_id.trim() || null,
      sku: form.sku.trim() || null,
      updated_at: new Date().toISOString(),
      // Keep minimal legacy fields for backward compat
      capacity_ah: form.specs.find((s) => s.key === "capacity_ah")?.value ?? null,
      voltage_v: form.specs.find((s) => s.key === "voltage")?.value ?? null,
      continuous_watts: form.specs.find((s) => s.key === "continuous_watts")?.value ?? null,
      peak_watts: form.specs.find((s) => s.key === "peak_watts")?.value ?? null,
      watt_peak_wp: form.specs.find((s) => s.key === "watt_peak")?.value ?? null,
      max_pv_input_watts: form.specs.find((s) => s.key === "max_pv_input")?.value ?? null,
      output_current_a: form.specs.find((s) => s.key === "output_current")?.value ?? null,
      bluetooth_monitoring: form.capabilities.includes("bluetooth") || form.capabilities.includes("bluetooth_bms"),
      bms_included: form.capabilities.includes("battery_management"),
      shore_power_input: form.capabilities.includes("shore_passthrough") || form.capabilities.includes("ac_charging"),
      power_assist: form.capabilities.includes("power_assist"),
      has_built_in_controller: form.capabilities.includes("mppt_charging") ? true : null,
    };

    if (!initial?.id || identityChanged) {
      productPayload.brand = form.brand.trim();
      productPayload.model_name = form.model_name.trim();
      productPayload.category = form.category;
    }

    let productId: string;

    if (initial?.id) {
      const { error } = await supabase.from("products").update(productPayload).eq("id", initial.id);
      if (error) {
        showToast(`Update failed: ${error.message}`, "error");
        setSaving(false);
        return;
      }
      productId = initial.id;
    } else {
      const { data, error } = await supabase.from("products").insert(productPayload).select("id").maybeSingle();
      if (error || !data) {
        showToast(`Save failed: ${error?.message ?? "no ID returned"}`, "error");
        setSaving(false);
        return;
      }
      productId = data.id;
    }

    // ── 2. Replace capabilities ──────────────────────────────────────────
    await supabase.from("product_capabilities").delete().eq("product_id", productId);
    if (form.capabilities.length > 0) {
      const capRows = form.capabilities.map((cap) => ({
        product_id: productId,
        capability: cap,
      }));
      await supabase.from("product_capabilities").insert(capRows);
    }

    // ── 3. Replace specs ─────────────────────────────────────────────────
    await supabase.from("product_specs").delete().eq("product_id", productId);
    const validSpecs = form.specs.filter((s) => s.key.trim() !== "" && (s.value !== null || s.text !== null));
    if (validSpecs.length > 0) {
      const specRows = validSpecs.map((s) => ({
        product_id: productId,
        spec_key: s.key.trim(),
        spec_value: s.value,
        spec_text: s.text,
        unit: s.unit,
      }));
      await supabase.from("product_specs").insert(specRows);
    }

    // ── 4. Notify ────────────────────────────────────────────────────────
    try {
      await fetch(notifyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          productName: form.model_name,
          brand: form.brand,
          category: form.category,
          capabilities: form.capabilities,
          isUserSubmission: false,
          adminEmail,
        }),
      });
    } catch {
      // Non-blocking
    }

    showToast(initial?.id ? "Product updated with capabilities" : "Product added with capabilities", "success");
    setSaving(false);
    onSaved();
  };

  // ── Tabs ─────────────────────────────────────────────────────────────────

  const tabs = [
    { id: "identity" as const, label: "Identity", icon: "ri-fingerprint-line" },
    { id: "capabilities" as const, label: "Capabilities", icon: "ri-toggle-line" },
    { id: "specs" as const, label: "Specs", icon: "ri-list-settings-line" },
    { id: "connections" as const, label: "Connections", icon: "ri-node-tree" },
    { id: "regions" as const, label: "Regions", icon: "ri-global-line" },
  ];

  return (
    <div className="space-y-5">
      {/* Tab nav */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
            style={activeTab === t.id
              ? { background: `color-mix(in srgb, ${accentColor} 12%, transparent)`, color: accentColor, border: `1px solid color-mix(in srgb, ${accentColor} 25%, transparent)` }
              : { color: "var(--color-ink-muted)", border: "1px solid transparent" }
            }
          >
            <i className={t.icon} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── IDENTITY TAB ──────────────────────────────────────────────── */}
      {activeTab === "identity" && (
        <div className="space-y-4">
          {/* Photo upload */}
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Product Photo</p>
            <ProductPhotoUpload
              imageUrl={form.image_url}
              onImageUrlChange={(url) => setField("image_url", url)}
              productId={initial?.id}
              accentColor={accentColor}
            />
            {form.image_url && (
              <p className="text-[10px] text-[var(--color-ink-faint)] mt-1.5">
                This photo will appear in the component picker and wizard recommendations.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Brand *">
              <Input value={form.brand} onChange={(v) => setField("brand", v)} placeholder="e.g. Victron Energy" />
            </Field>
            <Field label="Model Name *">
              <Input value={form.model_name} onChange={(v) => setField("model_name", v)} placeholder="e.g. MultiPlus-II 12/3000" />
            </Field>
            <Field label="Category *">
              <Select
                value={form.category}
                onChange={(v) => handleCategoryChange(v)}
                options={[{ value: "", label: "Select category..." }, ...CATEGORIES.map((c) => ({ value: c.value, label: c.label }))]}
              />
            </Field>
            <Field label="Tier">
              <Select
                value={form.tier}
                onChange={(v) => setField("tier", v as "premium" | "mid" | "budget")}
                options={[
                  { value: "premium", label: "Premium" },
                  { value: "mid", label: "Mid-Range" },
                  { value: "budget", label: "Budget" },
                ]}
              />
            </Field>
            <Field label="SKU / Part Number" hint="Primary manufacturer SKU (e.g. RBC5001S-G7)">
              <Input value={form.sku} onChange={(v) => setField("sku", v)} placeholder="e.g. RBC5001S-G7" />
            </Field>
            <Field label="Price (AUD)" hint="Approximate retail price">
              <Input value={form.price_aud} onChange={(v) => setField("price_aud", v)} type="number" placeholder="e.g. 350" />
            </Field>
            <Field label="Status">
              <Select
                value={form.status}
                onChange={(v) => setField("status", v as "approved" | "pending")}
                options={[
                  { value: "approved", label: "Approved (live)" },
                  { value: "pending", label: "Pending review" },
                ]}
              />
            </Field>
            <Field label="Affiliate / Buy URL" hint="Optional link to purchase">
              <Input value={form.affiliate_url} onChange={(v) => setField("affiliate_url", v)} placeholder="https://..." />
            </Field>
            <Field label="Manual URL" hint="Link to manufacturer PDF manual">
              <Input value={form.manual_url} onChange={(v) => setField("manual_url", v)} placeholder="https://...manual.pdf" />
            </Field>
          </div>

          {/* Canonical Product — generational linking */}
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Generational Variant</p>
            <div className="rounded-xl border p-4 space-y-3" style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-surface-alt))", borderColor: "color-mix(in srgb, var(--color-build) 20%, var(--color-border))" }}>
              <div className="flex items-start gap-2">
                <i className="ri-git-branch-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-build)" }} />
                <div>
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>Canonical Product</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                    If this product is an older generation of another product, link the current/canonical version here. This lets the system identify outdated vs current hardware.
                    Example: DCC50S G3 links to DCC50S G7 (the current gen).
                  </p>
                </div>
              </div>
              <Field label="">
                <CanonicalProductSearch
                  value={form.canonical_product_id}
                  onChange={(id) => setField("canonical_product_id", id)}
                  excludeId={initial?.id}
                />
              </Field>
              {form.canonical_product_id && (
                <p className="text-[10px] flex items-center gap-1" style={{ color: "var(--color-build)" }}>
                  <i className="ri-information-line text-xs" />
                  When matched by SKU, users will be shown this product but notified a newer version exists.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <Toggle
              label="Discontinued"
              checked={form.discontinued}
              onChange={(v) => setField("discontinued", v)}
            />
          </div>
          <Field label="Notes / Description">
            <textarea
              value={form.notes}
              onChange={(e) => setField("notes", e.target.value)}
              placeholder="Brief description of this product..."
              rows={3}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors resize-none"
            />
          </Field>
        </div>
      )}

      {/* ── CAPABILITIES TAB ────────────────────────────────────────── */}
      {activeTab === "capabilities" && (
        <div className="space-y-5">
          {/* Live preview */}
          {badgePreview.length > 0 && (
            <div className="rounded-xl p-4" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Badge Preview</p>
              <div className="flex flex-wrap gap-2">
                {badgePreview.map((meta, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium"
                    style={{ borderColor: `${meta.color}40`, backgroundColor: `${meta.color}15`, color: meta.color }}
                  >
                    <i className={`${meta.icon} text-xs`} />
                    {meta.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Capability groups */}
          {CAPABILITY_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>{group.title}</p>
              <div className="flex flex-wrap gap-2">
                {group.items.map((cap) => (
                  <CapabilityToggle
                    key={cap}
                    cap={cap}
                    active={form.capabilities.includes(cap)}
                    onToggle={() => toggleCapability(cap)}
                  />
                ))}
              </div>
            </div>
          ))}

          {/* Auto-suggest hint */}
          {form.category && PRIMARY_CATEGORY_MAP[form.category] && (
            <div className="flex items-start gap-2 bg-[var(--color-build)]/5 border border-[var(--color-build)]/15 rounded-lg px-3 py-2">
              <i className="ri-lightbulb-line text-[var(--color-build)] text-xs flex-shrink-0 mt-0.5" />
              <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
                <span className="font-semibold text-[var(--color-ink)]">{CATEGORIES.find((c) => c.value === form.category)?.label}</span> auto-suggests: {PRIMARY_CATEGORY_MAP[form.category].map((c) => CAPABILITY_LABELS[c]?.label).filter(Boolean).join(" · ")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── CONNECTIONS TAB ─────────────────────────────────────────────── */}
      {activeTab === "connections" && (
        <div>
          {initial?.id ? (
            <ProductConnectionsTab
              productId={initial.id}
              productName={`${form.brand} ${form.model_name}`.trim() || "This product"}
            />
          ) : (
            <div className="text-center py-10 rounded-xl border border-dashed" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-alt)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-node-tree text-lg" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>Save the product first</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Ecosystem rules can be added after the product is created</p>
            </div>
          )}
        </div>
      )}

      {/* ── REGIONS TAB ─────────────────────────────────────────────────── */}
      {activeTab === "regions" && (
        <div>
          {initial?.id ? (
            <ProductRegionsTab productId={initial.id} />
          ) : (
            <div className="text-center py-10 rounded-xl border border-dashed" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-alt)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-global-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>Save the product first</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Regional SKU variants can be added after the product is created</p>
            </div>
          )}
        </div>
      )}

      {/* ── SPECS TAB ───────────────────────────────────────────────────── */}
      {activeTab === "specs" && (
        <div className="space-y-5">
          {/* Quick-add presets */}
          {form.category && SPEC_PRESETS[form.category] && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
                Quick Add ({CATEGORIES.find((c) => c.value === form.category)?.label})
              </p>
              <div className="flex flex-wrap gap-2">
                {SPEC_PRESETS[form.category].map((preset) => {
                  const exists = form.specs.some((s) => s.key === preset.key);
                  return (
                    <button
                      key={preset.key}
                      onClick={() => !exists && addSpec(preset)}
                      disabled={exists}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                        exists
                          ? "border-[var(--color-border)]/30 bg-[var(--color-surface-muted)]/40 text-[var(--color-ink-faint)] cursor-default"
                          : "border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-ink-muted)] hover:border-[var(--color-build)]/30 hover:text-[var(--color-ink)]"
                      }`}
                    >
                      {exists ? <i className="ri-check-line mr-1" /> : <i className="ri-add-line mr-1" />}
                      {preset.key} {preset.unit && `(${preset.unit})`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Spec list */}
          <div className="space-y-2">
            {form.specs.length === 0 ? (
              <div className="text-center py-8 border border-dashed rounded-xl" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "var(--color-surface-muted)" }}>
                  <i className="ri-list-settings-line" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>No specs yet</p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Add from quick presets above or add custom</p>
              </div>
            ) : (
              form.specs.map((spec, idx) => (
                <SpecRow
                  key={idx}
                  spec={spec}
                  onChange={(s: ProductSpecEntry) => updateSpec(idx, s)}
                  onRemove={() => removeSpec(idx)}
                />
              ))
            )}
          </div>

          {/* Add custom spec */}
          <button
            onClick={() => addSpec()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
            style={{ border: "1px solid var(--color-border)", background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
          >
            <i className="ri-add-line" /> Add Custom Spec
          </button>
        </div>
      )}

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <div className="flex gap-3 pt-4" style={{ borderTop: "1px solid var(--color-border)" }}>
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; (e.currentTarget as HTMLElement).style.borderColor = "var(--color-ink-faint)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)"; }}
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
              <div className="w-3.5 h-3.5 border border-[var(--color-surface-border)] border-t-[var(--color-ink)] rounded-full animate-spin" />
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

// ── Data loader for edit mode ──────────────────────────────────────────────
// Used by ProductsTab to hydrate the form with capabilities + specs

export async function loadProductForEdit(productId: string): Promise<Partial<ProductFormV2Data> & { id: string } | null> {
  const { data: product, error: pErr } = await supabase
    .from("products")
    .select("id, brand, model_name, category, tier, price_aud, affiliate_url, manual_url, notes, status, discontinued, image_url, canonical_product_id, sku")
    .eq("id", productId)
    .maybeSingle();

  if (pErr) throw new Error(`Product query failed: ${pErr.message}`);
  if (!product) throw new Error(`Product not found: ${productId}`);

  const { data: caps } = await supabase
    .from("product_capabilities")
    .select("capability")
    .eq("product_id", productId);

  const { data: specs } = await supabase
    .from("product_specs")
    .select("spec_key, spec_value, spec_text, unit")
    .eq("product_id", productId);

  return {
    id: product.id,
    brand: product.brand,
    model_name: product.model_name,
    category: product.category,
    tier: product.tier as "premium" | "mid" | "budget",
    price_aud: product.price_aud?.toString() ?? "",
    affiliate_url: product.affiliate_url ?? "",
    manual_url: product.manual_url ?? "",
    notes: product.notes ?? "",
    status: product.status as "approved" | "pending",
    discontinued: product.discontinued ?? false,
    image_url: product.image_url ?? "",
    canonical_product_id: product.canonical_product_id ?? "",
    sku: product.sku ?? "",
    capabilities: (caps?.map((c) => c.capability as ProductCapability) ?? []),
    specs: (specs?.map((s) => ({
      key: s.spec_key,
      value: s.spec_value,
      text: s.spec_text,
      unit: s.unit,
    })) ?? []),
  };
}