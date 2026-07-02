/**
 * HeroWeatherStrip — 7-day weather + solar forecast in a floating pill
 *
 * Sprint A: Now uses useCurrentLocation for travel-aware location sync.
 * When the user checks in at a new location, the hero strip updates automatically.
 */

import { useState, useEffect, useCallback } from "react";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";

interface DayForecast {
  date: Date;
  dayLabel: string;
  dateLabel: string;
  tempMax: number;
  tempMin: number;
  cloudCover: number;
  precipProb: number;
  ghiWh: number;
  psh: number;
  weatherCode: number;
  isToday: boolean;
}

interface LocationInfo {
  name: string;
  lat: number;
  lon: number;
}

function getWeatherIcon(code: number, cloudCover: number): { icon: string; label: string } {
  if (code === 0) return { icon: "ri-sun-line", label: "Clear" };
  if (code <= 2) return { icon: "ri-sun-cloudy-line", label: "Partly cloudy" };
  if (code === 3) return { icon: "ri-cloudy-line", label: "Overcast" };
  if (code <= 49) return { icon: "ri-mist-line", label: "Foggy" };
  if (code <= 59) return { icon: "ri-drizzle-line", label: "Drizzle" };
  if (code <= 69) return { icon: "ri-heavy-showers-line", label: "Rain" };
  if (code <= 79) return { icon: "ri-snowy-line", label: "Snow" };
  if (code <= 84) return { icon: "ri-showers-line", label: "Showers" };
  if (code <= 99) return { icon: "ri-thunderstorms-line", label: "Storm" };
  if (cloudCover > 70) return { icon: "ri-cloudy-line", label: "Cloudy" };
  if (cloudCover > 40) return { icon: "ri-sun-cloudy-line", label: "Partly cloudy" };
  return { icon: "ri-sun-line", label: "Clear" };
}

function getPshColor(psh: number): string {
  if (psh >= 5) return "var(--color-success)";
  if (psh >= 3.5) return "var(--color-warning)";
  if (psh >= 2) return "var(--color-warning)";
  return "var(--color-danger)";
}

function getPshBarWidth(psh: number): number {
  return Math.min(100, Math.round((psh / 8) * 100));
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function fetchForecast(lat: number, lon: number): Promise<DayForecast[]> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("daily", [
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_probability_max",
    "cloud_cover_mean",
    "shortwave_radiation_sum",
    "weather_code",
  ].join(","));
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "7");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Open-Meteo forecast failed");
  const data = await res.json();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (data.daily?.time ?? []).slice(0, 7).map((dateStr: string, i: number) => {
    const date = new Date(dateStr);
    const isToday = date.toDateString() === today.toDateString();
    const ghiWh = data.daily.shortwave_radiation_sum?.[i] ?? 0;
    const psh = Math.round((ghiWh / 1000) * 0.85 * 10) / 10;
    const cloudCover = data.daily.cloud_cover_mean?.[i] ?? 0;
    const weatherCode = data.daily.weather_code?.[i] ?? 0;

    return {
      date,
      dayLabel: isToday ? "Today" : DAY_NAMES[date.getDay()],
      dateLabel: `${date.getDate()} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][date.getMonth()]}`,
      tempMax: Math.round(data.daily.temperature_2m_max?.[i] ?? 0),
      tempMin: Math.round(data.daily.temperature_2m_min?.[i] ?? 0),
      cloudCover: Math.round(cloudCover),
      precipProb: Math.round(data.daily.precipitation_probability_max?.[i] ?? 0),
      ghiWh: Math.round(ghiWh),
      psh,
      weatherCode,
      isToday,
    };
  });
}

