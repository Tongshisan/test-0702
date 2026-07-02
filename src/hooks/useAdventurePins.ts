import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export interface AdventurePin {
  id: string;
  locationName: string;
  lat: number;
  lng: number;
  visitDate: string | null;
  photoUrl: string | null;
  notes: string | null;
  daysStayed: number | null;
  avgSunHours: number | null;
}

export function useAdventurePins(systemId: string | null, limit: number = 6) {
  const { user } = useAuth();
  const [pins, setPins] = useState<AdventurePin[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPins = useCallback(async () => {
    if (!user || !systemId) { setPins([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from("adventure_pins")
      .select("id, location_name, lat, lng, visit_date, photo_url, notes, days_stayed, avg_sun_hours")
      .eq("user_id", user.id)
      .eq("trip_id", null)
      .order("visit_date", { ascending: false })
      .limit(limit);
    if (data) {
      setPins(data.map((p) => ({
        id: p.id as string,
        locationName: p.location_name as string,
        lat: p.lat as number,
        lng: p.lng as number,
        visitDate: p.visit_date as string | null,
        photoUrl: p.photo_url as string | null,
        notes: p.notes as string | null,
        daysStayed: p.days_stayed as number | null,
        avgSunHours: p.avg_sun_hours as number | null,
      })));
    }
    setLoading(false);
  }, [user, systemId, limit]);

  useEffect(() => { fetchPins(); }, [fetchPins]);

  return { pins, loading, refresh: fetchPins };
}