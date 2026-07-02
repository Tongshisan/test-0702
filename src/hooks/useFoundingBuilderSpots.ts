import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export function useFoundingBuilderSpots(): number | null {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("founding_member_spots")
      .select("total_spots, claimed_spots")
      .eq("tier", "builder")
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setRemaining(data.total_spots - data.claimed_spots);
      });
    return () => { cancelled = true; };
  }, []);

  return remaining;
}