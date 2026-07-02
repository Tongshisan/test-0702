/**
 * SolarQuickAddPanel — "I don't know my brand" flow for solar panels
 *
 * Solar panels are the most anonymous component in off-grid systems.
 * Users often:
 *   - Bought them second-hand with faded labels
 *   - The brand sticker peeled off
 *   - They only know the wattage from the seller
 *   - They have no idea what Voc/Vmp mean
 *
 * This panel gives them 3 paths:
 *   1. Basic info — wattage + type + qty → generic entry
 *   2. Full specs — enter Voc/Vmp/Isc/Imp for precise controller matching
 *   3. Scan label — take a photo of the panel sticker, OCR reads specs
 */

import { useState, useRef, useCallback } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { supabase } from "@/lib/supabase";

interface SolarQuickAddPanelProps {
  onCreate: (result: ComponentResult) => void;
  onCancel: () => void;
}

const PANEL_TYPES = [
  { value: "rigid", label: "Rigid (glass/aluminium frame)", icon: "ri-layout-masonry-line" },
  { value: "flexible", label: "Flexible / semi-flexible", icon: "ri-stack-line" },
  { value: "portable", label: "Portable / folding blanket", icon: "ri-suitcase-line" },
  { value: "house", label: "House / residential panel", icon: "ri-home-4-line" },
  { value: "other", label: "Other / not sure", icon: "ri-question-line" },
];

