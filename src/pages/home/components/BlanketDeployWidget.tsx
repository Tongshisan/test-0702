/**
 * BlanketDeployWidget — compact dashboard widget showing blanket deployment status
 *
 * Features:
 *   - "Deploy blanket now" / "Best in Xh" / "Solar window closed"
 *   - Blanket stored/deployed toggle — tracks real state, overrides inference
 *   - Live solar production from blanket array (when monitoring is connected)
 *   - Hidden when no blanket in rig
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { AtomicSolarArray } from "@/lib/atomicComponents";
import type { HourlySolarSlot } from "@/hooks/useRigSolarForecast";

const BLANKET_STATE_KEY = "offgrid_blanket_state_v1";

interface Props {
  solarArrays: AtomicSolarArray[];
  solarHourlyToday: HourlySolarSlot[];
  nowHour: number;
  locationLat: number | null;
  locationLon: number | null;
  locationName?: string;
  /** Live solar power from monitoring (W). When supplied, shows real blanket output. */
  liveSolarW?: number | null;
  /** Whether live monitoring is connected */
  isMonitoringConnected?: boolean;
}

function isBlanketArray(arr: AtomicSolarArray): boolean {
  return arr.mountType === "blanket-ground" || arr.mountType === "blanket-propped";
}

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function calcSolarElevation(lat: number, hour: number): number {
  const dayOfYear = new Date().getDate() + [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][new Date().getMonth()];
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const hourAngle = 15 * (hour - 12);
  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);
  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  return toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));
}

function fmtHour(h: number): string {
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

// ── Solar azimuth calculation (for reposition nudge) ─────────────────────
function calcSolarAzimuth(lat: number, hour: number): number {
  const dayOfYear = new Date().getDate() + [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][new Date().getMonth()];
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const hourAngle = 15 * (hour - 12);
  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);
  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));
  if (elevation <= 0) return lat >= 0 ? 180 : 0;
  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(toRad(elevation))) / (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let az = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
  if (hourAngle > 0) az = 360 - az;
  return Math.round(az);
}

function azimuthDiff(a: number, b: number): number {
  const d = Math.abs(a - b);
  return d > 180 ? 360 - d : d;
}

function azimuthToCompass(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16] ?? "N";
}