async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`
    );
    const data = await res.json();
    const a = data.address ?? {};
    const city = a.city || a.town || a.village || a.county || "";
    const state = a.state || "";
    const parts = [city, state].filter(Boolean);
    return parts.join(", ") || `${lat.toFixed(1)}°, ${lon.toFixed(1)}°`;
  } catch {
    return `${lat.toFixed(1)}°, ${lon.toFixed(1)}°`;
  }
}

export default function HeroWeatherStrip() {
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [geoRequested, setGeoRequested] = useState(false);
  const { effectiveLocation } = useCurrentLocation();

  const loadForecast = useCallback(async (lat: number, lon: number, name: string) => {
    setLoading(true);
    setError(null);
    try {
      const days = await fetchForecast(lat, lon);
      setForecast(days);
      setLocation({ name, lat, lon });
    } catch {
      setError("Could not load forecast");
    }
    setLoading(false);
  }, []);

  const requestGeo = useCallback(() => {
    if (!navigator.geolocation || geoRequested) return;
    setGeoRequested(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const name = await reverseGeocode(latitude, longitude);
        loadForecast(latitude, longitude, name);
      },
      () => {
        loadForecast(-33.87, 151.21, "Sydney, NSW");
      },
      { timeout: 8000 }
    );
  }, [geoRequested, loadForecast]);

  useEffect(() => {
    // If we have an effective location from the dashboard, use it immediately
    if (effectiveLocation) {
      loadForecast(effectiveLocation.lat, effectiveLocation.lon, effectiveLocation.name);
    } else {
      // Otherwise fall back to GPS detection
      const t = setTimeout(requestGeo, 1200);
      return () => clearTimeout(t);
    }
  }, [effectiveLocation, loadForecast, requestGeo]);

  // Listen for location changes to re-fetch forecast
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ location: { lat: number; lon: number; name: string } | null }>).detail;
      if (detail?.location) {
        loadForecast(detail.location.lat, detail.location.lon, detail.location.name);
      }
    };
    window.addEventListener("offgrid:current-location-changed", handler);
    return () => window.removeEventListener("offgrid:current-location-changed", handler);
  }, [loadForecast]);

  if (dismissed) return null;
  if (!loading && forecast.length === 0 && !error) return null;

  const today = forecast[0];
  const nextDays = forecast.slice(1, 7);
  const todayWeather = today ? getWeatherIcon(today.weatherCode, today.cloudCover) : null;
  const pshColor = today ? getPshColor(today.psh) : "#f97316";

  return (
    <div className="fixed top-20 right-4 md:right-6 z-40">
      <div
        className="rounded-xl overflow-hidden transition-all duration-300"
        style={{
          background: "rgba(10,10,10,0.88)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255,255,255,0.10)",
          width: expanded ? "260px" : "auto",
          minWidth: expanded ? "260px" : "0",
          boxShadow: "0 4px 20px color-mix(in srgb, #000 50%, transparent)",
        }}
      >
        {/* Loading */}
        {loading && (
          <div className="flex items-center gap-2 px-3 py-2">
            <i className="ri-loader-4-line animate-spin text-white/25 text-xs" />
            <span className="text-[10px] text-white/25">Loading...</span>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="flex items-center gap-2 px-3 py-2">
            <i className="ri-error-warning-line text-white/20 text-xs" />
            <span className="text-[10px] text-white/20">{error}</span>
          </div>
        )}

        {/* ── Collapsed pill ── */}
        {!loading && today && !expanded && (
          <button
            onClick={() => setExpanded(true)}
            className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-white/5 transition-colors"
          >
            {/* Weather icon */}
            <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
              <i className={`${todayWeather?.icon} text-sm text-white/60`} />
            </div>

            {/* Temp */}
            <span className="text-sm font-bold text-white leading-none">{today.tempMax}°</span>
            <span className="text-xs text-white/30">{today.tempMin}°</span>

            {/* Divider */}
            <div className="w-px h-3 bg-white/15 flex-shrink-0" />

            {/* Solar PSH */}
            <div className="flex items-center gap-1">
              <i className="ri-sun-line text-[10px]" style={{ color: pshColor }} />
              <span className="text-xs font-bold" style={{ color: pshColor }}>{today.psh}h</span>
            </div>

            {/* Location */}
            <span className="text-[9px] text-white/30 truncate max-w-[80px] hidden sm:block">
              {location?.name?.split(",")[0] ?? ""}
            </span>

            {/* Expand chevron */}
            <i className="ri-arrow-down-s-line text-white/20 text-xs flex-shrink-0" />

            {/* Dismiss */}
            <button
              onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
              className="w-4 h-4 flex items-center justify-center rounded text-white/20 hover:text-white/50 transition-colors cursor-pointer flex-shrink-0 ml-0.5"
            >
              <i className="ri-close-line text-[10px]" />
            </button>
          </button>
        )}

        {/* ── Expanded: full 7-day ── */}
        {!loading && today && expanded && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5 border-b border-white/8">
              <div className="flex items-center gap-1.5">
                <i className="ri-map-pin-line text-[#f97316] text-[9px]" />
                <span className="text-[9px] text-white/40 truncate max-w-[150px]">
                  {location?.name ?? "Detecting..."}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setExpanded(false)}
                  className="w-5 h-5 flex items-center justify-center rounded text-white/25 hover:text-white/60 transition-colors cursor-pointer"
                >
                  <i className="ri-arrow-up-s-line text-xs" />
                </button>
                <button
                  onClick={() => setDismissed(true)}
                  className="w-5 h-5 flex items-center justify-center rounded text-white/20 hover:text-white/50 transition-colors cursor-pointer"
                >
                  <i className="ri-close-line text-[10px]" />
                </button>
              </div>
            </div>

            {/* Today featured */}
            <div className="px-3 py-2.5 border-b border-white/6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
                  <i className={`${todayWeather?.icon} text-xl text-white/60`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-extrabold text-white leading-none">{today.tempMax}°</span>
                    <span className="text-xs text-white/30">{today.tempMin}°</span>
                    <span className="text-[10px] text-white/35 ml-0.5">{todayWeather?.label}</span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-sm font-bold" style={{ color: pshColor }}>{today.psh}h</span>
                  <p className="text-[8px] text-white/25">solar</p>
                </div>
              </div>
              {/* Solar bar */}
              <div className="mt-2 h-1 bg-white/8 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${getPshBarWidth(today.psh)}%`, backgroundColor: pshColor }}
                />
              </div>
            </div>

            {/* Next 6 days */}
            <div className="py-0.5">
              {nextDays.map((day, i) => {
                const w = getWeatherIcon(day.weatherCode, day.cloudCover);
                const c = getPshColor(day.psh);
                return (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/3 transition-colors">
                    <span className="text-[9px] font-semibold text-white/40 w-7 flex-shrink-0">{day.dayLabel}</span>
                    <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                      <i className={`${w.icon} text-xs text-white/35`} />
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="text-[9px] font-bold text-white/65">{day.tempMax}°</span>
                      <span className="text-[8px] text-white/25">{day.tempMin}°</span>
                    </div>
                    <div className="flex-1 h-1 bg-white/8 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${getPshBarWidth(day.psh)}%`, backgroundColor: c }} />
                    </div>
                    <span className="text-[8px] font-bold w-7 text-right flex-shrink-0" style={{ color: c }}>{day.psh}h</span>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="px-3 py-1.5 border-t border-white/6">
              <span className="text-[7px] text-white/15 flex items-center gap-1">
                <i className="ri-sun-line text-[7px]" />
                Open-Meteo · peak sun hours
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
