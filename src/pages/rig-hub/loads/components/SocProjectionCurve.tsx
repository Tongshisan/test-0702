/**
 * SocProjectionCurve
 *
 * Shows battery state-of-charge over 24 hours based on:
 *   - Load plan (consumption per hour)
 *   - Solar forecast (generation per hour based on sun hours)
 *   - Battery capacity (Ah × voltage)
 *
 * Bridges the gap between planning and reality.
 */

import { useState, useMemo } from "react";
import {
  LoadItem,
  Season,
  SEASON_LABELS,
  SEASON_ICONS,
  SEASON_COLORS,
  SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

interface Props {
  profile: SavedLoadProfile;
  color: string;
  currentSeason: Season;
  batteryAh: number;
  voltage: number;
  solarWatts: number;
  avgSunHours: number | null;
  seasonalOverrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

interface HourlyData {
  hour: number;
  loadWh: number;
  solarWh: number;
  netWh: number;
  soc: number;
  cumulativeLoadWh: number;
  cumulativeSolarWh: number;
}

function isSeasonallyEnabled(load: LoadItem, season: Season, overrides?: Record<string, { enabled?: boolean }>): boolean {
  const k = `${load.id}-${season}`;
  const ov = overrides?.[k];
  if (ov && "enabled" in ov) return ov.enabled ?? true;
  const presetSeasons = (load as LoadItem & { seasons?: string[] }).seasons;
  if (presetSeasons && presetSeasons.length > 0) {
    return presetSeasons.includes(season);
  }
  return true;
}

function getEffectiveHours(load: LoadItem, season: Season, overrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>): number {
  const k = `${load.id}-${season}`;
  const ov = overrides?.[k];
  if (ov?.hoursPerDay !== undefined) return ov.hoursPerDay;
  if (load.usageMode === "cyclic" && load.cycleCount && load.cycleDurationMinutes) {
    return (load.cycleCount * load.cycleDurationMinutes) / 60;
  }
  return load.hoursPerDay;
}

function calculateHourlyData(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  season: Season,
  overrides: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }> | undefined,
  batteryAh: number,
  voltage: number,
  solarWatts: number,
  avgSunHours: number | null,
): HourlyData[] {
  const allLoads = [...dcLoads, ...acLoads].filter((l) => isSeasonallyEnabled(l, season, overrides));
  const batteryWh = batteryAh * voltage;
  const sunHours = avgSunHours ?? 4.5;

  const solarEfficiency = 0.75;
  const totalSolarWh = sunHours * solarWatts * solarEfficiency;

  const sunrise = 6;
  const sunset = sunrise + sunHours;
  const solarHours = Math.max(1, sunset - sunrise);
  const solarWhPerHour = totalSolarWh / solarHours;

  const hourlyLoadWh: number[] = new Array(24).fill(0);

  for (const load of allLoads) {
    if (!load.enabled) continue;
    const hours = getEffectiveHours(load, season, overrides);
    const dailyWh = calcDailyWh(load);

    let startHour = 8;
    let endHour = 20;

    if (load.category === "Lighting") { startHour = 18; endHour = 23; }
    else if (load.category === "Refrigeration") { startHour = 0; endHour = 24; }
    else if (load.category === "Climate" && load.seasons?.includes("summer")) { startHour = 10; endHour = 18; }
    else if (load.category === "Heating") { startHour = 18; endHour = 23; }
    else if (load.category === "Cooking") { startHour = 6; endHour = 9; }
    else if (load.category === "Entertainment") { startHour = 19; endHour = 23; }
    else if (load.category === "Electronics") { startHour = 8; endHour = 22; }

    if (endHour - startHour >= 24) {
      const whPerHour = dailyWh / 24;
      for (let h = 0; h < 24; h++) {
        hourlyLoadWh[h] += whPerHour;
      }
    } else {
      const runHours = Math.max(1, endHour - startHour);
      const whPerHour = dailyWh / runHours;
      for (let h = startHour; h < endHour && h < 24; h++) {
        hourlyLoadWh[h] += whPerHour;
      }
    }
  }

  const data: HourlyData[] = [];
  let currentSoc = 100;
  let cumulativeLoad = 0;
  let cumulativeSolar = 0;

  for (let hour = 0; hour < 24; hour++) {
    const loadWh = hourlyLoadWh[hour];
    const solarWh = (hour >= sunrise && hour < sunset) ? solarWhPerHour : 0;
    const netWh = solarWh - loadWh;
    const socChange = (netWh / batteryWh) * 100;
    currentSoc = Math.max(0, Math.min(100, currentSoc + socChange));
    cumulativeLoad += loadWh;
    cumulativeSolar += solarWh;

    data.push({
      hour,
      loadWh,
      solarWh,
      netWh,
      soc: currentSoc,
      cumulativeLoadWh: cumulativeLoad,
      cumulativeSolarWh: cumulativeSolar,
    });
  }

  return data;
}

export default function SocProjectionCurve({
  profile,
  color,
  currentSeason,
  batteryAh,
  voltage,
  solarWatts,
  avgSunHours,
  seasonalOverrides,
}: Props) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const hourlyData = useMemo(
    () => calculateHourlyData(profile.dcLoads, profile.acLoads, currentSeason, seasonalOverrides, batteryAh, voltage, solarWatts, avgSunHours),
    [profile, currentSeason, seasonalOverrides, batteryAh, voltage, solarWatts, avgSunHours]
  );

  const minSoc = useMemo(() => Math.min(100, ...hourlyData.map((d) => d.soc)), [hourlyData]);
  const maxLoadHour = useMemo(() => {
    let maxLoad = 0;
    let maxHour = 0;
    for (const d of hourlyData) {
      if (d.loadWh > maxLoad) {
        maxLoad = d.loadWh;
        maxHour = d.hour;
      }
    }
    return maxHour;
  }, [hourlyData]);

  const maxSolarHour = useMemo(() => {
    let maxSolar = 0;
    let maxHour = 0;
    for (const d of hourlyData) {
      if (d.solarWh > maxSolar) {
        maxSolar = d.solarWh;
        maxHour = d.hour;
      }
    }
    return maxHour;
  }, [hourlyData]);

  const formatHour = (h: number) => `${String(h).padStart(2, "0")}:00`;

  return (
    <div className="flex flex-col gap-5">
      {/* Math transparency banner */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 rounded-xl bg-surface-subtle border border-[#e8e3da] mb-1">
        <span className="text-[10px] font-semibold text-ink-muted"><i className="ri-information-line mr-1 text-[#e8a020]" />Inputs:</span>
        <span className="text-[10px] text-ink-muted bg-card border border-[#e8e3da] px-2 py-0.5 rounded-lg">
          <i className="ri-battery-charge-line mr-1" />{batteryAh}Ah × {voltage}V = {((batteryAh * voltage) / 1000).toFixed(1)}kWh
        </span>
        <span className="text-[10px] text-ink-muted bg-card border border-[#e8e3da] px-2 py-0.5 rounded-lg">
          <i className="ri-sun-line mr-1" />{solarWatts}W × {avgSunHours ?? 4.5}h × 75% = {Math.round(solarWatts * (avgSunHours ?? 4.5) * 0.75)}Wh
        </span>
        <span className="text-[10px] text-ink-muted bg-card border border-[#e8e3da] px-2 py-0.5 rounded-lg">
          <i className={`${SEASON_ICONS[currentSeason]} mr-1`} style={{ color: SEASON_COLORS[currentSeason] }} />{SEASON_LABELS[currentSeason]} season
        </span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className={`${SEASON_ICONS[currentSeason]} text-sm`} style={{ color: SEASON_COLORS[currentSeason] }} />
            <h2 className="text-sm font-bold text-ink">SOC Projection</h2>
            <span className="text-xs text-ink-muted">· {SEASON_LABELS[currentSeason]}</span>
          </div>
          <p className="text-xs text-ink-muted">
            {batteryAh}Ah · {voltage}V = {((batteryAh * voltage) / 1000).toFixed(1)}kWh battery · {solarWatts}W solar · {avgSunHours ?? 4.5}h sun
          </p>
        </div>
        {minSoc < 20 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
            <i className="ri-error-warning-line text-xs" style={{ color: "var(--color-danger)" }} />
            <span className="text-xs" style={{ color: "var(--color-danger)" }}>SOC drops to {minSoc.toFixed(0)}%</span>
          </div>
        )}
        {minSoc >= 50 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
            <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
            <span className="text-xs" style={{ color: "var(--color-success)" }}>Healthy SOC curve</span>
          </div>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl p-3 border border-surface-border bg-card">
          <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">Start SOC</p>
          <p className="text-lg font-bold text-ink">100%</p>
          <p className="text-[10px] text-ink-faint">Assumed full at sunrise</p>
        </div>
        <div className="rounded-xl p-3 border border-surface-border bg-card">
          <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">Min SOC</p>
          <p className={`text-lg font-bold`} style={{ color: minSoc >= 50 ? "var(--color-success)" : minSoc >= 20 ? "var(--color-warning)" : "var(--color-danger)" }}>
            {minSoc.toFixed(0)}%
          </p>
          <p className="text-[10px] text-ink-faint">At {formatHour(hourlyData.findIndex((d) => d.soc === minSoc))}</p>
        </div>
        <div className="rounded-xl p-3 border border-surface-border bg-card">
          <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">Daily Load</p>
          <p className="text-lg font-bold text-ink">
            {hourlyData[23].cumulativeLoadWh >= 1000
              ? `${(hourlyData[23].cumulativeLoadWh / 1000).toFixed(1)}kWh`
              : `${Math.round(hourlyData[23].cumulativeLoadWh)}Wh`}
          </p>
          <p className="text-[10px] text-ink-faint">Peak at {formatHour(maxLoadHour)}</p>
        </div>
        <div className="rounded-xl p-3 border border-surface-border bg-card">
          <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">Solar Gen</p>
          <p className="text-lg font-bold" style={{ color: "var(--color-success)" }}>
            {hourlyData[23].cumulativeSolarWh >= 1000
              ? `${(hourlyData[23].cumulativeSolarWh / 1000).toFixed(1)}kWh`
              : `${Math.round(hourlyData[23].cumulativeSolarWh)}Wh`}
          </p>
          <p className="text-[10px] text-ink-faint">Peak at {formatHour(maxSolarHour)}</p>
        </div>
      </div>

      {/* SOC Curve */}
      <div className="rounded-xl border border-surface-border bg-card p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">State of Charge Over 24 Hours</p>
          <p className="text-[10px] text-ink-faint">
            {hoveredHour !== null
              ? `${formatHour(hoveredHour)} · SOC: ${hourlyData[hoveredHour].soc.toFixed(0)}% · Load: ${Math.round(hourlyData[hoveredHour].loadWh)}Wh · Solar: ${Math.round(hourlyData[hoveredHour].solarWh)}Wh`
              : "Hover for details"}
          </p>
        </div>

        {/* Chart area */}
        <div className="relative h-48">
          {/* Grid lines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
            {[100, 75, 50, 25, 0].map((pct) => (
              <div key={pct} className="flex items-center gap-2">
                <span className="text-[9px] text-ink-faint w-6 text-right">{pct}%</span>
                <div className="flex-1 border-t border-[#f0ece4]" />
              </div>
            ))}
          </div>

          {/* SOC area */}
          <svg className="absolute inset-0 pl-8" viewBox="0 0 24 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="socGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.3" />
                <stop offset="100%" stopColor={color} stopOpacity="0.05" />
              </linearGradient>
            </defs>
            <path
              d={`M0,${100 - hourlyData[0].soc} ${hourlyData.map((d, i) => `L${i},${100 - d.soc}`).join(" ")} L24,${100 - hourlyData[23].soc} L24,100 L0,100 Z`}
              fill="url(#socGradient)"
            />
            <path
              d={`M0,${100 - hourlyData[0].soc} ${hourlyData.map((d, i) => `L${i},${100 - d.soc}`).join(" ")}`}
              fill="none"
              stroke={color}
              strokeWidth="0.5"
            />
            {/* Critical threshold line at 20% */}
            <line x1="0" y1="80" x2="24" y2="80" stroke="rgba(239,68,68,0.3)" strokeWidth="0.3" strokeDasharray="1,1" />
            {/* Warning threshold line at 50% */}
            <line x1="0" y1="50" x2="24" y2="50" stroke="rgba(245,158,11,0.2)" strokeWidth="0.3" strokeDasharray="1,1" />
          </svg>

          {/* Hover overlay */}
          <div className="absolute inset-0 pl-8 flex">
            {HOURS.map((h) => (
              <div
                key={h}
                className="flex-1 cursor-crosshair"
                onMouseEnter={() => setHoveredHour(h)}
                onMouseLeave={() => setHoveredHour(null)}
              />
            ))}
          </div>

          {/* Hover indicator */}
          {hoveredHour !== null && (
            <div
              className="absolute top-0 bottom-0 w-px bg-[#e0dbd0] pointer-events-none"
              style={{ left: `calc(${((hoveredHour / 24) * 100)}% + 2rem)` }}
            />
          )}
        </div>

        {/* X-axis */}
        <div className="flex justify-between mt-2 pl-8">
          {["00:00", "06:00", "12:00", "18:00", "23:00"].map((t) => (
            <span key={t} className="text-[9px] text-ink-faint">{t}</span>
          ))}
        </div>
      </div>

      {/* Hourly breakdown */}
      <div className="border border-surface-border rounded-xl overflow-hidden bg-card">
        <div className="px-4 py-3 border-b border-surface-border bg-surface">
          <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">Hourly Breakdown</p>
        </div>
        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-px bg-[#f0ece4]">
          {hourlyData.map((d) => {
            const isCritical = d.soc < 20;
            const isWarning = d.soc < 50 && d.soc >= 20;
            const hasSolar = d.solarWh > 0;

            return (
              <div
                key={d.hour}
                className={`p-2`}
              style={isCritical ? { background: "color-mix(in srgb, var(--color-danger) 6%, transparent)" } : isWarning ? { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)" } : { background: "white" }}
              >
                <p className="text-[9px] text-ink-faint text-center">{formatHour(d.hour)}</p>
                <p className={`text-xs font-bold text-center`} style={{ color: isCritical ? "var(--color-danger)" : isWarning ? "var(--color-warning)" : "var(--color-ink)" }}>
                  {d.soc.toFixed(0)}%
                </p>
                <div className="flex items-center justify-center gap-1 mt-0.5">
                  {hasSolar && (
                    <span className="text-[8px]" style={{ color: "var(--color-success)" }}>+{Math.round(d.solarWh)}</span>
                  )}
                  {d.loadWh > 0 && (
                    <span className="text-[8px] text-ink-faint">-{Math.round(d.loadWh)}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Insights */}
      {minSoc < 20 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
          <i className="ri-error-warning-line text-xs mt-0.5" style={{ color: "var(--color-danger)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Critical: Battery will be depleted</p>
            <p className="text-[11px]" style={{ color: "var(--color-danger)" }}>
              Based on your load plan and {avgSunHours ?? 4.5}h of sun, your battery would reach {minSoc.toFixed(0)}% SOC.
              Consider reducing loads, adding solar capacity, or increasing battery size.
            </p>
          </div>
        </div>
      )}

      {minSoc >= 20 && minSoc < 50 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <i className="ri-alert-line text-xs mt-0.5" style={{ color: "var(--color-warning)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Warning: Low SOC period</p>
            <p className="text-[11px]" style={{ color: "var(--color-warning)" }}>
              Your battery drops to {minSoc.toFixed(0)}% at its lowest point. This is manageable but leaves little margin for cloudy days.
            </p>
          </div>
        </div>
      )}

      {hourlyData[23].soc >= 100 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-success) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <i className="ri-check-line text-xs mt-0.5" style={{ color: "var(--color-success)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Solar surplus</p>
            <p className="text-[11px]" style={{ color: "var(--color-success)" }}>
              Your solar array produces more than your loads consume. You end the day at {hourlyData[23].soc.toFixed(0)}% SOC.
              Consider adding more loads or reducing solar capacity.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}