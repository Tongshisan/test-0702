/**
 * MorningStrategyNudge — fires at 7am each day, shows today's strategy with one-tap dismiss.
 * 
 * Shown once per day when:
 * - It's between 7am and 10am (prime setup window)
 * - User hasn't dismissed it yet today
 * - User has solar panels configured
 */

import { useState, useEffect, useMemo } from "react";
import type { AtomicSolarArray } from "@/lib/atomicComponents";
import type { HourlySolarSlot, DailySolarSummary } from "@/hooks/useRigSolarForecast";
import { systemHasBlanket, systemFixedSolarW, systemBlanketSolarW } from "@/lib/componentsBridge";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  nowHour: number;
  rig: OffGridSystem | null;
  solarToday: DailySolarSummary | null;
  solarHourlyToday: HourlySolarSlot[];
  locationLat: number | null;
  locationName?: string | null;
  totalLoadWhToday: number;
}

const NUDGE_KEY = "offgrid_morning_strategy_nudge_v1";

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function calcSolarAzimuth(lat: number, hour: number): { azimuth: number; direction: string } {
  const dayOfYear = new Date().getDate() + [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][new Date().getMonth()];
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const hourAngle = 15 * (hour - 12);
  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);
  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));
  if (elevation <= 0) {
    const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    return { azimuth: lat >= 0 ? 180 : 0, direction: lat >= 0 ? "S" : "N" };
  }
  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(toRad(elevation))) /
    (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let az = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
  if (hourAngle > 0) az = 360 - az;
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const direction = dirs[Math.round(az / 22.5) % 16];
  return { azimuth: Math.round(az), direction };
}

function fmtWh(wh: number): string {
  if (wh >= 1000) return `${(wh / 1000).toFixed(1)}kWh`;
  return `${Math.round(wh)}Wh`;
}

export default function MorningStrategyNudge({
  nowHour,
  rig,
  solarToday,
  solarHourlyToday,
  locationLat,
  locationName,
  totalLoadWhToday,
}: Props) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      const stored = localStorage.getItem(NUDGE_KEY);
      if (!stored) return false;
      const today = new Date().toDateString();
      return stored === today;
    } catch {
      return false;
    }
  });

  // Only show between 7am and 10am, not dismissed, have solar
  const hasSolar = !!rig && (systemFixedSolarW(rig) > 0 || systemBlanketSolarW(rig) > 0);
  const shouldShow = nowHour >= 7 && nowHour < 10 && !dismissed && hasSolar;

  const handleDismiss = () => {
    try {
      localStorage.setItem(NUDGE_KEY, new Date().toDateString());
    } catch { /* ignore */ }
    setDismissed(true);
  };

  const strategy = useMemo(() => {
    if (!rig || !solarToday) return null;
    const lat = locationLat ?? -35;
    const hasBlanket = systemHasBlanket(rig);
    const roofW = systemFixedSolarW(rig);
    const blanketW = systemBlanketSolarW(rig);

    // Total Wh available today
    const totalWh = solarToday.totalWh;
    const remaining = solarHourlyToday.filter((s) => s.hour > nowHour);
    const remainingWh = remaining.reduce((s, d) => s + d.clippedPowerW, 0);

    // Roof covers load?
    const roofDailyEstimate = roofW * 5.0 * 0.78;
    const roofCoversLoad = totalLoadWhToday > 0 && roofDailyEstimate >= totalLoadWhToday;

    // Current sun direction
    const { direction: sunDir } = calcSolarAzimuth(lat, nowHour);

    // Is it a good solar day?
    const cloudCover = solarToday.cloudCoverMean ?? 30;
    const goodDay = cloudCover < 50;

    // Build strategy lines
    const lines: { icon: string; text: string; color: string }[] = [];

    // Line 1: Day outlook
    if (totalWh > 0) {
      lines.push({
        icon: goodDay ? "ri-sun-line" : "ri-cloud-line",
        text: `${solarToday.conditionLabel} — ~${fmtWh(totalWh)} expected today${totalLoadWhToday > 0 ? ` (you use ~${fmtWh(totalLoadWhToday)})` : ""}`,
        color: goodDay ? "var(--color-warning)" : "var(--color-ink-muted)",
      });
    }

    // Line 2: Roof coverage
    if (roofW > 0) {
      if (roofCoversLoad) {
        lines.push({
          icon: "ri-home-2-line",
          text: `Roof (${roofW}W) covers your load — collecting automatically`,
          color: "var(--color-success)",
        });
      } else if (totalLoadWhToday > 0) {
        const gap = Math.round(totalLoadWhToday - roofDailyEstimate);
        lines.push({
          icon: "ri-home-2-line",
          text: `Roof (${roofW}W) leaves a ~${fmtWh(gap)} gap today${hasBlanket ? " — deploy blanket to close it" : ""}`,
          color: "var(--color-warning)",
        });
      }
    }

    // Line 3: Blanket direction
    if (hasBlanket && blanketW > 0) {
      lines.push({
        icon: "ri-compass-3-line",
        text: `Face blanket ${sunDir} now — sun tracking ${lat < 0 ? "north" : "south"} through the day`,
        color: "var(--color-warning)",
      });
    }

    return { lines, hasBlanket, blanketW, roofW, remainingWh };
  }, [rig, solarToday, solarHourlyToday, nowHour, locationLat, totalLoadWhToday]);

  if (!shouldShow || !strategy) return null;

  return (
    <div
      className="rounded-2xl border mb-4 overflow-hidden"
      style={{
        background: "color-mix(in srgb, var(--color-warning) 4%, var(--color-card))",
        borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border-light))",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "color-mix(in srgb, var(--color-warning) 15%, var(--color-border-light))" }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg"
            style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
          >
            <i className="ri-sun-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              Today&apos;s solar strategy
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {locationName ?? "Your location"} · {nowHour}:00 am
            </p>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
            color: "var(--color-warning)",
            border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
          }}
        >
          <i className="ri-check-line text-[10px]" />
          Got it
        </button>
      </div>

      {/* Strategy lines */}
      <div className="px-4 py-3 flex flex-col gap-2">
        {strategy.lines.map((line, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <div
              className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5"
              style={{ background: `color-mix(in srgb, ${line.color} 10%, transparent)` }}
            >
              <i className={`${line.icon} text-[10px]`} style={{ color: line.color }} />
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink)" }}>
              {line.text}
            </p>
          </div>
        ))}
        {strategy.hasBlanket && (
          <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            Tap &ldquo;Charging strategy&rdquo; below for full positioning advice
          </p>
        )}
      </div>
    </div>
  );
}