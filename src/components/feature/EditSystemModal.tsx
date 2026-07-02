/**
 * EditSystemModal — feature-parity update
 * - Voltage inference banner (identity tab)
 * - Voice mic on text inputs (nickname, location hint)
 * - Live component status strip (green ticks / gaps)
 * - Description-based re-parse nudge
 */
import { useState, useEffect, useCallback, useRef } from "react";
import type {
  OffGridSystem,
  SystemType,
  VoltageNum,
  BuildStatus,
  PrimaryUse,
  AlternatorInfo,
} from "@/lib/systemData";
import {
  SYSTEM_TYPE_META,
  BUILD_STATUS_META,
  PRIMARY_USE_META,
  generateAutoName,
} from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import VehicleSearch, { VehicleSelection } from "@/components/setup/VehicleSearch";
import VinDecoder, { type VinResult } from "@/components/intake/VinDecoder";
import { inferVoltage } from "@/components/intake/inferVoltage";
import { VoltageInferenceBanner } from "@/components/intake/ReviewStep";
import { useIsMobile } from "@/hooks/useMediaQuery";
import LiveParseStrip from "@/components/intake/LiveParseStrip";
import type { ParsedResult } from "@/components/intake/IntakeTypes";

interface Props {
  system: OffGridSystem;
  onSave: (patch: Partial<OffGridSystem>) => Promise<void>;
  onClose: () => void;
}

const SUPPORTED_VOLTAGES: VoltageNum[] = [12, 24];
const VEHICLE_TYPES: SystemType[] = ["van", "rv", "ute", "marine"];

function extractNickname(system: OffGridSystem): string {
  if (system.name.includes(" · ")) return "";
  const auto = generateAutoName(system);
  if (system.name === auto) return "";
  return system.name;
}

type TabId = "identity" | "vehicle" | "alternator" | "usage";

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "identity",   label: "Build",      icon: "ri-settings-3-line" },
  { id: "vehicle",    label: "Vehicle",    icon: "ri-car-line" },
  { id: "alternator", label: "Alternator", icon: "ri-flashlight-line" },
  { id: "usage",      label: "Usage",      icon: "ri-calendar-2-line" },
];

// ─── Voice hook ───────────────────────────────────────────────────────────────
function useVoiceInput(onResult: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognition | null>(null);
  const supported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const toggle = useCallback(() => {
    if (!supported) return;
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    const SR =
      (window as unknown as Record<string, unknown>).SpeechRecognition as typeof SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition as typeof SpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = false; rec.interimResults = false; rec.lang = "en-AU";
    rec.onresult = (e: SpeechRecognitionEvent) => {
      onResult(Array.from(e.results).map((r) => r[0].transcript).join(" "));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec; rec.start(); setListening(true);
  }, [listening, supported, onResult]);

  useEffect(() => () => recRef.current?.stop(), []);
  return { listening, toggle, supported };
}

function MicBtn({
  onResult,
  color,
}: {
  onResult: (t: string) => void;
  color: string;
}) {
  const { listening, toggle, supported } = useVoiceInput(onResult);
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      title={listening ? "Stop" : "Speak"}
      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-all whitespace-nowrap flex-shrink-0"
      style={
        listening
          ? { background: "rgba(239,68,68,0.08)", borderColor: "rgba(239,68,68,0.35)", color: "var(--color-danger)" }
          : { background: `${color}08`, borderColor: `${color}30`, color }
      }
    >
      <i className={`${listening ? "ri-stop-circle-line" : "ri-mic-line"} text-[10px]`} />
      {listening ? "Stop" : "Speak"}
      {listening && (
        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
      )}
    </button>
  );
}

// ─── Component status strip ───────────────────────────────────────────────────
interface StatusItem {
  key: string;
  label: string;
  icon: string;
  iconColor: string;
  known: boolean;
  detail?: string;
  missingHint?: string;
}

