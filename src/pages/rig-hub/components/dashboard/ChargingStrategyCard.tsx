/**
 * ChargingStrategyCard — how to stay charged when solar isn't enough.
 *
 * v2.1 — SOLAR-AWARE DUAL CONTROLLER + TRIP-BASED SHORE
 * - Low-solar seasons: dual controller DC-DC path gets FULL controller amps (MPPT inactive)
 * - Normal seasons: DC-DC gets alternator portion + average MPPT contribution during drive
 * - Shore: shows charger output power (trip-based shore time lives in SeasonOverview)
 */

import { useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { getControllerCapabilities } from "@/lib/atomicComponents";
import { estimateDriveCharging, LOW_SOLAR_MPPT_THRESHOLD_WH } from "@/lib/componentsBridge";
import type { SeasonalData, Season } from "@/hooks/useSeasonalProfile";
import { getShoreVoltage } from "@/lib/solarEngine";
import AnimatedNumber, { AnimatedPercent } from "@/components/base/AnimatedNumber";
import { formatWh } from "@/lib/formatWh";

// ── Helper: get effective voltage for LiFePO4 ──
function getEffectiveVoltage(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    const chem = ai.batteries[0].chemistry?.toLowerCase() ?? "";
    if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
  }
  const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
  if (bat) {
    const bchem = (bat.chemistry as string)?.toLowerCase() ?? "";
    if (bchem === "lifepo4" || bchem === "lithium-ion") return 12.8;
  }
  return system.voltage;
}

const SEASON_META: Record<Season, { label: string; colorVar: string; bgVar: string }> = {
  summer: { label: "Summer", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)" },
  autumn: { label: "Autumn", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)" },
  winter: { label: "Winter", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)" },
  spring: { label: "Spring", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)" },
};

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  activeSeason: Season;
  totalAh: number;
  seasonalDemandWh: number;
  allSeasonsData: Record<Season, SeasonalData> | null;
  onTabChange: (tab: string) => void;
  /** Pre-computed from parent for consistent derating */
  retentionPct: number;
}