function uid(): string {
  return `stub_solar_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function buildSolarStub(
  watts: number,
  type: string,
  qty: number,
  series: number,
  parallel: number,
  name: string,
  voc: number | null,
  vmp: number | null,
  isc: number | null,
  imp: number | null,
): ComponentResult {
  const typeLabel = PANEL_TYPES.find((t) => t.value === type)?.label ?? "Panel";
  return {
    id: uid(),
    brand: "Unknown / Generic",
    model_name: `${watts}W ${typeLabel.split(" / ")[0].toLowerCase()} (generic)`,
    category: "solar_panel",
    tier: "community",
    price_aud: null,
    voltage_v: vmp ?? null,
    capacity_ah: null,
    continuous_watts: watts,
    peak_watts: null,
    max_pv_input_watts: null,
    mppt_charge_current_a: null,
    output_current_a: null,
    chemistry: null,
    warranty_years: null,
    image_url: null,
    notes: `User-added generic panel. Type: ${typeLabel}. Qty: ${qty}, ${series}S${parallel}P.`,
    max_discharge_current_a: null,
    max_charge_current_a: null,
    voc_v: voc,
    isc_a: isc,
    vmp_v: vmp,
    imp_a: imp,
    watt_peak_wp: watts,
    input_voltage_v: null,
    output_voltage_v: null,
    inverter_type: null,
    max_pv_voltage_v: null,
    battery_voltage_range: null,
    input_voltage_range_v: null,
    dual_battery_support: null,
    smart_alternator_compatible: null,
    series_allowed: null,
    max_parallel_strings: null,
    capabilities: ["solar_generation"],
    specs: [
      ...(voc != null ? [{ spec_key: "voc", spec_value: voc, spec_text: null, unit: "V" }] : []),
      ...(vmp != null ? [{ spec_key: "vmp", spec_value: vmp, spec_text: null, unit: "V" }] : []),
      ...(isc != null ? [{ spec_key: "isc", spec_value: isc, spec_text: null, unit: "A" }] : []),
      ...(imp != null ? [{ spec_key: "imp", spec_value: imp, spec_text: null, unit: "A" }] : []),
      { spec_key: "watt_peak", spec_value: watts, spec_text: null, unit: "W" },
    ],
    userQty: qty,
    seriesCount: series,
    parallelCount: parallel,
    mounting: type as "roof_fixed" | "tilt" | "portable" | "ground",
  };
}

export default function SolarQuickAddPanel({ onCreate, onCancel }: SolarQuickAddPanelProps) {
  const [subMode, setSubMode] = useState<"basic" | "full" | "scan" | "menu">("menu");
  const [watts, setWatts] = useState("");
  const [panelType, setPanelType] = useState("rigid");
  const [qty, setQty] = useState("1");
  const [series, setSeries] = useState("1");
  const [parallel, setParallel] = useState("1");
  const [name, setName] = useState("");
  const [voc, setVoc] = useState("");
  const [vmp, setVmp] = useState("");
  const [isc, setIsc] = useState("");
  const [imp, setImp] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const canSubmitBasic = parseInt(watts, 10) > 0 && parseInt(qty, 10) > 0;

  const handleSubmitBasic = () => {
    if (!canSubmitBasic) return;
    const w = parseInt(watts, 10);
    const q = parseInt(qty, 10);
    const s = Math.max(1, parseInt(series, 10) || 1);
    const p = Math.max(1, parseInt(parallel, 10) || 1);
    const result = buildSolarStub(w, panelType, q, s, p, name || "Solar array", null, null, null, null);
    onCreate(result);
  };

  const handleSubmitFull = () => {
    const w = parseInt(watts, 10) || 0;
    const q = parseInt(qty, 10) || 1;
    const s = Math.max(1, parseInt(series, 10) || 1);
    const p = Math.max(1, parseInt(parallel, 10) || 1);
    const result = buildSolarStub(
      w || 200,
      panelType,
      q,
      s,
      p,
      name || "Solar array",
      voc ? parseFloat(voc) : null,
      vmp ? parseFloat(vmp) : null,
      isc ? parseFloat(isc) : null,
      imp ? parseFloat(imp) : null,
    );
    onCreate(result);
  };

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setScanError(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const { data, error } = await supabase.functions.invoke("ocr-receipt", {
        body: {
          image: base64,
          prompt:
            "Read the solar panel specifications label. Return ONLY a JSON object with these exact keys: brand (string or null), model (string or null), watt_peak (number or null), voc (number or null), vmp (number or null), isc (number or null), imp (number or null). Do not include any other text.",
        },
      });

      if (error) throw error;

      const parsed = typeof data === "string" ? JSON.parse(data) : data;
      if (parsed.brand) setName(parsed.brand + (parsed.model ? ` ${parsed.model}` : ""));
      if (parsed.watt_peak) setWatts(String(parsed.watt_peak));
      if (parsed.voc) setVoc(String(parsed.voc));
      if (parsed.vmp) setVmp(String(parsed.vmp));
      if (parsed.isc) setIsc(String(parsed.isc));
      if (parsed.imp) setImp(String(parsed.imp));
      setSubMode("full");
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Could not read label. Try manual entry.");
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }, []);

  if (subMode === "menu") {
    return (
      <div className="rounded-2xl border p-5 space-y-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
            <i className="ri-sun-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Can&apos;t find your panel?</p>
            <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Solar panels are often unbranded or the sticker fades. Pick the option that matches what you know.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            onClick={() => setSubMode("basic")}
            className="flex flex-col items-center gap-2 p-4 rounded-xl border cursor-pointer transition-all hover:opacity-80 text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
              <i className="ri-flashlight-line text-lg" style={{ color: "var(--color-build)" }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>I know the wattage</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Just watts, type &amp; quantity</p>
          </button>

          <button
            onClick={() => setSubMode("full")}
            className="flex flex-col items-center gap-2 p-4 rounded-xl border cursor-pointer transition-all hover:opacity-80 text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}>
              <i className="ri-file-list-3-line text-lg" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>I have the specs</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Voc, Vmp, Isc, Imp</p>
          </button>

          <button
            onClick={() => { setSubMode("scan"); fileRef.current?.click(); }}
            className="flex flex-col items-center gap-2 p-4 rounded-xl border cursor-pointer transition-all hover:opacity-80 text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
              <i className="ri-camera-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Scan the label</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Photo of panel sticker</p>
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileSelect}
        />

        <button
          onClick={onCancel}
          className="w-full py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all"
          style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-alt)" }}
        >
          <i className="ri-arrow-left-line mr-1" /> Back to search
        </button>
      </div>
    );
  }

  if (subMode === "scan") {
    return (
      <div className="rounded-2xl border p-5 space-y-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
            <i className="ri-camera-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Scan panel label</p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Take a clear photo of the panel sticker</p>
          </div>
        </div>

        {scanning ? (
          <div className="flex items-center gap-3 py-6 justify-center">
            <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-learn)" }} />
            <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>Reading label…</p>
          </div>
        ) : scanError ? (
          <div className="rounded-xl p-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" }}>
            <i className="ri-error-warning-line text-sm mt-0.5" style={{ color: "var(--color-danger)" }} />
            <div className="flex-1">
              <p className="text-xs" style={{ color: "var(--color-danger)" }}>{scanError}</p>
              <button
                onClick={() => { setScanError(null); fileRef.current?.click(); }}
                className="mt-2 text-[11px] font-bold cursor-pointer"
                style={{ color: "var(--color-learn)" }}
              >
                <i className="ri-camera-line mr-1" /> Try again
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileSelect}
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed text-sm font-bold cursor-pointer transition-all"
              style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-camera-line" />
              Take photo of panel sticker
            </button>
            <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-0.5" />
              Make sure the text is readable — good lighting, no glare.
            </p>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubMode("menu")}
            className="flex-1 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all border"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
          >
            <i className="ri-arrow-left-line mr-1" /> Back
          </button>
          <button
            onClick={() => setSubMode("full")}
            className="flex-1 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all"
            style={{ color: "white", background: "var(--color-learn)" }}
          >
            <i className="ri-pencil-line mr-1" /> Enter manually
          </button>
        </div>
      </div>
    );
  }

  const isBasic = subMode === "basic";

  return (
    <div className="rounded-2xl border p-5 space-y-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
          <i className={`${isBasic ? "ri-flashlight-line" : "ri-file-list-3-line"} text-lg`} style={{ color: isBasic ? "var(--color-build)" : "var(--color-success)" }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            {isBasic ? "Add panel by wattage" : "Add panel with full specs"}
          </p>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
            {isBasic
              ? "Wattage is the only thing that matters for most checks."
              : "Enter what you see on the panel sticker for precise controller matching."}
          </p>
        </div>
      </div>

      {/* Wattage */}
      <div>
        <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>
          Watts per panel <span style={{ color: "var(--color-danger)" }}>*</span>
        </label>
        <div className="grid grid-cols-4 gap-2">
          {[100, 175, 200, 300, 400, 500].map((w) => (
            <button
              key={w}
              onClick={() => setWatts(String(w))}
              className="py-2 rounded-lg text-xs font-bold border cursor-pointer transition-all"
              style={{
                borderColor: parseInt(watts, 10) === w ? "var(--color-build)" : "var(--color-surface-border)",
                background: parseInt(watts, 10) === w ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "var(--color-card)",
                color: parseInt(watts, 10) === w ? "var(--color-build)" : "var(--color-ink-muted)",
              }}
            >
              {w}W
            </button>
          ))}
        </div>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={watts}
          onChange={(e) => setWatts(e.target.value.replace(/\D/g, ""))}
          placeholder="Or type exact wattage…"
          className="w-full mt-2 rounded-lg px-3 py-2.5 text-sm border outline-none"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
        />
      </div>

      {/* Panel type */}
      <div>
        <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Panel type</label>
        <div className="grid grid-cols-2 gap-2">
          {PANEL_TYPES.map((t) => (
            <button
              key={t.value}
              onClick={() => setPanelType(t.value)}
              className="flex items-center gap-2 p-2.5 rounded-lg border text-left cursor-pointer transition-all"
              style={{
                borderColor: panelType === t.value ? "var(--color-build)" : "var(--color-surface-border)",
                background: panelType === t.value ? "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))" : "var(--color-card)",
                color: panelType === t.value ? "var(--color-build)" : "var(--color-ink-muted)",
              }}
            >
              <i className={`${t.icon} text-sm`} />
              <span className="text-xs font-semibold">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quantity + wiring */}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Quantity</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-lg px-3 py-2 text-sm border outline-none text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
        </div>
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Series</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={series}
            onChange={(e) => setSeries(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-lg px-3 py-2 text-sm border outline-none text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
        </div>
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Parallel</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={parallel}
            onChange={(e) => setParallel(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-lg px-3 py-2 text-sm border outline-none text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
        </div>
      </div>

      {/* Name */}
      <div>
        <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Label (optional)</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Roof panels, Portable blanket…"
          className="w-full rounded-lg px-3 py-2.5 text-sm border outline-none"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
        />
      </div>

      {/* Full specs extra fields */}
      {!isBasic && (
        <div className="grid grid-cols-2 gap-3 pt-2" style={{ borderTop: "1px dashed var(--color-border)" }}>
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Voc (open circuit V)</label>
            <input
              type="text"
              inputMode="decimal"
              value={voc}
              onChange={(e) => setVoc(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="e.g. 24.3"
              className="w-full rounded-lg px-3 py-2 text-sm border outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Vmp (max power V)</label>
            <input
              type="text"
              inputMode="decimal"
              value={vmp}
              onChange={(e) => setVmp(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="e.g. 20.4"
              className="w-full rounded-lg px-3 py-2 text-sm border outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Isc (short circuit A)</label>
            <input
              type="text"
              inputMode="decimal"
              value={isc}
              onChange={(e) => setIsc(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="e.g. 10.2"
              className="w-full rounded-lg px-3 py-2 text-sm border outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Imp (max power A)</label>
            <input
              type="text"
              inputMode="decimal"
              value={imp}
              onChange={(e) => setImp(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="e.g. 9.8"
              className="w-full rounded-lg px-3 py-2 text-sm border outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => setSubMode("menu")}
          className="px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-all border"
          style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
        >
          <i className="ri-arrow-left-line mr-1" /> Back
        </button>
        <button
          onClick={isBasic ? handleSubmitBasic : handleSubmitFull}
          disabled={isBasic && !canSubmitBasic}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold text-white cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: isBasic ? "var(--color-build)" : "var(--color-success)" }}
        >
          <i className="ri-add-line" />
          {isBasic ? "Add generic panel" : "Add with specs"}
        </button>
      </div>
    </div>
  );
}