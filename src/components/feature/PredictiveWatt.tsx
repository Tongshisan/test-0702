/**
 * PredictiveWatt — "I noticed..." moments
 *
 * Truly predictive intelligence that watches your data patterns
 * and surfaces insights before you even think to ask.
 *
 * Examples:
 *   - "I see you're planning a trip to Tasmania in July — your current
 *      system will struggle. Want me to suggest upgrades?"
 *   - "Your battery voltage has been dropping faster than usual —
 *      I think your fridge seal is failing"
 *   - "You've been checking solar forecasts every morning — want me
 *      to send you a daily briefing?"
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { getActiveSystem } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

export type PredictiveInsight = {
  id: string;
  type: "anomaly" | "pattern" | "opportunity" | "risk" | "habit";
  title: string;
  message: string;
  confidence: number; // 0-1
  actionLabel: string;
  actionPath?: string;
  wattQuestion?: string;
  icon: string;
  color: string;
  bg: string;
  dismissLabel?: string;
};

// ── Predictive Generators ──────────────────────────────────────────────────

interface PredictiveContext {
  userId: string;
  system: ReturnType<typeof getActiveSystem>;
  socHistory: Array<{ recorded_at: string; soc_percent: number }>;
  tripPlans: Array<{ destination: string; start_date: string; end_date: string }>;
  recentQueries: string[];
  pageVisits: Record<string, number>;
  weatherChecks: number;
  lastUpgradeCheck: Date | null;
}

async function buildPredictiveContext(userId: string): Promise<PredictiveContext> {
  const system = getActiveSystem();

  const [socRes, tripRes, queryRes] = await Promise.all([
    supabase
      .from("soc_history")
      .select("recorded_at, soc_percent")
      .eq("user_id", userId)
      .order("recorded_at", { ascending: false })
      .limit(30),
    supabase
      .from("trips")
      .select("destination, start_date, end_date")
      .eq("user_id", userId)
      .gte("start_date", new Date().toISOString())
      .order("start_date")
      .limit(3),
    supabase
      .from("watt_messages")
      .select("content")
      .eq("user_id", userId)
      .eq("role", "user")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  // Parse page visits from localStorage
  let pageVisits: Record<string, number> = {};
  try {
    const raw = localStorage.getItem("offgrid_page_visits");
    if (raw) pageVisits = safeParseJson(raw, {} as Record<string, number>);
  } catch { /* ignore */ }

  // Count weather checks
  let weatherChecks = 0;
  try {
    const raw = localStorage.getItem("offgrid_weather_checks");
    if (raw) weatherChecks = parseInt(raw, 10) || 0;
  } catch { /* ignore */ }

  let lastUpgradeCheck: Date | null = null;
  try {
    const raw = localStorage.getItem("offgrid_last_upgrade_check");
    if (raw) lastUpgradeCheck = new Date(raw);
  } catch { /* ignore */ }

  return {
    userId,
    system,
    socHistory: (socRes.data ?? []) as Array<{ recorded_at: string; soc_percent: number }>,
    tripPlans: (tripRes.data ?? []) as Array<{ destination: string; start_date: string; end_date: string }>,
    recentQueries: (queryRes.data ?? []).map((q) => (q as { content: string }).content),
    pageVisits,
    weatherChecks,
    lastUpgradeCheck,
  };
}

function detectAnomalies(ctx: PredictiveContext): PredictiveInsight | null {
  if (ctx.socHistory.length < 7) return null;

  // Check for accelerating SOC drain
  const recent = ctx.socHistory.slice(0, 7);
  const drops = recent.map((e, i) => {
    if (i === recent.length - 1) return 0;
    return recent[i + 1].soc_percent - e.soc_percent;
  }).filter((d) => d < 0);

  if (drops.length >= 3) {
    const avgDrop = drops.reduce((a, b) => a + b, 0) / drops.length;
    if (avgDrop < -8) {
      return {
        id: "anomaly-soc-drain",
        type: "anomaly",
        title: "Battery draining faster",
        message: `Your SOC has been dropping ${Math.abs(avgDrop).toFixed(1)}% per day recently — that's steeper than your usual pattern. This could mean a failing appliance, a loose connection, or increased usage.`,
        confidence: 0.78,
        actionLabel: "Run diagnostic",
        wattQuestion: "My battery is draining faster than usual. What should I check?",
        icon: "ri-battery-low-line",
        color: "#f97316",
        bg: "rgba(249,115,22,0.06)",
        dismissLabel: "I'll check",
      };
    }
  }

  return null;
}

