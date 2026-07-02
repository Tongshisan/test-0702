/**
 * useTemperatureReadings — Fetch temperature channel readings from monitoring_readings
 * Supports battery, ambient, fridge, heater zones
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export type TempZone = "battery" | "ambient" | "fridge" | "heater";

export interface TempReading {
  zone: TempZone;
  value: number;
  unit: "celsius";
  sensor_id: string | null;
  recorded_at: string;
  status: "ok" | "warning" | "critical";
  label: string;
}

const ZONE_LABELS: Record<TempZone, string> = {
  battery: "Battery",
  ambient: "Ambient",
  fridge: "Fridge",
  heater: "Heater Outlet",
};

function getTempStatus(zone: TempZone, value: number): "ok" | "warning" | "critical" {
  if (zone === "battery") {
    if (value < 0) return "critical";   // LiFePO4 charging below 0°C = damage risk
    if (value < 5) return "warning";    // Cold charge warning
    if (value > 45) return "critical";  // Overheating
    if (value > 40) return "warning";
    return "ok";
  }
  if (zone === "fridge") {
    if (value > 8) return "critical";   // Food safety
    if (value > 5) return "warning";
    if (value < -2) return "warning";   // Freezing in fridge zone
    return "ok";
  }
  if (zone === "ambient") {
    if (value > 45) return "warning";
    if (value < -10) return "warning";
    return "ok";
  }
  return "ok";
}

export function useTemperatureReadings(systemId: string | null) {
  const { user } = useAuth();
  const [readings, setReadings] = useState<TempReading[]>([]);
  const [history, setHistory] = useState<Record<TempZone, number[]>>({
    battery: [], ambient: [], fridge: [], heater: [],
  });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user || !systemId) return;
    setLoading(true);

    // Get latest reading per zone
    const { data: latest } = await supabase
      .from("monitoring_readings")
      .select("sub_type, battery_temp_c, recorded_at, sensor_id")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .eq("channel_type", "thermal")
      .order("recorded_at", { ascending: false })
      .limit(50);

    if (latest) {
      const seen = new Set<string>();
      const result: TempReading[] = [];
      for (const r of latest) {
        const zone = (r.sub_type ?? "ambient") as TempZone;
        if (seen.has(zone)) continue;
        seen.add(zone);
        const value = r.battery_temp_c ?? 0;
        result.push({
          zone,
          value,
          unit: "celsius",
          sensor_id: r.sensor_id,
          recorded_at: r.recorded_at,
          status: getTempStatus(zone, value),
          label: ZONE_LABELS[zone] ?? zone,
        });
      }
      setReadings(result);
    }

    // Also get battery_temp_c from power readings for battery zone
    const { data: powerReadings } = await supabase
      .from("monitoring_readings")
      .select("battery_temp_c, recorded_at")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .not("battery_temp_c", "is", null)
      .order("recorded_at", { ascending: false })
      .limit(1);

    if (powerReadings && powerReadings.length > 0 && !readings.find((r) => r.zone === "battery")) {
      const val = powerReadings[0].battery_temp_c ?? 0;
      setReadings((prev) => {
        if (prev.find((r) => r.zone === "battery")) return prev;
        return [...prev, {
          zone: "battery",
          value: val,
          unit: "celsius",
          sensor_id: null,
          recorded_at: powerReadings[0].recorded_at,
          status: getTempStatus("battery", val),
          label: "Battery",
        }];
      });
    }

    // Get 24h history for sparklines
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: hist } = await supabase
      .from("monitoring_readings")
      .select("sub_type, battery_temp_c, recorded_at")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .eq("channel_type", "thermal")
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: true });

    if (hist) {
      const grouped: Record<TempZone, number[]> = { battery: [], ambient: [], fridge: [], heater: [] };
      for (const r of hist) {
        const zone = (r.sub_type ?? "ambient") as TempZone;
        if (grouped[zone] !== undefined && r.battery_temp_c != null) {
          grouped[zone].push(r.battery_temp_c);
        }
      }
      setHistory(grouped);
    }

    setLoading(false);
  }, [user, systemId]);

  useEffect(() => { load(); }, [load]);

  return { readings, history, loading, reload: load };
}