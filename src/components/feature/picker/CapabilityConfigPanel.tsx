import { useState, useEffect } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import {
  getCapabilityBadges,
  type ProductCapability,
} from "@/lib/productCapabilities";
import { type AtomicSolarArray, type AtomicChargeController, checkArrayControllerCompat } from "@/lib/atomicComponents";
import SolarArrayWiringPanel from "@/components/feature/wizard/wiring/SolarArrayWiringPanel";
import { getConnectivityPills, getDongleInfo } from "@/lib/connectivityHelpers";

interface Props {
  item: ComponentResult;
  systemVoltage: number;
  solarArrays: AtomicSolarArray[];
  /** All charge controllers in the current inventory — used to name the "linked elsewhere" controller */
  chargeControllers?: Array<{ id: string; brand: string; model: string; sourceSolarArrayIds?: string[] }>;
  /** All batteries in the current inventory — used for monitoring device → battery linking */
  batteries?: Array<{ id: string; brand: string; model: string; chemistry?: string }>;
  isEditMode?: boolean;
  onConfirm: (result: ComponentResult) => void;
  onCancel: () => void;
  onRemove?: () => void;
  locationLat?: number | null;
  selectedSeasons?: string[];
  /** Sizing target from AIComponentPicker — for sizing context display */
  sizingTarget?: {
    batteryAh: number | null;
    solarW: number | null;
    inverterW: number | null;
    mpptA: number | null;
    derivation: string;
    autonomyDays: number;
    dailyWh: number;
    sunHours: number;
    voltage: number;
  } | null;
}

const COLORS: Record<string, string> = {
  battery_storage: "var(--color-success)",
  solar_generation: "var(--color-warning)",
  ac_inversion: "var(--color-warning)",
  mppt_charging: "var(--color-success)",
  dc_dc_charging: "var(--color-success)",
  ac_charging: "var(--color-success)",
  monitoring: "var(--color-learn)",
};

function getCapColor(cap: ProductCapability | undefined): string {
  return cap ? (COLORS[cap] ?? "var(--color-ink-muted)") : "var(--color-ink-muted)";
}

function buildSpecChips(item: ComponentResult): Array<{ label: string; color: string }> {
  const chips: Array<{ label: string; color: string }> = [];
  const caps = item.capabilities;
  const cat = item.category ?? "";

  const isInverter = caps.includes("ac_inversion") || cat === "inverter" || cat === "inverter_charger";
  const isInverterCharger = isInverter && caps.includes("ac_charging");
  if (isInverterCharger) return chips;

  if (isInverter) {
    if (item.continuous_watts) chips.push({ label: `${item.continuous_watts.toLocaleString()}W continuous`, color: "var(--color-warning)" });
    if (item.peak_watts) chips.push({ label: `${item.peak_watts.toLocaleString()}W surge`, color: "var(--color-warning)" });
    if (item.voltage_v) chips.push({ label: `${item.voltage_v}V`, color: "var(--color-warning)" });
  }
  if (caps.includes("mppt_charging")) {
    if (item.mppt_charge_current_a) chips.push({ label: `${item.mppt_charge_current_a}A MPPT`, color: "var(--color-success)" });
    if (item.max_pv_voltage_v) chips.push({ label: `${item.max_pv_voltage_v}V PV max`, color: "var(--color-success)" });
    if (item.max_pv_input_watts) chips.push({ label: `${item.max_pv_input_watts.toLocaleString()}W PV max`, color: "var(--color-success)" });
  }
  if (caps.includes("dc_dc_charging")) {
    if (item.output_current_a) chips.push({ label: `${item.output_current_a}A output`, color: "var(--color-success)" });
  }
  if (caps.includes("ac_charging") && !isInverter) {
    if (item.max_charge_current_a) chips.push({ label: `${item.max_charge_current_a}A AC charge`, color: "var(--color-success)" });
    if (item.voltage_v) chips.push({ label: `${item.voltage_v}V`, color: "var(--color-success)" });
  }
  return chips;
}

function topologyLabel(series: number, parallel: number): string {
  if (series === 1 && parallel === 1) return "Single unit";
  if (series === 1) return "Parallel wiring";
  if (parallel === 1) return "Series wiring";
  return "Series-parallel wiring";
}

function QtyStepper({
  value,
  onChange,
  capColor,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  capColor: string;
  label: string;
}) {
  return (
    <div className="rounded-lg border p-2.5" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
      <label className="text-[9px] font-bold uppercase tracking-wider mb-2 block text-center" style={{ color: "var(--color-ink-faint)" }}>
        {label}
      </label>
      <div className="flex items-center justify-center gap-1.5">
        <button
          onClick={() => onChange(Math.max(1, value - 1))}
          className="w-7 h-7 flex items-center justify-center rounded-md border cursor-pointer"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
        >
          <i className="ri-subtract-line text-xs" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          onChange={(e) => onChange(Math.max(1, parseInt(e.target.value, 10) || 1))}
          className="w-12 h-7 text-center text-sm rounded-md border outline-none"
          style={{ background: "var(--color-card)", borderColor: `${capColor}30`, color: "var(--color-ink)" }}
        />
        <button
          onClick={() => onChange(value + 1)}
          className="w-7 h-7 flex items-center justify-center rounded-md border cursor-pointer"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
        >
          <i className="ri-add-line text-xs" />
        </button>
      </div>
    </div>
  );
}

