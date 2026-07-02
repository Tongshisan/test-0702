/**
 * SolarRealityCard — per-season derating with full physics cascade.
 *
 * Now uses computeArrayDerating from @/lib/derating (same engine as
 * SolarArrayConfigPanel) for consistent physics across dashboard + config panel.
 *
 * Tabbed interface:
 *  - "Total" tab: weight-averaged aggregate across all active arrays
 *  - Array tabs: clicking navigates to Components tab where full config lives
 *
 * All displayed numbers animate on season change.
 */

import { useMemo, useState } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicSolarArray, AtomicInventory } from "@/lib/atomicComponents";
import { systemLinkedSolarArrays } from "@/lib/componentsBridge";
import type { SeasonalData, Season } from "@/hooks/useSeasonalProfile";
import {
  computeArrayDerating,
  computeMultiArrayTopology,
  type ArrayDeratingResult,
} from "@/lib/solarEngine";
import { MOUNT_LABELS } from "@/lib/solarEngine";
import AnimatedNumber from "@/components/base/AnimatedNumber";
import FlashHighlight from "@/components/base/FlashHighlight";
import { animatedWhFormatter, animatedWattsFormatter } from "@/lib/formatWh";

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  activeSeason: Season;
  allSeasonsData: Record<Season, SeasonalData> | null;
  onTabChange: (tab: string) => void;
  /** Navigate to components tab + scroll to arrays section when an array tab is clicked */
  onNavigateToArray?: (arrayId: string) => void;
}

const SEASON_META: Record<Season, { label: string; colorVar: string; bgVar: string }> = {
  summer: { label: "Summer", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)" },
  autumn: { label: "Autumn", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)" },
  winter: { label: "Winter", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)" },
  spring: { label: "Spring", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)" },
};

/** Per-array enriched derating wrapper */
interface EnrichedDerating {
  array: AtomicSolarArray;
  nameplateW: number;
  realWorldW: number;
  dailyGenWh: number;
  retentionPct: number;
  panelTotalLossPct: number;
  panelRetainedPct: number;
  tempLossPct: number;
  tiltLossPct: number;
  soilingLossPct: number;
  ageLossPct: number;
  wiringLossPct: number;
  totalLossPct: number;
  mountLabel: string;
  tiltNote: string;
  canTilt: boolean;
  panelTempC: number;
  ambientC: number;
  optimalTilt: number;
  actualTilt: number | null;
  /** Full breakdown from the physics engine */
  breakdown: ArrayDeratingResult["breakdown"];
}

/** Safely convert a value that may be NaN/undefined to a number, defaulting to 0. */
function safeN(v: number | undefined | null): number {
  return (v != null && isFinite(v)) ? v : 0;
}

function enrichDerating(arr: AtomicSolarArray, result: ArrayDeratingResult, psh: number): EnrichedDerating {
  const nameplateW = arr.wattsPerPanel * arr.qty;
  const mountType = arr.mountType ?? "standoff-brackets";
  const mount = MOUNT_LABELS[mountType] ?? MOUNT_LABELS["standoff-brackets"];

  // Extract panel-level losses from breakdown
  const findLoss = (prefix: string): number => {
    const item = result.breakdown.find((b) => b.label.toLowerCase().startsWith(prefix.toLowerCase()));
    return safeN(item?.val);
  };

  const dailyGenWh = safeN(Math.round(safeN(result.realisticKwh) * 1000));

  return {
    array: arr,
    nameplateW,
    realWorldW: safeN(result.instantPeakW),
    dailyGenWh,
    retentionPct: safeN(Math.round(safeN(result.retainedPct) * 100)),
    panelTotalLossPct: safeN(result.panelTotalLossPct),
    panelRetainedPct: safeN(Math.round(safeN(result.panelRetainedPct) * 100)),
    tempLossPct: Math.round(Math.max(0, findLoss("temperature"))),
    tiltLossPct: findLoss("tilt"),
    soilingLossPct: findLoss("soil"),
    ageLossPct: findLoss("age"),
    wiringLossPct: findLoss("mppt") + findLoss("inverter") + findLoss("battery"),
    totalLossPct: safeN(result.totalLossPct),
    mountLabel: mount.label,
    tiltNote: mount.canTilt
      ? arr.tiltAngle != null
        ? `${arr.tiltAngle}° tilt · optimal is ~${result.notes.optimalTilt ?? "—"}°`
        : `Optimal tilt ~${result.notes.optimalTilt ?? "—"}°`
      : "Fixed — tilt not adjustable",
    canTilt: mount.canTilt,
    panelTempC: safeN(Math.round(safeN(result.panelTempC))),
    ambientC: safeN(result.notes.ambientC),
    optimalTilt: result.notes.optimalTilt,
    actualTilt: result.notes.effectiveTilt !== undefined ? result.notes.effectiveTilt : (arr.tiltAngle ?? null),
    breakdown: result.breakdown,
  };
}

