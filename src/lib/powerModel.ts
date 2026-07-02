/**
 * powerModel.ts — Unified power physics engine (v2)
 *
 * Single source of truth for reconciling live monitoring + solar forecast
 * + rig hardware into one coherent power model.
 *
 * v2 changes:
 * - Inverter/charger is a first-class component in the flow
 * - hasShore / hasAltCharging now respect toggles, not just hardware presence
 * - Charging status always wins over low SOC for flow color
 * - Battery shows Ah remaining alongside %
 * - Shore power feeds into inverter/charger, not battery directly
 * - AC loads come out of inverter/charger, not battery
 */

import type { AtomicInventory, AtomicSolarArray, AtomicChargeController } from "@/lib/atomicComponents";
import type { LiveReading } from "@/hooks/useLiveMonitoring";
import type { HourlySolarSlot } from "@/hooks/useRigSolarForecast";
import { getEffectiveComponents } from "@/lib/componentsBridge";
import type { OffGridSystem } from "@/lib/systemData";
import { getChargeEfficiency, getInverterEfficiency } from "@/lib/solarEngine";

// ── Types ───────────────────────────────────────────────────────────────────

export interface PowerModelArray {
  id: string;
  label: string;
  watts: number;         // total Wp for this array
  estimatedW: number;    // estimated current production (W)
  isActive: boolean;
  mountType: string;
}

export interface PowerModelController {
  id: string;
  label: string;
  maxChargeA: number;
  isActive: boolean;
  linkedArrayIds: string[];
}

export interface PowerModelInverterCharger {
  hasInverterCharger: boolean;
  maxW: number;
  inverterMode: boolean;
  chargerMode: boolean;
  inverterEfficiency: number;
  acOutputW: number;
  dcDrawW: number;
  shoreInputW: number;
  label: string;
}

export interface PowerModelInput {
  solar: {
    totalW: number;
    arrays: PowerModelArray[];
  };
  alternator: { watts: number; isActive: boolean; label: string };
  shore: { watts: number; isActive: boolean; label: string };
  dcdc: { watts: number; isActive: boolean; label: string };
}

export interface PowerModelOutput {
  acLoads: { watts: number; label: string; dcEquivalentW: number };
  dcLoads: { watts: number; label: string };
  totalLoadW: number;
  totalDcEquivalentW: number;
  inverterCharger: PowerModelInverterCharger;
}

export interface PowerModelBattery {
  socPercent: number | null;
  voltage: number | null;
  netChargeW: number;      // positive = charging, negative = discharging
  capacityWh: number;
  usableWh: number;
  chemistry: string | null;
  isCharging: boolean;
  isDischarging: boolean;
  chargeEfficiency: number;
  label: string;
  bankCount: number;
  ahRemaining: number | null;
  capacityAh: number;
}

export interface PowerModelStatus {
  status: "charging" | "discharging" | "balanced" | "surplus" | "no_data";
  flowColor: string;
  label: string;
}

export interface UnifiedPowerModel {
  inputs: PowerModelInput;
  battery: PowerModelBattery;
  outputs: PowerModelOutput;
  netBalanceW: number;
  status: PowerModelStatus;
  solarTodayWh: number;
  dataSource: "live_monitoring" | "forecast_only" | "estimated" | "none";
  hasSolar: boolean;
  hasBattery: boolean;
  hasLoads: boolean;
  isMonitoringConnected: boolean;
  hourlyForecast: HourlyForecastSlot[];
}

export interface HourlyForecastSlot {
  hour: number;
  solarW: number;
  roofSolarW: number;
  blanketSolarW: number;
  alternatorW: number;
  shoreW: number;
  dcLoadW: number;
  acLoadW: number;
  acDcEquivalentW: number;
  netToBatteryW: number;
  deltaSocPct: number;
  soc: number;
  status: "charging" | "discharging" | "balanced";
}

// ── Constants ───────────────────────────────────────────────────────────────

/** Inverter efficiency is now computed dynamically via getInverterEfficiency() from solarEngine.
 *  This constant is kept only as absolute last-resort fallback when no load percent is known. */
const INVERTER_EFFICIENCY_FALLBACK = 0.90;

function chargeEfficiencyByChemistry(chemistry: string | null): number {
  return chemistry ? getChargeEfficiency(chemistry) : 0.92;
}

