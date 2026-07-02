/**
 * WeatherWidget — Weather card with solar impact + travel-aware location control
 * Clicking "Change" opens an inline UnifiedLocationPicker — no page navigation.
 *
 * Sprint A: Now uses useCurrentLocation for travel-aware location sync.
 * When the user checks in at a new location, all widgets update together.
 */

import { useState, useEffect, useCallback } from "react";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";

interface WeatherData {
  temp: number;
  condition: string;
  icon: string;
  windKph: number;
  cloudPct: number;
  humidity: number;
  hourly: { hour: number; temp: number; icon: string; cloudPct: number }[];
}

interface Props {
  locationProfile?: import("@/lib/systemData").LocationProfile | null;
  panelWatts?: number;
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

function getSolarImpact(cloudPct: number, windKph: number): string {
  if (cloudPct > 80) return "Heavy cloud cover — minimal solar output expected";
  if (cloudPct > 60) return "Mostly cloudy — expect 30–50% of peak solar output";
  if (cloudPct > 40) return "Partly cloudy — expect 60–80% of peak solar output";
  if (windKph > 30) return "Clear and windy — panels at peak efficiency";
  return "Clear skies — panels at full output";
}

export default function WeatherWidget({ locationProfile: propLocation, panelWatts: propPanelWatts }: Props = {}) {
  const { effectiveLocation, activeLocationProfile, setManualLocation } = useCurrentLocation();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  // Use effective location first (travel-aware), then prop, then profile
  const rawLocation = effectiveLocation ?? activeLocationProfile ?? propLocation ?? null;
  const locationProfile: { lat: number | null; lon: number | null; locationName?: string; name?: string } | null = rawLocation
    ? {
        lat: rawLocation.lat,
        lon: rawLocation.lon,
        locationName: (rawLocation as { locationName?: string }).locationName ?? (rawLocation as { name?: string }).name,
        name: (rawLocation as { name?: string }).name ?? (rawLocation as { locationName?: string }).locationName,
      }
    : null;
  const panelWatts = propPanelWatts ?? 0;

  const fetchWeather = useCallback(async () => {
    if (!locationProfile?.lat || !locationProfile?.lon) return;
    setLoading(true);
    setError(false);
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", locationProfile.lat!.toFixed(4));
      url.searchParams.set("longitude", locationProfile.lon!.toFixed(4));
      url.searchParams.set("current", "temperature_2m,cloud_cover,wind_speed_10m,relative_humidity_2m");
      url.searchParams.set("hourly", "temperature_2m,cloud_cover");
      url.searchParams.set("forecast_days", "1");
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
      const now = new Date().getHours();

      const hourly = hourlyTimes
        .map((t, i) => {
          const h = parseInt(t.split("T")[1]?.split(":")[0] ?? "0", 10);
          return { hour: h, temp: Math.round(hourlyTemps[i] ?? 20), cloudPct: hourlyCloud[i] ?? 30, icon: getWeatherIcon(hourlyCloud[i] ?? 30) };
        })
        .filter((h) => h.hour >= now && h.hour <= now + 6)
        .slice(0, 6);

      setWeather({
        temp,
        condition: cloudPct < 20 ? "Sunny" : cloudPct < 40 ? "Mostly Sunny" : cloudPct < 60 ? "Partly Cloudy" : cloudPct < 80 ? "Mostly Cloudy" : "Overcast",
        icon: getWeatherIcon(cloudPct),
        windKph,
        cloudPct,
        humidity,
        hourly,
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [locationProfile?.lat, locationProfile?.lon]);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  // Listen for location changes to re-fetch weather
  useEffect(() => {
    const handler = () => fetchWeather();
    window.addEventListener("offgrid:current-location-changed", handler);
    return () => window.removeEventListener("offgrid:current-location-changed", handler);
  }, [fetchWeather]);

  const handleLocationSelect = (r: LocationResult) => {
    setManualLocation({
      name: r.name,
      lat: r.lat,
      lon: r.lon,
      country: r.country ?? null,
      state: r.state ?? null,
      postcode: r.postcode ?? null,
    });
    setShowLocationPicker(false);
  };

  // ── No location ────────────────────────────────────────────────────────────
  if (!locationProfile?.lat) {
    return (
      <div
        className="rounded-2xl p-4 flex flex-col items-center justify-center gap-3"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
      >
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-map-pin-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <div className="text-center">
          <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>No location set</p>
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            Add a location to see weather &amp; solar forecasts
          </p>
        </div>
        {showLocationPicker ? (
          <div className="w-full">
            <UnifiedLocationPicker
              mode="compact"
              value={null}
              onSelect={handleLocationSelect}
              onClear={() => setShowLocationPicker(false)}
              placeholder="Search suburb, city, postcode..."
              showTypeLabels={false}
              showGPS={true}
              autoFocus={true}
            />
          </div>
        ) : (
          <button
            onClick={() => setShowLocationPicker(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: "color-mix(in srgb, var(--color-primary) 10%, transparent)",
              color: "var(--color-primary)",
              border: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)",
            }}
          >
            <i className="ri-map-pin-add-line text-xs" />
            Set location
          </button>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className="rounded-2xl p-4 flex items-center justify-center h-full"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
      >
        <i className="ri-loader-4-line animate-spin" style={{ color: "var(--color-ink-faint)" }} />
      </div>
    );
  }

  if (error || !weather) {
    return (
      <div
        className="rounded-2xl p-4 flex flex-col items-center justify-center gap-3 h-full"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
      >
        <i className="ri-cloud-off-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-xs text-center" style={{ color: "var(--color-ink-faint)" }}>Weather unavailable</p>
        <button
          onClick={fetchWeather}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
        >
          <i className="ri-refresh-line text-[10px]" />
          Retry
        </button>
      </div>
    );
  }

  const weatherColorVar = getWeatherColorVar(weather.cloudPct);
  const solarImpact = getSolarImpact(weather.cloudPct, weather.windKph);
  const locationDisplayName = (locationProfile?.locationName ?? locationProfile?.name ?? "Your location").split(",")[0];

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
    >
      {/* Main weather display */}
      <div
        className="px-4 py-3 flex items-center gap-3 cursor-pointer"
        onClick={() => setExpanded((v) => !v)}
      >
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${weatherColorVar} 12%, transparent)` }}
        >
          <i className={`${weather.icon} text-xl`} style={{ color: weatherColorVar }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold" style={{ color: "var(--color-ink)" }}>{weather.temp}°</span>
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{weather.condition}</span>
          </div>
          {/* Location display */}
          <div className="flex items-center gap-1 mt-0.5">
            <i className="ri-map-pin-2-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
            <span className="text-[9px] truncate max-w-[90px]" style={{ color: "var(--color-ink-faint)" }}>
              {locationDisplayName}
            </span>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-windy-line mr-0.5" />{weather.windKph}km/h
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-drop-line mr-0.5" />{weather.humidity}%
          </p>
        </div>
      </div>

      {/* Travel location update nudge — opens inline picker, no navigation */}
      <div
        className="px-4 py-2 flex items-center gap-2 border-t"
        style={{ borderColor: "var(--color-border-light)" }}
      >
        <i className="ri-roadster-line text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-[9px] flex-1" style={{ color: "var(--color-ink-faint)" }}>
          Travelling? Update location for accurate forecasts
        </p>
        <button
          onClick={() => setShowLocationPicker((v) => !v)}
          className="text-[9px] font-bold cursor-pointer whitespace-nowrap transition-colors"
          style={{ color: "var(--color-primary)" }}
        >
          Change →
        </button>
      </div>

      {/* Inline location picker — appears in-card, no navigation */}
      {showLocationPicker && (
        <div
          className="px-4 py-3 border-t"
          style={{ borderColor: "var(--color-border-light)", background: "var(--color-surface-muted)" }}
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Update your location</p>
            <button
              onClick={() => setShowLocationPicker(false)}
              className="text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] cursor-pointer"
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          <UnifiedLocationPicker
            mode="compact"
            value={null}
            onSelect={handleLocationSelect}
            onClear={() => setShowLocationPicker(false)}
            placeholder="Search suburb, city, postcode..."
            showTypeLabels={false}
            showGPS={true}
            autoFocus={true}
          />
        </div>
      )}

      {/* Hourly strip */}
      {weather.hourly.length > 0 && (
        <div
          className="px-4 py-2 flex items-center gap-2 overflow-x-auto border-t"
          style={{ borderColor: "var(--color-border-light)" }}
        >
          {weather.hourly.map((h) => (
            <div key={h.hour} className="flex flex-col items-center gap-1 flex-shrink-0">
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                {h.hour === new Date().getHours() ? "Now" : `${h.hour > 12 ? h.hour - 12 : h.hour}${h.hour >= 12 ? "pm" : "am"}`}
              </span>
              <i className={`${h.icon} text-xs`} style={{ color: getWeatherColorVar(h.cloudPct) }} />
              <span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{h.temp}°</span>
            </div>
          ))}
        </div>
      )}

      {/* Solar impact */}
      {panelWatts > 0 && (
        <div className="px-4 py-2 border-t" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="flex items-start gap-2">
            <i className="ri-flashlight-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: weatherColorVar }} />
            <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{solarImpact}</p>
          </div>
        </div>
      )}

      {/* Expanded detail */}
      {expanded && (
        <div
          className="px-4 py-3 border-t flex flex-col gap-2"
          style={{ borderColor: "var(--color-border-light)", background: "var(--color-surface-muted)" }}
        >
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
            System impact
          </p>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <i className="ri-sun-line text-[10px]" style={{ color: "var(--color-warning)" }} />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Cloud cover: {weather.cloudPct}% — {weather.cloudPct < 30 ? "Excellent" : weather.cloudPct < 60 ? "Good" : "Poor"} solar conditions
              </p>
            </div>
            <div className="flex items-center gap-2">
              <i className="ri-windy-line text-[10px]" style={{ color: "var(--color-cool)" }} />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Wind {weather.windKph}km/h — {weather.windKph > 20 ? "Good ventilation for battery cooling" : "Calm conditions"}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}