function aggregateDerating(enriched: EnrichedDerating[]): EnrichedDerating | null {
  if (enriched.length === 0) return null;
  if (enriched.length === 1) return enriched[0];

  const totalW = enriched.reduce((s, d) => s + d.nameplateW, 0);
  // Guard against division by zero (totalW could be 0 if no arrays have valid nameplate power)
  const wavg = (fn: (d: EnrichedDerating) => number): number =>
    totalW > 0 ? safeN(Math.round(enriched.reduce((s, d) => s + fn(d) * d.nameplateW, 0) / totalW)) : 0;

  return {
    array: enriched[0].array,
    nameplateW: totalW,
    realWorldW: enriched.reduce((s, d) => s + d.realWorldW, 0),
    dailyGenWh: enriched.reduce((s, d) => s + d.dailyGenWh, 0),
    retentionPct: wavg((d) => d.retentionPct),
    tempLossPct: wavg((d) => d.tempLossPct),
    tiltLossPct: wavg((d) => d.tiltLossPct),
    soilingLossPct: wavg((d) => d.soilingLossPct),
    ageLossPct: wavg((d) => d.ageLossPct),
    wiringLossPct: wavg((d) => d.wiringLossPct),
    totalLossPct: totalW > 0 ? safeN(Math.round(enriched.reduce((s, d) => s + d.totalLossPct * d.nameplateW, 0) / totalW)) : 0,
    panelTotalLossPct: totalW > 0 ? safeN(Math.round(enriched.reduce((s, d) => s + d.panelTotalLossPct * d.nameplateW, 0) / totalW)) : 0,
    panelRetainedPct: totalW > 0 ? safeN(Math.round(enriched.reduce((s, d) => s + d.panelRetainedPct * d.nameplateW, 0) / totalW)) : 0,
    mountLabel: `${enriched.length} arrays`,
    tiltNote: `${enriched.length} arrays with different tilts`,
    canTilt: enriched.some((d) => d.canTilt),
    panelTempC: wavg((d) => d.panelTempC),
    ambientC: enriched[0].ambientC,
    optimalTilt: enriched[0].optimalTilt,
    actualTilt: null,
    breakdown: enriched[0].breakdown,
  };
}

