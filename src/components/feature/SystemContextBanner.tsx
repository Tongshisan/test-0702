import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  loadAllSystems,
  getActiveSystemId,
  getLocationProfilesForSystem,
  SYSTEM_TYPE_META,
  getDisplayName,
  type OffGridSystem,
  type LocationProfile,
} from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { getControllerCapabilities } from "@/lib/atomicComponents";
import type { ChargeControllerType } from "@/lib/atomicComponents";

interface SystemContextBannerProps {
  /** Which fields to pre-fill. Tool passes what it can use. */
  prefillFields?: Array<"voltage" | "chemistry" | "panels" | "battery" | "loads" | "sunHours">;
  /** Called when user clicks "Use this system" — passes the resolved values */
  onUseSystem?: (ctx: SystemContext) => void;
  /** Called when user clicks "Start fresh" */
  onStartFresh?: () => void;
  /** If true, banner is already applied (show applied state) */
  applied?: boolean;
  /** Custom label for the apply button */
  applyLabel?: string;
  /** Accent colour override */
  accentColor?: string;
}

export interface SystemContext {
  systemId: string;
  systemName: string;
  systemType: string;
  voltage: 12 | 24;
  chemistry: "lifepo4" | "agm" | "gel" | null;
  batteryAh: number | null;
  batteryQty: number | null;
  panelWatts: number | null;
  panelQty: number | null;
  totalLoadWh: number | null;
  dcLoadW: number | null;
  sunHours: number | null;
  locationName: string | null;
  color: string;
  alternatorAmps: number | null;
  alternatorIsDefault: boolean;
  hasExistingDcdc: boolean;
  existingDcdcLabel: string | null;
}

