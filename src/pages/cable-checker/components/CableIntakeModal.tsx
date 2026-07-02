import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { hexAlpha } from "@/lib/palette";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import type { InstallMethod, InsulationType } from "@/pages/cable-checker/cableData";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface IntakeResult {
  deviceType: DeviceType;
  deviceLabel: string;
  watts: number | null;
  amps: number;
  systemVoltage: 12 | 24;
  isLithium: boolean;
  positiveLength: number;
  negativeLength: number;
  totalRoundTripMeters: number;
  installMethods: InstallMethod[];
  insulationType: InsulationType;
  topology: Topology;
  isMotorLoad: boolean;
  isIntermittent: boolean;
  isBidirectional: boolean;
  isAlternatorRun: boolean;
  chassisNegative: boolean;
  isCriticalCircuit: boolean;
  explanation: string;
  systemName?: string;
  systemId?: string;
  componentLabel?: string;
  setupType?: string;
  locationCountry?: string;
  // Manual override: user entered their own cable & fuse specs
  manualOverride?: boolean;
  manualCableMm2?: number;
  manualCableLabel?: string;
  manualFuseSize?: number;
  manualFuseType?: string;
}

type DeviceType = "inverter" | "inverter-charger" | "mppt" | "dcdc" | "winch" | "alternator-input" | "bilge-pump" | "bow-thruster" | "other";
export type { DeviceType };
type Topology = "battery-direct" | "busbar-same-gauge" | "busbar-smaller-branch";
type Step = "build-select" | "device" | "power" | "system" | "topology" | "length" | "install" | "review" | "loading";

interface SavedComponent {
  id: string;
  label: string;
  category: string;
  watts?: number;
  amps?: number;
}

export interface SystemHint {
  id: string;
  name: string;
  voltage: 12 | 24;
  isLithium: boolean;
  components: SavedComponent[];
  setupType?: string;
  locationCountry?: string;
}

/** Pre-fill from rig hub — skips device/power/system selection */
export interface CableRunPrefill {
  deviceType: DeviceType;
  amps: number;
  watts: number | null;
  systemVoltage: 12 | 24;
  isLithium: boolean;
  runLabel: string;
}

interface CableIntakeModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: (result: IntakeResult) => void;
  systemHint: SystemHint | null;
  allSystems: SystemHint[];
  prefill?: CableRunPrefill;
}

// ── Device type config ────────────────────────────────────────────────────────
const BASE_DEVICE_TYPES: { id: DeviceType; label: string; icon: string; inputUnit: "watts" | "amps"; hint: string; bidirectional?: boolean; alternatorRun?: boolean; marineOnly?: boolean }[] = [
  { id: "inverter", label: "Inverter", icon: "ri-flashlight-line", inputUnit: "watts", hint: "e.g. 2000W, 3000W — the wattage on the label" },
  { id: "inverter-charger", label: "Inverter-Charger", icon: "ri-refresh-line", inputUnit: "watts", hint: "e.g. Victron Multiplus 3000 — size by inverting capacity", bidirectional: true },
  { id: "mppt", label: "MPPT / Solar Charger", icon: "ri-sun-line", inputUnit: "amps", hint: "e.g. 60A, 100A — the charge current output" },
  { id: "dcdc", label: "DC-DC Charger", icon: "ri-battery-charge-line", inputUnit: "amps", hint: "e.g. 40A, 60A — the output current to your leisure battery" },
  { id: "alternator-input", label: "Alternator → DC-DC Input", icon: "ri-car-line", inputUnit: "amps", hint: "The cable from your alternator to the DC-DC charger input", alternatorRun: true },
  { id: "winch", label: "Winch / High-Draw", icon: "ri-settings-3-line", inputUnit: "amps", hint: "e.g. 400A — use the rated stall current" },
  { id: "bilge-pump", label: "Bilge Pump", icon: "ri-water-flash-line", inputUnit: "amps", hint: "e.g. 8A, 15A — check the pump's rated current", marineOnly: true },
  { id: "bow-thruster", label: "Bow Thruster", icon: "ri-ship-line", inputUnit: "amps", hint: "e.g. 80A, 120A — use the rated current from the manual", marineOnly: true },
  { id: "other", label: "Something Else", icon: "ri-more-line", inputUnit: "amps", hint: "Enter the continuous DC current in amps" },
];

const INSTALL_OPTIONS: { id: InstallMethod; label: string; icon: string; hint: string; derating: number }[] = [
  { id: "bundled", label: "Bundled with other cables", icon: "ri-stack-line", hint: "Most common in vans — cables zip-tied or loomed together", derating: 0.70 },
  { id: "free-air", label: "Open air, not bundled", icon: "ri-cloud-windy-line", hint: "Hanging freely with good airflow on all sides", derating: 1.0 },
  { id: "conduit", label: "Through conduit or trunking", icon: "ri-git-branch-line", hint: "PVC conduit, cable duct, corrugated conduit", derating: 0.80 },
  { id: "engine-bay", label: "Near engine / hot area", icon: "ri-temp-hot-line", hint: "Alternator cables, near exhaust — high ambient temp", derating: 0.60 },
  { id: "insulation", label: "Behind insulation panels", icon: "ri-home-4-line", hint: "Inside walls, spray foam — worst case for heat", derating: 0.50 },
];

