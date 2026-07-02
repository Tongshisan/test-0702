/**
 * RigDashboardTab v6 — Strategic Planning Dashboard
 *
 * This is the Rig Capability & Planning Dashboard, NOT the daily ops center.
 * Daily ops (SOC, solar today, weather) live on the home / dashboard.
 *
 * What this answers:
 *  - "Can I take this rig off-grid this weekend?"
 *  - "Am I producing enough for what I use — in each season?"
 *  - "What's the weakest link?"
 *  - "How do I stay charged if solar isn't enough?"
 *
 * Default season = user's active/first selected travel season.
 * All cards adapt to that season and respect per-season load overrides.
 */

import React, { useMemo, useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { usePalette } from "@/hooks/usePalette";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { getDisplayName, SYSTEM_TYPE_META } from "@/lib/systemData";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import type { useRigReadiness, ReadinessGap } from "@/hooks/useRigReadiness";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { type SeasonalData, type Season } from "@/hooks/useSeasonalProfile";
import { computeArrayDerating } from "@/lib/solarEngine";
import { systemTotalAcChargeA, systemHasAcCharger, systemHasDcdc, estimateDriveCharging, estimatePreTripShoreCharging, systemLinkedSolarArrays } from "@/lib/componentsBridge";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { formatWh } from "@/lib/formatWh";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";
import type { ParasiticBreakdown } from "@/lib/parasiticDraw";
import { useToast } from "@/contexts/ToastContext";

// ── Helper: compute weighted-average retention AND realistic Wh across ALL active arrays ──
// Returns BOTH the panel-level retention % (for display) and the system-level
// realistic daily Wh (panel physics + MPPT + cable + battery charge losses).
// The realisticWh is the definitive number for autonomy calculations — it includes
// ALL losses, not just panel-level ones.
function computeWeightedRetention(
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
  psh: number,
  tempMeanC: number | null,
  season: string,
  systemType: string,
  systemVoltage?: number,
): { retentionPct: number; realisticWh: number } {
  const arrays = systemLinkedSolarArrays(system);
  if (arrays.length === 0) return { retentionPct: 80, realisticWh: 0 };
  const lat = locationProfile?.lat ?? null;
  // Guard: never pass 0 or NaN PSH into computeArrayDerating
  const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
  let totalWeightedRetention = 0;
  let totalRealisticWh = 0;
  let totalW = 0;
  for (const arr of arrays) {
    const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
    if (arrW <= 0) continue;
    const result = computeArrayDerating(
      {
        wattsPerPanel: arr.wattsPerPanel,
        qty: arr.qty,
        voc: arr.voc,
        vmp: arr.vmp,
        isc: arr.isc,
        imp: arr.imp,
        seriesCount: arr.seriesCount ?? 1,
        parallelCount: arr.parallelCount ?? 1,
        panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
        mountType: arr.mountType ?? "standoff-brackets",
        tiltAngle: arr.tiltAngle,
        azimuth: arr.azimuth,
        shadeRisk: arr.shadeRisk ?? "light",
        soilingLevel: arr.soilingLevel ?? "average",
        panelAge: arr.panelAge ?? "new",
      },
      {
        systemType,
        latitude: lat,
        avgSunHours: safePsh,
        pshIsSeasonal: true,
        seasonScenario: season as "summer" | "autumn" | "winter" | "spring",
        realTempMeanC: tempMeanC,
        systemVoltage,
      },
    );
    // panelRetainedPct is a fraction (0.0–1.0) — multiply by 100 for percentage
    const retPct = isFinite(result.panelRetainedPct) ? result.panelRetainedPct * 100 : 80;
    totalWeightedRetention += retPct * arrW;
    // realisticKwh is in kWh — convert to Wh and accumulate
    const realisticWhForArray = isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
    totalRealisticWh += realisticWhForArray;
    totalW += arrW;
  }
  const retentionPct = totalW > 0 ? Math.round(totalWeightedRetention / totalW) : 80;
  return { retentionPct, realisticWh: totalRealisticWh };
}

// ── Helper: get effective nominal voltage for LiFePO4 batteries ──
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

// ── Helper: is this a mobile rig with interior battery? ──
const MOBILE_RIG_TYPES_SET = new Set(["van", "rv", "caravan", "motorhome", "camper_trailer", "slide_on", "ute", "marine"]);
function isMobileRig(system: OffGridSystem): boolean {
  return MOBILE_RIG_TYPES_SET.has((system.type ?? "").toLowerCase());
}

import TripReadinessCard from "./dashboard/TripReadinessCard";
import { simulateTrip, type SimulationResult } from "./dashboard/TripReadinessCard";
import DestinationCheckerDrawer from "./dashboard/DestinationCheckerDrawer";
import type { DayDrive } from "./dashboard/tripSimulation";
import type { SeasonalPortableConfig } from "./dashboard/PortableDeployPanel";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import SeasonCopilotModal from "./SeasonCopilotModal";

import { resolveLoadHoursForSeason } from "@/lib/loadEngine";
import { lifestyleToTripScenario } from "@/lib/wizardShared";

type SeasonLocal = "spring" | "summer" | "autumn" | "winter";

const SEASON_ORDER: SeasonLocal[] = ["summer", "autumn", "winter", "spring"];

const SEASON_META: Record<SeasonLocal, { label: string; icon: string; colorVar: string; bgVar: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)" },
  spring: { label: "Spring", icon: "ri-flower-line", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)" },
};

// ── Tiny coverage dial ──────────────────────────────────────────────────────

function CoverageDial({ pct, color, size = 44 }: { pct: number; color: string; size?: number }) {
  const r = (size / 2) - 4;
  const circ = 2 * Math.PI * r;
  const fill = Math.min(pct, 100) / 100 * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-muted)" strokeWidth="3" />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeDasharray={`${fill} ${circ}`}
        strokeLinecap="round"
        style={{ transition: "stroke-dasharray 700ms cubic-bezier(0.4,0,0.2,1)" }}
      />
    </svg>
  );
}

// ── SolarArray type alias ──────────────────────────────────────────────────────
type SolarArray = NonNullable<AtomicInventory['solarArrays']>[number];

// ── Compute solar Wh for a specific set of arrays ───────────────────────────
function computeSeasonSolarWh(
  arrays: SolarArray[],
  locationProfile: LocationProfile | null,
  psh: number,
  tempMeanC: number | null,
  season: string,
  systemType: string,
  systemVoltage?: number,
): number {
  if (arrays.length === 0) return 0;
  const lat = locationProfile?.lat ?? null;
  const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
  let total = 0;
  for (const arr of arrays) {
    const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
    if (arrW <= 0) continue;
    const result = computeArrayDerating(
      {
        wattsPerPanel: arr.wattsPerPanel, qty: arr.qty, voc: arr.voc, vmp: arr.vmp,
        isc: arr.isc, imp: arr.imp, seriesCount: arr.seriesCount ?? 1, parallelCount: arr.parallelCount ?? 1,
        panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
        mountType: arr.mountType ?? "standoff-brackets", tiltAngle: arr.tiltAngle, azimuth: arr.azimuth,
        shadeRisk: arr.shadeRisk ?? "light", soilingLevel: arr.soilingLevel ?? "average", panelAge: arr.panelAge ?? "new",
      },
      { systemType, latitude: lat, avgSunHours: safePsh, pshIsSeasonal: true, seasonScenario: season as "summer" | "autumn" | "winter" | "spring", realTempMeanC: tempMeanC, systemVoltage },
    );
    total += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
  }
  return total;
}

// ── Day-specific charging hints ───────────────────────────────────────────────
function getChargingDayHints(
  sim: SimulationResult,
  driveHoursNeeded: number | null,
  dailyShoreHours: number | null,
  alternatorWatts: number,
  shoreChargerW: number,
  requiredDays: number,
): { type: 'drive' | 'shore'; text: string }[] {
  const hints: { type: 'drive' | 'shore'; text: string }[] = [];
  const traj = sim.trajectory.slice(1);
  const flatDay = traj.find(d => d.soc <= 0)?.day ?? null;
  const dangerDays = traj.filter(d => d.soc > 0 && d.soc < 25).map(d => d.day);
  const warnDays = traj.filter(d => d.soc >= 25 && d.soc < 40).map(d => d.day);

  if (alternatorWatts > 0 && driveHoursNeeded != null && driveHoursNeeded > 0) {
    if (flatDay != null) {
      const driveCount = Math.min(flatDay, 3);
      const days = Array.from({ length: driveCount }, (_, i) => `D${i + 1}`).join(', ');
      hints.push({ type: 'drive', text: `Drive ${driveHoursNeeded.toFixed(1)}h on ${days} to prevent flat` });
    } else if (dangerDays.length > 0) {
      const days = dangerDays.slice(0, 3).map(d => `D${d}`).join(', ');
      hints.push({ type: 'drive', text: `Drive ${driveHoursNeeded.toFixed(1)}h on ${days}` });
    } else if (warnDays.length > 0) {
      hints.push({ type: 'drive', text: `Drive ${driveHoursNeeded.toFixed(1)}h on D${warnDays[0]}+ to stay comfortable` });
    }
  }

  if (shoreChargerW > 0 && dailyShoreHours != null && dailyShoreHours > 0) {
    if (flatDay != null) {
      const totalH = Math.min(dailyShoreHours * requiredDays, 12);
      hints.push({ type: 'shore', text: `Shore charge ${totalH.toFixed(1)}h before departure — prevents flat on D${flatDay}` });
    } else if (dangerDays.length > 0) {
      hints.push({ type: 'shore', text: `Shore charge ${(dailyShoreHours * dangerDays.length).toFixed(1)}h before D${dangerDays[0]}` });
    }
  }

  return hints;
}

// ── Season battery icon (replaces ring) ─────────────────────────────────────
function SeasonBatteryIcon({ fill, color, id }: { fill: number; color: string; id: string }) {
  const clamped = Math.min(100, Math.max(0, fill));
  const bodyH = 34;
  const fillH = Math.max(0, Math.round((clamped / 100) * bodyH));
  // Fill starts from the bottom of the body, stays inside
  const yFill = 5 + bodyH - fillH;
  const clipId = `bat-clip-${id}`;
  return (
    <div className="relative flex-shrink-0 w-10 h-14 flex flex-col items-center justify-center">
      <svg viewBox="0 0 28 46" className="w-full h-full" style={{ color }}>
        <defs>
          <clipPath id={clipId}>
            <rect x="2" y="4" width="24" height={bodyH} rx="3.5" />
          </clipPath>
        </defs>
        {/* Terminal nub */}
        <rect x="9" y="0" width="10" height="4" rx="2" fill="currentColor" opacity="0.6" />
        {/* Battery outline */}
        <rect x="2" y="4" width="24" height={bodyH} rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        {/* Battery fill — animated via transform so CSS transition works in SVG */}
        {fillH > 0 && (
          <rect
            x="2" y={5} width="24" height={bodyH}
            rx="0"
            fill="currentColor"
            opacity="0.85"
            clipPath={`url(#${clipId})`}
            style={{
              transformOrigin: "12px 39px",
              transform: `scaleY(${fillH / bodyH})`,
              transition: "transform 700ms cubic-bezier(0.4,0,0.2,1)",
            }}
          />
        )}
        {/* Percentage label — vertically centered in body */}
        <text x="14" y={5 + bodyH / 2 + 3} textAnchor="middle" fontSize="7" fontWeight="900" fill="currentColor" opacity="0.95">
          {clamped}%
        </text>
      </svg>
    </div>
  );
}

