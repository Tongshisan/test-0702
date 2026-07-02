import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { UnifiedPowerModel } from "@/lib/powerModel";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import NextBestActionCard from "./NextBestActionCard";
import NotificationFeedMini from "./NotificationFeedMini";
import CommunityPulseLoggedIn from "./CommunityPulseLoggedIn";

interface Props {
  briefing: RigBriefingState;
  powerModel: UnifiedPowerModel;
  locationDisplayName: string | null;
}

export default function ContextSidebar({ briefing, powerModel: pm, locationDisplayName }: Props) {
  const navigate = useNavigate();
  const { upcomingTrips, dailyLoadWh, standbyActive, standbyDailyWh, standbyLoadsCount } = briefing;
  const nextTrip = upcomingTrips[0] ?? null;

  const effectiveLoadWh = standbyActive ? standbyDailyWh : dailyLoadWh;

  // Quick advisor suggestions
  const suggestions = useMemo(() => {
    const tips: { icon: string; text: string; color: string }[] = [];
    const soc = pm.battery.socPercent;

    if (soc !== null && soc < 30) {
      tips.push({ icon: "ri-alert-line", text: "Battery low — consider running engine or reducing loads", color: "var(--color-danger)" });
    }
    if (pm.netBalanceW < -50 && soc !== null && soc < 50) {
      tips.push({ icon: "ri-flashlight-line", text: "Discharge rate high — check for unexpected loads", color: "var(--color-warning)" });
    }
    if (pm.inputs.solar.arrays.length > 0 && pm.inputs.solar.totalW < 20 && new Date().getHours() > 10 && new Date().getHours() < 16) {
      tips.push({ icon: "ri-sun-line", text: "Solar underperforming — check panel angle and shading", color: "var(--color-warning)" });
    }
    if (pm.battery.isCharging && soc !== null && soc < 60) {
      tips.push({ icon: "ri-battery-charge-line", text: "Battery charging — on track to full", color: "var(--color-success)" });
    }
    if (nextTrip && nextTrip.daysUntil <= 3) {
      tips.push({ icon: "ri-road-map-line", text: `Trip to ${nextTrip.name} in ${nextTrip.daysUntil === 0 ? "less than a day" : nextTrip.daysUntil + " days"} — run readiness check`, color: "var(--color-warning)" });
    }

    return tips;
  }, [pm, nextTrip]);

  return (
    <div className="flex flex-col gap-3">
      {/* Quick Advisor Suggestions */}
      {suggestions.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
          <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: "var(--color-border-light)" }}>
            <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>Quick Tips</p>
          </div>
          <div className="p-3 flex flex-col gap-2">
            {suggestions.map((tip, i) => (
              <div key={i} className="flex items-start gap-2 px-3 py-2 rounded-lg" style={{ background: `color-mix(in srgb, ${tip.color} 6%, transparent)`, border: `1px solid color-mix(in srgb, ${tip.color} 15%, transparent)` }}>
                <i className={`${tip.icon} text-[10px] shrink-0 mt-0.5`} style={{ color: tip.color }} />
                <span className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Next Best Action */}
      <NextBestActionCard briefing={briefing} />

      {/* Notification Feed */}
      <NotificationFeedMini />

      {/* Community Pulse */}
      <CommunityPulseLoggedIn />

      {/* Upcoming Trips (if more than one) */}
      {upcomingTrips.length > 1 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border-light)" }}>
            <div className="flex items-center gap-2">
              <i className="ri-road-map-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>More Trips</p>
            </div>
            <button onClick={() => navigate("/trip-planner")} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-warning)" }}>All →</button>
          </div>
          <div className="p-3 flex flex-col gap-2">
            {upcomingTrips.slice(1, 4).map((trip) => (
              <div key={trip.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: "var(--color-surface-muted)" }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-md shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                  <i className="ri-road-map-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{trip.daysUntil === 0 ? "Today" : `in ${trip.daysUntil} days`}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}