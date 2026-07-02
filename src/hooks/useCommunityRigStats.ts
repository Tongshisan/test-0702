import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface CommunityRigStats {
  totalRigs: number;
  matchingType: number;
  matchingVoltage: number;
  popularComponents: Array<{ brand: string; model: string; count: number }>;
  avgSolarW: number | null;
  avgBatteryAh: number | null;
}

export function useCommunityRigStats(systemType: string | null, voltage: number | null) {
  const [stats, setStats] = useState<CommunityRigStats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!systemType || !voltage) { setStats(null); return; }
    setLoading(true);

    supabase
      .from("community_rigs")
      .select("system_snapshot, system_type, voltage")
      .eq("system_type", systemType)
      .eq("voltage", voltage)
      .limit(100)
      .then(({ data }) => {
        if (!data || data.length === 0) { setStats(null); setLoading(false); return; }

        const matchingType = data.length;
        const matchingVoltage = data.filter((r) => (r.voltage as number) === voltage).length;

        let totalSolarW = 0;
        let totalBatteryAh = 0;
        const componentMap: Record<string, { brand: string; model: string; count: number }> = {};

        data.forEach((r) => {
          const snap = (r.system_snapshot as Record<string, unknown>) ?? {};
          const ec = (snap.existingComponents as Record<string, unknown>) ?? {};
          const panels = ec.panels as Record<string, unknown> | undefined;
          const battery = ec.battery as Record<string, unknown> | undefined;
          if (panels) {
            const w = (panels.watts as number) ?? 0;
            const qty = (panels.qty as number) ?? 1;
            totalSolarW += w * qty;
          }
          if (battery) {
            const ah = (battery.ah as number) ?? 0;
            const bQty = (battery.qty as number) ?? 1;
            totalBatteryAh += ah * bQty;
          }

          // Track popular inverter
          const inv = ec.inverter as Record<string, unknown> | undefined;
          if (inv?.brand && inv?.model) {
            const key = `${inv.brand} ${inv.model}`;
            componentMap[key] = componentMap[key] ?? { brand: inv.brand as string, model: inv.model as string, count: 0 };
            componentMap[key].count++;
          }
          // Track popular MPPT
          const mppt = ec.mppt as Record<string, unknown> | undefined;
          if (mppt?.brand && mppt?.model) {
            const key = `${mppt.brand} ${mppt.model}`;
            componentMap[key] = componentMap[key] ?? { brand: mppt.brand as string, model: mppt.model as string, count: 0 };
            componentMap[key].count++;
          }
        });

        const popularComponents = Object.values(componentMap)
          .sort((a, b) => b.count - a.count)
          .slice(0, 3);

        setStats({
          totalRigs: matchingType,
          matchingType,
          matchingVoltage,
          popularComponents,
          avgSolarW: Math.round(totalSolarW / data.length),
          avgBatteryAh: Math.round(totalBatteryAh / data.length),
        });
        setLoading(false);
      });
  }, [systemType, voltage]);

  return { stats, loading };
}