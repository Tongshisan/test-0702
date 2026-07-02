import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { AtomicSolarArray } from "@/lib/atomicComponents";

interface WeatherData {
  temp: number;
  condition: string;
  icon: string;
  windKph: number;
  cloudPct: number;
  humidity: number;
  hourly: { hour: number; temp: number; icon: string; cloudPct: number }[];
}

interface ChartSlot {
  hour: number;
  solarW: number;
  netW: number;
  soc: number;
  status: string;
  dcLoadW: number;
  acLoadW: number;
  totalLoadW: number;
}

interface PerArrayForecast {
  arrayId: string;
  label: string;
  isFixed: boolean;
  isBlanket: boolean;
  isPortable: boolean;
  wattsCapacity: number;
  estimatedRemainingWh: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  chartData: ChartSlot[];
  nowHour: number;
  locationLat: number | null;
  locationLon: number | null;
  locationName: string;
  panelWatts: number;
  hasSolar: boolean;
  batteryWh: number;
  batteryChemistry: string | null;
  totalLoadWhToday: number;
  weather: WeatherData | null;
  solarTomorrow: { totalWh: number; conditionLabel: string; peakHour: number } | null;
  roofPanelWatts: number;
  hasPortablePanels: boolean;
  solarArrays: AtomicSolarArray[];
  /** Per-array forecast breakdown — roof Wh vs blanket Wh remaining today */
  perArrayForecast?: PerArrayForecast[];
}

function fmtHour(h: number): string {
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

// ── Sun position helpers (simplified) ──────────────────────────────────────

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

/**
 * Compute approximate solar azimuth at a given hour for a given latitude.
 * Returns 0=N, 90=E, 180=S, 270=W (standard compass convention).
 * For Southern Hemisphere, sun travels from E → N → W (opposite to NH).
 */
function calcSolarAzimuth(lat: number, hour: number): number {
  const dayOfYear = new Date().getDate() + [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][new Date().getMonth()];
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const hourAngle = 15 * (hour - 12); // degrees, positive = afternoon
  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);

  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));

  if (elevation <= 0) return lat >= 0 ? 180 : 0;

  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(toRad(elevation))) /
    (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let az = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
  if (hourAngle > 0) az = 360 - az; // PM: sun swings west
  return Math.round(az);
}

function azimuthToCompass(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}

function getOptimalAzimuth(lat: number): number {
  // Ideal noon azimuth: face the equator
  return lat >= 0 ? 180 : 0;
}

// ── Array type helpers ──────────────────────────────────────────────────

function isPortable(arr: AtomicSolarArray): boolean {
  return arr.mounting === "portable" ||
    arr.mountType === "portable-ground" ||
    arr.mountType === "portable-roof";
}

function isBlanket(arr: AtomicSolarArray): boolean {
  return arr.mountType === "blanket-ground" || arr.mountType === "blanket-propped";
}

function isFixedRoof(arr: AtomicSolarArray): boolean {
  return arr.mounting === "roof_fixed" ||
    arr.mountType === "flush-bonded" ||
    arr.mountType === "flush-minimal-gap" ||
    arr.mountType === "standoff-brackets";
}

function isTiltableRoof(arr: AtomicSolarArray): boolean {
  return arr.mountType === "tilt-rack" || arr.mountType === "elevated-bimini";
}

// ── Core strategy computation ──────────────────────────────────────────

interface StrategyResult {
  // Time
  hoursLeft: number;
  isLate: boolean;
  isEvening: boolean;

  // Array inventory
  hasFixedRoof: boolean;
  hasTiltableRoof: boolean;
  hasPortable: boolean;
  hasBlanketArray: boolean;
  roofWatts: number;
  portableWatts: number;
  blanketWatts: number;

  // Today's yield
  todayRemainingWh: number;
  totalSolarToday: number;

  // Load coverage
  roofCoversLoad: boolean;
  roofSurplusPct: number;
  portableGapWh: number;

  // Positioning — time-aware
  currentSunAzimuth: number;
  currentSunDirection: string;
  noonAzimuth: number;
  noonDirection: string;
  optimalTilt: number; // lat-based optimal, for rigid portable
  bestWindowLabel: string;
  bestWindowHour: number;

  // Move advice
  shouldMove: boolean;
  moveTime: number | null;
  moveDirection: string;
  moveReason: string | null;

