import { useState, useEffect, useCallback } from "react";
import {
  fetchSolarForecast,
  fetchSolarProfile,
  type SolarForecastResult,
  type SolarProfile,
} from "@/lib/solarApi";

export interface CurrentConditions {
  tempC: number;
  cloudCover: number;
  ghi: number;
  dni: number;
  dhi: number;
  windSpeed: number;
}

export interface SolarForecastData {
  current: CurrentConditions | null;
  forecast: SolarForecastResult | null;
  historical: SolarProfile | null;
  loading: boolean;
  error: string | null;
}

export function useSolarForecastData(
  lat: number,
  lng: number,
  tilt: number,
  azimuth: number,
) {
  const [data, setData] = useState<SolarForecastData>({
    current: null,
    forecast: null,
    historical: null,
    loading: false,
    error: null,
  });

  const fetchData = useCallback(async () => {
    if (!lat || !lng) return;
    setData((prev) => ({ ...prev, loading: true, error: null }));

    // Fetch each source independently so a single failure doesn't kill everything
    let current: CurrentConditions | null = null;
    let forecast: SolarForecastResult | null = null;
    let historical: SolarProfile | null = null;
    const errors: string[] = [];

    // 1. Current conditions
    try {
      const currentUrl = new URL(
        "https://api.open-meteo.com/v1/forecast",
      );
      currentUrl.searchParams.set("latitude", lat.toFixed(4));
      currentUrl.searchParams.set("longitude", lng.toFixed(4));
      currentUrl.searchParams.set(
        "current",
        "temperature_2m,cloud_cover,shortwave_radiation,direct_radiation,diffuse_radiation,windspeed_10m",
      );
      currentUrl.searchParams.set("timezone", "auto");

      const currentRes = await fetch(currentUrl.toString()).then((r) => r.json());
      const c = currentRes.current;
      if (c) {
        current = {
          tempC: c.temperature_2m,
          cloudCover: c.cloud_cover,
          ghi: c.shortwave_radiation,
          dni: c.direct_radiation,
          dhi: c.diffuse_radiation,
          windSpeed: c.windspeed_10m,
        };
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Current weather unavailable");
    }

    // 2. 14-day forecast (hourly + daily)
    try {
      forecast = await fetchSolarForecast(lat, lng, tilt, azimuth);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Forecast unavailable");
    }

    // 3. Historical monthly averages
    try {
      historical = await fetchSolarProfile(lat, lng, tilt, azimuth);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Historical data unavailable");
    }

    setData({
      current,
      forecast,
      historical,
      loading: false,
      error: errors.length > 0 ? errors.join("; ") : null,
    });
  }, [lat, lng, tilt, azimuth]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { ...data, refetch: fetchData };
}