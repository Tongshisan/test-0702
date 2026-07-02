/**
 * BatteryHealthTrendCard — 30-day health score sparkline for CompanionHome
 * Shows last 30 days of health score history with trend arrow.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import Sparkline from "@/components/base/Sparkline";

interface HealthSnapshot {
  score: number;
  recordedAt: string;
}

export default function BatteryHealthTrendCard() {
  const { user } = useAuth();
  const { activeRig } = useActiveRig();
  const systemId = activeRig?.id ?? null;
  const [history, setHistory] = useState<HealthSnapshot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !systemId) { setLoading(false); return; }

    const fetchHistory = async () => {
      setLoading(true);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("health_score_history")
        .select("score, recorded_at")
        .eq("system_id", systemId)
        .eq("user_id", user.id)
        .gte("recorded_at", thirtyDaysAgo)
        .order("recorded_at", { ascending: true });

      if (data) {
        setHistory(data.map((r) => ({
          score: r.score as number,
          recordedAt: r.recorded_at as string,
        })));
      }
      setLoading(false);
    };

    fetchHistory();
  }, [user, systemId]);

  if (!user || !systemId || loading) return null;
  if (history.length < 3) return null;

  const scores = history.map((h) => h.score);
  const current = scores[scores.length - 1];
  const first = scores[0];
  const trend = current - first;
  const trendColor = trend > 5 ? "var(--color-success)" : trend < -5 ? "var(--color-danger)" : "var(--color-warning)";
  const healthColor = current >= 80 ? "var(--color-success)" : current >= 50 ? "var(--color-warning)" : "var(--color-danger)";

  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const min = Math.min(...scores);
  const max = Math.max(...scores);

  const trendLabel = trend > 5 ? "Improving" : trend < -5 ? "Declining" : "Stable";

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${healthColor}12` }}>
            <i className="ri-heart-pulse-line text-sm" style={{ color: healthColor }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Build Health</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Last {history.length} days</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <i
              className={trend > 2 ? "ri-arrow-up-line" : trend < -2 ? "ri-arrow-down-line" : "ri-subtract-line"}
              style={{ color: trendColor, fontSize: 12 }}
            />
            <span className="text-[10px] font-bold" style={{ color: trendColor }}>
              {trend > 0 ? "+" : ""}{Math.round(trend)}%
            </span>
          </div>
          <span className="text-lg font-extrabold" style={{ color: healthColor }}>
            {current}%
          </span>
        </div>
      </div>

      {/* Sparkline */}
      <div className="px-4 pt-3 pb-1">
        <Sparkline
          data={scores}
          width={280}
          height={48}
          color={healthColor}
          fill
          animate
          className="w-full"
        />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 divide-x px-2 pb-3" style={{ borderColor: "var(--color-surface-border)" }}>
        {[
          { label: "Trend", value: trendLabel, color: trendColor },
          { label: "Min", value: `${min}%`, color: min < 50 ? "var(--color-danger)" : "var(--color-ink-muted)" },
          { label: "Avg", value: `${avg}%`, color: "var(--color-ink-muted)" },
          { label: "Max", value: `${max}%`, color: "var(--color-success)" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center py-2">
            <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>
              {stat.label}
            </span>
            <span className="text-sm font-extrabold" style={{ color: stat.color }}>
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="px-4 pb-3">
        <Link
          to="/rigs"
          className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: `${healthColor}08`, color: healthColor, border: `1px solid ${healthColor}20` }}
        >
          <i className="ri-cpu-line text-[10px]" />
          View rig health
        </Link>
      </div>
    </div>
  );
}