function resolveContext(system: OffGridSystem, profiles: LocationProfile[]): SystemContext {
  const ec = system.existingComponents;
  const activeProfile =
    profiles.find((p) => p.id === system.activeLocationProfileId) ?? profiles[0] ?? null;

  const loadProfiles = loadAllLoadProfiles();
  const lp = loadProfiles.find((p) => p.setupId === system.id) ?? null;
  const dcWh =
    lp?.dcLoads
      .filter((l) => l.enabled)
      .reduce(
        (s, l) =>
          s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty,
        0
      ) ?? 0;
  const acWh =
    lp?.acLoads
      .filter((l) => l.enabled)
      .reduce(
        (s, l) =>
          s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty,
        0
      ) ?? 0;
  const totalLoadWh = dcWh + acWh > 0 ? Math.round(dcWh + acWh) : null;

  const meta = SYSTEM_TYPE_META[system.type];
  const alt = (system as Record<string, unknown>).alternator as Record<string, unknown> | undefined;
  const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown[]> | undefined;

  // Read battery from atomicInventory (modern) first, fall back to existingComponents (legacy)
  const aiBatteries = ai?.batteries as Array<Record<string, unknown>> | undefined;
  let batteryChemistry: SystemContext["chemistry"] = null;
  let batteryAh: number | null = null;
  let batteryQty: number | null = null;
  if (aiBatteries && aiBatteries.length > 0) {
    batteryChemistry = (aiBatteries[0].chemistry as string) === "lifepo4" ? "lifepo4"
      : (aiBatteries[0].chemistry as string) === "agm" ? "agm"
      : (aiBatteries[0].chemistry as string) === "gel" ? "gel" : null;
    batteryAh = aiBatteries.reduce((sum, b) => sum + ((b.nominalAh as number) ?? 0) * ((b.parallelCount as number) ?? 1), 0);
    batteryQty = aiBatteries.reduce((sum, b) => sum + ((b.qty as number) ?? 1), 0);
  } else if (ec?.battery) {
    batteryChemistry = ec.battery.chemistry ?? null;
    batteryAh = ec.battery.ah ?? null;
    batteryQty = ec.battery.qty ?? null;
  }

  // Read solar from atomicInventory (modern) first
  const aiSolar = ai?.solarArrays as Array<Record<string, unknown>> | undefined;
  let panelWatts: number | null = null;
  let panelQty: number | null = null;
  if (aiSolar && aiSolar.length > 0) {
    const active = aiSolar.filter((a) => a.isActive !== false);
    panelWatts = active.reduce((sum, a) => sum + ((a.wattsPerPanel as number) ?? 0) * ((a.qty as number) ?? 1), 0);
    panelQty = active.reduce((sum, a) => sum + ((a.qty as number) ?? 0), 0);
  } else if (ec?.panels) {
    panelWatts = ec.panels.watts ?? null;
    panelQty = ec.panels.qty ?? null;
  }

  // Check DC-DC from all sources
  const dcdcChargers = ai?.dcdcChargers as Array<Record<string, unknown>> | undefined;
  const chargeControllers = ai?.chargeControllers as Array<Record<string, unknown>> | undefined;
  const hasDcdcController = chargeControllers?.some((c) => {
    const caps = getControllerCapabilities((c.controllerType as string) ?? "other");
    return caps.hasDcdc || c.sourceAlternator === true;
  }) ?? false;
  const hasExistingDcdc = (dcdcChargers && dcdcChargers.length > 0) || !!ec?.dcdc || hasDcdcController;
  let existingDcdcLabel: string | null = null;
  if (dcdcChargers && dcdcChargers.length > 0) {
    const d = dcdcChargers[0];
    existingDcdcLabel = `${d.brand ?? ""} ${d.model ?? ""} ${d.outputA ?? ""}A`.trim();
  } else if (chargeControllers?.find((c) => {
    const caps = getControllerCapabilities((c.controllerType as string) ?? "other");
    return caps.hasDcdc || c.sourceAlternator === true;
  })) {
    const cc = chargeControllers.find((c) => {
      const caps = getControllerCapabilities((c.controllerType as string) ?? "other");
      return caps.hasDcdc || c.sourceAlternator === true;
    })!;
    existingDcdcLabel = `${cc.brand ?? ""} ${cc.model ?? ""} ${cc.maxChargeA ?? ""}A`.trim();
  } else if (ec?.dcdc) {
    existingDcdcLabel = `${ec.dcdc.brand ?? ""} ${ec.dcdc.model ?? ""} ${ec.dcdc.outputA ?? ""}A`.trim();
  }

  return {
    systemId: system.id,
    systemName: getDisplayName(system),
    systemType: system.type,
    voltage: system.voltage as 12 | 24,
    chemistry: batteryChemistry,
    batteryAh,
    batteryQty,
    panelWatts,
    panelQty,
    totalLoadWh,
    dcLoadW: dcWh > 0 ? Math.round(dcWh) : null,
    sunHours: activeProfile?.avgSunHours ?? null,
    locationName: activeProfile?.locationName?.split(",")[0]?.trim() ?? null,
    color: meta.color,
    alternatorAmps: alt?.hasAlternator ? (alt.alternatorAmps as number) ?? null : null,
    alternatorIsDefault: alt?.is_default === true,
    hasExistingDcdc,
    existingDcdcLabel,
  };
}

