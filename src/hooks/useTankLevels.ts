/**
 * useTankLevels — Manage tank levels for a system
 * Supports manual updates, sensor auto-population, and water autonomy calculation
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export type TankType = "fresh" | "grey" | "black" | "lpg";

export interface TankLevel {
  id: string;
  system_id: string;
  user_id: string;
  tank_type: TankType;
  tank_group_id: string | null;
  display_order: number;
  label: string | null;
  capacity_liters: number;
  current_level_liters: number | null;
  level_source: "manual" | "sensor" | "estimate" | "offline";
  sensor_id: string | null;
  monitoring_connection_id: string | null;
  last_updated: string;
  created_at: string;
}

export interface TankLevelPercent extends TankLevel {
  percent: number | null;
  status: "ok" | "warning" | "critical" | "unknown";
}

export interface WaterAutonomy {
  fresh: { days: number | null; status: "ok" | "warning" | "critical" };
  grey: { days: number | null; status: "ok" | "warning" | "critical" };
  black: { days: number | null; status: "ok" | "warning" | "critical" };
  lpg: { days: number | null; status: "ok" | "warning" | "critical" };
}

const DEFAULT_DAILY_FRESH_L = 30;
const DEFAULT_DAILY_GREY_L = 25;
const DEFAULT_DAILY_BLACK_L = 5;
const DEFAULT_DAILY_LPG_KG = 0.5;

function getTankStatus(tank: TankLevel): "ok" | "warning" | "critical" | "unknown" {
  if (tank.current_level_liters == null) return "unknown";
  const pct = (tank.current_level_liters / tank.capacity_liters) * 100;

  if (tank.tank_type === "fresh" || tank.tank_type === "lpg") {
    // Low = bad
    if (pct <= 10) return "critical";
    if (pct <= 25) return "warning";
    return "ok";
  } else {
    // High = bad (grey, black)
    if (pct >= 90) return "critical";
    if (pct >= 75) return "warning";
    return "ok";
  }
}

export function useTankLevels(systemId: string | null) {
  const { user } = useAuth();
  const [tanks, setTanks] = useState<TankLevelPercent[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadTanks = useCallback(async () => {
    if (!user || !systemId) return;
    setLoading(true);
    const { data } = await supabase
      .from("tank_levels")
      .select("*")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .order("display_order", { ascending: true });

    if (data) {
      setTanks(data.map((t) => ({
        ...t,
        percent: t.current_level_liters != null
          ? Math.round((t.current_level_liters / t.capacity_liters) * 100)
          : null,
        status: getTankStatus(t),
      })));
    }
    setLoading(false);
  }, [user, systemId]);

  useEffect(() => { loadTanks(); }, [loadTanks]);

  const upsertTank = useCallback(async (tank: Partial<TankLevel> & { tank_type: TankType; capacity_liters: number }) => {
    if (!user || !systemId) return null;
    setSaving(true);
    const payload = {
      ...tank,
      user_id: user.id,
      system_id: systemId,
      last_updated: new Date().toISOString(),
    };
    const { data, error } = tank.id
      ? await supabase.from("tank_levels").update(payload).eq("id", tank.id).select().maybeSingle()
      : await supabase.from("tank_levels").insert(payload).select().maybeSingle();
    setSaving(false);
    if (!error && data) {
      await loadTanks();
      return data as TankLevel;
    }
    return null;
  }, [user, systemId, loadTanks]);

  const updateLevel = useCallback(async (tankId: string, liters: number, source: "manual" | "sensor" = "manual") => {
    if (!user) return;
    setSaving(true);
    await supabase.from("tank_levels").update({
      current_level_liters: liters,
      level_source: source,
      last_updated: new Date().toISOString(),
    }).eq("id", tankId).eq("user_id", user.id);
    setSaving(false);
    await loadTanks();
  }, [user, loadTanks]);

  const deleteTank = useCallback(async (tankId: string) => {
    if (!user) return;
    await supabase.from("tank_levels").delete().eq("id", tankId).eq("user_id", user.id);
    await loadTanks();
  }, [user, loadTanks]);

  const getAutonomy = useCallback((dailyFreshL = DEFAULT_DAILY_FRESH_L, dailyGreyL = DEFAULT_DAILY_GREY_L): WaterAutonomy => {
    const freshTanks = tanks.filter((t) => t.tank_type === "fresh");
    const greyTanks = tanks.filter((t) => t.tank_type === "grey");
    const blackTanks = tanks.filter((t) => t.tank_type === "black");
    const lpgTanks = tanks.filter((t) => t.tank_type === "lpg");

    const totalFreshL = freshTanks.reduce((s, t) => s + (t.current_level_liters ?? 0), 0);
    const totalGreyCapL = greyTanks.reduce((s, t) => s + t.capacity_liters, 0);
    const totalGreyCurrentL = greyTanks.reduce((s, t) => s + (t.current_level_liters ?? 0), 0);
    const totalBlackCapL = blackTanks.reduce((s, t) => s + t.capacity_liters, 0);
    const totalBlackCurrentL = blackTanks.reduce((s, t) => s + (t.current_level_liters ?? 0), 0);
    const totalLpgPct = lpgTanks.length > 0
      ? lpgTanks.reduce((s, t) => s + (t.percent ?? 0), 0) / lpgTanks.length
      : null;

    const freshDays = dailyFreshL > 0 && freshTanks.length > 0
      ? Math.floor(totalFreshL / dailyFreshL)
      : null;
    const greyDays = dailyGreyL > 0 && greyTanks.length > 0
      ? Math.floor((totalGreyCapL - totalGreyCurrentL) / dailyGreyL)
      : null;
    const blackDays = DEFAULT_DAILY_BLACK_L > 0 && blackTanks.length > 0
      ? Math.floor((totalBlackCapL - totalBlackCurrentL) / DEFAULT_DAILY_BLACK_L)
      : null;
    const lpgDays = totalLpgPct != null
      ? Math.floor((totalLpgPct / 100) * 30) // rough estimate: 30 days at 100%
      : null;

    return {
      fresh: {
        days: freshDays,
        status: freshDays == null ? "ok" : freshDays <= 1 ? "critical" : freshDays <= 3 ? "warning" : "ok",
      },
      grey: {
        days: greyDays,
        status: greyDays == null ? "ok" : greyDays <= 1 ? "critical" : greyDays <= 2 ? "warning" : "ok",
      },
      black: {
        days: blackDays,
        status: blackDays == null ? "ok" : blackDays <= 1 ? "critical" : blackDays <= 2 ? "warning" : "ok",
      },
      lpg: {
        days: lpgDays,
        status: lpgDays == null ? "ok" : lpgDays <= 2 ? "critical" : lpgDays <= 5 ? "warning" : "ok",
      },
    };
  }, [tanks]);

  return {
    tanks,
    loading,
    saving,
    reload: loadTanks,
    upsertTank,
    updateLevel,
    deleteTank,
    getAutonomy,
  };
}