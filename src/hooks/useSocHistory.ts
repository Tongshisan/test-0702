import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";

export interface SocDataPoint {
  id?: string;
  recorded_at: string;
  soc_pct: number;
  voltage_v?: number | null;
  source?: string | null;
  portable_panels_deployed?: boolean | null;
  drove_today?: boolean | null;
  drive_hours?: number | null;
  shore_power_last_night?: boolean | null;
  notes?: string | null;
  end_of_day_soc_predicted?: number | null;
}

export interface SocCheckInPayload {
  system_id: string;
  user_id: string;
  soc_percent: number;
  portable_panels_deployed?: boolean;
  drove_today?: boolean;
  drive_hours?: number;
  shore_power_last_night?: boolean;
  notes?: string;
  end_of_day_soc_predicted?: number;
}

// Simple relative time helper
function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function useSocHistory(systemId: string, limit = 30) {
  const [history, setHistory] = useState<SocDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [latestSoc, setLatestSoc] = useState<number | null>(null);
  const [latestEntry, setLatestEntry] = useState<SocDataPoint | null>(null);
  // Keep a stable ref to the current fetch so we can cancel stale results
  const fetchIdRef = useCallback(() => {}, []);
  const stableIdRef = { current: 0 };

  const doFetch = useCallback((sysId: string, lim: number) => {
    if (!sysId) { setLoading(false); setHistory([]); setLatestSoc(null); setLatestEntry(null); return () => {}; }
    // Increment generation so stale responses are ignored
    const gen = ++stableIdRef.current;
    setLoading(true);
    supabase
      .from("soc_history")
      .select("id, recorded_at, soc_pct, source, portable_panels_deployed, drove_today, drive_hours, shore_power_last_night, notes, end_of_day_soc_predicted")
      .eq("system_id", sysId)
      .order("recorded_at", { ascending: false })
      .limit(lim)
      .then(({ data, error }) => {
        // Drop stale responses
        if (gen !== stableIdRef.current) return;
        if (error) {
          console.warn("[useSocHistory] query error:", error.message, "systemId:", sysId);
          setHistory([]);
          setLatestSoc(null);
          setLatestEntry(null);
        } else if (data && data.length > 0) {
          const sorted = [...data].reverse() as SocDataPoint[];
          setHistory(sorted);
          const pct = data[0].soc_pct;
          setLatestSoc(pct != null ? Number(pct) : null);
          setLatestEntry(data[0] as SocDataPoint);
        } else {
          setHistory([]);
          setLatestSoc(null);
          setLatestEntry(null);
        }
        setLoading(false);
      });
    return () => { stableIdRef.current++; /* cancel */ };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchIdRef]);

  // Re-fetch whenever systemId or limit changes — direct dependency, no callback indirection
  useEffect(() => {
    const cancel = doFetch(systemId, limit);
    return cancel;
  }, [systemId, limit, doFetch]);

  const fetchHistory = useCallback(() => {
    doFetch(systemId, limit);
  }, [systemId, limit, doFetch]);

  // Re-fetch when another component (e.g. check-in modal) signals a save
  useEffect(() => {
    const handler = () => doFetch(systemId, limit);
    window.addEventListener("offgrid:soc-checkin-saved", handler);
    return () => window.removeEventListener("offgrid:soc-checkin-saved", handler);
  }, [systemId, limit, doFetch]);

  const saveCheckIn = useCallback(async (payload: SocCheckInPayload): Promise<boolean> => {
    const { error } = await supabase.from("soc_history").insert({
      system_id: payload.system_id,
      user_id: payload.user_id,
      soc_pct: payload.soc_percent,
      portable_panels_deployed: payload.portable_panels_deployed ?? false,
      drove_today: payload.drove_today ?? false,
      drive_hours: payload.drive_hours ?? 0,
      shore_power_last_night: payload.shore_power_last_night ?? false,
      notes: payload.notes ?? null,
      end_of_day_soc_predicted: payload.end_of_day_soc_predicted ?? null,
      source: "manual",
    });
    if (!error) {
      doFetch(payload.system_id, limit);
      return true;
    }
    return false;
  }, [limit, doFetch]);

  // Format last check-in time for display (local timezone)
  const lastCheckInAt = useMemo(() => {
    if (!latestEntry) return null;
    const d = new Date(latestEntry.recorded_at);
    return {
      time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      date: d.toLocaleDateString([], { day: "numeric", month: "short" }),
      relative: formatTimeAgo(latestEntry.recorded_at),
      iso: latestEntry.recorded_at,
    };
  }, [latestEntry]);

  return { history, loading, latestSoc, latestEntry, lastCheckInAt, saveCheckIn, refetch: fetchHistory };
}