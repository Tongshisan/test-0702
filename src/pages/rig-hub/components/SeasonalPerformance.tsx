import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import { useSeasonalProfile, type SeasonMode } from "@/hooks/useSeasonalProfile";
import { computeArrayDerating } from "@/lib/solarEngine";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";

// ── All season colors reference the CSS palette tokens — no hardcoding ──
const SEASON_COLORS: Record<string, { barVar: string; bgVar: string; textVar: string; borderVar: string; topBorderVar: string }> = {
  spring: {
    barVar: "var(--color-season-spring)",
    bgVar: "var(--color-season-spring-10)",
    textVar: "var(--color-season-spring)",
    borderVar: "var(--color-season-spring-20)",
    topBorderVar: "var(--color-season-spring)",
  },
  summer: {
    barVar: "var(--color-season-summer)",
    bgVar: "var(--color-season-summer-10)",
    textVar: "var(--color-season-summer)",
    borderVar: "var(--color-season-summer-20)",
    topBorderVar: "var(--color-season-summer)",
  },
  autumn: {
    barVar: "var(--color-season-autumn)",
    bgVar: "var(--color-season-autumn-10)",
    textVar: "var(--color-season-autumn)",
    borderVar: "var(--color-season-autumn-20)",
    topBorderVar: "var(--color-season-autumn)",
  },
  winter: {
    barVar: "var(--color-season-winter)",
    bgVar: "var(--color-season-winter-10)",
    textVar: "var(--color-season-winter)",
    borderVar: "var(--color-season-winter-20)",
    topBorderVar: "var(--color-season-winter)",
  },
};

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  /** Pass the precomputed daily Wh from RigContextTab (already fetched from Supabase) */
  dailyWh?: number;
  /** Optional loadProfile for per-season demand calculation */
  loadProfile?: import("@/pages/rig-hub/loads/data").SavedLoadProfile | null;
  onLoadingChange?: (loading: boolean) => void;
  /** When true, shows a shimmer overlay instead of letting numbers flicker during location transitions */
  isRecalculating?: boolean;
  /** Per-season demand map (panel-level, includes parasiticWh) — from page.tsx via RigContextTab */
  seasonalDemandMap?: Record<string, number>;
  /** Per-season trip types from the wizard (e.g. { winter: "fulltime", summer: "weekend" }) */
  seasonDurations?: Record<string, string> | null;
}

type Season = "spring" | "summer" | "autumn" | "winter";
// Always Summer → Autumn → Winter → Spring
const SEASON_ORDER: Season[] = ["summer", "autumn", "winter", "spring"];

function fmtAutonomy(days: number): string {
  if (!isFinite(days) || days > 999) return "∞";
  return `${days.toFixed(1)}d`;
}

function getCoverageLabel(coverage: number): { label: string; color: string; isFull: boolean; isPartial: boolean } {
  if (coverage >= 100) return { label: "Fully covered", color: "var(--color-success)", isFull: true, isPartial: false };
  if (coverage >= 70) return { label: "Partially covered", color: "var(--color-warning)", isFull: false, isPartial: true };
  return { label: "Under-covered", color: "var(--color-danger)", isFull: false, isPartial: false };
}

