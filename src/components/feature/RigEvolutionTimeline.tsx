/**
 * RigEvolutionTimeline — Shows the evolution of a rig over time
 */
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";

interface TimelineEvent {
  id: string;
  date: string;
  type: "component_added" | "health_changed" | "location_changed" | "trip_completed" | "upgrade_installed" | "learn_completed" | "post_shared";
  title: string;
  description: string;
  impact: "positive" | "neutral" | "negative";
  value?: string;
  icon: string;
  color: string;
}

export default function RigEvolutionTimeline() {
  const { user } = useAuth();
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const buildTimeline = useCallback(async () => {
    if (!user) { setLoading(false); return; }

    const allEvents: TimelineEvent[] = [];

    // 1. Component additions
    const { data: comps } = await supabase
      .from("component_selections")
      .select("category, selected_at, products:product_id(brand, model_name)")
      .eq("user_id", user.id)
      .order("selected_at", { ascending: false })
      .limit(10);

    (comps ?? []).forEach((c) => {
      const product = c.products as { brand?: string; model_name?: string } | null;
      allEvents.push({
        id: `comp-${c.selected_at}`,
        date: c.selected_at as string,
        type: "component_added",
        title: `Added ${c.category as string}`,
        description: product ? `${product.brand ?? ""} ${product.model_name ?? ""}` : "New component",
        impact: "positive",
        icon: "ri-cpu-line",
        color: "#22c55e",
      });
    });

    // 2. Health score changes
    const { data: health } = await supabase
      .from("health_score_history")
      .select("score, recorded_at")
      .eq("user_id", user.id)
      .order("recorded_at", { ascending: false })
      .limit(10);

    (health ?? []).forEach((h, i, arr) => {
      if (i < arr.length - 1) {
        const prev = arr[i + 1].score as number;
        const curr = h.score as number;
        const diff = curr - prev;
        if (Math.abs(diff) >= 5) {
          allEvents.push({
            id: `health-${h.recorded_at}`,
            date: h.recorded_at as string,
            type: "health_changed",
            title: diff > 0 ? "Health score improved" : "Health score dropped",
            description: `From ${prev}% to ${curr}%`,
            impact: diff > 0 ? "positive" : "negative",
            value: `${diff > 0 ? "+" : ""}${diff}%`,
            icon: "ri-heart-pulse-line",
            color: diff > 0 ? "#22c55e" : "#ef4444",
          });
        }
      }
    });

    // 3. Trips completed
    const { data: trips } = await supabase
      .from("trips")
      .select("name, end_date, destination_name")
      .eq("user_id", user.id)
      .lt("end_date", new Date().toISOString())
      .order("end_date", { ascending: false })
      .limit(5);

    (trips ?? []).forEach((t) => {
      allEvents.push({
        id: `trip-${t.end_date}`,
        date: t.end_date as string,
        type: "trip_completed",
        title: "Trip completed",
        description: t.name as string || (t.destination_name as string) || "Trip",
        impact: "positive",
        icon: "ri-route-line",
        color: "#f97316",
      });
    });

    // 4. Upgrades installed
    const { data: upgrades } = await supabase
      .from("pending_upgrades")
      .select("component_category, status, updated_at")
      .eq("user_id", user.id)
      .eq("status", "installed")
      .order("updated_at", { ascending: false })
      .limit(5);

    (upgrades ?? []).forEach((u) => {
      allEvents.push({
        id: `upgrade-${u.updated_at}`,
        date: u.updated_at as string,
        type: "upgrade_installed",
        title: "Upgrade installed",
        description: u.component_category as string,
        impact: "positive",
        icon: "ri-arrow-up-circle-line",
        color: "#e8a020",
      });
    });

    // Sort by date, newest first, limit to 15
    const sorted = allEvents
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 15);

    setEvents(sorted);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    buildTimeline();
  }, [buildTimeline]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "#22c55e" }} />
        <span className="text-xs" style={{ color: "#a0b0a4" }}>Loading your rig history...</span>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-2" style={{ background: "#f0ece4" }}>
          <i className="ri-history-line text-lg" style={{ color: "#a0b0a4" }} />
        </div>
        <p className="text-xs font-semibold" style={{ color: "#a0b0a4" }}>No rig history yet</p>
        <p className="text-[10px] mt-0.5" style={{ color: "#c8d4ca" }}>Start building to see your evolution</p>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Timeline line */}
      <div className="absolute left-[19px] top-2 bottom-2 w-px" style={{ background: "#e0dbd0" }} />

      <div className="flex flex-col gap-1">
        {events.map((event, i) => (
          <FadeIn key={event.id} delay={i * 60} duration={300}>
            <div className="flex items-start gap-3 py-2">
              {/* Dot */}
              <div className="relative z-10 w-10 h-10 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${event.color}12`, border: `1px solid ${event.color}25` }}>
                <i className={`${event.icon} text-xs`} style={{ color: event.color }} />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pt-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{event.title}</p>
                  <span className="text-[9px] whitespace-nowrap flex-shrink-0" style={{ color: "#a0b0a4" }}>
                    {new Date(event.date).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </span>
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{event.description}</p>
                {event.value && (
                  <span className="inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{
                    background: event.impact === "positive" ? "#22c55e10" : event.impact === "negative" ? "#ef444410" : "#f0ece4",
                    color: event.impact === "positive" ? "#22c55e" : event.impact === "negative" ? "#ef4444" : "#a0b0a4",
                  }}>
                    {event.value}
                  </span>
                )}
              </div>
            </div>
          </FadeIn>
        ))}
      </div>
    </div>
  );
}