// ── Country → standard mapping ────────────────────────────────────────────────
function getStandardForCountry(country: string | null | undefined): { primary: string; secondary: string } {
  if (!country) return { primary: "AS/NZS 3008.1", secondary: "IEC 60228" };
  const c = country.toUpperCase();
  if (c === "AU" || c === "NZ" || c === "AUS" || c === "NZL") return { primary: "AS/NZS 3008.1", secondary: "IEC 60228" };
  if (c === "US" || c === "CA" || c === "USA" || c === "CAN") return { primary: "ABYC E-11 / NEC 310", secondary: "UL 248" };
  if (c === "GB" || c === "IE" || c === "UK") return { primary: "BS 7671", secondary: "IEC 60364" };
  if (["DE", "FR", "IT", "ES", "NL", "BE", "AT", "CH", "SE", "NO", "DK", "FI"].includes(c)) return { primary: "IEC 60364", secondary: "IEC 60228" };
  return { primary: "IEC 60228", secondary: "AS/NZS 3008.1" };
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function wattsToAmps(watts: number, voltage: 12 | 24, efficiency = 0.9): number {
  return Math.round((watts / voltage / efficiency) * 10) / 10;
}

function stepLabel(step: Step): string {
  const map: Record<Step, string> = {
    "build-select": "Choose your rig",
    device: "What are you wiring?",
    power: "How much power?",
    system: "Your system",
    topology: "Cable layout",
    length: "Cable length",
    install: "How does it run?",
    review: "Review",
    loading: "Configuring...",
  };
  return map[step];
}

function buildSteps(hasSystemHint: boolean, isMarine: boolean): Step[] {
  const base: Step[] = ["device", "power"];
  if (!hasSystemHint) base.push("system");
  base.push("topology", "length", "install", "review");
  return base;
}

// ── Main modal ────────────────────────────────────────────────────────────────
export default function CableIntakeModal({ open, onClose, onComplete, systemHint, allSystems, prefill }: CableIntakeModalProps) {
  const { user } = useAuth();
  const palette = usePalette();
  const build = palette.build;
  const learn = palette.learn;

  // Build selection state
  const [selectedSystem, setSelectedSystem] = useState<SystemHint | null>(systemHint);
  const [buildSelectMode, setBuildSelectMode] = useState(false);

  const activeHint = selectedSystem;
  const isMarine = activeHint?.setupType === "marine";
  const STEPS: Step[] = prefill
    ? ["topology", "length", "install", "review"]
    : buildSteps(!!activeHint, isMarine);

  const [step, setStep] = useState<Step>("device");
  const [deviceType, setDeviceType] = useState<DeviceType | null>(null);
  const [watts, setWatts] = useState("");
  const [amps, setAmps] = useState("");
  const [useSystemVoltage, setUseSystemVoltage] = useState(true);
  const [systemVoltage, setSystemVoltage] = useState<12 | 24>(12);
  const [isLithium, setIsLithium] = useState(true);
  const [selectedComponent, setSelectedComponent] = useState<SavedComponent | null>(null);
  const [topology, setTopology] = useState<Topology>("battery-direct");
  const [positiveLength, setPositiveLength] = useState("");
  const [negativeLength, setNegativeLength] = useState("");
  const [chassisNegative, setChassisNegative] = useState(false);
  const [installMethods, setInstallMethods] = useState<InstallMethod[]>([]);
  const [insulationType, setInsulationType] = useState<InsulationType>("xlpe");
  const [isMotorLoad, setIsMotorLoad] = useState(false);
  const [isIntermittent, setIsIntermittent] = useState(false);
  const [isCriticalCircuit, setIsCriticalCircuit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Manual entry mode — user enters their own cable & fuse instead of auto-recommendation
  const [manualMode, setManualMode] = useState(false);
  const [manualCableMm2, setManualCableMm2] = useState("");
  const [manualCableLabel, setManualCableLabel] = useState("");
  const [manualFuseSize, setManualFuseSize] = useState("");
  const [manualFuseType, setManualFuseType] = useState("");

  // Device types filtered by setup type
  const DEVICE_TYPES = BASE_DEVICE_TYPES.filter((d) => {
    if (d.marineOnly && !isMarine) return false;
    return true;
  });

  // Sync system hint into state
  useEffect(() => {
    if (activeHint && useSystemVoltage) {
      setSystemVoltage(activeHint.voltage);
      setIsLithium(activeHint.isLithium);
    }
    // Marine default: tinned marine cable
    if (isMarine) setInsulationType("tinned-marine");
    else setInsulationType("xlpe");
  }, [activeHint, useSystemVoltage, isMarine]);

  // Reset on open
  useEffect(() => {
    if (open) {
      setSelectedSystem(systemHint);
      setBuildSelectMode(false);
      if (prefill) {
        setStep("topology");
        setDeviceType(prefill.deviceType);
        setAmps(String(prefill.amps));
        if (prefill.watts) setWatts(String(prefill.watts));
        else setWatts("");
        setSystemVoltage(prefill.systemVoltage);
        setIsLithium(prefill.isLithium);
        setUseSystemVoltage(false);
      } else {
        setStep("device");
        setDeviceType(null);
        setWatts("");
        setAmps("");
        if (systemHint) {
          setSystemVoltage(systemHint.voltage);
          setIsLithium(systemHint.isLithium);
        }
        setUseSystemVoltage(true);
      }
      setSelectedComponent(null);
      setTopology("battery-direct");
      setPositiveLength("");
      setNegativeLength("");
      setChassisNegative(false);
      setInstallMethods([]);
      setIsMotorLoad(false);
      setIsIntermittent(false);
      setIsCriticalCircuit(false);
      setManualMode(false);
      setManualCableMm2("");
      setManualCableLabel("");
      setManualFuseSize("");
      setManualFuseType("");
      setError(null);
    }
  }, [open, systemHint, prefill]);

  if (!open) return null;

  const deviceConfig = DEVICE_TYPES.find((d) => d.id === deviceType);
  const isDCDC = deviceType === "dcdc" || deviceType === "alternator-input";
  const isInverterType = deviceType === "inverter" || deviceType === "inverter-charger";
  const isInverterCharger = deviceType === "inverter-charger";
  const isBidirectional = !!deviceConfig?.bidirectional;
  const isAlternatorRun = !!deviceConfig?.alternatorRun;

  // Compute effective amps
  const effectiveAmps = (): number => {
    if (selectedComponent) {
      if (selectedComponent.watts) return wattsToAmps(selectedComponent.watts, systemVoltage);
      if (selectedComponent.amps) return selectedComponent.amps;
    }
    if (deviceConfig?.inputUnit === "watts" && watts) {
      return wattsToAmps(parseFloat(watts), systemVoltage);
    }
    if (amps) return parseFloat(amps);
    return 0;
  };

  const computedAmps = effectiveAmps();
  const posLen = parseFloat(positiveLength) || 0;
  const negLen = chassisNegative ? 0 : (parseFloat(negativeLength) || posLen);
  const totalMeters = posLen + negLen;

  // Voltage drop target — marine critical circuits use 3%, non-critical 10% (ABYC E-11)
  // For our purposes: critical = 3%, non-critical = 3% (we always target 3% max)
  const voltDropTarget = isMarine && isCriticalCircuit ? 3 : 3;

  // Fuse placement distance — ABYC E-11 = 7 inches (180mm), AS/NZS = 300mm
  const fusePlacementNote = isMarine ? "within 180mm (7\") of the positive terminal (ABYC E-11)" : "within 300mm (12\") of the positive terminal";

  // Step navigation
  function goNext() {
    setError(null);
    if (step === "device") {
      if (!deviceType) { setError("Please select what you're wiring."); return; }
      setStep("power");
    } else if (step === "power") {
      if (computedAmps <= 0) { setError("Please enter a valid power value."); return; }
      setStep(activeHint ? "topology" : "system");
    } else if (step === "system") {
      setStep("topology");
    } else if (step === "topology") {
      setStep("length");
    } else if (step === "length") {
      if (posLen <= 0) { setError("Please enter the positive cable length."); return; }
      setStep("install");
    } else if (step === "install") {
      setStep("review");
    } else if (step === "review") {
      if (manualMode) {
        // Validate manual entry
        if (!manualCableMm2 || parseFloat(manualCableMm2) <= 0) { setError("Please enter a valid cable size."); return; }
        if (!manualFuseSize || parseFloat(manualFuseSize) <= 0) { setError("Please enter a valid fuse size."); return; }
        handleManualSubmit();
      } else {
        handleSubmit();
      }
    }
  }

  function goBack() {
    setError(null);
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
  }

  async function handleSubmit() {
    setStep("loading");
    const finalAmps = computedAmps;
    // Compute combined derating from multi-selected install methods
    let combinedDerating = 1.0;
    for (const mId of installMethods) {
      const cfg = INSTALL_OPTIONS.find((i) => i.id === mId);
      if (cfg) combinedDerating *= cfg.derating;
    }
    const installCfg = INSTALL_OPTIONS.find((i) => i.id === installMethods[0]) ?? INSTALL_OPTIONS[0];
    const standards = getStandardForCountry(activeHint?.locationCountry);

    const deviceLabel = deviceConfig?.label ?? deviceType ?? "device";
    const systemCtx = activeHint
      ? `The user has a saved ${activeHint.setupType ?? "van"} build called "${activeHint.name}" (${activeHint.voltage}V, ${activeHint.isLithium ? "LiFePO4" : "AGM/lead-acid"}${activeHint.locationCountry ? `, ${activeHint.locationCountry}` : ""}).`
      : "No saved system linked — running in standalone mode.";
    const topologyLabel = topology === "battery-direct" ? "direct from battery" : topology === "busbar-same-gauge" ? "via busbar (same cable gauge throughout)" : "via busbar (smaller branch cable)";
    const negativeNote = chassisNegative ? "chassis earth (DC-DC charger)" : `dedicated negative cable (${negLen.toFixed(1)}m)`;
    const marineCtx = isMarine ? `This is a MARINE installation — reference ABYC E-11 standards. ${isCriticalCircuit ? "This is a CRITICAL circuit (bilge pump, navigation lights, VHF) — 3% max voltage drop applies." : "Non-critical circuit — 3% max voltage drop applies."}` : "";

    const prompt = `You are a friendly, plain-English off-grid electrical advisor. A user has just configured a DC cable sizing calculation. Give them a warm, clear explanation of what you've set up for them and the most important things to know.

User's setup:
- Device: ${deviceLabel}${isInverterCharger ? " (bidirectional — inverting AND charging)" : ""}
- Current: ${finalAmps}A DC at ${systemVoltage}V (${Math.round(finalAmps * systemVoltage)}W)${deviceConfig?.inputUnit === "watts" && watts ? ` — calculated from ${watts}W` : ""}
- Cable layout: ${topologyLabel}
- Positive cable: ${posLen}m
- Negative return: ${negativeNote}
- Total circuit length: ${totalMeters.toFixed(1)}m
- Installation: ${installMethods.map((m) => INSTALL_OPTIONS.find((i) => i.id === m)?.label ?? m).join(" + ")} (combined ×${combinedDerating.toFixed(2)})
- Battery chemistry: ${isLithium ? "LiFePO4 (lithium)" : "AGM/lead-acid"}
- Applicable standards: ${standards.primary}
${isMotorLoad ? "- Load type: motor load (has startup surge current)" : ""}
${isIntermittent ? "- Usage: intermittent (not continuous)" : "- Usage: continuous"}
${marineCtx}
${systemCtx}

Write 3 short paragraphs (under 180 words total):
1. Confirm what you've configured and why the derating matters for their specific install
2. One key thing to watch out for specific to their device type and topology${isMarine ? " — reference ABYC E-11 and marine-specific requirements" : ""}
3. One practical installation tip

Keep it conversational and friendly. No bullet points. No jargon without explanation.`;

    let explanation = "Settings configured based on your answers. See the results below for your recommended cable and fuse.";
    try {
      const { data } = await supabase.functions.invoke("ask-my-system", {
        body: { message: prompt, systemContext: null, conversationHistory: [] },
      });
      if (data?.reply) explanation = data.reply;
    } catch { /* use fallback */ }

    const result: IntakeResult = {
      deviceType: deviceType!,
      deviceLabel,
      watts: deviceConfig?.inputUnit === "watts" && watts ? parseFloat(watts) : null,
      amps: finalAmps,
      systemVoltage,
      isLithium,
      positiveLength: posLen,
      negativeLength: negLen,
      totalRoundTripMeters: totalMeters,
      installMethods,
      insulationType,
      topology,
      isMotorLoad,
      isIntermittent,
      isBidirectional,
      isAlternatorRun,
      chassisNegative,
      isCriticalCircuit,
      explanation,
      systemName: activeHint?.name,
      systemId: activeHint?.id,
      componentLabel: selectedComponent?.label,
      setupType: activeHint?.setupType,
      locationCountry: activeHint?.locationCountry,
    };

    onComplete(result);
  }

  // Manual entry — user bypasses auto-calculation and types their own cable/fuse
  function handleManualSubmit() {
    const finalAmps = computedAmps;
    const deviceLabel = deviceConfig?.label ?? deviceType ?? "device";
    const result: IntakeResult = {
      deviceType: deviceType!,
      deviceLabel,
      watts: deviceConfig?.inputUnit === "watts" && watts ? parseFloat(watts) : null,
      amps: finalAmps,
      systemVoltage,
      isLithium,
      positiveLength: posLen,
      negativeLength: negLen,
      totalRoundTripMeters: totalMeters,
      installMethods,
      insulationType,
      topology,
      isMotorLoad,
      isIntermittent,
      isBidirectional,
      isAlternatorRun,
      chassisNegative,
      isCriticalCircuit,
      explanation: `Manual entry: ${manualCableLabel || manualCableMm2 + "mm²"} cable, ${manualFuseSize}A ${manualFuseType} fuse`,
      systemName: activeHint?.name,
      systemId: activeHint?.id,
      componentLabel: selectedComponent?.label,
      setupType: activeHint?.setupType,
      locationCountry: activeHint?.locationCountry,
      manualOverride: true,
      manualCableMm2: parseFloat(manualCableMm2) || 0,
      manualCableLabel: manualCableLabel || `${manualCableMm2}mm²`,
      manualFuseSize: parseFloat(manualFuseSize) || 0,
      manualFuseType: manualFuseType || "Mega",
    };
    onComplete(result);
  }

  const stepIndex = STEPS.indexOf(step);
  const progress = step === "loading" ? 100 : Math.round((stepIndex / (STEPS.length - 1)) * 100);

  // ── Build selector overlay ────────────────────────────────────────────────
  if (buildSelectMode) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-[var(--color-card)] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-[var(--color-card)] border-b border-[var(--color-surface-border)] px-5 py-4 rounded-t-2xl z-10 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[var(--color-ink-primary)]">Choose your rig</p>
              <p className="text-[10px] text-[var(--color-ink-muted)]">Select a rig to pre-fill voltage, chemistry &amp; components</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface)] transition-colors cursor-pointer">
              <i className="ri-close-line text-[var(--color-ink-muted)] text-sm" />
            </button>
          </div>
          <div className="px-5 py-5 space-y-2">
            {/* No rig option */}
            <button
              onClick={() => { setSelectedSystem(null); setBuildSelectMode(false); }}
              className="w-full flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer text-left"
              style={!selectedSystem ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: hexAlpha(build, 0.10) }}>
                <i className="ri-calculator-line text-sm" style={{ color: build }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-[var(--color-ink-primary)]">Run without a build</p>
                <p className="text-[10px] text-[var(--color-ink-muted)] mt-0.5">Quick calculation — enter voltage &amp; chemistry manually</p>
              </div>
              {!selectedSystem && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: build }} />}
            </button>

            {allSystems.length > 0 && (
              <>
                <div className="flex items-center gap-2 my-3">
                  <div className="flex-1 h-px bg-[var(--color-surface)]" />
                  <span className="text-[9px] text-[var(--color-ink-muted)] font-semibold">or choose a rig</span>
                  <div className="flex-1 h-px bg-[var(--color-surface)]" />
                </div>
                {allSystems.map((sys) => {
                  const meta = SYSTEM_TYPE_META[sys.setupType as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;
                  const isSelected = selectedSystem?.id === sys.id;
                  return (
                    <button
                      key={sys.id}
                      onClick={() => { setSelectedSystem(sys); setBuildSelectMode(false); setSystemVoltage(sys.voltage); setIsLithium(sys.isLithium); }}
                      className="w-full flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer text-left"
                      style={isSelected ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                    >
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}18` }}>
                        <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[var(--color-ink-primary)] truncate">{sys.name}</p>
                        <p className="text-[10px] text-[var(--color-ink-muted)] mt-0.5">
                          {meta.label} · {sys.voltage}V · {sys.isLithium ? "LiFePO4" : "AGM"}
                          {sys.locationCountry && ` · ${sys.locationCountry}`}
                          {sys.components.length > 0 && ` · ${sys.components.length} component${sys.components.length > 1 ? "s" : ""}`}
                        </p>
                      </div>
                      {isSelected && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: build }} />}
                      {sys.setupType === "marine" && (
                        <span className="text-[9px] px-2 py-0.5 rounded-full font-bold flex-shrink-0" style={{ background: hexAlpha(learn, 0.12), color: learn }}>ABYC</span>
                      )}
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-[var(--color-card)] rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex-shrink-0 bg-[var(--color-card)] border-b border-[var(--color-surface-border)] px-5 py-4 rounded-t-2xl z-10">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: hexAlpha(build, 0.12) }}>
                <i className="ri-sparkling-line text-sm" style={{ color: build }} />
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--color-ink-primary)]">Cable &amp; Fuse Checker</p>
                <p className="text-[10px] text-[var(--color-ink-muted)]">{step === "loading" ? "Configuring your settings..." : stepLabel(step)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Build switcher pill — hidden in prefill mode */}
              {user && !prefill && (
                <button
                  onClick={() => setBuildSelectMode(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  style={activeHint
                    ? { background: hexAlpha(learn, 0.08), borderColor: hexAlpha(learn, 0.25), color: learn }
                    : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-secondary)" }}
                >
                  <i className={activeHint ? "ri-database-2-line" : "ri-calculator-line"} />
                  {activeHint ? activeHint.name : "No rig"}
                  <i className="ri-arrow-down-s-line text-[10px]" />
                </button>
              )}
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface)] transition-colors cursor-pointer">
                <i className="ri-close-line text-[var(--color-ink-muted)] text-sm" />
              </button>
            </div>
          </div>

          {/* Marine mode badge */}
          {isMarine && (
            <div className="mb-2 flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: hexAlpha(learn, 0.08), border: `1px solid ${hexAlpha(learn, 0.20)}` }}>
              <i className="ri-ship-line text-[10px] flex-shrink-0" style={{ color: learn }} />
              <p className="text-[10px] font-semibold" style={{ color: learn }}>Marine mode — ABYC E-11 standards applied · Tinned marine cable default · 180mm fuse placement</p>
            </div>
          )}

          {/* Prefill badge — rig hub component config */}
          {prefill && (
            <div className="mb-2 flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: hexAlpha(build, 0.08), border: `1px solid ${hexAlpha(build, 0.20)}` }}>
              <i className="ri-link text-[10px] flex-shrink-0" style={{ color: build }} />
              <p className="text-[10px] font-semibold" style={{ color: build }}>
                Configuring: <strong>{prefill.runLabel}</strong> · {prefill.amps}A · {prefill.systemVoltage}V · {prefill.isLithium ? "LiFePO4" : "AGM"}
              </p>
            </div>
          )}

          {/* Progress bar */}
          <div className="h-1 bg-[var(--color-surface)] rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, background: build }} />
          </div>
          {step !== "loading" && (
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[9px] text-[var(--color-ink-muted)]">Step {stepIndex + 1} of {STEPS.length}</span>
              <span className="text-[9px] text-[var(--color-ink-muted)]">{progress}% complete</span>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 px-5 py-5">

          {/* ── LOADING ── */}
          {step === "loading" && (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: hexAlpha(build, 0.12) }}>
                <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: build }} />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-[var(--color-ink-primary)] mb-1">Setting everything up...</p>
                <p className="text-xs text-[var(--color-ink-muted)]">Calculating your cable size and generating a plain-English explanation</p>
              </div>
            </div>
          )}

          {/* ── STEP: DEVICE ── */}
          {step === "device" && (
            <div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-4 leading-relaxed">
                Select what you&apos;re sizing cable for. We&apos;ll ask the right questions based on your device type.
                {isMarine && <span className="font-semibold" style={{ color: learn }}> Marine-specific devices are shown for your boat rig.</span>}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEVICE_TYPES.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDeviceType(d.id)}
                    className="flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer text-left"
                    style={deviceType === d.id ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.40) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div
                      className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={deviceType === d.id ? { background: hexAlpha(build, 0.15) } : { background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}
                    >
                      <i className={`${d.icon} text-sm`} style={{ color: deviceType === d.id ? build : "var(--color-ink-muted)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold leading-tight" style={{ color: deviceType === d.id ? build : "var(--color-ink-primary)" }}>{d.label}</p>
                      {d.bidirectional && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold mt-1 inline-block" style={{ background: hexAlpha(build, 0.10), color: build }}>Bidirectional</span>
                      )}
                      {d.alternatorRun && (
                        <span className="text-[9px] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] px-1.5 py-0.5 rounded-full font-bold mt-1 inline-block">Alt. cable</span>
                      )}
                      {d.marineOnly && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold mt-1 inline-block" style={{ background: hexAlpha(learn, 0.12), color: learn }}>Marine</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
              {deviceType && (
                <div className="mt-3 rounded-xl px-3.5 py-3" style={{ background: hexAlpha(build, 0.07), border: `1px solid ${hexAlpha(build, 0.20)}` }}>
                  <p className="text-[10px] leading-relaxed" style={{ color: build }}>
                    <i className="ri-information-line mr-1" />
                    {deviceConfig?.hint}
                  </p>
                  {isInverterCharger && (
                    <p className="text-[10px] mt-1.5 leading-relaxed text-[var(--color-warning)]">
                      <i className="ri-alert-line mr-1" />
                      Inverter-chargers carry current in both directions — we size for the inverting side (always higher). Your AC input/output cables are sized separately.
                    </p>
                  )}
                  {isAlternatorRun && (
                    <p className="text-[10px] mt-1.5 leading-relaxed text-[var(--color-ink-secondary)]">
                      <i className="ri-information-line mr-1" />
                      This is the cable from your alternator to the DC-DC charger input — a separate run from the DC-DC output cable to your leisure battery.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── STEP: POWER ── */}
          {step === "power" && deviceConfig && (
            <div>
              {/* System context pill */}
              {activeHint && (
                <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: hexAlpha(learn, 0.08), border: `1px solid ${hexAlpha(learn, 0.20)}` }}>
                  <i className="ri-checkbox-circle-line text-xs flex-shrink-0" style={{ color: learn }} />
                  <p className="text-[10px] leading-relaxed" style={{ color: learn }}>
                    Using <strong>{activeHint.name}</strong> — {activeHint.voltage}V · {activeHint.isLithium ? "LiFePO4" : "AGM/lead-acid"} already applied.
                    {activeHint.locationCountry && <> · {getStandardForCountry(activeHint.locationCountry).primary}</>}
                  </p>
                </div>
              )}

              {/* Marine critical circuit question */}
              {isMarine && (
                <div className="mb-4">
                  <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-2">Is this a critical circuit? (ABYC E-11)</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { val: true, label: "Critical circuit", icon: "ri-alarm-warning-line", note: "Bilge pump, navigation lights, VHF, engine start — 3% max drop" },
                      { val: false, label: "Non-critical", icon: "ri-plug-line", note: "Cabin lighting, entertainment, accessories — 3% max drop" },
                    ].map(({ val, label, icon, note }) => (
                      <button
                        key={String(val)}
                        onClick={() => setIsCriticalCircuit(val)}
                        className="flex flex-col items-start gap-1.5 p-3 rounded-xl border transition-all cursor-pointer text-left"
                        style={isCriticalCircuit === val ? { background: hexAlpha(learn, 0.08), borderColor: hexAlpha(learn, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                      >
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={isCriticalCircuit === val ? { background: hexAlpha(learn, 0.15) } : { background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
                          <i className={`${icon} text-sm`} style={{ color: isCriticalCircuit === val ? learn : "var(--color-ink-muted)" }} />
                        </div>
                        <p className="text-xs font-bold" style={{ color: isCriticalCircuit === val ? learn : "var(--color-ink-primary)" }}>{label}</p>
                        <p className="text-[9px] text-[var(--color-ink-muted)] leading-snug">{note}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* System component shortcut */}
              {activeHint && activeHint.components.length > 0 && (
                <div className="mb-4">
                  <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-2">From your rig — {activeHint.name}</p>
                  <div className="space-y-1.5">
                    {activeHint.components
                      .filter((c) => {
                        if (isInverterType) return c.category === "inverter" || c.category === "inverter-charger";
                        if (deviceType === "mppt") return c.category === "mppt_charger";
                        if (isDCDC) return c.category === "dc_dc_charger";
                        return false;
                      })
                      .slice(0, 4)
                      .map((comp) => (
                        <button
                          key={comp.id}
                          onClick={() => {
                            setSelectedComponent(comp);
                            if (comp.watts) setWatts(String(comp.watts));
                            if (comp.amps) setAmps(String(comp.amps));
                          }}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer text-left"
                          style={selectedComponent?.id === comp.id
                            ? { background: hexAlpha(learn, 0.08), borderColor: hexAlpha(learn, 0.35) }
                            : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                        >
                          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={selectedComponent?.id === comp.id ? { background: hexAlpha(learn, 0.15) } : { background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
                            <i className="ri-database-2-line text-xs" style={{ color: selectedComponent?.id === comp.id ? learn : "var(--color-ink-muted)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate" style={{ color: selectedComponent?.id === comp.id ? learn : "var(--color-ink-primary)" }}>{comp.label}</p>
                            <p className="text-[9px] text-[var(--color-ink-muted)] mt-0.5">
                              {comp.watts ? `${comp.watts}W` : comp.amps ? `${comp.amps}A` : ""}
                              {comp.watts && ` → ${wattsToAmps(comp.watts, systemVoltage)}A at ${systemVoltage}V`}
                            </p>
                          </div>
                          {selectedComponent?.id === comp.id && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: learn }} />}
                        </button>
                      ))}
                  </div>
                  <div className="flex items-center gap-2 my-3">
                    <div className="flex-1 h-px bg-[var(--color-surface)]" />
                    <span className="text-[9px] text-[var(--color-ink-muted)] font-semibold">or enter manually</span>
                    <div className="flex-1 h-px bg-[var(--color-surface)]" />
                  </div>
                </div>
              )}

              {/* Manual input */}
              <div className="mb-4">
                <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">
                  {deviceConfig.inputUnit === "watts" ? "Device wattage (W)" : "DC current (A)"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder={deviceConfig.inputUnit === "watts" ? "e.g. 3000" : "e.g. 60"}
                    value={deviceConfig.inputUnit === "watts" ? watts : amps}
                    onChange={(e) => {
                      setSelectedComponent(null);
                      if (deviceConfig.inputUnit === "watts") setWatts(e.target.value);
                      else setAmps(e.target.value);
                    }}
                    className="flex-1 border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                  />
                  <span className="text-sm font-bold text-[var(--color-ink-secondary)] flex-shrink-0">{deviceConfig.inputUnit === "watts" ? "W" : "A"}</span>
                </div>
                {deviceConfig.inputUnit === "watts" && watts && parseFloat(watts) > 0 && (
                  <p className="text-[10px] text-[var(--color-ink-muted)] mt-1.5">
                    At {systemVoltage}V → <span className="font-bold" style={{ color: build }}>{wattsToAmps(parseFloat(watts), systemVoltage)}A DC</span> (÷ 0.9 efficiency)
                  </p>
                )}
              </div>

              {/* Motor load / intermittent */}
              {(isInverterType || deviceType === "winch" || deviceType === "bow-thruster") && (
                <div className="space-y-2 mb-4">
                  <div
                    onClick={() => setIsMotorLoad((v) => !v)}
                    className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all"
                    style={isMotorLoad ? { background: hexAlpha(build, 0.07), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all" style={isMotorLoad ? { background: build, borderColor: build } : { borderColor: "var(--color-surface-border)" }}>
                      {isMotorLoad && <i className="ri-check-line text-white text-[10px]" />}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[var(--color-ink-primary)]">Will you run motor loads?</p>
                      <p className="text-[10px] text-[var(--color-ink-muted)]">Air compressors, power tools, water pumps — motors draw 3–6× their running current on startup</p>
                    </div>
                  </div>
                  {(deviceType === "winch" || deviceType === "bow-thruster") && (
                    <div
                      onClick={() => setIsIntermittent((v) => !v)}
                      className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all"
                      style={isIntermittent ? { background: "var(--color-surface)", borderColor: "var(--color-ink-secondary)" } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                    >
                      <div className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all" style={isIntermittent ? { background: "var(--color-ink-primary)", borderColor: "var(--color-ink-primary)" } : { borderColor: "var(--color-surface-border)" }}>
                        {isIntermittent && <i className="ri-check-line text-white text-[10px]" />}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[var(--color-ink-primary)]">Intermittent use only</p>
                        <p className="text-[10px] text-[var(--color-ink-muted)]">{deviceType === "bow-thruster" ? "Bow thrusters run for seconds at a time — not continuously" : "Winches typically run for seconds at a time — not continuously"}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Computed summary */}
              {computedAmps > 0 && (
                <div className="rounded-xl px-3.5 py-3" style={{ background: hexAlpha(build, 0.08), border: `1px solid ${hexAlpha(build, 0.22)}` }}>
                  <p className="text-[10px] font-bold mb-0.5" style={{ color: build }}>DC current to size for</p>
                  <p className="text-xl font-extrabold" style={{ color: build }}>{computedAmps}A</p>
                  <p className="text-[10px]" style={{ color: build, opacity: 0.65 }}>{Math.round(computedAmps * systemVoltage)}W at {systemVoltage}V</p>
                </div>
              )}
            </div>
          )}

          {/* ── STEP: SYSTEM (only shown when no system hint) ── */}
          {step === "system" && (
            <div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-4 leading-relaxed">
                Tell us about your battery system so we can apply the right voltage drop targets and fuse recommendations.
              </p>

              <div className="mb-4">
                <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-2">System voltage</p>
                <div className="flex items-center gap-1.5 bg-[var(--color-surface)] rounded-xl p-1 w-fit">
                  {([12, 24] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setSystemVoltage(v)}
                      className="px-6 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
                      style={systemVoltage === v ? { background: build, color: "white" } : { color: "var(--color-ink-secondary)" }}
                    >
                      {v}V
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-[var(--color-ink-muted)] mt-1.5">
                  {systemVoltage === 12 ? "12V systems are most common in vans and RVs. Higher current for the same power." : "24V systems carry half the current of 12V — smaller cables for the same power."}
                </p>
              </div>

              <div className="mb-4">
                <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-2">Battery chemistry</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: true, label: "Lithium (LiFePO4)", icon: "ri-battery-2-charge-line", note: "Higher voltage range, Class T fuse required" },
                    { val: false, label: "AGM / Lead-Acid", icon: "ri-battery-line", note: "Lower voltage under load — tighter drop tolerance" },
                  ].map(({ val, label, icon, note }) => (
                    <button
                      key={String(val)}
                      onClick={() => setIsLithium(val)}
                      className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border transition-all cursor-pointer text-left"
                      style={isLithium === val ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={isLithium === val ? { background: hexAlpha(build, 0.15) } : { background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
                        <i className={`${icon} text-sm`} style={{ color: isLithium === val ? build : "var(--color-ink-muted)" }} />
                      </div>
                      <p className="text-xs font-bold" style={{ color: isLithium === val ? build : "var(--color-ink-primary)" }}>{label}</p>
                      <p className="text-[9px] text-[var(--color-ink-muted)] leading-snug">{note}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP: TOPOLOGY ── */}
          {step === "topology" && (
            <div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-4 leading-relaxed">
                How your cable connects to the battery affects how many fuses you need and how we calculate the run.
              </p>
              <div className="space-y-2 mb-4">
                {[
                  { id: "battery-direct" as Topology, label: "Direct from battery", icon: "ri-battery-2-charge-line", desc: "Cable runs straight from the battery terminal to the device. One fuse at the battery.", fuses: "1 fuse", fuseOk: true },
                  { id: "busbar-same-gauge" as Topology, label: "Via busbar — same cable size throughout", icon: "ri-git-merge-line", desc: "Battery → busbar → device, all the same cable gauge. The main fuse at the battery covers the whole run.", fuses: "1 fuse", fuseOk: true },
                  { id: "busbar-smaller-branch" as Topology, label: "Via busbar — smaller branch cable", icon: "ri-git-branch-line", desc: "Battery → busbar uses heavy cable. Busbar → device uses a smaller branch cable. You need a second fuse at the busbar.", fuses: "2 fuses", fuseOk: false },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTopology(t.id)}
                    className="w-full flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer text-left"
                    style={topology === t.id ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={topology === t.id ? { background: hexAlpha(build, 0.15) } : { background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
                      <i className={`${t.icon} text-sm`} style={{ color: topology === t.id ? build : "var(--color-ink-muted)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="text-xs font-bold" style={{ color: topology === t.id ? build : "var(--color-ink-primary)" }}>{t.label}</p>
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-surface)] ${t.fuseOk ? "text-[var(--color-success)]" : "text-[var(--color-warning)]"}`}>{t.fuses}</span>
                      </div>
                      <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">{t.desc}</p>
                    </div>
                    {topology === t.id && <i className="ri-check-line text-sm flex-shrink-0 mt-1" style={{ color: build }} />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── STEP: LENGTH ── */}
          {step === "length" && (
            <div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-4 leading-relaxed">
                Measure the actual cable path — not the straight-line distance. <strong className="text-[var(--color-ink-secondary)]">Add 20% for routing.</strong>
              </p>

              <div className="mb-4">
                <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">
                  {topology === "busbar-smaller-branch" ? "Branch cable length (busbar → device)" : "Positive cable length (battery/busbar → device)"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder="e.g. 3.5"
                    value={positiveLength}
                    onChange={(e) => setPositiveLength(e.target.value)}
                    className="flex-1 border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                  />
                  <span className="text-sm font-bold text-[var(--color-ink-secondary)] flex-shrink-0">metres</span>
                </div>
              </div>

              {/* Negative return — marine hides chassis earth option */}
              {isDCDC && !isMarine ? (
                <div className="mb-4">
                  <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-2">Negative return</p>
                  <div className="space-y-2">
                    {[
                      { val: false, label: "Dedicated negative cable back to battery", note: "Recommended — full round trip, we double the length" },
                      { val: true, label: "Chassis earth (vehicle body)", note: "Common for DC-DC chargers — the vehicle chassis carries the return current" },
                    ].map(({ val, label, note }) => (
                      <button
                        key={String(val)}
                        onClick={() => setChassisNegative(val)}
                        className="w-full flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer text-left"
                        style={chassisNegative === val ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                      >
                        <div className="w-5 h-5 flex items-center justify-center rounded-full border-2 flex-shrink-0 mt-0.5" style={chassisNegative === val ? { borderColor: build, background: build } : { borderColor: "var(--color-surface-border)" }}>
                          {chassisNegative === val && <div className="w-2 h-2 rounded-full bg-[var(--color-card)]" />}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[var(--color-ink-primary)]">{label}</p>
                          <p className="text-[10px] text-[var(--color-ink-muted)] mt-0.5">{note}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mb-4">
                  <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">Negative cable length (device → battery/busbar)</label>
                  {isMarine && (
                    <p className="text-[10px] text-[var(--color-ink-muted)] mb-1.5">
                      <i className="ri-ship-line mr-1" style={{ color: learn }} />
                      Marine builds require dedicated negative cables — chassis earth is not permitted (ABYC E-11).
                    </p>
                  )}
                  <div className="flex items-center gap-2 mb-1.5">
                    <input
                      type="number"
                      inputMode="decimal"
                      placeholder={positiveLength || "same as positive"}
                      value={negativeLength}
                      onChange={(e) => setNegativeLength(e.target.value)}
                      className="flex-1 border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                    />
                    <span className="text-sm font-bold text-[var(--color-ink-secondary)] flex-shrink-0">metres</span>
                  </div>
                  <p className="text-[10px] text-[var(--color-ink-muted)]">Leave blank if the same as the positive cable.</p>
                </div>
              )}

              {/* Total summary */}
              {posLen > 0 && (
                <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl px-3.5 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-[var(--color-ink-secondary)]">Positive cable</span>
                    <span className="text-[10px] font-bold text-[var(--color-ink-primary)]">{posLen}m</span>
                  </div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-[var(--color-ink-secondary)]">Negative cable</span>
                    <span className="text-[10px] font-bold text-[var(--color-ink-primary)]">{chassisNegative ? "Chassis earth" : `${negLen}m`}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[var(--color-surface-border)] mt-1">
                    <span className="text-[10px] font-bold text-[var(--color-ink-secondary)]">Total circuit length</span>
                    <span className="text-[10px] font-extrabold" style={{ color: build }}>{totalMeters.toFixed(1)}m</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STEP: INSTALL ── */}
          {step === "install" && (
            <div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-4 leading-relaxed">
                How a cable is installed affects how much current it can safely carry. Cables that can&apos;t shed heat need to be derated — sized larger to compensate.
              </p>

              {/* Marine insulation type */}
              {isMarine && (
                <div className="mb-4 rounded-xl px-3.5 py-3" style={{ background: hexAlpha(learn, 0.08), border: `1px solid ${hexAlpha(learn, 0.20)}` }}>
                  <p className="text-[10px] font-bold mb-1" style={{ color: learn }}><i className="ri-ship-line mr-1" />Marine cable type</p>
                  <p className="text-[10px] leading-relaxed" style={{ color: learn, opacity: 0.8 }}>
                    Tinned marine cable is pre-selected for your boat build. Tinned copper strands resist corrosion from salt and moisture — non-negotiable for marine installations per ABYC E-11.
                  </p>
                </div>
              )}

              <div className="space-y-2 mb-4">
                {INSTALL_OPTIONS.map((opt) => {
                  const isSelected = installMethods.includes(opt.id);
                  const toggle = () => {
                    setInstallMethods((prev) =>
                      prev.includes(opt.id)
                        ? prev.filter((m) => m !== opt.id)
                        : [...prev, opt.id],
                    );
                  };
                  return (
                  <button
                    key={opt.id}
                    onClick={toggle}
                    className="w-full flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer text-left"
                    style={isSelected ? { background: hexAlpha(build, 0.08), borderColor: hexAlpha(build, 0.35) } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all" style={isSelected ? { background: build, borderColor: build } : { borderColor: "var(--color-surface-border)" }}>
                      {isSelected && <i className="ri-check-line text-white text-[10px]" />}
                    </div>
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={isSelected ? { background: hexAlpha(build, 0.15) } : { background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
                      <i className={`${opt.icon} text-sm`} style={{ color: isSelected ? build : "var(--color-ink-muted)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold" style={{ color: isSelected ? build : "var(--color-ink-primary)" }}>{opt.label}</p>
                      <p className="text-[10px] text-[var(--color-ink-muted)] mt-0.5">{opt.hint}</p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <span className={`text-[10px] font-bold ${opt.derating < 0.65 ? "text-[var(--color-danger)]" : opt.derating < 0.85 ? "text-[var(--color-warning)]" : opt.derating < 1 ? "text-[var(--color-warning)]" : "text-[var(--color-success)]"}`}>
                        {opt.derating === 1.0 ? "Full capacity" : `×${opt.derating} capacity`}
                      </span>
                    </div>
                  </button>
                  );
                })}
              </div>
              <div className="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-3.5 py-3">
                <p className="text-[10px] text-[var(--color-warning)] leading-relaxed">
                  <i className="ri-alert-line mr-1" />
                  <strong>Most common mistake:</strong> Underestimating how much bundling reduces cable capacity. A cable bundled with others carries only 70% of its rated current.
                </p>
              </div>
            </div>
          )}

          {/* ── STEP: REVIEW ── */}
          {step === "review" && !manualMode && (
            <div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-4 leading-relaxed">
                Here&apos;s what we&apos;ll calculate. Check everything looks right before we run the numbers.
              </p>
              <div className="space-y-2 mb-5">
                {[
                  { label: "Device", value: deviceConfig?.label ?? "", icon: deviceConfig?.icon ?? "ri-plug-line" },
                  { label: "DC current", value: `${computedAmps}A at ${systemVoltage}V (${Math.round(computedAmps * systemVoltage)}W)`, icon: "ri-flashlight-line" },
                  { label: "Battery", value: `${systemVoltage}V · ${isLithium ? "LiFePO4" : "AGM/lead-acid"}${activeHint ? ` (from ${activeHint.name})` : ""}`, icon: "ri-battery-2-charge-line" },
                  { label: "Layout", value: topology === "battery-direct" ? "Direct from battery (1 fuse)" : topology === "busbar-same-gauge" ? "Via busbar, same gauge (1 fuse)" : "Via busbar, smaller branch (2 fuses)", icon: "ri-git-branch-line" },
                  { label: "Circuit", value: `${posLen}m + ${chassisNegative ? "chassis earth" : `${negLen}m`} = ${totalMeters.toFixed(1)}m total`, icon: "ri-ruler-line" },
                  { label: "Install", value: `${installMethods.map((m) => INSTALL_OPTIONS.find((i) => i.id === m)?.label ?? m).join(" + ")} (${installMethods.map((m) => INSTALL_OPTIONS.find((i) => i.id === m)?.derating ?? 1).join("×")})`, icon: "ri-stack-line" },
                  ...(isMarine ? [{ label: "Standard", value: "ABYC E-11 (Marine)", icon: "ri-ship-line" }] : []),
                  ...(activeHint?.locationCountry ? [{ label: "Standards", value: getStandardForCountry(activeHint.locationCountry).primary, icon: "ri-earth-line" }] : []),
                ].map(({ label, value, icon }) => (
                  <div key={label} className="flex items-center gap-3 bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl px-3.5 py-2.5">
                    <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: hexAlpha(build, 0.12) }}>
                      <i className={`${icon} text-[10px]`} style={{ color: build }} />
                    </div>
                    <span className="text-[10px] text-[var(--color-ink-muted)] w-16 flex-shrink-0">{label}</span>
                    <span className="text-[10px] font-semibold text-[var(--color-ink-primary)]">{value}</span>
                  </div>
                ))}
              </div>

              <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl px-4 py-3.5 mb-4">
                <div className="flex items-start gap-2.5">
                  <i className="ri-shield-check-line text-[var(--color-ink-muted)] text-sm mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1">Important — please read</p>
                    <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                      These results are a guide based on standard electrical engineering principles ({isMarine ? "ABYC E-11, " : ""}AS/NZS 3008.1, IEC 60228). They are not a substitute for advice from a qualified {isMarine ? "marine electrician" : "auto-electrician or marine electrician"}. Always have high-current DC wiring checked by a qualified professional before use.
                    </p>
                  </div>
                </div>
              </div>

              {/* Two-button row: auto recommend or manual entry */}
              <div className="flex items-center gap-3 mb-2">
                <button
                  onClick={goNext}
                  className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap hover:opacity-90"
                  style={{ background: build }}
                >
                  <i className="ri-sparkling-line" />
                  Get my recommendation
                </button>
                <button
                  onClick={() => setManualMode(true)}
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap hover:opacity-90"
                  style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-secondary)" }}
                >
                  <i className="ri-user-settings-line" />
                  Enter my own specs
                </button>
              </div>
              <p className="text-[9px] text-center text-[var(--color-ink-faint)]">
                Already know your cable size and fuse? Enter them manually instead.
              </p>
            </div>
          )}

          {/* ── STEP: REVIEW (manual mode) ── */}
          {step === "review" && manualMode && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <button
                  onClick={() => { setManualMode(false); setError(null); }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border cursor-pointer hover:opacity-80 transition-all flex-shrink-0"
                  style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
                >
                  <i className="ri-arrow-left-line text-xs" style={{ color: "var(--color-ink-secondary)" }} />
                </button>
                <p className="text-xs font-bold" style={{ color: "var(--color-build)" }}>
                  <i className="ri-user-settings-line mr-1" />
                  Enter your own cable &amp; fuse specs
                </p>
              </div>
              <p className="text-xs text-[var(--color-ink-secondary)] mb-5 leading-relaxed">
                Skip the automatic calculation and type in the cable and fuse you already plan to use.
                Your choices will be saved and displayed on the component card.
              </p>

              {/* Summary of what they're wiring */}
              <div className="rounded-xl p-3 mb-5" style={{ background: hexAlpha(build, 0.07), border: `1px solid ${hexAlpha(build, 0.20)}` }}>
                <div className="flex items-center gap-2 mb-2">
                  <i className={`${deviceConfig?.icon ?? "ri-plug-line"} text-sm`} style={{ color: build }} />
                  <span className="text-xs font-bold" style={{ color: build }}>{deviceConfig?.label ?? "Device"}</span>
                  <span className="text-[10px] text-[var(--color-ink-muted)]">{computedAmps}A · {totalMeters.toFixed(1)}m · {systemVoltage}V</span>
                </div>
              </div>

              {/* Cable section */}
              <div className="mb-5">
                <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-3">
                  <i className="ri-git-branch-line mr-1" />
                  Cable
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">
                      Cable size (mm²)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        inputMode="decimal"
                        placeholder="e.g. 35"
                        value={manualCableMm2}
                        onChange={(e) => setManualCableMm2(e.target.value)}
                        className="flex-1 border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                      />
                      <span className="text-sm font-bold text-[var(--color-ink-secondary)] flex-shrink-0">mm²</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">
                      Cable label (optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 2 B&S / 35mm²"
                      value={manualCableLabel}
                      onChange={(e) => setManualCableLabel(e.target.value)}
                      className="w-full border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                    />
                  </div>
                </div>
              </div>

              <div className="w-full h-px mb-5" style={{ background: "var(--color-surface-border)" }} />

              {/* Fuse section */}
              <div className="mb-5">
                <p className="text-[10px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-3">
                  <i className="ri-shield-check-line mr-1" />
                  Fuse
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">
                      Fuse size (A)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="e.g. 250"
                        value={manualFuseSize}
                        onChange={(e) => setManualFuseSize(e.target.value)}
                        className="flex-1 border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                      />
                      <span className="text-sm font-bold text-[var(--color-ink-secondary)] flex-shrink-0">A</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--color-ink-secondary)] mb-1.5">
                      Fuse type
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {["Class T", "Mega", "MIDI", "ANL", "Blade", "MRBF"].map((ft) => (
                        <button
                          key={ft}
                          onClick={() => setManualFuseType(ft)}
                          className="px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                          style={manualFuseType === ft
                            ? { background: hexAlpha(build, 0.12), borderColor: hexAlpha(build, 0.40), color: build }
                            : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                        >
                          {ft}
                        </button>
                      ))}
                    </div>
                    {manualFuseType && (
                      <input
                        type="text"
                        placeholder="Custom type..."
                        value={["Class T", "Mega", "MIDI", "ANL", "Blade", "MRBF"].includes(manualFuseType) ? "" : manualFuseType}
                        onChange={(e) => setManualFuseType(e.target.value)}
                        className="w-full mt-2 border border-[var(--color-surface-border)] rounded-lg px-2.5 py-1.5 text-[10px] focus:outline-none bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Preview */}
              {(manualCableMm2 || manualFuseSize) && (
                <div className="rounded-xl px-4 py-3.5 mb-4" style={{ background: hexAlpha(build, 0.08), border: `1px solid ${hexAlpha(build, 0.22)}` }}>
                  <p className="text-[10px] font-bold mb-0.5" style={{ color: build }}>You&apos;re configuring</p>
                  <div className="flex items-center gap-4">
                    {manualCableMm2 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[var(--color-ink-muted)]">Cable:</span>
                        <span className="text-sm font-extrabold" style={{ color: build }}>
                          {manualCableLabel || `${manualCableMm2}mm²`}
                        </span>
                      </div>
                    )}
                    {manualFuseSize && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[var(--color-ink-muted)]">Fuse:</span>
                        <span className="text-sm font-extrabold" style={{ color: build }}>
                          {manualFuseSize}A {manualFuseType}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-3.5 py-3">
                <p className="text-[10px] text-[var(--color-warning)] leading-relaxed">
                  <i className="ri-alert-line mr-1" />
                  <strong>Heads up:</strong> These values won&apos;t be validated against any standard. Make sure your cable and fuse are rated correctly for {computedAmps}A — an undersized cable is a serious fire risk.
                </p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-3 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl px-3.5 py-2.5">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-xs flex-shrink-0" />
              <p className="text-[10px] text-[var(--color-danger)]">{error}</p>
            </div>
          )}
        </div>

        {/* Footer nav */}
        {step !== "loading" && (
          <div className="flex-shrink-0 bg-[var(--color-card)] border-t border-[var(--color-surface-border)] px-5 py-4 rounded-b-2xl flex items-center justify-between gap-3">
            <button
              onClick={stepIndex === 0 ? onClose : goBack}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-surface-border)] text-xs font-semibold text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-arrow-left-line text-xs" />
              {stepIndex === 0 ? "Cancel" : "Back"}
            </button>
            {/* Hide the right button on review step since the two buttons are inline */}
            {step !== "review" && (
              <button
                onClick={goNext}
                disabled={step === "device" && !deviceType}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: build }}
              >
                Next <i className="ri-arrow-right-line text-xs" />
              </button>
            )}
            {/* Manual mode: show save button in footer */}
            {step === "review" && manualMode && (
              <button
                onClick={goNext}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap hover:opacity-90"
                style={{ background: build }}
              >
                <i className="ri-save-line" />
                Save my specs
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
