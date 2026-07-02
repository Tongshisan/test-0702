/**
 * WizardSeasonalEnergyChart
 *
 * A visual bar chart showing how daily energy demand and solar yield
 * vary across the seasons the user has selected. Gives a clear visual
 * answer to "which season is the worst case and why?"
 *
 * Shows per season:
 *   - Daily load (Wh/day) — from seasonal hour overrides on loads
 *   - Solar yield (Wh/day) — PSH × solar watts × system efficiency
 *   - Surplus / deficit indicator
 *   - Battery backup duration at that season's rate
 *
 * This is the "aha!" moment where users see winter is usually worst.
 */

import { useMemo } from "react";
import { type SeasonKey } from "@/lib/seasonDetect";

interface SeasonData {
  key: SeasonKey;
  label: string;
  icon: string;
  color: string;
  psh: number; // peak sun hours for this season
  dailyWh: number; // estimated daily Wh demand this season
  solarYieldWh: number; // solar panel output at PSH
  batteryDays: number; // how many days battery lasts
}

interface WizardSeasonalEnergyChartProps {
  selectedSeasons: SeasonKey[];
  /** Real or ERA5 PSH per season */
  seasonalPsh: Partial<Record<SeasonKey, number>>;
  /** Base daily Wh (from loads step sizing) */
  baseDailyWh: number;
  /** Solar watts installed/recommended */
  solarW: number;
  /** Battery Ah */
  batteryAh: number;
  /** System voltage */
  voltage: number;
  /** System efficiency factor (0–1, e.g. 0.75) */
  systemEfficiency: number;
  /** Seasonal daily Wh overrides — if loads have seasonal hours, the actual Wh differs */
  seasonalDailyWh?: Partial<Record<SeasonKey, number>>;
  className?: string;
}

const SEASON_META: Record<SeasonKey, { label: string; icon: string; color: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line",        color: "#c8860a" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",       color: "#a0522d" },
  winter: { label: "Winter", icon: "ri-snowflake-line",  color: "#5a7a96" },
  spring: { label: "Spring", icon: "ri-flower-line",     color: "#6b8e5a" },
};

/** Seasonal load multipliers — relative to base load (autumn = 1.0 baseline) */
const SEASONAL_LOAD_MULTIPLIER: Record<SeasonKey, number> = {
  summer: 1.05,  // fan/fridge run harder
  autumn: 1.00,  // balanced
  winter: 1.20,  // heater runs all night
  spring: 0.95,  // mildest loads
};

