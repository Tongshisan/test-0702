/**
 * KpiRibbon — At-a-glance system summary strip
 * Bloomberg terminal header for the off-grid dashboard.
 * 8 KPIs, each clickable to scroll to its detailed widget.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import WidgetBottomSheet from "@/components/feature/WidgetBottomSheet";

interface KpiRibbonProps {
  briefing: RigBriefingState;
  onScrollTo?: (section: string) => void;
}

interface KpiItem {
  id: string;
  label: string;
  value: string;
  sub?: string;
  color: string;
  icon: string;
  scrollTarget?: string;
  navPath?: string;
  pulse?: boolean;
}

function KpiCellInner({ item }: { item: KpiItem }) {
  return (
    <>
      <div className="flex items-center gap-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#9aab9d" }}>
          {item.label}
        </span>
        {item.pulse && (
          <span className="w-1.5 h-1.5 rounded-full animate-pulse flex-shrink-0" style={{ background: item.color }} />
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-sm font-extrabold leading-none" style={{ color: item.color }}>
          {item.value}
        </span>
        {item.sub && (
          <span className="text-[9px] leading-none" style={{ color: "#9aab9d" }}>
            {item.sub}
          </span>
        )}
      </div>
    </>
  );
}

function KpiCellDetail({ item }: { item: KpiItem }) {
  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${item.color}15` }}>
          <i className={`${item.icon} text-lg`} style={{ color: item.color }} />
        </div>
        <div>
          <p className="text-base font-extrabold text-white">{item.value}</p>
          <p className="text-xs" style={{ color: "rgba(255,255,255,0.45)" }}>{item.label}</p>
        </div>
      </div>
      {item.sub && (
        <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.6)" }}>{item.sub}</p>
      )}
      {item.pulse && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: `${item.color}10`, border: `1px solid ${item.color}20` }}>
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: item.color }} />
          <span className="text-xs font-bold" style={{ color: item.color }}>Live data</span>
        </div>
      )}
    </div>
  );
}

function KpiCell({ item, onClick }: { item: KpiItem; onClick: () => void }) {
  return (
    <WidgetBottomSheet
      title={item.label}
      icon={item.icon}
      iconColor={item.color}
      detailContent={<KpiCellDetail item={item} />}
    >
      <button
        onClick={onClick}
        className="flex flex-col items-start gap-0.5 px-4 py-2.5 border-r last:border-r-0 cursor-pointer transition-all flex-shrink-0 min-w-[100px] text-left"
        style={{ borderColor: "color-mix(in srgb, #000 6%, transparent)" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 4%, transparent)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
      >
        <KpiCellInner item={item} />
      </button>
    </WidgetBottomSheet>
  );
}

export default function KpiRibbon({ briefing, onScrollTo }: KpiRibbonProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [communityReplies, setCommunityReplies] = useState(0);
  const [activeAlerts, setActiveAlerts] = useState(0);

  const {
    latestSoc, solarToday, dailyLoadWh, autonomyDays,
    upcomingTrips, isMonitoringConnected, monitoringAnomalies,
    panelWatts, batteryWh,
    standbyActive, standbyDailyWh, standbyLoadsCount,
  } = briefing;

  // Use standby load values when standby is active
  const effectiveDailyLoadWh = standbyActive ? standbyDailyWh : dailyLoadWh;

  // Fetch community reply count
  useEffect(() => {
    if (!user) return;
    const fetchReplies = async () => {
      try {
        const { data: myPosts } = await supabase
          .from("community_posts")
          .select("id")
          .eq("user_id", user.id)
          .limit(10);

        if (!myPosts || myPosts.length === 0) return;

        const { count } = await supabase
          .from("community_post_comments")
          .select("id", { count: "exact", head: true })
          .in("post_id", myPosts.map((p) => p.id))
          .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());

        setCommunityReplies(count ?? 0);
      } catch { /* ignore */ }
    };
    fetchReplies();
  }, [user]);

  // Compute active alerts
  useEffect(() => {
    const anomalyCount = monitoringAnomalies.filter(
      (a) => a.severity === "critical" || a.severity === "warning"
    ).length;
    setActiveAlerts(anomalyCount);
  }, [monitoringAnomalies]);

  const socColor = latestSoc === null || !Number.isFinite(latestSoc) ? "color-mix(in srgb, #000 30%, transparent)"
    : latestSoc >= 70 ? "var(--color-success)"
    : latestSoc >= 40 ? "var(--color-warning)"
    : "var(--color-danger)";

  const solarColor = solarToday?.yieldVsLoad?.status === "surplus" ? "var(--color-success)"
    : solarToday?.yieldVsLoad?.status === "shortfall" ? "var(--color-danger)"
    : "var(--color-warning)";

  const nextTrip = upcomingTrips[0] ?? null;
  const tripColor = nextTrip
    ? (nextTrip.daysUntil <= 3 ? "var(--color-danger)" : nextTrip.daysUntil <= 7 ? "var(--color-warning)" : "var(--color-success)")
    : "color-mix(in srgb, #000 30%, transparent)";

  const fmtWh = (wh: number) => wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`;

  const kpis: KpiItem[] = [
    {
      id: "soc",
      label: "Battery SOC",
      value: latestSoc !== null && Number.isFinite(latestSoc) ? `${Math.round(latestSoc)}%` : "—",
      sub: latestSoc !== null && Number.isFinite(latestSoc) ? (latestSoc >= 70 ? "Good" : latestSoc >= 40 ? "OK" : "Low") : "No data",
      color: socColor,
      icon: "ri-battery-2-charge-line",
      scrollTarget: "power-status",
      pulse: isMonitoringConnected,
    },
    {
      id: "solar",
      label: "Solar Today",
      value: solarToday && Number.isFinite(solarToday.totalWh) ? fmtWh(solarToday.totalWh) : "—",
      sub: solarToday?.conditionLabel ?? "No forecast",
      color: panelWatts > 0 ? solarColor : "color-mix(in srgb, #000 30%, transparent)",
      icon: "ri-sun-line",
      scrollTarget: "solar-forecast",
    },
    {
      id: "load",
      label: standbyActive ? "Standby Load" : "Daily Load",
      value: effectiveDailyLoadWh > 0 && Number.isFinite(effectiveDailyLoadWh) ? fmtWh(effectiveDailyLoadWh) : "—",
      sub: standbyActive
        ? (standbyLoadsCount > 0 ? `${standbyLoadsCount} loads in standby` : "Standby mode")
        : (effectiveDailyLoadWh > 0 ? "today" : "No loads"),
      color: effectiveDailyLoadWh > 0 ? (standbyActive ? "var(--color-warning)" : "var(--color-warning)") : "color-mix(in srgb, #000 30%, transparent)",
      icon: standbyActive ? "ri-pause-circle-line" : "ri-plug-2-line",
      navPath: "/rigs",
    },
    {
      id: "autonomy",
      label: "Time Left",
      value: (() => {
        if (autonomyDays === null || !Number.isFinite(autonomyDays)) return "—";
        if (autonomyDays >= 999) return "∞";
        const h = autonomyDays * 24;
        if (h >= 48) return `${Math.floor(autonomyDays)}d`;
        if (h >= 1) return `${Math.floor(h)}h`;
        return `${Math.round(h * 60)}m`;
      })(),
      sub: autonomyDays !== null && Number.isFinite(autonomyDays)
        ? (standbyActive ? "at standby load" : "at current draw")
        : "Set up loads",
      color: autonomyDays !== null && Number.isFinite(autonomyDays)
        ? (() => {
            const h = autonomyDays * 24;
            if (h >= 8 || autonomyDays >= 999) return "var(--color-success)";
            if (h >= 4) return "var(--color-warning)";
            return "var(--color-danger)";
          })()
        : "color-mix(in srgb, #000 30%, transparent)",
      icon: "ri-time-line",
      scrollTarget: "power-status",
    },
    {
      id: "trip",
      label: "Next Trip",
      value: nextTrip ? nextTrip.name.split(" ").slice(0, 2).join(" ") : "No trips",
      sub: nextTrip ? (nextTrip.daysUntil === 0 ? "Today!" : `in ${nextTrip.daysUntil}d`) : "Plan one",
      color: tripColor,
      icon: "ri-road-map-line",
      navPath: "/trip-planner",
    },
    {
      id: "alerts",
      label: "Alerts",
      value: activeAlerts > 0 ? `${activeAlerts}` : "Clear",
      sub: activeAlerts > 0 ? "need attention" : "All good",
      color: activeAlerts > 0 ? "var(--color-danger)" : "var(--color-success)",
      icon: "ri-alert-line",
      scrollTarget: "anomalies",
      pulse: activeAlerts > 0,
    },
    {
      id: "community",
      label: "Community",
      value: communityReplies > 0 ? `${communityReplies}` : "—",
      sub: communityReplies > 0 ? "new replies" : "No new replies",
      color: communityReplies > 0 ? "var(--color-learn)" : "color-mix(in srgb, #000 30%, transparent)",
      icon: "ri-group-line",
      navPath: "/community-hub",
    },
    {
      id: "monitoring",
      label: "Monitoring",
      value: isMonitoringConnected ? "Live" : "Offline",
      sub: isMonitoringConnected ? "Connected" : "Not connected",
      color: isMonitoringConnected ? "var(--color-success)" : "color-mix(in srgb, #000 40%, transparent)",
      icon: "ri-wifi-line",
      navPath: "/live-monitoring",
      pulse: isMonitoringConnected,
    },
  ];

  const handleKpiClick = (kpi: KpiItem) => {
    if (kpi.scrollTarget && onScrollTo) {
      onScrollTo(kpi.scrollTarget);
    } else if (kpi.navPath) {
      navigate(kpi.navPath);
    }
  };

  return (
    <div
      className="w-full overflow-x-auto"
      style={{
        background: "color-mix(in srgb, #000 2%, transparent)",
        borderBottom: "1px solid color-mix(in srgb, #000 6%, transparent)",
      }}
    >
      <div className="flex items-stretch min-w-max">
        {kpis.map((kpi) => (
          <KpiCell key={kpi.id} item={kpi} onClick={() => handleKpiClick(kpi)} />
        ))}
      </div>
    </div>
  );
}