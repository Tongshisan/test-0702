import { useState, useEffect } from "react";
import { fetch14DayForecast, type DailyForecast } from "@/lib/weatherForecast";

interface WeatherForecastCardProps {
  lat: number;
  lon: number;
  locationName: string;
  tripDays: number;
  avgSunHours: number;
  onForecastLoaded?: (adjustedSunHours: number, maxTemp?: number) => void;
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function formatDay(dateStr: string) {
  const d = new Date(dateStr);
  return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()];
}

function getWeatherIcon(cloudCover: number, rainChance: number): string {
  if (rainChance > 60) return "ri-rainy-line";
  if (rainChance > 30) return "ri-drizzle-line";
  if (cloudCover > 70) return "ri-cloudy-line";
  if (cloudCover > 40) return "ri-sun-cloudy-line";
  return "ri-sun-line";
}

function getWeatherColor(cloudCover: number, rainChance: number): string {
  if (rainChance > 60) return "var(--color-info)";
  if (rainChance > 30) return "var(--color-info)";
  if (cloudCover > 70) return "var(--color-ink-faint)";
  if (cloudCover > 40) return "var(--color-warning)";
  return "var(--color-warning)";
}

function getSolarImpact(solarHours: number, avgSunHours: number): { label: string; color: string } {
  const ratio = solarHours / avgSunHours;
  if (ratio >= 0.9) return { label: "Great", color: "var(--color-success)" };
  if (ratio >= 0.7) return { label: "Good", color: "var(--color-success)" };
  if (ratio >= 0.5) return { label: "Fair", color: "var(--color-warning)" };
  if (ratio >= 0.3) return { label: "Poor", color: "var(--color-warning)" };
  return { label: "Very poor", color: "var(--color-danger)" };
}

function getConfidenceBadge(confidence: DailyForecast["confidence"]) {
  if (confidence === "high") return { label: "Accurate", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)" };
  if (confidence === "medium") return { label: "Likely", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)" };
  return { label: "Estimate", color: "var(--color-ink-faint)", bg: "color-mix(in srgb, var(--color-ink-faint) 8%, transparent)" };
}