export default function SystemContextBanner({
  prefillFields = ["voltage", "chemistry", "panels", "battery", "loads", "sunHours"],
  onUseSystem,
  onStartFresh,
  applied = false,
  applyLabel = "Use this system",
  accentColor,
}: SystemContextBannerProps) {
  const navigate = useNavigate();
  const [systems] = useState(() => loadAllSystems());
  const [activeId] = useState(() => getActiveSystemId() ?? systems[0]?.id ?? null);
  const [dismissed, setDismissed] = useState(false);

  const activeSystem = systems.find((s) => s.id === activeId) ?? systems[0] ?? null;

  if (!activeSystem || dismissed) return null;

  const profiles = getLocationProfilesForSystem(activeSystem.id);
  const ctx = resolveContext(activeSystem, profiles);
  const meta = SYSTEM_TYPE_META[activeSystem.type];
  const color = accentColor ?? ctx.color;

  // Build the pill list of what will be pre-filled
  const pills: { label: string; value: string; icon: string }[] = [];
  if (prefillFields.includes("voltage")) {
    pills.push({ label: "Voltage", value: `${ctx.voltage}V`, icon: "ri-flashlight-line" });
  }
  if (prefillFields.includes("chemistry") && ctx.chemistry) {
    pills.push({
      label: "Battery",
      value: ctx.chemistry === "lifepo4" ? "LiFePO4" : ctx.chemistry.toUpperCase(),
      icon: "ri-battery-2-charge-line",
    });
  }
  if (prefillFields.includes("battery") && ctx.batteryAh) {
    pills.push({
      label: "Capacity",
      value: `${(ctx.batteryAh * (ctx.batteryQty ?? 1))}Ah`,
      icon: "ri-battery-charge-line",
    });
  }
  if (prefillFields.includes("panels") && ctx.panelWatts) {
    pills.push({
      label: "Solar",
      value: `${ctx.panelWatts * (ctx.panelQty ?? 1)}W`,
      icon: "ri-sun-line",
    });
  }
  if (prefillFields.includes("loads") && ctx.totalLoadWh) {
    pills.push({
      label: "Loads",
      value: `${ctx.totalLoadWh}Wh/day`,
      icon: "ri-plug-2-line",
    });
  }
  if (prefillFields.includes("alternator") && ctx.alternatorAmps) {
    pills.push({
      label: "Alternator",
      value: `${ctx.alternatorAmps}A`,
      icon: "ri-steering-2-line",
    });
  }
  if (prefillFields.includes("loads") && ctx.dcLoadW) {
    pills.push({
      label: "DC Loads",
      value: `${ctx.dcLoadW}W`,
      icon: "ri-plug-line",
    });
  }
  if (prefillFields.includes("sunHours") && ctx.sunHours) {
    pills.push({
      label: "Sun hours",
      value: `${ctx.sunHours}h/day`,
      icon: "ri-sun-foggy-line",
    });
  }

  if (applied) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl border mb-5"
        style={{ backgroundColor: `${color}08`, borderColor: `${color}25` }}
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ backgroundColor: `${color}15` }}
        >
          <i className={`${meta.icon} text-sm`} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold" style={{ color }}>
              Using: {getDisplayName(activeSystem)}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold" style={{ background: `${color}15`, color }}>
              {ctx.voltage}V
            </span>
            {ctx.locationName && (
              <span className="text-[10px] text-stone-400 flex items-center gap-1">
                <i className="ri-map-pin-line text-[9px]" />
                {ctx.locationName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            {pills.map((p) => (
              <span key={p.label} className="text-[10px] text-stone-500 flex items-center gap-1">
                <i className={`${p.icon} text-[9px]`} style={{ color }} />
                {p.value}
              </span>
            ))}
          </div>
        </div>
        <button
          onClick={() => { setDismissed(true); onStartFresh?.(); }}
          className="text-[10px] font-semibold text-stone-400 hover:text-stone-600 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
        >
          Clear rig data
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex items-start gap-3 px-4 py-3.5 rounded-xl border mb-5"
      style={{ backgroundColor: `${color}06`, borderColor: `${color}20` }}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
        style={{ backgroundColor: `${color}15` }}
      >
        <i className={`${meta.icon} text-sm`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
            {getDisplayName(activeSystem)}
          </span>
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-full font-bold"
            style={{ background: `${color}15`, color }}
          >
            {ctx.voltage}V
          </span>
          {ctx.locationName && (
            <span className="text-[10px] text-stone-400 flex items-center gap-1">
              <i className="ri-map-pin-line text-[9px]" />
              {ctx.locationName}
            </span>
          )}
        </div>
        {pills.length > 0 && (
          <div className="flex items-center gap-3 flex-wrap mb-2">
            {pills.map((p) => (
              <span key={p.label} className="text-[10px] text-stone-500 flex items-center gap-1">
                <i className={`${p.icon} text-[9px]`} style={{ color }} />
                {p.value}
              </span>
            ))}
          </div>
        )}
        <p className="text-[10px] text-stone-400">
          Pre-fill this tool with your rig data
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Only show "Enter manually" when there's no meaningful rig data to pre-fill */}
        {pills.length === 0 && (
          <button
            onClick={() => { setDismissed(true); onStartFresh?.(); }}
            className="text-[10px] font-semibold text-stone-400 hover:text-stone-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            Enter manually
          </button>
        )}
        <button
          onClick={() => onUseSystem?.(ctx)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white transition-all cursor-pointer whitespace-nowrap"
          style={{ backgroundColor: color }}
        >
          <i className="ri-check-line text-[9px]" />
          {applyLabel}
        </button>
      </div>
    </div>
  );
}
