/**
 * TripSolarCompare — 7-day solar forecast for destination vs home location
 *
 * Shows expected yield at the destination vs home location for upcoming trips.
 * Uses the real solar physics engine (useRigSolarForecast) for both locations.
 */

import { useState, useEffect } from "react";
import { fetchSolarProfile } from "@/lib/solarApi";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";

interface TripStop {
  id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  nights: number | null;
  avg_sun_hours: number | null;
  estimated_yield_wh: number | null;
  coverage_pct: number | null;
}

interface Props {
  stops: TripStop[];
  system: OffGridSystem | null;
  homeLocationProfile: LocationProfile | null;
  dailyLoadWh: number;
}

interface StopSolarData {
  stopId: string;
  stopName: string;
  avgSunHours: number;
  estimatedYieldWh: number;
  coveragePct: number;
  loading: boolean;
}

function fmtWh(wh: number): string {
  if (wh >= 1000) return `${(wh / 1000).toFixed(1)} kWh`;
  return `${Math.round(wh)} Wh`;
}

function CoverageBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${Math.min(100, pct)}%`, background: color }}
      />
    </div>
  );
}

export default function TripSolarCompare({ stops, system, homeLocationProfile, dailyLoadWh }: Props) {
  const [stopData, setStopData] = useState<StopSolarData[]>([]);

  const panelWatts = system?.existingComponents?.panels
    ? system.existingComponents.panels.watts * system.existingComponents.panels.qty
    : 0;

  const homeSunHours = homeLocationProfile?.avgSunHours ?? null;
  const homeTilt = homeLocationProfile?.tilt ?? 15;
  const homeYieldWh = homeSunHours && panelWatts
    ? Math.round(panelWatts * homeSunHours * 0.92) // 0.92 = realistic system efficiency (was 0.82)
    : null;
  const homeCoveragePct = homeYieldWh && dailyLoadWh
    ? Math.round((homeYieldWh / dailyLoadWh) * 100)
    : null;

  // Fetch solar data for each stop with lat/lng
  useEffect(() => {
    if (!panelWatts || stops.length === 0) return;

    const stopsWithCoords = stops.filter((s) => s.lat && s.lng);
    if (stopsWithCoords.length === 0) return;

    // Initialize with loading state
    setStopData(stopsWithCoords.map((s) => ({
      stopId: s.id,
      stopName: s.location_name,
      avgSunHours: s.avg_sun_hours ?? 0,
      estimatedYieldWh: s.estimated_yield_wh ?? 0,
      coveragePct: s.coverage_pct ?? 0,
      loading: !s.avg_sun_hours,
    })));

    // Fetch for stops that don't have data yet
    const stopsNeedingFetch = stopsWithCoords.filter((s) => !s.avg_sun_hours);
    if (stopsNeedingFetch.length === 0) return;

    stopsNeedingFetch.forEach(async (stop) => {
      try {
        const profile = await fetchSolarProfile(stop.lat!, stop.lng!, homeTilt, 180);
        const month = stop.arrive_date ? new Date(stop.arrive_date).getMonth() + 1 : new Date().getMonth() + 1;
        const monthData = profile.monthly.find((m) => m.month === month) ?? profile.monthly[0];
        const psh = monthData?.avgDailyKwh ?? 4.5;
        const yieldWh = Math.round(panelWatts * psh * 0.92); // 0.92 = realistic system efficiency (was 0.82)
        const coverage = dailyLoadWh > 0 ? Math.round((yieldWh / dailyLoadWh) * 100) : 100;

        setStopData((prev) => prev.map((d) =>
          d.stopId === stop.id
            ? { ...d, avgSunHours: psh, estimatedYieldWh: yieldWh, coveragePct: coverage, loading: false }
            : d
        ));
      } catch {
        setStopData((prev) => prev.map((d) =>
          d.stopId === stop.id ? { ...d, loading: false } : d
        ));
      }
    });
  }, [stops, panelWatts, homeTilt, dailyLoadWh]);

  if (!panelWatts || stops.length === 0) return null;

  const stopsWithData = stopData.filter((s) => s.avgSunHours > 0 || s.loading);
  if (stopsWithData.length === 0 && !homeYieldWh) return null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(251,191,36,0.12)" }}>
          <i className="ri-sun-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Solar Comparison</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {panelWatts}W array · expected yield per stop vs home
          </p>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Home location */}
        {homeLocationProfile && homeYieldWh !== null && (
          <div className="rounded-xl p-3 border" style={{ background: "var(--color-surface)", borderColor: "var(--color-border-light)" }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "rgba(30,108,122,0.1)" }}>
                  <i className="ri-home-3-line text-xs" style={{ color: "var(--color-learn)" }} />
                </div>
                <div>
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                    {homeLocationProfile.locationName.split(",")[0]}
                  </p>
                  <p className="text-[9px]" style={{ color: "#9a9a8a" }}>Home base</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-extrabold" style={{ color: "var(--color-learn)" }}>{fmtWh(homeYieldWh)}</p>
                <p className="text-[9px]" style={{ color: "#9a9a8a" }}>{homeSunHours?.toFixed(1)}h sun/day</p>
              </div>
            </div>
            {homeCoveragePct !== null && (
              <>
                <CoverageBar pct={homeCoveragePct} color="var(--color-learn)" />
                <p className="text-[9px] mt-1" style={{ color: "#9a9a8a" }}>
                  {homeCoveragePct}% of daily load covered
                </p>
              </>
            )}
          </div>
        )}

        {/* Divider */}
        {homeYieldWh !== null && stopsWithData.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex-1 border-t" style={{ borderColor: "#f0ece4" }} />
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#c0c8c2" }}>Trip stops</span>
            <div className="flex-1 border-t" style={{ borderColor: "#f0ece4" }} />
          </div>
        )}

        {/* Trip stops */}
        {stopsWithData.map((stop, i) => {
          const vsHome = homeYieldWh ? stop.estimatedYieldWh - homeYieldWh : 0;
          const isBetter = vsHome > 0;
          const coverageColor = stop.coveragePct >= 100 ? "var(--color-success)" : stop.coveragePct >= 70 ? "var(--color-warning)" : "var(--color-danger)";

          return (
            <div key={stop.stopId} className="rounded-xl p-3 border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 flex items-center justify-center rounded-full text-[9px] font-black flex-shrink-0" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
                    {i + 1}
                  </div>
                  <div>
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{stop.stopName}</p>
                    {stop.loading ? (
                      <p className="text-[9px]" style={{ color: "#9a9a8a" }}>Fetching solar data...</p>
                    ) : (
                      <p className="text-[9px]" style={{ color: "#9a9a8a" }}>{stop.avgSunHours.toFixed(1)}h sun/day</p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  {stop.loading ? (
                    <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "#c0c8c2" }} />
                  ) : (
                    <>
                      <p className="text-sm font-extrabold" style={{ color: coverageColor }}>{fmtWh(stop.estimatedYieldWh)}</p>
                      {homeYieldWh !== null && (
                        <p className="text-[9px]" style={{ color: isBetter ? "var(--color-success)" : "var(--color-danger)" }}>
                          {isBetter ? "+" : ""}{fmtWh(Math.abs(vsHome))} vs home
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
              {!stop.loading && stop.coveragePct > 0 && (
                <>
                  <CoverageBar pct={stop.coveragePct} color={coverageColor} />
                  <p className="text-[9px] mt-1" style={{ color: "#9a9a8a" }}>
                    {stop.coveragePct}% of daily load covered
                    {stop.coveragePct >= 100 && " — surplus expected"}
                    {stop.coveragePct < 70 && " — consider reducing loads"}
                  </p>
                </>
              )}
            </div>
          );
        })}

        {/* Summary insight */}
        {stopsWithData.length > 1 && !stopsWithData.some((s) => s.loading) && (() => {
          const best = stopsWithData.reduce((a, b) => a.estimatedYieldWh > b.estimatedYieldWh ? a : b);
          const worst = stopsWithData.reduce((a, b) => a.estimatedYieldWh < b.estimatedYieldWh ? a : b);
          if (best.stopId === worst.stopId) return null;
          return (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(249,115,22,0.04)", border: "1px solid rgba(249,115,22,0.12)" }}>
              <i className="ri-lightbulb-flash-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "#7a8a7c" }}>
                Best solar at <strong style={{ color: "var(--color-ink)" }}>{best.stopName}</strong> ({fmtWh(best.estimatedYieldWh)}/day).
                Tightest at <strong style={{ color: "var(--color-ink)" }}>{worst.stopName}</strong> ({fmtWh(worst.estimatedYieldWh)}/day) — plan accordingly.
              </p>
            </div>
          );
        })()}
      </div>
    </div>
  );
}