import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface NearbyCampsite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: string;
  solar_score: number | null;
  avg_sun_hours: number | null;
  distance_km: number;
  is_free: boolean;
  facilities: string[];
  common_shade_level: string | null;
  avg_signal_bars: number | null;
  starlink_success_rate: number | null;
  photo_url: string | null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function useNearbyCampsites(
  lat: number | null,
  lng: number | null,
  radiusKm: number = 100,
  minSolarScore: number = 0,
  freeOnly: boolean = false
) {
  const [campsites, setCampsites] = useState<NearbyCampsite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNearby = useCallback(async () => {
    if (lat == null || lng == null) { setCampsites([]); return; }
    setLoading(true);
    setError(null);
    try {
      // Approximate bounding box for quick filtering
      const latDelta = radiusKm / 111;
      const lngDelta = radiusKm / (111 * Math.cos((lat * Math.PI) / 180));
      let query = supabase
        .from("campsites")
        .select("id, name, lat, lng, type, solar_score, avg_sun_hours, is_free, facilities, common_shade_level, avg_signal_bars, starlink_success_rate, photo_url")
        .gte("lat", lat - latDelta)
        .lte("lat", lat + latDelta)
        .gte("lng", lng - lngDelta)
        .lte("lng", lng + lngDelta);
      if (minSolarScore > 0) query = query.gte("solar_score", minSolarScore);
      if (freeOnly) query = query.eq("is_free", true);
      const { data, error: dbError } = await query;
      if (dbError) throw dbError;
      const mapped = ((data as Record<string, unknown>[]) ?? [])
        .map((r) => ({
          id: r.id as string,
          name: r.name as string,
          lat: r.lat as number,
          lng: r.lng as number,
          type: r.type as string,
          solar_score: r.solar_score as number | null,
          avg_sun_hours: r.avg_sun_hours as number | null,
          distance_km: Math.round(haversineKm(lat, lng, r.lat as number, r.lng as number) * 10) / 10,
          is_free: r.is_free as boolean,
          facilities: Array.isArray(r.facilities) ? (r.facilities as string[]) : [],
          common_shade_level: r.common_shade_level as string | null,
          avg_signal_bars: r.avg_signal_bars as number | null,
          starlink_success_rate: r.starlink_success_rate as number | null,
          photo_url: r.photo_url as string | null,
        }))
        .filter((c) => c.distance_km <= radiusKm)
        .sort((a, b) => a.distance_km - b.distance_km);
      setCampsites(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load nearby campsites");
    } finally {
      setLoading(false);
    }
  }, [lat, lng, radiusKm, minSolarScore, freeOnly]);

  useEffect(() => { fetchNearby(); }, [fetchNearby]);

  return { campsites, loading, error, refresh: fetchNearby };
}