function usableDepthOfDischarge(chemistry: string | null): number {
  const c = (chemistry ?? "").toLowerCase();
  if (c.includes("lifepo4") || c.includes("lithium")) return 0.90;
  return 0.50;
}

// ── Build per-array estimates ───────────────────────────────────────────────

function buildArrayEstimates(
  activeArrays: AtomicSolarArray[],
  totalSolarW: number,
  hasAtomicData: boolean,
  ec: Record<string, unknown> | null,
  solarHourlyToday: HourlySolarSlot[],
  liveReading: LiveReading | null,
  isMonitoringConnected: boolean,
  refHour: number,
): PowerModelArray[] {
  if (activeArrays.length === 0) return [];

  const totalActiveWp = activeArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
  if (totalActiveWp <= 0) return [];

  let totalW = 0;
  if (isMonitoringConnected && liveReading?.pv_power_w != null && liveReading.pv_power_w > 0) {
    totalW = liveReading.pv_power_w;
  } else if (solarHourlyToday.length > 0) {
    const slot = solarHourlyToday.find((s) => s.hour === refHour) ?? solarHourlyToday.find((s) => s.hour === refHour - 1);
    totalW = slot?.clippedPowerW ?? 0;
  }

  return activeArrays.map((arr) => {
    const arrWp = arr.wattsPerPanel * arr.qty;
    const proportion = arrWp / totalActiveWp;
    return {
      id: arr.id,
      label: arr.name || `${arr.qty}×${arr.wattsPerPanel}W`,
      watts: arrWp,
      estimatedW: Math.round(totalW * proportion),
      isActive: arr.isActive !== false,
      mountType: arr.mounting ?? "roof_fixed",
    };
  });
}

// ── Build controller estimates ────────────────────────────────────────────

function buildControllerEstimates(
  activeControllers: AtomicChargeController[],
  activeArrays: AtomicSolarArray[],
): PowerModelController[] {
  return activeControllers.map((ctrl) => ({
    id: ctrl.id,
    label: ctrl.model || `${ctrl.maxChargeA}A Controller`,
    maxChargeA: ctrl.maxChargeA,
    isActive: ctrl.isActive !== false,
    linkedArrayIds: ctrl.sourceSolarArrayIds.filter((id) => activeArrays.some((a) => a.id === id)),
  }));
}

// ── Main computation ──────────────────────────────────────────────────────

