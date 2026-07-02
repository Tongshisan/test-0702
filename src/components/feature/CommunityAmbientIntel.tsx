import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem } from "@/lib/systemData";

interface AmbientInsight {
  id: string;
  type: "battery_upgrade" | "panel_upgrade" | "trip_activity" | "builder_match" | "price_drop";
  message: string;
  actionLabel: string;
  actionPath: string;
  icon: string;
  color: string;
}

interface Props {
  system: OffGridSystem | null;
}

export default function CommunityAmbientIntel({ system }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [insights, setInsights] = useState<AmbientInsight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !system) { setLoading(false); return; }
    const load = async () => {
      const newInsights: AmbientInsight[] = [];

      // 1. Builders with same battery who upgraded
      if (system.existingComponents?.battery) {
        const batteryModel = system.existingComponents.battery?.model;
        const { data: upgrades } = await supabase
          .from("saved_systems")
          .select("id, name, existing_components")
          .neq("user_id", user.id)
          .textSearch("existing_components", batteryModel ?? "", { type: "websearch" })
          .limit(5);

        if (upgrades && upgrades.length > 0) {
          const upgradedCount = upgrades.filter((u) => {
            const ec = (u as { existing_components?: Record<string, unknown> }).existing_components;
            const batt = ec?.battery as { ah?: number } | undefined;
            return batt && batt.ah > (system.existingComponents?.battery?.ah ?? 0);
          }).length;

          if (upgradedCount > 0) {
            newInsights.push({
              id: "battery-upgrade",
              type: "battery_upgrade",
              message: `${upgradedCount} builder${upgradedCount !== 1 ? "s" : ""} with your battery upgraded to larger capacity`,
              actionLabel: "See upgrades",
              actionPath: "/community-rigs",
              icon: "ri-battery-charge-line",
              color: "#22c55e",
            });
          }
        }
      }

      // 2. Trip activity for this build type
      const { data: typeTrips } = await supabase
        .from("trips")
        .select("id")
        .eq("system_type", system.type)
        .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
        .limit(20);

      const tripCount = typeTrips?.length ?? 0;
      if (tripCount > 0) {
        newInsights.push({
          id: "trip-activity",
          type: "trip_activity",
          message: `${tripCount} ${system.type} trip${tripCount !== 1 ? "s" : ""} planned this month by the community`,
          actionLabel: "Browse trips",
          actionPath: "/community-hub",
          icon: "ri-route-line",
          color: "#f97316",
        });
      }

      // 3. Builder match — similar setups
      const { data: similarBuilders } = await supabase
        .from("saved_systems")
        .select("id, user_id, name")
        .eq("system_type", system.type)
        .eq("voltage", system.voltage)
        .neq("user_id", user.id)
        .limit(3);

      if (similarBuilders && similarBuilders.length > 0) {
        newInsights.push({
          id: "builder-match",
          type: "builder_match",
          message: `${similarBuilders.length} builder${similarBuilders.length !== 1 ? "s" : ""} with a similar ${system.voltage}V ${system.type} setup`,
          actionLabel: "Connect",
          actionPath: "/community-hub",
          icon: "ri-group-line",
          color: "#38bdf8",
        });
      }

      // 4. Price drops on components
      const { data: priceDrops } = await supabase
        .from("component_prices")
        .select("product_name, price_aud, created_at")
        .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
        .order("created_at", { ascending: false })
        .limit(3);

      if (priceDrops && priceDrops.length > 0) {
        const latest = priceDrops[0];
        newInsights.push({
          id: "price-drop",
          type: "price_drop",
          message: `New price reported: ${(latest as { product_name: string }).product_name} at $${(latest as { price_aud: number }).price_aud} AUD`,
          actionLabel: "Track prices",
          actionPath: "/price-tracker",
          icon: "ri-price-tag-3-line",
          color: "#eab308",
        });
      }

      setInsights(newInsights.slice(0, 3));
      setLoading(false);
    };
    load();
  }, [user, system]);

  if (!user || loading || insights.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Community Pulse</p>
      {insights.map((insight) => (
        <button
          key={insight.id}
          onClick={() => navigate(insight.actionPath)}
          className="flex items-start gap-2.5 p-3 rounded-xl text-left cursor-pointer transition-all"
          style={{ background: `${insight.color}06`, border: `1px solid ${insight.color}15` }}
        >
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${insight.color}12` }}>
            <i className={`${insight.icon} text-sm`} style={{ color: insight.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold" style={{ color: "#1c2b1e" }}>{insight.message}</p>
            <span className="text-[10px] font-bold" style={{ color: insight.color }}>{insight.actionLabel} →</span>
          </div>
        </button>
      ))}
    </div>
  );
}