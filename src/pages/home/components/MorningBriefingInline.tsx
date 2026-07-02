import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useRigHealthScore } from "@/hooks/useRigHealthScore";
import { supabase } from "@/lib/supabase";
import { getActiveSystem, loadAllSystems } from "@/lib/systemData";
import FadeIn from "@/components/base/FadeIn";
import FeatureTasteStrip from "@/components/feature/FeatureTasteStrip";

interface BriefingItem {
  id: string;
  title: string;
  value: string;
  icon: string;
  color: string;
  actionLink: string;
}

interface MaintenanceAlert {
  id: string;
  component_label: string;
  reminder_type: string;
  due_date: string | null;
  priority: "low" | "medium" | "high" | "critical";
  message: string;
}

const BRIEFING_KEY = "offgrid_inline_briefing_last";

export default function MorningBriefingInline() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { effectiveLocation } = useCurrentLocation();
  const { activeRig } = useActiveRig();
  const [items, setItems] = useState<BriefingItem[]>([]);
  const [maintenanceAlerts, setMaintenanceAlerts] = useState<MaintenanceAlert[]>([]);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Compute health score from actual rig data (not stale DB cache)
  const healthScore = useRigHealthScore(
    activeRig ?? null,
    [],
    false,
  );

  const load = useCallback(async () => {
    if (!user) return;
    const systems = loadAllSystems();
    if (systems.length === 0) return;

    // Only show once per day — BUT re-fetch on location change
    const today = new Date().toDateString();
    const last = (() => { try { return localStorage.getItem(BRIEFING_KEY); } catch { return null; } })();
    if (last === today && !visible) return;

    const briefing: BriefingItem[] = [];
    const activeSystem = getActiveSystem();
    const ec = activeSystem?.existingComponents ?? {};
    const hasSolar = !!ec.panels;
    const activeRigId = activeSystem?.id ?? null;

    // Use effective location for solar forecast (travel-aware)
    const locationName = effectiveLocation?.name ?? activeSystem?.locationHint ?? null;

    try {
      // Solar forecast
      if (hasSolar) {
        const hour = new Date().getHours();
        const sunHoursLeft = Math.max(0, Math.round((18 - hour) * 0.65 * 10) / 10);
        briefing.push({
          id: "solar",
          title: "Solar today",
          value: `~${sunHoursLeft}h sun left`,
          icon: "ri-sun-line",
          color: "var(--color-warning)",
          actionLink: "/rigs",
        });
      }

      // Upcoming trip
      const { data: trip } = await supabase
        .from("trips")
        .select("name, start_date")
        .eq("user_id", user.id)
        .gte("start_date", new Date().toISOString())
        .order("start_date")
        .limit(1)
        .maybeSingle();

      if (trip) {
        const days = Math.ceil((new Date(trip.start_date as string).getTime() - Date.now()) / 86400000);
        briefing.push({
          id: "trip",
          title: trip.name as string || "Upcoming trip",
          value: `In ${days}d`,
          icon: "ri-route-line",
          color: "var(--color-cool)",
          actionLink: "/trip-planner",
        });
      }

      // Health score — use live-calculated score from actual rig data (not stale DB cache)
      if (activeRig && healthScore.total > 0) {
        const score = healthScore.total;
        briefing.push({
          id: "health",
          title: "System health",
          value: `${score}%`,
          icon: "ri-heart-pulse-line",
          color: score >= 80 ? "var(--color-success)" : score >= 50 ? "var(--color-warning)" : "var(--color-danger)",
          actionLink: "/rigs",
        });
      }

      // Community replies
      const { data: myPosts } = await supabase
        .from("community_posts")
        .select("id")
        .eq("user_id", user.id)
        .limit(5);

      if (myPosts && myPosts.length > 0) {
        const { count } = await supabase
          .from("community_post_comments")
          .select("id", { count: "exact", head: true })
          .in("post_id", myPosts.map((p) => p.id))
          .gte("created_at", new Date(Date.now() - 86400000).toISOString());

        if (count && count > 0) {
          briefing.push({
            id: "community",
            title: "New replies",
            value: `${count} today`,
            icon: "ri-group-line",
            color: "var(--color-secondary)",
            actionLink: "/community-hub",
          });
        }
      }

      // Maintenance alerts — overdue or high priority
      if (activeRigId) {
        const { data: maint } = await supabase
          .from("maintenance_reminders")
          .select("id, component_label, reminder_type, due_date, priority, message, status")
          .eq("user_id", user.id)
          .eq("system_id", activeRigId)
          .eq("status", "pending")
          .or("priority.eq.high,priority.eq.critical")
          .order("due_date", { ascending: true })
          .limit(3);

        if (maint && maint.length > 0) {
          setMaintenanceAlerts(maint as MaintenanceAlert[]);
        }
      }
    } catch { /* ignore individual section failures — don't let one bad query kill the whole briefing */ }

    if (briefing.length > 0 || maintenanceAlerts.length > 0) {
      setItems(briefing);
      setVisible(true);
      try { localStorage.setItem(BRIEFING_KEY, today); } catch { /* ignore */ }
    }
  }, [user, maintenanceAlerts.length, effectiveLocation, activeRig, healthScore.total]);

  // Initial load
  useEffect(() => { load(); }, [load]);

  // Re-fetch when location changes (travel mode)
  useEffect(() => {
    const handler = () => {
      // Force reload — bypass the "once per day" guard by clearing the localStorage key
      try { localStorage.removeItem(BRIEFING_KEY); } catch { /* ignore */ }
      load();
    };
    window.addEventListener("offgrid:current-location-changed", handler);
    return () => window.removeEventListener("offgrid:current-location-changed", handler);
  }, [load]);

  if (!visible || dismissed || (items.length === 0 && maintenanceAlerts.length === 0)) return null;

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <FadeIn delay={400} duration={500}>
      <div
        className="rounded-2xl border overflow-hidden mb-6"
        style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className="ri-sun-line text-xs" style={{ color: "var(--color-warning)" }} />
            </div>
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              {greeting} — here&apos;s your day
            </span>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-colors"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        {/* Items row */}
        {items.length > 0 && (
          <div className="flex items-stretch gap-0 overflow-x-auto">
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.actionLink)}
                className="flex-1 min-w-[100px] flex flex-col items-center gap-1.5 px-3 py-3 cursor-pointer transition-all text-center border-r last:border-r-0"
                style={{ borderColor: "var(--color-border-light)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${item.color} 10%, transparent)` }}>
                  <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                </div>
                <div>
                  <p className="text-[10px] font-bold" style={{ color: item.color }}>{item.value}</p>
                  <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{item.title}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Maintenance alerts strip */}
        {maintenanceAlerts.length > 0 && (
          <div className="px-4 py-2.5 border-t" style={{ borderColor: "var(--color-border-light)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Maintenance alerts
            </p>
            <div className="space-y-1.5">
              {maintenanceAlerts.map((alert) => {
                const priorityColor = alert.priority === "critical" ? "var(--color-danger)" : "var(--color-warning)";
                const dueText = alert.due_date
                  ? (() => {
                      const days = Math.ceil((new Date(alert.due_date).getTime() - Date.now()) / 86400000);
                      if (days < 0) return `${Math.abs(days)}d overdue`;
                      if (days === 0) return "Due today";
                      return `Due in ${days}d`;
                    })()
                  : "Due soon";
                return (
                  <button
                    key={alert.id}
                    onClick={() => navigate("/rigs")}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer transition-all text-left"
                    style={{ background: "color-mix(in srgb, var(--color-ink) 2%, transparent)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-ink) 4%, transparent)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-ink) 2%, transparent)"; }}
                  >
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `color-mix(in srgb, ${priorityColor} 10%, transparent)` }}>
                      <i className="ri-tools-line text-[10px]" style={{ color: priorityColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>
                        {alert.component_label} — {alert.reminder_type}
                      </p>
                      <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>
                        {alert.message}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold flex-shrink-0" style={{ color: priorityColor }}>
                      {dueText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      {/* Morning Briefing Pro taste — for locked users */}
      <FeatureTasteStrip feature="morning_briefing_pro" variant="teaser" />
    </div>
    </FadeIn>
  );
}