export function computeUnifiedPowerModel(opts: {
  // (defensive null check applied inside — all fields guarded)
  rig: OffGridSystem | null;
  liveReading: LiveReading | null;
  isMonitoringConnected: boolean;
  solarHourlyToday: HourlySolarSlot[];
  solarToday: { totalWh: number } | null;
  dailyLoadWh: number;
  dcWh: number;
  acWh: number;
  peakAcW: number;
  batteryAh: number;
  batteryWh: number;
  voltage: number;
  latestSoc: number | null;
  ec: Record<string, unknown> | null;
  /** Current hour in rig timezone (0-23). Falls back to browser local. */
  rigHour?: number;
  // Standby mode propagation
  standbyActive?: boolean;
  standbyOverrides?: Record<string, { enabled: boolean; hoursPerDay?: number }>;
}): UnifiedPowerModel {
  const {
    rig, liveReading, isMonitoringConnected, solarHourlyToday, solarToday,
    dailyLoadWh, dcWh, acWh, peakAcW, batteryAh, batteryWh, voltage,
    latestSoc, ec,
    standbyActive,
    standbyOverrides,
    rigHour: externalRigHour,
  } = opts;

  const refHour = externalRigHour ?? new Date().getHours();

  const atomicInventory = (rig as Record<string, unknown> | null)?.atomicInventory as AtomicInventory | null | undefined;
  const hasAtomicData = atomicInventory != null && (atomicInventory.solarArrays?.length ?? 0) > 0;

  const activeArrays = hasAtomicData
    ? (atomicInventory?.solarArrays ?? []).filter((a) => a.isActive !== false)
    : [];
  const activeControllers = hasAtomicData
    ? (atomicInventory?.chargeControllers ?? []).filter((c) => c.isActive !== false)
    : [];

  // ── Standby-aware load reduction ───────────────────────────────────────
  // When standby is active, recalculate hourly load watts from standby overrides
  const hourlyStandbyLoadW = (() => {
    if (!standbyActive || !standbyOverrides || !dailyLoadWh) return null;
    // Standby daily load = sum of enabled overrides at their hoursPerDay
    // Convert back to hourly average watts
    const totalStandbyWh = Object.entries(standbyOverrides)
      .filter(([, v]) => v.enabled)
      .reduce((sum, [, v]) => {
        const hrs = v.hoursPerDay ?? 0;
        return sum + (dailyLoadWh * (hrs / 24)); // proportional
      }, 0);
    return totalStandbyWh / 24;
  })();

  const effectiveDcWh = standbyActive && hourlyStandbyLoadW != null
    ? hourlyStandbyLoadW * 24 * (dcWh / Math.max(1, dcWh + acWh))
    : dcWh;
  const effectiveAcWh = standbyActive && hourlyStandbyLoadW != null
    ? hourlyStandbyLoadW * 24 * (acWh / Math.max(1, dcWh + acWh))
    : acWh;

  // ── Array estimates ────────────────────────────────────────────────────
  const arrayEstimates = buildArrayEstimates(
    activeArrays, systemTotalSolarW(rig), hasAtomicData, ec, solarHourlyToday, liveReading, isMonitoringConnected, refHour
  );
  // When live monitoring is active, use pv_power_w as authoritative solar total
  const livePvW = isMonitoringConnected && liveReading?.pv_power_w != null && liveReading.pv_power_w >= 0
    ? liveReading.pv_power_w
    : null;
  const solarTotalW = livePvW !== null
    ? livePvW
    : arrayEstimates.reduce((s, a) => s + a.estimatedW, 0);

  // ── Data source resolution ───────────────────────────────────────────────
  let dataSource: UnifiedPowerModel["dataSource"] = "none";
  if (isMonitoringConnected && liveReading?.pv_power_w != null) {
    dataSource = "live_monitoring";
  } else if (solarHourlyToday.length > 0) {
    dataSource = "forecast_only";
  } else if (arrayEstimates.length > 0) {
    dataSource = "estimated";
  }

  // ── Inverter/Charger detection ───────────────────────────────────────────
  const atomicInverters = atomicInventory?.inverters ?? [];
  const atomicInverterChargers = atomicInverters.filter((i) => i.hasCharger === true);
  const hasInverterCharger = atomicInverterChargers.length > 0 || atomicInverters.some((i) => i.hasInverter === true);
  const inverterChargerLabel = atomicInverterChargers[0]?.model || atomicInverters[0]?.model || `${(ec as Record<string, unknown> | null)?.inverter?.maxW ?? 2000}W`;
  const inverterChargerMaxW = atomicInverterChargers[0]?.maxW ?? atomicInverters[0]?.maxW ?? (ec as Record<string, unknown> | null)?.inverter?.maxW ?? 2000;

  // ── Alternator / Shore / DCDC detection ──────────────────────────────────
  // Only show alternator as active when live data says it's charging, or explicit toggle
  const altWatts = (liveReading?.battery_power_w != null && liveReading?.pv_power_w != null && liveReading.battery_power_w > liveReading.pv_power_w)
    ? Math.max(0, liveReading.battery_power_w - liveReading.pv_power_w)
    : 0;

  const hasAltCharging = altWatts > 0 ||
    (ec?.charging && (ec.charging as string[]).includes("alternator")) ||
    (rig as Record<string, unknown> | null)?.alternator != null && typeof (rig as Record<string, unknown> | null)?.alternator === "object" &&
    ((rig as Record<string, unknown> | null)?.alternator as Record<string, unknown>)?.hasAlternator === true;

  // Shore power: only active when charger mode is ON or live data detects shore
  const hasShore = (ec?.charging && (ec.charging as string[]).includes("shore")) ||
    (rig as Record<string, unknown> | null)?.shorePower != null && typeof (rig as Record<string, unknown> | null)?.shorePower === "object" &&
    ((rig as Record<string, unknown> | null)?.shorePower as Record<string, unknown>)?.hasInlet === true;

  const hasDcdc = !!ec?.dcdc ||
    (atomicInventory?.dcdcChargers ?? []).length > 0 ||
    activeControllers.some((c) => {
      // Use capability check to detect DC-DC chargers
      const t = c.controllerType;
      return t === "mppt_dcdc" || t === "mppt_dcdc_ac" || t === "dcdc" || t === "dcdc_ac" || t === "power_hub" || c.sourceAlternator === true;
    });

  // ── Load split ───────────────────────────────────────────────────────────
  // When live monitoring is connected, derive total system load from power balance:
  // totalLoadW = solarW + batteryNetW (positive = charging, so: load = solar - charging, or solar + discharging)
  // dc_load_w from shunts often gives total draw from battery bus (all loads)
  // ac_load_w is measured at inverter output
  const acLiveW = liveReading?.ac_load_w ?? 0;
  const dcLiveW = liveReading?.dc_load_w ?? 0;

  // If we have live data, compute actual total load from power balance:
  // battery_power_w: positive = charging battery, negative = discharging
  // totalSystemLoad = pvPower + (batteryPower if discharging, else pvPower - batteryPower charging)
  let liveInferredTotalW = 0;
  if (isMonitoringConnected && liveReading?.pv_power_w != null) {
    const pvW = Math.max(0, liveReading.pv_power_w);
    const batW = liveReading.battery_power_w ?? 0; // positive=charging, negative=discharging
    // Total load = solar input ± battery net
    // If charging: load = pvW - batW (battery absorbing excess)
    // If discharging: load = pvW + |batW| (both solar and battery feed loads)
    liveInferredTotalW = Math.max(0, pvW - batW); // works for both cases since batW is negative when discharging
  }

  // Use effective (standby-aware) load values when not in live monitoring
  const acBaseW = effectiveAcWh > 0 ? effectiveAcWh / 24 : 0;
  const dcBaseW = effectiveDcWh > 0 ? effectiveDcWh / 24 : 0;

  // Priority: when monitoring is connected, ALWAYS trust live data — even for zero/small values.
  // Never fall back to estimated daily averages when monitoring is active.
  // liveInferredTotalW = pvW - batW: when batW is negative (discharging), this correctly
  // sums solar + battery discharge = total load. When batW is positive (charging), this gives
  // solar minus what goes to battery = leftover load. When both are zero, load is zero.
  let acW: number;
  let dcW: number;
  if (isMonitoringConnected) {
    if (acLiveW > 0 || dcLiveW > 0) {
      // Direct shunt measurements available — use them
      acW = acLiveW;
      dcW = dcLiveW > 0 ? dcLiveW : Math.max(0, liveInferredTotalW - acLiveW);
    } else {
      // No direct shunt readings, but monitoring is connected — use inferred total
      // This prevents the phantom 145W from appearing when actual load is near-zero
      acW = 0;
      dcW = liveInferredTotalW;
    }
  } else {
    // Not connected — use planned/estimated daily averages
    acW = acBaseW;
    dcW = dcBaseW;
  }

  const invEff = getInverterEfficiency(50); // mid-range default; precise curve applied per-load later
  const acDcEquivalentW = acW > 0 ? acW / invEff : 0;

  // ── Inverter/Charger state ───────────────────────────────────────────────
  const inverterMode = acW > 0 || (!hasInverterCharger && acW > 0);
  // In standby with inverter off, charger mode is disabled
  const standbyInverterOff = standbyActive && (opts.standbyOverrides ? Object.keys(opts.standbyOverrides).length > 0 : false);
  const chargerMode = hasShore && hasInverterCharger && !standbyInverterOff;
  const shoreInputW = chargerMode ? Math.max(0, acDcEquivalentW + dcW - solarTotalW - (hasAltCharging ? altWatts : 0)) : 0;

  // ── Battery ──────────────────────────────────────────────────────────────
  const chemistry = (ec?.battery as Record<string, unknown> | null)?.chemistry as string | null ?? null;
  const chargeEff = chargeEfficiencyByChemistry(chemistry);
  const usableDof = usableDepthOfDischarge(chemistry);
  const usableWh = batteryWh * usableDof;

  const totalInputW = solarTotalW + (hasAltCharging ? altWatts : 0) + (chargerMode ? shoreInputW : 0);
  const totalOutputW = dcW + acDcEquivalentW;
  // When live monitoring has battery_power_w, use it as authoritative net balance
  // Positive = charging (battery gaining), negative = discharging (battery losing)
  const liveNetW = isMonitoringConnected && liveReading?.battery_power_w != null
    ? liveReading.battery_power_w  // positive = charging
    : totalInputW - totalOutputW;
  const netBalanceW = liveNetW;
  const netChargeW = netBalanceW > 0 ? netBalanceW * chargeEff : netBalanceW;
  const isCharging = netChargeW > 10;
  const isDischarging = netChargeW < -10;

  // Ah remaining
  const ahRemaining = latestSoc !== null && batteryAh > 0
    ? Math.round((latestSoc / 100) * batteryAh)
    : null;

  // ── Status ───────────────────────────────────────────────────────────────
  // Charging ALWAYS wins over low SOC for the flow color
  let status: PowerModelStatus["status"] = "no_data";
  let flowColor = "var(--color-ink-faint)";
  let statusLabel = "No data";

  if (batteryAh > 0) {
    if (isCharging) {
      status = "charging";
      flowColor = "var(--color-success)";
      statusLabel = "Charging";
    } else if (solarTotalW > totalOutputW * 1.1) {
      status = "surplus";
      flowColor = "var(--color-success)";
      statusLabel = "Solar surplus";
    } else if (solarTotalW > totalOutputW * 0.8) {
      status = "balanced";
      flowColor = "var(--color-warning)";
      statusLabel = "Balanced";
    } else if (solarTotalW > 0) {
      status = "discharging";
      flowColor = "var(--color-warning)";
      statusLabel = "Solar + battery";
    } else if (totalOutputW > 0) {
      status = "discharging";
      flowColor = latestSoc !== null && latestSoc < 30 ? "var(--color-danger)" : "var(--color-ink-muted)";
      statusLabel = "Battery power";
    } else {
      status = "balanced";
      flowColor = "var(--color-success)";
      statusLabel = "Idle";
    }
  }

  // ── Hourly forecast trajectory ───────────────────────────────────────────
  const hourlyForecast: HourlyForecastSlot[] = [];
  if (usableWh > 0 && latestSoc !== null && Number.isFinite(latestSoc)) {
    const solarByHour: Record<number, number> = {};
    for (const slot of solarHourlyToday) {
      solarByHour[slot.hour] = slot.clippedPowerW;
    }
    // Ensure the current hour has solar data — use live reading if forecast is missing
    if (solarByHour[refHour] === undefined && livePvW !== null) {
      solarByHour[refHour] = livePvW;
    }

    let projectedSoc = latestSoc;
    const forecastHorizon = 12;
    for (let h = refHour; h <= refHour + forecastHorizon; h++) {
      const isCurrentHour = h === refHour;
      const isPastMidnight = h >= 24;
      // For hours past midnight we don't have tomorrow's solar forecast — assume 0 solar (night)
      const forecastSolarW = isPastMidnight ? 0 : (solarByHour[h] ?? 0);
      // For current hour, prefer live reading over forecast (so chart starts at reality)
      const solarW = isCurrentHour && livePvW !== null ? livePvW : forecastSolarW;
      // Per-array split: extract roof vs blanket from hourly slot's arrayProductions
      let roofSolarW = 0;
      let blanketSolarW = 0;
      if (!isCurrentHour || livePvW === null) {
        const slot = solarHourlyToday.find((s) => s.hour === h);
        if (slot?.arrayProductions?.length) {
          roofSolarW = slot.arrayProductions
            .filter((p) => p.isFixed)
            .reduce((s, p) => s + p.clippedPowerW, 0);
          blanketSolarW = slot.arrayProductions
            .filter((p) => p.isBlanket)
            .reduce((s, p) => s + p.clippedPowerW, 0);
        }
      } else {
        // Live reading: split proportionally by Wp
        const totalFixedWp = activeArrays
          .filter((a) => a.mounting === "roof_fixed" || a.mountType === "flush-bonded" || a.mountType === "flush-minimal-gap" || a.mountType === "standoff-brackets" || a.mountType === "tilt-rack")
          .reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
        const totalBlanketWp = activeArrays
          .filter((a) => a.mountType === "blanket-ground" || a.mountType === "blanket-propped")
          .reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
        const totalWp = totalFixedWp + totalBlanketWp;
        if (totalWp > 0) {
          roofSolarW = Math.round(solarW * (totalFixedWp / totalWp));
          blanketSolarW = Math.round(solarW * (totalBlanketWp / totalWp));
        }
      }
      const altW = hasAltCharging ? altWatts : 0;
      const shoreW = chargerMode ? shoreInputW : 0;
      // Use standby-aware load when in standby mode
      const netToBat = solarW + altW + shoreW - dcW - acDcEquivalentW;
      const effectiveNet = netToBat > 0 ? netToBat * chargeEff : netToBat;
      const deltaSoc = (effectiveNet / usableWh) * 100;
      // Current hour: show actual SOC (start of hour). Future hours: show projected SOC.
      const displaySoc = isCurrentHour ? latestSoc : projectedSoc;
      hourlyForecast.push({
        hour: h,
        solarW,
        roofSolarW,
        blanketSolarW,
        alternatorW: altW,
        shoreW,
        dcLoadW: dcW,
        acLoadW: acW,
        acDcEquivalentW: acDcEquivalentW,
        netToBatteryW: effectiveNet,
        deltaSocPct: deltaSoc,
        soc: Math.round(displaySoc * 10) / 10,
        status: effectiveNet > 10 ? "charging" : effectiveNet < -10 ? "discharging" : "balanced",
      });
      // Advance SOC for next hour
      projectedSoc = Math.max(0, Math.min(100, projectedSoc + deltaSoc));
    }
  }

  return {
    inputs: {
      solar: {
        totalW: solarTotalW,
        arrays: arrayEstimates,
      },
      alternator: {
        watts: hasAltCharging ? altWatts : 0,
        isActive: hasAltCharging,
        label: "Alternator",
      },
      shore: {
        watts: chargerMode ? shoreInputW : 0,
        isActive: chargerMode,
        label: "Shore Power",
      },
      dcdc: {
        watts: hasDcdc && hasAltCharging ? altWatts : 0,
        isActive: hasDcdc && hasAltCharging,
        label: "DC-DC",
      },
    },
    battery: {
      socPercent: latestSoc,
      voltage: liveReading?.battery_voltage ?? null,
      netChargeW,
      capacityWh: batteryWh,
      usableWh,
      chemistry,
      isCharging,
      isDischarging,
      chargeEfficiency: chargeEff,
      label: batteryAh > 0 ? `${batteryAh}Ah` : "None",
      bankCount: atomicInventory?.batteries?.length ?? (batteryAh > 0 ? 1 : 0),
      ahRemaining,
      capacityAh: batteryAh,
    },
    outputs: {
      acLoads: {
        watts: Math.round(acW),
        label: "AC Loads",
        dcEquivalentW: Math.round(acDcEquivalentW),
      },
      dcLoads: {
        watts: Math.round(dcW),
        label: "DC Loads",
      },
      totalLoadW: Math.round(dcW + acW),
      totalDcEquivalentW: Math.round(dcW + acDcEquivalentW),
      inverterCharger: {
        hasInverterCharger,
        maxW: inverterChargerMaxW,
        inverterMode,
        chargerMode,
        inverterEfficiency: invEff,
        acOutputW: Math.round(acW),
        dcDrawW: Math.round(acDcEquivalentW),
        shoreInputW: Math.round(shoreInputW),
        label: inverterChargerLabel,
      },
    },
    netBalanceW: Math.round(netBalanceW),
    status: {
      status,
      flowColor,
      label: statusLabel,
    },
    solarTodayWh: solarToday?.totalWh ?? 0,
    dataSource,
    hasSolar: arrayEstimates.length > 0 || (ec?.panels && (ec.panels as Record<string, number>).watts > 0),
    hasBattery: batteryAh > 0,
    hasLoads: dailyLoadWh > 0,
    isMonitoringConnected,
    hourlyForecast,
  };
}

function systemTotalSolarW(rig: OffGridSystem | null): number {
  if (!rig) return 0;
  const ai = (rig as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.solarArrays?.length) {
    return ai.solarArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
  }
  const ec = getEffectiveComponents(rig);
  return ec?.panels ? ec.panels.watts * (ec.panels.qty ?? 1) : 0;
}