  // Blanket placement
  blanketPlacement: string | null;
  blanketPlacementReason: string | null;

  // Summary
  summary: string;
}

function computeStrategy(
  chartData: ChartSlot[],
  nowHour: number,
  lat: number | null,
  totalLoadWhToday: number,
  weather: WeatherData | null,
  roofPanelWatts: number,
  solarArrays: AtomicSolarArray[],
): StrategyResult {
  const latitude = lat ?? -35;
  const isSouthern = latitude < 0;

  // ── Time analysis ─────────────────────────────────────────────────────
  const remainingSlots = chartData.filter((d) => d.hour > nowHour && d.solarW > 0);
  const lastSolarHour = remainingSlots.length > 0 ? Math.max(...remainingSlots.map((d) => d.hour)) : nowHour;
  const hoursLeft = Math.max(0, lastSolarHour - nowHour);
  const isLate = hoursLeft <= 3 && nowHour >= 13;
  const isEvening = nowHour >= 17 || (nowHour >= 16 && hoursLeft <= 1);

  // ── Array inventory ────────────────────────────────────────────────────
  const hasFixedRoofArr = solarArrays.some(isFixedRoof);
  const hasTiltableRoofArr = solarArrays.some(isTiltableRoof);
  const hasPortableArr = solarArrays.some(isPortable);
  const hasBlanketArr = solarArrays.some(isBlanket);

  const portableWatts = solarArrays.reduce((s, a) => s + (isPortable(a) ? a.wattsPerPanel * a.qty : 0), 0);
  const blanketWatts = solarArrays.reduce((s, a) => s + (isBlanket(a) ? a.wattsPerPanel * a.qty : 0), 0);
  const totalMovableWatts = portableWatts + blanketWatts;

  // ── Load coverage ──────────────────────────────────────────────────────
  const avgSunHours = 5.0;
  const roofDailyEstimate = roofPanelWatts * avgSunHours * 0.78;
  const roofCoversLoad = roofDailyEstimate >= totalLoadWhToday;
  const roofSurplusPct = totalLoadWhToday > 0
    ? Math.max(0, Math.round((roofDailyEstimate / totalLoadWhToday - 1) * 100))
    : 0;
  const portableGapWh = Math.max(0, Math.round(totalLoadWhToday - roofDailyEstimate));

  // ── Solar remaining ────────────────────────────────────────────────────
  const todayRemainingWh = remainingSlots.reduce((s, d) => s + d.solarW, 0);
  const totalSolarToday = chartData.reduce((s, d) => s + d.solarW, 0);

  // ── Sun position ──────────────────────────────────────────────────────
  const currentSunAzimuth = calcSolarAzimuth(latitude, nowHour);
  const currentSunDirection = azimuthToCompass(currentSunAzimuth);
  const noonAzimuth = getOptimalAzimuth(latitude);
  const noonDirection = azimuthToCompass(noonAzimuth);

  // Tilt: latitude-based optimal for rigid portables
  const optimalTilt = Math.round(Math.abs(latitude) * 0.76 + 3.1);

  // ── Best window ────────────────────────────────────────────────────────
  let bestWindowHour = 12;
  if (remainingSlots.length > 0) {
    const scored = remainingSlots.map((s) => {
      const cloudPct = weather?.hourly.find((h) => h.hour === s.hour)?.cloudPct ?? 30;
      const clearBonus = 1 - (cloudPct / 100) * 0.6;
      return { hour: s.hour, score: s.solarW * clearBonus };
    });
    bestWindowHour = scored.reduce((best, s) => (s.score > best.score ? s : best), scored[0]).hour;
  }
  const bestWindowLabel = `${fmtHour(Math.max(bestWindowHour - 1, 6))} – ${fmtHour(Math.min(bestWindowHour + 1, 18))}`;

  // ── Move advice (only if there's a meaningful morning/afternoon split) ─
  // Only show move advice if we have movable panels
  const hasMovable = hasPortableArr || hasBlanketArr;
  const movableLabel = hasBlanketArr ? "blanket" : "portable";

  const morningSlots = chartData.filter((d) => d.hour >= 7 && d.hour <= 10);
  const afternoonSlots = chartData.filter((d) => d.hour >= 14 && d.hour <= 17);
  const morningSolar = morningSlots.reduce((s, d) => s + d.solarW, 0);
  const afternoonSolar = afternoonSlots.reduce((s, d) => s + d.solarW, 0);
  const cloudPctNow = weather?.hourly.find((h) => h.hour === nowHour)?.cloudPct ?? weather?.cloudPct ?? 30;
  const isTooCloudyToMove = cloudPctNow > 75; // not worth chasing direction in heavy overcast

  let shouldMove = false;
  let moveTime: number | null = null;
  let moveDirection = "";
  let moveReason: string | null = null;

  if (hasMovable && !isTooCloudyToMove && !isEvening && morningSolar > 0 && afternoonSolar > 0) {
    const morningPct = morningSolar / (morningSolar + afternoonSolar);
    const afternoonDirAz = isSouthern ? 315 : 225; // NW for Southern, SW for Northern
    const afternoonDir = azimuthToCompass(afternoonDirAz);

    if (morningPct < 0.4 && nowHour <= 10) {
      // Afternoon is stronger — reposition at 10am if not already past
      shouldMove = true;
      moveTime = 10;
      moveDirection = afternoonDir;
      moveReason = `Afternoon has more sun — swing the ${movableLabel} to face ${afternoonDir} from 10am to catch the peak.`;
    } else if (morningPct > 0.6 && nowHour <= 11) {
      // Morning is strong but we also get afternoon value — suggest pre-noon swing
      shouldMove = true;
      moveTime = 11;
      moveDirection = afternoonDir;
      moveReason = `Good morning already. Swing the ${movableLabel} to face ${afternoonDir} at 11am to capture the afternoon window.`;
    }

    // If we're already past the suggested move time, don't show it
    if (moveTime !== null && nowHour >= moveTime) {
      shouldMove = false;
    }
  }

  // ── Blanket placement (not tilt degrees — practical advice) ───────────
  let blanketPlacement: string | null = null;
  let blanketPlacementReason: string | null = null;
  const ambientTemp = weather?.temp ?? 20;

  if (hasBlanketArr) {
    if (ambientTemp >= 28) {
      // Hot day — blanket generates heat on ground, prop it for airflow
      blanketPlacement = "Prop against windscreen or van side";
      blanketPlacementReason = `${ambientTemp}°C — flat on ground traps heat and reduces output. Propped gives airflow and faces the sun better.`;
    } else if (ambientTemp < 15) {
      // Cool day — flat on ground is totally fine, no overheating risk
      blanketPlacement = "Flat on ground is fine";
      blanketPlacementReason = `${ambientTemp}°C — cool air keeps panels running efficiently. Lay it flat or prop it, both work well today.`;
    } else {
      // Moderate temp — slight angle is better but flat works
      blanketPlacement = "Prop slightly or lay flat";
      blanketPlacementReason = `${ambientTemp}°C — either works. A slight angle toward the sun helps but flat still captures well at this temp.`;
    }
  }

  // ── Summary ────────────────────────────────────────────────────────────
  let summary = "";
  if (isEvening) {
    summary = "Solar window has closed for today. Set up for sunrise tomorrow.";
  } else if (isLate) {
    summary = `About ${hoursLeft}h of sun left — make the most of it.`;
  } else if (roofCoversLoad && !hasBlanketArr && !hasPortableArr) {
    summary = `Your ${roofPanelWatts}W roof array covers today's load. No need to deploy anything else.`;
  } else if (roofCoversLoad && (hasBlanketArr || hasPortableArr)) {
    summary = `Roof covers the base load. Deploy the ${movableLabel} for surplus charging.`;
  } else if (!roofCoversLoad && (hasBlanketArr || hasPortableArr)) {
    summary = `Roof leaves a ~${portableGapWh}Wh gap today — deploy the ${movableLabel} to close it.`;
  } else if (!roofCoversLoad) {
    summary = `Your roof array alone won't cover today's ${totalLoadWhToday}Wh need.`;
  } else {
    summary = "Looking good for today.";
  }

  return {
    hoursLeft,
    isLate,
    isEvening,
    hasFixedRoof: hasFixedRoofArr,
    hasTiltableRoof: hasTiltableRoofArr,
    hasPortable: hasPortableArr,
    hasBlanketArray: hasBlanketArr,
    roofWatts: roofPanelWatts,
    portableWatts,
    blanketWatts,
    todayRemainingWh,
    totalSolarToday,
    roofCoversLoad,
    roofSurplusPct,
    portableGapWh,
    currentSunAzimuth,
    currentSunDirection,
    noonAzimuth,
    noonDirection,
    optimalTilt,
    bestWindowLabel,
    bestWindowHour,
    shouldMove,
    moveTime,
    moveDirection,
    moveReason,
    blanketPlacement,
    blanketPlacementReason,
    summary,
  };
}