export default function SeasonalPerformance({ system, locationProfile, dailyWh: externalDailyWh, loadProfile, onLoadingChange, isRecalculating = false, seasonalDemandMap: seasonalDemandMapProp, seasonDurations = null }: Props) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"single" | "compare">("single");
  const [transitioning, setTransitioning] = useState(false);

  // Real ERA5 4-season profile with atomic inventory for tilt/azimuth
  const atomicInventory = useMemo(
    () => (system.atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined) ?? null,
    [system.atomicInventory],
  );
  const primaryArray = atomicInventory?.solarArrays?.[0];
  const tilt = primaryArray?.tiltAngle ?? locationProfile?.tilt ?? null;
  const azimuth = primaryArray?.azimuth ?? (typeof locationProfile?.roofDirection === "number" ? locationProfile.roofDirection : null);

  const seasonal = useSeasonalProfile(
    system.id,
    locationProfile?.lat ?? null,
    locationProfile?.lon ?? null,
    tilt,
    azimuth,
    atomicInventory,
  );

  // Bubble loading state up to parent
  useEffect(() => {
    onLoadingChange?.(seasonal.loading);
  }, [seasonal.loading, onLoadingChange]);

  // Derive rig physics from system hardware — with chemistry-specific DoD
  const rigPhysics = useMemo(() => {
    const totalSolarW = systemTotalSolarW(system);
    const totalAh = systemTotalBatteryAh(system);
    const batteryWh = totalAh * system.voltage;
    // Chemistry-specific DoD (matches Overview + Context tabs)
    const dodPct = (() => {
      const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
      if (ai?.batteries?.length) {
        const chem = (ai.batteries[0].chemistry ?? "lifepo4").toLowerCase();
        return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      }
      const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
      if (bat) {
        const chem = ((bat.chemistry as string) ?? "lifepo4").toLowerCase();
        return chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      }
      return 95;
    })();
    const usableWh = batteryWh * dodPct / 100;
    // Use the prop if available (already fetched from Supabase by parent), else 0
    const dailyDemandWh = externalDailyWh ?? 0;

    // Compute per-season demand — uses prop from page.tsx when available (single source of truth),
    // otherwise falls back to internal computation for backwards compat
    const seasonalDemandMap: Partial<Record<Season, number>> = seasonalDemandMapProp
      ? (seasonalDemandMapProp as Partial<Record<Season, number>>)
      : (() => {
          const map: Partial<Record<Season, number>> = {};
          if (loadProfile) {
            const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
            const overrides = (loadProfile.seasonalOverrides ?? {}) as Record<string, { enabled?: boolean; hoursPerDay?: number }>;
            for (const s of SEASON_ORDER) {
              let total = 0;
              for (const load of allLoads) {
                if (!load.enabled) continue;
                const key = `${load.id}-${s}`;
                const ov = overrides[key];
                if (ov && ov.enabled === false) continue;
                const hours = ov?.hoursPerDay ?? load.hoursPerDay;
                if (hours === 0) continue;
                total += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
              }
              map[s] = total > 0 ? total : dailyDemandWh;
            }
          }
          return map;
        })();

    return { totalSolarW, totalAh, batteryWh, usableWh, dailyDemandWh, seasonalDemandMap };
  }, [system, externalDailyWh, loadProfile, seasonalDemandMapProp]);

  // Seasons selected in the location profile (for sizing)
  const selectedSeasons: Season[] = useMemo(() => {
    const selected = (locationProfile?.selectedSeasons ?? []) as Season[];
    if (selected.length === 0) return SEASON_ORDER;
    return SEASON_ORDER.filter((s) => selected.includes(s));
  }, [locationProfile?.selectedSeasons]);

  // ALL 4 seasons metrics for display (tab picker shows all)
  const allSeasonMetrics = useMemo(() => {
    const all = seasonal.allSeasonsData;
    if (!all) return [];
    const { totalSolarW, usableWh, dailyDemandWh, seasonalDemandMap } = rigPhysics;
    const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
    const arrays = (ai?.solarArrays ?? []).filter((a) => a.isActive !== false);
    const lat = locationProfile?.lat ?? null;

    return SEASON_ORDER.map((s) => {
      const info = all[s];
      const safePsh = (info.psh != null && isFinite(info.psh) && info.psh > 0) ? info.psh : 4;

      // Per-array system-level generation: sum each array's realisticKwh (includes panel + system losses)
      let dailyGenWh = 0;
      if (arrays.length > 0) {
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
              systemType: system.type ?? "van",
              latitude: lat,
              avgSunHours: safePsh,
              pshIsSeasonal: true,
              seasonScenario: s as "summer" | "autumn" | "winter" | "spring",
              realTempMeanC: info.tempMeanC ?? null,
            },
          );
          // realisticKwh is already system-level (panel × inverter × MPPT × cable × battery charge losses)
          dailyGenWh += Math.round((isFinite(result.realisticKwh) ? result.realisticKwh : 0) * 1000);
        }
      }
      // Use per-season demand when available, otherwise fall back to flat dailyWh
      const seasonDemand = seasonalDemandMap[s] ?? dailyDemandWh;
      const solarCoverage = seasonDemand > 0
        ? Math.min(Math.round((dailyGenWh / seasonDemand) * 100), 200)
        : 0;
      const netDrain = Math.max(0, seasonDemand - dailyGenWh);
      const autonomyDays = netDrain > 0
        ? Math.round((usableWh / netDrain) * 10) / 10
        : seasonDemand > 0
          ? Infinity
          : 0;

      return {
        season: s,
        label: info.label,
        icon: info.icon,
        psh: info.psh,
        months: info.months,
        dailyGenWh,
        solarCoverage,
        autonomyDays,
        isSelected: selectedSeasons.includes(s),
      };
    });
  }, [seasonal.allSeasonsData, selectedSeasons, rigPhysics, system, locationProfile]);

  // For compare view: only show selected seasons
  const seasonMetrics = useMemo(
    () => allSeasonMetrics.filter((m) => m.isSelected),
    [allSeasonMetrics],
  );

  const maxPsh = useMemo(() => Math.max(...allSeasonMetrics.map((m) => m.psh), 1), [allSeasonMetrics]);

  // Active season for single view — default to first selected season
  const [activeSingleSeason, setActiveSingleSeason] = useState<Season | null>(null);
  const resolvedActive = (activeSingleSeason)
    ? activeSingleSeason
    : selectedSeasons[0] ?? "summer";
  const activeMetrics = allSeasonMetrics.find((m) => m.season === resolvedActive) ?? allSeasonMetrics[0];

  const { totalSolarW, dailyDemandWh, totalAh, seasonalDemandMap } = rigPhysics;

  // Navigate to loads section, optionally pre-selecting a season.
  // BrowserRouter already has basename={__BASE_PATH__} so we must NOT include the
  // base path prefix here — react-router navigate() paths are relative to the basename.
  const goToLoads = useCallback((season?: Season) => {
    const seasonParam = season ? `&season=${season}` : "";
    navigate(`/rigs/${system.id}?tab=loads${seasonParam}`);
  }, [navigate, system.id]);

  // Nothing to show if ERA5 data isn't loaded yet
  if (!seasonal.allSeasonsData || allSeasonMetrics.length === 0) {
    if (seasonal.loading || isRecalculating) {
      return (
        <div
          className="rounded-2xl border p-5 flex items-center gap-3"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{isRecalculating ? "Recalculating seasonal data…" : "Loading seasonal data…"}</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Fetching ERA5 climate data for this location</p>
          </div>
        </div>
      );
    }
    return null;
  }

  const activeCfg = activeMetrics ? SEASON_COLORS[activeMetrics.season] : SEASON_COLORS.summer;
  const isActiveSelected = activeMetrics?.isSelected ?? false;

  return (
    <>
    {/* Transition overlay */}
    {transitioning && (
      <div
        className="fixed inset-0 z-[150] pointer-events-none"
        style={{
          background: "color-mix(in srgb, var(--color-season-winter) 8%, transparent)",
          animation: "backdropFade 0.25s ease both",
        }}
      />
    )}
    <div
      className="rounded-2xl border p-4 w-full max-w-full overflow-hidden relative"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", transition: transitioning ? "opacity 0.2s ease" : undefined, opacity: transitioning ? 0.7 : 1 }}
    >
      {/* Recalculating shimmer overlay — freezes numbers so they don't flicker */}
      {isRecalculating && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl" style={{ background: "color-mix(in srgb, var(--color-card) 88%, transparent)", backdropFilter: "blur(1px)" }}>
          <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-build)", borderTopColor: "transparent" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Recalculating…</p>
          <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Solar estimates updating for new location</p>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl"
            style={{ background: activeCfg.bgVar }}
          >
            <i className="ri-sun-cloudy-line text-lg" style={{ color: activeCfg.barVar }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Seasonal Performance</p>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {locationProfile?.name ?? "this location"}
              </p>
              {!seasonal.loading && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}
                  title="Sun hours derived from ERA5 satellite reanalysis (2019–2024), not template defaults"
                >
                  <i className="ri-sun-line text-[9px]" />
                  ERA5
                </span>
              )}
              {seasonal.loading && <span className="ml-0.5"><i className="ri-loader-4-line animate-spin text-[10px]" style={{ color: "var(--color-ink-faint)" }} /></span>}
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl"
          style={{ background: "var(--color-surface-muted)" }}
        >
          <button
            onClick={() => setViewMode("single")}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
            style={{
              background: viewMode === "single" ? "var(--color-card)" : "transparent",
              color: viewMode === "single" ? "var(--color-ink)" : "var(--color-ink-muted)",
            }}
          >
            Single
          </button>
          <button
            onClick={() => setViewMode("compare")}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
            style={{
              background: viewMode === "compare" ? "var(--color-card)" : "transparent",
              color: viewMode === "compare" ? "var(--color-ink)" : "var(--color-ink-muted)",
            }}
          >
            Compare All
          </button>
        </div>
      </div>

      {/* ── No rig data note ── */}
      {(totalSolarW === 0 || totalAh === 0) && (
        <div
          className="flex items-start gap-2 p-3 rounded-xl mb-4"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-surface-border))",
          }}
        >
          <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <p className="text-[10px] leading-relaxed break-words" style={{ color: "var(--color-ink-muted)" }}>
            {totalSolarW === 0 && totalAh === 0
              ? "Add solar panels and a battery to see real generation and autonomy estimates."
              : totalSolarW === 0
                ? "Add solar panels to see daily generation estimates."
                : "Add a battery to see autonomy estimates."}
          </p>
        </div>
      )}

      {/* ── SINGLE VIEW ── */}
      {viewMode === "single" && activeMetrics && (
        <>
          {/* Season picker — ALL 4 seasons shown with prominent season backgrounds */}
          <div
            className="flex items-center gap-1 p-1 rounded-xl mb-4 min-w-0"
            style={{ background: "var(--color-surface-muted)" }}
          >
            {allSeasonMetrics.map((sm) => {
              const isActive = sm.season === resolvedActive;
              const cfg = SEASON_COLORS[sm.season];
              return (
                <button
                  key={sm.season}
                  onClick={() => sm.isSelected && setActiveSingleSeason(sm.season)}
                  disabled={!sm.isSelected || isRecalculating}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap flex-1 justify-center min-w-0"
                  style={{
                    background: isActive ? cfg.bgVar : sm.isSelected ? "var(--color-card)" : "transparent",
                    color: isActive ? cfg.textVar : sm.isSelected ? "var(--color-ink)" : "var(--color-ink-faint)",
                    borderTop: isActive ? `2px solid ${cfg.topBorderVar}` : "2px solid transparent",
                    opacity: sm.isSelected ? 1 : 0.4,
                    minHeight: "38px",
                    cursor: sm.isSelected && !isRecalculating ? "pointer" : "not-allowed",
                  }}
                  title={sm.isSelected ? sm.label : `${sm.label} (not in your sizing selection)`}
                >
                  <i className={`${sm.icon} text-[10px]`} />
                  <span className="truncate">{sm.label}</span>
                </button>
              );
            })}
          </div>

          {/* Not-in-sizing notice when viewing an unselected season */}
          {!isActiveSelected && (
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3"
              style={{
                background: "color-mix(in srgb, var(--color-ink-faint) 6%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-ink-faint) 15%, var(--color-surface-border))",
              }}
            >
              <i className="ri-information-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-[10px] break-words" style={{ color: "var(--color-ink-faint)" }}>
                <strong>{activeMetrics.label}</strong> is not in your sizing selection — these figures are for reference only.
              </p>
            </div>
          )}

          {/* Stats for active season — fixed height so they don't change size */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {/* Peak Sun Hours */}
            <div
              className="p-3 rounded-xl border min-h-[88px] min-w-0 flex flex-col"
              style={{
                background: activeCfg.bgVar,
                borderColor: activeCfg.borderVar,
                borderTop: `2px solid ${activeCfg.topBorderVar}`,
                opacity: isActiveSelected ? 1 : 0.6,
              }}
              title="Peak Sun Hours from ERA5 satellite reanalysis — real historical average for this location, not a template estimate"
            >
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  Peak Sun Hours
                </p>
                <span className="text-[8px] font-semibold" style={{ color: "var(--color-success)", opacity: 0.8 }}>
                  ERA5
                </span>
              </div>
              <p className="text-[18px] font-black mt-1" style={{ color: activeCfg.textVar }}>
                {activeMetrics.psh}h
              </p>
              <p className="text-[9px] mt-auto" style={{ color: "var(--color-ink-faint)" }}>
                {activeMetrics.months}
              </p>
            </div>

            {/* Daily Generation */}
            <div
              className="p-3 rounded-xl border min-h-[88px] min-w-0 flex flex-col"
              style={{
                background: activeCfg.bgVar,
                borderColor: activeCfg.borderVar,
                borderTop: `2px solid ${activeCfg.topBorderVar}`,
                opacity: isActiveSelected ? 1 : 0.6,
              }}
            >
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Daily Generation
              </p>
              <p className="text-[18px] font-black mt-1" style={{ color: "var(--color-success)" }}>
                {totalSolarW > 0 ? `${activeMetrics.dailyGenWh}Wh` : "—"}
              </p>
              <p className="text-[9px] mt-auto" style={{ color: "var(--color-ink-faint)" }}>
                {totalSolarW > 0 ? `from ${totalSolarW}W panels` : "no panels set"}
              </p>
            </div>

            {/* Solar Coverage */}
            <div
              className="p-3 rounded-xl border min-h-[88px] min-w-0 flex flex-col"
              style={{
                background: activeCfg.bgVar,
                borderColor: activeCfg.borderVar,
                borderTop: `2px solid ${activeCfg.topBorderVar}`,
                opacity: isActiveSelected ? 1 : 0.6,
              }}
            >
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Solar Coverage
              </p>
              <p
                className="text-[18px] font-black mt-1"
                style={{
                  color:
                    dailyDemandWh === 0 || totalSolarW === 0
                      ? "var(--color-ink-faint)"
                      : activeMetrics.solarCoverage >= 100
                        ? "var(--color-success)"
                        : activeMetrics.solarCoverage >= 70
                          ? "var(--color-warning)"
                          : "var(--color-danger)",
                }}
              >
                {dailyDemandWh === 0 || totalSolarW === 0 ? "—" : `${activeMetrics.solarCoverage}%`}
              </p>
              <p className="text-[9px] mt-auto" style={{ color: "var(--color-ink-faint)" }}>
                {dailyDemandWh > 0
                  ? `of ${Math.round(seasonalDemandMap[activeMetrics.season] ?? dailyDemandWh)}Wh demand`
                  : "no loads set"}
              </p>
            </div>

            {/* Autonomy */}
            <div
              className="p-3 rounded-xl border min-h-[88px] min-w-0 flex flex-col"
              style={{
                background: activeCfg.bgVar,
                borderColor: activeCfg.borderVar,
                borderTop: `2px solid ${activeCfg.topBorderVar}`,
                opacity: isActiveSelected ? 1 : 0.6,
              }}
            >
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Autonomy
              </p>
              <p
                className="text-[18px] font-black mt-1"
                style={{
                  color:
                    totalAh === 0
                      ? "var(--color-ink-faint)"
                      : !isFinite(activeMetrics.autonomyDays) || activeMetrics.autonomyDays > 999
                        ? "var(--color-success)"
                        : activeMetrics.autonomyDays >= 2
                          ? "var(--color-success)"
                          : "var(--color-warning)",
                }}
              >
                {totalAh === 0 ? "—" : fmtAutonomy(activeMetrics.autonomyDays)}
              </p>
              <p className="text-[9px] mt-auto" style={{ color: "var(--color-ink-faint)" }}>
                {totalAh === 0 ? "no battery set" : "without sun"}
                {totalAh > 0 && seasonDurations?.[activeMetrics.season] && (
                  <span className="ml-1 px-1 py-0.5 rounded text-[8px] font-bold" style={{ background: activeCfg.bgVar, color: activeCfg.textVar }}>
                    {seasonDurations[activeMetrics.season] === "fulltime" ? "Full-time" : seasonDurations[activeMetrics.season] === "touring" ? "Week" : "Weekend"}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Coverage bar — shown for ALL seasons */}
          {dailyDemandWh > 0 && totalSolarW > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                  Solar coverage — {activeMetrics.label}
                </span>
                <span className="text-[10px] font-bold" style={{ color: activeCfg.textVar }}>
                  {activeMetrics.solarCoverage}%
                </span>
              </div>
              <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-border)" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(activeMetrics.solarCoverage, 100)}%`,
                    background:
                      activeMetrics.solarCoverage >= 100
                        ? "var(--color-success)"
                        : activeMetrics.solarCoverage >= 70
                          ? "var(--color-warning)"
                          : "var(--color-danger)",
                    opacity: isActiveSelected ? 1 : 0.5,
                  }}
                />
              </div>
              {!isActiveSelected && (
                <p className="text-[9px] mt-1 break-words" style={{ color: "var(--color-ink-faint)" }}>
                  Reference only — {activeMetrics.label} is not in your sizing selection.
                </p>
              )}
            </div>
          )}

          {/* Warning / success / partial tip — shown for ALL seasons */}
          {dailyDemandWh > 0 && totalSolarW > 0 && (() => {
            const cov = getCoverageLabel(activeMetrics.solarCoverage);
            const activeSeasonDemand = Math.round(seasonalDemandMap[activeMetrics.season] ?? dailyDemandWh);
            return (
              <>
                {/* Under-covered */}
                {!cov.isFull && !cov.isPartial && (
                  <div
                    className="flex items-start gap-2 p-3 rounded-xl max-w-full overflow-hidden"
                    style={{
                      background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))",
                      border: "1px solid color-mix(in srgb, var(--color-danger) 15%, var(--color-surface-border))",
                      opacity: isActiveSelected ? 1 : 0.55,
                    }}
                  >
                    <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                    <div className="min-w-0 overflow-hidden">
                      <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>
                        Under-covered in {activeMetrics.label.toLowerCase()}
                      </p>
                      <p className="text-[10px] break-words" style={{ color: "var(--color-ink-muted)" }}>
                        Your {totalSolarW}W panels only cover {activeMetrics.solarCoverage}% of your {activeSeasonDemand}Wh daily demand
                        in {activeMetrics.label.toLowerCase()} ({activeMetrics.psh}h sun).
                      </p>
                      <p className="text-[10px] mt-1">
                        <button
                          onClick={() => goToLoads(activeMetrics.season as Season)}
                          className="underline cursor-pointer font-bold"
                          style={{ color: "var(--color-danger)" }}
                        >
                          View {activeMetrics.label.toLowerCase()} loads
                        </button>
                      </p>
                    </div>
                  </div>
                )}
                {/* Partially covered */}
                {cov.isPartial && (
                  <div
                    className="flex items-start gap-2 p-3 rounded-xl max-w-full overflow-hidden"
                    style={{
                      background: "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))",
                      border: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-surface-border))",
                      opacity: isActiveSelected ? 1 : 0.55,
                    }}
                  >
                    <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                    <div className="min-w-0 overflow-hidden">
                      <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>
                        Partially covered in {activeMetrics.label.toLowerCase()}
                      </p>
                      <p className="text-[10px] break-words" style={{ color: "var(--color-ink-muted)" }}>
                        Your {totalSolarW}W panels cover {activeMetrics.solarCoverage}% of your {activeSeasonDemand}Wh daily demand
                        in {activeMetrics.label.toLowerCase()} ({activeMetrics.psh}h sun). You need an extra ~{Math.round(activeSeasonDemand - activeMetrics.dailyGenWh)}Wh per day.
                      </p>
                      <p className="text-[10px] mt-1">
                        <button
                          onClick={() => goToLoads(activeMetrics.season as Season)}
                          className="underline cursor-pointer font-bold"
                          style={{ color: "var(--color-warning)" }}
                        >
                          View {activeMetrics.label.toLowerCase()} loads
                        </button>
                      </p>
                    </div>
                  </div>
                )}
                {/* Fully covered */}
                {cov.isFull && (
                  <div
                    className="flex items-start gap-2 p-3 rounded-xl max-w-full overflow-hidden"
                    style={{
                      background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))",
                      border: "1px solid color-mix(in srgb, var(--color-success) 15%, var(--color-surface-border))",
                      opacity: isActiveSelected ? 1 : 0.55,
                    }}
                  >
                    <i className="ri-check-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                    <div className="min-w-0 overflow-hidden">
                      <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>
                        Fully covered in {activeMetrics.label.toLowerCase()}
                      </p>
                      <p className="text-[10px] break-words" style={{ color: "var(--color-ink-muted)" }}>
                        Your {totalSolarW}W panels generate {activeMetrics.dailyGenWh}Wh, covering all {activeSeasonDemand}Wh of demand
                        in {activeMetrics.label.toLowerCase()} with {activeMetrics.dailyGenWh - activeSeasonDemand}Wh surplus for battery charging.
                      </p>
                      <p className="text-[10px] mt-1">
                        <button
                          onClick={() => goToLoads(activeMetrics.season as Season)}
                          className="underline cursor-pointer font-bold"
                          style={{ color: "var(--color-success)" }}
                        >
                          View {activeMetrics.label.toLowerCase()} loads
                        </button>
                      </p>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}

      {/* ── COMPARE ALL VIEW — all 4 seasons with season colors ── */}
      {viewMode === "compare" && (
        <div className="space-y-4 min-w-0">
          {/* PSH comparison bars */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Peak Sun Hours
              </p>
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}
              >
                <i className="ri-sun-line text-[9px]" />
                ERA5 satellite data
              </span>
            </div>
            <div className="space-y-2">
              {allSeasonMetrics.map((m) => {
                const cfg = SEASON_COLORS[m.season];
                const pct = Math.round((m.psh / maxPsh) * 100);
                return (
                  <div key={m.season} className="flex items-center gap-3 min-w-0" style={{ opacity: m.isSelected ? 1 : 0.35 }}>
                    <div className="w-16 flex items-center gap-1 flex-shrink-0">
                      <i className={`${m.icon} text-[10px]`} style={{ color: cfg.textVar }} />
                      <span className="text-[10px] font-bold" style={{ color: cfg.textVar }}>{m.label}</span>
                    </div>
                    <div className="flex-1 h-5 rounded-lg overflow-hidden min-w-0" style={{ background: "var(--color-surface-border)" }}>
                      <div
                        className="h-full rounded-lg transition-all duration-700"
                        style={{ width: `${pct}%`, background: cfg.barVar }}
                      />
                    </div>
                    <span className="text-[11px] font-black w-10 text-right flex-shrink-0" style={{ color: cfg.textVar }}>
                      {m.psh}h
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coverage + autonomy grid — all 4 seasons with season colors */}
          <div className="pt-3 border-t min-w-0" style={{ borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Solar Coverage &amp; Autonomy
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {allSeasonMetrics.map((m) => {
                const cfg = SEASON_COLORS[m.season];
                const cov = getCoverageLabel(m.solarCoverage);
                const sDemand = seasonalDemandMap[m.season] ?? dailyDemandWh;
                return (
                  <div
                    key={m.season}
                    className="p-2.5 rounded-xl border text-center min-h-[100px] min-w-0 flex flex-col"
                    style={{
                      background: cfg.bgVar,
                      borderColor: cfg.borderVar,
                      borderTop: `2px solid ${cfg.topBorderVar}`,
                      opacity: m.isSelected ? 1 : 0.45,
                    }}
                  >
                    <p className="text-[9px] font-bold" style={{ color: cfg.textVar }}>{m.label}</p>
                    {totalSolarW > 0 && (
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>Gen</span>
                        <span className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>{m.dailyGenWh}Wh</span>
                      </div>
                    )}
                    {sDemand > 0 && (
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>Demand</span>
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{Math.round(sDemand)}Wh</span>
                      </div>
                    )}
                    {totalSolarW > 0 && sDemand > 0 ? (
                      <>
                        <p
                          className="text-sm font-black mt-1"
                          style={{ color: cov.isFull ? "var(--color-success)" : cov.isPartial ? "var(--color-warning)" : "var(--color-danger)" }}
                        >
                          {m.solarCoverage}%
                        </p>
                        <p className="text-[8px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                          {totalAh > 0 ? `${fmtAutonomy(m.autonomyDays)}d autonomy` : "no battery"}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-black mt-1" style={{ color: "var(--color-ink-faint)" }}>—</p>
                    )}
                    {!m.isSelected && (
                      <p className="text-[8px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                        Not in sizing
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recommendation: size for the worst selected season */}
          {seasonMetrics.length > 0 && (() => {
            const worst = seasonMetrics.reduce((w, m) => (m.psh < w.psh ? m : w), seasonMetrics[0]);
            const cfg = SEASON_COLORS[worst.season];
            const worstDemand = Math.round(seasonalDemandMap[worst.season] ?? dailyDemandWh);
            return (
              <div
                className="p-3 rounded-xl border max-w-full overflow-hidden"
                style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", borderTop: `2px solid ${cfg.topBorderVar}` }}
              >
                <div className="flex items-start gap-2">
                  <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <div className="min-w-0 overflow-hidden">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                      Size for {worst.label} — your hardest selected season
                    </p>
                    <p className="text-[10px] leading-relaxed break-words" style={{ color: "var(--color-ink-muted)" }}>
                      {worst.label} gives only {worst.psh}h peak sun hours.{" "}
                      {totalSolarW > 0 && dailyDemandWh > 0
                        ? `Your ${totalSolarW}W panels generate ${worst.dailyGenWh}Wh — ${worst.solarCoverage}% of your ${worstDemand}Wh daily demand.`
                        : "Add panels and loads to see how your system performs in this season."
                      }
                    </p>
                    <p className="text-[10px] mt-1">
                      <button
                        onClick={() => goToLoads(worst.season as Season)}
                        className="underline cursor-pointer font-bold"
                        style={{ color: "var(--color-warning)" }}
                      >
                        View loads
                      </button>
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
    </>
  );
}