// ── Season Overview card (replaces the red tab selector) ──────────────────────

function SeasonOverview({
  selectedSeasons,
  activeSeason,
  onActiveSeasonChange,
  allSeasonsData,
  loadProfile,
  dcWh,
  acWh,
  totalSolarW,
  totalAh,
  voltage,
  system,
  locationProfile,
  onOpenLocationWizard,
  onEditLocation,
  onQuickEditSeason,
  scenarioDays: externalScenarioDays,
  scenarioLabel: externalScenarioLabel,
  rainyDaysCount = 0,
  parasiticWh = 0,
  portableArrays = [],
  fixedArrays = [],
  deployedPortableIds,
  onTogglePortable,
  previewPortableConfigs = [],
  savedPortableConfigs = [],
  startingSoC = 100,
  noSolarDays = new Set<number>(),
  dayDrive,
  seasonalDayDriveMap,
  onChangeSeasonDuration,
}: {
  selectedSeasons: SeasonLocal[];
  activeSeason: Season;
  onActiveSeasonChange: (s: Season) => void;
  allSeasonsData: Record<Season, SeasonalData> | null;
  loadProfile: import("@/pages/rig-hub/loads/data").SavedLoadProfile | null;
  dcWh: number;
  acWh: number;
  totalSolarW: number;
  totalAh: number;
  voltage: number;
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  onOpenLocationWizard: () => void;
  onEditLocation?: () => void;
  onQuickEditSeason?: (season: Season) => void;
  scenarioDays?: number;
  scenarioLabel?: string;
  rainyDaysCount?: number;
  parasiticWh?: number;
  portableArrays?: SolarArray[];
  fixedArrays?: SolarArray[];
  deployedPortableIds: Record<string, Set<string>>;
  onTogglePortable: (season: string, id: string) => void;
  /** Live preview configs from dial adjustments — used to update solar immediately */
  previewPortableConfigs?: SeasonalPortableConfig[];
  /** Persisted seasonal portable configs */
  savedPortableConfigs?: SeasonalPortableConfig[];
  /** Starting SoC for trip simulation */
  startingSoC?: number;
  /** Per-day no-solar day selections (shared with TripReadinessCard) */
  noSolarDays?: Set<number>;
  /** Per-day driving AM/PM — active season only */
  dayDrive?: DayDrive;
  /** Per-season saved day-drive data — each non-active season uses its own saved drive hours */
  seasonalDayDriveMap?: Record<string, DayDrive>;
  /** Called when user wants to change a season's duration type */
  onChangeSeasonDuration?: (season: string, currentDuration: string) => void;
}) {
  function resolveSeasonDemand(season: SeasonLocal): number {
    if (!loadProfile) return dcWh + acWh + parasiticWh;
    const overrides = loadProfile.seasonalOverrides ?? {};
    const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
    let total = 0;
    for (const load of allLoads) {
      if (!load.enabled) continue;
      // Mirror energy.ts loadDailyWh: skip if seasonal and not in this season
      const activeSeasons = (load.activeSeasons ?? []) as string[];
      if (activeSeasons.length > 0 && !activeSeasons.includes(season)) continue;
      const hours = resolveLoadHoursForSeason(load, season, overrides);
      if (hours === 0) continue;
      total += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
    }
    // Add system overhead (inverter idle, MPPT, BMS, monitoring) — same across all seasons
    return (total > 0 ? total : dcWh + acWh) + parasiticWh;
  }

  function viabilityColor(rawRatio: number, season: SeasonLocal) {
    if (!isFinite(rawRatio)) return "var(--color-success)";
    if (rawRatio >= 2) return "var(--color-success)";
    if (rawRatio >= 1) return SEASON_META[season].colorVar;
    return "var(--color-danger)";
  }

  const metrics = SEASON_ORDER.map((s) => {
    const seasonData = allSeasonsData?.[s as Season];
    const psh = seasonData?.psh ?? locationProfile?.avgSunHours ?? 4;
    const tempMeanC = seasonData?.tempMeanC ?? null;

    // Use each season's OWN saved dayDrive for independence.
    // For the active season, fall back to the live dayDrive prop (which includes unsaved changes).
    // For other seasons, use their persisted data from seasonalDayDriveMap.
    const seasonDayDrive: DayDrive = s === activeSeason
      ? (dayDrive ?? {})
      : (seasonalDayDriveMap?.[s] ?? {});

    // Per-season real-world derating — weighted across ALL active arrays
    // For portable arrays: respect live preview configs (from dial adjustments) first,
    // then saved configs, then array defaults — so SeasonOverview reacts immediately
    const lat = locationProfile?.lat ?? null;
    const linkedArrays = systemLinkedSolarArrays(system);
    const portableIds = new Set(portableArrays.map(a => a.id));
    const safePshS = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;

    let totalWForRetention = 0;
    let totalWeightedRetention = 0;
    let totalSystemWh = 0;
    for (const arr of linkedArrays) {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      if (arrW <= 0) continue;
      const isPortable = portableIds.has(arr.id);
      // Check preview first, then saved, then array defaults
      const previewCfg = isPortable ? previewPortableConfigs.find(c => c.arrayId === arr.id && c.season === s) : null;
      const savedCfg = isPortable ? savedPortableConfigs.find(c => c.arrayId === arr.id && c.season === s) : null;
      const effectiveTilt = previewCfg?.tilt ?? savedCfg?.tilt ?? arr.tiltAngle;
      const effectiveAzimuth = previewCfg?.azimuth ?? savedCfg?.azimuth ?? arr.azimuth;
      const effectiveDeployed = previewCfg?.deployed ?? savedCfg?.deployed ?? (deployedPortableIds[s]?.has(arr.id) ?? true);
      // Skip stowed portables
      if (isPortable && !effectiveDeployed) continue;
      const result = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel, qty: arr.qty, voc: arr.voc, vmp: arr.vmp,
          isc: arr.isc, imp: arr.imp, seriesCount: arr.seriesCount ?? 1, parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets",
          tiltAngle: effectiveTilt, azimuth: effectiveAzimuth,
          shadeRisk: arr.shadeRisk ?? "light", soilingLevel: arr.soilingLevel ?? "average", panelAge: arr.panelAge ?? "new",
        },
        { systemType: system.type ?? "van", latitude: lat, avgSunHours: safePshS,
          pshIsSeasonal: true,
          seasonScenario: s as "summer" | "autumn" | "winter" | "spring",
          realTempMeanC: tempMeanC, systemVoltage: system.voltage },
      );
      const retPct = isFinite(result.panelRetainedPct) ? result.panelRetainedPct * 100 : 80;
      totalWeightedRetention += retPct * arrW;
      totalWForRetention += arrW;
      totalSystemWh += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
    }
    const seasonRetention = totalWForRetention > 0 ? Math.round(totalWeightedRetention / totalWForRetention) : 80;
    // System-level generation — matches TripReadinessCard chart and Energy Balance card.
    // Includes MPPT + inverter + cable + battery charge losses, not just panel-level.
    const gen = totalSystemWh > 0 ? totalSystemWh
      : totalWForRetention > 0 ? Math.round(safePshS * totalWeightedRetention / 100)
      : 0;
    const demand = Math.round(resolveSeasonDemand(s));

    // Fixed (roof) solar only — used for drive-time estimates since
    // portable/blanket panels are stowed while the vehicle is moving
    const fixedTotalSolarWSeason = linkedArrays
      .filter((arr) => !portableIds.has(arr.id))
      .reduce((sum, arr) => sum + (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1), 0);
    const fixedSolarWhSeason: number = portableArrays.length > 0
      ? (() => {
          let totalWh = 0;
          for (const arr of linkedArrays) {
            const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
            if (arrW <= 0 || portableIds.has(arr.id)) continue;
            const fres = computeArrayDerating(
              {
                wattsPerPanel: arr.wattsPerPanel, qty: arr.qty, voc: arr.voc, vmp: arr.vmp,
                isc: arr.isc, imp: arr.imp, seriesCount: arr.seriesCount ?? 1, parallelCount: arr.parallelCount ?? 1,
                panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
                mountType: arr.mountType ?? "standoff-brackets", tiltAngle: arr.tiltAngle, azimuth: arr.azimuth,
                shadeRisk: arr.shadeRisk ?? "light", soilingLevel: arr.soilingLevel ?? "average", panelAge: arr.panelAge ?? "new",
              },
              {
                systemType: system.type ?? "van", latitude: lat, avgSunHours: safePshS,
                pshIsSeasonal: true,
                seasonScenario: s as "summer" | "autumn" | "winter" | "spring",
                realTempMeanC: tempMeanC, systemVoltage: system.voltage,
              },
            );
            totalWh += isFinite(fres.realisticKwh) ? Math.round(fres.realisticKwh * 1000) : 0;
          }
          return totalWh > 0 ? totalWh : Math.round(fixedTotalSolarWSeason * safePshS * seasonRetention / 100);
        })()
      : gen; // no portables → everything is roof

    // Battery usable Wh — LiFePO4 nominal 12.8V, cold derating only for non-mobile rigs
    const effVoltage = getEffectiveVoltage(system);
    const batteryWh = totalAh * effVoltage;
    const dodPct = (() => {
      const aiBats = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
      if (aiBats?.batteries?.length) {
        const bat = aiBats.batteries[0];
        if (bat.dodPercent != null && bat.dodPercent > 0) return bat.dodPercent;
        const chem = (bat.chemistry ?? "lifepo4").toLowerCase();
        return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      }
      const bat = system.existingComponents?.battery;
      if (bat) {
        const chem = (bat.chemistry ?? "lifepo4").toLowerCase();
        return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      }
      return 95;
    })();
    const coldDerating = (s === "winter" && lat && !isMobileRig(system)) ? (
      Math.abs(lat) > 55 ? 0.80 : Math.abs(lat) > 45 ? 0.88 : Math.abs(lat) > 35 ? 0.93 : 1.0
    ) : 1.0;
    const usableWh = Math.round(batteryWh * dodPct / 100 * coldDerating);

    // Autonomy = how many days battery lasts with solar gap
    const netDrain = Math.max(0, demand - gen);
    const rawAutonomy = netDrain > 0 ? usableWh / netDrain : (demand > 0 ? Infinity : 0);

    // Required days: use per-season duration from seasonDurations (wizard linkage).
    // Falls back to global scenario days if not set per-season.
    const seasonDurType = locationProfile?.seasonDurations?.[s];
    const seasonDays = seasonDurType === "fulltime" ? 14 : seasonDurType === "touring" ? 7 : seasonDurType === "weekend" ? 2 : 0;
    const requiredDays = seasonDays > 0 ? seasonDays : (externalScenarioDays ?? locationProfile?.seasonalAutonomy?.[s] ?? 2);

    // Raw ratio for color differentiation — uncapped so we can tell apart "massive margin" from "just enough"
    const rawRatio = requiredDays > 0 && isFinite(rawAutonomy) ? rawAutonomy / requiredDays : Infinity;

    // Viability capped at 100% for display (ring dial)
    const viability = requiredDays > 0 && isFinite(rawAutonomy)
      ? Math.min(Math.round((rawAutonomy / requiredDays) * 100), 100)
      : 100;

    const isSelected = selectedSeasons.includes(s);

    // Reserve = surplus days beyond minimum requirement — ONLY when viability ≥ 100%.
    // In deficit seasons (viability < 100%) the battery is being drawn down, there
    // is no genuine reserve — autonomy is just "how long before flat".
    const reserveDays = viability >= 100
      ? (isFinite(rawAutonomy) ? Math.max(0, rawAutonomy - requiredDays) : Infinity)
      : 0;
    const reserveLabel = !isFinite(reserveDays) ? "∞d" : reserveDays === 0 ? "0d" : `${reserveDays.toFixed(1)}d`;

    // Battery-only days (zero solar assumption) — answers "how many rainy days can I survive?"
    const batteryOnlyDays = demand > 0 ? usableWh / demand : Infinity;
    const batteryOnlyLabel = !isFinite(batteryOnlyDays) ? "∞d" : `${batteryOnlyDays.toFixed(1)}d`;

    // ── Deficit charging suggestions — SOLAR-AWARE + TRIP-BASED ────────────
    const effV = getEffectiveVoltage(system);
    // DC-DC: solar-aware — low-solar seasons get full controller amps
    const driveEstimate = estimateDriveCharging(system, fixedSolarWhSeason, fixedTotalSolarWSeason, effV);
    const dcdcOutputA = driveEstimate.dcdcAmps;
    const driveTotalAmps = driveEstimate.totalDriveAmps;
    const driveTotalWatts = driveEstimate.totalDriveWatts;
    const alternatorWatts = driveEstimate.alternatorWatts;
    const isLowSolarSeason = driveEstimate.isLowSolarSeason;
    // Shore/AC charger: use actual charger DC output, not inlet × mains voltage
    const hasAcCharger = systemHasAcCharger(system);
    const acChargeA = systemTotalAcChargeA(system);
    const acChargeKnown = hasAcCharger && acChargeA > 0;
    const acChargeUnknown = hasAcCharger && acChargeA === 0;
    const shoreChargerW = acChargeKnown ? acChargeA * effV * 0.9 : 0;
    // Trip-based shore charging: only charge what's needed for the trip
    const tripShoreEstimate = shoreChargerW > 0 && netDrain > 0
      ? estimatePreTripShoreCharging(usableWh, netDrain, requiredDays, shoreChargerW)
      : null;
    const dailyShoreHours = shoreChargerW > 0 ? netDrain / shoreChargerW : null;
    // FIX: use alternatorWatts (DC-DC only) for drive hours — not totalDriveWatts
    const dailyDriveHours = alternatorWatts > 0 ? netDrain / alternatorWatts : null;

    // ── Traffic-light battery fill % based on simulateTrip lowestSoC ──
    // Run actual trip simulation with the CURRENT rainyDaysCount for realistic battery fill
    const simResult = simulateTrip(usableWh, demand, gen, seasonDayDrive ?? {}, requiredDays, noSolarDays.size > 0 ? noSolarDays : 0, startingSoC, undefined, alternatorWatts, fixedSolarWhSeason);
    const batteryFill = Math.round(simResult.lowestSoc);
    // Battery colors aligned to same thresholds as verdict: >=20% green, >=5% amber, <5% red
    const batteryColor = !simResult.selfSufficient ? "var(--color-danger)" : batteryFill >= 20 ? "var(--color-success)" : batteryFill >= 5 ? "var(--color-warning)" : "var(--color-danger)";
    const autonomyLabel = simResult.selfSufficient ? `${simResult.lowestSoc.toFixed(0)}% lowest` : "Runs out";

    // Rain sensitivity: compute with 1 rainy day to show weather resilience
    const rainySimResult = simulateTrip(usableWh, demand, gen, seasonDayDrive ?? {}, requiredDays, (() => { const s = new Set(noSolarDays); s.add(Math.min(requiredDays, 1)); return s; })(), startingSoC, undefined, alternatorWatts, fixedSolarWhSeason);
    const rainDelta = batteryFill - Math.round(rainySimResult.lowestSoc);
    const rainSensitivityLabel = rainDelta > 0 ? `-${rainDelta}%` : "Stable";
    const rainSensitivityColor = rainDelta >= 30 ? "var(--color-danger)" : rainDelta >= 15 ? "var(--color-warning)" : "var(--color-success)";

    // ── Day-specific charging hints ──
    const chargingHints = (netDrain > 0 && (hasAcCharger || dcdcOutputA > 0))
      ? getChargingDayHints(simResult, dailyDriveHours, dailyShoreHours, alternatorWatts, shoreChargerW, requiredDays)
      : [];

    // ── Per-array solar breakdown ──
    const allActiveArrays = linkedArrays.filter(a => a.isActive !== false);
    const arrayBreakdown = allActiveArrays.map(arr => {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      const arrWh = computeSeasonSolarWh([arr], locationProfile, psh, tempMeanC, s, system.type ?? "van", system.voltage);
      return { id: arr.id, name: arr.name ?? `${arr.brand ?? ''} ${arrW}W`.trim(), wh: arrWh, W: arrW };
    });

    return { season: s, psh, gen, demand, viability, autonomyLabel, rawAutonomy, isSelected, requiredDays, reserveLabel, batteryOnlyLabel, batteryOnlyDays, batteryFill, batteryColor, netDrain, usableWh, dcdcOutputA, driveTotalAmps, isLowSolarSeason, acChargeA, acChargeKnown, acChargeUnknown, hasAcCharger, shoreChargerW, dailyShoreHours, dailyDriveHours, tripShoreEstimate, rawRatio, rainDelta, rainSensitivityLabel, rainSensitivityColor, chargingHints, arrayBreakdown, simResult, seasonDurType };
  });

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "var(--color-surface-subtle)" }}
    >
      <div className="px-4 pt-3 pb-1">
        <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Season Overview</p>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {metrics.map((m, idx) => {
          const meta = SEASON_META[m.season];
          const isActive = m.season === activeSeason;
          const c = viabilityColor(m.rawRatio, m.season);
          return (
            <button
              key={m.season}
              onClick={() => m.isSelected && onActiveSeasonChange(m.season as Season)}
              disabled={!m.isSelected}
              aria-label={`View ${meta.label} data`}
              className="flex flex-col items-center gap-1.5 py-3 px-2 transition-all rounded-lg"
              style={{
                background: isActive ? meta.bgVar : "transparent",
                borderTop: isActive ? `2px solid ${meta.colorVar}` : "2px solid transparent",
                opacity: m.isSelected ? 1 : 0.3,
                cursor: m.isSelected ? "pointer" : "not-allowed",
              }}
            >
              <div className="flex items-center gap-1.5">
                <i className={`${meta.icon} text-xs`} style={{ color: m.isSelected ? meta.colorVar : "var(--color-ink-faint)" }} />
                <span className="text-[11px] font-bold" style={{ color: isActive ? meta.colorVar : m.isSelected ? "var(--color-ink-muted)" : "var(--color-ink-faint)" }}>
                  {meta.label}
                </span>
              </div>
              {m.isSelected ? (
                <>
                  {/* Battery icon showing lowestSoC % */}
                  <SeasonBatteryIcon fill={m.batteryFill} color={m.batteryColor} id={m.season} />

                  {/* Verdict — SoC prefix + thresholds ≥20% / ≥5% / <5% */}
                  <p className="text-[7px] font-bold text-center whitespace-nowrap leading-tight px-0.5" style={{ color: m.batteryColor }}>
                    {!m.simResult.selfSufficient
                      ? `SoC ${m.batteryFill}% ✗ Flat D${m.simResult.trajectory.slice(1).find(d => d.soc <= 0)?.day ?? '?'}`
                      : m.batteryFill >= 20
                      ? `SoC ${m.batteryFill}% ✓ Makes it`
                      : m.batteryFill >= 5
                      ? `SoC ${m.batteryFill}% ≈ Tight`
                      : `SoC ${m.batteryFill}% ≈ Barely`
                    }
                  </p>
                  {/* Duration pill — shows current trip length, click to change */}
                  {onChangeSeasonDuration && m.seasonDurType && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onChangeSeasonDuration(m.season, m.seasonDurType); }}
                      className="mt-0.5 px-2 py-0.5 rounded-full text-[7px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                      style={{ background: meta.bgVar, color: meta.colorVar, border: `1px solid ${meta.colorVar}` }}
                    >
                      {m.seasonDurType === "fulltime" ? "Full-time" : m.seasonDurType === "touring" ? "Week" : m.seasonDurType === "weekend" ? "Weekend" : m.seasonDurType}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div className="w-11 h-11 flex items-center justify-center">
                    <i className="ri-lock-2-line text-base" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>not selected</p>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  loadProfile: SavedLoadProfile | null;
  loadsCount: number;
  dcWh: number;
  acWh: number;
  totalAh: number;
  totalSolarW: number;
  autonomyDays: string | number | null;
  worstAutonomyDays?: string | number | null;
  bestAutonomyDays?: string | number | null;
  worstPsh?: number | null;
  bestSeasonPsh?: number | null;
  readiness: ReturnType<typeof useRigReadiness> | null;
  acknowledgedGaps: Set<string>;
  onAcknowledgeGap: (gapId: string) => void;
  onTabChange: (tab: string) => void;
  onOpenLocationWizard: () => void;
  onEditLocation?: () => void;
  onQuickEditSeason?: (season: Season) => void;
  scrollToSection?: (tab: string, section: string, highlight?: boolean) => void;
  onLogDevice?: (categoryId: string) => void;
  onEditChecklistItem?: (type: "name" | "battery" | "solar" | "loads" | "location" | "alternator" | "vehicle") => void;
  onSystemChanged?: () => void;
  maintenanceReminders?: Array<{ id: string; title: string; due_date?: string; priority?: string }>;
  detectedRegionLabel?: string | null;
  onOpenSmartTips?: () => void;
  smartTipCount?: number;
  allSeasonsData?: Record<Season, SeasonalData> | null;
  activeSeason: Season;
  onActiveSeasonChange: (s: Season) => void;
  parasiticWh?: number;
  parasiticBreakdown?: ParasiticBreakdown | null;
  /** Called when trip settings dirty state changes — page.tsx blocks tab switches when true */
  onDirtyChange?: (dirty: boolean) => void;
  /** Ref exposed to parent so it can call save/cancel when blocking tab switches */
  tripActionsRef?: React.MutableRefObject<{ save: () => Promise<void>; cancel: () => void } | null>;
  /** Per-season demand map (panel-level, includes parasiticWh) — computed upstream in page.tsx */
  seasonalDemandMap?: Record<Season, number>;
  /** All location profiles for this system */
  locationProfiles?: LocationProfile[];
}

const SKIP_GAP_IDS = new Set([
  "no-dims", "no-weight", "no-photo", "no-build-status", "no-primary-use",
  "no-loads", "no-load-profile",
]);

// ══════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

export default function RigDashboardTab({
  system,
  locationProfile,
  loadProfile,
  loadsCount,
  dcWh,
  acWh,
  totalAh,
  totalSolarW,
  autonomyDays,
  worstAutonomyDays,
  bestAutonomyDays: _bestAutonomyDays,
  worstPsh,
  bestSeasonPsh: _bestSeasonPsh,
  readiness,
  acknowledgedGaps,
  onAcknowledgeGap: _onAcknowledgeGap,
  onTabChange,
  onOpenLocationWizard,
  onEditLocation,
  onQuickEditSeason,
  scrollToSection,
  onLogDevice,
  onEditChecklistItem: _onEditChecklistItem,
  maintenanceReminders = [],
  onOpenSmartTips,
  smartTipCount,
  allSeasonsData,
  activeSeason,
  onActiveSeasonChange,
  parasiticWh = 0,
  parasiticBreakdown = null,
  onSystemChanged,
  onDirtyChange,
  tripActionsRef,
  seasonalDemandMap: seasonalDemandMapProp,
  locationProfiles,
}: Props) {
  const { openWatt } = useWatt();
  const palette = usePalette();
  const accent = palette.primary;
  const navigate = useNavigate();
  const { user } = useAuth();
  const displayName = getDisplayName(system);
  const { showToast } = useToast();

  // ── Preview portable configs — live dial updates before Save ──
  // Lifted here so SeasonOverview reacts immediately to dial changes
  const [previewPortableConfigs, setPreviewPortableConfigs] = useState<SeasonalPortableConfig[]>([]);

  // ── Per-season duration change confirmation flow ──
  const [pendingDurationChange, setPendingDurationChange] = useState<{ season: string; from: string; to: string } | null>(null);
  const [durationSaving, setDurationSaving] = useState(false);
  const [durationPickerSeason, setDurationPickerSeason] = useState<string | null>(null);

  const handleOpenDurationPicker = useCallback((season: string) => {
    setDurationPickerSeason(season);
  }, []);

  const handleSelectDuration = useCallback((season: string, newDuration: string) => {
    const currentDuration = locationProfile?.seasonDurations?.[season] ?? "";
    setPendingDurationChange({ season, from: currentDuration || "default", to: newDuration });
    setDurationPickerSeason(null);
  }, [locationProfile?.seasonDurations]);

  const handleConfirmDurationChange = useCallback(async () => {
    if (!pendingDurationChange || !user || !locationProfile?.id) return;
    setDurationSaving(true);
    try {
      const currentDurations = locationProfile?.seasonDurations ?? {};
      const updated = { ...currentDurations, [pendingDurationChange.season]: pendingDurationChange.to };
      const { error } = await supabase
        .from("location_profiles")
        .update({ season_durations: updated, updated_at: new Date().toISOString() })
        .eq("id", locationProfile.id);
      if (error) throw error;
      // Force reload of location profile to pick up the new seasonDurations
      onSystemChanged?.();
    } catch (err) {
      console.error("Failed to save season duration:", err);
    } finally {
      setDurationSaving(false);
      setPendingDurationChange(null);
    }
  }, [pendingDurationChange, user, locationProfile?.id, locationProfile?.seasonDurations, onSystemChanged]);

  const handleCancelDurationChange = useCallback(() => {
    setPendingDurationChange(null);
    setDurationPickerSeason(null);
  }, []);

  // ── Starting SoC — lifted here so SeasonOverview and TripReadinessCard share it
  const [startingSoC, setStartingSoC] = useState(100);

  // ── Destination Checker drawer state ──
  const [destinationCheckerOpen, setDestinationCheckerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.overview;
  const [seasonCopilotOpen, setSeasonCopilotOpen] = useState(false);
  const dashboardMeta = SYSTEM_TYPE_META[system.type];

  // Dashboard header actions: season setup + help button
  const dashboardHeaderActions = (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setSeasonCopilotOpen(true)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
        style={{ background: `color-mix(in srgb, ${SYSTEM_TYPE_META[system.type]?.color ?? "var(--color-build)"} 10%, transparent)`, color: SYSTEM_TYPE_META[system.type]?.color ?? "var(--color-build)", border: `1px solid color-mix(in srgb, ${SYSTEM_TYPE_META[system.type]?.color ?? "var(--color-build)"} 25%, var(--color-surface-border))` }}
      >
        <i className="ri-robot-2-line text-xs" />
        Season Setup Assistant
      </button>
      <HelpButton onClick={() => setHelpOpen(true)} color={dashboardMeta.color} />
    </div>
  );

  // ── Unsaved portable changes guard — block season/tab navigation when dirty
  const [blockedSeason, setBlockedSeason] = useState<Season | null>(null);

  // ── Cancel key — increments to tell TripReadinessCard to reset preview state
  const [cancelKey, setCancelKey] = useState(0);

  const handleSeasonChange = useCallback((s: Season) => {
    if (previewPortableConfigs.length > 0) {
      setBlockedSeason(s);
      return;
    }
    onActiveSeasonChange(s);
    // Auto-update scenario from seasonDurations (wizard linkage)
    const durType = locationProfile?.seasonDurations?.[s];
    if (durType) {
      const scenario = lifestyleToTripScenario(durType as "weekend" | "touring" | "fulltime" | "custom");
      setActiveScenario(scenario);
    }
  }, [previewPortableConfigs, onActiveSeasonChange, locationProfile?.seasonDurations]);

  // ── Per-season portable config persistence (loaded from seasonal_profiles) ──
  const [seasonalPortableConfigs, setSeasonalPortableConfigs] = useState<SeasonalPortableConfig[]>([]);

  // ── Shared scenario state: Weekend / Week / Full-time ──
  // Initialise from season_durations (first mount / system switch)
  const [activeScenario, setActiveScenario] = useState<"weekend" | "week" | "fulltime">(() => {
    const durType = locationProfile?.seasonDurations?.[activeSeason];
    if (durType) return lifestyleToTripScenario(durType as "weekend" | "touring" | "fulltime" | "custom");
    return "weekend";
  });

  // Keep in sync when season or profile changes — but only if a duration is defined
  useEffect(() => {
    const durType = locationProfile?.seasonDurations?.[activeSeason];
    if (durType) {
      const scenario = lifestyleToTripScenario(durType as "weekend" | "touring" | "fulltime" | "custom");
      if (scenario !== activeScenario) setActiveScenario(scenario);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSeason, locationProfile?.seasonDurations]);

  // Persist global scenario pill selection to the active season's season_durations
  const handleScenarioChange = useCallback((scenario: "weekend" | "week" | "fulltime") => {
    setActiveScenario(scenario);

    const durMap: Record<string, string> = { weekend: "weekend", week: "touring", fulltime: "fulltime" };
    const labelMap: Record<string, string> = { weekend: "Weekend", week: "Week", fulltime: "Full-time" };
    const newDur = durMap[scenario];
    if (newDur && locationProfile?.id && user) {
      const currentDurations = locationProfile?.seasonDurations ?? {};
      if (currentDurations[activeSeason] !== newDur) {
        const updated = { ...currentDurations, [activeSeason]: newDur };
        supabase
          .from("location_profiles")
          .update({ season_durations: updated, updated_at: new Date().toISOString() })
          .eq("id", locationProfile.id)
          .then(({ error }) => {
            if (error) {
              console.error("Failed to save season duration:", error);
              showToast(`Couldn't update ${activeSeason} trip length`, "error", "Try again in a moment");
            } else {
              showToast(`${activeSeason.charAt(0).toUpperCase() + activeSeason.slice(1)} trip duration updated`, "success", `Set to ${labelMap[scenario]} — all season cards will reflect this`);
              onSystemChanged?.();
            }
          });
      }
    }
  }, [activeSeason, locationProfile, user, onSystemChanged, showToast]);
  const [rainyDaysCount, setRainyDaysCount] = useState(0);
  const SCENARIO_DAYS: Record<"weekend" | "week" | "fulltime", number> = { weekend: 2, week: 7, fulltime: 14 };

  // ── Simulation result from TripReadinessCard (for Energy Balance cards) ──
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const handleSimulationChange = useCallback((sim: SimulationResult) => {
    setSimulationResult(sim);
  }, []);

  // ── Lifted trip settings: per-day driving AM/PM hours (persisted to seasonal_profiles) ──
  const [dayDriveHours, setDayDriveHours] = useState<DayDrive>();

  const [noSolarDays, setNoSolarDays] = useState<Set<number>>(new Set());

  // ── Committed trip settings — used for dirty detection + save/cancel ──
  // MUST be state (not ref) so isTripDirty recomputes after save → bar disappears
  // portableConfigs is season-level; dayDrive is per season+scenario; startingSoC is season-level
  const [lastSavedTrip, setLastSavedTrip] = useState<{ scenario: string; dayDrive: DayDrive; noSolarDays: Set<number>; startingSoC: number; portableConfigs: SeasonalPortableConfig[] }>({ scenario: "weekend", dayDrive: {}, noSolarDays: new Set(), startingSoC: 100, portableConfigs: [] });

  // Ref mirror so cancel handler always reads latest committed state without stale closure
  const lastSavedTripRef = useRef(lastSavedTrip);
  lastSavedTripRef.current = lastSavedTrip;

  // Cache full trip_settings per scenario so switching scenarios restores saved data
  const tripSettingsCacheRef = useRef<Record<string, { dayDrive: DayDrive; noSolarDays: Set<number>; startingSoC: number }>>({});

  // Per-season saved dayDrive map — keyed by season, value is the saved dayDrive for the active scenario.
  // This lets SeasonOverview simulate each season independently using its own stored drive hours.
  const [seasonalDayDriveMap, setSeasonalDayDriveMap] = useState<Record<string, DayDrive>>({});

  const isTripDirty = useMemo(() => {
    const last = lastSavedTrip;
    if (activeScenario !== last.scenario) return true;
    if (startingSoC !== last.startingSoC) return true;
    const currentDrive = dayDriveHours ?? {};
    const lastDrive = last.dayDrive ?? {};
    const allDays = new Set([...Object.keys(currentDrive), ...Object.keys(lastDrive)]);
    for (const d of allDays) {
      const curr = (currentDrive[Number(d)] ?? { total: 0 }).total ?? 0;
      const prev = (lastDrive[Number(d)] ?? { total: 0 }).total ?? 0;
      if (curr !== prev) return true;
    }
    if (noSolarDays.size !== last.noSolarDays.size) return true;
    for (const d of noSolarDays) { if (!last.noSolarDays.has(d)) return true; }
    // Check portable configs (tilt, azimuth, deployed per season)
    const currentPortables = [...seasonalPortableConfigs, ...previewPortableConfigs.filter(p =>
      !seasonalPortableConfigs.find(s => s.arrayId === p.arrayId && s.season === p.season)
    )];
    if (currentPortables.length !== last.portableConfigs.length) return true;
    for (const cp of currentPortables) {
      const lp = last.portableConfigs.find(p => p.arrayId === cp.arrayId && p.season === cp.season);
      if (!lp) return true;
      if (cp.tilt !== lp.tilt || cp.azimuth !== lp.azimuth || cp.deployed !== lp.deployed) return true;
    }
    // Also check preview (in-flight dial changes not yet confirmed)
    if (previewPortableConfigs.length > 0) return true;
    return false;
  }, [activeScenario, startingSoC, dayDriveHours, noSolarDays, lastSavedTrip, seasonalPortableConfigs, previewPortableConfigs]);

  // Propagate dirty state to parent so tab switches can be blocked
  useEffect(() => { onDirtyChange?.(isTripDirty); }, [isTripDirty, onDirtyChange]);

  // When scenario changes, restore drive data from saved cache
  // SoC and portables are season-level and don't reset on scenario change
  useEffect(() => {
    const cached = tripSettingsCacheRef.current[activeScenario];
    if (cached) {
      setDayDriveHours(cached.dayDrive);
      setNoSolarDays(new Set(cached.noSolarDays));
      // Note: startingSoC is season-level, don't restore from cache (already set)
      setLastSavedTrip(prev => ({ ...prev, scenario: activeScenario, dayDrive: cached.dayDrive, noSolarDays: new Set(cached.noSolarDays) }));
    } else {
      setDayDriveHours({});
      setNoSolarDays(new Set());
      setLastSavedTrip(prev => ({ ...prev, scenario: activeScenario, dayDrive: {}, noSolarDays: new Set() }));
    }
  }, [activeScenario]);

  // ── Portable solar array state (shared between SeasonOverview + TripReadinessCard) ──
  const allActiveArrays = useMemo(() => systemLinkedSolarArrays(system), [system]);

  const portableArraysDash = useMemo(() =>
    allActiveArrays.filter(a =>
      a.mounting === "portable" ||
      a.mountType === "portable-ground" ||
      (a.name ?? "").toLowerCase().includes("blanket") ||
      (a.name ?? "").toLowerCase().includes("portable")
    ),
    [allActiveArrays]
  );

  const fixedArraysDash = useMemo(() =>
    allActiveArrays.filter(a => !portableArraysDash.find(p => p.id === a.id)),
    [allActiveArrays, portableArraysDash]
  );

  // Per-season deployed portable IDs — each season maintains its own toggle state
  const [deployedPortableIds, setDeployedPortableIds] = useState<Record<string, Set<string>>>(() => {
    const init: Record<string, Set<string>> = {};
    for (const s of ["summer", "autumn", "winter", "spring"]) {
      init[s] = new Set(portableArraysDash.map(a => a.id));
    }
    return init;
  });

  // Sync deployed state from saved configs when arrays or configs change
  useEffect(() => {
    setDeployedPortableIds(prev => {
      const next = { ...prev };
      for (const s of ["summer", "autumn", "winter", "spring"]) {
        const result = new Set<string>();
        for (const arr of portableArraysDash) {
          const savedCfg = seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === s);
          if (savedCfg && savedCfg.deployed === false) continue;
          result.add(arr.id);
        }
        next[s] = result;
      }
      return next;
    });
  }, [portableArraysDash.length, seasonalPortableConfigs]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePortableArrayDash = useCallback((season: string, id: string) => {
    setDeployedPortableIds(prev => {
      const next = { ...prev };
      const current = new Set(prev[season] ?? []);
      if (current.has(id)) current.delete(id); else current.add(id);
      next[season] = current;
      return next;
    });
  }, []);

  // Derive active season from locationProfile.selectedSeasons
  const selectedSeasons = useMemo((): SeasonLocal[] => {
    const raw = (locationProfile?.selectedSeasons ?? []) as SeasonLocal[];
    return raw.length > 0 ? SEASON_ORDER.filter((s) => raw.includes(s)) : SEASON_ORDER;
  }, [locationProfile?.selectedSeasons]);

  // Auto-snap: if activeSeason isn't in selectedSeasons, snap to first selected
  useEffect(() => {
    if (selectedSeasons.length > 0 && !selectedSeasons.includes(activeSeason as SeasonLocal)) {
      onActiveSeasonChange(selectedSeasons[0] as Season);
    }
  }, [selectedSeasons, activeSeason, onActiveSeasonChange]);

  // Sync scenario to active season's saved trip duration when locationProfile arrives or active season changes
  useEffect(() => {
    if (!locationProfile?.seasonDurations) return;
    const durType = locationProfile.seasonDurations[activeSeason];
    if (durType) {
      const scenario = lifestyleToTripScenario(durType as "weekend" | "touring" | "fulltime" | "custom");
      setActiveScenario(scenario);
    }
  }, [locationProfile?.seasonDurations, activeSeason]);

  // Issues: power gap count for the "Issues Requiring Attention" button in Trip Readiness
  const powerGaps = (readiness?.gaps ?? []).filter((g) => !SKIP_GAP_IDS.has(g.id));
  const activeIssues = powerGaps.filter((g) => g.severity !== "optimise" && !acknowledgedGaps.has(g.id));
  const criticalIssues = activeIssues.filter((g) => g.severity === "critical");
  const importantIssues = activeIssues.filter((g) => g.severity === "important");

  // ── Seasonal demand map for all seasons ──
  // ── Seasonal demand map (received from page.tsx — single source of truth) ──
  const seasonalDemandMap = seasonalDemandMapProp ?? (() => {
    const map: Record<Season, number> = { spring: 0, summer: 0, autumn: 0, winter: 0 };
    if (!loadProfile) {
      for (const s of selectedSeasons) map[s as Season] = dcWh + acWh + parasiticWh;
      return map;
    }
    const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
    const allOverrides = loadProfile.seasonalOverrides ?? {};
    for (const season of selectedSeasons) {
      let total = 0;
      for (const load of allLoads) {
        if (!load.enabled) continue;
        const activeSeasons = (load.activeSeasons ?? []) as string[];
        if (activeSeasons.length > 0 && !activeSeasons.includes(season)) continue;
        const hours = resolveLoadHoursForSeason(load, season, allOverrides);
        if (hours === 0) continue;
        total += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
      }
      map[season as Season] = (total > 0 ? total : dcWh + acWh) + parasiticWh;
    }
    return map;
  })();

  const seasonalDemandWh = seasonalDemandMap[activeSeason];

  // ── Real retention per active season (physics engine) ──
  const activeSeasonData = allSeasonsData?.[activeSeason];
  const psh = activeSeasonData?.psh ?? locationProfile?.avgSunHours ?? 4;
  const tempMeanC = activeSeasonData?.tempMeanC ?? null;

  const { retentionPct } = useMemo(() => {
    return computeWeightedRetention(system, locationProfile, psh, tempMeanC, activeSeason, system.type ?? "van", system.voltage);
  }, [activeSeasonData, system, locationProfile, psh, tempMeanC, activeSeason]);

  // ── Average retention across selected seasons (for overall worst-case score) ──
  const overallRetentionPct = useMemo(() => {
    if (!allSeasonsData || selectedSeasons.length === 0) return 80;
    let total = 0;
    let count = 0;
    for (const s of selectedSeasons) {
      const seasonData = allSeasonsData[s as Season];
      if (!seasonData) continue;
      const sPsh = seasonData.psh ?? locationProfile?.avgSunHours ?? 4;
      const sTemp = seasonData.tempMeanC ?? null;
      const { retentionPct: rp } = computeWeightedRetention(system, locationProfile, sPsh, sTemp, s, system.type ?? "van", system.voltage);
      total += rp;
      count++;
    }
    return count > 0 ? Math.round(total / count) : 80;
  }, [allSeasonsData, selectedSeasons, system, locationProfile]);

  // ── Seasonal autonomy for active season ──
  const seasonalAutonomyDays = useMemo(() => {
    const effVoltage = getEffectiveVoltage(system);
    const batteryWh = totalAh * effVoltage;
    const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
    const dodPct = (() => {
      if (ai?.batteries?.length) {
        const b = ai.batteries[0];
        if (b.dodPercent != null && b.dodPercent > 0) return b.dodPercent;
        const chem = (b.chemistry ?? "lifepo4").toLowerCase();
        return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      }
      const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
      if (bat) {
        const chem = ((bat.chemistry as string) ?? "lifepo4").toLowerCase();
        return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      }
      return 95;
    })();

    const coldDerating = (() => {
      if (activeSeason !== "winter" || !locationProfile?.lat || isMobileRig(system)) return 1.0;
      const absLat = Math.abs(locationProfile.lat);
      if (absLat > 55) return 0.80;
      if (absLat > 45) return 0.88;
      if (absLat > 35) return 0.93;
      return 1.0;
    })();

    const usableWh = Math.round(batteryWh * dodPct / 100 * coldDerating);
    const solarWh = Math.round(totalSolarW * psh * retentionPct / 100);
    const netDrain = Math.max(0, seasonalDemandWh - solarWh);

    return netDrain > 0
      ? (usableWh / netDrain).toFixed(1)
      : seasonalDemandWh > 0 ? "∞" : null;
  }, [totalAh, system.voltage, system, activeSeason, locationProfile, totalSolarW, psh, retentionPct, seasonalDemandWh]);

  // ── Seasonal loads count + peak watts ──
  // Uses same filtering as energy.ts loadDailyWh: a load is active if
  // activeSeasons is empty (year-round) OR includes the active season.
  // This matches what the Loads tab shows — single source of truth.
  const { seasonalLoadsCount, seasonPeakWatts } = useMemo(() => {
    if (!loadProfile) return { seasonalLoadsCount: 0, seasonPeakWatts: 0 };
    const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
    let count = 0;
    let peak = 0;
    for (const load of allLoads) {
      if (!load.enabled) continue;
      // Mirror energy.ts loadDailyWh season filter exactly
      const activeSeasons = (load.activeSeasons ?? []) as string[];
      if (activeSeasons.length > 0 && !activeSeasons.includes(activeSeason)) continue;
      count++;
      peak += (load.watts ?? 0) * (load.qty ?? 1);
    }
    return { seasonalLoadsCount: count, seasonPeakWatts: peak };
  }, [loadProfile, activeSeason]);

  // ── Charging context ──
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const hasDcdcCharging = systemHasDcdc(system);
  const hasShoreCharging = systemHasAcCharger(system);
  const seasonalPsh = allSeasonsData?.[activeSeason]?.psh ?? locationProfile?.avgSunHours ?? 4;

  const handleFixIssue = (gap: ReadinessGap) => {
    if (gap.fixPath === "rig") { onTabChange("rig"); return; }
    const isCriticalComponent = gap.severity === "critical" && (
      gap.id.startsWith("no-battery") || gap.id.startsWith("no-inverter") ||
      gap.id.startsWith("no-mppt") || gap.id.startsWith("no-panels")
    );
    if (isCriticalComponent) {
      const catId = gap.id.startsWith("no-battery") ? "power_storage" :
                    gap.id.startsWith("no-inverter") ? "power_conversion" :
                    gap.id.startsWith("no-mppt") ? "solar_charging" : "power_generation";
      onLogDevice?.(catId);
    } else if (gap.id.startsWith("no-location")) {
      onOpenLocationWizard();
    } else if (gap.id.startsWith("no-loads")) {
      scrollToSection?.("loads", "loads-summary", true);
    } else {
      openWatt({
        prefill: `Help me fix this issue on my ${displayName}: "${gap.title}" — ${gap.message ?? ""}`,
        page: "rig-hub",
      });
    }
  };

  // ── Load trip settings from seasonal_profiles on mount / season change ──
  useEffect(() => {
    if (!user || !system.id) return;
    const loadSettings = async () => {
      const { data } = await supabase
        .from("seasonal_profiles")
        .select("id, trip_settings")
        .eq("system_id", system.id)
        .eq("season", activeSeason)
        .maybeSingle();
      if (data?.trip_settings && typeof data.trip_settings === "object" && !Array.isArray(data.trip_settings)) {
        const globalTs = data.trip_settings as Record<string, unknown>;
        const currentScenario = activeScenario;

        // Load portables for this season from the seasonal record
        const savedPortables = Array.isArray(globalTs.portableConfigs)
          ? (globalTs.portableConfigs as SeasonalPortableConfig[])
          : [];
        if (savedPortables.length > 0) {
          setSeasonalPortableConfigs(savedPortables);
        }

        // Load SoC for this season (season-level, not scenario-level)
        const seasonSoC = typeof globalTs.startingSoC === "number" ? globalTs.startingSoC : 100;
        setStartingSoC(seasonSoC);

        // Populate per-scenario cache — drive hours are per season+scenario
        const cache: Record<string, { dayDrive: DayDrive; noSolarDays: Set<number>; startingSoC: number }> = {};
        for (const sKey of ["weekend", "week", "fulltime"]) {
          const ts = (globalTs[sKey] as Record<string, unknown>) ?? {};
          cache[sKey] = {
            dayDrive: (ts.dayDriveHours as DayDrive) ?? {},
            noSolarDays: Array.isArray(ts.noSolarDays) ? new Set(ts.noSolarDays as number[]) : new Set(),
            startingSoC: seasonSoC, // SoC is per season, shared across scenarios
          };
        }
        tripSettingsCacheRef.current = cache;

        const ts = cache[currentScenario];
        setDayDriveHours(ts.dayDrive);
        setNoSolarDays(ts.noSolarDays);
        // Store as committed baseline (portableConfigs included)
        setLastSavedTrip({
          scenario: currentScenario,
          dayDrive: ts.dayDrive,
          noSolarDays: new Set(ts.noSolarDays),
          startingSoC: seasonSoC,
          portableConfigs: savedPortables,
        });
      }
    };
    loadSettings();
  }, [system.id, activeSeason]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load ALL seasons' dayDrive so SeasonOverview can simulate each season independently ──
  // This runs once on mount (system.id change) to pre-populate seasonalDayDriveMap.
  // noSolarDays and startingSoC are intentionally shared across all season cards.
  useEffect(() => {
    if (!user || !system.id) return;
    const loadAllSeasonDrive = async () => {
      const { data } = await supabase
        .from("seasonal_profiles")
        .select("season, trip_settings")
        .eq("system_id", system.id)
        .in("season", ["summer", "autumn", "winter", "spring"]);
      if (!data) return;
      const map: Record<string, DayDrive> = {};
      for (const row of data) {
        const ts = (row.trip_settings as Record<string, unknown>) ?? {};
        // Use the current global scenario so overview cards match the active duration
        const scenarioData = (ts[activeScenario] as Record<string, unknown>) ?? {};
        map[row.season] = (scenarioData.dayDriveHours as DayDrive) ?? {};
      }
      setSeasonalDayDriveMap(map);
    };
    loadAllSeasonDrive();
  }, [system.id, activeScenario]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Explicit save handler (replaces auto-save) ──
  const [tripSaveError, setTripSaveError] = useState<string | null>(null);
  const [tripSaving, setTripSaving] = useState(false);

  const handleSaveTripSettings = useCallback(async () => {
    if (!user || !system.id) return;
    setTripSaving(true);
    setTripSaveError(null);
    try {
      const { data: existing } = await supabase
        .from("seasonal_profiles")
        .select("id, trip_settings")
        .eq("system_id", system.id)
        .eq("season", activeSeason)
        .maybeSingle();

      const existingSettings = (existing?.trip_settings && typeof existing.trip_settings === "object" && !Array.isArray(existing.trip_settings))
        ? (existing.trip_settings as Record<string, unknown>)
        : {};

      // Merge any preview portable configs into the committed set
      const mergedPortableConfigs = [...seasonalPortableConfigs];
      for (const p of previewPortableConfigs) {
        const idx = mergedPortableConfigs.findIndex(c => c.arrayId === p.arrayId && c.season === p.season);
        if (idx >= 0) mergedPortableConfigs[idx] = p;
        else mergedPortableConfigs.push(p);
      }

      const newSettings = {
        ...existingSettings,
        activeScenario,
        // Season-level: SoC and portable configs shared across all scenarios
        startingSoC,
        portableConfigs: mergedPortableConfigs,
        // Per scenario+season: driving hours and no-solar days
        [activeScenario]: {
          dayDriveHours,
          noSolarDays: Array.from(noSolarDays),
        },
      };

      if (existing?.id) {
        const { error } = await supabase.from("seasonal_profiles").update({ trip_settings: newSettings }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("seasonal_profiles").insert({
          user_id: user.id,
          system_id: system.id,
          season: activeSeason,
          label: activeSeason,
          trip_settings: newSettings,
        });
        if (error) throw error;
      }

      // Commit portable configs
      setSeasonalPortableConfigs(mergedPortableConfigs);
      setPreviewPortableConfigs([]);

      // Update per-scenario cache
      tripSettingsCacheRef.current[activeScenario] = {
        dayDrive: dayDriveHours ?? {},
        noSolarDays: new Set(noSolarDays),
        startingSoC,
      };

      // Update committed baseline — useState triggers re-render, isTripDirty → false, bar disappears
      setLastSavedTrip({
        scenario: activeScenario,
        dayDrive: dayDriveHours ?? {},
        noSolarDays: new Set(noSolarDays),
        startingSoC,
        portableConfigs: mergedPortableConfigs,
      });
    } catch (err) {
      console.error("Failed to save trip settings:", err);
      setTripSaveError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setTripSaving(false);
    }
  }, [user, system.id, activeSeason, activeScenario, dayDriveHours, noSolarDays, startingSoC, seasonalPortableConfigs, previewPortableConfigs]);

  // ── Cancel handler — revert all trip settings to last saved ──
  const handleCancelTripSettings = useCallback(() => {
    const last = lastSavedTripRef.current;
    setActiveScenario(last.scenario as "weekend" | "week" | "fulltime");
    setDayDriveHours(last.dayDrive);
    setNoSolarDays(new Set(last.noSolarDays));
    setStartingSoC(last.startingSoC);
    // Revert portable configs to last saved state
    setSeasonalPortableConfigs(last.portableConfigs);
    setPreviewPortableConfigs([]);
    // Tell TripReadinessCard to reset its internal portable state
    setCancelKey(k => k + 1);
    setTripSaveError(null);
  }, []);

  // Expose save/cancel to parent so it can handle tab-switch blocking
  useEffect(() => {
    if (tripActionsRef) tripActionsRef.current = { save: handleSaveTripSettings, cancel: handleCancelTripSettings };
    return () => { if (tripActionsRef) tripActionsRef.current = null; };
  }, [tripActionsRef, handleSaveTripSettings, handleCancelTripSettings]);

  // ── Unsaved portable changes modal actions ──
  const handleModalCancel = useCallback(() => {
    setPreviewPortableConfigs([]);
    setCancelKey(k => k + 1);
    if (blockedSeason) onActiveSeasonChange(blockedSeason);
    setBlockedSeason(null);
  }, [blockedSeason, onActiveSeasonChange]);

  const handleModalSave = useCallback(async () => {
    // Use the unified save (will also commit portables)
    await handleSaveTripSettings();
    if (blockedSeason) onActiveSeasonChange(blockedSeason);
    setBlockedSeason(null);
  }, [blockedSeason, handleSaveTripSettings, onActiveSeasonChange]);

  const wattPrompts = useMemo(() => {
    const scenarioDays = SCENARIO_DAYS[activeScenario];
    const scenarioLabel = activeScenario === "weekend" ? "weekend" : activeScenario === "week" ? "week-long" : "full-time";
    return [
      { icon: "ri-road-map-line", text: "Trip-ready check", q: `Is my ${displayName} ready for a ${scenarioLabel} off-grid trip in ${activeSeason}?` },
      { icon: "ri-cloud-line", text: "Rainy week survival?", q: `If it rains for ${scenarioDays} day${scenarioDays !== 1 ? "s" : ""} straight in ${activeSeason}, will my ${displayName} survive?` },
      { icon: "ri-arrow-up-circle-line", text: "Best upgrade next?", q: `What's the single best upgrade for my ${displayName} in ${activeSeason}?` },
      { icon: "ri-timer-line", text: "How long off-grid?", q: `How many days can my ${displayName} run purely off-grid in ${activeSeason}?` },
    ];
  }, [displayName, activeSeason, activeScenario, SCENARIO_DAYS]);

  return (
    <>
      <RigTabShell
        icon="ri-dashboard-line"
        title="Is your rig ready to leave the grid behind?"
        description="Season-by-season energy balance, issues, and what to fix next."
        color={dashboardMeta.color}
        headerAction={dashboardHeaderActions}
      >

      {/* ── Empty state: no components ── */}
      {totalAh === 0 && totalSolarW === 0 && loadsCount === 0 && (
        <div
          className="rounded-2xl border p-6 text-center"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed", borderWidth: 2 }}
        >
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
            <i className="ri-tools-line text-2xl" style={{ color: "var(--color-build)" }} />
          </div>
          <h3 className="text-sm font-extrabold mb-1.5" style={{ color: "var(--color-ink)" }}>Nothing in this rig yet</h3>
          <p className="text-xs leading-relaxed max-w-sm mx-auto mb-5" style={{ color: "var(--color-ink-muted)" }}>
            Add your daily loads first so the system knows how much power you need, then add your components to see if your setup can handle it.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => onTabChange("loads")}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-plug-line" /> Add loads first
            </button>
            <button
              onClick={() => onTabChange("components")}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-cpu-line" /> Add components
            </button>
          </div>
        </div>
      )}

      {/* ── Empty state: has components but no loads ── */}
      {(totalAh > 0 || totalSolarW > 0) && loadsCount === 0 && (
        <div
          className="flex items-start gap-4 p-4 rounded-2xl border"
          style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}
        >
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
            <i className="ri-alert-line text-base" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold mb-0.5" style={{ color: "var(--color-ink)" }}>Add loads to unlock full dashboard</p>
            <p className="text-[11px] leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
              Season overview, energy balance, and trip readiness all depend on knowing your daily power demand. Add your appliances to unlock these cards.
            </p>
            <button
              onClick={() => onTabChange("loads")}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-plug-line" /> Go to Loads tab
            </button>
          </div>
        </div>
      )}

      {/* ── Season-tinted Trip Readiness wrapper ── */}
      {loadsCount > 0 || totalAh > 0 || totalSolarW > 0 ? (<div
        className="rounded-2xl overflow-hidden"
        style={{
          background: "var(--color-card)",
          border: `1px solid color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 15%, var(--color-surface-border))`,
          borderTop: `2px solid ${SEASON_META[activeSeason as SeasonLocal].colorVar}`,
          transition: "background 600ms ease, border-color 600ms ease",
        }}
      >
        {/* ── Trip Readiness section heading row ── */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 15%, var(--color-surface-border))` }}
        >
          <div className="flex items-center gap-2">
            <i
              className={`${SEASON_META[activeSeason as SeasonLocal].icon} text-xs`}
              style={{ color: SEASON_META[activeSeason as SeasonLocal].colorVar }}
            />
            <p className="text-xs font-black uppercase tracking-wider" style={{ color: "var(--color-ink)" }}>Trip Readiness</p>
          </div>
          <button
            onClick={() => setDestinationCheckerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{
              background: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 10%, var(--color-surface-subtle))`,
              color: SEASON_META[activeSeason as SeasonLocal].colorVar,
              border: `1px solid color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 25%, var(--color-surface-border))`,
            }}
          >
            <i className="ri-map-pin-range-line text-[10px]" />
            Check a destination
          </button>
        </div>

        {/* ── Content area ── */}
        <div className="p-3 space-y-4">
        {/* ── Season Overview (first block of Trip Readiness) ── */}
        <SeasonOverview
          selectedSeasons={selectedSeasons}
          activeSeason={activeSeason}
          onActiveSeasonChange={handleSeasonChange}
          allSeasonsData={allSeasonsData ?? null}
          loadProfile={loadProfile}
          dcWh={dcWh}
          acWh={acWh}
          totalSolarW={totalSolarW}
          totalAh={totalAh}
          voltage={system.voltage}
          system={system}
          locationProfile={locationProfile}
          onOpenLocationWizard={onOpenLocationWizard}
          onEditLocation={onEditLocation}
          onQuickEditSeason={onQuickEditSeason}
          scenarioDays={SCENARIO_DAYS[activeScenario]}
          scenarioLabel={activeScenario === "weekend" ? "Weekend" : activeScenario === "week" ? "Week" : "Full-time"}
          rainyDaysCount={rainyDaysCount}
          parasiticWh={parasiticWh}
          portableArrays={portableArraysDash}
          fixedArrays={fixedArraysDash}
          deployedPortableIds={deployedPortableIds}
          onTogglePortable={togglePortableArrayDash}
          previewPortableConfigs={previewPortableConfigs}
          savedPortableConfigs={seasonalPortableConfigs}
          startingSoC={startingSoC}
          dayDrive={dayDriveHours}
          noSolarDays={noSolarDays}
          seasonalDayDriveMap={seasonalDayDriveMap}
          onChangeSeasonDuration={handleOpenDurationPicker}
        />

        {/* ── Divider between Season Overview and trip simulation ── */}
        <div className="border-t mx-3" style={{ borderColor: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 10%, var(--color-surface-border))` }} />

        {/* ── Trip readiness score ── */}
        <TripReadinessCard
          system={system}
          locationProfile={locationProfile}
          totalAh={totalAh}
          totalSolarW={totalSolarW}
          dailyWh={dcWh + acWh}
          seasonalDemandWh={seasonalDemandWh}
          seasonalDemandMap={seasonalDemandMap}
          seasonalAutonomyDays={seasonalAutonomyDays}
          worstAutonomyDays={worstAutonomyDays ?? autonomyDays}
          worstPsh={worstPsh}
          activeIssues={activeIssues}
          retentionPct={retentionPct}
          overallRetentionPct={overallRetentionPct}
          activeSeason={activeSeason}
          allSeasonsData={allSeasonsData ?? null}
          onTabChange={onTabChange}
          showHeader={false}
          hasShoreCharging={hasShoreCharging}
          hasDcdcCharging={hasDcdcCharging}
          seasonalPsh={seasonalPsh}
          selectedSeasons={selectedSeasons as Season[]}
          seasonDurations={locationProfile?.seasonDurations ?? null}
          initialScenario={activeScenario}
          onScenarioChange={handleScenarioChange}
          onAskWatt={(prefill) => openWatt({ prefill, page: "rig-hub" })}
          rainyDaysCount={rainyDaysCount}
          onRainyDaysChange={setRainyDaysCount}
          parasiticWh={parasiticWh}
          parasiticBreakdown={parasiticBreakdown}
          seasonalLoadsCount={seasonalLoadsCount}
          seasonPeakWatts={seasonPeakWatts}
          initialPortableConfigs={seasonalPortableConfigs}
          onPortableConfigsChange={setSeasonalPortableConfigs}
          onPreviewConfigsChange={setPreviewPortableConfigs}
          cancelKey={cancelKey}
          startingSoC={startingSoC}
          onStartingSoCChange={setStartingSoC}
          dayDrive={dayDriveHours}
          onDayDriveChange={setDayDriveHours}
          noSolarDays={noSolarDays}
          onNoSolarDaysChange={setNoSolarDays}
          onSimulationChange={handleSimulationChange}
          locationProfiles={locationProfiles}
          onOpenDestinationChecker={() => setDestinationCheckerOpen(true)}
        />

        {/* ── Ask Watt planning chips ── */}
        <div
          className="rounded-2xl border p-4"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="flex items-center gap-2 mb-3">
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}
            >
              <i className="ri-robot-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Ask Watt to plan</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {wattPrompts.map((item) => (
              <button
                key={item.text}
                onClick={() => openWatt({ prefill: item.q, page: "rig-hub" })}
                className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                style={{
                  background: "var(--color-surface-subtle)",
                  borderColor: "var(--color-surface-border)",
                }}
              >
                <i className={`${item.icon} text-xs flex-shrink-0`} style={{ color: accent }} />
                <p className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>
                  {item.text}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Load composition + Charging strategy removed — covered by Season Context panel */}
        </div>{/* closes inner p-3 space-y-4 */}

        {/* ── Trip settings save bar (shown when driving hours, no-solar days, scenario, or startingSoC changed) ── */}
        <div
          className="transition-all duration-300 ease-out border-t"
          style={{
            borderColor: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 15%, var(--color-surface-border))`,
            maxHeight: isTripDirty || tripSaveError ? "64px" : "0px",
            opacity: isTripDirty || tripSaveError ? 1 : 0,
            overflow: "hidden",
          }}
        >
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: tripSaveError ? "color-mix(in srgb, var(--color-danger) 12%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                <i className={`${tripSaveError ? "ri-error-warning-line" : "ri-pencil-line"} text-[9px]`} style={{ color: tripSaveError ? "var(--color-danger)" : "var(--color-warning)" }} />
              </div>
              <p className="text-[10px] font-bold" style={{ color: tripSaveError ? "var(--color-danger)" : "var(--color-warning)" }}>
                {tripSaveError ? tripSaveError : "Unsaved trip settings"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCancelTripSettings}
                disabled={tripSaving}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80 disabled:opacity-50"
                style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTripSettings}
                disabled={tripSaving}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-80 disabled:opacity-50"
                style={{ background: tripSaveError ? "var(--color-danger)" : SEASON_META[activeSeason as SeasonLocal].colorVar }}
              >
                {tripSaving ? (
                  <i className="ri-loader-4-line text-[9px] animate-spin" />
                ) : (
                  <i className="ri-check-line text-[9px]" />
                )}
                {tripSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>) : null}{/* closes outer trip-readiness wrapper */}

      {/* ── Energy Balance Row — when loads or components exist ── */}
      {(loadsCount > 0 || totalAh > 0 || totalSolarW > 0) && (() => {
        const effVoltageEB = getEffectiveVoltage(system);
        const batteryWhEB = totalAh * effVoltageEB;
        const aiEB = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
        const dodPctEB = (() => {
          if (aiEB?.batteries?.length) {
            const bat = aiEB.batteries[0];
            if (bat.dodPercent != null && bat.dodPercent > 0) return bat.dodPercent;
            const chem = (bat.chemistry ?? "lifepo4").toLowerCase();
            return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : 50;
          }
          return 95;
        })();
        const usableWhEB = Math.round(batteryWhEB * dodPctEB / 100);
        const batteryOnlyDaysEB = seasonalDemandWh > 0 ? usableWhEB / seasonalDemandWh : Infinity;

        // Reactive energy from simulation — reacts to stowed portables, no-solar days, driving
        const trajDays = simulationResult?.trajectory ? simulationResult.trajectory.filter(d => d.day > 0) : [];
        const simDayCount = trajDays.length || 1;
        const avgSolarFromSim = trajDays.reduce((s, d) => s + d.solarWh, 0) / simDayCount;
        const avgDriveFromSim = trajDays.reduce((s, d) => s + d.driveWh, 0) / simDayCount;
        const totalGenFromSim = Math.round(avgSolarFromSim + avgDriveFromSim);
        const hasSimData = simulationResult != null && trajDays.length > 0;
        const netPerDayEB = Math.round(simulationResult?.netWhPerDay ?? (Math.round(totalSolarW * psh * retentionPct / 100) - seasonalDemandWh));

        // Fallback when no simulation yet (first render)
        const staticSolarWhEB = Math.round(totalSolarW * psh * retentionPct / 100);
        const displaySolarGen = hasSimData && totalGenFromSim > 0 ? totalGenFromSim : staticSolarWhEB;
        const displaySolarOnly = hasSimData ? Math.round(avgSolarFromSim) : staticSolarWhEB;
        const displayDriveOnly = hasSimData ? Math.round(avgDriveFromSim) : 0;

        const loadsColorEB = seasonalDemandWh > usableWhEB ? "var(--color-danger)" : "var(--color-ink)";
        const solarColorEB = displaySolarGen > 0 ? "var(--color-success)" : "var(--color-ink-faint)";

        // Effective deployed watts — checks preview configs first, then saved, then defaults to deployed
        // Uses previewPortableConfigs + seasonalPortableConfigs so it reacts to TripReadinessCard toggles
        const effectiveDeployedW = fixedArraysDash.reduce((sum, arr) => sum + (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1), 0)
          + portableArraysDash
            .filter((arr) => {
              const preview = previewPortableConfigs.find(c => c.arrayId === arr.id && c.season === activeSeason);
              if (preview) return preview.deployed !== false;
              const saved = seasonalPortableConfigs.find(c => c.arrayId === arr.id && c.season === activeSeason);
              if (saved) return saved.deployed !== false;
              return (deployedPortableIds[activeSeason]?.has(arr.id) ?? true);
            })
            .reduce((sum, arr) => sum + (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1), 0);

        return (
          <div className="rounded-2xl border overflow-hidden" style={{ background: SEASON_META[activeSeason as SeasonLocal].bgVar, borderColor: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 20%, var(--color-surface-border))`, borderTop: `2px solid ${SEASON_META[activeSeason as SeasonLocal].colorVar}` }}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 15%, var(--color-surface-border))` }}>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 12%, transparent)` }}>
                  <i className={`${SEASON_META[activeSeason as SeasonLocal].icon} text-xs`} style={{ color: SEASON_META[activeSeason as SeasonLocal].colorVar }} />
                </div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Energy Balance</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${SEASON_META[activeSeason as SeasonLocal].colorVar} 12%, transparent)`, color: SEASON_META[activeSeason as SeasonLocal].colorVar }}>
                  {SEASON_META[activeSeason as SeasonLocal].label}
                </span>
              </div>
              <span className="text-[11px] font-black" style={{ color: netPerDayEB >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                Net: {netPerDayEB >= 0 ? "+" : ""}{formatWh(Math.abs(netPerDayEB))}/day
              </span>
            </div>
            <div className="grid grid-cols-3 divide-x" style={{ borderColor: "var(--color-surface-border)" }}>
              {/* Battery — first: what you have */}
              <div className="flex flex-col gap-1.5 p-4">
                <div className="flex items-center gap-1.5">
                  <i className="ri-battery-2-charge-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
                  <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Battery</p>
                </div>
                <p className="text-[18px] font-black tabular-nums" style={{ color: "var(--color-ink)" }}>{formatWh(usableWhEB)}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>usable ({totalAh}Ah × {dodPctEB}%)</p>
                <p className="text-[9px] font-bold" style={{ color: isFinite(batteryOnlyDaysEB) && batteryOnlyDaysEB < 2 ? "var(--color-danger)" : "var(--color-ink-muted)" }}>
                  {isFinite(batteryOnlyDaysEB) ? `${batteryOnlyDaysEB.toFixed(1)}d battery-only` : "∞d battery-only"}
                </p>
              </div>
              {/* Loads — second: what you burn */}
              <button
                className="flex flex-col gap-1.5 p-4 text-left transition-all group cursor-pointer"
                onClick={() => { try { sessionStorage.setItem("loads_target_season", activeSeason); } catch { /* ignore */ } onTabChange("loads"); }}
                style={{ background: "transparent" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-danger) 3%, var(--color-surface-subtle))"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div className="flex items-center gap-1.5">
                  <i className="ri-plug-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
                  <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Loads</p>
                  <i className="ri-arrow-right-up-line text-[8px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-ink-muted)" }} />
                </div>
                <p className="text-[18px] font-black tabular-nums" style={{ color: loadsColorEB }}>{formatWh(seasonalDemandWh)}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>per day</p>
                {seasonalLoadsCount > 0 && (
                  <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{seasonalLoadsCount} loads · {seasonPeakWatts >= 1000 ? `${(seasonPeakWatts/1000).toFixed(1)}kW` : `${seasonPeakWatts}W`} peak</p>
                )}
              </button>
              {/* Solar Generation — third: what you harvest (reactive to deployed portables + driving) */}
              <button
                className="flex flex-col gap-1.5 p-4 text-left transition-all group cursor-pointer"
                onClick={() => { try { sessionStorage.setItem("components_scroll_target", "solarArrays"); } catch { /* ignore */ } onTabChange("components"); }}
                style={{ background: "transparent" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-success) 4%, var(--color-surface-subtle))"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div className="flex items-center gap-1.5">
                  <i className="ri-sun-line text-xs" style={{ color: "var(--color-success)" }} />
                  <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Generation</p>
                  <i className="ri-arrow-right-up-line text-[8px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-success)" }} />
                </div>
                <p className="text-[18px] font-black tabular-nums" style={{ color: solarColorEB }}>{displaySolarGen > 0 ? formatWh(displaySolarGen) : "—"}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {hasSimData && displayDriveOnly > 0
                    ? `${formatWh(displaySolarOnly)} solar + ${formatWh(displayDriveOnly)} drive`
                    : `per day at ${psh.toFixed(1)}h sun`}
                </p>
                <p className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>
                  {effectiveDeployedW > 0 ? `${effectiveDeployedW}W deployed · ${retentionPct}% eff` : totalSolarW > 0 ? `${totalSolarW}W · ${retentionPct}% eff` : "No solar"}
                </p>
              </button>
            </div>
            {/* Net balance bar */}
            <div className="px-4 py-2.5 border-t" style={{ borderColor: "var(--color-surface-border)", background: netPerDayEB >= 0 ? "color-mix(in srgb, var(--color-success) 4%, var(--color-surface-subtle))" : "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface-subtle))" }}>
              <div className="flex items-center gap-3">
                <i className={`${netPerDayEB >= 0 ? "ri-check-line" : "ri-alert-line"} text-xs flex-shrink-0`} style={{ color: netPerDayEB >= 0 ? "var(--color-success)" : "var(--color-danger)" }} />
                <p className="text-[11px] font-bold flex-1" style={{ color: netPerDayEB >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                  {netPerDayEB >= 0
                    ? `${formatWh(netPerDayEB)} surplus/day → ${isFinite(batteryOnlyDaysEB) ? batteryOnlyDaysEB.toFixed(1) : "∞"}d battery-only autonomy`
                    : `${formatWh(Math.abs(netPerDayEB))} deficit/day → battery depletes in ${isFinite(batteryOnlyDaysEB) ? batteryOnlyDaysEB.toFixed(1) : "∞"}d`
                  }
                </p>
                {hasDcdcCharging && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel, #9c5d3c) 10%, transparent)", color: "var(--color-travel, #9c5d3c)" }}>
                    <i className="ri-car-line text-[8px] mr-0.5" />DC-DC
                  </span>
                )}
                {hasShoreCharging && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                    <i className="ri-plug-2-line text-[8px] mr-0.5" />Shore
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })()}





      {/* ── Destination Checker Drawer ── */}
      <DestinationCheckerDrawer
        open={destinationCheckerOpen}
        onClose={() => setDestinationCheckerOpen(false)}
        system={system}
        locationProfile={locationProfile}
        locationProfiles={locationProfiles ?? []}
        activeSeason={activeSeason}
        psh={seasonalPsh}
        tempMeanC={allSeasonsData?.[activeSeason]?.tempMeanC ?? null}
        solarWh={Math.round(totalSolarW * seasonalPsh * retentionPct / 100)}
        demand={seasonalDemandMap[activeSeason]}
        usableWh={(() => {
          const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
          const effV = (() => {
            if (ai?.batteries?.length) {
              const chem = (ai.batteries[0].chemistry ?? "").toLowerCase();
              if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
            }
            return system.voltage;
          })();
          const dodPct = (() => {
            if (ai?.batteries?.length) {
              const b = ai.batteries[0];
              if (b.dodPercent != null && b.dodPercent > 0) return b.dodPercent;
              const chem = (b.chemistry ?? "lifepo4").toLowerCase();
              return chem === "lifepo4" ? 95 : 50;
            }
            return 95;
          })();
          return totalAh * effV * dodPct / 100;
        })()}
        effectiveTotalSolarW={totalSolarW}
        retentionPct={retentionPct}
        seasonalPortableConfigs={seasonalPortableConfigs}
        seasonMonth={(() => {
          const isSH = (locationProfile?.lat ?? 0) < 0;
          const m: Record<string, number> = isSH
            ? { summer: 1, autumn: 4, winter: 7, spring: 10 }
            : { summer: 7, autumn: 10, winter: 1, spring: 4 };
          return m[activeSeason] ?? 7;
        })()}
        scenarioDays={SCENARIO_DAYS[activeScenario]}
        accentColor={SEASON_META[activeSeason as SeasonLocal].colorVar}
        onSystemChanged={onSystemChanged}
      />

      {/* ── Season Copilot Modal ── */}
      {seasonCopilotOpen && (
        <SeasonCopilotModal
          system={system}
          locationProfile={locationProfile ?? null}
          locationProfiles={[]}
          onSave={() => {
            setSeasonCopilotOpen(false);
            onSystemChanged?.();
          }}
          onClose={() => setSeasonCopilotOpen(false)}
        />
      )}

      {/* ── Unsaved portable config changes modal ── */}
      {blockedSeason && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.35)" }}>
          <div
            className="rounded-2xl border shadow-sm max-w-sm w-full mx-4 overflow-hidden"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)", background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
                <i className="ri-edit-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Unsaved changes</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  Finish configuring your portable panels for {SEASON_META[activeSeason as SeasonLocal].label} first.
                </p>
              </div>
            </div>
            <div className="px-5 py-3 text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              You&apos;re adjusting tilt or direction for a portable panel. Save or cancel your changes before switching to {SEASON_META[blockedSeason as SeasonLocal].label}.
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2" style={{ borderColor: "var(--color-surface-border)" }}>
              <button
                onClick={handleModalCancel}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
              >
                Cancel
              </button>
              <button
                onClick={handleModalSave}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "var(--color-primary)" }}
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Duration change picker modal ── */}
      {durationPickerSeason && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.35)" }} onClick={handleCancelDurationChange}>
          <div
            className="rounded-2xl border shadow-sm max-w-xs w-full mx-4 overflow-hidden"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-warning)"} 6%, var(--color-surface))` }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-warning)"} 15%, transparent)` }}>
                <i className={`${SEASON_META[durationPickerSeason as SeasonLocal]?.icon ?? "ri-calendar-line"} text-sm`} style={{ color: SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
                  {SEASON_META[durationPickerSeason as SeasonLocal]?.label ?? durationPickerSeason} Trip Duration
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  How long do you typically camp in this season?
                </p>
              </div>
            </div>
            <div className="p-3 space-y-2">
              {([
                { id: "weekend", label: "Weekend", desc: "2-day trips — 1 cloudy day buffer", tripDays: 2 },
                { id: "touring", label: "Week", desc: "7-day trips — 2-day rain buffer", tripDays: 7 },
                { id: "fulltime", label: "Full-time", desc: "Permanent off-grid — solar + alternator daily", tripDays: 365 },
              ] as const).map((opt) => {
                const isCurrent = (locationProfile?.seasonDurations?.[durationPickerSeason] ?? "") === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSelectDuration(durationPickerSeason, opt.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all ${isCurrent ? "ring-1" : ""}`}
                    style={{
                      background: isCurrent ? `color-mix(in srgb, ${SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-primary)"} 8%, var(--color-surface-subtle))` : "var(--color-surface-subtle)",
                      borderColor: isCurrent ? SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-primary)" : "var(--color-surface-border)",
                      border: `1px solid ${isCurrent ? SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-primary)" : "var(--color-surface-border)"}`,
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>{opt.label}</p>
                        {isCurrent && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-primary)"} 15%, transparent)`, color: SEASON_META[durationPickerSeason as SeasonLocal]?.colorVar ?? "var(--color-primary)" }}>
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                    </div>
                    <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Duration change confirmation modal ── */}
      {pendingDurationChange && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.35)" }}>
          <div
            className="rounded-2xl border shadow-sm max-w-sm w-full mx-4 overflow-hidden"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${SEASON_META[pendingDurationChange.season as SeasonLocal]?.colorVar ?? "var(--color-warning)"} 8%, var(--color-surface))` }}>
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${SEASON_META[pendingDurationChange.season as SeasonLocal]?.colorVar ?? "var(--color-warning)"} 15%, transparent)` }}>
                <i className={`${SEASON_META[pendingDurationChange.season as SeasonLocal]?.icon ?? "ri-calendar-line"} text-base`} style={{ color: SEASON_META[pendingDurationChange.season as SeasonLocal]?.colorVar ?? "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Change {SEASON_META[pendingDurationChange.season as SeasonLocal]?.label ?? pendingDurationChange.season} Duration?</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {pendingDurationChange.from === "default" ? "Currently: Not set" : `Currently: ${pendingDurationChange.from === "weekend" ? "Weekend" : pendingDurationChange.from === "touring" ? "Week" : pendingDurationChange.from === "fulltime" ? "Full-time" : pendingDurationChange.from}`} → {pendingDurationChange.to === "weekend" ? "Weekend" : pendingDurationChange.to === "touring" ? "Week" : pendingDurationChange.to === "fulltime" ? "Full-time" : pendingDurationChange.to}
                </p>
              </div>
            </div>
            <div className="px-5 py-3 text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              This updates your rig&apos;s seasonal profile for {SEASON_META[pendingDurationChange.season as SeasonLocal]?.label ?? pendingDurationChange.season} only.
              Other seasons will not change. Trip readiness scores and battery fill will reflect the new trip length for this season.
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2" style={{ borderColor: "var(--color-surface-border)" }}>
              <button
                onClick={handleCancelDurationChange}
                disabled={durationSaving}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80 disabled:opacity-50"
                style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDurationChange}
                disabled={durationSaving}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-80 disabled:opacity-50"
                style={{ background: SEASON_META[pendingDurationChange.season as SeasonLocal]?.colorVar ?? "var(--color-primary)" }}
              >
                {durationSaving ? (
                  <>
                    <i className="ri-loader-4-line animate-spin mr-1" />
                    Saving...
                  </>
                ) : "Yes, change it"}
              </button>
            </div>
          </div>
        </div>
      )}
      </RigTabShell>
      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}

function BatteryIcon({ fill, color }: { fill: number; color: string }) {
  const clamped = Math.min(100, Math.max(0, fill));
  const fillHeight = Math.round((clamped / 100) * 32);
  const yPos = 40 - fillHeight;
  return (
    <div className="relative w-8 h-14 flex-shrink-0" style={{ color }}>
      <svg viewBox="0 0 24 44" className="w-full h-full">
        <rect x="2" y="4" width="20" height="36" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="7" y="0" width="10" height="4" rx="1.5" fill="currentColor" />
        <rect x="4" y={yPos} width="16" height={fillHeight} rx="1.5" fill="currentColor" opacity="0.9" />
      </svg>
    </div>
  );
}