export default function WeatherForecastCard({
  lat,
  lon,
  locationName,
  tripDays,
  avgSunHours,
  onForecastLoaded,
}: WeatherForecastCardProps) {
  const [forecasts, setForecasts] = useState<DailyForecast[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(false);
    setForecasts(null);
    setSelectedDay(null);

    fetch14DayForecast(lat, lon).then((data) => {
      if (data) {
        setForecasts(data);
        // Calculate adjusted sun hours for the trip period
        const tripDays7 = data.slice(0, Math.min(tripDays, 7));
        if (tripDays7.length > 0 && onForecastLoaded) {
          const avgActual = tripDays7.reduce((s, d) => s + d.solarHours, 0) / tripDays7.length;
          const maxTemp = Math.max(...tripDays7.map((d) => d.tempMax));
          onForecastLoaded(Math.round(avgActual * 10) / 10, maxTemp);
        }
      } else {
        setError(true);
      }
      setLoading(false);
    });
  }, [lat, lon, tripDays]);

  const displayDays = forecasts?.slice(0, Math.min(tripDays, 7)) ?? [];
  const selected = selectedDay !== null ? displayDays[selectedDay] : null;

  // Summary stats
  const avgCloud = displayDays.length > 0
    ? Math.round(displayDays.reduce((s, d) => s + d.cloudCover, 0) / displayDays.length)
    : 0;
  const avgRain = displayDays.length > 0
    ? Math.round(displayDays.reduce((s, d) => s + d.rainChance, 0) / displayDays.length)
    : 0;
  const avgActualSun = displayDays.length > 0
    ? Math.round((displayDays.reduce((s, d) => s + d.solarHours, 0) / displayDays.length) * 10) / 10
    : 0;
  const sunDelta = avgActualSun - avgSunHours;

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex items-center gap-2.5"
        style={{ borderColor: "var(--color-surface-muted)", background: "var(--color-surface-subtle)" }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.2)" }}>
          <i className="ri-cloud-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>7-Day Weather Forecast</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {locationName.split(",")[0]} · Live from Open-Meteo
          </p>
        </div>
        <div
          className="flex items-center gap-1 px-2 py-1 rounded-full"
          style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.15)" }}
        >
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" />
          <span className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>Live</span>
        </div>
      </div>

      <div className="p-5">
        {loading && (
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              {[1,2,3,4,5,6,7].map((i) => (
                <div key={i} className="flex-1 h-20 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
              ))}
            </div>
            <div className="h-4 w-48 rounded animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2.5 py-3 px-4 rounded-xl" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)" }}>
            <i className="ri-wifi-off-line text-sm" style={{ color: "var(--color-warning)" }} />
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Couldn't load live forecast — using annual solar averages instead.
            </p>
          </div>
        )}

        {!loading && !error && displayDays.length > 0 && (
          <>
            {/* Solar impact summary */}
            <div
              className="flex items-center gap-3 p-3 rounded-xl mb-4"
              style={{
                background: sunDelta >= 0 ? "rgba(34,197,94,0.06)" : "rgba(249,115,22,0.06)",
                border: `1px solid ${sunDelta >= 0 ? "rgba(34,197,94,0.15)" : "rgba(249,115,22,0.15)"}`,
              }}
            >
              <i
                className={`${sunDelta >= 0 ? "ri-sun-line" : "ri-cloud-windy-line"} text-base flex-shrink-0`}
                style={{ color: sunDelta >= 0 ? "var(--color-success)" : "var(--color-warning)" }}
              />
              <div className="flex-1">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  Forecast solar: <span style={{ color: sunDelta >= 0 ? "var(--color-success)" : "var(--color-warning)" }}>{avgActualSun}h/day</span>
                  <span className="font-normal ml-1" style={{ color: "var(--color-ink-faint)" }}>
                    (avg {avgSunHours}h historical)
                  </span>
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  {sunDelta >= 0
                    ? `${Math.abs(sunDelta).toFixed(1)}h more sun than average — better than expected!`
                    : `${Math.abs(sunDelta).toFixed(1)}h less sun than average — plan for reduced yield.`
                  }
                  {avgRain > 40 && ` ${avgRain}% avg rain chance.`}
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-xs font-black" style={{ color: sunDelta >= 0 ? "var(--color-success)" : "var(--color-warning)" }}>
                  {sunDelta >= 0 ? "+" : ""}{sunDelta.toFixed(1)}h
                </p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>vs avg</p>
              </div>
            </div>

            {/* Day strip */}
            <div className="grid gap-1.5 mb-4" style={{ gridTemplateColumns: `repeat(${displayDays.length}, 1fr)` }}>
              {displayDays.map((day, i) => {
                const icon = getWeatherIcon(day.cloudCover, day.rainChance);
                const iconColor = getWeatherColor(day.cloudCover, day.rainChance);
                const impact = getSolarImpact(day.solarHours, avgSunHours);
                const isSelected = selectedDay === i;
                const conf = getConfidenceBadge(day.confidence);

                return (
                  <button
                    key={day.date}
                    onClick={() => setSelectedDay(isSelected ? null : i)}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl cursor-pointer transition-all"
                    style={{
                      background: isSelected ? "rgba(56,189,248,0.08)" : "#f8f6f1",
                      border: `1px solid ${isSelected ? "rgba(56,189,248,0.25)" : "#e8e3da"}`,
                    }}
                  >
                    <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{formatDay(day.date)}</span>
                    <div className="w-6 h-6 flex items-center justify-center">
                      <i className={`${icon} text-base`} style={{ color: iconColor }} />
                    </div>
                    <span className="text-[9px] font-black" style={{ color: impact.color }}>{day.solarHours}h</span>
                    <div
                      className="w-full h-1 rounded-full"
                      style={{ background: `${impact.color}25` }}
                    >
                      <div
                        className="h-1 rounded-full"
                        style={{
                          width: `${Math.min((day.solarHours / 8) * 100, 100)}%`,
                          background: impact.color,
                        }}
                      />
                    </div>
                    {day.rainChance > 20 && (
                      <span className="text-[8px]" style={{ color: "var(--color-info)" }}>{day.rainChance}%</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected day detail */}
            {selected && (
              <div
                className="rounded-xl p-4 mb-4"
                style={{ background: "rgba(56,189,248,0.04)", border: "1px solid rgba(56,189,248,0.15)" }}
              >
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                    {formatDay(selected.date)}, {formatDate(selected.date)}
                  </p>
                  <div
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full"
                    style={{ background: getConfidenceBadge(selected.confidence).bg, border: `1px solid ${getConfidenceBadge(selected.confidence).color}25` }}
                  >
                    <span className="text-[9px] font-bold" style={{ color: getConfidenceBadge(selected.confidence).color }}>
                      {getConfidenceBadge(selected.confidence).label}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { icon: "ri-sun-line", label: "Solar hours", value: `${selected.solarHours}h`, color: "#fbbf24" },
                    { icon: "ri-cloud-line", label: "Cloud cover", value: `${selected.cloudCover}%`, color: "#94a3b8" },
                    { icon: "ri-drop-line", label: "Rain chance", value: `${selected.rainChance}%`, color: "#38bdf8" },
                    { icon: "ri-temp-hot-line", label: "Max temp", value: `${selected.tempMax}°C`, color: "var(--color-warning)" },
                    { icon: "ri-windy-line", label: "Wind", value: `${selected.windSpeed}km/h`, color: "#6b7c6e" },
                    { icon: "ri-flashlight-line", label: "UV index", value: `${selected.uvIndex}`, color: "#a78bfa" },
                  ].map((stat) => (
                    <div key={stat.label} className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1">
                        <i className={`${stat.icon} text-xs`} style={{ color: stat.color }} />
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</span>
                      </div>
                      <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Legend */}
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Solar quality:</span>
              {[
                { label: "Great", color: "var(--color-success)" },
                { label: "Good", color: "var(--color-success)" },
                { label: "Fair", color: "var(--color-warning)" },
                { label: "Poor", color: "var(--color-warning)" },
              ].map((l) => (
                <div key={l.label} className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{l.label}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