function detectPatterns(ctx: PredictiveContext): PredictiveInsight | null {
  // Weather check habit
  if (ctx.weatherChecks > 5 && ctx.weatherChecks % 7 === 0) {
    return {
      id: "pattern-weather-habit",
      type: "habit",
      title: "Daily weather checker?",
      message: "You've checked solar forecasts 7 times this week. Want me to send you a morning briefing with today's solar outlook and any system alerts?",
      confidence: 0.85,
      actionLabel: "Enable briefing",
      actionPath: "/rigs",
      icon: "ri-sun-cloudy-line",
      color: "#eab308",
      bg: "rgba(234,179,8,0.06)",
      dismissLabel: "Not now",
    };
  }

  // Repeated queries about same topic
  const topicKeywords = ["mppt", "inverter", "battery", "panel", "cable", "fuse"];
  const topicCounts: Record<string, number> = {};
  ctx.recentQueries.forEach((q) => {
    topicKeywords.forEach((kw) => {
      if (q.toLowerCase().includes(kw)) {
        topicCounts[kw] = (topicCounts[kw] || 0) + 1;
      }
    });
  });

  const topTopic = Object.entries(topicCounts).sort((a, b) => b[1] - a[1])[0];
  if (topTopic && topTopic[1] >= 3) {
    return {
      id: `pattern-topic-${topTopic[0]}`,
      type: "pattern",
      title: `Deep dive: ${topTopic[0].toUpperCase()}`,
      message: `You've asked about ${topTopic[0]} ${topTopic[1]} times recently. I pulled together a focused guide that covers the questions builders typically have at your stage.`,
      confidence: 0.82,
      actionLabel: "Read guide",
      actionPath: `/electrical-deep-dive?section=${topTopic[0]}`,
      icon: "ri-book-open-line",
      color: "#0891b2",
      bg: "rgba(8,145,178,0.06)",
      dismissLabel: "Maybe later",
    };
  }

  return null;
}

function detectOpportunities(ctx: PredictiveContext): PredictiveInsight | null {
  // Trip coming up with system concerns
  const upcoming = ctx.tripPlans[0];
  if (upcoming && ctx.system) {
    const daysUntil = Math.ceil((new Date(upcoming.start_date).getTime() - Date.now()) / 86400000);
    if (daysUntil <= 14 && daysUntil > 0) {
      return {
        id: "opportunity-trip-prep",
        type: "opportunity",
        title: `${daysUntil} days to ${upcoming.destination.split(",")[0]}`,
        message: `Your trip to ${upcoming.destination.split(",")[0]} is coming up. Based on your current system and the season there, I can suggest what to pack, check, and possibly upgrade before you go.`,
        confidence: 0.9,
        actionLabel: "Plan trip",
        actionPath: "/trip-mode",
        icon: "ri-road-map-line",
        color: "#22c55e",
        bg: "rgba(34,197,94,0.06)",
        dismissLabel: "I'm ready",
      };
    }
  }

  // Upgrade opportunity — hasn't checked in a while
  if (ctx.lastUpgradeCheck && Date.now() - ctx.lastUpgradeCheck.getTime() > 30 * 86400000) {
    return {
      id: "opportunity-upgrade-check",
      type: "opportunity",
      title: "Time for an upgrade review?",
      message: "It's been a month since your last upgrade check. New products come in regularly, and your needs might have changed. Want me to scan for opportunities?",
      confidence: 0.7,
      actionLabel: "Check upgrades",
      actionPath: "/upgrade-planner",
      icon: "ri-arrow-up-circle-line",
      color: "#8b5cf6",
      bg: "rgba(139,92,246,0.06)",
      dismissLabel: "Not now",
    };
  }

  return null;
}

function detectRisks(ctx: PredictiveContext): PredictiveInsight | null {
  // Low SOC trend
  if (ctx.socHistory.length >= 3) {
    const latest = ctx.socHistory[0].soc_percent;
    const threeDaysAgo = ctx.socHistory[Math.min(2, ctx.socHistory.length - 1)]?.soc_percent ?? latest;
    if (latest < 30 && threeDaysAgo > latest) {
      return {
        id: "risk-low-soc",
        type: "risk",
        title: "SOC critically low",
        message: `Your battery is at ${latest}% and trending down. At this level, you risk deep discharge damage. I can suggest immediate actions to protect your battery.`,
        confidence: 0.95,
        actionLabel: "Protect battery",
        wattQuestion: "My battery is critically low. What should I do right now?",
        icon: "ri-alarm-warning-line",
        color: "#ef4444",
        bg: "rgba(239,68,68,0.06)",
        dismissLabel: "I know",
      };
    }
  }

  return null;
}

