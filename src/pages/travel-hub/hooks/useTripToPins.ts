import { useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface TripStop {
  id: string;
  trip_id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  country: string | null;
  region: string | null;
  arrival_date: string | null;
  nights: number | null;
}

export function useTripToPins() {
  const { user } = useAuth();

  const convertTrip = useCallback(async (tripId: string) => {
    if (!user) return { success: false, error: "Not logged in" };

    // Get trip stops
    const { data: stops } = await supabase
      .from("trip_stops")
      .select("*")
      .eq("trip_id", tripId)
      .order("stop_order", { ascending: true });

    if (!stops || stops.length === 0) {
      return { success: false, error: "No stops found for this trip" };
    }

    // Check which stops already have pins
    const { data: existingPins } = await supabase
      .from("adventure_pins")
      .select("trip_id, location_name")
      .eq("user_id", user.id)
      .eq("trip_id", tripId);

    const existingNames = new Set((existingPins ?? []).map((p) => p.location_name));

    const pinsToInsert = (stops as TripStop[])
      .filter((s) => s.lat && s.lng && !existingNames.has(s.location_name))
      .map((s) => ({
        user_id: user.id,
        pin_type: "been_there" as const,
        location_name: s.location_name,
        lat: s.lat!,
        lng: s.lng!,
        country: s.country,
        region: s.region,
        visit_date: s.arrival_date,
        days_stayed: s.nights ?? 1,
        trip_id: tripId,
        is_public: false,
        mood: "adventurous",
      }));

    if (pinsToInsert.length === 0) {
      return { success: true, created: 0, message: "All stops already have pins" };
    }

    const { error } = await supabase.from("adventure_pins").insert(pinsToInsert);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, created: pinsToInsert.length };
  }, [user]);

  // Auto-convert when trips are marked completed
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel("trip-completions")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "trips",
          filter: `user_id=eq.${user.id}`,
        },
        async (payload: any) => {
          if (payload.new.status === "completed" && payload.old.status !== "completed") {
            await convertTrip(payload.new.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, convertTrip]);

  return { convertTrip };
}