export default function CapabilityConfigPanel({
  item,
  systemVoltage,
  solarArrays,
  chargeControllers = [],
  batteries = [],
  isEditMode,
  onConfirm,
  onCancel,
  onRemove,
  locationLat,
  selectedSeasons,
  sizingTarget,
}: Props) {
  const [qty, setQty] = useState(Math.max(1, item.userQty ?? 1));
  const caps = item.capabilities;
  const badges = getCapabilityBadges(caps, item.specs);
  const primaryCap = caps[0];
  const capColor = getCapColor(primaryCap);

  const [batSeries, setBatSeries] = useState(Math.max(1, item.seriesCount ?? 1));
  const [batParallel, setBatParallel] = useState(Math.max(1, item.parallelCount ?? 1));
  const [series, setSeries] = useState(Math.max(1, item.seriesCount ?? 1));
  const [parallel, setParallel] = useState(Math.max(1, item.parallelCount ?? 1));
  const [mounting, setMounting] = useState<"roof_fixed" | "tilt" | "portable" | "ground">((item.mounting as typeof mounting) ?? "roof_fixed");
  const [tiltAngle, setTiltAngle] = useState<number | null>(item.tiltAngle ?? null);
  const [azimuth, setAzimuth] = useState<number | null>(item.azimuth ?? null);
  const [linkedArrayIds, setLinkedArrayIds] = useState<string[]>(item.sourceSolarArrayIds ?? []);
  const [linkedBatteryIds, setLinkedBatteryIds] = useState<string[]>((item as Record<string, unknown>).sourceBatteryIds as string[] ?? []);
  const [batteryChemistry, setBatteryChemistry] = useState<string>(item.batteryChemistry ?? item.chemistry ?? "lifepo4");
  const [tempBehavior, setTempBehavior] = useState<ComponentResult["tempBehavior"]>(item.tempBehavior ?? "standard");
  const [lowSolarShutdownA, setLowSolarShutdownA] = useState<number>(
    (item as Record<string, unknown>).lowSolarShutdownA as number ?? 7
  );
  const [hasDongle, setHasDongle] = useState<boolean>(
    (item as Record<string, unknown>).hasDongle as boolean ?? false
  );
  // Pre-select "parallel" as the default topology when arrays exist
  // User can override by clicking a different option in the wiring panel.
  // "parallel" is almost always best for 12V systems with 2+ roof panels.
  const [arrayConnectionTopology, setArrayConnectionTopology] = useState<"parallel" | "series" | "separate" | null>(
    (item as Record<string, unknown>).arrayConnectionTopology as "parallel" | "series" | "separate" | null ?? "parallel"
  );
  const [pendingSwap, setPendingSwap] = useState<{
    arrId: string;
    arrName: string;
    fromCtrlName: string;
    fromCtrlId: string | null;
  } | null>(null);

  useEffect(() => {
    setQty(Math.max(1, item.userQty ?? 1));
    setBatSeries(Math.max(1, item.seriesCount ?? 1));
    setBatParallel(Math.max(1, item.parallelCount ?? 1));
    setSeries(Math.max(1, item.seriesCount ?? 1));
    setParallel(Math.max(1, item.parallelCount ?? 1));
    setMounting((item.mounting as typeof mounting) ?? "roof_fixed");
    setTiltAngle(item.tiltAngle ?? null);
    setAzimuth(item.azimuth ?? null);
    setLinkedArrayIds(item.sourceSolarArrayIds ?? []);
    setLinkedBatteryIds((item as Record<string, unknown>).sourceBatteryIds as string[] ?? []);
    setBatteryChemistry(item.batteryChemistry ?? item.chemistry ?? "lifepo4");
    setTempBehavior(item.tempBehavior ?? "standard");
    setLowSolarShutdownA((item as Record<string, unknown>).lowSolarShutdownA as number ?? 7);
    setHasDongle((item as Record<string, unknown>).hasDongle as boolean ?? false);
    setArrayConnectionTopology((item as Record<string, unknown>).arrayConnectionTopology as "parallel" | "series" | "separate" | null ?? "parallel");
    setPendingSwap(null);
  }, [item]);

  const cat = item.category ?? "";
  const hasBattery = caps.includes("battery_storage") || cat === "battery";
  const hasSolar = caps.includes("solar_generation") || cat === "solar_panel";
  const isDcDc = caps.includes("dc_dc_charging") || cat === "dc_dc_charger";
  const isMppt = caps.includes("mppt_charging") || cat === "mppt_charger" || cat === "charge_controller";
  const hasController = isMppt || isDcDc;
  const hasInverter = caps.includes("ac_inversion") || cat === "inverter" || cat === "inverter_charger";
  const hasDcdc = isDcDc;
  const hasAcCharger = (caps.includes("ac_charging") && !caps.includes("ac_inversion")) || (cat === "inverter_charger" && !hasInverter);
  // Inverter chargers with built-in MPPT (all-in-one) should also be able to link solar arrays
  const isMpptOrHasBuiltInMppt = isMppt || (hasInverter && caps.includes("mppt_charging"));
  const isDualDcDcMppt = isDcDc && isMppt;

  const solarConfiguredTotal = series * parallel;
  const batConfiguredTotal = batSeries * batParallel;

  const specChips = buildSpecChips(item);

  const handleConfirm = () => {
    const batteryQty = batSeries * batParallel;
    onConfirm({
      ...item,
      userQty: hasBattery ? batteryQty : qty,
      seriesCount: hasSolar ? series : hasBattery ? batSeries : 1,
      parallelCount: hasSolar ? parallel : hasBattery ? batParallel : 1,
      mounting,
      tiltAngle,
      azimuth,
      wiring: hasBattery ? (batSeries > 1 && batParallel > 1 ? "series-parallel" : batSeries > 1 ? "series" : "parallel") : undefined,
      sourceSolarArrayIds: linkedArrayIds,
      sourceBatteryIds: linkedBatteryIds.length > 0 ? linkedBatteryIds : undefined,
      batteryChemistry: hasBattery ? batteryChemistry : undefined,
      tempBehavior: hasBattery ? tempBehavior : undefined,
      hasDongle,
      ...(isDualDcDcMppt ? { lowSolarShutdownA } : {}),
      arrayConnectionTopology,
    } as ComponentResult);
  };

  return (
    <div className="rounded-2xl border p-4 space-y-4 animate-fade-up" style={{ background: `${capColor}06`, borderColor: `${capColor}30` }}>
      {/* Product summary */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${capColor}15` }}>
          <i className="ri-cpu-line text-sm" style={{ color: capColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold truncate" style={{ color: "var(--color-ink)" }}>{item.model_name}</p>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.brand}</p>
            {badges.map((b) => (
              <span key={b.cap} className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: `${b.color}12`, color: b.color }}>
                <i className={`${b.icon} text-[8px] mr-0.5`} />{b.label}{b.detail ? ` ${b.detail}` : ""}
              </span>
            ))}
          </div>
          {/* Battery summary — compact read-only specs */}
          {hasBattery && (
            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
              {item.capacity_ah != null && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${capColor}10`, color: capColor }}>
                  {item.capacity_ah}Ah
                </span>
              )}
              {item.voltage_v != null && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${capColor}10`, color: capColor }}>
                  {item.voltage_v}V
                </span>
              )}
              {item.chemistry && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${capColor}10`, color: capColor }}>
                  {item.chemistry.toUpperCase()}
                </span>
              )}
              {item.max_charge_current_a != null && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${capColor}10`, color: capColor }}>
                  {item.max_charge_current_a}A charge
                </span>
              )}
              {item.max_discharge_current_a != null && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${capColor}10`, color: capColor }}>
                  {item.max_discharge_current_a}A discharge
                </span>
              )}
            </div>
          )}
        </div>
        <span className="text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0" style={{ background: `${capColor}15`, color: capColor }}>
          {isEditMode ? "Editing" : "Verified"}
        </span>
      </div>

      {/* Ecosystem warnings */}
      {item.ecosystemWarnings && item.ecosystemWarnings.length > 0 && (
        <div className="rounded-lg border p-3 space-y-2" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" }}>
          {item.ecosystemWarnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <i className={`ri-${w.severity === "error" ? "error-warning" : "alert"}-line text-[10px] mt-0.5 flex-shrink-0`} style={{ color: w.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }} />
              <p className="text-[11px] leading-relaxed" style={{ color: w.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}>{w.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* Spec chips for controllers / inverters / DC-DC */}
      {(hasInverter || hasController || hasDcdc || hasAcCharger) && specChips.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {specChips.map((chip, i) => (
            <span key={i} className="text-[11px] font-medium" style={{ color: chip.color }}>
              {chip.label}
            </span>
          ))}
        </div>
      )}

      {/* Inverter/Charger combo metrics */}
      {hasInverter && (item.capabilities.includes("ac_charging") || (item.inverter_type ?? "").includes("inverter_charger") || (item.inverter_type ?? "").includes("all_in_one")) && (
        <div className="rounded-lg border p-3" style={{ background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-success)" }}>
            <i className="ri-flashlight-line mr-1" />Inverter + Charger specs
          </p>
          <div className="grid grid-cols-2 gap-2">
            {item.continuous_watts != null && (
              <div className="rounded-md p-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Inverter output</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{item.continuous_watts.toLocaleString()}W</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>continuous</p>
              </div>
            )}
            {item.peak_watts != null && (
              <div className="rounded-md p-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Surge output</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{item.peak_watts.toLocaleString()}W</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>peak surge</p>
              </div>
            )}
            {(item.max_charge_current_a ?? item.output_current_a) != null && (
              <div className="rounded-md p-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>AC charge amps</p>
                <p className="text-sm font-black" style={{ color: "var(--color-success)" }}>{item.max_charge_current_a ?? item.output_current_a}A</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>from shore power</p>
              </div>
            )}
            {item.voltage_v != null && (
              <div className="rounded-md p-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>System voltage</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{item.voltage_v}V</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>DC battery bank</p>
              </div>
            )}
          </div>
          {(item.max_charge_current_a == null && item.output_current_a == null) && (
            <p className="text-[9px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-1" />
              Charge amp spec not in database yet. Check the datasheet for AC charge current (A).
            </p>
          )}
        </div>
      )}

      {/* 1-per-line-item note for all non-battery/non-solar devices */}
      {!hasBattery && !hasSolar && (
        <p className="text-[10px] px-1" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-information-line mr-1" />
          1 per line item — add another line item if you have a second unit
        </p>
      )}

      {/* ── Wireless Monitoring / BT Dongle section ────────────────── */}
      {(() => {
        const mc = item.monitoringConnectivity ?? item.monitoring_connectivity;
        if (!mc) return null;
        const pills = getConnectivityPills(mc);
        if (pills.length === 0) return null;

        // Use the specific module name from the product data if available, otherwise fall back to brand lookup
        const specificModuleName = (mc as typeof mc & { btModuleRequired?: string }).btModuleRequired ?? null;
        const dongle = mc.bluetoothModule
          ? specificModuleName
            ? { brand: item.brand, model: specificModuleName, productId: "" }
            : getDongleInfo(item.brand)
          : null;

        return (
          <div className="rounded-xl border p-3.5 space-y-3" style={{ background: "var(--color-card)", borderColor: "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" }}>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}>
                <i className="ri-bluetooth-line text-[10px]" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Wireless Monitoring
              </p>
            </div>



            {/* Built-in BT */}
            {mc.builtInBluetooth && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" }}>
                <i className="ri-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
                <div>
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-success)" }}>Bluetooth built-in</span>
                  <span className="text-[9px] ml-1.5" style={{ color: "var(--color-ink-muted)" }}>
                    Connects directly via {mc.appCompatible?.join(" or ") ?? "app"}
                  </span>
                </div>
              </div>
            )}

            {/* WiFi built-in */}
            {mc.wifi && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" }}>
                <i className="ri-wifi-line text-[10px]" style={{ color: "var(--color-success)" }} />
                <div>
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-success)" }}>WiFi built-in</span>
                  <span className="text-[9px] ml-1.5" style={{ color: "var(--color-ink-muted)" }}>
                    Connects via {mc.appCompatible?.join(" or ") ?? "network"}
                  </span>
                </div>
              </div>
            )}

            {/* BT dongle required */}
            {mc.bluetoothModule && dongle && (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2 px-3 py-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))" }}>
                  <i className="ri-bluetooth-connect-line text-[10px] mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <div>
                    <span className="text-[11px] font-bold" style={{ color: "var(--color-warning)" }}>Bluetooth requires a dongle</span>
                    <span className="text-[9px] block mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      This device needs a <strong>{dongle.brand} {dongle.model}</strong> to enable wireless monitoring.
                      The dongle plugs into the device&apos;s data port (VE.Direct / RS-485 / RJ12).
                    </span>
                  </div>
                </div>

                {/* "I have the dongle" checkbox */}
                <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-all"
                  style={{ background: hasDongle ? "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))" : "var(--color-surface-alt)", border: hasDongle ? "1.5px solid color-mix(in srgb, var(--color-warning) 30%, var(--color-border))" : "1.5px solid var(--color-surface-border)" }}
                >
                  <div
                    className="w-4 h-4 flex items-center justify-center rounded flex-shrink-0 border-2 transition-all cursor-pointer"
                    style={{ background: hasDongle ? "var(--color-warning)" : "transparent", borderColor: hasDongle ? "var(--color-warning)" : "var(--color-ink-faint)" }}
                    onClick={(e) => { e.preventDefault(); setHasDongle(!hasDongle); }}
                  >
                    {hasDongle && <i className="ri-check-line text-[9px] text-white" />}
                  </div>
                  <input
                    type="checkbox"
                    checked={hasDongle}
                    onChange={(e) => setHasDongle(e.target.checked)}
                    className="sr-only"
                  />
                  <span className="text-[11px] font-semibold" style={{ color: hasDongle ? "var(--color-warning)" : "var(--color-ink-muted)" }}>
                    {hasDongle ? "I already have the" : "Add the"} {dongle.brand} {dongle.model}
                  </span>
                </label>
              </div>
            )}

            {/* CANBus info */}
            {mc.canBus && !mc.builtInBluetooth && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))" }}>
                <i className="ri-git-branch-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                <div>
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-learn)" }}>CANBus</span>
                  <span className="text-[9px] ml-1.5" style={{ color: "var(--color-ink-muted)" }}>
                    Connects to system bus for centralised monitoring
                  </span>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Quantity section — only shown for batteries and solar panels */}
      {(hasBattery || hasSolar) && (
        <div className="rounded-xl border p-3.5 space-y-3" style={{ background: "var(--color-card)", borderColor: `${capColor}25` }}>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${capColor}12` }}>
              <i className="ri-stack-line text-[10px]" style={{ color: capColor }} />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              {hasBattery ? "Battery bank configuration" : "Array configuration"}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <QtyStepper
              label={hasBattery ? "Total batteries" : "Total panels"}
              value={qty}
              onChange={setQty}
              capColor={capColor}
            />
            <QtyStepper
              label={hasBattery ? "In series" : "Panels per string"}
              value={hasSolar ? series : batSeries}
              onChange={(v) => hasSolar ? setSeries(v) : setBatSeries(v)}
              capColor={capColor}
            />
            <QtyStepper
              label="Parallel strings"
              value={hasSolar ? parallel : batParallel}
              onChange={(v) => hasSolar ? setParallel(v) : setBatParallel(v)}
              capColor={capColor}
            />
          </div>

          {/* Correlation check for batteries */}
          {hasBattery && (
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] font-semibold" style={{ color: batConfiguredTotal === qty ? capColor : "var(--color-danger)" }}>
                <i className={`ri-${batConfiguredTotal === qty ? "check-line" : "error-warning-line"} mr-1`} />
                {batSeries}S × {batParallel}P = {batConfiguredTotal} {batConfiguredTotal === qty ? "— matches" : `— does not match your ${qty} batteries`}
                {batConfiguredTotal === qty && (
                  <span className="ml-1.5 text-[10px] font-medium opacity-70">· {topologyLabel(batSeries, batParallel)}</span>
                )}
              </p>
              {batConfiguredTotal !== qty && (
                <button
                  onClick={() => { setBatSeries(1); setBatParallel(qty); }}
                  className="text-[10px] font-bold px-2 py-1 rounded-md cursor-pointer whitespace-nowrap"
                  style={{ background: `${capColor}10`, color: capColor }}
                >
                  Auto-fix: 1S{qty}P
                </button>
              )}
            </div>
          )}

          {/* Correlation check for solar */}
          {hasSolar && (
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] font-semibold" style={{ color: solarConfiguredTotal === qty ? capColor : "var(--color-danger)" }}>
                <i className={`ri-${solarConfiguredTotal === qty ? "check-line" : "error-warning-line"} mr-1`} />
                {series}S × {parallel}P = {solarConfiguredTotal} {solarConfiguredTotal === qty ? "— matches" : `— does not match your ${qty} panels`}
                {solarConfiguredTotal === qty && (
                  <span className="ml-1.5 text-[10px] font-medium opacity-70">· {topologyLabel(series, parallel)}</span>
                )}
              </p>
              {solarConfiguredTotal !== qty && (
                <button
                  onClick={() => { setSeries(1); setParallel(qty); }}
                  className="text-[10px] font-bold px-2 py-1 rounded-md cursor-pointer whitespace-nowrap"
                  style={{ background: `${capColor}10`, color: capColor }}
                >
                  Auto-fix: 1S{qty}P
                </button>
              )}
            </div>
          )}

          {/* Mounting type for solar only */}
          {hasSolar && (
            <div className="pt-1">
              <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Mounting type</p>
              <div className="grid grid-cols-2 gap-2">
                {(["roof_fixed", "tilt", "portable", "ground"] as const).map((m) => (
                  <button key={m} onClick={() => setMounting(m)}
                    className="px-3 py-2 rounded-lg text-[11px] font-semibold border cursor-pointer transition-all"
                    style={{ background: mounting === m ? `${capColor}08` : "var(--color-surface-alt)", borderColor: mounting === m ? `${capColor}40` : "var(--color-surface-border)", color: mounting === m ? capColor : "var(--color-ink-muted)" }}>
                    {m === "roof_fixed" ? "Roof fixed" : m === "tilt" ? "Roof tilt" : m === "portable" ? "Portable" : "Ground mount"}
                  </button>
                ))}
              </div>
              {(mounting === "tilt" || mounting === "ground") && (
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Tilt angle (&deg;)</label>
                    <input type="text" inputMode="numeric" pattern="[0-9]*" value={tiltAngle ?? ""}
                      onChange={(e) => setTiltAngle(e.target.value === "" ? null : Math.max(0, Math.min(90, parseInt(e.target.value, 10) || 0)))}
                      placeholder="30" className="w-full h-9 px-3 rounded-lg border outline-none text-sm text-center"
                      style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }} />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Azimuth (&deg;)</label>
                    <input type="text" inputMode="numeric" pattern="[0-9]*" value={azimuth ?? ""}
                      onChange={(e) => setAzimuth(e.target.value === "" ? null : Math.max(0, Math.min(360, parseInt(e.target.value, 10) || 0)))}
                      placeholder="180" className="w-full h-9 px-3 rounded-lg border outline-none text-sm text-center"
                      style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Controller topology — which solar arrays feed in (MPPT only, not DC-DC only; also AIO inverter chargers with MPPT) */}
      {isMpptOrHasBuiltInMppt && solarArrays.length > 0 && (
        <div className="rounded-lg p-3 border space-y-2" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Which solar arrays feed into this device?</p>
          {solarArrays.map((arr) => {
            const linked = linkedArrayIds.includes(arr.id);
            // Derive which controller this array belongs to — check both arr.linkedMpptId
            // AND chargeControllers.sourceSolarArrayIds (ground truth for wiring state).
            // arr.linkedMpptId may be stale if the controller was linked via sourceSolarArrayIds.
            const resolvedLinkedCtrlId = arr.linkedMpptId
              ?? chargeControllers.find((c) => (c.sourceSolarArrayIds ?? []).includes(arr.id))?.id
              ?? null;
            // Check if this array is already linked to another controller (not this one)
            const alreadyLinkedElsewhere = !linked && resolvedLinkedCtrlId != null && resolvedLinkedCtrlId !== item.id;
            // Update pendingSwap to use the resolved ctrl id
            let compat: { ok: boolean; issue?: string; severity: "error" | "warn" } | null = null;
            if (linked && item.max_pv_voltage_v != null && item.mppt_charge_current_a != null) {
              const ctrlCompat = {
                maxChargeA: item.mppt_charge_current_a ?? 30,
                maxPvVoltage: item.max_pv_voltage_v ?? null,
                maxPvWatts: item.max_pv_input_watts ?? null,
                sourceSolarArrayIds: linkedArrayIds,
                sourceAlternator: null,
                controllerType: (item.controllerType as import("@/lib/atomicComponents").ChargeControllerType) ?? "mppt",
              };
              compat = checkArrayControllerCompat(arr, ctrlCompat, systemVoltage);
            }
            const arrayLabel = arr.name && arr.name !== `${arr.brand} ${arr.model}`
              ? `${arr.name} — ${arr.seriesCount}S×${arr.parallelCount}P × ${arr.brand} ${arr.model}`
              : `${arr.brand} ${arr.model} — ${arr.seriesCount}S×${arr.parallelCount}P (${arr.qty}×${arr.wattsPerPanel}W)`;
            const linkedCtrl = alreadyLinkedElsewhere ? chargeControllers.find((c) => c.id === resolvedLinkedCtrlId) : null;
            const ctrlLabel = linkedCtrl ? `${linkedCtrl.brand} ${linkedCtrl.model}` : "another controller";
            return (
              <div key={arr.id}>
                <label className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer border transition-all"
                  style={{ background: linked ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" : alreadyLinkedElsewhere ? "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))" : "var(--color-surface-alt)", borderColor: linked ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))" : alreadyLinkedElsewhere ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" : "var(--color-surface-border)" }}>
                  <div
                    className="w-4 h-4 flex items-center justify-center rounded flex-shrink-0 border-2 transition-all"
                    style={{ background: linked ? "var(--color-success)" : "transparent", borderColor: linked ? "var(--color-success)" : "var(--color-ink-faint)" }}
                  >
                    {linked && <i className="ri-check-line text-[9px] text-white" />}
                  </div>
                  <input
                    type="checkbox"
                    checked={linked}
                    onChange={() => {
                      if (alreadyLinkedElsewhere) {
                        setPendingSwap({
                          arrId: arr.id,
                          arrName: arrayLabel,
                          fromCtrlName: ctrlLabel,
                          fromCtrlId: resolvedLinkedCtrlId,
                        });
                      } else {
                        setLinkedArrayIds((prev) => prev.includes(arr.id) ? prev.filter((id) => id !== arr.id) : [...prev, arr.id]);
                      }
                    }}
                    className="sr-only"
                  />
                  <span className={`text-[11px] font-semibold flex-1 ${alreadyLinkedElsewhere ? "italic" : ""}`} style={{ color: linked ? "var(--color-success)" : alreadyLinkedElsewhere ? "var(--color-warning)" : "var(--color-ink-muted)" }}>
                    {arrayLabel}
                  </span>
                  {alreadyLinkedElsewhere && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }} title={`Linked to ${ctrlLabel}`}>
                      <i className="ri-link-m mr-0.5" />Linked to {ctrlLabel}
                    </span>
                  )}
                </label>
                {alreadyLinkedElsewhere && (
                  <p className="text-[9px] ml-6 mt-0.5" style={{ color: "var(--color-warning)" }}>
                    <i className="ri-alert-line mr-0.5" />Currently linked to <strong>{ctrlLabel}</strong>. Selecting it here will move it to this controller.
                  </p>
                )}
                {linked && compat && !compat.ok && compat.issue && (
                  <p className="text-[9px] ml-6 mt-0.5" style={{ color: compat.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}>
                    <i className={`ri-${compat.severity === "error" ? "error-warning" : "alert"}-line mr-0.5`} />{compat.issue}
                  </p>
                )}
              </div>
            );
          })}
          {linkedArrayIds.length >= 2 && solarArrays.filter((a) => linkedArrayIds.includes(a.id)).length >= 2 && (
            <SolarArrayWiringPanel
              solarArrays={solarArrays.filter((a) => linkedArrayIds.includes(a.id))}
              chargeControllers={[]}
              systemVoltage={systemVoltage}
              selectedTopology={arrayConnectionTopology}
              selectedSeasons={selectedSeasons}
              locationLat={locationLat}
              onTopologySelect={(topology) => {
                setArrayConnectionTopology(topology);
              }}
            />
          )}

          {/* Swap confirmation modal */}
          {pendingSwap && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ background: "color-mix(in srgb, var(--color-forest) 35%, transparent)" }}>
              <div className="rounded-2xl border p-5 max-w-sm w-full mx-4 shadow-xl" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
                    <i className="ri-exchange-line text-sm" style={{ color: "var(--color-warning)" }} />
                  </div>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Move solar array?</p>
                </div>
                <p className="text-[11px] leading-relaxed mb-1" style={{ color: "var(--color-ink-muted)" }}>
                  <strong>{pendingSwap.arrName}</strong> is currently linked to <strong style={{ color: "var(--color-ink)" }}>{pendingSwap.fromCtrlName}</strong>.
                </p>
                <p className="text-[11px] leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
                  Do you want to move it to this controller instead?
                </p>
                {pendingSwap.fromCtrlId && (() => {
                  // Count arrays linked to the source controller via EITHER linkedMpptId OR sourceSolarArrayIds
                  const sourceCtrl = chargeControllers.find((c) => c.id === pendingSwap.fromCtrlId);
                  const arraysOnSourceCtrl = solarArrays.filter((a) =>
                    a.linkedMpptId === pendingSwap.fromCtrlId ||
                    (sourceCtrl?.sourceSolarArrayIds ?? []).includes(a.id)
                  ).length;
                  if (arraysOnSourceCtrl <= 1) {
                    return (
                      <div className="rounded-lg p-2.5 mb-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" }}>
                        <i className="ri-alert-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-danger)" }}>
                          <strong>{pendingSwap.fromCtrlName}</strong> will have <strong>no solar arrays</strong> connected. This affects your dashboard calculations.
                        </p>
                      </div>
                    );
                  }
                  return null;
                })()}
                <div className="flex items-center gap-2">
                  <button onClick={() => setPendingSwap(null)} className="flex-1 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    Keep on {pendingSwap.fromCtrlName}
                  </button>
                  <button onClick={() => {
                    setLinkedArrayIds((prev) => prev.includes(pendingSwap.arrId) ? prev : [...prev, pendingSwap.arrId]);
                    setPendingSwap(null);
                  }} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}>
                    <i className="ri-arrow-right-line mr-1" />Move to this controller
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Monitoring device → battery linking — which batteries does this device monitor? */}
      {cat === "monitoring" && batteries.length > 0 && (
        <div className="rounded-lg p-3 border space-y-2" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Which batteries does this monitor?</p>
          {batteries.map((bat) => {
            const linked = linkedBatteryIds.includes(bat.id);
            return (
              <label key={bat.id} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer border transition-all"
                style={{ background: linked ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))" : "var(--color-surface-alt)", borderColor: linked ? "color-mix(in srgb, var(--color-learn) 25%, var(--color-border))" : "var(--color-surface-border)" }}>
                <div
                  className="w-4 h-4 flex items-center justify-center rounded flex-shrink-0 border-2 transition-all"
                  style={{ background: linked ? "var(--color-learn)" : "transparent", borderColor: linked ? "var(--color-learn)" : "var(--color-ink-faint)" }}
                >
                  {linked && <i className="ri-check-line text-[9px] text-white" />}
                </div>
                <input
                  type="checkbox"
                  checked={linked}
                  onChange={() => setLinkedBatteryIds((prev) => prev.includes(bat.id) ? prev.filter((bid) => bid !== bat.id) : [...prev, bat.id])}
                  className="sr-only"
                />
                <span className="text-[11px] font-semibold flex-1" style={{ color: linked ? "var(--color-learn)" : "var(--color-ink-muted)" }}>
                  {bat.brand} {bat.model}
                  {bat.chemistry && <span className="text-[9px] ml-1.5" style={{ color: "var(--color-ink-faint)" }}>({bat.chemistry.toUpperCase()})</span>}
                </span>
                {linked && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", color: "var(--color-learn)" }}>
                    <i className="ri-link-m mr-0.5" />Linked
                  </span>
                )}
              </label>
            );
          })}
          {linkedBatteryIds.length === 0 && (
            <p className="text-[9px] px-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-1" />Select one or more batteries for this monitor to track — leave unselected if you only want general monitoring.
            </p>
          )}
        </div>
      )}

      {/* Dual DC-DC+MPPT low-solar shutdown threshold */}
      {isDualDcDcMppt && isDcDc && (
        <div className="rounded-xl border p-3.5 space-y-3" style={{ background: "var(--color-card)", borderColor: `${capColor}25` }}>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))` }}>
              <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-warning)" }} />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Dual charger — low solar shutdown</p>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            When solar input falls below this threshold, the MPPT path shuts off and only the DC-DC path charges.
            Set to 0A to disable (always combine both sources).
          </p>
          <select
            value={lowSolarShutdownA}
            onChange={(e) => setLowSolarShutdownA(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none cursor-pointer"
            style={{ background: "var(--color-surface-alt)", borderColor: `color-mix(in srgb, var(--color-warning) 30%, var(--color-border))`, color: "var(--color-ink)" }}
          >
            <option value={0}>0A — Disabled (always combine both sources)</option>
            <option value={1}>1A</option>
            <option value={2}>2A</option>
            <option value={3}>3A</option>
            <option value={4}>4A</option>
            <option value={5}>5A</option>
            <option value={6}>6A</option>
            <option value={7}>7A — Factory default</option>
            <option value={8}>8A</option>
            <option value={9}>9A</option>
            <option value={10}>10A — Best for highest potential charge amps while driving in the day</option>
          </select>
          <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            Factory default is 7A. Lower values keep MPPT combining longer (more solar yield).
            Higher values ensure DC-DC has clean priority on flat days. 0 = always combine.
          </p>
        </div>
      )}

      {/* Sizing target comparison is intentionally hidden in CapabilityConfigPanel.
           The review step in AIComponentPicker handles target comparison for batteries/solar.
           Charger/inverter "meets target" pill was removed per user request. */}
      {sizingTarget && (hasBattery || hasSolar) && (() => {
        const isInverterType = hasInverter;
        const isMpptType = isMppt && !hasInverter;
        const targetW = sizingTarget.inverterW;
        const targetA = sizingTarget.mpptA;
        const configuredW = item.continuous_watts ?? 0;
        const configuredA = item.mppt_charge_current_a ?? item.output_current_a ?? 0;

        const inverterMeets = isInverterType && targetW ? configuredW >= targetW * 0.8 : null;
        const mpptMeets = isMpptType && targetA ? configuredA >= targetA * 0.8 : null;
        const anyMeets = inverterMeets === true || mpptMeets === true;
        const anyFails = inverterMeets === false || mpptMeets === false;
        const color = anyMeets && !anyFails ? "var(--color-success)" : anyFails ? "var(--color-warning)" : "var(--color-ink-faint)";
        const bg = anyMeets && !anyFails
          ? "color-mix(in srgb, var(--color-success) 7%, var(--color-surface))"
          : anyFails
            ? "color-mix(in srgb, var(--color-warning) 7%, var(--color-surface))"
            : "var(--color-surface-alt)";

        if (!targetW && !targetA) return null;

        return (
          <div className="rounded-lg p-2.5 flex items-start gap-2.5" style={{ background: bg, border: `1.5px solid ${color}40` }}>
            <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: color }}>
              <i className={`${anyMeets && !anyFails ? "ri-check-line" : anyFails ? "ri-alert-line" : "ri-information-line"} text-[9px] text-white`} />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              {isInverterType && targetW != null && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black" style={{ color: "var(--color-ink)" }}>
                    {configuredW.toLocaleString()}W inverter
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>vs ~{targetW.toLocaleString()}W target</span>
                  {inverterMeets === true && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>✓ meets target</span>
                  )}
                  {inverterMeets === false && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>{(targetW - configuredW).toLocaleString()}W short</span>
                  )}
                </div>
              )}
              {isMpptType && targetA != null && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black" style={{ color: "var(--color-ink)" }}>
                    {configuredA}A MPPT
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>vs ~{targetA}A target</span>
                  {mpptMeets === true && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>✓ meets target</span>
                  )}
                  {mpptMeets === false && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>{targetA - configuredA}A short</span>
                  )}
                </div>
              )}
              {sizingTarget.derivation && (
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-lightbulb-flash-line mr-0.5" />{sizingTarget.derivation}
                </p>
              )}
            </div>
          </div>
        );
      })()}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button onClick={onCancel} className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
          {isEditMode ? "Cancel" : "Back"}
        </button>
        <button onClick={handleConfirm} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer" style={{ background: capColor }}>
          {isEditMode ? "Update" : "Add to Rig"}
        </button>
        {isEditMode && onRemove && (
          <button onClick={onRemove} className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer border"
            style={{ borderColor: "color-mix(in srgb, var(--color-danger) 30%, var(--color-border))", color: "var(--color-danger)", background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))" }}>
            <i className="ri-delete-bin-line mr-1" />Remove
          </button>
        )}
      </div>
    </div>
  );
}