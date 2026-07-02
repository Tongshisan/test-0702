import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import type { UnifiedPowerModel } from "@/lib/powerModel";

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

interface Props {
  powerModel: UnifiedPowerModel;
  batteryWh: number;
  batteryChemistry: string | null;
  hasSolar: boolean;
  panelWatts?: number;
  locationProfile?: { lat: number | null; lon: number | null; locationName?: string; name?: string } | null;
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

export default function MergedWeatherPowerWidget({
  powerModel,
  batteryWh,
  batteryChemistry,
  hasSolar,
  panelWatts = 0,
  locationProfile: propLocation,
}: Props) {
  const navigate = useNavigate();
  const { effectiveLocation, activeLocationProfile } = useCurrentLocation();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(false);

  const nowHour = new Date().getHours();

  const rawLocation = effectiveLocation ?? activeLocationProfile ?? propLocation ?? null;
  const locationProfile = rawLocation
    ? {
        lat: rawLocation.lat,
        lon: rawLocation.lon,
        locationName: (rawLocation as { locationName?: string }).locationName ?? (rawLocation as { name?: string }).name,
      }
    : null;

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

      setWeather({
        temp,
        condition: cloudPct < 20 ? "Sunny" : cloudPct < 40 ? "Mostly Sunny" : cloudPct < 60 ? "Partly Cloudy" : cloudPct < 80 ? "Mostly Cloudy" : "Overcast",
        icon: getWeatherIcon(cloudPct),
        windKph,
        cloudPct,
        humidity,
        isDay: (current.is_day ?? 1) === 1,
        hourly,
      });
    } catch {
      setWeatherError(true);
    } finally {
      setWeatherLoading(false);
    }
  }, [locationProfile?.lat, locationProfile?.lon]);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  // Power outlook data
  const hourly = powerModel.hourlyForecast;
  const usablePct = batteryChemistry === "lifepo4" ? 0.9 : 0.5;
  const usableWh = batteryWh * usablePct;

  const chartData = useMemo(() => {
    if (!hourly || hourly.length === 0) return [];
    return hourly.map((s) => ({
      hour: s.hour,
      solarW: s.solarW,
      netW: s.netToBatteryW,
      soc: s.soc,
      status: s.status,
      dcLoadW: s.dcLoadW,
      acLoadW: s.acLoadW,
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
  const startSoc = hasData ? chartData[0].soc : 50;
  const finalSoc = hasData ? chartData[chartData.length - 1].soc : startSoc;
  const socDelta = finalSoc - startSoc;
  const lineColor = finalSoc >= 70 ? "var(--color-success)" : finalSoc >= 40 ? "var(--color-warning)" : "var(--color-danger)";
  const deltaColor = socDelta >= 0 ? "var(--color-success)" : "var(--color-danger)";

  const peakSolar = hasData ? chartData.reduce((best, d) => (d.solarW > best.solarW ? d : best), chartData[0]) : null;
  const totalSolarWh = hasData ? chartData.reduce((s, d) => s + d.solarW, 0) : 0;
  const totalLoadWh = hasData ? chartData.reduce((s, d) => s + d.dcLoadW + d.acLoadW, 0) : 0;
  const netDailyWh = totalSolarWh - totalLoadWh;

  // Chart SVG
  const svgW = 400;
  const svgH = 110;
  const padX = 8;
  const padY = 8;
  const chartW = svgW - padX * 2;
  const chartH = svgH - padY * 2;
  const barWidth = (chartW / chartData.length) * 0.55;
  const barGap = (chartW / chartData.length) * 0.45;

  const socPoints = chartData.map((d, i) => {
    const x = padX + (i / (chartData.length - 1)) * chartW;
    const y = padY + chartH - ((d.soc / 100) * chartH);
    return `${x},${y}`;
  });
  const socPath = hasData ? `M ${socPoints.join(" L ")}` : "";

  const weatherColorVar = weather ? getWeatherColorVar(weather.cloudPct) : "var(--color-ink-faint)";
  const locationDisplayName = (locationProfile?.locationName ?? "Your location").split(",")[0];

  return (
    <div
      className="rounded-2xl border overflow-hidden mb-5"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
    >
      {/* Header */}
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg"
            style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
          >
            <i className="ri-sun-cloudy-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--dash-text)" }}>
              Weather &amp; Power Outlook
            </p>
            <p className="text-[10px]" style={{ color: "var(--dash-muted)" }}>
              {locationDisplayName}
              {powerModel.isMonitoringConnected && (
                <span className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  <span className="w-1 h-1 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                  Live
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate("/watt")}
            className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap flex items-center gap-1.5"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border-light)" }}
          >
            <i className="ri-question-answer-line text-[10px]" />
            Ask Watt for a charging strategy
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
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${weatherColorVar} 12%, transparent)` }}
                >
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
            {/* Chart */}
            <div className="relative mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink)" }}>
                  24h Power Outlook
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold" style={{ color: lineColor }}>
                    {Number.isFinite(finalSoc) ? finalSoc.toFixed(2) : "—"}%
                  </span>
                  <span className="text-[10px]" style={{ color: deltaColor }}>
                    {Number.isFinite(socDelta) ? (socDelta >= 0 ? "+" : "") + socDelta.toFixed(2) + "%" : "—"}
                  </span>
                </div>
              </div>

              {/* Time labels above chart */}
              <div className="flex mb-1">
                {chartData.map((d, i) => {
                  const showLabel = chartData.length <= 12 || i % 3 === 0 || d.hour === 0 || d.hour === 12;
                  return (
                    <div key={d.hour} className="flex-1 flex flex-col items-center gap-0.5 min-w-0">
                      {showLabel && (
                        <span className="text-[8px] font-medium" style={{ color: "var(--color-ink-faint)" }}>
                          {fmtHour(d.hour)}
                        </span>
                      )}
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

              <div className="relative flex">
                <div className="flex-1 min-w-0">
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full" style={{ height: 120 }} preserveAspectRatio="none">
                    {/* SOC gridlines: 0%, 20%, 40%, 60%, 80%, 100% */}
                    {[0, 20, 40, 60, 80, 100].map((pct) => (
                      <line
                        key={`soc-grid-${pct}`}
                        x1={padX}
                        y1={padY + chartH - ((pct / 100) * chartH)}
                        x2={padX + chartW}
                        y2={padY + chartH - ((pct / 100) * chartH)}
                        stroke="color-mix(in srgb, var(--color-ink) 8%, transparent)"
                        strokeWidth={0.5}
                        strokeDasharray="2,3"
                      />
                    ))}

                    {/* Background zones */}
                    {chartData.map((d, i) => {
                      const x = padX + (i / chartData.length) * chartW;
                      const w = chartW / chartData.length;
                      const isCharging = d.netW > 10;
                      const isDischarging = d.netW < -10;
                      if (!isCharging && !isDischarging) return null;
                      return (
                        <rect
                          key={`zone-${d.hour}`}
                          x={x}
                          y={padY}
                          width={w}
                          height={chartH}
                          fill={isCharging ? "var(--color-success)" : "var(--color-danger)"}
                          opacity={0.05}
                        />
                      );
                    })}

                    {/* Solar yield bars */}
                    {chartData.map((d, i) => {
                      const x = padX + (i / chartData.length) * chartW + barGap / 2;
                      const barH = (d.solarW / maxSolarW) * (chartH * 0.65);
                      const barY = padY + chartH - barH;
                      return (
                        <rect
                          key={`bar-${d.hour}`}
                          x={x}
                          y={barY}
                          width={barWidth}
                          height={barH}
                          rx={2}
                          fill={d.solarW > 0 ? "var(--color-warning)" : "color-mix(in srgb, var(--color-ink) 8%, transparent)"}
                          opacity={d.solarW > 0 ? 0.5 : 0.2}
                        />
                      );
                    })}

                    {/* SOC trajectory line */}
                    <path d={socPath} fill="none" stroke={lineColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />

                    {/* SOC points */}
                    <circle cx={padX} cy={padY + chartH - ((chartData[0].soc / 100) * chartH)} r="3" fill={lineColor} />
                    <circle cx={padX + chartW} cy={padY + chartH - ((chartData[chartData.length - 1].soc / 100) * chartH)} r="3" fill={lineColor} />

                    {/* Now line */}
                    {nowIndex >= 0 && (
                      <>
                        <line
                          x1={padX + (nowIndex / chartData.length) * chartW + (chartW / chartData.length) / 2}
                          y1={padY}
                          x2={padX + (nowIndex / chartData.length) * chartW + (chartW / chartData.length) / 2}
                          y2={padY + chartH}
                          stroke="var(--color-accent)"
                          strokeWidth={1.5}
                          strokeDasharray="4,3"
                        />
                        <circle
                          cx={padX + (nowIndex / chartData.length) * chartW + (chartW / chartData.length) / 2}
                          cy={padY + chartH}
                          r={3}
                          fill="var(--color-accent)"
                        />
                        <text
                          x={padX + (nowIndex / chartData.length) * chartW + (chartW / chartData.length) / 2}
                          y={padY - 4}
                          textAnchor="middle"
                          fill="var(--color-accent)"
                          fontSize="9"
                          fontWeight="bold"
                        >Now</text>
                      </>
                    )}
                  </svg>
                </div>

                {/* Right Z-axis: SOC % labels */}
                <div className="flex flex-col justify-between pl-1 flex-shrink-0" style={{ width: 24, height: 120, paddingTop: 8 * 120 / 110, paddingBottom: 8 * 120 / 110 }}>
                  {[100, 80, 60, 40, 20, 0].map((v) => (
                    <span key={v} className="text-[7px] block" style={{ color: lineColor, opacity: 0.8 }}>
                      {v}%
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl"
                style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}
              >
                <div className="flex items-center gap-1">
                  <i className="ri-sun-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                  <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>Solar today</span>
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{fmtKWh(totalSolarWh)}</p>
                {peakSolar && (
                  <p className="text-[8px]" style={{ color: "var(--color-ink)" }}>
                    Peak {fmtHour(peakSolar.hour)} · {peakSolar.solarW}W
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl"
                style={{ background: "color-mix(in srgb, var(--color-secondary) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-secondary) 15%, transparent)" }}
              >
                <div className="flex items-center gap-1">
                  <i className="ri-plug-2-line text-[10px]" style={{ color: "var(--color-secondary)" }} />
                  <span className="text-[9px] font-bold" style={{ color: "var(--color-secondary)" }}>Load today</span>
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{fmtKWh(totalLoadWh)}</p>
                <p className="text-[8px]" style={{ color: "var(--color-ink)" }}>
                  DC {fmtKWh(totalLoadWh * 0.6)} + AC {fmtKWh(totalLoadWh * 0.4)}
                </p>
              </div>

              <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl"
                style={{
                  background: netDailyWh >= 0
                    ? "color-mix(in srgb, var(--color-success) 8%, transparent)"
                    : "color-mix(in srgb, var(--color-danger) 8%, transparent)",
                  border: `1px solid ${netDailyWh >= 0 ? "color-mix(in srgb, var(--color-success) 15%, transparent)" : "color-mix(in srgb, var(--color-danger) 15%, transparent)"}`,
                }}
              >
                <div className="flex items-center gap-1">
                  <i className={`${netDailyWh >= 0 ? "ri-arrow-up-line" : "ri-arrow-down-line"} text-[10px]`}
                    style={{ color: netDailyWh >= 0 ? "var(--color-success)" : "var(--color-danger)" }} />
                  <span className="text-[9px] font-bold" style={{ color: netDailyWh >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                    {netDailyWh >= 0 ? "Net surplus" : "Net deficit"}
                  </span>
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {netDailyWh >= 0 ? "+" : ""}{fmtKWh(netDailyWh)}
                </p>
                <p className="text-[8px]" style={{ color: "var(--color-ink)" }}>
                  {netDailyWh >= 0 ? "Battery gaining" : "Battery draining"}
                </p>
              </div>
            </div>
          </>
        )}

        {!hasData && (
          <div className="flex items-center justify-center py-6">
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Add battery and solar to see the 24h power outlook
            </p>
          </div>
        )}

        {usableWh > 0 && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: "var(--color-border-light)" }}>
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {Math.round(usableWh)}Wh usable capacity
            </span>
            <span className="text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
              Now: {Number.isFinite(startSoc) ? startSoc.toFixed(2) : "—"}% · {fmtHour(chartData[chartData.length - 1]?.hour ?? 0)}: {Number.isFinite(finalSoc) ? finalSoc.toFixed(2) : "—"}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}