export default function WizardSeasonalEnergyChart({
  selectedSeasons,
  seasonalPsh,
  baseDailyWh,
  solarW,
  batteryAh,
  voltage,
  systemEfficiency,
  seasonalDailyWh,
  className = "",
}: WizardSeasonalEnergyChartProps) {
  const seasons = useMemo((): SeasonData[] => {
    return selectedSeasons.map((key) => {
      const meta = SEASON_META[key];
      const psh = seasonalPsh[key] ?? 5.0;

      // Daily load this season — prefer actual seasonal calculation, fall back to multiplier
      const dailyWh = seasonalDailyWh?.[key] ?? Math.round(baseDailyWh * SEASONAL_LOAD_MULTIPLIER[key]);

      // Solar yield: watts × psh × efficiency
      const solarYieldWh = Math.round(solarW * psh * systemEfficiency);

      // Battery backup: (batteryAh × voltage × 0.9) / dailyWh
      const usableWh = batteryAh * voltage * 0.9;
      const batteryDays = dailyWh > 0 ? Math.round((usableWh / dailyWh) * 10) / 10 : 0;

      return { key, ...meta, psh, dailyWh, solarYieldWh, batteryDays };
    });
  }, [selectedSeasons, seasonalPsh, baseDailyWh, solarW, batteryAh, voltage, systemEfficiency, seasonalDailyWh]);

  if (selectedSeasons.length === 0 || seasons.length === 0) return null;

  const maxWh = Math.max(...seasons.flatMap((s) => [s.dailyWh, s.solarYieldWh]), 1);
  const worstSeason = seasons.reduce((worst, s) => (s.dailyWh > worst.dailyWh ? s : worst), seasons[0]);
  const bestSolarSeason = seasons.reduce((best, s) => (s.solarYieldWh > best.solarYieldWh ? s : best), seasons[0]);

  return (
    <div
      className={`rounded-2xl overflow-hidden ${className}`}
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
      }}
    >
      {/* Header */}
      <div className="px-4 md:px-5 py-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}
          >
            <i className="ri-bar-chart-2-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Seasonal energy forecast
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              How your system performs across your {seasons.length} selected season{seasons.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-5">
        {/* Chart */}
        <div className="space-y-4 mb-4">
          {seasons.map((season) => {
            const loadPct = Math.round((season.dailyWh / maxWh) * 100);
            const solarPct = Math.round((season.solarYieldWh / maxWh) * 100);
            const hasSurplus = season.solarYieldWh >= season.dailyWh;
            const surplusOrDeficit = season.solarYieldWh - season.dailyWh;
            const isWorst = season.key === worstSeason.key;
            const isBestSolar = season.key === bestSolarSeason.key;

            return (
              <div key={season.key}>
                <div className="flex items-center gap-2 mb-2">
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${season.color}15` }}
                  >
                    <i className={`${season.icon} text-xs`} style={{ color: season.color }} />
                  </div>
                  <span className="text-xs font-bold" style={{ color: isWorst ? season.color : "var(--color-ink)" }}>
                    {season.label}
                    {isWorst && seasons.length > 1 && (
                      <span
                        className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: `${season.color}12`, color: season.color }}
                      >
                        Worst case — we size for this
                      </span>
                    )}
                    {isBestSolar && !isWorst && seasons.length > 1 && (
                      <span
                        className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: "#22c55e12", color: "var(--color-success)" }}
                      >
                        Best solar
                      </span>
                    )}
                  </span>
                  <span className="ml-auto text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {season.psh}h sun
                  </span>
                </div>

                {/* Load bar */}
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] font-bold w-12 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Load</span>
                  <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${loadPct}%`, background: season.color }}
                    />
                  </div>
                  <span className="text-[10px] font-bold w-16 text-right flex-shrink-0" style={{ color: "var(--color-ink)" }}>
                    {season.dailyWh >= 1000 ? `${(season.dailyWh / 1000).toFixed(1)}kWh` : `${season.dailyWh}Wh`}
                  </span>
                </div>

                {/* Solar yield bar */}
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold w-12 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Solar</span>
                  <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${solarPct}%`,
                        background: hasSurplus ? "var(--color-success)" : "#ef4444",
                      }}
                    />
                  </div>
                  <div className="w-16 text-right flex-shrink-0">
                    <span className="text-[10px] font-bold" style={{ color: hasSurplus ? "var(--color-success)" : "#ef4444" }}>
                      {season.solarYieldWh >= 1000 ? `${(season.solarYieldWh / 1000).toFixed(1)}kWh` : `${season.solarYieldWh}Wh`}
                    </span>
                  </div>
                </div>

                {/* Surplus / deficit + battery days */}
                <div className="flex items-center gap-3 mt-1.5 pl-14">
                  <span
                    className="text-[9px] font-bold"
                    style={{ color: hasSurplus ? "var(--color-success)" : "#ef4444" }}
                  >
                    {hasSurplus ? "+" : ""}
                    {surplusOrDeficit >= 0
                      ? (surplusOrDeficit >= 1000 ? `${(surplusOrDeficit / 1000).toFixed(1)}kWh` : `${surplusOrDeficit}Wh`)
                      : (surplusOrDeficit <= -1000 ? `${(surplusOrDeficit / 1000).toFixed(1)}kWh` : `${surplusOrDeficit}Wh`)}
                    {hasSurplus ? " surplus" : " deficit"}
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>·</span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    Battery lasts <strong style={{ color: "var(--color-ink)" }}>{season.batteryDays} day{season.batteryDays !== 1 ? "s" : ""}</strong> without sun
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 pt-3" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-build)" }} />
            <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Daily load demand</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-success)" }} />
            <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Solar yield (covers load)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ef4444" }} />
            <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Solar yield (deficit)</span>
          </div>
        </div>

        {/* Key insight */}
        {seasons.length > 1 && (
          <div
            className="mt-3 rounded-xl p-3"
            style={{
              background: `color-mix(in srgb, ${worstSeason.color} 6%, var(--color-surface))`,
              border: `1px solid color-mix(in srgb, ${worstSeason.color} 16%, var(--color-surface))`,
            }}
          >
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: worstSeason.color }}>
                {worstSeason.label} is your bottleneck:
              </strong>{" "}
              highest load ({worstSeason.dailyWh >= 1000 ? `${(worstSeason.dailyWh / 1000).toFixed(1)}kWh` : `${worstSeason.dailyWh}Wh`}) and
              lowest solar yield ({worstSeason.solarYieldWh >= 1000 ? `${(worstSeason.solarYieldWh / 1000).toFixed(1)}kWh` : `${worstSeason.solarYieldWh}Wh`}).
              {" "}That&apos;s why we size your whole system for this season —
              if it handles winter, every other season is a bonus.
            </p>
          </div>
        )}

        <p className="text-[9px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
          Estimates based on ERA5 seasonal PSH data · Loads use seasonal hour profiles from wizard step
        </p>
      </div>
    </div>
  );
}