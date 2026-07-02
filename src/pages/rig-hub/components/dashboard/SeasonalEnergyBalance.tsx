/**
 * SeasonalEnergyBalance — the centerpiece of the Rig Overview dashboard.
 *
 * Shows production vs consumption per season using ERA5 data.
 * activeSeason comes from parent (lifted state) — this card reads + calls onActiveSeasonChange.
 *
 * Animated bars: CSS transition on width for smooth expand/contract.
 * Flash highlight on numbers that change when season switches.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { SeasonalData, Season } from "@/hooks/useSeasonalProfile";
import { type SeasonLocal } from "@/lib/seasonalDefaults";
import { getAcOverhead } from "@/lib/solarCapacity";
import { computeArrayDerating } from "@/lib/solarEngine";
import AnimatedNumber, { AnimatedPercent } from "@/components/base/AnimatedNumber";
import FlashHighlight from "@/components/base/FlashHighlight";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";
import { animatedWhFormatter, animatedWhPrefixFormatter, formatWh } from "@/lib/formatWh";

const SEASON_ORDER: SeasonLocal[] = ["summer", "autumn", "winter", "spring"];

const SEASON_META: Record<SeasonLocal, { label: string; icon: string; colorVar: string; bgVar: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)" },
  spring: { label: "Spring", icon: "ri-flower-line", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)" },
};

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  loadProfile: SavedLoadProfile | null;
  dcWh: number;
  acWh: number;
  allSeasonsData: Record<Season, SeasonalData> | null;
  onTabChange: (tab: string) => void;
  activeSeason: Season;
  onActiveSeasonChange: (s: Season) => void;
  retentionPct: number;
  parasiticWh?: number;
}

function calcSeasonalDailyWh(
  loadProfile: SavedLoadProfile | null,
  season: SeasonLocal,
  dcWh: number,
  acWh: number,
): number {
  if (!loadProfile) return dcWh + acWh;
  const overrides = loadProfile.seasonalOverrides ?? {};
  let total = 0;
  const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
  for (const load of allLoads) {
    if (!load.enabled) continue;
    const key = `${load.id}-${season}`;
    const ov = overrides[key];
    if (ov && ov.enabled === false) continue;
    const hours = ov?.hoursPerDay ?? load.hoursPerDay;
    total += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
  }
  return total > 0 ? total : dcWh + acWh;
}

function getLoadBreakdown(loadProfile: SavedLoadProfile | null, season: SeasonLocal, dcWh: number, acWh: number) {
  if (!loadProfile) return { dcWh, acWh };
  const overrides = loadProfile.seasonalOverrides ?? {};
  const acOverhead = getAcOverhead();
  let dc = 0;
  let ac = 0;
  for (const load of (loadProfile.dcLoads ?? [])) {
    if (!load.enabled) continue;
    const key = `${load.id}-${season}`;
    const ov = overrides[key];
    if (ov && ov.enabled === false) continue;
    const hours = ov?.hoursPerDay ?? load.hoursPerDay;
    dc += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, false);
  }
  for (const load of (loadProfile.acLoads ?? [])) {
    if (!load.enabled) continue;
    const key = `${load.id}-${season}`;
    const ov = overrides[key];
    if (ov && ov.enabled === false) continue;
    const hours = ov?.hoursPerDay ?? load.hoursPerDay;
    ac += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, true);
  }
  if (dc === 0 && ac === 0) return { dcWh, acWh };
  return { dcWh: dc, acWh: ac };
}

export default function SeasonalEnergyBalance({
  system,
  locationProfile,
  loadProfile,
  dcWh,
  acWh,
  allSeasonsData,
  onTabChange,
  activeSeason,
  onActiveSeasonChange,
  retentionPct,
  parasiticWh = 0,
}: Props) {
  const navigate = useNavigate();

  const selectedSeasons = useMemo((): SeasonLocal[] => {
    const raw = (locationProfile?.selectedSeasons ?? []) as SeasonLocal[];
    return raw.length > 0 ? SEASON_ORDER.filter((s) => raw.includes(s)) : SEASON_ORDER;
  }, [locationProfile?.selectedSeasons]);

  const totalSolarW = useMemo(() => {
    const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
    if (ai?.solarArrays?.length) {
      return ai.solarArrays.reduce((s, a) => s + (a.isActive !== false ? a.wattsPerPanel * a.qty : 0), 0);
    }
    if ((system.existingComponents as Record<string, unknown>)?.panels) {
      const panels = (system.existingComponents as Record<string, unknown>).panels as Record<string, unknown>;
      return ((panels.watts as number) ?? 0) * ((panels.qty as number) ?? 1);
    }
    return 0;
  }, [system]);

  const seasonMetrics = useMemo(() => {
    // Per-array derating: iterate ALL active arrays, compute weighted-average retention
    const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
    const arrays = (ai?.solarArrays ?? []).filter((a) => a.isActive !== false);
    const lat = locationProfile?.lat ?? null;

    return SEASON_ORDER.map((s) => {
      const seasonData = allSeasonsData?.[s as Season];
      const psh = seasonData?.psh ?? locationProfile?.avgSunHours ?? 4;
      const tempMeanC = seasonData?.tempMeanC ?? null;

      // Per-array system-level generation: sum each array's realisticKwh (includes panel + system losses)
      // Guard: use safe PSH (never 0 or NaN) so computeArrayDerating never returns NaN
      const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
      let dailyGenWh = 0;
      let seasonRetention = 80;
      if (arrays.length > 0) {
        let totalWR = 0;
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
              systemType: system.type ?? "van",
              latitude: lat,
              pshIsSeasonal: true,
              avgSunHours: safePsh,
              seasonScenario: s as "summer" | "autumn" | "winter" | "spring",
              realTempMeanC: tempMeanC,
            },
          );
          // realisticKwh is already system-level (panel × inverter × MPPT × cable × battery charge losses)
          dailyGenWh += Math.round((isFinite(result.realisticKwh) ? result.realisticKwh : 0) * 1000);
          // Still compute weighted retention for display label only
          const retPct = isFinite(result.panelRetainedPct) ? result.panelRetainedPct * 100 : 80;
          totalWR += retPct * arrW;
          totalW += arrW;
        }
        seasonRetention = totalW > 0 ? Math.round(totalWR / totalW) : 80;
      }
      const { dcWh: sDc, acWh: sAc } = getLoadBreakdown(loadProfile, s, dcWh, acWh);
      const demand = Math.round(calcSeasonalDailyWh(loadProfile, s, dcWh, acWh)) + parasiticWh;
      const balance = dailyGenWh - demand;
      const coveragePct = demand > 0 ? Math.round((dailyGenWh / demand) * 100) : 0;
      return { season: s, psh, dailyGenWh, demand, balance, coveragePct, dcWh: sDc, acWh: sAc, isSelected: selectedSeasons.includes(s), retentionPct: seasonRetention };
    });
  }, [allSeasonsData, locationProfile?.avgSunHours, totalSolarW, loadProfile, dcWh, acWh, selectedSeasons, system, locationProfile]);

  const active = seasonMetrics.find((m) => m.season === activeSeason) ?? seasonMetrics[0];
  const cfg = SEASON_META[activeSeason as SeasonLocal];

  const hasData = (dcWh + acWh > 0) && totalSolarW > 0;
  const hasLocation = !!locationProfile?.lat;

  const maxBarWh = useMemo(() => {
    return Math.max(...seasonMetrics.map((m) => Math.max(m.dailyGenWh, m.demand)), 1);
  }, [seasonMetrics]);

  // Surplus / deficit use semantic traffic-light colors so good/bad is unambiguous.
  const balanceColor = active.balance >= 0 ? "var(--color-success)" : active.balance > -200 ? "var(--color-warning)" : "var(--color-danger)";

  // Coverage bar: ≥100% is objectively "good" → semantic green, not season color.
  function coverageColor(pct: number) {
    if (pct >= 100) return "var(--color-success)";
    if (pct >= 70) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  // Bar widths as percentages — driven by the active season values
  const genBarPct = Math.min((active.dailyGenWh / maxBarWh) * 100, 100);
  const demandBarPct = Math.min((active.demand / maxBarWh) * 100, 100);
  const coverageBarPct = Math.min(active.coveragePct, 100);

  return (
    <div
      className="rounded-2xl border overflow-hidden w-full"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--color-surface-border)", background: cfg.bgVar }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${cfg.colorVar} 20%, transparent)` }}
          >
            <i className="ri-scales-3-line text-sm" style={{ color: cfg.colorVar }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Seasonal Energy Balance</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {hasLocation ? "ERA5 solar vs your loads per season" : "Add location for ERA5 accuracy"}
            </p>
          </div>
        </div>
        <button
          onClick={() => onTabChange("location")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-ink-faint)" }}
        >
          Full analysis →
        </button>
      </div>

      <div className="p-4 space-y-4 w-full">
        {/* No data states */}
        {!hasData && (
          <div
            className="flex items-start gap-2 p-3 rounded-xl border w-full"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))",
            }}
          >
            <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              {dcWh + acWh === 0 && totalSolarW === 0
                ? "Add solar panels and loads to see the seasonal energy balance."
                : dcWh + acWh === 0
                  ? "Add your loads to see coverage across seasons."
                  : "Add solar panels to see generation vs consumption."}
            </p>
          </div>
        )}

        {/* Balance headline */}
        {hasData && active && (
          <>
            {/* Three headline number boxes with flash on season change */}
            <div className="grid grid-cols-3 gap-3 w-full">
              <div className="text-center p-2.5 rounded-xl border min-w-0" style={{ background: `color-mix(in srgb, ${cfg.colorVar} 8%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${cfg.colorVar} 20%, transparent)` }}>
                <FlashHighlight value={active.dailyGenWh} flashColor={cfg.colorVar}>
                  <AnimatedNumber value={active.dailyGenWh} formatter={animatedWhFormatter} className="text-base font-black" style={{ color: cfg.colorVar }} />
                </FlashHighlight>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Generation</p>
                <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{active.psh}h sun · {active.retentionPct}% retained</p>
              </div>
              <div className="text-center p-2.5 rounded-xl border min-w-0" style={{ background: `color-mix(in srgb, ${cfg.colorVar} 6%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${cfg.colorVar} 20%, transparent)` }}>
                <FlashHighlight value={active.demand} flashColor={cfg.colorVar}>
                  <AnimatedNumber value={active.demand} formatter={animatedWhFormatter} className="text-base font-black" style={{ color: cfg.colorVar }} />
                </FlashHighlight>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Demand</p>
                <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{formatWh(active.dcWh)} DC + {formatWh(active.acWh)} AC</p>
              </div>
              <div className="text-center p-2.5 rounded-xl border min-w-0" style={{ background: `color-mix(in srgb, ${cfg.colorVar} 6%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${cfg.colorVar} 20%, transparent)` }}>
                <FlashHighlight value={active.balance} flashColor={balanceColor}>
                  <AnimatedNumber value={active.balance} formatter={active.balance >= 0 ? animatedWhPrefixFormatter("+") : animatedWhFormatter} className="text-base font-black" style={{ color: balanceColor }} />
                </FlashHighlight>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  {active.balance >= 0 ? "Surplus" : "Deficit"}
                </p>
                <FlashHighlight value={active.coveragePct} flashColor={balanceColor}>
                  <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                    <AnimatedPercent value={active.coveragePct} /> covered
                  </span>
                </FlashHighlight>
              </div>
            </div>

            {/* Animated bar comparison — width transitions smoothly on season change */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold w-24 flex-shrink-0" style={{ color: cfg.colorVar }}>Generation</span>
                <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "var(--color-surface-border)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${genBarPct}%`,
                      background: cfg.colorVar,
                      transition: "width 700ms cubic-bezier(0.4,0,0.2,1)",
                    }}
                  />
                </div>
                <FlashHighlight value={active.dailyGenWh} flashColor={cfg.colorVar}>
                  <span className="text-[10px] font-bold w-20 text-right" style={{ color: cfg.colorVar }}>
                    <AnimatedNumber value={active.dailyGenWh} formatter={animatedWhFormatter} />
                  </span>
                </FlashHighlight>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold w-24 flex-shrink-0" style={{ color: cfg.colorVar }}>Demand</span>
                <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "var(--color-surface-border)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${demandBarPct}%`,
                      background: `color-mix(in srgb, ${cfg.colorVar} 60%, var(--color-ink-faint))`,
                      transition: "width 700ms cubic-bezier(0.4,0,0.2,1)",
                    }}
                  />
                </div>
                <FlashHighlight value={active.demand} flashColor={cfg.colorVar}>
                  <span className="text-[10px] font-bold w-20 text-right" style={{ color: cfg.colorVar }}>
                    <AnimatedNumber value={active.demand} formatter={animatedWhFormatter} />
                  </span>
                </FlashHighlight>
              </div>
            </div>

            {/* Animated coverage bar */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Solar coverage in {cfg.label.toLowerCase()}</span>
                <FlashHighlight value={active.coveragePct} flashColor={coverageColor(active.coveragePct)}>
                  <span className="text-[10px] font-bold" style={{ color: coverageColor(active.coveragePct) }}>
                    <AnimatedPercent value={active.coveragePct} />
                  </span>
                </FlashHighlight>
              </div>
              <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-border)" }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${coverageBarPct}%`,
                    background: coverageColor(active.coveragePct),
                    transition: "width 750ms cubic-bezier(0.4,0,0.2,1), background-color 400ms ease",
                  }}
                />
              </div>
            </div>

            {/* Status message + action */}
            <div
              className="flex items-start gap-2 p-3 rounded-xl border"
              style={{
                background: `color-mix(in srgb, ${cfg.colorVar} 5%, var(--color-surface))`,
                borderColor: `color-mix(in srgb, ${cfg.colorVar} 20%, var(--color-surface-border))`,
              }}
            >
              <i
                className={`${active.balance >= 0 ? "ri-check-line" : "ri-alert-line"} text-sm flex-shrink-0 mt-0.5`}
                style={{ color: balanceColor }}
              />
              <div className="flex-1">
                <p className="text-xs font-bold" style={{ color: balanceColor }}>
                  {active.balance >= 0
                    ? `Fully covered in ${cfg.label.toLowerCase()} (+${formatWh(Math.abs(active.balance))}/day surplus)`
                    : `Deficit in ${cfg.label.toLowerCase()} — ${formatWh(Math.abs(active.balance))}/day short`}
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  {active.psh}h/day peak sun · {totalSolarW}W panels · {formatWh(active.demand)} demand
                </p>
              </div>
              <button
                onClick={() => navigate(`/rigs/${system.id}?tab=loads&season=${activeSeason}`)}
                className="text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{ color: "var(--color-ink-faint)" }}
              >
                View loads →
              </button>
            </div>


          </>
        )}
      </div>
    </div>
  );
}