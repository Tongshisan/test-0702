import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { useRigTime } from "@/hooks/useRigTime";
import ChargingStrategyModal from "./ChargingStrategyModal";
import BlanketDeployWidget from "./BlanketDeployWidget";
import MorningStrategyNudge from "./MorningStrategyNudge";
import type { UnifiedPowerModel } from "@/lib/powerModel";
import { systemLinkedSolarArrays, systemFixedSolarW, systemHasPortableArray, systemHasBlanket } from "@/lib/componentsBridge";
import type { AtomicSolarArray } from "@/lib/atomicComponents";

interface WeatherData {
  temp: number;
  condition: string;
  icon: string;
  windKph: number;
  cloudPct: number;
  humidity: number;
  isDay: boolean;
  hourly: { hour: number; temp: number; icon: string; cloudPct: number; isDay: boolean }[];
}

interface UpcomingTrip {
  id: string;
  name: string;
  startDate: string;
  daysUntil: number;
}

interface Props {
  powerModel: UnifiedPowerModel;
  batteryWh: number;
  batteryChemistry: string | null;
  hasSolar: boolean;
  panelWatts?: number;
  locationProfile?: { lat: number | null; lon: number | null; locationName?: string; name?: string } | null;
  upcomingTrips?: UpcomingTrip[];
  solarNext7?: Array<{ date: string; totalWh: number; conditionLabel: string; peakHour: number }>;
  solarTomorrow?: { totalWh: number; conditionLabel: string; conditionColor: string; peakHour: number } | null;
  rig?: import("@/lib/systemData").OffGridSystem | null;
  solarHourlyToday?: import("@/hooks/useRigSolarForecast").HourlySolarSlot[];
  solarToday?: import("@/hooks/useRigSolarForecast").DailySolarSummary | null;
  dailyLoadWh?: number;
}

function getWeatherIcon(cloudPct: number): string {
  if (cloudPct < 20) return "ri-sun-line";
  if (cloudPct < 40) return "ri-sun-cloudy-line";
  if (cloudPct < 60) return "ri-cloudy-2-line";
  if (cloudPct < 80) return "ri-cloudy-line";
  return "ri-cloud-line";
}

function getWeatherColorVar(cloudPct: number): string {
  if (cloudPct < 30) return "var(--color-warning)";
  if (cloudPct < 60) return "var(--color-warm)";
  return "var(--color-ink-muted)";
}

function getSolarImpact(cloudPct: number): string {
  if (cloudPct > 80) return "Heavy cloud — minimal solar output";
  if (cloudPct > 60) return "Mostly cloudy — expect 30-50% of peak output";
  if (cloudPct > 40) return "Partly cloudy — expect 60-80% of peak output";
  return "Clear skies — panels at full output";
}

function fmtHour(h: number): string {
  const hr = h % 24;
  if (hr === 0) return "12am";
  if (hr < 12) return `${hr}am`;
  if (hr === 12) return "12pm";
  return `${hr - 12}pm`;
}

function fmtKWh(wh: number): string {
  const kwh = wh / 1000;
  if (Math.abs(kwh) < 0.1) return `${kwh.toFixed(2)} kWh`;
  return `${kwh.toFixed(1)} kWh`;
}

