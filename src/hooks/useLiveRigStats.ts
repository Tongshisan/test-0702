/**
 * useLiveRigStats — Real-time rig statistics from monitoring + SOC history
 *
 * Combines live monitoring data (Victron VRM, Renogy ONE) with manual SOC
 * check-ins to provide accurate real-time stats for the rig shell.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export interface LiveRigStats {
  soc: number | null;
  voltage: number | null;
  current: number | null;
  power: number | null;
  pvPower: number | null;
  sunHours: number | null;
  autonomy: number | null;
  daysActive: number | null;
  checkIns: number | null;
  isLive: boolean;
  lastUpdated: string | null;
  source: "live" | "manual" | "none";
}

const DEFAULT_STATS: LiveRigStats = {
  soc: null,
  voltage: null,
  current: null,
  power: null,
  pvPower: null,
  sunHours: null,
  autonomy: null,
  daysActive: null,
  checkIns: null,
  isLive: false,
  lastUpdated: null,
  source: "none",
};

export function useLiveRigStats(systemId: string | null): LiveRigStats {
  const { user } = useAuth();
  const [stats, setStats] = useState<LiveRigStats>(DEFAULT_STATS);

  const fetchStats = useCallback(async () => {
    if (!user || !systemId) {
      setStats(DEFAULT_STATS);
      return;
    }

    try {
      // 1. Check for active monitoring connection
      const { data: connection } = await supabase
        .from("monitoring_connections")
        .select("id, provider, is_active, last_sync_at")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .eq("is_active", true)
        .order("last_sync_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // 2. If live connection exists, get latest reading
      if (connection) {
        const { data: reading } = await supabase
          .from("monitoring_readings")
          .select("soc_percent, battery_voltage, battery_current, battery_power_w, pv_power_w, recorded_at")
          .eq("user_id", user.id)
          .eq("system_id", systemId)
          .eq("connection_id", connection.id)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (reading) {
          // Check if reading is recent (within last 30 minutes)
          const readingTime = new Date(reading.recorded_at as string);
          const now = new Date();
          const minutesAgo = (now.getTime() - readingTime.getTime()) / (1000 * 60);

          if (minutesAgo < 30) {
            // Get check-in count
            const { count: checkInCount } = await supabase
              .from("soc_history")
              .select("id", { count: "exact", head: true })
              .eq("user_id", user.id)
              .eq("system_id", systemId);

            // Get system creation date for days active
            const { data: systemData } = await supabase
              .from("saved_systems")
              .select("created_at")
              .eq("id", systemId)
              .eq("user_id", user.id)
              .maybeSingle();

            const createdAt = systemData?.created_at ? new Date(systemData.created_at as string) : null;
            const daysActive = createdAt
              ? Math.max(1, Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24)))
              : null;

            setStats({
              soc: reading.soc_percent !== null ? Math.round(reading.soc_percent as number) : null,
              voltage: reading.battery_voltage !== null ? Number((reading.battery_voltage as number).toFixed(1)) : null,
              current: reading.battery_current !== null ? Number((reading.battery_current as number).toFixed(1)) : null,
              power: reading.battery_power_w !== null ? Math.round(reading.battery_power_w as number) : null,
              pvPower: reading.pv_power_w !== null ? Math.round(reading.pv_power_w as number) : null,
              sunHours: null, // Would need location profile
              autonomy: null, // Would need load profile calculation
              daysActive,
              checkIns: checkInCount ?? 0,
              isLive: true,
              lastUpdated: reading.recorded_at as string,
              source: "live",
            });
            return;
          }
        }
      }

      // 3. Fallback: manual SOC history
      const { data: latestSoc } = await supabase
        .from("soc_history")
        .select("soc_pct, recorded_at")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestSoc) {
        const { count: checkInCount } = await supabase
          .from("soc_history")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("system_id", systemId);

        const { data: systemData } = await supabase
          .from("saved_systems")
          .select("created_at")
          .eq("id", systemId)
          .eq("user_id", user.id)
          .maybeSingle();

        const createdAt = systemData?.created_at ? new Date(systemData.created_at as string) : null;
        const now = new Date();
        const daysActive = createdAt
          ? Math.max(1, Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24)))
          : null;

        setStats({
          soc: latestSoc.soc_pct !== null ? (latestSoc.soc_pct as number) : null,
          voltage: null,
          current: null,
          power: null,
          pvPower: null,
          sunHours: null,
          autonomy: null,
          daysActive,
          checkIns: checkInCount ?? 0,
          isLive: false,
          lastUpdated: latestSoc.recorded_at as string,
          source: "manual",
        });
        return;
      }

      // 4. No data at all
      setStats(DEFAULT_STATS);
    } catch {
      setStats(DEFAULT_STATS);
    }
  }, [user, systemId]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Poll every 60 seconds for live data
  useEffect(() => {
    if (!user || !systemId) return;
    const interval = setInterval(fetchStats, 60000);
    return () => clearInterval(interval);
  }, [user, systemId, fetchStats]);

  return stats;
}