export default function ChargingStrategyCard({
  system,
  locationProfile,
  activeSeason,
  totalAh,
  seasonalDemandWh,
  allSeasonsData,
  onTabChange: _onTabChange,
  retentionPct,
}: Props) {
  const ai = useMemo(() => (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined, [system]);
  const sysVoltage = getEffectiveVoltage(system);

  // ── Solar ─────────────────────────────────────────────────────────────
  const totalSolarW = useMemo(() => {
    if (ai?.solarArrays?.length) {
      return ai.solarArrays.reduce((s, a) => s + (a.isActive !== false ? a.wattsPerPanel * a.qty : 0), 0);
    }
    const ec = (system.existingComponents as Record<string, unknown>)?.panels as Record<string, unknown> | null;
    return ec ? ((ec.watts as number) ?? 0) * ((ec.qty as number) ?? 1) : 0;
  }, [ai, system.existingComponents]);

  // ── Solar math ─────────────────────────────────────────────────────────
  const psh = allSeasonsData?.[activeSeason]?.psh ?? locationProfile?.avgSunHours ?? 4;
  const solarWh = Math.round(totalSolarW * psh * retentionPct / 100);
  const demand = seasonalDemandWh > 0 ? seasonalDemandWh : 800;

  const solarCoverage = demand > 0 ? Math.min(Math.round((solarWh / demand) * 100), 100) : 0;
  const deficit = Math.max(0, demand - solarWh);

  const batteryWh = totalAh * sysVoltage;

  // ── DC-DC (alternator charging) — SOLAR-AWARE ─────────────────────────
  // Uses estimateDriveCharging which handles:
  // - Low-solar: full controller amps to DC-DC path (MPPT inactive)
  // - Normal: DC-DC portion + average MPPT contribution during driving
  const driveEstimate = useMemo(() => {
    return estimateDriveCharging(system, solarWh, totalSolarW, sysVoltage);
  }, [system, solarWh, totalSolarW, sysVoltage]);

  const dcdcOutputA = driveEstimate.dcdcAmps;
  const driveTotalAmps = driveEstimate.totalDriveAmps;
  const isLowSolar = driveEstimate.isLowSolarSeason;

  // ── Shore power inlet ─────────────────────────────────────────────────
  const shoreInletA = useMemo(() => {
    if (ai?.shorePower) return ai.shorePower.inletAmps ?? 15;
    return (system.shorePower?.inletAmps ?? (system.shorePower?.hasInlet ? 15 : 0));
  }, [ai, system.shorePower]);

  // ── AC Charger (what actually converts shore power to DC) ──────────────
  const acChargerOutputA = useMemo(() => {
    let total = 0;
    if (ai?.inverters?.length) {
      total += ai.inverters
        .filter((i) => i.hasCharger && i.isActive !== false)
        .reduce((s, i) => s + (i.chargerMaxA ?? 0), 0);
    }
    return total;
  }, [ai]);

  const hasAcCharger = acChargerOutputA > 0;

  // Shore charge watts: actual charger DC output at system voltage
  const shoreChargerW = hasAcCharger ? Math.round(acChargerOutputA * sysVoltage * 0.90) : 0;

  // Country-aware shore voltage for display only
  const shoreVoltage = useMemo(() => getShoreVoltage(locationProfile?.country ?? null), [locationProfile?.country]);

  // ── Drive-time math (with combined DC-DC + avg MPPT) ──────────────────
  // FIX: use alternatorWatts (DC-DC only) for drive hours — not totalDriveWatts
  const alternatorWatts = driveEstimate.alternatorWatts;
  const driveHoursPerDay = alternatorWatts > 0 && deficit > 0 ? deficit / alternatorWatts : null;
  const driveDaysInterval = alternatorWatts > 0 && deficit > 0
    ? Math.max(1, Math.round(batteryWh * 0.3 / deficit))
    : null;

  const coverageColor = solarCoverage >= 100 ? "var(--color-success)" : solarCoverage >= 70 ? "var(--color-warning)" : "var(--color-danger)";

  // ── DC-DC label: distinguish standalone vs dual-controller ──────────────
  const dcdcLabel = useMemo(() => {
    if (!ai?.chargeControllers?.length || dcdcOutputA === 0) return null;
    const dualCtrls = ai.chargeControllers.filter((c) => {
      const caps = getControllerCapabilities(c.controllerType);
      return caps.hasDcdc && (caps.hasMppt || caps.hasAcCharger) && c.isActive !== false;
    });
    if (dualCtrls.length > 0) {
      const model = dualCtrls[0].model || "";
      const label = model ? `${model}` : "Dual controller";
      if (isLowSolar) {
        return `${label} (full alt path — solar too low for MPPT)`;
      }
      return `${label} (alternator + avg solar)`;
    }
    return null;
  }, [ai, dcdcOutputA, isLowSolar]);

  const hasAnyCharging = totalSolarW > 0 || dcdcOutputA > 0 || shoreInletA > 0;

  if (!hasAnyCharging) return null;

  const cfg = SEASON_META[activeSeason];

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--color-surface-border)", background: cfg.bgVar }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
          >
            <i className="ri-charging-pile-2-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Charging Strategy</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>How to stay topped up when solar falls short</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="space-y-2">
          {/* Solar */}
          {totalSolarW > 0 && (
            <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Solar — {totalSolarW}W panels</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Covers <AnimatedPercent value={solarCoverage} /> of daily demand ({formatWh(solarWh)}/day · {retentionPct}% retained)</p>
                {isLowSolar && totalSolarW > 0 && (
                  <p className="text-[9px] mt-0.5" style={{ color: "var(--color-warning)" }}>
                    <i className="ri-information-line text-[8px] mr-0.5" />
                    Below {LOW_SOLAR_MPPT_THRESHOLD_WH}Wh/day — MPPT may not maintain lock
                  </p>
                )}
              </div>
              <span
                className="text-[10px] font-black px-2 py-1 rounded-full whitespace-nowrap flex-shrink-0"
                style={{ background: `color-mix(in srgb, ${coverageColor} 12%, transparent)`, color: coverageColor }}
              >
                <AnimatedPercent value={solarCoverage} />
              </span>
            </div>
          )}

          {/* DC-DC charger — SOLAR-AWARE */}
          {dcdcOutputA > 0 && (
            <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel, #9c5d3c) 12%, transparent)" }}>
                <i className="ri-car-line text-sm" style={{ color: "var(--color-travel, #9c5d3c)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  DC-DC Charger — {dcdcOutputA}A
                  {isLowSolar && totalSolarW > 0 && (
                    <span className="text-[9px] ml-1 px-1 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}>
                      full alt path
                    </span>
                  )}
                </p>
                {dcdcLabel && (
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{dcdcLabel}</p>
                )}
                {driveEstimate.avgMpptAmps > 0 && (
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-sun-line text-[8px] mr-0.5" />
                    +~{driveEstimate.avgMpptAmps.toFixed(1)}A avg solar during drive → {driveTotalAmps.toFixed(0)}A combined
                  </p>
                )}
                {driveHoursPerDay != null && deficit > 0 ? (
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    ~{driveHoursPerDay.toFixed(1)}h driving covers today&apos;s deficit · every {driveDaysInterval}d to stay topped up
                  </p>
                ) : (
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Solar covers demand — DC-DC is your backup</p>
                )}
              </div>
              <span className="text-[10px] font-bold whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-travel, #9c5d3c)" }}>
                {Math.round(driveTotalAmps * sysVoltage)}Wh/h
              </span>
            </div>
          )}

          {/* Shore power — CHARGER-AWARE */}
          {shoreInletA > 0 && hasAcCharger && (
            <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-community, #5b7de3) 12%, transparent)" }}>
                <i className="ri-plug-line text-sm" style={{ color: "var(--color-community, #5b7de3)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  Shore Charging — {acChargerOutputA}A charger
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {shoreInletA}A inlet @ {shoreVoltage}V → {shoreChargerW}W into battery
                </p>
              </div>
              <span className="text-[10px] font-bold whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-community, #5b7de3)" }}>
                {shoreChargerW}W
              </span>
            </div>
          )}

          {/* Case B: Inlet but NO charger behind it */}
          {shoreInletA > 0 && !hasAcCharger && (
            <div className="flex items-start gap-2 p-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))" }}>
              <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Shore Inlet — no AC charger configured</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  You have a {shoreInletA}A inlet but no inverter/charger or AC charger to convert shore power to DC.
                  Add one to charge from the grid.
                </p>
              </div>
              <span className="text-[10px] font-bold whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-warning)" }}>
                {shoreInletA}A inlet
              </span>
            </div>
          )}
        </div>

        {/* No DC-DC but deficit exists */}
        {dcdcOutputA === 0 && deficit > 100 && (
          <div
            className="flex items-start gap-2 p-3 rounded-xl border"
            style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))" }}
          >
            <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              You have a {formatWh(deficit)}/day deficit in this season with no DC-DC charger.
              A DC-DC charger would let you top up while driving.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}