export default function CombinedPowerChart({
  powerModel,
  batteryWh,
  batteryChemistry,
  hasSolar,
  panelWatts = 0,
  locationProfile: propLocation,
  upcomingTrips = [],
  solarNext7 = [],
  solarTomorrow = null,
  rig = null,
  solarHourlyToday: propSolarHourlyToday = [],
  solarToday: propSolarToday = null,
  dailyLoadWh: propDailyLoadWh = 0,
}: Props) {
  const { effectiveLocation, activeLocationProfile } = useCurrentLocation();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(false);
  const [showStrategy, setShowStrategy] = useState(false);
  const navigate = useNavigate();

  const rawLocation = effectiveLocation ?? activeLocationProfile ?? propLocation ?? null;
  const locationProfile = rawLocation
    ? {
        lat: rawLocation.lat,
        lon: rawLocation.lon,
        locationName: (rawLocation as { locationName?: string }).locationName ?? (rawLocation as { name?: string }).name,
        timezone: (rawLocation as { timezone?: string }).timezone ?? null,
      }
    : null;

  // Derive actual roof vs portable panel wattage from the rig's atomicInventory
  const solarArrays: AtomicSolarArray[] = useMemo(() => {
    if (!rig) return [];
    return systemLinkedSolarArrays(rig);
  }, [rig]);

  const roofPanelWatts = useMemo(() => {
    if (!rig) return panelWatts;
    return systemFixedSolarW(rig);
  }, [rig, panelWatts]);

  const hasPortablePanels = useMemo(() => {
    if (!rig) return false;
    // Includes both rigid portable AND solar blankets
    return systemHasPortableArray(rig) || systemHasBlanket(rig);
  }, [rig]);

  const portablePanelWatts = useMemo(() => {
    if (!solarArrays.length) return 0;
    return solarArrays.reduce((sum, a) => {
      const isPortable = a.mounting === "portable" || a.mountType === "portable-ground" || a.mountType === "portable-roof" || a.mountType === "blanket-ground" || a.mountType === "blanket-propped";
      return sum + (isPortable ? a.wattsPerPanel * a.qty : 0);
    }, 0);
  }, [solarArrays]);

  const rigTime = useRigTime(locationProfile?.timezone ?? null);
  const nowHour = rigTime.hour;

  // ── Per-array forecast breakdown (roof Wh vs blanket Wh remaining today) ──
  // Uses the solar hourly slots from the actual physics engine.
  // Each array's share is proportional to its Wp relative to total system Wp.
  const perArrayForecast = useMemo(() => {
    const solarSlots = propSolarHourlyToday.length > 0 ? propSolarHourlyToday : [];
    const remainingSlots = solarSlots.filter((s) => s.hour > nowHour && s.clippedPowerW > 0);
    const totalRemainingWh = remainingSlots.reduce((s, d) => s + d.clippedPowerW, 0);
    const totalSystemWp = solarArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
    if (solarArrays.length === 0 || totalSystemWp === 0) return [];

    return solarArrays.map((a) => {
      const arrWp = a.wattsPerPanel * a.qty;
      const proportion = totalSystemWp > 0 ? arrWp / totalSystemWp : 0;
      const estimatedRemainingWh = Math.round(totalRemainingWh * proportion);
      const isFixed = a.mounting === "roof_fixed" || a.mountType === "flush-bonded" || a.mountType === "flush-minimal-gap" || a.mountType === "standoff-brackets" || a.mountType === "tilt-rack";
      const isBlanket = a.mountType === "blanket-ground" || a.mountType === "blanket-propped";
      const isPortable = !isFixed && !isBlanket;
      // Build label: prefer "Brand Model" if available, else fall back to name or watt-count
      const brandModel = [a.brand, a.model].filter(Boolean).join(" ").trim();
      const typeLabel = isFixed ? "roof" : isBlanket ? "blanket" : "portable";
      const label = brandModel
        ? `${brandModel} (${arrWp}W ${typeLabel})`
        : a.name
        ? a.name
        : `${a.qty}×${a.wattsPerPanel}W ${typeLabel}`;
      return {
        arrayId: a.id,
        label,
        isFixed,
        isBlanket,
        isPortable,
        wattsCapacity: arrWp,
        estimatedRemainingWh,
      };
    });
  }, [solarArrays, propSolarHourlyToday, nowHour]);

  const fetchWeather = useCallback(async () => {
    if (!locationProfile?.lat || !locationProfile?.lon) return;
    setWeatherLoading(true);
    setWeatherError(false);
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", locationProfile.lat!.toFixed(4));
      url.searchParams.set("longitude", locationProfile.lon!.toFixed(4));
      url.searchParams.set("current", "temperature_2m,cloud_cover,wind_speed_10m,relative_humidity_2m,is_day");
      url.searchParams.set("hourly", "temperature_2m,cloud_cover,is_day");
      url.searchParams.set("forecast_days", "2");
      url.searchParams.set("timezone", "auto");

      const res = await fetch(url.toString());
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as {
        current?: { temperature_2m?: number; cloud_cover?: number; wind_speed_10m?: number; relative_humidity_2m?: number };
        hourly?: { time?: string[]; temperature_2m?: number[]; cloud_cover?: number[] };
      };

      const current = data.current ?? {};
      const temp = Math.round(current.temperature_2m ?? 20);
      const cloudPct = current.cloud_cover ?? 30;
      const windKph = Math.round(current.wind_speed_10m ?? 10);
      const humidity = Math.round(current.relative_humidity_2m ?? 50);

      const hourlyTimes = data.hourly?.time ?? [];
      const hourlyTemps = data.hourly?.temperature_2m ?? [];
      const hourlyCloud = data.hourly?.cloud_cover ?? [];
      const hourlyIsDay = data.hourly?.is_day ?? [];

      const hourly = hourlyTimes
        .map((t, i) => {
          const h = parseInt(t.split("T")[1]?.split(":")[0] ?? "0", 10);
          return {
            hour: h,
            temp: Math.round(hourlyTemps[i] ?? 20),
            cloudPct: hourlyCloud[i] ?? 30,
            icon: getWeatherIcon(hourlyCloud[i] ?? 30),
            isDay: (hourlyIsDay[i] ?? 1) === 1,
          };
        })
        .slice(0, 48);

      setWeather({ temp, condition: cloudPct < 20 ? "Sunny" : cloudPct < 40 ? "Mostly Sunny" : cloudPct < 60 ? "Partly Cloudy" : cloudPct < 80 ? "Mostly Cloudy" : "Overcast", icon: getWeatherIcon(cloudPct), windKph, cloudPct, humidity, isDay: (current.is_day ?? 1) === 1, hourly });
    } catch {
      setWeatherError(true);
    } finally {
      setWeatherLoading(false);
    }
  }, [locationProfile?.lat, locationProfile?.lon]);

  useEffect(() => { fetchWeather(); }, [fetchWeather]);

  // Power outlook data
  const hourly = powerModel.hourlyForecast;
  const usablePct = batteryChemistry === "lifepo4" || batteryChemistry === "lithium" ? 0.9 : 0.5;
  const usableWh = batteryWh * usablePct;

  const chartData = useMemo(() => {
    if (!hourly || hourly.length === 0) return [];
    return hourly.map((s) => ({
      hour: s.hour,
      solarW: s.solarW,
      roofSolarW: s.roofSolarW,
      blanketSolarW: s.blanketSolarW,
      netW: s.netToBatteryW,
      soc: s.soc,
      status: s.status,
      dcLoadW: s.dcLoadW,
      acLoadW: s.acLoadW,
      totalLoadW: s.dcLoadW + s.acLoadW,
    }));
  }, [hourly]);

  const weatherByHourIndex = useMemo(() => {
    if (!weather) return [];
    return weather.hourly;
  }, [weather]);

  const nowIndex = useMemo(() => {
    if (!chartData.length) return -1;
    const exact = chartData.findIndex((d) => d.hour === nowHour);
    if (exact >= 0) return exact;
    return chartData.reduce((closest, d, i) => {
      const dist = Math.abs(d.hour - nowHour);
      return dist < Math.abs(chartData[closest].hour - nowHour) ? i : closest;
    }, 0);
  }, [chartData, nowHour]);

  const hasData = chartData.length >= 2;
  const maxSolarW = hasData ? Math.max(...chartData.map((d) => d.solarW), 1) : 1;
  const maxLoadW = hasData ? Math.max(...chartData.map((d) => d.totalLoadW), 1) : 1;
  const chartMaxW = Math.max(maxSolarW, maxLoadW) * 1.1;

  const startSoc = hasData ? chartData[0].soc : 50;
  const finalSoc = hasData ? chartData[chartData.length - 1].soc : startSoc;
  const socDelta = finalSoc - startSoc;
  const lineColor = finalSoc >= 70 ? "var(--color-success)" : finalSoc >= 40 ? "var(--color-warning)" : "var(--color-danger)";
  const deltaColor = socDelta >= 0 ? "var(--color-success)" : "var(--color-danger)";

  const peakSolar = hasData ? chartData.reduce((best, d) => (d.solarW > best.solarW ? d : best), chartData[0]) : null;
  // Each slot = 1 hour, so solarW = Wh for that hour. Sum = total Wh remaining today.
  const totalSolarWh = hasData ? chartData.reduce((s, d) => s + d.solarW, 0) : 0;
  const totalLoadWh = hasData ? chartData.reduce((s, d) => s + d.totalLoadW, 0) : 0;
  const netDailyWh = totalSolarWh - totalLoadWh;
  // Check if we're showing remaining hours only or full day
  const isPartialDay = chartData.length < 23 && nowIndex > 0;

  // Chart SVG
  // Use chartCount as both the viewBox width unit and the slot divisor so bars
  // perfectly mirror the flex-1 label slots above (each slot = exactly 1 unit wide).
  // viewBox="0 0 chartCount chartH_units" — normalized coordinate space.
  const svgH = 165;
  const padY = 8;
  const chartH = 130;
  const chartCount = chartData.length || 1;
  // Use chartCount as the viewBox width so that each slot is exactly 1 unit wide.
  // This means SVG x-coordinates are just the slot index, and the flex-1 row above
  // will align 1:1 because the SVG stretches to match the container.
  const svgW = chartCount;
  const chartW = chartCount;

  // Each slot is exactly 1 unit wide. Center of slot i = i + 0.5
  const slotCenterX = (i: number) => i + 0.5;
  const socPoints = chartData.map((d, i) => {
    const x = slotCenterX(i);
    const y = padY + chartH - ((d.soc / 100) * chartH);
    return `${x},${y}`;
  });
  const socPath = hasData ? `M ${socPoints.join(" L ")}` : "";

  const weatherColorVar = weather ? getWeatherColorVar(weather.cloudPct) : "var(--color-ink-faint)";
  const locationDisplayName = (locationProfile?.locationName ?? "Your location").split(",")[0];

  // Read blanket deployed angle from localStorage for chart legend
  const blanketDeployedAngle = useMemo(() => {
    try {
      const stored = localStorage.getItem("offgrid_blanket_state_v1");
      if (!stored) return null;
      const parsed = JSON.parse(stored) as { date: string; deployedAngle?: number };
      if (parsed.date !== new Date().toDateString()) return null;
      return typeof parsed.deployedAngle === "number" ? parsed.deployedAngle : null;
    } catch { return null; }
  }, []);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      {/* Header */}
      <div className="px-5 py-4 border-b flex items-center justify-between flex-wrap gap-2" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <i className="ri-sun-cloudy-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--dash-text)" }}>Weather &amp; Power Outlook</p>
            <p className="text-[10px]" style={{ color: "var(--dash-muted)" }}>
              {locationDisplayName}
              {powerModel.isMonitoringConnected && (
                <span className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  <span className="w-1 h-1 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                  Live
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Panel Positioner — next to Charging strategy */}
          {hasSolar && locationProfile?.lat != null && (
            <button
              onClick={() => navigate(
                `/panel-positioner?lat=${locationProfile.lat}&lon=${locationProfile.lon ?? 0}&name=${encodeURIComponent(locationDisplayName)}`
              )}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
              style={{
                background: "color-mix(in srgb, var(--color-success) 8%, transparent)",
                border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)",
              }}
              title="Panel Positioner — live sun compass"
            >
              <i className="ri-compass-3-line text-[10px]" style={{ color: "var(--color-success)" }} />
              <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>Panel Positioner</span>
            </button>
          )}
          <button
            onClick={() => setShowStrategy(true)}
            className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap flex items-center gap-1.5"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border-light)" }}
          >
            <i className="ri-question-answer-line text-[10px]" />
            Charging strategy
          </button>
        </div>
      </div>

      <div className="px-5 py-4">
        {/* Weather row */}
        <div className="flex items-center gap-4 mb-4">
          {weatherLoading ? (
            <div className="flex items-center gap-2">
              <i className="ri-loader-4-line text-sm animate-spin" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Loading weather...</span>
            </div>
          ) : weatherError || !weather ? (
            <div className="flex items-center gap-2">
              <i className="ri-cloud-off-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Weather unavailable</span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${weatherColorVar} 12%, transparent)` }}>
                  <i className={`${weather.icon} text-xl`} style={{ color: weatherColorVar }} />
                </div>
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold" style={{ color: "var(--color-ink)" }}>{weather.temp}°</span>
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{weather.condition}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      <i className="ri-windy-line mr-0.5" />{weather.windKph}km/h
                    </span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      <i className="ri-drop-line mr-0.5" />{weather.humidity}%
                    </span>
                  </div>
                </div>
              </div>
              {panelWatts > 0 && (
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    <i className="ri-flashlight-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: weatherColorVar }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      {getSolarImpact(weather.cloudPct)}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Power outlook section */}
        {hasData && (
          <>
            {/* Blanket deployment timer widget — moved above solar pills */}
            {hasPortablePanels && (
              <div className="mb-3">
                <BlanketDeployWidget
                  solarArrays={solarArrays}
                  solarHourlyToday={propSolarHourlyToday}
                  nowHour={nowHour}
                  locationLat={locationProfile?.lat ?? null}
                  locationLon={locationProfile?.lon ?? null}
                  locationName={locationDisplayName}
                  liveSolarW={powerModel.inputs.solar.totalW > 0 ? powerModel.inputs.solar.totalW : null}
                  isMonitoringConnected={powerModel.isMonitoringConnected}
                />
              </div>
            )}



            {/* Header — Now/Midnight SOC */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink)" }}>
                Power Outlook
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
                  Now: {Number.isFinite(startSoc) ? startSoc.toFixed(2) : "—"}% · {fmtHour(chartData[chartData.length - 1]?.hour ?? 0)}: {Number.isFinite(finalSoc) ? finalSoc.toFixed(2) : "—"}%
                </span>
              </div>
            </div>

            {/* Chart — dual axis: Y=Wh solar yield, Z=SOC % */}
            <div className="relative mb-4">
              {/* Time labels above chart */}
              <div className="flex mb-1">
                {chartData.map((d) => {
                  const showLabel = true; // every hour
                  return (
                    <div key={d.hour} className="flex-1 flex flex-col items-center gap-0.5 min-w-0">
                      {showLabel && <span className="text-[8px] font-medium" style={{ color: "var(--color-ink-faint)" }}>{fmtHour(d.hour)}</span>}
                      {!showLabel && <span className="text-[8px]" style={{ color: "transparent" }}>&middot;</span>}
                    </div>
                  );
                })}
              </div>

              {/* Weather strip synced to chart hours */}
              {weather && chartData.length > 0 && (
                <div className="flex mb-1">
                  {chartData.map((d) => {
                    const w = weatherByHourIndex[d.hour];
                    if (!w) return <div key={d.hour} className="flex-1 min-w-0" />;
                    const isNight = !w.isDay;
                    const icon = isNight ? "ri-moon-clear-line" : w.icon;
                    const iconColor = isNight ? "var(--color-success)" : getWeatherColorVar(w.cloudPct);
                    return (
                      <div key={d.hour} className="flex-1 flex flex-col items-center gap-0.5 min-w-0">
                        <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: isNight ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "transparent" }}>
                          <i className={`${icon} text-[10px]`} style={{ color: iconColor }} />
                        </div>
                        <span className="text-[8px] font-bold" style={{ color: "var(--color-ink)" }}>{w.temp}°</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Chart area — left Y-axis (Wh) + right Z-axis (SOC %) */}
              <div className="relative flex">
                {/* Left Y-axis: Wh labels */}
                <div className="flex flex-col justify-between pr-1 flex-shrink-0" style={{ width: 28 }}>
                  {[maxSolarW, Math.round(maxSolarW / 2), 0].map((v, i) => (
                    <span key={i} className="text-[7px] text-right block" style={{ color: "var(--color-warning)", opacity: 0.8 }}>
                      {v >= 1000 ? `${(v/1000).toFixed(1)}k` : `${Math.round(v)}`}
                    </span>
                  ))}
                </div>

                {/* SVG chart */}
                <div className="flex-1 min-w-0">
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full" style={{ height: 140 }} preserveAspectRatio="none">

                    {/* Solar Wh bars — stacked: roof (bottom) + blanket (top) */}
                    {chartData.map((d, i) => {
                      const cx = slotCenterX(i);
                      const bw = 0.45;
                      // Total bar height from total solarW
                      const totalBarH = maxSolarW > 0 ? (d.solarW / maxSolarW) * (chartH * 0.65) : 0;
                      // Roof portion
                      const roofH = maxSolarW > 0 ? ((d.roofSolarW ?? 0) / maxSolarW) * (chartH * 0.65) : 0;
                      // Blanket portion (sits on top of roof)
                      const blanketH = maxSolarW > 0 ? ((d.blanketSolarW ?? 0) / maxSolarW) * (chartH * 0.65) : 0;
                      const baseY = padY + chartH;
                      const isFuture = d.hour > nowHour;
                      const roofColor = d.roofSolarW > 0 ? "var(--color-warning)" : "transparent";
                      const blanketColor = d.blanketSolarW > 0 ? "var(--color-success)" : "transparent";
                      return (
                        <g key={`solbar-${d.hour}`}>
                          {/* Roof bar (bottom segment) */}
                          {roofH > 0 && (
                            <rect
                              x={cx - bw / 2}
                              y={baseY - roofH}
                              width={bw}
                              height={roofH}
                              rx={0}
                              fill={roofColor}
                              opacity={isFuture ? 0.4 : 0.65}
                            />
                          )}
                          {/* Blanket bar (top segment) */}
                          {blanketH > 0 && (
                            <rect
                              x={cx - bw / 2}
                              y={baseY - roofH - blanketH}
                              width={bw}
                              height={blanketH}
                              rx={0}
                              fill={blanketColor}
                              opacity={isFuture ? 0.5 : 0.8}
                            />
                          )}
                          {/* No solar hour — faint placeholder */}
                          {totalBarH <= 0 && (
                            <rect
                              x={cx - bw / 2}
                              y={baseY}
                              width={bw}
                              height={0}
                              fill="transparent"
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* SOC gridlines: 0%, 20%, 40%, 60%, 80%, 100% */}
                    {[0, 20, 40, 60, 80, 100].map((pct) => (
                      <line
                        key={`soc-grid-${pct}`}
                        x1={0}
                        y1={padY + chartH - ((pct / 100) * chartH)}
                        x2={chartW}
                        y2={padY + chartH - ((pct / 100) * chartH)}
                        stroke="color-mix(in srgb, var(--color-ink) 8%, transparent)"
                        strokeWidth={0.5}
                        strokeDasharray="2,3"
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}

                    {/* SOC trajectory line (Z-axis) */}
                    <path d={socPath} fill="none" stroke={lineColor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity={0.9} />
                    {/* SOC glow underlay */}
                    <path d={socPath} fill="none" stroke={lineColor} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity={0.1} />




                  </svg>
                </div>

                {/* Right Z-axis: SOC % labels */}
                <div className="flex flex-col justify-between pl-1 flex-shrink-0" style={{ width: 24, height: 140, paddingTop: 8 * 140 / 165, paddingBottom: (165 - 8 - 130) * 140 / 165 }}>
                  {[100, 80, 60, 40, 20, 0].map((v, i) => (
                    <span key={i} className="text-[7px] block" style={{ color: lineColor, opacity: 0.8 }}>
                      {v}%
                    </span>
                  ))}
                </div>
              </div>

              {/* Chart legend */}
              <div className="flex items-center gap-4 mt-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-1.5 rounded-full" style={{ background: "var(--color-warning)", opacity: 0.6 }} />
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Roof Wh/hr</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-1.5 rounded-full" style={{ background: "var(--color-success)", opacity: 0.7 }} />
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                    Blanket{blanketDeployedAngle !== null ? ` at ${blanketDeployedAngle}°` : " Wh/hr"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-0.5" style={{ background: lineColor }} />
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>SOC % trajectory</span>
                </div>
              </div>
            </div>
          </>
        )}

        {!hasData && (
          <div className="flex items-center justify-center py-6">
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Add battery and solar to see the 24h power outlook</p>
          </div>
        )}

        {usableWh > 0 && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: "var(--color-border-light)" }}>
            <span className="text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
              Now: {Number.isFinite(startSoc) ? startSoc.toFixed(2) : "—"}% · {fmtHour(chartData[chartData.length - 1]?.hour ?? 0)}: {Number.isFinite(finalSoc) ? finalSoc.toFixed(2) : "—"}%
            </span>
          </div>
        )}
      </div>

      {/* Morning Strategy Nudge — 7am-10am only */}
      <MorningStrategyNudge
        nowHour={nowHour}
        rig={rig}
        solarToday={propSolarToday}
        solarHourlyToday={propSolarHourlyToday}
        locationLat={locationProfile?.lat ?? null}
        locationName={locationDisplayName}
        totalLoadWhToday={propDailyLoadWh}
      />

      {/* Charging Strategy Modal */}
      <ChargingStrategyModal
        open={showStrategy}
        onClose={() => setShowStrategy(false)}
        chartData={chartData}
        nowHour={nowHour}
        locationLat={locationProfile?.lat ?? null}
        locationLon={locationProfile?.lon ?? null}
        locationName={locationDisplayName}
        panelWatts={panelWatts}
        hasSolar={hasSolar}
        batteryWh={batteryWh}
        batteryChemistry={batteryChemistry}
        totalLoadWhToday={totalLoadWh}
        weather={weather}
        solarTomorrow={solarTomorrow}
        roofPanelWatts={roofPanelWatts}
        hasPortablePanels={hasPortablePanels}
        solarArrays={solarArrays}
        perArrayForecast={perArrayForecast}
      />
    </div>
  );
}