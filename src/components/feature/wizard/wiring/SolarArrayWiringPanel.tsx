import { useMemo, useState, useEffect } from "react";
import {
  type AtomicSolarArray,
  type AtomicChargeController,
} from "@/lib/atomicComponents";
import {
  SEASONS,
  SEASON_LABELS,
  SEASON_ICONS,
  SEASON_COLORS,
  type Season,
} from "@/pages/rig-hub/loads/data";
import {
  computeMultiArrayTopology,
  type SeasonalTopologyResult,
  type TopologyOption,
} from "@/lib/solarEngine";

/* ── Types ──────────────────────────────────────────────────────────── */

interface ArraySpec {
  id: string;
  name: string;
  label: string;
  vmp: number;
  imp: number;
  voc: number;
  isc: number;
  pmax: number;
  seriesCount: number;
  parallelCount: number;
  wattagePerPanel: number;
  qty: number;
  brand: string;
  model: string;
  mountType?: string;
  panelTechnology?: string;
}

interface Props {
  solarArrays: AtomicSolarArray[];
  chargeControllers: AtomicChargeController[];
  systemVoltage: number;
  selectedTopology?: "parallel" | "series" | "separate" | null;
  onTopologySelect?: (topology: "parallel" | "series" | "separate") => void;
  /** User's travelling seasons — only these seasons are shown in tabs */
  selectedSeasons?: string[];
  /** Location latitude for ambient temp estimation */
  locationLat?: number | null;
  /** Base peak sun hours for the location (optional) */
  avgSunHours?: number | null;
}

/* ── Component ──────────────────────────────────────────────────────── */

