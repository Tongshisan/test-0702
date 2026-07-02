import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface NearbyRigOwner {
  id: string;
  display_name: string;
  avatar_url: string | null;
  lat: number | null;
  lng: number | null;
  location_name: string | null;
  system_type: string | null;
  voltage: number | null;
  chemistry: string | null;
  skills: string[];
  distance_km: number;
  is_available: boolean;
  last_active: string | null;
  reputation_score: number | null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function useNearbyRigOwners(
  lat: number | null,
  lng: number | null,
  radiusKm: number = 100,
  matchSystemType?: string,
  matchVoltage?: number
) {
  const [owners, setOwners] = useState<NearbyRigOwner[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNearby = useCallback(async () => {
    if (lat == null || lng == null) { setOwners([]); return; }
    setLoading(true);
    setError(null);
    try {
      const { data, error: dbError } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, lat, lng, location_name, system_type, voltage, chemistry, skills, is_available, last_active, reputation_score")
        .not("lat", "is", null)
        .not("lng", "is", null)
        .eq("is_available", true)
        .order("last_active", { ascending: false })
        .limit(50);
      if (dbError) throw dbError;
      let mapped = ((data as Record<string, unknown>[]) ?? [])
        .map((r) => ({
          id: r.id as string,
          display_name: r.display_name as string,
          avatar_url: r.avatar_url as string | null,
          lat: r.lat as number | null,
          lng: r.lng as number | null,
          location_name: r.location_name as string | null,
          system_type: r.system_type as string | null,
          voltage: r.voltage as number | null,
          chemistry: r.chemistry as string | null,
          skills: Array.isArray(r.skills) ? (r.skills as string[]) : [],
          distance_km: r.lat && r.lng ? Math.round(haversineKm(lat, lng, r.lat as number, r.lng as number) * 10) / 10 : 9999,
          is_available: r.is_available as boolean,
          last_active: r.last_active as string | null,
          reputation_score: r.reputation_score as number | null,
        }))
        .filter((b) => b.distance_km <= radiusKm);
      if (matchSystemType) {
        mapped = mapped.filter((b) => b.system_type === matchSystemType);
      }
      if (matchVoltage) {
        mapped = mapped.filter((b) => b.voltage === matchVoltage);
      }
      mapped.sort((a, b) => a.distance_km - b.distance_km);
      setOwners(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load nearby rig owners");
    } finally {
      setLoading(false);
    }
  }, [lat, lng, radiusKm, matchSystemType, matchVoltage]);

  useEffect(() => { fetchNearby(); }, [fetchNearby]);

  return { owners, loading, error, refresh: fetchNearby };
}