function ComponentStatusStrip({
  system,
  color,
}: {
  system: OffGridSystem;
  color: string;
}) {
  const ec = system.existingComponents;

  const items: StatusItem[] = [
    {
      key: "battery",
      label: "Battery",
      icon: "ri-battery-line",
      iconColor: "var(--color-success)",
      known: !!(ec?.battery?.brand && ec?.battery?.ah),
      detail: ec?.battery
        ? `${ec.battery.brand} · ${ec.battery.ah}Ah × ${ec.battery.qty ?? 1}`
        : undefined,
      missingHint: "Brand & capacity missing — affects sizing",
    },
    {
      key: "panels",
      label: "Solar",
      icon: "ri-sun-line",
      iconColor: "var(--color-warning-alt)",
      known: !!(ec?.panels?.brand && ec?.panels?.watts),
      detail: ec?.panels
        ? `${ec.panels.brand} · ${ec.panels.watts}W × ${ec.panels.qty ?? 1}`
        : undefined,
      missingHint: "Panel brand & wattage missing",
    },
    {
      key: "mppt",
      label: "MPPT",
      icon: "ri-cpu-line",
      iconColor: "var(--color-warning)",
      known: !!(ec?.mppt?.brand && ec?.mppt?.maxChargeA),
      detail: ec?.mppt
        ? `${ec.mppt.brand} · ${ec.mppt.maxChargeA}A`
        : undefined,
      missingHint: "Controller brand & amps missing",
    },
    {
      key: "inverter",
      label: "Inverter",
      icon: "ri-flashlight-line",
      iconColor: "#818cf8",
      known: !!(ec?.inverter?.brand && ec?.inverter?.watts),
      detail: ec?.inverter
        ? `${ec.inverter.brand} · ${ec.inverter.watts}W`
        : undefined,
      missingHint: "Inverter brand & watts missing",
    },
    {
      key: "dcdc",
      label: "DC-DC",
      icon: "ri-refresh-line",
      iconColor: "#38bdf8",
      known: !!(ec?.dcdc?.brand),
      detail: ec?.dcdc ? `${ec.dcdc.brand}${ec.dcdc.outputA ? ` · ${ec.dcdc.outputA}A` : ""}` : undefined,
      missingHint: "DC-DC charger not recorded",
    },
    {
      key: "alternator",
      label: "Alternator",
      icon: "ri-car-line",
      iconColor: "var(--color-community)",
      // DCDC in atomic inventory implies alternator is in use
      known: !!(system.alternator?.hasAlternator && system.alternator?.alternatorAmps) ||
        (() => {
          const aiRaw = (system as Record<string, unknown> & { atomicInventory?: Record<string, unknown> }).atomicInventory;
          const dcdcArr = (aiRaw?.dcdcChargers as unknown[] | undefined) ?? [];
          return dcdcArr.length > 0;
        })(),
      detail: system.alternator?.hasAlternator
        ? `${system.alternator.alternatorAmps}A · ${system.alternator.alternatorType}`
        : undefined,
      missingHint: system.alternator === null ? "Not set — add in Alternator tab" : undefined,
    },
  ];

  const knownCount = items.filter((i) => i.known).length;
  const total = items.length;

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ borderColor: "var(--color-surface-border)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 py-2 border-b"
        style={{ background: "#faf8f4", borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-2">
          <i className="ri-sparkling-2-line text-xs" style={{ color }} />
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
            Component status
          </p>
        </div>
        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
          style={{
            background: knownCount === total ? "rgba(34,197,94,0.1)" : `${color}10`,
            color: knownCount === total ? "var(--color-success)" : color,
          }}
        >
          {knownCount}/{total} known
        </span>
      </div>

      {/* Items */}
      <div className="px-3 py-2 flex flex-col gap-1.5">
        {items.map((item) => (
          <div key={item.key} className="flex items-center gap-2.5">
            {/* Status dot */}
            <div
              className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
              style={{
                background: item.known ? "rgba(34,197,94,0.12)" : "rgba(249,115,22,0.10)",
              }}
            >
              <i
                className={`${item.known ? "ri-check-line" : "ri-question-line"} text-[9px]`}
                style={{ color: item.known ? "var(--color-success)" : "var(--color-warning)" }}
              />
            </div>

            {/* Icon */}
            <div
              className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
              style={{ background: `${item.iconColor}12` }}
            >
              <i className={`${item.icon} text-[10px]`} style={{ color: item.iconColor }} />
            </div>

            {/* Label + detail */}
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>
                {item.label}
              </span>
              {item.known && item.detail && (
                <span className="text-[9px] ml-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  {item.detail}
                </span>
              )}
              {!item.known && item.missingHint && (
                <span className="text-[9px] ml-1.5" style={{ color: "#c0895a" }}>
                  {item.missingHint}
                </span>
              )}
            </div>

            {item.known ? (
              <i className="ri-check-double-line text-[10px] flex-shrink-0" style={{ color: "var(--color-success)" }} />
            ) : (
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                style={{ background: "rgba(249,115,22,0.08)", color: "var(--color-warning)" }}
              >
                add
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Footer nudge */}
      {knownCount < total && (
        <div
          className="flex items-start gap-2 px-3 py-2 border-t"
          style={{ background: "rgba(249,115,22,0.04)", borderColor: "var(--color-surface-border)" }}
        >
          <i className="ri-information-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <p className="text-[9px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>
            Missing items are marked in orange. Edit them in{" "}
            <strong>My Systems → Equipment</strong> for better sizing accuracy.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function EditSystemModal({ system, onSave, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<TabId>("identity");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const isMobile = useIsMobile();

  // ── Identity ───────────────────────────────────────────────────────────────
  const [type, setType] = useState<SystemType>(system.type);
  const [voltage, setVoltage] = useState<VoltageNum>(system.voltage);
  const [voltageOverridden, setVoltageOverridden] = useState(false);
  const [powerMode, setPowerMode] = useState<"ac-dc" | "dc-only">(system.powerMode);
  const [nickname, setNickname] = useState<string>(() => extractNickname(system));

  // ── Vehicle ────────────────────────────────────────────────────────────────
  const [vehicleSelection, setVehicleSelection] = useState<VehicleSelection | null>(null);
  const [vehicleMake, setVehicleMake] = useState(system.vehicleMake ?? "");
  const [vehicleModel, setVehicleModel] = useState(system.vehicleModel ?? "");
  const [vehicleYear, setVehicleYear] = useState(system.vehicleYear ?? "");
  const [vehicleColor, setVehicleColor] = useState(system.vehicleColor ?? "");
  const [vehicleLengthM, setVehicleLengthM] = useState(system.vehicleLengthM ?? "");
  const [vehicleHeightM, setVehicleHeightM] = useState(system.vehicleHeightM ?? "");
  const [vehicleWidthM, setVehicleWidthM] = useState(system.vehicleWidthM ?? "");
  const [vehicleWeightKg, setVehicleWeightKg] = useState(system.vehicleWeightKg ?? "");

  // ── Alternator ─────────────────────────────────────────────────────────────
  const existingAlt = system.alternator;
  const [hasAlternator, setHasAlternator] = useState<boolean>(existingAlt?.hasAlternator ?? false);
  const [altAmps, setAltAmps] = useState<number>(existingAlt?.alternatorAmps ?? 80);
  const [altType, setAltType] = useState<"standard" | "smart" | "variable">(
    existingAlt?.alternatorType ?? "standard",
  );
  const [engineType, setEngineType] = useState<"diesel" | "petrol" | "outboard" | "inboard">(
    existingAlt?.engineType ?? "diesel",
  );
  const [vinResult, setVinResult] = useState<VinResult | null>(null);

  // ── Usage ──────────────────────────────────────────────────────────────────
  const [buildStatus, setBuildStatus] = useState<BuildStatus>(system.buildStatus ?? "planning");
  const [primaryUse, setPrimaryUse] = useState<PrimaryUse | null>(system.primaryUse ?? null);
  const [locationHint, setLocationHint] = useState(system.locationHint ?? "");

  // ── Re-describe state ───────────────────────────────────────────────────────
  const [redescribeText, setRedescribeText] = useState("");
  const [redescribeParsing, setRedescribeParsing] = useState(false);
  const [redescribeDone, setRedescribeDone] = useState(false);

  const handleRedescribeDeepResult = useCallback((result: ParsedResult) => {
    const detected: string[] = [];
    if (result.batteryBrand || result.batteryAh) detected.push("Battery");
    if (result.panelBrand || result.panelWatts) detected.push("Solar Panels");
    if (result.mpptBrand || result.mpptModel) detected.push("MPPT");
    if (result.inverterBrand || result.inverterWatts) detected.push("Inverter");
    if (result.dcdcBrand || result.dcdcOutputA) detected.push("DC-DC Charger");
    if (result.alternatorAmps || result.alternatorType) detected.push("Alternator");
    if (result.vehicleMake || result.vehicleYear) detected.push("Vehicle");

    if (detected.length > 0) {
      showToast(`Detected: ${detected.join(", ")}. Edit in Equipment tab to apply.`, "info");
    } else {
      showToast("AI couldn’t identify any components — try adding more detail (brand, model, specs)", "info");
    }
    setRedescribeDone(true);
  }, [showToast]);

  // ── Voltage inference ──────────────────────────────────────────────────────
  const ec = system.existingComponents;
  const voltageInference = inferVoltage({
    buildType: type,
    batteryVoltage: ec?.battery?.voltageV ?? null,
    inverterWatts: ec?.inverter?.watts ?? null,
    mpptModel: ec?.mppt?.model ?? null,
    mpptMaxPvV: ec?.mppt?.maxPvV ?? null,
    panelWatts: ec?.panels?.watts ?? null,
    panelQty: ec?.panels?.qty ?? null,
    panelVoc: ec?.panels?.voc ?? null,
  });

  // Auto-apply inferred voltage unless user overrode
  useEffect(() => {
    if (!voltageOverridden) setVoltage(voltageInference.voltage);
  }, [voltageInference.voltage, voltageOverridden]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape" && !saving) onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [saving, onClose]);

  const handleVehicleChange = useCallback((sel: VehicleSelection | null) => {
    setVehicleSelection(sel);
    if (sel) { setVehicleMake(sel.make); setVehicleModel(sel.model); setVehicleYear(sel.year); }
  }, []);

  const handleVinResult = useCallback((r: VinResult) => {
    setVinResult(r);
    if (r.make) setVehicleMake(r.make);
    if (r.model) setVehicleModel(r.model);
    if (r.year) setVehicleYear(r.year);
    if (r.alternatorType === "smart" || r.alternatorType === "likely_smart") setAltType("smart");
    else setAltType("standard");
    if (r.fuelType.toLowerCase().includes("diesel")) setEngineType("diesel");
    else if (r.fuelType.toLowerCase().includes("petrol") || r.fuelType.toLowerCase().includes("gasoline")) setEngineType("petrol");
  }, []);

  const meta = SYSTEM_TYPE_META[type];
  const showVehicleTab = VEHICLE_TYPES.includes(type);

  const previewSystem: OffGridSystem = {
    ...system,
    type,
    voltage,
    color: meta.color,
    vehicleMake: vehicleMake.trim() || null,
    vehicleModel: vehicleModel.trim() || null,
    vehicleYear: vehicleYear || null,
    vehicleLengthM: vehicleLengthM ? parseFloat(vehicleLengthM as string) : null,
    vehicleHeightM: vehicleHeightM ? parseFloat(vehicleHeightM as string) : null,
    vehicleWidthM: vehicleWidthM ? parseFloat(vehicleWidthM as string) : null,
    vehicleWeightKg: vehicleWeightKg ? parseFloat(vehicleWeightKg as string) : null,
  };
  const autoName = generateAutoName(previewSystem);
  const finalName = nickname.trim() || autoName;

  const buildAlternator = (): AlternatorInfo | null => {
    if (!hasAlternator) return null;
    return { hasAlternator: true, alternatorAmps: altAmps, alternatorType: altType, engineType };
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave({
        type,
        voltage,
        color: meta.color,
        powerMode,
        name: finalName,
        vehicleMake: vehicleMake.trim() || null,
        vehicleModel: vehicleModel.trim() || null,
        vehicleYear: vehicleYear || null,
        vehicleColor: vehicleColor.trim() || null,
        vehicleLengthM: vehicleLengthM ? parseFloat(vehicleLengthM as string) : null,
        vehicleHeightM: vehicleHeightM ? parseFloat(vehicleHeightM as string) : null,
        vehicleWidthM: vehicleWidthM ? parseFloat(vehicleWidthM as string) : null,
        vehicleWeightKg: vehicleWeightKg ? parseFloat(vehicleWeightKg as string) : null,
        alternator: buildAlternator(),
        buildStatus,
        primaryUse,
        locationHint: locationHint.trim() || null,
        autonomyDays: system.autonomyDays ?? 2,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      setError("Couldn't save — check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const visibleTabs = TABS.filter((t) => t.id !== "vehicle" || showVehicleTab);

  return (
    <div className="fixed inset-0 z-[400]" style={{ background: "color-mix(in srgb, #000 45%, transparent)", backdropFilter: "blur(8px)" }} onClick={onClose}>
      {/* Side drawer on desktop, bottom sheet on mobile */}
      <div
        className={`fixed z-[401] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile
            ? "bottom-0 left-0 right-0 max-h-[85vh] rounded-t-2xl"
            : "top-0 right-0 h-full w-full"
        }`}
        style={{
          maxWidth: isMobile ? undefined : "540px",
          background: "var(--color-card)",
          border: "1px solid #e0dbd0",
          borderWidth: isMobile ? "1px 0 0 0" : "0 0 0 1px",
        }}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "#e0dbd0" }} />
          </div>
        )}
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0 border-b"
          style={{ borderColor: "var(--color-surface-border)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${meta.color}15` }}
            >
              <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                Edit Build
              </h2>
              <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
                {finalName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer transition-colors"
            style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex border-b flex-shrink-0 px-5"
          style={{ borderColor: "var(--color-surface-border)", background: "#fafaf8" }}
        >
          {visibleTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center gap-1.5 px-3 py-3 text-[11px] font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap"
                style={{
                  borderBottomColor: isActive ? meta.color : "transparent",
                  color: isActive ? meta.color : "#9a9a8a",
                }}
              >
                <i className={`${tab.icon} text-xs`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-5 py-5 flex flex-col gap-4">

          {/* ── IDENTITY TAB ── */}
          {activeTab === "identity" && (
            <>
              {/* Component status strip */}
              <ComponentStatusStrip system={system} color={meta.color} />

              {/* Re-describe your build */}
              <div className="rounded-xl border overflow-hidden" style={{ borderColor: `${meta.color}25` }}>
                <div className="flex items-center justify-between px-3 py-2 border-b" style={{ background: `${meta.color}05`, borderColor: `${meta.color}15` }}>
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: `${meta.color}15` }}>
                      <i className="ri-sparkling-2-line text-[10px]" style={{ color: meta.color }} />
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: meta.color }}>Re-describe your build</p>
                  </div>
                  <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${meta.color}10`, color: meta.color }}>Updates component data</span>
                </div>
                <div className="px-3 py-3 flex flex-col gap-2">
                  <p className="text-[10px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>
                    Describe what you have — Off-Grid Advisor will update any components it can identify. Missing ones get flagged above.
                  </p>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>What’s in your system?</label>
                    <MicBtn color={meta.color} onResult={(t) => setRedescribeText((prev) => prev ? `${prev} ${t}` : t)} />
                  </div>
                  <textarea
                    value={redescribeText}
                    onChange={(e) => setRedescribeText(e.target.value)}
                    placeholder={`e.g. 200Ah Victron LiFePO4, 2×200W Renogy panels, 75/15 MPPT, 2000W inverter…`}
                    rows={3}
                    maxLength={600}
                    className="w-full px-3 py-2 rounded-xl text-xs outline-none resize-none transition-all"
                    style={{ background: "#f8f6f1", border: `1px solid ${redescribeText.trim().length > 5 ? `${meta.color}40` : "#e0dbd0"}`, color: "var(--color-ink)" }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = meta.color; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = redescribeText.trim().length > 5 ? `${meta.color}40` : "#e0dbd0"; }}
                  />
                  <div className="flex items-center justify-between">
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{redescribeText.length}/600</p>
                    {redescribeDone && (
                      <span className="flex items-center gap-1 text-[9px] font-bold" style={{ color: "var(--color-success)" }}>
                        <i className="ri-check-double-line text-[9px]" />Parsed — check component status above
                      </span>
                    )}
                  </div>

                  {/* Live parse strip */}
                  <LiveParseStrip
                    text={redescribeText}
                    buildType={type}
                    accentColor={meta.color}
                    onDeepResult={handleRedescribeDeepResult}
                  />

                  {redescribeText.trim().length > 20 && (
                    <button
                      type="button"
                      disabled={redescribeParsing}
                      onClick={async () => {
                        if (!redescribeText.trim()) return;
                        setRedescribeParsing(true);
                        try {
                          const { data, error: invokeErr } = await supabase.functions.invoke("express-build-intake", {
                            body: { textDescription: redescribeText, systemType: type, step: "full_text" },
                          });
                          if (invokeErr) {
                            const msg = invokeErr.message || "AI parsing failed — the service may be temporarily unavailable";
                            setError(msg);
                            showToast(msg, "error");
                          } else if (data && data.error) {
                            setError(data.error);
                            showToast(data.error, "error");
                          } else if (data) {
                            handleRedescribeDeepResult(data as ParsedResult);
                          } else {
                            setRedescribeDone(true);
                          }
                        } catch (err: unknown) {
                          const msg = err instanceof Error ? err.message : "Couldn’t reach the AI service — check your connection";
                          setError(msg);
                          showToast(msg, "error");
                        } finally {
                          setRedescribeParsing(false);
                        }
                      }}
                      className="flex items-center justify-center gap-2 w-full py-2 rounded-xl text-xs font-bold text-white cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap"
                      style={{ background: meta.color }}
                    >
                      {redescribeParsing
                        ? <><i className="ri-loader-4-line animate-spin text-xs" />Parsing…</>
                        : <><i className="ri-sparkling-2-line text-xs" />Parse with AI</>}
                    </button>
                  )}
                </div>
              </div>

              {/* System type */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  System Type
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    Object.entries(SYSTEM_TYPE_META) as [SystemType, typeof SYSTEM_TYPE_META[SystemType]][]
                  ).map(([id, m]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setType(id)}
                      className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-all cursor-pointer"
                      style={
                        type === id
                          ? { background: `${m.color}10`, borderColor: `${m.color}40` }
                          : { background: "#faf8f4", borderColor: "var(--color-surface-border)" }
                      }
                    >
                      <div
                        className="w-7 h-7 flex items-center justify-center rounded-lg"
                        style={{ background: `${m.color}15` }}
                      >
                        <i className={`${m.icon} text-sm`} style={{ color: m.color }} />
                      </div>
                      <span
                        className="text-[9px] font-semibold text-center leading-tight"
                        style={{ color: type === id ? m.color : "#6b7c6e" }}
                      >
                        {m.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Voltage — inference banner */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  System Voltage
                </p>
                {!voltageOverridden ? (
                  <VoltageInferenceBanner
                    voltage={voltageInference.voltage}
                    confidence={voltageInference.confidence}
                    reason={voltageInference.reason}
                    source={voltageInference.source}
                    color={meta.color}
                    onOverride={() => setVoltageOverridden(true)}
                  />
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      {SUPPORTED_VOLTAGES.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVoltage(v)}
                          className="flex-1 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer"
                          style={
                            voltage === v
                              ? { background: `${meta.color}10`, borderColor: `${meta.color}40`, color: meta.color }
                              : { background: "#faf8f4", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                          }
                        >
                          {v}V
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setVoltageOverridden(false)}
                      className="text-[9px] cursor-pointer self-start"
                      style={{ color: "var(--color-ink-faint)" }}
                    >
                      ← Back to suggestion
                    </button>
                  </div>
                )}
                {voltage !== system.voltage && (
                  <div
                    className="flex items-start gap-2 mt-2 px-3 py-2 rounded-xl"
                    style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)" }}
                  >
                    <i className="ri-alert-line text-[var(--color-warning)] text-xs flex-shrink-0 mt-0.5" />
                    <p className="text-[10px] leading-relaxed" style={{ color: "#92400e" }}>
                      Changing voltage affects all component sizing — review your battery, MPPT, and cable sizes after saving.
                    </p>
                  </div>
                )}
              </div>

              {/* Power mode */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  AC Appliances
                </p>
                <div className="flex gap-2">
                  {[
                    { v: "ac-dc" as const, label: "Yes — inverter needed", icon: "ri-flashlight-line" },
                    { v: "dc-only" as const, label: "No — DC only", icon: "ri-plug-line" },
                  ].map(({ v, label, icon }) => (
                    <button
                      key={v}
                      onClick={() => setPowerMode(v)}
                      className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer"
                      style={
                        powerMode === v
                          ? { background: `${meta.color}10`, borderColor: `${meta.color}40`, color: meta.color }
                          : { background: "#faf8f4", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                      }
                    >
                      <i className={`${icon} text-sm`} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nickname */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  Nickname <span className="font-normal text-[9px] normal-case">(optional)</span>
                </p>
                <div
                  className="rounded-xl border overflow-hidden"
                  style={{ borderColor: "var(--color-surface-border)" }}
                >
                  <div className="px-4 py-2.5 border-b" style={{ borderColor: "var(--color-surface-border)", background: "#faf8f4" }}>
                    <p className="text-[10px] text-[var(--color-ink-faint)] mb-0.5 font-semibold">Auto-generated name</p>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{autoName}</p>
                    <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                      Updates automatically as you add equipment
                    </p>
                  </div>
                  <div className="px-4 py-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                        Custom nickname
                      </label>
                      <MicBtn
                        color={meta.color}
                        onResult={(t) => setNickname(t.trim().slice(0, 20))}
                      />
                    </div>
                    <input
                      type="text"
                      value={nickname}
                      maxLength={20}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="e.g. Blue Beast, The Rig…"
                      className="w-full px-3 py-2 rounded-xl text-sm outline-none transition-all"
                      style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "var(--color-ink)" }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = meta.color; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = "#e0dbd0"; }}
                    />
                    {nickname.trim() ? (
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        Shows as <strong style={{ color: "var(--color-ink)" }}>&ldquo;{nickname.trim()}&rdquo;</strong>
                      </p>
                    ) : (
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        No nickname — auto-name will be shown
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── VEHICLE TAB ── */}
          {activeTab === "vehicle" && showVehicleTab && (
            <>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Vehicle
                </p>
                <VehicleSearch
                  setupType={type as "van" | "rv" | "marine" | "ute"}
                  color={meta.color}
                  currentVehicle={vehicleSelection}
                  onVehicleChange={handleVehicleChange}
                  theme="light"
                />
              </div>

              <VinDecoder color={meta.color} onResult={handleVinResult} />

              {/* Vehicle colour */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Colour <span className="font-normal normal-case">(optional)</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: "White", hex: "#f5f5f5", border: "#d0ccc6" },
                    { name: "Silver", hex: "#c0c0c0", border: "#a0a0a0" },
                    { name: "Black", hex: "#1c1c1c", border: "#1c1c1c" },
                    { name: "Grey", hex: "#808080", border: "#606060" },
                    { name: "Red", hex: "var(--color-danger)", border: "#b91c1c" },
                    { name: "Green", hex: "var(--color-success)", border: "var(--color-success)" },
                    { name: "Orange", hex: "#ea580c", border: "#c2410c" },
                    { name: "Beige", hex: "#d4b896", border: "#b89a78" },
                    { name: "Yellow", hex: "#ca8a04", border: "#a16207" },
                  ].map((c) => {
                    const isSel = vehicleColor === c.name;
                    return (
                      <button
                        key={c.name}
                        onClick={() => setVehicleColor(isSel ? "" : c.name)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                        style={
                          isSel
                            ? { borderColor: meta.color, background: `${meta.color}10`, color: meta.color }
                            : { borderColor: "var(--color-surface-border)", background: "#faf8f4", color: "var(--color-ink-muted)" }
                        }
                      >
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ background: c.hex, border: `1px solid ${c.border}` }}
                        />
                        {c.name}
                        {isSel && <i className="ri-check-line text-[9px]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vehicle dimensions for routing */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Vehicle Dimensions <span className="font-normal normal-case">(for safe routing)</span>
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--color-ink-muted)" }}>Length (m)</label>
                    <input type="number" step="0.1" value={vehicleLengthM} onChange={(e) => setVehicleLengthM(e.target.value)} placeholder="6.5" className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "#f8f6f1", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--color-ink-muted)" }}>Height (m)</label>
                    <input type="number" step="0.1" value={vehicleHeightM} onChange={(e) => setVehicleHeightM(e.target.value)} placeholder="2.8" className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "#f8f6f1", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--color-ink-muted)" }}>Width (m)</label>
                    <input type="number" step="0.1" value={vehicleWidthM} onChange={(e) => setVehicleWidthM(e.target.value)} placeholder="2.0" className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "#f8f6f1", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--color-ink-muted)" }}>Weight (kg)</label>
                    <input type="number" step="10" value={vehicleWeightKg} onChange={(e) => setVehicleWeightKg(e.target.value)} placeholder="3500" className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "#f8f6f1", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                  </div>
                </div>
                <p className="text-[9px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Used for route safety alerts — helps avoid low bridges and weight-limited roads
                </p>
              </div>

              {(vehicleMake || vehicleModel || vehicleYear) && (
                <div
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl border"
                  style={{ background: `${meta.color}06`, borderColor: `${meta.color}20` }}
                >
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${meta.color}15` }}
                  >
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                      {[vehicleYear, vehicleMake, vehicleModel].filter(Boolean).join(" ")}
                    </p>
                    {vehicleColor && (
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{vehicleColor}</p>
                    )}
                  </div>
                  {vinResult && (
                    <span
                      className="ml-auto text-[9px] px-2 py-0.5 rounded-full font-semibold"
                      style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}
                    >
                      VIN decoded
                    </span>
                  )}
                </div>
              )}
            </>
          )}

          {/* ── ALTERNATOR TAB ── */}
          {activeTab === "alternator" && (
            <>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Alternator charging
                </p>
                <div className="flex gap-2">
                  {[
                    { v: true,  label: "Has alternator",  icon: "ri-car-line" },
                    { v: false, label: "No alternator",   icon: "ri-close-circle-line" },
                  ].map(({ v, label, icon }) => (
                    <button
                      key={String(v)}
                      onClick={() => setHasAlternator(v)}
                      className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer"
                      style={
                        hasAlternator === v
                          ? { background: `${meta.color}10`, borderColor: `${meta.color}40`, color: meta.color }
                          : { background: "#faf8f4", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                      }
                    >
                      <i className={`${icon} text-sm`} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {hasAlternator && (
                <>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                      Alternator type
                    </p>
                    <div className="flex flex-col gap-2">
                      {[
                        { id: "standard" as const, label: "Standard fixed alternator",   desc: "Constant ~14.4V — most pre-2014 vehicles",                 icon: "ri-flashlight-line", color: "var(--color-success)" },
                        { id: "smart"    as const, label: "Smart / variable alternator", desc: "Variable 12.8–14.8V — requires DC-DC charger",              icon: "ri-cpu-line",        color: "var(--color-warning)" },
                        { id: "variable" as const, label: "Variable (EFB/AGM-managed)", desc: "ECU-managed voltage — charges starter battery only",        icon: "ri-settings-3-line", color: "var(--color-community)" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => setAltType(opt.id)}
                          className="flex items-start gap-3 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer"
                          style={
                            altType === opt.id
                              ? { background: `${opt.color}08`, borderColor: `${opt.color}35` }
                              : { background: "#faf8f4", borderColor: "var(--color-surface-border)" }
                          }
                        >
                          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${opt.color}15` }}>
                            <i className={`${opt.icon} text-sm`} style={{ color: opt.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold" style={{ color: altType === opt.id ? "#1c2b1e" : "#4a5a4e" }}>{opt.label}</p>
                            <p className="text-[10px] leading-snug mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                          </div>
                          {altType === opt.id && (
                            <div className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 mt-1" style={{ background: opt.color }}>
                              <i className="ri-check-line text-[9px] text-white" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <VinDecoder color={meta.color} onResult={handleVinResult} />

                  {vinResult && (
                    <div
                      className="flex items-start gap-2 px-3 py-2.5 rounded-xl"
                      style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}
                    >
                      <i className="ri-check-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                      <p className="text-[10px] leading-snug" style={{ color: "var(--color-success)" }}>
                        VIN decoded — alternator type updated to match your {vinResult.year} {vinResult.make} {vinResult.model}.
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                      Alternator output (amps)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[60, 80, 100, 120, 150, 180, 200].map((a) => (
                        <button
                          key={a}
                          onClick={() => setAltAmps(a)}
                          className="px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                          style={
                            altAmps === a
                              ? { background: `${meta.color}10`, borderColor: `${meta.color}40`, color: meta.color }
                              : { background: "#faf8f4", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                          }
                        >
                          {a}A
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
                      Typically on the alternator sticker. Vans/utes: 80–120A. Trucks: 120–200A.
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                      Engine type
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { v: "diesel"   as const, label: "Diesel" },
                        { v: "petrol"   as const, label: "Petrol" },
                        { v: "outboard" as const, label: "Outboard" },
                        { v: "inboard"  as const, label: "Inboard" },
                      ].map(({ v, label }) => (
                        <button
                          key={v}
                          onClick={() => setEngineType(v)}
                          className="px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                          style={
                            engineType === v
                              ? { background: `${meta.color}10`, borderColor: `${meta.color}40`, color: meta.color }
                              : { background: "#faf8f4", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(altType === "smart" || altType === "variable") && (
                    <div
                      className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl"
                      style={{ background: "rgba(249,115,22,0.07)", border: "1px solid rgba(249,115,22,0.2)" }}
                    >
                      <i className="ri-alert-line text-[var(--color-warning)] text-sm flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[10px] font-bold" style={{ color: "#c2410c" }}>DC-DC charger required</p>
                        <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "#9a3412" }}>
                          Smart/variable alternators need a DC-DC (DCDC) charger between the starter battery and leisure battery.
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {!hasAlternator && (
                <div
                  className="flex items-start gap-3 px-3 py-2.5 rounded-xl"
                  style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}
                >
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    No alternator — solar and/or shore power only. DC-DC charger tools won&apos;t apply.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ── USAGE TAB ── */}
          {activeTab === "usage" && (
            <>
              {/* Build status */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Build status
                </p>
                <div className="flex flex-col gap-2">
                  {(Object.entries(BUILD_STATUS_META) as [BuildStatus, typeof BUILD_STATUS_META[BuildStatus]][]).map(([id, m]) => (
                    <button
                      key={id}
                      onClick={() => setBuildStatus(id)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                      style={
                        buildStatus === id
                          ? { background: `${m.color}08`, borderColor: `${m.color}30` }
                          : { background: "#faf8f4", borderColor: "var(--color-surface-border)" }
                      }
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${m.color}15` }}>
                        <i className={`${m.icon} text-sm`} style={{ color: m.color }} />
                      </div>
                      <span className="text-sm font-semibold" style={{ color: buildStatus === id ? "#1c2b1e" : "#7a8a7c" }}>{m.label}</span>
                      {buildStatus === id && (
                        <div className="ml-auto w-4 h-4 flex items-center justify-center rounded-full" style={{ background: m.color }}>
                          <i className="ri-check-line text-[9px] text-white" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary use */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Primary use <span className="font-normal normal-case">(optional)</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.entries(PRIMARY_USE_META) as [PrimaryUse, typeof PRIMARY_USE_META[PrimaryUse]][]).map(([id, m]) => (
                    <button
                      key={id}
                      onClick={() => setPrimaryUse(primaryUse === id ? null : id)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer"
                      style={
                        primaryUse === id
                          ? { background: `${meta.color}10`, borderColor: `${meta.color}35`, color: meta.color }
                          : { background: "#faf8f4", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                      }
                    >
                      <i className={`${m.icon} text-sm`} />
                      <span className="text-xs font-semibold">{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Location hint with voice */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Where do you use it? <span className="font-normal normal-case">(optional)</span>
                </p>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>City, region, or country</p>
                  <MicBtn
                    color={meta.color}
                    onResult={(t) => setLocationHint((prev) => prev ? `${prev} ${t}` : t)}
                  />
                </div>
                <input
                  type="text"
                  value={locationHint}
                  onChange={(e) => setLocationHint(e.target.value)}
                  placeholder="e.g. Byron Bay, NSW · or just 'Australia'"
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none transition-all"
                  style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "var(--color-ink)" }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = meta.color; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "#e0dbd0"; }}
                />
                <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                  Helps with solar estimates and location-specific advice
                </p>
              </div>
            </>
          )}

          {error && (
            <div
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
              style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)" }}
            >
              <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0" />
              <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-4 border-t flex-shrink-0 flex gap-3"
          style={{ borderColor: "var(--color-surface-border)", background: "#fafaf8" }}
        >
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background: meta.color }}
          >
            {saving ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <i className="ri-check-line text-sm" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