const GENERATORS = [detectAnomalies, detectPatterns, detectOpportunities, detectRisks];

// ── Hook ───────────────────────────────────────────────────────────────────

export function usePredictiveInsights() {
  const { user } = useAuth();
  const [insights, setInsights] = useState<PredictiveInsight[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      const saved = safeParseJson(localStorage.getItem("watt_predictive_dismissed"), [] as string[]);
      setDismissedIds(new Set(saved));
      return;
    }
    import("@/lib/userFlags").then(({ getDismissedSet }) => {
      getDismissedSet(user.id, "watt_predictive_dismissed")
        .then((set) => setDismissedIds(set))
        .catch(() => {
          const saved = safeParseJson(localStorage.getItem("watt_predictive_dismissed"), [] as string[]);
          setDismissedIds(new Set(saved));
        });
    });
  }, [user?.id]);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const ctx = await buildPredictiveContext(user.id);
      const generated = GENERATORS
        .map((gen) => gen(ctx))
        .filter((i): i is PredictiveInsight => i !== null)
        .filter((i) => !dismissedIds.has(i.id))
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 2);
      setInsights(generated);
    } catch {
      setInsights([]);
    } finally {
      setLoading(false);
    }
  }, [user, dismissedIds]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 300000); // Every 5 minutes
    return () => clearInterval(interval);
  }, [refresh]);

  const dismiss = useCallback((id: string) => {
    setDismissedIds((prev) => {
      const next = new Set([...prev, id]);
      try { localStorage.setItem("watt_predictive_dismissed", JSON.stringify([...next])); } catch { /* ignore */ }
      if (user?.id) {
        import("@/lib/userFlags").then(({ saveDismissedSet }) => {
          saveDismissedSet(user.id, "watt_predictive_dismissed", next).catch(() => {});
        });
      }
      return next;
    });
    setInsights((prev) => prev.filter((i) => i.id !== id));
  }, [user?.id]);

  return { insights, dismiss, refresh, loading };
}

// ── Component: PredictiveWattStrip ─────────────────────────────────────────

export default function PredictiveWattStrip() {
  const { insights, dismiss } = usePredictiveInsights();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (insights.length > 0) {
      const timer = setTimeout(() => setVisible(true), 2000);
      return () => clearTimeout(timer);
    }
    setVisible(false);
  }, [insights.length]);

  if (insights.length === 0 || !visible) return null;

  return (
    <div className="fixed top-20 right-6 z-[440] flex flex-col gap-2 max-w-xs">
      {insights.map((insight, i) => (
        <div
          key={insight.id}
          className="rounded-xl border overflow-hidden transition-all duration-500"
          style={{
            background: "#fff",
            borderColor: `${insight.color}25`,
            boxShadow: `0 4px 20px ${insight.color}08`,
            animation: `fadeSlideIn 0.5s var(--ease-porsche) ${i * 0.15}s both`,
          }}
        >
          {/* Header */}
          <div className="flex items-center gap-2 px-3 pt-2.5">
            <div
              className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: insight.bg }}
            >
              <i className={`${insight.icon} text-xs`} style={{ color: insight.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold truncate" style={{ color: insight.color }}>
                {insight.type === "anomaly" ? "I noticed..." :
                 insight.type === "pattern" ? "Pattern detected" :
                 insight.type === "opportunity" ? "Opportunity" :
                 insight.type === "risk" ? "Alert" :
                 "Habit"}
              </p>
            </div>
            <button
              onClick={() => dismiss(insight.id)}
              className="w-5 h-5 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line text-[10px]" />
            </button>
          </div>

          {/* Content */}
          <div className="px-3 py-2">
            <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
              {insight.title}
            </p>
            <p className="text-[11px] leading-relaxed mb-2.5" style={{ color: "var(--color-ink-muted)" }}>
              {insight.message}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (insight.wattQuestion) {
                    window.dispatchEvent(new CustomEvent("offgrid:open-watt", { detail: { question: insight.wattQuestion } }));
                  } else if (insight.actionPath) {
                    navigate(insight.actionPath);
                  }
                }}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: insight.color }}
              >
                <i className="ri-arrow-right-line text-[9px]" />
                {insight.actionLabel}
              </button>
            </div>
          </div>

          {/* Confidence bar */}
          <div className="h-0.5" style={{ background: `${insight.color}15` }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${insight.confidence * 100}%`,
                background: insight.color,
                opacity: 0.4,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}