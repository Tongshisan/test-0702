import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useRigContext } from "@/hooks/useRigContext";
import FadeIn from "@/components/base/FadeIn";
import { loadInbox } from "@/components/feature/GTDCaptureInbox";
import { daysSinceLastReview } from "@/components/feature/GTDWeeklyReview";
import { getActiveSystemId, loadAllSystems, getActiveSystem } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

interface BriefingItem {
  id: string;
  type: "weather" | "solar" | "trip" | "health" | "community" | "upgrade";
  title: string;
  value: string;
  icon: string;
  color: string;
  action: string;
  actionLink: string;
}

export default function MorningBriefing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const rigContext = useRigContext();
  const [items, setItems] = useState<BriefingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);

  const generateBriefing = useCallback(async () => {
    if (!user || !rigContext.ready) { setLoading(false); return; }

    // Guard: only show morning briefing for users who actually have a rig/system.
    // New users without any setup get a clean, quiet experience.
    const systems = loadAllSystems ? loadAllSystems() : [];
    if (systems.length === 0) { setLoading(false); return; }

    const activeSystem = getActiveSystem ? getActiveSystem() : null;
    const ec = activeSystem?.existingComponents ?? {};
    const hasAnyComponents = !!(ec.battery || ec.panels || ec.mppt || ec.inverter);
    const hasSolar = !!ec.panels;
    const hasBattery = !!ec.battery;

    // If the user has a completely empty rig (just created via wizard, no components yet),
    // show a minimal welcome briefing instead of maintenance/service alerts that don't apply.
    const isEmptyRig = !hasAnyComponents;

    const briefing: BriefingItem[] = [];

    try {
      // 1. Today's solar forecast for user's location
      const { data: profile } = await supabase
        .from("profiles")
        .select("location_lat, location_lon, location_name")
        .eq("id", user.id)
        .maybeSingle();

      const lat = (profile as { location_lat?: number } | null)?.location_lat;
      const lon = (profile as { location_lon?: number } | null)?.location_lon;
      const locationName = (profile as { location_name?: string } | null)?.location_name;

      if (lat && lon && hasSolar) {
        // Mock solar forecast (would use real API)
        const hour = new Date().getHours();
        const isDaytime = hour >= 6 && hour <= 18;
        const sunHours = isDaytime ? Math.round((18 - hour) * 0.7 * 10) / 10 : 0;

        briefing.push({
          id: "solar-today",
          type: "solar",
          title: locationName ? `Solar at ${locationName}` : "Today's solar",
          value: `${sunHours}h remaining today`,
          icon: "ri-sun-line",
          color: "var(--color-warning)",
          action: "Check forecast",
          actionLink: "/rigs",
        });
      }

      // 2. Upcoming trip
      const { data: trip } = await supabase
        .from("trips")
        .select("name, start_date, destination_name")
        .eq("user_id", user.id)
        .gte("start_date", new Date().toISOString())
        .order("start_date")
        .limit(1)
        .maybeSingle();

      if (trip) {
        const days = Math.ceil((new Date(trip.start_date as string).getTime() - Date.now()) / 86400000);
        briefing.push({
          id: "trip-upcoming",
          type: "trip",
          title: trip.name as string || "Upcoming trip",
          value: `In ${days} day${days === 1 ? "" : "s"}`,
          icon: "ri-route-line",
          color: "var(--color-info)",
          action: "Check readiness",
          actionLink: "/trip-mode",
        });
      }

      // 3. Health score
      const { data: health } = await supabase
        .from("health_score_history")
        .select("score")
        .eq("user_id", user.id)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (health) {
        const score = health.score as number;
        briefing.push({
          id: "health-score",
          type: "health",
          title: "System health",
          value: `${score}%`,
          icon: "ri-heart-pulse-line",
          color: score >= 80 ? "var(--color-success)" : score >= 50 ? "var(--color-warning-alt)" : "var(--color-danger)",
          action: score < 80 ? "Check issues" : "View details",
          actionLink: "/rigs",
        });
      }

      // 4. Community replies
      const { data: myPosts } = await supabase
        .from("community_posts")
        .select("id")
        .eq("user_id", user.id)
        .limit(10);

      if (myPosts && myPosts.length > 0) {
        const { count: replyCount } = await supabase
          .from("community_post_comments")
          .select("id", { count: "exact", head: true })
          .in("post_id", myPosts.map((p) => p.id))
          .gte("created_at", new Date(Date.now() - 86400000).toISOString());

        if (replyCount && replyCount > 0) {
          briefing.push({
            id: "community-replies",
            type: "community",
            title: "Community activity",
            value: `${replyCount} new repl${replyCount === 1 ? "y" : "ies"}`,
            icon: "ri-group-line",
            color: "var(--color-warning-alt)",
            action: "View replies",
            actionLink: "/community-hub?tab=feed",
          });
        }
      }

      // 5. Pending upgrades
      const { count: upgradeCount } = await supabase
        .from("pending_upgrades")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "pending");

      if (upgradeCount && upgradeCount > 0) {
        briefing.push({
          id: "upgrades-pending",
          type: "upgrade",
          title: "Pending upgrades",
          value: `${upgradeCount} waiting`,
          icon: "ri-arrow-up-circle-line",
          color: "var(--color-warning-alt)",
          action: "Review",
          actionLink: "/upgrade-planner",
        });
      }

      // 5b. Maintenance alerts — ONLY for rigs with actual components
      if (!isEmptyRig) {
        try {
          const maintenanceKeys = Object.keys(localStorage).filter((k) => k.startsWith("offgrid_maintenance_v2_"));
          for (const key of maintenanceKeys) {
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            const data = safeParseJson(raw, {} as {
              serviceItems?: Array<{ id: string; name: string; next_due_km?: number; next_due_date?: string; last_done_km?: number; last_done_date?: string; interval_km?: number; interval_months?: number }>;
              warrantyItems?: Array<{ id: string; name: string; expiry_date: string }>;
              adminItems?: Array<{ id: string; name: string; renewal_date?: string; type?: string }>;
              currentKm?: number;
            });
            const currentKm = data.currentKm ?? 0;

            // Service overdue
            const overdueService = (data.serviceItems ?? []).filter((item) => {
              const kmDue = item.next_due_km ?? (item.last_done_km && item.interval_km ? item.last_done_km + item.interval_km : null);
              const dateDue = item.next_due_date ?? (item.last_done_date && item.interval_months
                ? new Date(new Date(item.last_done_date).getTime() + item.interval_months * 30 * 86400000).toISOString().split("T")[0]
                : null);
              return (kmDue && currentKm > 0 && currentKm >= kmDue) || (dateDue && new Date(dateDue) < new Date());
            });
            if (overdueService.length > 0) {
              briefing.push({
                id: "maintenance-service-overdue",
                type: "health",
                title: "Service overdue",
                value: `${overdueService.length} item${overdueService.length === 1 ? "" : "s"} overdue`,
                icon: "ri-tools-line",
                color: "var(--color-danger)",
                action: "View service schedule",
                actionLink: "/rigs",
              });
            }

            // Warranties expiring in 30 days
            const expiringWarranties = (data.warrantyItems ?? []).filter((item) => {
              const daysLeft = Math.floor((new Date(item.expiry_date).getTime() - Date.now()) / 86400000);
              return daysLeft >= 0 && daysLeft <= 30;
            });
            if (expiringWarranties.length > 0) {
              briefing.push({
                id: "maintenance-warranty-expiring",
                type: "health",
                title: "Warranty expiring soon",
                value: `${expiringWarranties.length} within 30 days`,
                icon: "ri-shield-check-line",
                color: "var(--color-warning)",
                action: "View warranties",
                actionLink: "/rigs",
              });
            }

            // Insurance/rego renewal in 60 days
            const renewalsDue = (data.adminItems ?? []).filter((item) => {
              if (!item.renewal_date) return false;
              const daysLeft = Math.floor((new Date(item.renewal_date).getTime() - Date.now()) / 86400000);
              return daysLeft >= 0 && daysLeft <= 60;
            });
            if (renewalsDue.length > 0) {
              briefing.push({
                id: "maintenance-renewal-due",
                type: "health",
                title: "Renewal due soon",
                value: `${renewalsDue.map((i) => i.name).join(", ")}`,
                icon: "ri-file-shield-2-line",
                color: "var(--color-warning-alt)",
                action: "View costs dashboard",
                actionLink: "/rigs",
              });
            }
            // Use active rig if available, otherwise first rig found
            const activeId = getActiveSystemId();
            if (activeId && !key.endsWith(activeId)) continue;
            break; // Only process one rig
          }
        } catch { /* ignore */ }
      }

      // 5c. GTD: Today's next action + inbox count
      try {
        const raw = localStorage.getItem("offgrid_next_actions");
        const nextActions = safeParseJson(raw, {} as Record<string, string>);
        const firstAction = Object.values(nextActions).find((v) => v);
        const inboxItems = loadInbox();
        const unprocessed = inboxItems.filter((i) => !i.processed && !i.deferUntil).length;
        const reviewDays = daysSinceLastReview();
        const reviewDue = reviewDays >= 7 && reviewDays < 900; // 900+ means "never done" — don't nag new users

        // Only show GTD briefing items if the user has actually used the GTD system
        // (has inbox items, next actions, or has done a review before)
        const hasGtdData = unprocessed > 0 || !!firstAction || reviewDays < 900;

        if (firstAction && hasGtdData) {
          briefing.push({
            id: "gtd-next-action",
            type: "health",
            title: "Today's #1 focus",
            value: firstAction.length > 30 ? `${firstAction.slice(0, 30)}...` : firstAction,
            icon: "ri-focus-3-line",
            color: "var(--color-success)",
            action: "Open focus mode",
            actionLink: "/tasks",
          });
        }

        if (unprocessed > 0 && hasGtdData) {
          briefing.push({
            id: "gtd-inbox",
            type: "health",
            title: "Capture inbox",
            value: `${unprocessed} to process`,
            icon: "ri-inbox-line",
            color: unprocessed >= 5 ? "var(--color-danger)" : "var(--color-warning-alt)",
            action: "Process inbox",
            actionLink: "/project-hub",
          });
        }

        if (reviewDue && hasGtdData) {
          briefing.push({
            id: "gtd-review",
            type: "health",
            title: "Weekly review due",
            value: `${reviewDays}d overdue`,
            icon: "ri-refresh-line",
            color: "var(--color-warning)",
            action: "Start review",
            actionLink: "/tasks",
          });
        }
      } catch { /* ignore */ }

      // 6. Build tip of the day — for users with active build guide progress
      try {
        const BUILD_TIPS = [
          "Always fuse within 300mm of the positive battery terminal — it's the most important safety rule in any 12V build.",
          "Torque your battery terminal connections to spec. Loose connections cause voltage drop and heat — the #1 cause of fires.",
          "Label every cable at both ends before you run it. Future-you will be very grateful.",
          "Use tinned marine-grade wire in any build exposed to moisture. Standard automotive wire corrodes from the inside out.",
          "Test your MPPT absorption voltage against your battery manufacturer's spec — factory defaults are often wrong for LiFePO4.",
          "Run your cable routes before cutting to length. Measure twice, cut once — cable is expensive.",
          "A shunt-based battery monitor is far more accurate than voltage-based SOC. Worth the extra $30.",
          "Crimp, don't solder, for vibration environments. Solder joints crack under constant movement.",
          "Document your build as you go — photos of cable routes behind panels save hours of troubleshooting later.",
          "Check your MPPT input voltage doesn't exceed the max PV input spec. Overvoltage kills controllers instantly.",
        ];
        const tipIndex = new Date().getDate() % BUILD_TIPS.length;
        const hasBuildProgress = (() => {
          try {
            const keys = Object.keys(localStorage).filter((k) => k.startsWith("build_guide_progress_"));
            return keys.some((k) => {
              const val = localStorage.getItem(k);
              if (!val) return false;
              const parsed = safeParseJson(val, {} as Record<string, string[]>);
              return Object.values(parsed).some((arr) => arr.length > 0);
            });
          } catch { return false; }
        })();

        if (hasBuildProgress) {
          briefing.push({
            id: "build-tip",
            type: "health",
            title: "Rig tip of the day",
            value: "Tap to read",
            icon: "ri-hammer-line",
            color: "var(--color-build)" as string,
            action: BUILD_TIPS[tipIndex],
            actionLink: "/build-hub",
          });
        }
      } catch {
        // ignore
      }
    } catch {
      // ignore
    }

    setItems(briefing);
    setLoading(false);

    // Auto-show if there are items and it's morning
    const hour = new Date().getHours();
    if (briefing.length > 0 && hour >= 6 && hour <= 10) {
      const lastShown = localStorage.getItem("morning_briefing_last");
      const today = new Date().toDateString();
      if (lastShown !== today) {
        setShow(true);
        localStorage.setItem("morning_briefing_last", today);
      }
    }
  }, [user, rigContext]);

  useEffect(() => {
    generateBriefing();
  }, [generateBriefing]);

  if (!show || items.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[550] flex items-center justify-center" style={{ background: "rgba(28,43,30,0.5)", backdropFilter: "blur(6px)" }}>
      <FadeIn delay={100} duration={400}>
        <div className="w-full max-w-md mx-4 rounded-3xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", boxShadow: "0 24px 64px color-mix(in srgb, #000 25%, transparent)" }}>
          {/* Header */}
          <div className="p-6 pb-4" style={{ background: "var(--color-card)", borderBottom: "1px solid var(--color-border-light)" }}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.12)" }}>
                  <i className="ri-sun-line text-sm" style={{ color: "var(--color-success)" }} />
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {(() => { const h = new Date().getHours(); return h < 12 ? "Good morning!" : h < 17 ? "Good afternoon!" : "Good evening!"; })()}
                </p>
              </div>
              <button
                onClick={() => setShow(false)}
                className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Here&apos;s what&apos;s happening with your off-grid setup today</p>
          </div>

          {/* Items */}
          <div className="px-4 pb-4 flex flex-col gap-2">
            {items.map((item, i) => (
              <FadeIn key={item.id} delay={150 + i * 80} duration={300}>
                <button
                  onClick={() => { setShow(false); navigate(item.actionLink); }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
                  style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${item.color}40`; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)"; }}
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${item.color}10` }}>
                    <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                      <p className="text-xs font-bold flex-shrink-0" style={{ color: item.color }}>{item.value}</p>
                    </div>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-learn)" }}>{item.action} &rarr;</p>
                  </div>
                </button>
              </FadeIn>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 pb-4">
            <button
              onClick={() => setShow(false)}
              className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: "var(--color-success, #22c55e)" }}
            >
              Got it, thanks!
            </button>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}