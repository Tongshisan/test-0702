// ... existing code ...
import { useState, useMemo, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { LoadItem, Season, SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

interface SocReading {
  timestamp: string;
  soc: number;
  source: "monitoring" | "checkin";
}

interface HourlyData {
  hour: number;
  loadWh: number;
  solarWh: number;
  netWh: number;
  soc: number;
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

function calculatePlannedCurve(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  season: Season,
  overrides: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }> | undefined,
  batteryAh: number,
  voltage: number,
  solarWatts: number,
  avgSunHours: number | null,
): number[] {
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

  const curve: number[] = [];
  let currentSoc = 100;

  for (let hour = 0; hour < 24; hour++) {
    const loadWh = hourlyLoadWh[hour];
    const solarWh = (hour >= sunrise && hour < sunset) ? solarWhPerHour : 0;
    const netWh = solarWh - loadWh;
    const socChange = (netWh / batteryWh) * 100;
    currentSoc = Math.max(0, Math.min(100, currentSoc + socChange));
    curve.push(currentSoc);
  }

  return curve;
}

interface Props {
  systemId: string;
  profile: SavedLoadProfile;
  batteryAh: number;
  voltage: number;
  solarWatts: number;
  avgSunHours: number | null;
  seasonalOverrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>;
  color: string;
}

export default function SocAccuracyTracker({
  systemId,
  profile,
  batteryAh,
  voltage,
  solarWatts,
  avgSunHours,
  seasonalOverrides,
  color,
}: Props) {
  const [readings, setReadings] = useState<SocReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("7d");

  const plannedSocCurve = useMemo(
    () => calculatePlannedCurve(profile.dcLoads, profile.acLoads, "summer", seasonalOverrides, batteryAh, voltage, solarWatts, avgSunHours),
    [profile, seasonalOverrides, batteryAh, voltage, solarWatts, avgSunHours]
  );

  // Load actual SOC readings
  useEffect(() => {
    const loadReadings = async () => {
      setLoading(true);
      try {
        const daysAgo = timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 90;
        const cutoff = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

        const { data: monitoringData } = await supabase
          .from("monitoring_readings")
          .select("timestamp, soc")
          .eq("system_id", systemId)
          .gte("timestamp", cutoff)
          .order("timestamp", { ascending: true });

        const { data: checkinData } = await supabase
          .from("soc_history")
          .select("checked_in_at, soc_percent")
          .eq("system_id", systemId)
          .gte("checked_in_at", cutoff)
          .order("checked_in_at", { ascending: true });

        const combined: SocReading[] = [];

        if (monitoringData) {
          combined.push(...monitoringData.map((r) => ({
            timestamp: r.timestamp as string,
            soc: r.soc as number,
            source: "monitoring" as const,
          })));
        }

        if (checkinData) {
          combined.push(...checkinData.map((r) => ({
            timestamp: r.checked_in_at as string,
            soc: r.soc_percent as number,
            source: "checkin" as const,
          })));
        }

        combined.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        setReadings(combined);
      } catch {
        // Silent fail
      } finally {
        setLoading(false);
      }
    };

    loadReadings();
  }, [systemId, timeRange]);

  // Calculate accuracy metrics
  const metrics = useMemo(() => {
    if (readings.length === 0) return null;

    const hourlyActuals: Record<number, number[]> = {};
    for (const reading of readings) {
      const hour = new Date(reading.timestamp).getHours();
      if (!hourlyActuals[hour]) hourlyActuals[hour] = [];
      hourlyActuals[hour].push(reading.soc);
    }

    const avgActuals: Record<number, number> = {};
    for (const [hour, values] of Object.entries(hourlyActuals)) {
      avgActuals[parseInt(hour)] = values.reduce((a, b) => a + b, 0) / values.length;
    }

    let totalError = 0;
    let comparedHours = 0;
    let within10Pct = 0;

    for (let h = 0; h < 24; h++) {
      if (avgActuals[h] !== undefined && plannedSocCurve[h] !== undefined) {
        const error = Math.abs(avgActuals[h] - plannedSocCurve[h]);
        totalError += error;
        comparedHours++;
        if (error <= 10) within10Pct++;
      }
    }

    const accuracy = comparedHours > 0 ? (within10Pct / comparedHours) * 100 : 0;
    const avgError = comparedHours > 0 ? totalError / comparedHours : 0;

    const midPoint = Math.floor(readings.length / 2);
    const firstHalf = readings.slice(0, midPoint);
    const secondHalf = readings.slice(midPoint);

    const firstAvg = firstHalf.length > 0
      ? firstHalf.reduce((s, r) => s + r.soc, 0) / firstHalf.length
      : 0;
    const secondAvg = secondHalf.length > 0
      ? secondHalf.reduce((s, r) => s + r.soc, 0) / secondHalf.length
      : 0;

    const trend = secondAvg > firstAvg ? "improving" : secondAvg < firstAvg ? "declining" : "stable";

    return {
      accuracy,
      avgError,
      comparedHours,
      within10Pct,
      totalReadings: readings.length,
      monitoringCount: readings.filter((r) => r.source === "monitoring").length,
      checkinCount: readings.filter((r) => r.source === "checkin").length,
      trend,
      firstAvg,
      secondAvg,
      avgActuals,
    };
  }, [readings, plannedSocCurve]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(255,255,255,0.1)", borderTopColor: color }} />
        <span className="text-xs text-white/30">Loading SOC history...</span>
      </div>
    );
  }

  if (readings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-white/5 border border-white/10 mb-4">
          <i className="ri-line-chart-line text-white/30 text-xl" />
        </div>
        <p className="text-sm font-semibold text-white/60 mb-1">No SOC data yet</p>
        <p className="text-xs text-white/30 max-w-sm mb-4">
          Connect live monitoring (Victron/Renogy) or check in your SOC manually to see how accurate your plan is.
        </p>
        <div className="flex gap-2">
          <a
            href="/monitoring-connect"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: color }}
          >
            <i className="ri-wifi-line text-xs" />
            Connect Monitoring
          </a>
          <a
            href={`/rigs/${systemId}`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-white/10 text-white/50 hover:text-white/70 transition-all cursor-pointer whitespace-nowrap"
          >
            <i className="ri-edit-line text-xs" />
            Check In SOC
          </a>
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className="ri-line-chart-line text-sm" style={{ color }} />
            <h2 className="text-sm font-bold text-white">Plan vs Actual</h2>
          </div>
          <p className="text-xs text-white/35">
            {metrics.totalReadings} readings · {metrics.monitoringCount} live · {metrics.checkinCount} check-ins
          </p>
        </div>
        <div className="flex gap-1 bg-white/5 border border-white/8 rounded-lg p-0.5">
          {(["7d", "30d", "90d"] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 rounded-md text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                timeRange === range ? "bg-white/10 text-white" : "text-white/40 hover:text-white/60"
              }`}
            >
              {range === "7d" ? "7 days" : range === "30d" ? "30 days" : "90 days"}
            </button>
          ))}
        </div>
      </div>

      {/* Accuracy score */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl p-3 border border-white/8 bg-white/[0.02]">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-1">Accuracy</p>
          <p className={`text-lg font-bold`} style={{ color: metrics.accuracy >= 80 ? "var(--color-success)" : metrics.accuracy >= 50 ? "var(--color-warning)" : "var(--color-danger)" }}>
            {metrics.accuracy.toFixed(0)}%
          </p>
          <p className="text-[10px] text-white/25">
            {metrics.within10Pct} of {metrics.comparedHours} hours within 10%
          </p>
        </div>
        <div className="rounded-xl p-3 border border-white/8 bg-white/[0.02]">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-1">Avg Error</p>
          <p className="text-lg font-bold text-white">±{metrics.avgError.toFixed(1)}%</p>
          <p className="text-[10px] text-white/25">Between planned and actual</p>
        </div>
        <div className="rounded-xl p-3 border border-white/8 bg-white/[0.02]">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-1">Trend</p>
          <p className={`text-lg font-bold`} style={{ color: metrics.trend === "improving" ? "var(--color-success)" : metrics.trend === "declining" ? "var(--color-danger)" : "white" }}>
            {metrics.trend === "improving" ? "↑ Improving" : metrics.trend === "declining" ? "↓ Declining" : "→ Stable"}
          </p>
          <p className="text-[10px] text-white/25">
            {metrics.firstAvg.toFixed(0)}% → {metrics.secondAvg.toFixed(0)}% SOC avg
          </p>
        </div>
        <div className="rounded-xl p-3 border border-white/8 bg-white/[0.02]">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-1">Data Source</p>
          <p className="text-lg font-bold text-white">
            {metrics.monitoringCount > 0 ? "Live" : "Check-ins"}
          </p>
          <p className="text-[10px] text-white/25">
            {metrics.monitoringCount > 0
              ? `${metrics.monitoringCount} live readings`
              : `${metrics.checkinCount} manual check-ins`}
          </p>
        </div>
      </div>

      {/* Overlay chart */}
      <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider">Planned vs Actual SOC</p>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded-full" style={{ backgroundColor: color }} />
              <span className="text-[10px] text-white/40">Planned</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded-full bg-[var(--color-success)]" />
              <span className="text-[10px] text-white/40">Actual</span>
            </div>
          </div>
        </div>

        <div className="relative h-48">
          {/* Grid lines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
            {[100, 75, 50, 25, 0].map((pct) => (
              <div key={pct} className="flex items-center gap-2">
                <span className="text-[9px] text-white/20 w-6 text-right">{pct}%</span>
                <div className="flex-1 border-t border-white/5" />
              </div>
            ))}
          </div>

          {/* Planned curve */}
          <svg className="absolute inset-0 pl-8" viewBox="0 0 24 100" preserveAspectRatio="none">
            <path
              d={`M0,${100 - plannedSocCurve[0]} ${plannedSocCurve.map((s, i) => `L${i},${100 - s}`).join(" ")}`}
              fill="none"
              stroke={color}
              strokeWidth="0.3"
              strokeDasharray="2,2"
              opacity="0.5"
            />
          </svg>

          {/* Actual curve */}
          <svg className="absolute inset-0 pl-8" viewBox="0 0 24 100" preserveAspectRatio="none">
            {Object.entries(metrics.avgActuals).map(([hour, soc], i, arr) => {
              const h = parseInt(hour);
              const nextH = i < arr.length - 1 ? parseInt(arr[i + 1][0]) : h + 1;
              const nextSoc = i < arr.length - 1 ? arr[i + 1][1] : soc;
              return (
                <line
                  key={hour}
                  x1={h}
                  y1={100 - soc}
                  x2={nextH}
                  y2={100 - nextSoc}
                  stroke="#34d399"
                  strokeWidth="0.5"
                />
              );
            })}
            {/* Data points */}
            {Object.entries(metrics.avgActuals).map(([hour, soc]) => (
              <circle
                key={`point-${hour}`}
                cx={parseInt(hour)}
                cy={100 - soc}
                r="0.8"
                fill="#34d399"
              />
            ))}
          </svg>
        </div>

        <div className="flex justify-between mt-2 pl-8">
          {["00:00", "06:00", "12:00", "18:00", "23:00"].map((t) => (
            <span key={t} className="text-[9px] text-white/20">{t}</span>
          ))}
        </div>
      </div>

      {/* Insights */}
      {metrics.accuracy < 50 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
          <i className="ri-error-warning-line text-[var(--color-warning)] text-xs mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[var(--color-warning)]">Plan needs adjustment</p>
            <p className="text-[11px] text-[var(--color-warning)]/70">
              Your actual SOC only matches the plan {metrics.accuracy.toFixed(0)}% of the time.
              Your loads might be running longer than planned, or your solar generation is different from the estimate.
            </p>
          </div>
        </div>
      )}

      {metrics.trend === "declining" && metrics.secondAvg < metrics.firstAvg - 10 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
          <i className="ri-arrow-down-line text-[var(--color-danger)] text-xs mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[var(--color-danger)]">SOC trend declining</p>
            <p className="text-[11px] text-[var(--color-danger)]/70">
              Your average SOC has dropped from {metrics.firstAvg.toFixed(0)}% to {metrics.secondAvg.toFixed(0)}%.
              This could indicate battery degradation, increased loads, or reduced solar performance.
            </p>
          </div>
        </div>
      )}

      {metrics.accuracy >= 80 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
          <i className="ri-check-line text-[var(--color-success)] text-xs mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[var(--color-success)]">Plan is accurate</p>
            <p className="text-[11px] text-[var(--color-success)]/70">
              Your actual SOC matches the plan {metrics.accuracy.toFixed(0)}% of the time. Great job calibrating your loads!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