export default function BlanketDeployWidget({
  solarArrays,
  solarHourlyToday,
  nowHour,
  locationLat,
  locationLon,
  locationName,
  liveSolarW = null,
  isMonitoringConnected = false,
}: Props) {
  const navigate = useNavigate();

  // ── Blanket state toggle ──────────────────────────────────────────────
  // Persisted: { state, date, deployedAtHour?, deployedAzimuth?, lastRepositionHour?, deployedAngle? }
  const [blanketState, setBlanketState] = useState<"deployed" | "stored" | null>(() => {
    try {
      const stored = localStorage.getItem(BLANKET_STATE_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored) as { state: "deployed" | "stored"; date: string; deployedAtHour?: number; deployedAzimuth?: number; lastRepositionHour?: number; deployedAngle?: number };
      if (parsed.date !== new Date().toDateString()) return null;
      return parsed.state;
    } catch {
      return null;
    }
  });

  // User-entered blanket angle (degrees from horizontal)
  const [deployedAngle, setDeployedAngle] = useState<number | null>(() => {
    try {
      const stored = localStorage.getItem(BLANKET_STATE_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored) as { date: string; deployedAngle?: number };
      if (parsed.date !== new Date().toDateString()) return null;
      return typeof parsed.deployedAngle === "number" ? parsed.deployedAngle : null;
    } catch {
      return null;
    }
  });

  const saveAngle = useCallback((angle: number | null) => {
    setDeployedAngle(angle);
    try {
      const stored = localStorage.getItem(BLANKET_STATE_KEY);
      const entry: Record<string, unknown> = stored ? JSON.parse(stored) as Record<string, unknown> : {};
      entry.date = new Date().toDateString();
      if (angle !== null) {
        entry.deployedAngle = angle;
      } else {
        delete entry.deployedAngle;
      }
      localStorage.setItem(BLANKET_STATE_KEY, JSON.stringify(entry));
      // Dispatch event so solar forecast hook can pick up the new angle
      window.dispatchEvent(new CustomEvent("offgrid:blanket-angle-changed", { detail: { angle } }));
    } catch { /* ignore */ }
  }, []);

  const toggleBlanket = useCallback(() => {
    const next = blanketState === "deployed" ? "stored" : "deployed";
    setBlanketState(next);
    try {
      const entry: Record<string, unknown> = { state: next, date: new Date().toDateString() };
      // When deploying, record current hour and sun azimuth for reposition tracking
      if (next === "deployed" && locationLat !== null) {
        entry.deployedAtHour = nowHour;
        entry.deployedAzimuth = calcSolarAzimuth(locationLat, nowHour);
      }
      // Preserve deployedAngle if already set
      try {
        const stored = localStorage.getItem(BLANKET_STATE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Record<string, unknown>;
          if (typeof parsed.deployedAngle === "number") entry.deployedAngle = parsed.deployedAngle;
        }
      } catch { /* ignore */ }
      localStorage.setItem(BLANKET_STATE_KEY, JSON.stringify(entry));
    } catch { /* ignore */ }
  }, [blanketState, nowHour, locationLat]);

  const blanketArrays = useMemo(() => solarArrays.filter(isBlanketArray), [solarArrays]);
  const blanketWatts = useMemo(() => blanketArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0), [blanketArrays]);

  // ── Estimate blanket's share of live solar ───────────────────────────
  // Proportion = blanket Wp / total system Wp
  const totalSystemWp = useMemo(() => solarArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0), [solarArrays]);
  const blanketProportion = totalSystemWp > 0 ? blanketWatts / totalSystemWp : 0;
  const blanketLiveW = liveSolarW !== null && isMonitoringConnected && blanketProportion > 0
    ? Math.round(liveSolarW * blanketProportion)
    : null;

  const analysis = useMemo(() => {
    const lat = locationLat ?? -35;

    let sunriseHour: number | null = null;
    let sunsetHour: number | null = null;
    for (let h = 5; h <= 20; h++) {
      const el = calcSolarElevation(lat, h);
      if (el > 5) {
        if (sunriseHour === null) sunriseHour = h;
        sunsetHour = h;
      }
    }

    const solarOpen = sunriseHour !== null && sunsetHour !== null && nowHour >= sunriseHour && nowHour <= sunsetHour;
    const solarClosed = sunsetHour !== null && nowHour > sunsetHour;
    const preSunrise = sunriseHour !== null && nowHour < sunriseHour;

    const remaining = solarHourlyToday.filter((s) => s.hour > nowHour && s.clippedPowerW > 10);
    let bestHour: number | null = null;
    let bestW = 0;
    for (const slot of remaining) {
      if (slot.clippedPowerW > bestW) {
        bestW = slot.clippedPowerW;
        bestHour = slot.hour;
      }
    }

    const remainingWh = remaining.reduce((s, d) => s + d.clippedPowerW, 0);
    const hoursUntilBest = bestHour !== null ? bestHour - nowHour : null;

    // Optimal blanket angle: panel perpendicular to sun = 90° - elevation
    const currentElevation = calcSolarElevation(lat, nowHour);
    const optimalAngle = currentElevation > 0 ? Math.round(90 - currentElevation) : null;
    // Midday optimal: use noon elevation for a steady reference
    const noonElevation = calcSolarElevation(lat, 12);
    const noonOptimalAngle = noonElevation > 0 ? Math.round(90 - noonElevation) : null;

    return {
      solarOpen,
      solarClosed,
      preSunrise,
      sunriseHour,
      sunsetHour,
      bestHour,
      hoursUntilBest,
      remainingWh,
      optimalAngle,
      noonOptimalAngle,
    };
  }, [locationLat, nowHour, solarHourlyToday]);

  const { solarOpen, solarClosed, preSunrise, sunriseHour, bestHour, hoursUntilBest, remainingWh, optimalAngle, noonOptimalAngle } = analysis;

  // ── Reposition reminder ──────────────────────────────────────────────────
  // If blanket was manually deployed, sun has shifted >45° since, and it's been
  // at least 1 hour since last reposition — nudge the user.
  const repositionNeeded = useMemo(() => {
    if (!solarOpen || blanketState !== "deployed" || locationLat === null) return null;
    try {
      const stored = localStorage.getItem(BLANKET_STATE_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored) as { deployedAtHour?: number; deployedAzimuth?: number; lastRepositionHour?: number };
      if (parsed.deployedAzimuth == null || parsed.deployedAtHour == null) return null;
      // Only nudge if deployed at least 1 hour ago
      if (nowHour - parsed.deployedAtHour < 1) return null;
      // Only nudge once per hour
      if (parsed.lastRepositionHour != null && parsed.lastRepositionHour >= nowHour) return null;
      const currentAz = calcSolarAzimuth(locationLat, nowHour);
      const diff = azimuthDiff(parsed.deployedAzimuth, currentAz);
      if (diff <= 45) return null;
      const newDirection = azimuthToCompass(currentAz);
      return { diff, currentAz, newDirection, deployedAtHour: parsed.deployedAtHour };
    } catch {
      return null;
    }
  }, [solarOpen, blanketState, locationLat, nowHour]);

  // Reposition callback — update lastRepositionHour and reset deployedAzimuth
  const handleReposition = useCallback(() => {
    if (locationLat === null) return;
    try {
      const stored = localStorage.getItem(BLANKET_STATE_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored) as Record<string, unknown>;
      const currentAz = calcSolarAzimuth(locationLat, nowHour);
      parsed.lastRepositionHour = nowHour;
      parsed.deployedAzimuth = currentAz;
      parsed.deployedAtHour = nowHour;
      // Preserve deployed angle
      if (typeof parsed.deployedAngle !== "number" && deployedAngle !== null) {
        parsed.deployedAngle = deployedAngle;
      }
      localStorage.setItem(BLANKET_STATE_KEY, JSON.stringify(parsed));
    } catch { /* ignore */ }
  }, [locationLat, nowHour, deployedAngle]);

  if (blanketArrays.length === 0 || blanketWatts === 0) return null;

  // Determine the effective "is deployed" state — manual override > inference
  const isDeployed = blanketState === "deployed"
    ? true
    : blanketState === "stored"
    ? false
    : solarOpen; // inference: deployed when sun is up

  let statusText: string;
  let subText: string;
  let statusColor: string;
  let iconName: string;
  let urgency: "deploy" | "wait" | "done" | "active" | "ready" = "ready";

  if (solarClosed) {
    statusText = "Solar window closed";
    subText = "Store blanket for tomorrow";
    statusColor = "var(--color-ink-faint)";
    iconName = "ri-moon-line";
    urgency = "done";
  } else if (preSunrise && sunriseHour !== null) {
    statusText = `Deploy at ${fmtHour(sunriseHour)}`;
    subText = `Sun rises at ${fmtHour(sunriseHour)} — position facing east`;
    statusColor = "var(--color-warning)";
    iconName = "ri-sun-foggy-line";
    urgency = "wait";
  } else if (isDeployed && solarOpen) {
    if (blanketLiveW !== null) {
      statusText = `Blanket out · ${blanketLiveW}W now`;
      subText = `~${Math.round(remainingWh * blanketProportion)}Wh remaining · live monitoring`;
      statusColor = "var(--color-success)";
      iconName = "ri-flashlight-line";
      urgency = "active";
    } else {
      statusText = "Blanket deployed — collecting";
      subText = `~${Math.round(remainingWh * blanketProportion)}Wh estimated remaining today`;
      statusColor = "var(--color-success)";
      iconName = "ri-check-double-line";
      urgency = "active";
    }
  } else if (!isDeployed && solarOpen) {
    if (bestHour !== null && hoursUntilBest !== null && hoursUntilBest > 1) {
      statusText = `Best window in ${hoursUntilBest}h`;
      subText = `Peak at ${fmtHour(bestHour)} · ${Math.round(remainingWh)}Wh left today`;
      statusColor = "var(--color-warning)";
      iconName = "ri-timer-flash-line";
      urgency = "wait";
    } else {
      statusText = "Deploy blanket now";
      subText = `~${Math.round(remainingWh)}Wh still available · ${blanketWatts}W capacity`;
      statusColor = "var(--color-success)";
      iconName = "ri-sun-line";
      urgency = "deploy";
    }
  } else {
    statusText = "Blanket ready";
    subText = `${blanketWatts}W · check positioning`;
    statusColor = "var(--color-ink-muted)";
    iconName = "ri-sun-cloudy-line";
    urgency = "ready";
  }

  const toggleLabel = blanketState === "deployed" ? "Mark stored" : blanketState === "stored" ? "Mark deployed" : isDeployed ? "Mark stored" : "Mark deployed";
  const toggleIcon = blanketState === "deployed" || isDeployed ? "ri-inbox-2-line" : "ri-sun-line";

  return (
    <div
      className="rounded-2xl border px-4 py-3"
      style={{
        background: urgency === "deploy" || urgency === "active"
          ? "color-mix(in srgb, var(--color-success) 5%, var(--color-card))"
          : urgency === "wait"
          ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-card))"
          : "var(--color-card)",
        borderColor: urgency === "deploy" || urgency === "active"
          ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border-light))"
          : urgency === "wait"
          ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border-light))"
          : "var(--color-border-light)",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `color-mix(in srgb, ${statusColor} 10%, transparent)` }}
          >
            <i className={`${iconName} text-base`} style={{ color: statusColor }} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                {statusText}
              </p>
              {isMonitoringConnected && blanketLiveW !== null && (
                <span
                  className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}
                >
                  <span className="w-1 h-1 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                  Live
                </span>
              )}
              {blanketState !== null && (
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-ink) 5%, transparent)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border-light)" }}
                >
                  {blanketState === "deployed" ? "manually deployed" : "manually stored"}
                </span>
              )}
            </div>
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>
              {subText}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Toggle stored/deployed */}
          <button
            onClick={toggleBlanket}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{
              background: "var(--color-surface-muted)",
              color: "var(--color-ink-muted)",
              border: "1px solid var(--color-border-light)",
            }}
            title={toggleLabel}
          >
            <i className={`${toggleIcon} text-[10px]`} />
            {blanketState === "deployed" ? "Stored" : "Deployed"}
          </button>
          {/* Position button when solar is open */}
          {(urgency === "deploy" || urgency === "wait" || urgency === "active") && locationLat !== null && (
            <button
              onClick={() => navigate(
                `/panel-positioner?lat=${locationLat}&lon=${locationLon ?? 0}&name=${encodeURIComponent(locationName ?? "")}`
              )}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{
                background: `color-mix(in srgb, ${statusColor} 10%, transparent)`,
                color: statusColor,
                border: `1px solid color-mix(in srgb, ${statusColor} 25%, transparent)`,
              }}
            >
              <i className="ri-compass-3-line text-[10px]" />
              Position
            </button>
          )}
          <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: statusColor }}>
            {blanketWatts}W
          </span>
        </div>
      </div>

      {/* Deployed angle input — show when blanket is deployed and solar is open */}
      {isDeployed && solarOpen && optimalAngle !== null && (
        <div
          className="mt-3 flex items-center justify-between gap-3 px-3 py-2 rounded-xl"
          style={{
            background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))",
            border: "1px solid var(--color-border-light)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <i className="ri-tools-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-muted)" }} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                Best angle: ~{optimalAngle}° from flat
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                Prop blanket at {optimalAngle}° facing the sun for max output
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <label className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
              Got:
            </label>
            <input
              type="number"
              min={0}
              max={90}
              value={deployedAngle ?? ""}
              placeholder={`${optimalAngle}`}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "") { saveAngle(null); return; }
                const n = parseInt(v, 10);
                if (!isNaN(n) && n >= 0 && n <= 90) saveAngle(n);
              }}
              className="w-12 text-center text-[11px] font-bold rounded-md px-1 py-1"
              style={{
                background: "var(--color-card)",
                color: "var(--color-ink)",
                border: "1px solid var(--color-border-light)",
              }}
            />
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>°</span>
            {deployedAngle !== null && deployedAngle !== optimalAngle && (
              <span
                className="text-[8px] font-bold px-1.5 py-0.5 rounded"
                style={{
                  background: deployedAngle < optimalAngle ? "color-mix(in srgb, var(--color-warning) 10%, transparent)" : "color-mix(in srgb, var(--color-success) 10%, transparent)",
                  color: deployedAngle < optimalAngle ? "var(--color-warning)" : "var(--color-success)",
                }}
              >
                {deployedAngle < optimalAngle
                  ? `${Math.round((1 - Math.cos(toRad(optimalAngle - deployedAngle))) * 100)}% less`
                  : "close"}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Reposition nudge — sun has shifted >45° since deployment */}
      {repositionNeeded && (
        <div
          className="mt-3 flex items-center justify-between gap-3 px-3 py-2 rounded-xl"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <i className="ri-arrow-left-right-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                Sun shifted {repositionNeeded.diff}° since {fmtHour(repositionNeeded.deployedAtHour)}
              </p>
              <p className="text-[9px] truncate" style={{ color: "var(--color-ink-muted)" }}>
                Reposition blanket to face {repositionNeeded.newDirection} now
              </p>
            </div>
          </div>
          <button
            onClick={handleReposition}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
              color: "var(--color-warning)",
              border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)",
            }}
          >
            <i className="ri-compass-3-line text-[10px]" />
            Reposition
          </button>
        </div>
      )}

      {/* Persistent current-setup strip */}
      <div
        className="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl"
        style={{
          background: "color-mix(in srgb, var(--color-ink) 3%, transparent)",
          border: "1px solid var(--color-border-light)",
        }}
      >
        <i className={blanketState === "deployed" || isDeployed ? "ri-sun-line text-xs flex-shrink-0" : "ri-inbox-2-line text-xs flex-shrink-0"} style={{ color: blanketState === "deployed" || isDeployed ? "var(--color-success)" : "var(--color-ink-faint)" }} />
        <div className="min-w-0 flex-1">
          {blanketState === "deployed" || (blanketState === null && isDeployed) ? (
            <>
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                {deployedAngle !== null
                  ? `Currently at ${deployedAngle}° tilt`
                  : optimalAngle !== null
                  ? `Deployed · optimal ~${optimalAngle}°`
                  : "Deployed"}
                {locationLat !== null && (
                  <span className="ml-1 text-[9px] font-medium" style={{ color: "var(--color-ink-muted)" }}>
                    · facing {azimuthToCompass(calcSolarAzimuth(locationLat, nowHour))}
                  </span>
                )}
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                {deployedAngle !== null && optimalAngle !== null
                  ? `Sun angle: ~${optimalAngle}° · efficiency: ~${Math.round((1 - Math.abs(deployedAngle - optimalAngle) / 90) * 100)}%`
                  : blanketLiveW !== null
                  ? `Live output: ${blanketLiveW}W · ${blanketWatts}W capacity`
                  : `${blanketWatts}W capacity · ${Math.round(blanketProportion * 100)}% of system`}
              </p>
            </>
          ) : (
            <>
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                {blanketState === "stored" ? "Blanket stored" : "Blanket ready"}
                {preSunrise && sunriseHour !== null && (
                  <span className="ml-1 text-[9px] font-medium" style={{ color: "var(--color-warning)" }}>
                    · deploy at {fmtHour(sunriseHour)}
                  </span>
                )}
                {solarClosed && (
                  <span className="ml-1 text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>
                    · store overnight
                  </span>
                )}
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                {solarClosed
                  ? "Solar window closed — deploy tomorrow"
                  : preSunrise
                  ? `Sun rises at ${fmtHour(sunriseHour!)}`
                  : `${blanketWatts}W capacity · ${Math.round(blanketProportion * 100)}% of system`}
              </p>
            </>
          )}
        </div>
        {noonOptimalAngle !== null && (
          <span className="text-[9px] font-bold whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>
            Midday: ~{noonOptimalAngle}°
          </span>
        )}
      </div>
    </div>
  );
}