export default function SolarArrayWiringPanel({
  solarArrays,
  chargeControllers,
  systemVoltage,
  selectedTopology,
  onTopologySelect,
  selectedSeasons = [],
  locationLat,
  avgSunHours,
}: Props) {
  const [expanded, setExpanded] = useState(true);

  // Determine which seasons to show in the tabs
  const displaySeasons = useMemo<Season[]>(() => {
    if (selectedSeasons.length > 0) {
      return selectedSeasons.filter((s) =>
        SEASONS.includes(s as Season)
      ) as Season[];
    }
    return ["summer"] as Season[];
  }, [selectedSeasons]);

  // Active season tab — initialise from selectedSeasons, then sync when it changes
  const [activeSeason, setActiveSeason] = useState<Season>(
    () => selectedSeasons.filter((s) => SEASONS.includes(s as Season))[0] as Season ?? "summer"
  );

  // Keep activeSeason in sync with selectedSeasons whenever the prop changes
  useEffect(() => {
    const valid = selectedSeasons.filter((s) => SEASONS.includes(s as Season)) as Season[];
    if (valid.length > 0) {
      setActiveSeason((prev) => (valid.includes(prev) ? prev : valid[0]));
    }
  }, [selectedSeasons]);

  // Convert arrays to flat specs for display
  const arraySpecs = useMemo<ArraySpec[]>(() => {
    return solarArrays.map((arr) => {
      const vmp = (arr.vmp ?? 0) * arr.seriesCount;
      const imp = (arr.imp ?? 0) * arr.parallelCount;
      const voc = (arr.voc ?? 0) * arr.seriesCount;
      const isc = (arr.isc ?? 0) * arr.parallelCount;
      const pmax = vmp * imp;
      const name = arr.name || `${arr.brand} ${arr.model}`;
      return {
        id: arr.id,
        name,
        label: `${name} \u2014 ${arr.seriesCount}S \u00d7 ${arr.parallelCount}P \u00d7 ${arr.brand} ${arr.model}`,
        vmp,
        imp,
        voc,
        isc,
        pmax,
        seriesCount: arr.seriesCount,
        parallelCount: arr.parallelCount,
        wattagePerPanel: arr.wattsPerPanel,
        qty: arr.qty,
        brand: arr.brand,
        model: arr.model,
        mountType: arr.mountType,
        panelTechnology: arr.panelTechnology ?? "perc",
      };
    });
  }, [solarArrays]);

  // Find the lowest MPPT max PV voltage for cold Voc safety
  const mpptMaxPvVoltage = useMemo(() => {
    const limits = chargeControllers
      .map((c) => c.maxPvVoltage)
      .filter((v): v is number => v != null && v > 0);
    if (limits.length === 0) return 150;
    return Math.min(...limits);
  }, [chargeControllers]);

  const hasEnoughArrays = solarArrays.length >= 2;
  const a = hasEnoughArrays ? arraySpecs[0] : null;
  const b = hasEnoughArrays ? arraySpecs[1] : null;

  // Use the shared engine for all topology calculations
  const topologyResults = useMemo(() => {
    if (!a || !b) return [] as SeasonalTopologyResult[];
    return computeMultiArrayTopology(
      {
        stcVmp: a.vmp,
        stcImp: a.imp,
        stcPmax: a.pmax,
        stcVoc: a.voc,
        panelTechnology: a.panelTechnology as import("@/lib/solarEngine").PanelTechnology,
        mountType: a.mountType,
      },
      {
        stcVmp: b.vmp,
        stcImp: b.imp,
        stcPmax: b.pmax,
        stcVoc: b.voc,
        panelTechnology: b.panelTechnology as import("@/lib/solarEngine").PanelTechnology,
        mountType: b.mountType,
      },
      locationLat ?? null,
      displaySeasons,
      avgSunHours ?? null,
    );
  }, [a, b, locationLat, displaySeasons, avgSunHours]);

  // Get the active season result
  const activeResult = topologyResults.find((r) => r.season === activeSeason) ?? topologyResults[0];

  // Build options for the active season
  const allOptions = useMemo(() => {
    if (!activeResult) return [];
    return [
      activeResult.parallel,
      activeResult.series,
      activeResult.separate,
    ];
  }, [activeResult]);

  // Determine best option for active season
  const bestOption = useMemo(() => {
    const viable = allOptions.filter((o) => {
      if (o.type === "series") {
        const combinedVoc = a.voc + b.voc;
        const coldVoc = combinedVoc * 1.2;
        if (coldVoc > mpptMaxPvVoltage) return false;
      }
      return true;
    });
    if (viable.length === 0) return activeResult?.parallel;
    return viable.reduce((best, opt) => (opt.lossPct < best.lossPct ? opt : best));
  }, [allOptions, a.voc, b.voc, mpptMaxPvVoltage, activeResult]);

  // Has portable array?
  const hasPortable = solarArrays.some((arr) => {
    const name = (arr.name ?? "").toLowerCase();
    const model = (arr.model ?? "").toLowerCase();
    return (
      name.includes("portable") ||
      name.includes("blanket") ||
      name.includes("folding") ||
      name.includes("briefcase") ||
      model.includes("portable") ||
      model.includes("blanket") ||
      arr.mountType === "portable-ground"
    );
  });

  const separateThreshold = hasPortable ? 15 : 10;
  const singleControllerLoss = Math.min(
    activeResult?.parallel.lossPct ?? 0,
    activeResult?.series.lossPct ?? 0,
  );
  const preferredSingleOption =
    (activeResult?.parallel.lossPct ?? 0) <= (activeResult?.series.lossPct ?? 0)
      ? "parallel"
      : "series";

  // Build recommendation text
  const recommendationText = useMemo(() => {
    if (!activeResult) return "";
    const par = activeResult.parallel;
    const ser = activeResult.series;
    const sep = activeResult.separate;
    const bestSingle = preferredSingleOption === "parallel" ? par : ser;
    const bestSingleLabel = preferredSingleOption === "parallel" ? "Parallel" : "Series";
    const dailyWhLost = Math.round(sep.dailyWh - bestSingle.dailyWh);

    if (singleControllerLoss > separateThreshold) {
      return hasPortable
        ? `${bestSingleLabel} on one controller loses ${singleControllerLoss.toFixed(1)}% (${dailyWhLost}Wh/day). Since one array is portable, separate controllers would eliminate this mismatch.`
        : `${bestSingleLabel} on one controller loses ${singleControllerLoss.toFixed(1)}% (${dailyWhLost}Wh/day). Two separate controllers would recover this but cost more.`;
    }
    return `${bestSingleLabel} is the better single-controller option \u2014 only ${bestSingle.lossPct.toFixed(1)}% loss (${dailyWhLost}Wh/day). ${preferredSingleOption === "parallel" ? "Vmp" : "Imp"} values are close enough for one controller.`;
  }, [activeResult, preferredSingleOption, singleControllerLoss, hasPortable, separateThreshold]);

  const hasVmpMismatch =
    Math.abs(a.vmp - b.vmp) / Math.min(a.vmp, b.vmp) > 0.05;
  const hasImpMismatch =
    Math.abs(a.imp - b.imp) / Math.min(a.imp, b.imp) > 0.10;

  const OPTION_COLORS = {
    parallel: "#6b8e5a",
    series: "#c8860a",
    separate: "#5a7a96",
  };

  // Derated values for the active season
  const activeDerated = useMemo(() => {
    if (!activeResult) return null;
    return {
      a: {
        vmp: activeResult.aVmp,
        imp: activeResult.aImp,
        pmax: activeResult.aPmax,
      },
      b: {
        vmp: activeResult.bVmp,
        imp: activeResult.bImp,
        pmax: activeResult.bPmax,
      },
    };
  }, [activeResult]);

  if (!hasEnoughArrays || !a || !b) return null;

  return (
    <div
      className="mt-3 mb-4 rounded-2xl overflow-hidden"
      style={{
        background:
          "color-mix(in srgb, var(--color-build) 4%, var(--color-card))",
        border:
          "1px solid color-mix(in srgb, var(--color-build) 18%, var(--color-border))",
      }}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-all"
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{
            background:
              "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))",
          }}
        >
          <i className="ri-plug-line text-sm" style={{ color: "var(--color-build)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Solar Array Wiring
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {solarArrays.length} arrays
            {selectedTopology ? (
              <span>
                {" "}
                <span
                  style={{
                    color:
                      OPTION_COLORS[selectedTopology] ?? "var(--color-build)",
                  }}
                >
                  {selectedTopology === "parallel"
                    ? "Parallel on 1 controller"
                    : selectedTopology === "series"
                      ? "Series on 1 controller"
                      : "Separate controllers"}
                </span>
              </span>
            ) : singleControllerLoss > separateThreshold ? (
              " \u00b7 separate controllers recommended"
            ) : (
              ` \u00b7 Best: ${bestOption?.type ?? "parallel"} \u00b7 ${bestOption?.lossPct.toFixed(1) ?? "0"}% loss`
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {selectedTopology && (
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{
                background: `color-mix(in srgb, ${OPTION_COLORS[selectedTopology] ?? "var(--color-build)"} 12%, var(--color-surface))`,
                color: OPTION_COLORS[selectedTopology] ?? "var(--color-build)",
              }}
            >
              <i className="ri-check-line mr-0.5" />
              Selected
            </span>
          )}
          {!selectedTopology && singleControllerLoss > separateThreshold && (
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{
                background:
                  "color-mix(in srgb, #5a7a96 12%, var(--color-surface))",
                color: "#5a7a96",
              }}
            >
              <i className="ri-alert-line mr-0.5" />
              {hasPortable
                ? "consider 2 controllers"
                : "2 controllers recommended"}
            </span>
          )}
          <i
            className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </div>
      </button>

      {expanded && (
        <div
          className="px-4 pb-4 space-y-4"
          style={{
            borderTop:
              "1px solid color-mix(in srgb, var(--color-build) 12%, var(--color-border))",
          }}
        >
          {/* ── Season nav bar (all 4 seasons, unselected greyed out) ── */}
          <div
            className="flex items-center gap-1 p-1 rounded-xl"
            style={{
              background: "var(--color-surface-muted)",
              border: "1px solid var(--color-border)",
            }}
          >
            {SEASONS.map((season) => {
              const isActive = season === activeSeason;
              const isSelected = displaySeasons.includes(season);
              const c = isSelected ? SEASON_COLORS[season] : "var(--color-ink-faint)";
              return (
                <button
                  key={season}
                  onClick={() => isSelected && setActiveSeason(season)}
                  disabled={!isSelected}
                  className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 transition-all"
                  style={{
                    background: isActive && isSelected ? "var(--color-card)" : "transparent",
                    color: isSelected ? c : "var(--color-ink-faint)",
                    border: isActive && isSelected
                      ? "1px solid var(--color-border)"
                      : "1px solid transparent",
                    opacity: isSelected ? 1 : 0.45,
                    cursor: isSelected ? "pointer" : "not-allowed",
                  }}
                >
                  {isSelected ? (
                    <i className={`${SEASON_ICONS[season]} text-[10px]`} />
                  ) : (
                    <i className="ri-lock-line text-[9px]" />
                  )}
                  {SEASON_LABELS[season]}
                </button>
              );
            })}
          </div>

          {/* Derating notice */}
          <div
            className="px-3 py-2 rounded-lg flex items-start gap-2"
            style={{
              background: "color-mix(in srgb, var(--color-build) 6%, var(--color-card))",
              border: "1px solid color-mix(in srgb, var(--color-build) 20%, var(--color-border))",
            }}
          >
            <i className="ri-information-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-build)" }} />
            <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
              Showing data with seasonal derating values applied. Temperature, heat rise, and PSH are adjusted for <strong style={{ color: "var(--color-ink)" }}>{SEASON_LABELS[activeSeason]}</strong> ({activeResult?.psh.toFixed(1)}h PSH, {activeResult?.ambientC}°C ambient).
            </p>
          </div>

          {/* Array spec comparison table — seasonally derated */}
          <div
            className="rounded-xl overflow-hidden border"
            style={{ borderColor: "var(--color-border)" }}
          >
            <div
              className="px-3 py-2 flex items-center gap-2"
              style={{
                background: "var(--color-surface-alt)",
                borderBottom: "1px solid var(--color-border)",
              }}
            >
              <i className="ri-table-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Your arrays
              </span>
              <span className="text-[9px] ml-auto" style={{ color: SEASON_COLORS[activeSeason] }}>
                <i className={`${SEASON_ICONS[activeSeason]} mr-0.5`} />
                {SEASON_LABELS[activeSeason]} values
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                    <th className="px-3 py-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>
                      Spec
                    </th>
                    {arraySpecs.map((spec) => {
                      const configStr =
                        spec.seriesCount > 1
                          ? `${spec.seriesCount}S\u00d7${spec.parallelCount}P`
                          : `${spec.parallelCount}P`;
                      return (
                        <th
                          key={spec.id}
                          className="px-3 py-2 font-bold text-right"
                          style={{ color: "var(--color-ink)" }}
                        >
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                              {spec.name}
                            </span>
                            <span
                              className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                              style={{
                                background: "var(--color-surface-muted)",
                                color: "var(--color-ink-faint)",
                              }}
                            >
                              {configStr}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody
                  className="divide-y"
                  style={{ borderColor: "var(--color-border-light)" }}
                >
                  {/* STC row for reference */}
                  <tr>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                      Vmp (STC)
                    </td>
                    {arraySpecs.map((spec) => (
                      <td key={spec.id} className="px-3 py-2 text-right font-mono whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                        {spec.vmp.toFixed(1)}
                        <span className="ml-0.5 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>V</span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                      Imp (STC)
                    </td>
                    {arraySpecs.map((spec) => (
                      <td key={spec.id} className="px-3 py-2 text-right font-mono whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                        {spec.imp.toFixed(1)}
                        <span className="ml-0.5 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>A</span>
                      </td>
                    ))}
                  </tr>
                  {/* Seasonally derated row */}
                  <tr style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-card))" }}>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: "var(--color-build)" }}>
                      Vmp (derated)
                    </td>
                    {arraySpecs.map((spec, idx) => {
                      const deratedVmp = idx === 0 ? activeDerated?.a.vmp : activeDerated?.b.vmp;
                      const isMismatch = hasVmpMismatch;
                      return (
                        <td
                          key={spec.id}
                          className="px-3 py-2 text-right font-mono font-bold whitespace-nowrap"
                          style={{
                            color: "var(--color-ink)",
                            background: isMismatch
                              ? "color-mix(in srgb, #c8860a 8%, var(--color-card))"
                              : undefined,
                          }}
                        >
                          {deratedVmp?.toFixed(1) ?? "--"}
                          <span className="ml-0.5 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>V</span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-card))" }}>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: "var(--color-build)" }}>
                      Imp (derated)
                    </td>
                    {arraySpecs.map((spec, idx) => {
                      const deratedImp = idx === 0 ? activeDerated?.a.imp : activeDerated?.b.imp;
                      const isMismatch = hasImpMismatch;
                      return (
                        <td
                          key={spec.id}
                          className="px-3 py-2 text-right font-mono font-bold whitespace-nowrap"
                          style={{
                            color: "var(--color-ink)",
                            background: isMismatch
                              ? "color-mix(in srgb, #c8860a 8%, var(--color-card))"
                              : undefined,
                          }}
                        >
                          {deratedImp?.toFixed(1) ?? "--"}
                          <span className="ml-0.5 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>A</span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-card))" }}>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: "var(--color-build)" }}>
                      Pmax (derated)
                    </td>
                    {arraySpecs.map((spec, idx) => {
                      const deratedPmax = idx === 0 ? activeDerated?.a.pmax : activeDerated?.b.pmax;
                      return (
                        <td key={spec.id} className="px-3 py-2 text-right font-mono font-bold whitespace-nowrap" style={{ color: "var(--color-ink)" }}>
                          {Math.round(deratedPmax ?? 0)}
                          <span className="ml-0.5 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>W</span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr style={{ background: "var(--color-surface-alt)" }}>
                    <td className="px-3 py-2 font-bold" style={{ color: "var(--color-ink)" }}>
                      Combined ideal
                    </td>
                    <td
                      colSpan={arraySpecs.length}
                      className="px-3 py-2 text-right font-mono font-bold"
                      style={{ color: "var(--color-build)" }}
                    >
                      {Math.round(activeResult?.separate.dailyWh ?? 0)}Wh/day
                      <span className="ml-1 text-[9px] font-normal" style={{ color: "var(--color-ink-faint)" }}>
                        (separate controllers)
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Connection options — season-aware */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-git-branch-line text-xs" style={{ color: "var(--color-build)" }} />
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Connection options
              </p>
              <span className="text-[9px] ml-auto" style={{ color: SEASON_COLORS[activeSeason] }}>
                <i className={`${SEASON_ICONS[activeSeason]} mr-0.5`} />
                {SEASON_LABELS[activeSeason]}
              </span>
              {onTopologySelect && (
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-cursor-line mr-0.5" />
                  Click to select
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2">
              {allOptions.map((opt) => {
                const color = OPTION_COLORS[opt.type];
                const isDisabled =
                  opt.type === "series" &&
                  a.voc + b.voc > 0 &&
                  (a.voc + b.voc) * 1.2 > mpptMaxPvVoltage;
                const isSelected = selectedTopology === opt.type;
                const isSelectable =
                  onTopologySelect && !isDisabled && opt.type !== "separate";
                return (
                  <div
                    key={opt.type}
                    className={isSelectable ? "cursor-pointer" : ""}
                    onClick={() => {
                      if (isSelectable) {
                        onTopologySelect(opt.type);
                      }
                    }}
                  >
                    <div
                      className="rounded-xl border overflow-hidden transition-all"
                      style={{
                        borderColor: isSelected
                          ? color
                          : opt === bestOption && !selectedTopology
                            ? color
                            : "var(--color-border)",
                        borderWidth:
                          isSelected ? 2 : opt === bestOption && !selectedTopology ? 2 : 1,
                        opacity: isDisabled ? 0.5 : 1,
                        background: isSelected
                          ? `color-mix(in srgb, ${color} 8%, var(--color-card))`
                          : opt === bestOption && !selectedTopology
                            ? `color-mix(in srgb, ${color} 5%, var(--color-card))`
                            : "var(--color-surface-alt)",
                      }}
                    >
                      <div className="flex items-start gap-3 px-4 py-3">
                        {/* Radio button only for parallel and series */}
                        {onTopologySelect && opt.type !== "separate" && (
                          <div className="flex-shrink-0 mt-0.5">
                            <div
                              className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
                              style={{
                                borderColor: isSelected ? color : "var(--color-ink-faint)",
                                background: isSelected ? color : "transparent",
                              }}
                            >
                              {isSelected && (
                                <div className="w-2 h-2 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                        )}
                        {/* Icon for separate or when not selecting */}
                        {(opt.type === "separate" || !onTopologySelect) && (
                          <div
                            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                            style={{
                              background: `color-mix(in srgb, ${color} 12%, var(--color-surface))`,
                            }}
                          >
                            <i
                              className={
                                opt.type === "parallel"
                                  ? "ri-links-line"
                                  : opt.type === "series"
                                    ? "ri-arrow-right-double-line"
                                    : "ri-split-cells-horizontal"
                              }
                              style={{ color, fontSize: 16 }}
                            />
                          </div>
                        )}
                        {/* Extra icon when selecting parallel/series */}
                        {onTopologySelect && opt.type !== "separate" && (
                          <div
                            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                            style={{
                              background: `color-mix(in srgb, ${color} 12%, var(--color-surface))`,
                            }}
                          >
                            <i
                              className={
                                opt.type === "parallel"
                                  ? "ri-links-line"
                                  : "ri-arrow-right-double-line"
                              }
                              style={{ color, fontSize: 14 }}
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                              {opt.type === "separate"
                                ? "Separate controllers (reference)"
                                : opt.type === "parallel"
                                  ? "Parallel on 1 controller"
                                  : "Series on 1 controller"}
                            </span>
                            {isSelected && (
                              <span
                                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                                style={{
                                  background: `color-mix(in srgb, ${color} 15%, var(--color-surface))`,
                                  color,
                                }}
                              >
                                <i className="ri-check-line mr-0.5" />
                                Your selection
                              </span>
                            )}
                            {!isSelected && opt === bestOption && !selectedTopology && (
                              <span
                                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                                style={{
                                  background: `color-mix(in srgb, ${color} 15%, var(--color-surface))`,
                                  color,
                                }}
                              >
                                <i className="ri-thumb-up-line mr-0.5" />
                                Best for {SEASON_LABELS[activeSeason]}
                              </span>
                            )}
                            {isDisabled && (
                              <span
                                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                                style={{
                                  background:
                                    "color-mix(in srgb, var(--color-danger) 15%, var(--color-surface))",
                                  color: "var(--color-danger)",
                                }}
                              >
                                <i className="ri-close-circle-line mr-0.5" />
                                Not recommended
                              </span>
                            )}
                            {opt.type === "separate" && (
                              <span
                                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                                style={{
                                  background: "color-mix(in srgb, #5a7a96 12%, var(--color-surface))",
                                  color: "#5a7a96",
                                }}
                              >
                                <i className="ri-information-line mr-0.5" />
                                Not selectable
                              </span>
                            )}
                          </div>
                          {/* Specs */}
                          <div className="grid grid-cols-4 gap-1.5 mb-1.5">
                            <div
                              className="rounded-lg px-2 py-1"
                              style={{ background: "var(--color-surface-muted)" }}
                            >
                              <p className="text-[8px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>
                                Vmp
                              </p>
                              <p className="text-[11px] font-mono font-bold" style={{ color: "var(--color-ink)" }}>
                                {opt.type === "separate"
                                  ? `${activeDerated?.a.vmp.toFixed(1) ?? "--"} / ${activeDerated?.b.vmp.toFixed(1) ?? "--"}`
                                  : `${opt.combinedVmp.toFixed(1)}V`}
                              </p>
                            </div>
                            <div
                              className="rounded-lg px-2 py-1"
                              style={{ background: "var(--color-surface-muted)" }}
                            >
                              <p className="text-[8px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>
                                Imp
                              </p>
                              <p className="text-[11px] font-mono font-bold" style={{ color: "var(--color-ink)" }}>
                                {opt.type === "separate"
                                  ? `${activeDerated?.a.imp.toFixed(1) ?? "--"} / ${activeDerated?.b.imp.toFixed(1) ?? "--"}`
                                  : `${opt.combinedImp.toFixed(1)}A`}
                              </p>
                            </div>
                            <div
                              className="rounded-lg px-2 py-1"
                              style={{ background: "var(--color-surface-muted)" }}
                            >
                              <p className="text-[8px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>
                                Daily
                              </p>
                              <p className="text-[11px] font-mono font-bold" style={{ color: "var(--color-ink)" }}>
                                {Math.round(opt.dailyWh)}Wh
                              </p>
                            </div>
                            <div
                              className="rounded-lg px-2 py-1"
                              style={{
                                background:
                                  opt.lossPct < 1
                                    ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))"
                                    : opt.lossPct < 10
                                      ? "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))"
                                      : "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))",
                              }}
                            >
                              <p className="text-[8px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>
                                Loss
                              </p>
                              <p
                                className="text-[11px] font-mono font-bold"
                                style={{
                                  color:
                                    opt.lossPct < 1
                                      ? "var(--color-success)"
                                      : opt.lossPct < 10
                                        ? "var(--color-warning)"
                                        : "var(--color-danger)",
                                }}
                              >
                                {opt.type === "separate" ? "0.0" : opt.lossPct.toFixed(1)}%
                              </p>
                            </div>
                          </div>
                          {isDisabled && (
                            <div
                              className="rounded-md px-2 py-1 flex items-start gap-1"
                              style={{
                                background:
                                  "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))",
                              }}
                            >
                              <i
                                className="ri-error-warning-line text-[9px] mt-0.5 flex-shrink-0"
                                style={{ color: "var(--color-danger)" }}
                              />
                              <p className="text-[9px]" style={{ color: "var(--color-danger)" }}>
                                Series connects Voc: {(a?.voc ?? 0).toFixed(1)}V + {(b?.voc ?? 0).toFixed(1)}V ={" "}
                                {(a?.voc ?? 0) + (b?.voc ?? 0)}V. Cold morning Voc can hit ~{(((a?.voc ?? 0) + (b?.voc ?? 0)) * 1.2).toFixed(0)}V. Check MPPT max PV voltage.
                              </p>
                            </div>
                          )}
                          {opt.type === "separate" && (
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-information-line mr-0.5" />
                              Each array gets its own MPPT \u2014 zero mismatch, full power. For reference only.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Seasonal comparison strip: best option per selected season ── */}
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {topologyResults.map((result) => {
                const c = SEASON_COLORS[result.season];
                const bestSingle = result.parallel.lossPct <= result.series.lossPct ? result.parallel : result.series;
                const bestType = bestSingle.type;
                const isActive = result.season === activeSeason;
                return (
                  <div
                    key={result.season}
                    className="rounded-lg border px-2.5 py-2 text-center transition-all"
                    style={{
                      background: isActive ? `${c}08` : "var(--color-surface-alt)",
                      borderColor: isActive ? `${c}30` : "var(--color-border)",
                      borderTop: isActive ? `3px solid ${c}` : "3px solid transparent",
                    }}
                  >
                    <div className="flex items-center justify-center gap-1 mb-1.5">
                      <i
                        className={`${SEASON_ICONS[result.season]} text-[10px]`}
                        style={{ color: isActive ? c : "var(--color-ink-faint)" }}
                      />
                      <span className="text-[9px] font-bold" style={{ color: isActive ? c : "var(--color-ink-faint)" }}>
                        {SEASON_LABELS[result.season]}
                      </span>
                    </div>
                    <p className="text-[9px] font-bold" style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                      {bestType === "parallel" ? "Parallel" : "Series"}
                    </p>
                    <p className="text-[11px] font-mono font-bold" style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                      {bestSingle.lossPct.toFixed(1)}% loss
                    </p>
                    <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                      {Math.round(bestSingle.dailyWh)}Wh/day
                    </p>
                    <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                      {result.psh.toFixed(1)}h PSH
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Topology selection info banner */}
            {onTopologySelect && (
              <div
                className="mt-2 px-3 py-2 rounded-lg flex items-start gap-2"
                style={{
                  background: "var(--color-surface-alt)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <i className="ri-information-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                  Select <strong>Parallel</strong> or <strong>Series</strong> to wire these arrays onto one controller. Separate controllers is shown as a reference only.
                </p>
              </div>
            )}
          </div>

          {/* Recommendation footer */}
          <div
            className="rounded-xl p-3 flex items-start gap-3"
            style={{
              background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-build) 20%, var(--color-border))",
            }}
          >
            <div
              className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background: `color-mix(in srgb, ${OPTION_COLORS[bestOption?.type ?? "parallel"]} 12%, var(--color-surface))`,
              }}
            >
              <i className="ri-lightbulb-line text-sm" style={{ color: OPTION_COLORS[bestOption?.type ?? "parallel"] }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                Recommendation{" "}
                <span className="font-normal text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  ({SEASON_LABELS[activeSeason]})
                </span>
              </p>
              <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {recommendationText}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span
                  className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))",
                    color: "var(--color-build)",
                  }}
                >
                  <i className="ri-thumb-up-line mr-0.5" />
                  {preferredSingleOption === "parallel"
                    ? `Parallel preferred \u2014 lower loss (${activeResult?.parallel.lossPct.toFixed(1)}% vs ${activeResult?.series.lossPct.toFixed(1)}%)`
                    : `Series preferred \u2014 lower loss (${activeResult?.series.lossPct.toFixed(1)}% vs ${activeResult?.parallel.lossPct.toFixed(1)}%)`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}