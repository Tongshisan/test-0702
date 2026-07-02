import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export type RigsMode = "preview" | "live" | "checking";

interface UseCommunityRigsModeResult {
  mode: RigsMode;
  realCount: number;
  threshold: number;
  refresh: () => void;
}

const THRESHOLD = 3;

export function useCommunityRigsMode(): UseCommunityRigsModeResult {
  const [mode, setMode] = useState<RigsMode>("checking");
  const [realCount, setRealCount] = useState(0);

  const check = useCallback(async () => {
    try {
      const { count, error } = await supabase
        .from("community_rigs")
        .select("id", { count: "exact", head: true })
        .not("user_id", "is", null);

      if (error) {
        setMode("preview");
        setRealCount(0);
        return;
      }

      const countValue = count ?? 0;
      setRealCount(countValue);
      setMode(countValue >= THRESHOLD ? "live" : "preview");
    } catch {
      setMode("preview");
      setRealCount(0);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return { mode, realCount, threshold: THRESHOLD, refresh: check };
}