export default function SolarRealityCard({
  system,
  locationProfile,
  activeSeason,
  allSeasonsData,
  onTabChange,
  onNavigateToArray,
}: Props) {
  const [activeTab, setActiveTab] = useState<string>("total");

  const activeArrays = useMemo(
    () => systemLinkedSolarArrays(system),
    [system],
  );
  const chargeControllers = useMemo(
    () => ((system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined)?.chargeControllers ?? [],
    [system],
  );
  // Find the user-selected topology from charge controllers that link arrays
  const selectedTopology = useMemo<"parallel" | "series" | "separate" | null>(() => {
    for (const ctrl of chargeControllers) {
      if (ctrl.arrayConnectionTopology && (ctrl.sourceSolarArrayIds?.length ?? 0) >= 2) {
        return ctrl.arrayConnectionTopology;
      }
    }
    return null;
  }, [chargeControllers]);

  const activeSeasonData = allSeasonsData?.[activeSeason];
  const psh = activeSeasonData?.psh ?? locationProfile?.avgSunHours ?? 4;
  const tempMeanC = activeSeasonData?.tempMeanC ?? null;
  const lat = locationProfile?.lat ?? null;
  const cfg = SEASON_META[activeSeason];

  // Map activeSeason to the season scenario expected by computeArrayDerating
  const seasonScenario = useMemo(() => {
    return activeSeason as "summer" | "autumn" | "winter" | "spring" | undefined;
  }, [activeSeason]);

  // Compute per-array derating using the full physics engine
  const arrayDeratings = useMemo(() => {
    return activeArrays.map((arr) => {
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
          panelTechnology: arr.panelTechnology ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets",
          tiltAngle: arr.tiltAngle,
          azimuth: arr.azimuth,
          shadeRisk: arr.shadeRisk ?? "light",
          soilingLevel: arr.soilingLevel ?? "average",
          panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: system.type ?? "van",
          latitude: lat,
          pshIsSeasonal: true,
          avgSunHours: psh,
          selectedSeasons: locationProfile?.selectedSeasons ?? [activeSeason],
          seasonScenario,
          realTempMeanC: tempMeanC,
          systemVoltage: system.voltage ?? 12,
        },
      );
      return enrichDerating(arr, result, psh);
    });
  }, [activeArrays, system.type, system.voltage, lat, psh, tempMeanC, seasonScenario, locationProfile?.selectedSeasons, activeSeason]);

  const totalDerating = useMemo(() => aggregateDerating(arrayDeratings), [arrayDeratings]);

  // Compute topology mismatch for the Total tab when 2+ arrays exist
  const topologyData = useMemo(() => {
    if (activeArrays.length < 2) return null;
    const a = activeArrays[0];
    const b = activeArrays[1];
    if (!a.vmp || !b.vmp) return null;
    const results = computeMultiArrayTopology(
      {
        stcVmp: a.vmp * (a.seriesCount ?? 1),
        stcImp: (a.imp ?? 0) * (a.parallelCount ?? 1),
        stcPmax: a.wattsPerPanel * a.qty,
        stcVoc: (a.voc ?? 0) * (a.seriesCount ?? 1),
        panelTechnology: (a.panelTechnology ?? "perc") as import("@/lib/solarEngine").PanelTechnology,
        mountType: a.mountType,
      },
      {
        stcVmp: b.vmp * (b.seriesCount ?? 1),
        stcImp: (b.imp ?? 0) * (b.parallelCount ?? 1),
        stcPmax: b.wattsPerPanel * b.qty,
        stcVoc: (b.voc ?? 0) * (b.seriesCount ?? 1),
        panelTechnology: (b.panelTechnology ?? "perc") as import("@/lib/solarEngine").PanelTechnology,
        mountType: b.mountType,
      },
      lat,
      [activeSeason],
      psh,
    );
    const activeSeasonResult = results.find((r) => r.season === activeSeason) ?? results[0];
    if (!activeSeasonResult) return null;

    // Use user-selected topology, or fall back to best single-controller option
    const effectiveTopology = selectedTopology === "separate"
      ? selectedTopology
      : selectedTopology ?? activeSeasonResult.bestOption;

    const option = activeSeasonResult[effectiveTopology];
    return {
      selectedTopology: effectiveTopology,
      appliedTopology: effectiveTopology,
      mismatchPct: option.lossPct,
      combinedDailyWh: option.dailyWh,
      combinedRealWorldW: option.combinedPower,
      originalDailyWh: activeSeasonResult.separate.dailyWh,
      originalRealWorldW: activeSeasonResult.separate.combinedPower,
    };
  }, [activeArrays, activeSeason, lat, psh, selectedTopology]);

  // Apply topology mismatch to the total derating when applicable
  const totalDeratingWithMismatch = useMemo(() => {
    if (!totalDerating) return null;
    if (!topologyData || activeArrays.length < 2) return totalDerating;

    const mismatchFactor = 1 - topologyData.mismatchPct / 100;
    return {
      ...totalDerating,
      realWorldW: Math.round(topologyData.combinedRealWorldW),
      dailyGenWh: Math.round(topologyData.combinedDailyWh),
    };
  }, [totalDerating, topologyData, activeArrays.length]);

  const currentDerating =
    activeTab === "total"
      ? totalDeratingWithMismatch
      : arrayDeratings.find((d) => d.array.id === activeTab) ?? totalDerating;

  if (!currentDerating || activeArrays.length === 0) return null;

  const tabs = [
    { id: "total", label: "Total", count: activeArrays.length },
    ...arrayDeratings.map((d) => ({
      id: d.array.id,
      label: d.array.name || `Array ${d.array.id.slice(-4)}`,
      count: d.array.qty,
    })),
  ];

  const d = currentDerating;
  const isTotal = activeTab === "total";

  // Split breakdown into panel-level and system-level rows
  const allLossRows = d.breakdown
    .filter((b) => ["tilt", "azimuth", "shade", "temperature", "soil", "age", "mppt", "inverter", "battery", "fixed"].some((prefix) =>
      b.label.toLowerCase().startsWith(prefix),
    ))
    .map((b) => ({
      label: b.label,
      pct: b.val,
      color: b.color,
      note: b.note,
    }));

  const panelRowPrefixes = ["tilt", "azimuth", "shade", "temperature", "soil", "age", "fixed"];
  const systemRowPrefixes = ["inverter", "mppt", "battery"];
  const panelRows = allLossRows.filter((r) => panelRowPrefixes.some((p) => r.label.toLowerCase().startsWith(p)));
  const systemRows = allLossRows.filter((r) => systemRowPrefixes.some((p) => r.label.toLowerCase().startsWith(p)));

  const maxLossPct = Math.max(...allLossRows.map((r) => r.pct), 1);

  const handleArrayTabClick = (tabId: string) => {
    if (tabId === "total") {
      setActiveTab("total");
      return;
    }
    setActiveTab(tabId);
    onNavigateToArray?.(tabId);
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden w-full"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{
          borderColor: "var(--color-surface-border)",
          background: cfg.bgVar,
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
          >
            <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              Solar Reality
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {isTotal
                ? `${activeArrays.length} array${activeArrays.length !== 1 ? "s" : ""}`
                : `${d.mountLabel}`}{" "}
              · {cfg.label} · {d.ambientC}°C ambient
              {isTotal && topologyData && topologyData.mismatchPct > 0 && (
                <span
                  className="ml-1.5 text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-card))",
                    color: "var(--color-warning)",
                  }}
                >
                  <i className="ri-links-line mr-0.5" />
                  {topologyData.appliedTopology === "parallel" ? "Parallel" : "Series"}
                  {" "}· {topologyData.mismatchPct.toFixed(1)}% mismatch
                </span>
              )}
            </p>
          </div>
        </div>
        <button
          onClick={() => onTabChange("components")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-ink-faint)" }}
        >
          Configure →
        </button>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3">
        <div
          className="flex items-center gap-1 p-1 rounded-xl"
          style={{ background: "var(--color-surface-muted)" }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleArrayTabClick(tab.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer flex-1 justify-center whitespace-nowrap transition-all"
              style={{
                background: activeTab === tab.id ? "var(--color-card)" : "transparent",
                color: activeTab === tab.id ? "var(--color-ink)" : "var(--color-ink-muted)",
                boxShadow: activeTab === tab.id ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
              }}
            >
              {tab.id !== "total" && (
                <span
                  className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black"
                  style={{ background: "var(--color-build)", color: "#fff" }}
                >
                  {tab.count}
                </span>
              )}
              <span className="truncate">{tab.label}</span>
              {tab.id !== "total" && (
                <i
                  className="ri-external-link-line text-[7px] ml-0.5"
                  style={{ color: "var(--color-ink-faint)" }}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-3 w-full">
        {/* Nameplate vs real-world vs daily gen */}
        <div className="grid grid-cols-3 gap-2 w-full">
          <div
            className="p-2.5 rounded-xl border text-center min-w-0"
            style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
          >
            <FlashHighlight value={d.nameplateW} flashColor="var(--color-build)">
              <AnimatedNumber
                value={d.nameplateW}
                formatter={animatedWattsFormatter}
                className="text-base font-black"
                style={{ color: "var(--color-ink-muted)" }}
              />
            </FlashHighlight>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Nameplate
            </p>
          </div>
          <div
            className="p-2.5 rounded-xl border text-center min-w-0"
            style={{
              background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-build) 20%, transparent)",
            }}
          >
            <FlashHighlight value={d.realWorldW} flashColor="var(--color-build)">
              <AnimatedNumber
                value={d.realWorldW}
                formatter={animatedWattsFormatter}
                className="text-base font-black"
                style={{ color: "var(--color-build)" }}
              />
            </FlashHighlight>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Real-world
            </p>
          </div>
          <div
            className="p-2.5 rounded-xl border text-center min-w-0"
            style={{
              background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)",
            }}
          >
            <FlashHighlight value={d.dailyGenWh} flashColor="var(--color-success)">
              <AnimatedNumber
                value={d.dailyGenWh}
                formatter={animatedWhFormatter}
                className="text-base font-black"
                style={{ color: "var(--color-success)" }}
              />
            </FlashHighlight>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Daily gen
            </p>
          </div>
        </div>

        {/* Loss breakdown — all factors */}
        <div className="space-y-1.5 w-full">
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
            Derating factors — {cfg.label}
          </p>
          {allLossRows.map((row) => (
            <div key={row.label} className="flex items-center gap-2 w-full">
              <span
                className="text-[9px] font-semibold w-28 flex-shrink-0"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {row.label}
              </span>
              <div
                className="flex-1 h-1.5 rounded-full overflow-hidden"
                style={{ background: "var(--color-surface-border)" }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min((row.pct / Math.max(maxLossPct, 1)) * 100, 100)}%`,
                    background: row.color,
                    transition: "width 700ms cubic-bezier(0.4,0,0.2,1)",
                  }}
                />
              </div>
              <span className="text-[9px] font-bold w-6 text-right flex-shrink-0" style={{ color: row.color }}>
                {row.pct}%
              </span>
              <span className="text-[8px] w-36 flex-shrink-0 hidden sm:block truncate" style={{ color: "var(--color-ink-faint)" }}>
                {row.note}
              </span>
            </div>
          ))}
          <div
            className="flex items-center justify-between pt-1.5 border-t w-full"
            style={{ borderColor: "var(--color-surface-border)" }}
          >
            <span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>
              Panel total loss
            </span>
            <span
              className="text-[10px] font-black"
              style={{
                color:
                  d.panelTotalLossPct > 30
                    ? "var(--color-danger)"
                    : d.panelTotalLossPct > 18
                      ? "var(--color-warning)"
                      : "var(--color-success)",
              }}
            >
              {d.panelTotalLossPct}% → {d.panelRetainedPct}% retained
            </span>
          </div>
          {/* System-level losses summary */}
          {systemRows.length > 0 && (
            <>
              <p className="text-[8px] font-bold uppercase tracking-wider pt-2" style={{ color: "var(--color-ink-faint)" }}>
                System losses (DC output unaffected)
              </p>
              {systemRows.map((row) => (
                <div key={row.label} className="flex items-center gap-2 w-full">
                  <span className="text-[9px] font-semibold w-36 flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>
                    {row.label}
                  </span>
                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--color-surface-border)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min((row.pct / Math.max(maxLossPct, 1)) * 100, 100)}%`,
                        background: row.color,
                        transition: "width 700ms cubic-bezier(0.4,0,0.2,1)",
                      }}
                    />
                  </div>
                  <span className="text-[9px] font-bold w-6 text-right flex-shrink-0" style={{ color: row.color }}>{row.pct}%</span>
                  <span className="text-[8px] w-48 flex-shrink-0 hidden sm:block truncate" style={{ color: "var(--color-ink-faint)" }}>
                    {row.note}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Per-array mini-list in Total mode — clicking navigates to components */}
        {isTotal && arrayDeratings.length > 1 && (
          <div className="space-y-1.5 w-full">
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Per-array breakdown
            </p>
            {arrayDeratings.map((arr) => (
              <button
                key={arr.array.id}
                onClick={() => handleArrayTabClick(arr.array.id)}
                className="w-full flex items-center gap-2 p-2 rounded-lg border text-left cursor-pointer transition-all hover:opacity-80"
                style={{
                  background: "var(--color-surface-subtle)",
                  borderColor: "var(--color-surface-border)",
                }}
              >
                <span
                  className="text-[10px] font-bold w-24 flex-shrink-0 truncate"
                  style={{ color: "var(--color-ink)" }}
                >
                  {arr.array.name}
                </span>
                <div
                  className="flex-1 h-1.5 rounded-full overflow-hidden"
                  style={{ background: "var(--color-surface-border)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${arr.panelRetainedPct}%`,
                      background:
                        arr.panelRetainedPct >= 70
                          ? "var(--color-success)"
                          : arr.panelRetainedPct >= 50
                            ? "var(--color-warning)"
                            : "var(--color-danger)",
                      transition: "width 700ms cubic-bezier(0.4,0,0.2,1)",
                    }}
                  />
                </div>
                <span
                  className="text-[9px] font-bold w-12 text-right flex-shrink-0"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  {arr.panelRetainedPct}%
                </span>
                <span
                  className="text-[8px] w-16 text-right flex-shrink-0 hidden sm:block"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  {arr.realWorldW}W
                </span>
                <i
                  className="ri-external-link-line text-[8px] flex-shrink-0"
                  style={{ color: "var(--color-ink-faint)" }}
                />
              </button>
            ))}
          </div>
        )}

        {/* Tilt / mount advice */}
        {(() => {
          const mountInfo = MOUNT_LABELS[d.array.mountType ?? "standoff-brackets"] ?? MOUNT_LABELS["standoff-brackets"];
          const isPortable = mountInfo.portableNote === "portable";
          const isWindscreen = mountInfo.portableNote === "windscreen";
          const isWallMounted = d.array.mountType === "wall-mounted";
          let tiltAdvice: string | null = null;
          if (isPortable) {
            tiltAdvice =
              "Portable panels: tilt to match your latitude for best results. Optimal angle changes with the sun — adjust at camp.";
          } else if (isWindscreen) {
            tiltAdvice =
              "Windscreen-mounted panels are at a steep angle — great for winter low-angle sun but lose efficiency in summer.";
          } else if (isWallMounted) {
            tiltAdvice =
              "Wall-mounted panels work well in winter when sun is lower on the horizon. Summer output will be reduced.";
          } else if (!d.canTilt && d.totalLossPct > 25) {
            tiltAdvice =
              "Fixed flat roof panels lose significant output vs a tilted setup. A portable ground panel can bridge the gap.";
          }
          return tiltAdvice ? (
            <div
              className="flex items-start gap-2 p-3 rounded-xl border w-full"
              style={{
                background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))",
                borderColor: "color-mix(in srgb, var(--color-build) 20%, var(--color-surface-border))",
              }}
            >
              <i
                className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5"
                style={{ color: "var(--color-build)" }}
              />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {tiltAdvice}
              </p>
            </div>
          ) : null;
        })()}
      </div>
    </div>
  );
}