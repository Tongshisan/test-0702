import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface FoundingSpotData {
  tier: string;
  total_spots: number;
  claimed_spots: number;
}

export interface FoundingSpotsResult {
  builderRemaining: number | null;
  vanliferRemaining: number | null;
  builderUrgency: "low" | "medium" | "high";
  vanliferUrgency: "low" | "medium" | "high";
  loading: boolean;
}

function getUrgency(remaining: number | null): "low" | "medium" | "high" {
  if (remaining === null) return "low";
  if (remaining <= 50) return "high";
  if (remaining <= 150) return "medium";
  return "low";
}

export function useFoundingSpots(): FoundingSpotsResult {
  const [data, setData] = useState<Record<string, FoundingSpotData>>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("founding_member_spots")
      .select("tier, total_spots, claimed_spots")
      .then(({ data: rows }) => {
        if (cancelled) return;
        if (rows) {
          const map: Record<string, FoundingSpotData> = {};
          rows.forEach((row) => {
            map[row.tier] = row as FoundingSpotData;
          });
          setData(map);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const builder = data["builder"] ?? null;
  const vanlifer = data["vanlifer"] ?? null;

  const builderRemaining = builder ? builder.total_spots - builder.claimed_spots : null;
  const vanliferRemaining = vanlifer ? vanlifer.total_spots - vanlifer.claimed_spots : null;

  return {
    builderRemaining,
    vanliferRemaining,
    builderUrgency: getUrgency(builderRemaining),
    vanliferUrgency: getUrgency(vanliferRemaining),
    loading,
  };
}