// ── Modal component ─────────────────────────────────────────────────────

export default function ChargingStrategyModal({
  open,
  onClose,
  chartData,
  nowHour,
  locationLat,
  locationLon,
  locationName,
  panelWatts,
  hasSolar,
  batteryWh,
  batteryChemistry,
  totalLoadWhToday,
  weather,
  solarTomorrow,
  roofPanelWatts,
  hasPortablePanels,
  solarArrays,
  perArrayForecast = [],
}: Props) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"today" | "tomorrow">("today");

  const strategy = useMemo(
    () => computeStrategy(chartData, nowHour, locationLat, totalLoadWhToday, weather, roofPanelWatts, solarArrays),
    [chartData, nowHour, locationLat, totalLoadWhToday, weather, roofPanelWatts, solarArrays],
  );

  if (!open) return null;

  const displayName = locationName.split(",")[0] ?? "your location";
  const effectiveView = viewMode;

  const hasTiltRoof = strategy.hasTiltableRoof;
  const movableLabel = strategy.hasBlanketArray ? "blanket" : "portable";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden flex flex-col"
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border-light)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.12)",
          maxHeight: "88vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0"
          style={{ borderColor: "var(--color-border-light)" }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-xl"
              style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
            >
              <i className="ri-sun-cloudy-line text-base" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Charging Strategy</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {displayName} · {fmtHour(nowHour)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* ── Today / Tomorrow toggle ── */}
        <div className="px-5 pt-4 flex-shrink-0">
          <div className="flex p-1 rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
            {(["today", "tomorrow"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setViewMode(v)}
                className="flex-1 py-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  background: effectiveView === v ? "var(--color-card)" : "transparent",
                  color: effectiveView === v ? "var(--color-ink)" : "var(--color-ink-faint)",
                  border: effectiveView === v ? "1px solid var(--color-border-light)" : "1px solid transparent",
                }}
              >
                <i className={`${v === "today" ? "ri-sun-line" : "ri-calendar-line"} mr-1`} />
                {v === "today" ? "Today" : "Tomorrow"}
              </button>
            ))}
          </div>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3">

          {/* ───────── TODAY VIEW ───────── */}
          {effectiveView === "today" && (
            <>
              {/* Time-aware banner */}
              <div
                className="flex items-start gap-3 p-4 rounded-2xl"
                style={{
                  background: strategy.isEvening
                    ? "color-mix(in srgb, var(--color-ink) 5%, var(--color-surface))"
                    : strategy.isLate
                    ? "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))"
                    : "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))",
                  border: `1px solid ${strategy.isEvening
                    ? "var(--color-border-light)"
                    : strategy.isLate
                    ? "color-mix(in srgb, var(--color-warning) 15%, transparent)"
                    : "color-mix(in srgb, var(--color-success) 15%, transparent)"}`,
                }}
              >
                <i
                  className={`${strategy.isEvening ? "ri-moon-line" : strategy.isLate ? "ri-timer-line" : "ri-sun-line"} text-lg flex-shrink-0 mt-0.5`}
                  style={{
                    color: strategy.isEvening
                      ? "var(--color-ink-faint)"
                      : strategy.isLate
                      ? "var(--color-warning)"
                      : "var(--color-success)",
                  }}
                />
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    {strategy.isEvening
                      ? "Solar window closed for today"
                      : strategy.isLate
                      ? `~${strategy.hoursLeft}h of sun left today`
                      : strategy.hoursLeft > 8
                      ? "Full solar day ahead"
                      : `~${strategy.hoursLeft}h of useful sun left`}
                  </p>
                  <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    {strategy.summary}
                  </p>
                </div>
              </div>

              {/* Still to collect today — per-array breakdown */}
              {!strategy.isEvening && strategy.todayRemainingWh > 30 && (
                <div
                  className="rounded-xl p-3"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <i className="ri-flashlight-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Still to collect today</p>
                    <span className="ml-auto text-xs font-black" style={{ color: "var(--color-warning)" }}>
                      ~{Math.round(strategy.todayRemainingWh)}Wh
                    </span>
                  </div>
                  {perArrayForecast.length > 0 ? (
                    <div className="flex flex-col gap-1.5">
                      {perArrayForecast.map((arr) => (
                        <div key={arr.arrayId} className="flex items-center gap-2">
                          <div
                            className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0"
                            style={{ background: `color-mix(in srgb, var(--color-warning) 10%, transparent)` }}
                          >
                            <i
                              className={arr.isFixed ? "ri-home-2-line" : arr.isBlanket ? "ri-layout-4-line" : "ri-sun-line"}
                              style={{ color: "var(--color-warning)", fontSize: 9 }}
                            />
                          </div>
                          <span className="text-[10px] flex-1" style={{ color: "var(--color-ink-muted)" }}>
                            {arr.label}
                          </span>
                          <span className="text-[10px] font-bold" style={{ color: arr.estimatedRemainingWh > 0 ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                            ~{Math.round(arr.estimatedRemainingWh)}Wh
                          </span>
                          {arr.isBlanket && arr.estimatedRemainingWh < 100 && (
                            <span className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                              deploy
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      Available from now until sunset
                    </p>
                  )}
                </div>
              )}

              {/* Roof panel coverage — only show when roof DOESN'T cover load (actionable info only)
                   If roof covers load and there's nothing movable, user doesn't need to see this. 
                   If roof covers load but they have a blanket, show so they know blanket is for surplus. */}
              {!strategy.isEvening && strategy.hasFixedRoof && (
                (!strategy.roofCoversLoad || (strategy.hasBlanketArray || strategy.hasPortable))
              ) && (
                <div
                  className="rounded-xl p-3"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <i className="ri-home-2-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
                    <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                      Fixed roof ({strategy.roofWatts}W)
                    </span>
                  </div>
                  {strategy.roofCoversLoad ? (
                    <div className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "var(--color-success)" }} />
                      <p className="text-[11px]" style={{ color: "var(--color-ink)" }}>
                        Covers your daily load — blanket is for extra buffer only.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "var(--color-warning)" }} />
                      <p className="text-[11px]" style={{ color: "var(--color-ink)" }}>
                        Leaves a ~{strategy.portableGapWh}Wh shortfall.
                        {(strategy.hasPortable || strategy.hasBlanketArray)
                          ? ` Deploy the ${movableLabel} to close the gap.`
                          : " Consider adding a portable panel."}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Tiltable roof advice — only for tilt-rack */}
              {!strategy.isEvening && strategy.hasTiltableRoof && (
                <div
                  className="rounded-xl p-3"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <i className="ri-home-2-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
                    <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Tilt-rack roof</span>
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--color-ink)" }}>
                    Your tilt-rack can be adjusted. Tilt to {strategy.optimalTilt}° facing {strategy.noonDirection} for best output today.
                  </p>
                </div>
              )}

              {/* Blanket positioning section */}
              {!strategy.isEvening && strategy.hasBlanketArray && (
                <div
                  className="rounded-xl p-4"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                >
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider mb-3"
                    style={{ color: "var(--color-ink-faint)" }}
                  >
                    Blanket positioning
                  </p>

                  {/* Current direction (time-aware) */}
                  <div className="flex items-start gap-2.5 mb-3">
                    <div
                      className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}
                    >
                      <i className="ri-compass-3-line text-base" style={{ color: "var(--color-warning)" }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                        Face <span style={{ color: "var(--color-warning)" }}>{strategy.currentSunDirection}</span> right now
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                        Sun is currently in the {strategy.currentSunDirection} ({strategy.currentSunAzimuth}° azimuth)
                      </p>
                    </div>
                  </div>

                  {/* Best window */}
                  <div className="flex items-center gap-2 mb-3 text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-time-line text-sm" style={{ color: "var(--color-warning)" }} />
                    Best window: <strong className="ml-1" style={{ color: "var(--color-ink)" }}>{strategy.bestWindowLabel}</strong>
                  </div>

                  {/* Move advice */}
                  {strategy.shouldMove && strategy.moveTime !== null && (
                    <div
                      className="flex items-start gap-2.5 p-3 rounded-xl mb-3"
                      style={{
                        background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
                        border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)",
                      }}
                    >
                      <i className="ri-arrow-left-right-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                      <div>
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                          Reposition at {fmtHour(strategy.moveTime)} → {strategy.moveDirection}
                        </p>
                        <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                          {strategy.moveReason}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Blanket placement (practical — not tilt degrees) */}
                  {strategy.blanketPlacement && (
                    <div
                      className="flex items-start gap-2.5 p-3 rounded-xl"
                      style={{
                        background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))",
                        border: "1px solid var(--color-border-light)",
                      }}
                    >
                      <i className="ri-sun-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-muted)" }} />
                      <div>
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                          {strategy.blanketPlacement}
                        </p>
                        {strategy.blanketPlacementReason && (
                          <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                            {strategy.blanketPlacementReason}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Rigid portable positioning section (not blanket) */}
              {!strategy.isEvening && strategy.hasPortable && !strategy.hasBlanketArray && (
                <div
                  className="rounded-xl p-4"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                >
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider mb-3"
                    style={{ color: "var(--color-ink-faint)" }}
                  >
                    Portable panel positioning
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div
                      className="p-3 rounded-xl"
                      style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
                    >
                      <p
                        className="text-[9px] font-bold uppercase tracking-wider mb-1"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        Face now
                      </p>
                      <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
                        {strategy.currentSunDirection}
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                        {strategy.currentSunAzimuth}° azimuth
                      </p>
                    </div>
                    <div
                      className="p-3 rounded-xl"
                      style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
                    >
                      <p
                        className="text-[9px] font-bold uppercase tracking-wider mb-1"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        Tilt
                      </p>
                      <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
                        {strategy.optimalTilt}°
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>from horizontal</p>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 mb-3 text-[11px]"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    <i className="ri-time-line text-sm" style={{ color: "var(--color-warning)" }} />
                    Best window: <strong className="ml-1" style={{ color: "var(--color-ink)" }}>{strategy.bestWindowLabel}</strong>
                  </div>

                  {strategy.shouldMove && strategy.moveTime !== null && (
                    <div
                      className="flex items-start gap-2.5 p-3 rounded-xl"
                      style={{
                        background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
                        border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)",
                      }}
                    >
                      <i className="ri-arrow-left-right-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                      <div>
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                          Swing to {strategy.moveDirection} at {fmtHour(strategy.moveTime)}
                        </p>
                        <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                          {strategy.moveReason}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Evening state */}
              {strategy.isEvening && (
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                  <div
                    className="w-12 h-12 flex items-center justify-center rounded-2xl"
                    style={{ background: "var(--color-surface-muted)" }}
                  >
                    <i className="ri-moon-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Sun's down for today</p>
                  <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                    Switch to tomorrow's view to plan your morning setup.
                  </p>
                  <button
                    onClick={() => setViewMode("tomorrow")}
                    className="px-4 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    style={{
                      background: "var(--color-surface-muted)",
                      color: "var(--color-ink-muted)",
                      border: "1px solid var(--color-border-light)",
                    }}
                  >
                    See tomorrow
                  </button>
                </div>
              )}
            </>
          )}

          {/* ───────── TOMORROW VIEW ───────── */}
          {effectiveView === "tomorrow" && (
            <>
              {solarTomorrow ? (
                <>
                  {/* Tomorrow forecast */}
                  <div
                    className="rounded-xl p-4"
                    style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <i className="ri-calendar-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
                      <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Tomorrow's forecast</span>
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--color-ink)" }}>
                      {solarTomorrow.conditionLabel} · ~{Math.round(solarTomorrow.totalWh)}Wh expected · peak around{" "}
                      {fmtHour(solarTomorrow.peakHour)}
                    </p>
                  </div>

                  {/* Roof coverage tomorrow */}
                  {strategy.hasFixedRoof && strategy.roofWatts > 0 && (
                    <div
                      className="rounded-xl p-3"
                      style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <i className="ri-home-2-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
                        <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                          Fixed roof ({strategy.roofWatts}W)
                        </span>
                      </div>
                      {strategy.roofCoversLoad ? (
                        <div className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "var(--color-success)" }} />
                          <p className="text-[11px]" style={{ color: "var(--color-ink)" }}>
                            Should cover your daily load. No need to set up the {movableLabel} unless you want extra buffer.
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "var(--color-warning)" }} />
                          <p className="text-[11px]" style={{ color: "var(--color-ink)" }}>
                            Roof leaves a ~{strategy.portableGapWh}Wh shortfall — plan to deploy the {movableLabel} first thing.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tomorrow morning setup */}
                  {(strategy.hasBlanketArray || strategy.hasPortable) && (
                    <div
                      className="rounded-xl p-4"
                      style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
                    >
                      <p
                        className="text-[10px] font-bold uppercase tracking-wider mb-3"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        {strategy.hasBlanketArray ? "Blanket setup for morning" : "Portable setup for morning"}
                      </p>
                      <div className="flex items-start gap-2.5 mb-3">
                        <i className="ri-compass-3-line text-base flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                        <div>
                          <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                            At sunrise, face {azimuthToCompass(calcSolarAzimuth(locationLat ?? -35, 7))}
                          </p>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                            Sun rises in the east — swing {strategy.hasBlanketArray ? "blanket" : "panels"} toward it, then track through the day
                          </p>
                        </div>
                      </div>
                      {strategy.hasBlanketArray && strategy.blanketPlacement && (
                        <div
                          className="flex items-start gap-2 p-3 rounded-xl"
                          style={{
                            background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))",
                            border: "1px solid var(--color-border-light)",
                          }}
                        >
                          <i className="ri-sun-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-muted)" }} />
                          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                            {strategy.blanketPlacement} — {strategy.blanketPlacementReason}
                          </p>
                        </div>
                      )}
                      {!strategy.hasBlanketArray && strategy.hasPortable && (
                        <div className="grid grid-cols-2 gap-3">
                          <div
                            className="p-3 rounded-xl"
                            style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
                          >
                            <p
                              className="text-[9px] font-bold uppercase tracking-wider mb-1"
                              style={{ color: "var(--color-ink-faint)" }}
                            >
                              Noon direction
                            </p>
                            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
                              {strategy.noonDirection}
                            </p>
                          </div>
                          <div
                            className="p-3 rounded-xl"
                            style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
                          >
                            <p
                              className="text-[9px] font-bold uppercase tracking-wider mb-1"
                              style={{ color: "var(--color-ink-faint)" }}
                            >
                              Tilt
                            </p>
                            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
                              {strategy.optimalTilt}°
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                  <div
                    className="w-12 h-12 flex items-center justify-center rounded-2xl"
                    style={{ background: "var(--color-surface-muted)" }}
                  >
                    <i className="ri-sun-cloudy-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>No forecast yet</p>
                  <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                    Tomorrow's solar forecast isn't available yet.
                  </p>
                </div>
              )}
            </>
          )}

          {/* No solar configured */}
          {!hasSolar && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <div
                className="w-12 h-12 flex items-center justify-center rounded-2xl"
                style={{ background: "var(--color-surface-muted)" }}
              >
                <i className="ri-sun-cloudy-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>No solar configured</p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                Add solar panels to your rig to get positioning advice.
              </p>
            </div>
          )}

          {/* Panel Positioner button */}
          {locationLat !== null && (
            <button
              onClick={() => {
                onClose();
                navigate(
                  `/panel-positioner?lat=${locationLat}&lon=${locationLon ?? 0}&name=${encodeURIComponent(locationName)}`,
                );
              }}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl cursor-pointer transition-all"
              style={{
                background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)",
              }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}
              >
                <i className="ri-compass-3-line text-lg" style={{ color: "var(--color-success)" }} />
              </div>
              <div className="flex-1 text-left min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Open Panel Positioner</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  Live compass + exact sun angle for {displayName}
                </p>
              </div>
              <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
            </button>
          )}
        </div>

        {/* ── Footer ── */}
        <div
          className="px-5 py-3 border-t flex items-center justify-between flex-shrink-0"
          style={{ borderColor: "var(--color-border-light)" }}
        >
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {panelWatts > 0
              ? `${roofPanelWatts > 0 ? `${roofPanelWatts}W roof` : ""}${roofPanelWatts > 0 && (strategy.blanketWatts + strategy.portableWatts) > 0 ? " + " : ""}${(strategy.blanketWatts + strategy.portableWatts) > 0 ? `${strategy.blanketWatts + strategy.portableWatts}W movable` : ""}`
              : "No panels configured"}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}