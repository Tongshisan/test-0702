import React, { useMemo, useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { useRigReadiness, ReadinessGap } from "@/hooks/useRigReadiness";
import type { SeasonalData, Season } from "@/hooks/useSeasonalProfile";
import AnimatedNumber from "@/components/base/AnimatedNumber";
import { estimateDriveCharging, systemTotalAcChargeA, systemFixedSolarW, systemLinkedSolarArrays, systemHasActiveSolarController } from "@/lib/componentsBridge";
import { formatWh, formatWatts } from "@/lib/formatWh";
import { computeArrayDerating } from "@/lib/solarEngine";
import type { ParasiticBreakdown } from "@/lib/parasiticDraw";
import PortableDeployPanel, { type SeasonalPortableConfig } from "./PortableDeployPanel";

// ── Re-export simulation engine for backward compatibility
export { simulateTrip } from "./tripSimulation";
export type { SimulationDay, SimulationResult, TripScenario } from "./tripSimulation";

import {
  simulateTrip,
  SCENARIO_META,
  SEASON_META,
  RAINY_OPTIONS,
  type TripScenario,
  type SimulationDay,
  type SimulationResult,
  type DayDrive,
  type DayDriveBlock,
} from "./tripSimulation";

import SoCTrajectoryChart, { fmtHM } from "./SoCTrajectoryChart";

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

function getEffectiveVoltage(sys: OffGridSystem): number {
  const ai = (sys as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    const chem = ai.batteries[0].chemistry?.toLowerCase() ?? "";
    if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
  }
  const bat = (sys.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
  if (bat) {
    const bchem = (bat.chemistry as string)?.toLowerCase() ?? "";
    if (bchem === "lifepo4" || bchem === "lithium-ion") return 12.8;
  }
  return sys.voltage;
}

function getDodPct(sys: OffGridSystem): number {
  const ai = (sys as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    const bat = ai.batteries[0];
    if (bat.dodPercent != null && bat.dodPercent > 0) return bat.dodPercent;
    const chem = (bat.chemistry ?? "lifepo4").toLowerCase();
    return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
  }
  const bat = (sys.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
  if (bat) {
    const chem = ((bat.chemistry as string) ?? "lifepo4").toLowerCase();
    return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
  }
  return 95;
}

function computeRealisticSolarWh(
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
  psh: number,
  tempMeanC: number | null,
  season: Season,
): number {
  const arrays = systemLinkedSolarArrays(system);
  if (arrays.length === 0) return 0;
  const lat = locationProfile?.lat ?? null;
  const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
  let totalWh = 0;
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
      {
        systemType: (system as OffGridSystem).type ?? "van", latitude: lat, avgSunHours: safePsh,
        pshIsSeasonal: true,
        seasonScenario: season as "summer" | "autumn" | "winter" | "spring",
        realTempMeanC: tempMeanC, systemVoltage: (system as OffGridSystem).voltage,
      },
    );
    totalWh += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
  }
  return totalWh;
}

// ═══════════════════════════════════════════════════════════════
// SCORE HELPERS
// ═══════════════════════════════════════════════════════════════

function getChargingDayHints(
  sim: SimulationResult,
  totalEnergyNeeded: number,
  alternatorWatts: number,
  shoreChargerW: number,
  scenario: TripScenario,
  startingSoC: number,
): { type: "drive" | "shore"; text: string; detail: string }[] {
  if (sim.selfSufficient || totalEnergyNeeded <= 0) return [];

  const hints: { type: "drive" | "shore"; text: string; detail: string }[] = [];
  const roundUp15 = (h: number): number => (isFinite(h) && h > 0 ? Math.ceil(h * 4) / 4 : h);

  const currentDriveEnergy = sim.trajectory.reduce((sum, d) => sum + d.driveWh, 0);
  const dailyDeficit = Math.max(0, sim.deficitPerDay);

  if (scenario === "fulltime") {
    // Full-time: show daily hours needed to sustain indefinitely
    if (alternatorWatts > 0 && dailyDeficit > 0) {
      const dailyHours = dailyDeficit / alternatorWatts;
      const rounded = roundUp15(dailyHours);
      if (rounded > 0) {
        hints.push({
          type: "drive",
          text: `Drive ${fmtHM(rounded)} per day to stay off-grid`,
          detail: `Daily deficit is ${formatWh(Math.round(dailyDeficit))}. Current driving covers ${formatWh(Math.round(currentDriveEnergy))} total.`,
        });
      }
    }
    if (shoreChargerW > 0 && dailyDeficit > 0) {
      const shoreHours = dailyDeficit / shoreChargerW;
      const rounded = roundUp15(shoreHours);
      if (rounded > 0) {
        hints.push({
          type: "shore",
          text: `Plug in for ${fmtHM(rounded)} per day to stay off-grid`,
          detail: `Daily deficit is ${formatWh(Math.round(dailyDeficit))}.`,
        });
      }
    }
  } else {
    // Trip scenario: total energy needed to make it to the end
    if (alternatorWatts > 0) {
      const extraHoursNeeded = totalEnergyNeeded / alternatorWatts;
      const rounded = roundUp15(extraHoursNeeded);
      if (rounded > 0) {
        hints.push({
          type: "drive",
          text: `Drive ${fmtHM(rounded)} total during the trip`,
          detail: `Current driving covers ${formatWh(Math.round(currentDriveEnergy))}. Spread across any days.`,
        });
      }
    }
    if (shoreChargerW > 0) {
      const shoreHours = roundUp15(totalEnergyNeeded / shoreChargerW);
      if (shoreHours > 0) {
        hints.push({
          type: "shore",
          text: `Plug in for ${fmtHM(shoreHours)} total during the trip`,
          detail: `Any time before the battery hits zero. Starting at ${startingSoC}% SoC.`,
        });
      }
    }
  }

  return hints;
}

// ═══════════════════════════════════════════════════════════════
// PROPS
// ═══════════════════════════════════════════════════════════════

export interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  totalAh: number;
  totalSolarW: number;
  dailyWh: number;
  seasonalDemandWh: number;
  seasonalAutonomyDays: string | null;
  worstAutonomyDays: string | number | null;
  worstPsh: number | null;
  activeIssues: ReadinessGap[];
  activeSeason: Season;
  allSeasonsData: Record<Season, SeasonalData> | null;
  seasonalDemandMap?: Record<Season, number> | null;
  retentionPct: number;
  overallRetentionPct?: number;
  onTabChange: (tab: string) => void;
  showHeader?: boolean;
  hasShoreCharging?: boolean;
  hasDcdcCharging?: boolean;
  seasonalPsh?: number | null;
  selectedSeasons?: Season[];
  /** Per-season duration types from the wizard (e.g. { winter: "fulltime", summer: "weekend" }) */
  seasonDurations?: Record<string, string> | null;
  initialScenario?: TripScenario;
  onScenarioChange?: (s: TripScenario) => void;
  onAskWatt?: (prefill: string) => void;
  rainyDaysCount?: number;
  onRainyDaysChange?: (count: number) => void;
  realisticSolarWh?: number;
  parasiticWh?: number;
  parasiticBreakdown?: ParasiticBreakdown | null;
  seasonalLoadsCount?: number;
  seasonPeakWatts?: number;
  initialPortableConfigs?: SeasonalPortableConfig[];
  onPortableConfigsChange?: (configs: SeasonalPortableConfig[]) => void;
  onPreviewConfigsChange?: (previews: SeasonalPortableConfig[]) => void;
  /** Increment to tell TripReadinessCard to revert portable state to initialPortableConfigs */
  cancelKey?: number;
  startingSoC?: number;
  onStartingSoCChange?: (v: number) => void;
  /** Controlled: per-day driving total (lifted to parent for persistence) */
  dayDrive?: DayDrive;
  onDayDriveChange?: (drive: DayDrive) => void;
  /** Controlled: simulation result callback for parent dashboard */
  onSimulationChange?: (sim: SimulationResult) => void;
  /** Controlled: per-day no-solar selections (lifted to parent for persistence) */
  noSolarDays?: Set<number>;
  onNoSolarDaysChange?: (days: Set<number>) => void;
  /** Saved location profiles for this system (for TripLocationPreview) */
  locationProfiles?: LocationProfile[];
  /** Open Destination Checker drawer (moved out of the card) */
  onOpenDestinationChecker?: () => void;
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

export default function TripReadinessCard({
  system, locationProfile, totalAh, totalSolarW, dailyWh,
  seasonalDemandWh, seasonalDemandMap, seasonalAutonomyDays,
  worstAutonomyDays, worstPsh, activeIssues, activeSeason, allSeasonsData,
  retentionPct, overallRetentionPct, onTabChange, showHeader = true,
  hasShoreCharging = false, hasDcdcCharging = false, seasonalPsh,
  selectedSeasons = [], seasonDurations = null, initialScenario, onScenarioChange, onAskWatt,
  rainyDaysCount: controlledRainy, onRainyDaysChange,
  parasiticWh = 0, parasiticBreakdown = null,
  seasonalLoadsCount = 0, seasonPeakWatts = 0,
  initialPortableConfigs = [], onPortableConfigsChange, onPreviewConfigsChange, cancelKey,
  startingSoC: startingSoCProp, onStartingSoCChange,
  dayDrive: controlledDayDrive, onDayDriveChange,
  onSimulationChange,
  noSolarDays: controlledNoSolarDays, onNoSolarDaysChange,
  locationProfiles = [],
  onOpenDestinationChecker,
}: Props) {
  const navigate = useNavigate();
  const [scenario, setScenario] = useState<TripScenario>(initialScenario ?? "weekend");

  // Sync local scenario with parent when season switch changes initialScenario
  useEffect(() => {
    if (initialScenario && initialScenario !== scenario) {
      setScenario(initialScenario);
    }
  }, [initialScenario]);

  const startingSoC = startingSoCProp ?? 100;

  // ── Per-day driving total (controlled from parent when available) ──
  const [localDayDrive, setLocalDayDrive] = useState<DayDrive>({});
  const dayDrive = controlledDayDrive ?? localDayDrive;
  // Use a ref to always have the latest dayDrive in the callback without stale closure
  const dayDriveRef = React.useRef(dayDrive);
  dayDriveRef.current = dayDrive;
  const handleSetDayDrive = useCallback((day: number, block: DayDriveBlock) => {
    if (onDayDriveChange) {
      onDayDriveChange({ ...dayDriveRef.current, [day]: block });
    } else {
      setLocalDayDrive((prev) => ({ ...prev, [day]: block }));
    }
  }, [onDayDriveChange]);

  const handleSetAllDayDrive = useCallback((drive: DayDrive) => {
    if (onDayDriveChange) {
      onDayDriveChange(drive);
    } else {
      setLocalDayDrive(drive);
    }
  }, [onDayDriveChange]);

  // ── Per-day no-solar selections (controlled from parent when available) ──
  const [localNoSolarDays, setLocalNoSolarDays] = useState<Set<number>>(new Set());
  const noSolarDays = controlledNoSolarDays ?? localNoSolarDays;

  const handleToggleNoSolarDay = useCallback((day: number) => {
    const next = new Set(noSolarDays);
    if (next.has(day)) next.delete(day); else next.add(day);
    if (onNoSolarDaysChange) {
      onNoSolarDaysChange(next);
    } else {
      setLocalNoSolarDays(next);
    }
  }, [noSolarDays, onNoSolarDaysChange]);

  // When scenario changes, clear noSolarDays (only when uncontrolled)
  useEffect(() => {
    if (!onNoSolarDaysChange) setLocalNoSolarDays(new Set());
  }, [scenario, onNoSolarDaysChange]);

  const scenarioDays = SCENARIO_META[scenario].days;

  // When scenario changes, clear dayDrive (only when uncontrolled)
  useEffect(() => {
    if (!onDayDriveChange) setLocalDayDrive({});
  }, [scenario, onDayDriveChange]);

  // ── DEPRECATED: sync controlled rainy days (backward compat) ──
  const [internalRainy, setInternalRainy] = useState(0);
  const rainyDaysCount = controlledRainy ?? internalRainy;
  const setRainyDays = (count: number) => {
    if (onRainyDaysChange) onRainyDaysChange(count);
    else setInternalRainy(count);
  };

  const totalDriveHoursPerTrip = useMemo(() => {
    let total = 0;
    for (let d = 1; d <= scenarioDays; d++) {
      const block = dayDrive?.[d] ?? { total: 0 };
      total += block.total ?? 0;
    }
    return total;
  }, [dayDrive, scenarioDays]);

  // ── Portable configs ──
  const [seasonalPortableConfigs, setSeasonalPortableConfigs] = useState<SeasonalPortableConfig[]>(initialPortableConfigs);
  const [previewPortableConfigs, setPreviewPortableConfigs] = useState<SeasonalPortableConfig[]>([]);

  useEffect(() => {
    setSeasonalPortableConfigs(initialPortableConfigs);
  }, [initialPortableConfigs]); // eslint-disable-line react-hooks/exhaustive-deps

  // When parent cancels, revert portable state
  useEffect(() => {
    if (cancelKey === undefined || cancelKey === 0) return;
    setSeasonalPortableConfigs(initialPortableConfigs);
    setPreviewPortableConfigs([]);
    // Reset deployed state based on reverted configs
    setDeployedPortableIds(() => {
      const result = new Set<string>();
      for (const arr of portableArrays) {
        const savedCfg = initialPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason);
        if (savedCfg && savedCfg.deployed === false) continue;
        result.add(arr.id);
      }
      return result;
    });
  }, [cancelKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onPreviewConfigsChange?.(previewPortableConfigs); }, [previewPortableConfigs]); // eslint-disable-line react-hooks/exhaustive-deps

  const cfg = SEASON_META[activeSeason];
  const scenarioMeta = SCENARIO_META[scenario];
  const rainyOptions = RAINY_OPTIONS[scenario];

  // ── Array detection ──
  const atomicArrays = useMemo(() => systemLinkedSolarArrays(system), [system]);

  const portableArrays = useMemo(() =>
    atomicArrays.filter((a) =>
      a.mounting === "portable" || a.mountType === "portable-ground" ||
      (a.name ?? "").toLowerCase().includes("blanket") || (a.name ?? "").toLowerCase().includes("portable")
    ), [atomicArrays]);

  const fixedArrays = useMemo(() =>
    atomicArrays.filter((a) => !portableArrays.find((p) => p.id === a.id)),
    [atomicArrays, portableArrays]);

  const [deployedPortableIds, setDeployedPortableIds] = useState<Set<string>>(() =>
    new Set(portableArrays.map((a) => a.id)));

  useEffect(() => {
    setDeployedPortableIds(() => {
      const result = new Set<string>();
      for (const arr of portableArrays) {
        const savedCfg = seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason);
        if (savedCfg && savedCfg.deployed === false) continue;
        result.add(arr.id);
      }
      return result;
    });
  }, [portableArrays.length, activeSeason, seasonalPortableConfigs]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePortableArray = useCallback((id: string) => {
    setDeployedPortableIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const effectiveArrays = useMemo(() => [
    ...fixedArrays,
    ...portableArrays.filter((a) => deployedPortableIds.has(a.id)),
  ], [fixedArrays, portableArrays, deployedPortableIds]);

  // ── Solar + demand ──
  const demand = seasonalDemandWh > 0 ? seasonalDemandWh : dailyWh;
  const psh = seasonalPsh ?? allSeasonsData?.[activeSeason]?.psh ?? worstPsh ?? locationProfile?.avgSunHours ?? 4;
  const tempMeanC = allSeasonsData?.[activeSeason]?.tempMeanC ?? null;

  const realisticSolarWhComputed = useMemo(() => {
    if (effectiveArrays.length === 0) return 0;
    const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
    let totalWh = 0;
    for (const arr of effectiveArrays) {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      if (arrW <= 0) continue;
      const isPortable = !!portableArrays.find((p) => p.id === arr.id);
      const previewConfig = isPortable ? previewPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason) : null;
      const savedConfig = isPortable ? seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason) : null;
      const effectiveTilt = previewConfig?.tilt ?? savedConfig?.tilt ?? arr.tiltAngle;
      const effectiveAzimuth = previewConfig?.azimuth ?? savedConfig?.azimuth ?? arr.azimuth;
      const effectiveDeployed = previewConfig?.deployed ?? savedConfig?.deployed ?? true;
      if (isPortable && !effectiveDeployed) continue;
      const result = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel, qty: arr.qty, voc: arr.voc, vmp: arr.vmp,
          isc: arr.isc, imp: arr.imp, seriesCount: arr.seriesCount ?? 1, parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets", tiltAngle: effectiveTilt, azimuth: effectiveAzimuth,
          shadeRisk: arr.shadeRisk ?? "light", soilingLevel: arr.soilingLevel ?? "average", panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: (system as OffGridSystem).type ?? "van", latitude: locationProfile?.lat ?? null,
          pshIsSeasonal: true,
          avgSunHours: safePsh, seasonScenario: activeSeason as "summer" | "autumn" | "winter" | "spring",
          realTempMeanC: tempMeanC, systemVoltage: (system as OffGridSystem).voltage,
        },
      );
      totalWh += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
    }
    return totalWh;
  }, [effectiveArrays, portableArrays, seasonalPortableConfigs, previewPortableConfigs, system, locationProfile, psh, tempMeanC, activeSeason]);

  const effectiveTotalSolarW = useMemo(() =>
    effectiveArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0) || totalSolarW,
    [effectiveArrays, totalSolarW]);

  // Solar from fixed (roof) arrays only — used for drive-time estimates since
  // portable/blanket panels are stowed while the vehicle is moving.
  const fixedTotalSolarW = useMemo(() =>
    fixedArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0) || systemFixedSolarW(system),
    [fixedArrays, system]);
  
  const fixedSolarWh = useMemo(() => {
    if (portableArrays.length === 0) return realisticSolarWhComputed; // no portables → everything is roof
    if (fixedArrays.length === 0) return 0;
    const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
    let totalWh = 0;
    for (const arr of fixedArrays) {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      if (arrW <= 0) continue;
      const savedConfig = seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason) ?? null;
      const result = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel, qty: arr.qty, voc: arr.voc, vmp: arr.vmp,
          isc: arr.isc, imp: arr.imp, seriesCount: arr.seriesCount ?? 1, parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets", tiltAngle: arr.tiltAngle, azimuth: arr.azimuth,
          shadeRisk: arr.shadeRisk ?? "light", soilingLevel: arr.soilingLevel ?? "average", panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: (system as OffGridSystem).type ?? "van", latitude: locationProfile?.lat ?? null,
          pshIsSeasonal: true,
          avgSunHours: safePsh, seasonScenario: activeSeason as "summer" | "autumn" | "winter" | "spring",
          realTempMeanC: tempMeanC, systemVoltage: (system as OffGridSystem).voltage,
        },
      );
      totalWh += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
    }
    return totalWh > 0 ? totalWh : Math.round(fixedTotalSolarW * psh * retentionPct / 100);
  }, [fixedArrays, portableArrays.length, system, locationProfile, psh, tempMeanC, activeSeason, seasonalPortableConfigs, realisticSolarWhComputed, fixedTotalSolarW, retentionPct]);

  const solarWh = effectiveTotalSolarW > 0
    ? (realisticSolarWhComputed > 0 ? realisticSolarWhComputed : Math.round(effectiveTotalSolarW * psh * retentionPct / 100))
    : 0;

  const portableSolarWh = useMemo(() => Math.max(0, solarWh - fixedSolarWh), [solarWh, fixedSolarWh]);

  // ── Compute "with all portables deployed" solar for ribbon comparison ──
  // This is independent of current deployment state so the ribbon always shows
  // the potential difference when portables exist.
  const maxPortableSolarWh = useMemo(() => {
    if (portableArrays.length === 0) return 0;
    const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
    let totalWh = 0;
    for (const arr of [...fixedArrays, ...portableArrays]) {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      if (arrW <= 0) continue;
      const isPortable = !!portableArrays.find((p) => p.id === arr.id);
      const savedCfg = isPortable ? seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason) ?? null : null;
      const effectiveTilt = savedCfg?.tilt ?? arr.tiltAngle;
      const effectiveAzimuth = savedCfg?.azimuth ?? arr.azimuth;
      const result = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel, qty: arr.qty, voc: arr.voc, vmp: arr.vmp,
          isc: arr.isc, imp: arr.imp, seriesCount: arr.seriesCount ?? 1, parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets", tiltAngle: effectiveTilt, azimuth: effectiveAzimuth,
          shadeRisk: arr.shadeRisk ?? "light", soilingLevel: arr.soilingLevel ?? "average", panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: (system as OffGridSystem).type ?? "van", latitude: locationProfile?.lat ?? null,
          pshIsSeasonal: true,
          avgSunHours: safePsh, seasonScenario: activeSeason as "summer" | "autumn" | "winter" | "spring",
          realTempMeanC: tempMeanC, systemVoltage: (system as OffGridSystem).voltage,
        },
      );
      totalWh += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
    }
    return totalWh;
  }, [portableArrays, fixedArrays, seasonalPortableConfigs, activeSeason, system, locationProfile, psh, tempMeanC]);

  const effVoltage = getEffectiveVoltage(system);
  const batteryWh = totalAh * effVoltage;
  const dodPct = getDodPct(system);
  const usableWh = batteryWh * dodPct / 100;
  const batteryOnlyDays = demand > 0 ? usableWh / demand : 0;

  // ── Drive charging ──
  // Uses fixed (roof) solar only — portable/blanket panels are stowed while driving
  const driveEstimate = useMemo(() => estimateDriveCharging(system, fixedSolarWh, fixedTotalSolarW, effVoltage), [system, fixedSolarWh, fixedTotalSolarW, effVoltage]);
  const alternatorWatts = driveEstimate.alternatorWatts;
  const dcdcAmps = Math.round(driveEstimate.dcdcAmps);
  const driveWhPerHour = Math.round(alternatorWatts);

  // Dynamic drive charge callback — removed AM/PM split, using flat rate
  // Portable panels are stowed while driving, so only roof solar contributes
  const chargeV = effVoltage * 1.125;
  void chargeV;

  // ── Charging hints ──
  const acChargeA = useMemo(() => systemTotalAcChargeA(system), [system]);
  const shoreChargerW = (hasShoreCharging && acChargeA > 0) ? acChargeA * effVoltage * 0.9 : 0;

  // ── Simulation (per-day driving total) ──
  const activeSim = useMemo(() =>
    simulateTrip(usableWh, demand, solarWh, dayDrive, scenarioDays, noSolarDays, startingSoC, undefined, driveWhPerHour, fixedSolarWh),
    [usableWh, demand, solarWh, dayDrive, scenarioDays, noSolarDays, startingSoC, driveWhPerHour, fixedSolarWh]);

  // ── Report simulation changes to parent ──
  useEffect(() => {
    onSimulationChange?.(activeSim);
  }, [activeSim, onSimulationChange]);

  // ── Total energy needed from the simulation (truth, not formula) ──
  const totalEnergyNeeded = useMemo(() => {
    if (activeSim.selfSufficient) return 0;
    // Sum all negative net days to get the total unmet load across the trip
    const totalUnmet = activeSim.trajectory.reduce((sum, d) => {
      if (d.day === 0) return sum;
      return sum + Math.abs(Math.min(0, d.netWh));
    }, 0);
    // The battery already covers part of this — subtract the starting energy
    const startingBatteryWh = usableWh * (startingSoC / 100);
    return Math.max(0, totalUnmet - startingBatteryWh);
  }, [activeSim, usableWh, startingSoC]);

  // ── Per-day drive recommendation ──
  // ── Per-day drive recommendation — accounts for solar loss during driving ──
  // When you drive, portable/blanket panels are stowed, so solar drops.
  // The formula accounts for this: alternator energy must cover both the base
  // deficit AND the solar lost while driving.
  //   deficit = demand - solarWh + portableSolarWh * H/12
  //   alternatorWatts * H = deficit → H = (demand - solarWh) / (alternatorWatts - portableSolarWh/12)
  const perDayDriveHours = useMemo(() => {
    if (activeSim.selfSufficient) return 0;
    const dailyDeficit = Math.max(0, demand - solarWh);
    if (dailyDeficit <= 0 || alternatorWatts <= 0) return 0;
    const solarLossPerHour = portableSolarWh / 12;
    const effectiveRate = alternatorWatts - solarLossPerHour;
    if (effectiveRate <= 0) return Infinity;
    const rawHours = dailyDeficit / effectiveRate;
    // Round up to nearest 15 min for practical use
    return Math.ceil(rawHours * 4) / 4;
  }, [activeSim, demand, solarWh, portableSolarWh, alternatorWatts]);

  // ── Per-day energy gap (what each day is short by) ──
  const dailyGapWh = useMemo(() => {
    if (activeSim.selfSufficient) return 0;
    return Math.max(0, demand - solarWh);
  }, [activeSim, demand, solarWh]);

  // ── Ghost / alternate trajectory for ribbon visualization ──
  // When portables deployed: main = with portable, ghost = without portable (lower edge)
  // When portables stowed: main = without portable, withPortableSim = with portable (upper edge)
  const portablesDeployed = portableArrays.length > 0 && deployedPortableIds.size > 0;
  const hasPortableDifference = portableArrays.length > 0 && Math.abs(maxPortableSolarWh - fixedSolarWh) > 5;

  // "without portable" trajectory (fixed arrays only) — always computed when portables exist
  const ghostSim = useMemo(() => {
    if (!hasPortableDifference) return null;
    return simulateTrip(usableWh, demand, fixedSolarWh, dayDrive, scenarioDays, noSolarDays, startingSoC, undefined, driveWhPerHour, fixedSolarWh);
  }, [hasPortableDifference, fixedSolarWh, usableWh, demand, dayDrive, scenarioDays, noSolarDays, startingSoC, driveWhPerHour]);

  // "with portable" trajectory — always computed when portables exist, using max portable solar
  const withPortableSim = useMemo(() => {
    if (!hasPortableDifference) return null;
    return simulateTrip(usableWh, demand, maxPortableSolarWh, dayDrive, scenarioDays, noSolarDays, startingSoC, undefined, driveWhPerHour, maxPortableSolarWh);
  }, [hasPortableDifference, maxPortableSolarWh, usableWh, demand, dayDrive, scenarioDays, noSolarDays, startingSoC, driveWhPerHour]);

  // ── Season verdicts ──
  const seasonalVerdicts = useMemo(() => {
    const seasons: Season[] = ["summer", "autumn", "winter", "spring"];
    return seasons.map((s) => {
      const sData = allSeasonsData?.[s];
      const sPsh = sData?.psh ?? psh;
      const sDemand = seasonalDemandMap?.[s] ?? demand;
      const sTempC = sData?.tempMeanC ?? null;
      const sLinkedArrays = systemLinkedSolarArrays(system);
      const sRealisticWh = (sLinkedArrays.length) ? computeRealisticSolarWh(system, locationProfile, sPsh, sTempC, s as Season) : 0;
      const sSolarWh = totalSolarW > 0 ? (sRealisticWh > 0 ? sRealisticWh : Math.round(totalSolarW * sPsh * retentionPct / 100)) : 0;
      const sFixedSolarWh = fixedTotalSolarW > 0 ? Math.round(fixedTotalSolarW * sPsh * retentionPct / 100) : 0;
      const sDriveEstimate = estimateDriveCharging(system, sFixedSolarWh, fixedTotalSolarW, effVoltage);
      // Per-season scenario days from seasonDurations (wizard linkage)
      const sDurationType = seasonDurations?.[s] ?? null;
      const sScenarioDays = sDurationType === "fulltime" ? 14 : sDurationType === "touring" ? 7 : 2;
      const sSim = simulateTrip(usableWh, sDemand, sSolarWh, dayDrive, sScenarioDays, new Set(), undefined, undefined, sDriveEstimate.alternatorWatts, sFixedSolarWh);
      return { season: s, sim: sSim, demand: sDemand, solarWh: sSolarWh, driveWhPerHour: sDriveEstimate.alternatorWatts, psh: sPsh, scenarioDays: sScenarioDays };
    });
  }, [allSeasonsData, psh, seasonalDemandMap, demand, totalSolarW, retentionPct, usableWh, system, effVoltage, locationProfile, dayDrive, fixedTotalSolarW, seasonDurations]);

  // ── Verdicts ──
  const batteryCoversADay = demand > 0 && usableWh >= demand;
  const dailyExceedsBattery = demand > 0 && usableWh > 0 && demand > usableWh;

  const verdictEmoji = activeSim.selfSufficient && activeSim.lowestSoc >= 20 ? "ri-check-double-line"
    : activeSim.selfSufficient && activeSim.lowestSoc >= 5 ? "ri-checkbox-circle-line"
    : activeSim.selfSufficient ? "ri-alert-line"
    : !batteryCoversADay ? "ri-error-warning-line" : "ri-alert-line";

  const verdictLabel = (() => {
    if (!batteryCoversADay) return "Critical — battery can't cover one day";
    if (activeSim.selfSufficient && activeSim.lowestSoc >= 80) return "You're golden — trip works";
    if (activeSim.selfSufficient && activeSim.lowestSoc >= 20) return "Manageable — trip works";
    if (activeSim.selfSufficient && activeSim.lowestSoc >= 5) return "Tight — you'll scrape through";
    if (activeSim.selfSufficient) return "Barely — cutting it very close";
    // Find the exact day SoC hits zero — works for all scenarios
    const flatDay = activeSim.trajectory.findIndex((d) => d.soc <= 0);
    if (flatDay > 0) {
      return scenario === "fulltime"
        ? `Runs out after ${flatDay} day${flatDay !== 1 ? "s" : ""}`
        : `Won't last — battery flat on day ${flatDay}`;
    }
    return "Won't make it — needs charging";
  })();

  const verdictColor = activeSim.selfSufficient && activeSim.lowestSoc >= 20 ? "var(--color-success)"
    : activeSim.selfSufficient && activeSim.lowestSoc >= 5 ? "var(--color-warning)"
    : activeSim.selfSufficient ? "var(--color-warning)" : "var(--color-danger)";

  // ── Portable handler — tracks live changes into previewPortableConfigs (shown in dirty check) ──
  const handlePortableChange = useCallback((config: SeasonalPortableConfig) => {
    setPreviewPortableConfigs((prev) => [
      ...prev.filter((c) => !(c.arrayId === config.arrayId && c.season === config.season)),
      config,
    ]);
    setDeployedPortableIds((prev) => {
      const next = new Set(prev);
      if (config.deployed) next.add(config.arrayId); else next.delete(config.arrayId);
      return next;
    });
    // Immediately update seasonalPortableConfigs so the chart re-simulates
    setSeasonalPortableConfigs((prev) => {
      const updated = [...prev.filter((c) => !(c.arrayId === config.arrayId && c.season === config.season)), config];
      onPortableConfigsChange?.(updated);
      return updated;
    });
  }, [onPortableConfigsChange]);

  // ── Charging hints ──
  const chargingHints = totalEnergyNeeded > 0 && (hasDcdcCharging || hasShoreCharging)
    ? getChargingDayHints(activeSim, totalEnergyNeeded, alternatorWatts, shoreChargerW, scenario, startingSoC)
    : [];

  // ── Empty state: no battery ──
  const hasBattery = totalAh > 0;
  const hasSolar = totalSolarW > 0;
  const hasMppt = useMemo(() => systemHasActiveSolarController(system), [system]);

  if (!hasBattery) {
    return (
      <div
        className="flex flex-col items-center gap-4 py-8 px-4 text-center rounded-2xl border"
        style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
      >
        <div
          className="w-14 h-14 flex items-center justify-center rounded-2xl"
          style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}
        >
          <i className="ri-battery-2-charge-line text-2xl" style={{ color: "var(--color-success)" }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Battery required for trip readiness</p>
          <p className="text-[11px] leading-relaxed mt-1 max-w-xs" style={{ color: "var(--color-ink-muted)" }}>
            Add a battery bank to see how many days off-grid you can manage, season by season.
            {hasSolar && !hasMppt && " You\'ll also need an MPPT controller to charge it from your solar."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 justify-center">
          <button
            onClick={() => onTabChange("components")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: "var(--color-success)" }}
          >
            <i className="ri-battery-2-charge-line text-xs" />
            Add a battery
          </button>
          {hasSolar && !hasMppt && (
            <button
              onClick={() => onTabChange("components")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
            >
              <i className="ri-cpu-line text-xs" />
              Add MPPT controller
            </button>
          )}
          {onAskWatt && (
            <button
              onClick={() => onAskWatt("I\'m building an off-grid system and need help sizing a battery bank for my rig.")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}
            >
              <i className="ri-robot-line text-xs" />
              Ask Watt to help size it
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {showHeader ? (
        <div
          className="rounded-2xl border overflow-hidden w-full"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderTop: `2px solid ${cfg.colorVar}` }}
        >
          <div className="flex items-center gap-2 px-4 py-2.5" style={{ borderColor: "var(--color-surface-border)", background: cfg.bgVar, borderBottom: `2px solid ${cfg.colorVar}` }}>
            <i className={`${cfg.icon} text-xs`} style={{ color: cfg.colorVar }} />
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: cfg.colorVar }}>
              Trip Readiness — {cfg.label}
            </p>
          </div>

          <div className="p-4 w-full">
            {/* ── Scenario Selector ── */}
            <div className="flex items-center gap-1 p-1 rounded-xl mb-2 w-full" style={{ background: "var(--color-surface-subtle)" }}>
              {(Object.entries(SCENARIO_META) as [TripScenario, typeof SCENARIO_META[TripScenario]][]).map(([key, meta]) => {
                const isActive = scenario === key;
                return (
                  <button
                    key={key}
                    onClick={() => { setScenario(key); onScenarioChange?.(key); }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${isActive ? "text-white shadow-sm" : ""}`}
                    style={isActive ? { background: cfg.colorVar, color: "#fff" } : { color: "var(--color-ink-muted)", background: "transparent" }}
                  >
                    <i className={`${meta.icon} text-[11px]`} />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {/* ── Compact Summary Bar ── */}
            <div className="flex items-center gap-3 mb-3 p-3 rounded-xl" style={{ background: "var(--color-surface-subtle)" }}>
              <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${verdictColor} 10%, transparent)` }}>
                <i className={`${verdictEmoji} text-lg`} style={{ color: verdictColor }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold truncate" style={{ color: verdictColor }}>{verdictLabel}</p>
                <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                  <span className="font-black" style={{ color: cfg.colorVar }}>{cfg.label}</span> · {scenarioMeta.days}d · SoC drops to{" "}
                  <span className="font-black" style={{ color: verdictColor }}>{Math.round(activeSim.lowestSoc)}%</span>
                  {totalDriveHoursPerTrip > 0 ? ` · ${fmtHM(totalDriveHoursPerTrip)} driving` : ""}
                </p>
              </div>
            </div>

            {/* ── Portable panels (above chart) ── */}
            {portableArrays.length > 0 && (
              <div className="mt-3 rounded-xl overflow-hidden" style={{ background: "var(--color-surface-subtle)" }}>
                <div className="flex items-center gap-1.5 px-3 py-2 border-b" style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${cfg.colorVar} 5%, var(--color-surface))` }}>
                  <i className="ri-sun-line text-[10px]" style={{ color: cfg.colorVar }} />
                  <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: cfg.colorVar }}>Portable panels</p>
                  <span className="text-[8px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                    {portablesDeployed ? `Deployed · ${formatWh(Math.round(portableSolarWh))} boost` : "Stowed · no boost"}
                  </span>
                </div>
                <div className="px-3 py-2 space-y-1.5">
                  {portableArrays.map((arr) => {
                    const savedCfg = seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason) ?? null;
                    return (
                      <PortableDeployPanel
                        key={arr.id}
                        array={arr}
                        season={activeSeason}
                        locationProfile={locationProfile}
                        system={system}
                        psh={psh}
                        tempMeanC={tempMeanC}
                        activeSeason={activeSeason}
                        savedConfig={savedCfg}
                        onChange={handlePortableChange}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── SoC Trajectory Chart ── */}
            {usableWh > 0 && demand > 0 && (
              <div className="mb-2 mt-3">
                <SoCTrajectoryChart
                  key={`soc-${activeSim.trajectory.map((d) => d.soc).join('-')}`}
                  trajectory={activeSim.trajectory}
                  lowestSoc={activeSim.lowestSoc}
                  tripDays={scenarioDays}
                  usableWh={usableWh}
                  dayDrive={dayDrive}
                  onSetDayDrive={handleSetDayDrive}
                  onSetDayDriveBatch={handleSetAllDayDrive}
                  dcdcAmps={dcdcAmps}
                  driveWhPerHour={driveWhPerHour}
                  ghostTrajectory={ghostSim?.trajectory}
                  withPortableTrajectory={withPortableSim?.trajectory}
                  portableStowed={!portablesDeployed && portableArrays.length > 0}
                  scenario={scenario}
                  noSolarDays={noSolarDays}
                  onToggleNoSolarDay={handleToggleNoSolarDay}
                  startingSoC={startingSoC}
                  onStartingSoCChange={onStartingSoCChange}
                  seasonColor={cfg.colorVar}
                />
              </div>
            )}

            {/* ── Charging hints ── */}
            {chargingHints.length > 0 && (
              <div className="mt-3 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-travel, #9c5d3c) 5%, var(--color-surface-subtle))" }}>
                <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-travel, #9c5d3c)" }}>
                  <i className="ri-charging-pile-2-line mr-1" />Charging to make it work
                </p>
                <div className="flex flex-col gap-1.5">
                  {chargingHints.map((hint, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <i className={`${hint.type === 'drive' ? 'ri-car-line' : 'ri-plug-2-line'} text-[10px] flex-shrink-0`} style={{ color: "var(--color-travel, #9c5d3c)" }} />
                      <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{hint.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── CTA buttons ── */}
            <div className="flex flex-col gap-2 mt-3 w-full">
              {activeSim.selfSufficient && (
                <button
                  onClick={() => navigate(`/trip-planner?systemId=${system.id}`)}
                  className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer mt-0 transition-all hover:opacity-90 whitespace-nowrap"
                  style={{ background: cfg.colorVar }}
                >
                  <i className="ri-route-line text-xs" />
                  Plan a trip
                </button>
              )}
              {!activeSim.selfSufficient && (
                <button
                  onClick={() => { const shortage = Math.abs(Math.round(activeSim.deficitPerDay)); const prefill = `My ${scenarioMeta.label.toLowerCase()} trip in ${cfg.label.toLowerCase()} won't work — losing ${shortage}Wh/day. Most cost-effective fix?`; onAskWatt?.(prefill); }}
                  className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all hover:opacity-90 whitespace-nowrap"
                  style={{ color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" }}
                >
                  <i className="ri-robot-line text-xs" />
                  Ask Watt how to fix this
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ── Embedded variant (no outer card shell) — for Dashboard ── */
        <div className="w-full space-y-3">
          {/* ── Scenario Selector ── */}
          <div className="flex items-center gap-1 p-1 rounded-xl w-full" style={{ background: "var(--color-surface-subtle)" }}>
            {(Object.entries(SCENARIO_META) as [TripScenario, typeof SCENARIO_META[TripScenario]][]).map(([key, meta]) => {
              const isActive = scenario === key;
              return (
                <button
                  key={key}
                  onClick={() => { setScenario(key); onScenarioChange?.(key); }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${isActive ? "text-white shadow-sm" : ""}`}
                  style={isActive ? { background: cfg.colorVar, color: "#fff" } : { color: "var(--color-ink-muted)", background: "transparent" }}
                >
                  <i className={`${meta.icon} text-[11px]`} />
                  {meta.label}
                </button>
              );
            })}
          </div>

          {/* ── Destination Checker button ── */}
          {onOpenDestinationChecker && (
            <button
              onClick={onOpenDestinationChecker}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
              style={{
                background: `color-mix(in srgb, ${cfg.colorVar} 8%, var(--color-surface-subtle))`,
                border: `1px solid color-mix(in srgb, ${cfg.colorVar} 25%, var(--color-surface-border))`,
                color: cfg.colorVar,
              }}
            >
              <i className="ri-map-pin-range-line text-xs flex-shrink-0" />
              <span className="flex-1 text-left">Check a destination</span>
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0" />
            </button>
          )}

          {/* ── Compact Summary Bar ── */}
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-subtle)" }}>
            <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${verdictColor} 10%, transparent)` }}>
              <i className={`${verdictEmoji} text-lg`} style={{ color: verdictColor }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold truncate" style={{ color: verdictColor }}>{verdictLabel}</p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                <span className="font-black" style={{ color: cfg.colorVar }}>{cfg.label}</span> · {scenarioMeta.days}d · SoC drops to{" "}
                <span className="font-black" style={{ color: verdictColor }}>{Math.round(activeSim.lowestSoc)}%</span>
                {totalDriveHoursPerTrip > 0 ? ` · ${fmtHM(totalDriveHoursPerTrip)} driving` : ""}
              </p>
            </div>
          </div>

          {/* ── Portable panels (above chart) ── */}
          {portableArrays.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ background: "var(--color-surface-subtle)" }}>
              <div className="flex items-center gap-1.5 px-3 py-2 border-b" style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${cfg.colorVar} 5%, var(--color-surface))` }}>
                <i className="ri-sun-line text-[10px]" style={{ color: cfg.colorVar }} />
                <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: cfg.colorVar }}>Portable panels</p>
                <span className="text-[8px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                  {portablesDeployed ? `Deployed · ${formatWh(Math.round(portableSolarWh))} boost` : "Stowed · no boost"}
                </span>
              </div>
              <div className="px-3 py-2 space-y-1.5">
                {portableArrays.map((arr) => {
                  const savedCfg = seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === activeSeason) ?? null;
                  return (
                    <PortableDeployPanel
                      key={arr.id}
                      array={arr}
                      season={activeSeason}
                      locationProfile={locationProfile}
                      system={system}
                      psh={psh}
                      tempMeanC={tempMeanC}
                      activeSeason={activeSeason}
                      savedConfig={savedCfg}
                      onChange={handlePortableChange}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* ── SoC Trajectory Chart ── */}
          {usableWh > 0 && demand > 0 && (
            <div>
              <SoCTrajectoryChart
                key={`soc-${activeSim.trajectory.map((d) => d.soc).join('-')}`}
                trajectory={activeSim.trajectory}
                lowestSoc={activeSim.lowestSoc}
                tripDays={scenarioDays}
                usableWh={usableWh}
                dayDrive={dayDrive}
                onSetDayDrive={handleSetDayDrive}
                onSetDayDriveBatch={handleSetAllDayDrive}
                dcdcAmps={dcdcAmps}
                driveWhPerHour={driveWhPerHour}
                ghostTrajectory={ghostSim?.trajectory}
                withPortableTrajectory={withPortableSim?.trajectory}
                portableStowed={!portablesDeployed && portableArrays.length > 0}
                scenario={scenario}
                noSolarDays={noSolarDays}
                onToggleNoSolarDay={handleToggleNoSolarDay}
                startingSoC={startingSoC}
                onStartingSoCChange={onStartingSoCChange}
                seasonColor={cfg.colorVar}
              />
            </div>
          )}

          {/* ── Charging hints ── */}
          {chargingHints.length > 0 && (
            <div className="p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-travel, #9c5d3c) 5%, var(--color-surface-subtle))" }}>
              <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-travel, #9c5d3c)" }}>
                <i className="ri-charging-pile-2-line mr-1" />Charging to make it work
              </p>
              <div className="flex flex-col gap-1.5">
                {chargingHints.map((hint, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <i className={`${hint.type === 'drive' ? 'ri-car-line' : 'ri-plug-2-line'} text-[10px] flex-shrink-0`} style={{ color: "var(--color-travel, #9c5d3c)" }} />
                    <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{hint.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── CTA buttons ── */}
          <div className="flex flex-col gap-2 w-full">
            {activeSim.selfSufficient && (
              <button
                onClick={() => navigate(`/trip-planner?systemId=${system.id}`)}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all hover:opacity-90 whitespace-nowrap"
                style={{ background: cfg.colorVar }}
              >
                <i className="ri-route-line text-xs" />
                Plan a trip
              </button>
            )}
            {!activeSim.selfSufficient && (
              <button
                onClick={() => { const shortage = Math.abs(Math.round(activeSim.deficitPerDay)); const prefill = `My ${scenarioMeta.label.toLowerCase()} trip in ${cfg.label.toLowerCase()} won't work — losing ${shortage}Wh/day. Most cost-effective fix?`; onAskWatt?.(prefill); }}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all hover:opacity-90 whitespace-nowrap"
                style={{ color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" }}
              >
                <i className="ri-robot-line text-xs" />
                Ask Watt how to fix this
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}