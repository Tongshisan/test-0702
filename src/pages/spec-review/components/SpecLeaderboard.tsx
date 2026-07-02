import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ReviewerStat {
  reviewer_id: string;
  display_name: string | null;
  avatar_url: string | null;
  total: number;
  confirmed: number;
  corrected: number;
  accuracy: number;
  trend: "up" | "down" | "stable" | "new";
}

type Period = "all" | "month" | "week";

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

export default function SpecLeaderboard({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [stats, setStats] = useState<ReviewerStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>("all");

  const load = useCallback(async () => {
    setLoading(true);
    const now = new Date();
    const periodStart = period === "week"
      ? new Date(now.getTime() - 7 * 86400000).toISOString()
      : period === "month"
      ? new Date(now.getTime() - 30 * 86400000).toISOString()
      : null;

    // Previous period for trend comparison
    const prevStart = period === "week"
      ? new Date(now.getTime() - 14 * 86400000).toISOString()
      : period === "month"
      ? new Date(now.getTime() - 60 * 86400000).toISOString()
      : null;

    let query = supabase.from("product_spec_reviews").select("reviewer_id, status, last_reviewed_at").not("reviewer_id", "is", null);
    if (periodStart) query = query.gte("last_reviewed_at", periodStart);
    const { data: reviews } = await query;

    // Previous period data for trend
    let prevReviews: { reviewer_id: string; status: string }[] = [];
    if (prevStart && periodStart) {
      const { data: prev } = await supabase.from("product_spec_reviews")
        .select("reviewer_id, status")
        .not("reviewer_id", "is", null)
        .gte("last_reviewed_at", prevStart)
        .lt("last_reviewed_at", periodStart);
      prevReviews = (prev ?? []) as { reviewer_id: string; status: string }[];
    }

    if (!reviews) { setLoading(false); return; }

    const byReviewer = new Map<string, { total: number; confirmed: number; corrected: number }>();
    reviews.forEach((r) => {
      const existing = byReviewer.get(r.reviewer_id) ?? { total: 0, confirmed: 0, corrected: 0 };
      existing.total++;
      if (r.status === "confirmed") existing.confirmed++;
      if (r.status === "corrected") existing.corrected++;
      byReviewer.set(r.reviewer_id, existing);
    });

    // Previous period accuracy map
    const prevByReviewer = new Map<string, { total: number; correct: number }>();
    prevReviews.forEach((r) => {
      const existing = prevByReviewer.get(r.reviewer_id) ?? { total: 0, correct: 0 };
      existing.total++;
      if (r.status === "confirmed" || r.status === "corrected") existing.correct++;
      prevByReviewer.set(r.reviewer_id, existing);
    });

    const ids = [...byReviewer.keys()];
    if (ids.length === 0) { setStats([]); setLoading(false); return; }

    const { data: profiles } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids);
    const profileMap = new Map((profiles ?? []).map((p: { id: string; display_name: string | null; avatar_url: string | null }) => [p.id, p]));

    const ranked: ReviewerStat[] = ids.map((id) => {
      const s = byReviewer.get(id)!;
      const profile = profileMap.get(id);
      const accuracy = s.total > 0 ? Math.round(((s.confirmed + s.corrected) / s.total) * 100) : 0;

      // Trend calculation
      let trend: ReviewerStat["trend"] = "stable";
      const prev = prevByReviewer.get(id);
      if (!prev || prev.total === 0) {
        trend = "new";
      } else {
        const prevAccuracy = Math.round((prev.correct / prev.total) * 100);
        if (accuracy > prevAccuracy + 5) trend = "up";
        else if (accuracy < prevAccuracy - 5) trend = "down";
        else trend = "stable";
      }

      return {
        reviewer_id: id,
        display_name: profile?.display_name ?? "Reviewer",
        avatar_url: profile?.avatar_url ?? null,
        total: s.total,
        confirmed: s.confirmed,
        corrected: s.corrected,
        accuracy,
        trend,
      };
    }).sort((a, b) => b.total - a.total);

    setStats(ranked);
    setLoading(false);
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const PERIOD_LABELS: Record<Period, string> = { all: "All Time", month: "This Month", week: "This Week" };

  const trendIcon = (t: ReviewerStat["trend"]) => {
    if (t === "up") return <span className="text-[9px] font-bold text-[var(--color-success)] flex items-center gap-0.5"><i className="ri-arrow-up-line text-[9px]" />Improving</span>;
    if (t === "down") return <span className="text-[9px] font-bold text-[var(--color-danger)] flex items-center gap-0.5"><i className="ri-arrow-down-line text-[9px]" />Declining</span>;
    if (t === "new") return <span className="text-[9px] font-bold text-[var(--color-warning)]">New</span>;
    return null;
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
          <i className="ri-trophy-line text-sm" style={{ color: accent }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Spec Review Leaderboard</p>
          <p className="text-xs" style={{ color: textMuted }}>Ranked by total specs reviewed. Accuracy = confirmed + corrected reviews out of total.</p>
        </div>
      </div>

      {/* Period filter */}
      <div className="flex items-center gap-2">
        {(["all", "month", "week"] as Period[]).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={period === p
              ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
              : { background: "transparent", border: `1px solid ${border}`, color: textMuted }}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
        {period !== "all" && (
          <span className="text-[10px] ml-auto" style={{ color: textFaint }}>
            Trend vs previous {period === "week" ? "week" : "month"}
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">{[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : stats.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-trophy-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="font-semibold text-sm" style={{ color: textMuted }}>No reviews in this period</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>Try switching to "All Time" to see the full leaderboard</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {stats.map((s, i) => {
            const isMe = s.reviewer_id === user?.id;
            const medals = ["ri-medal-line text-[var(--color-warning)]", "ri-medal-line text-zinc-400", "ri-award-line text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)]"];
            return (
              <div key={s.reviewer_id} className="rounded-xl p-3 flex items-center gap-3 transition-all"
                style={{ background: isMe ? `${accent}06` : cardBg, border: `1px solid ${isMe ? `${accent}30` : border}` }}>
                <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                  {i < 3 ? <i className={`${medals[i]} text-base`} /> : <span className="text-xs font-bold" style={{ color: textFaint }}>#{i + 1}</span>}
                </div>
                {s.avatar_url ? <img src={s.avatar_url} alt={s.display_name ?? ""} className="w-8 h-8 rounded-full object-cover flex-shrink-0" /> : (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `${accent}15` }}>
                    <i className="ri-user-line text-xs" style={{ color: accent }} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-bold truncate" style={{ color: text }}>
                      {s.display_name ?? "Reviewer"}
                      {isMe && <span className="ml-1.5 text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${accent}15`, color: accent }}>You</span>}
                    </p>
                    {period !== "all" && trendIcon(s.trend)}
                  </div>
                  <p className="text-[10px]" style={{ color: textFaint }}>{s.total} reviewed · {s.confirmed} confirmed · {s.corrected} corrected</p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-black" style={{ color: text }}>{s.total}</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>reviews</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black" style={{ color: s.accuracy >= 80 ? "var(--color-success)" : s.accuracy >= 60 ? "#eab308" : "#ef4444" }}>{s.accuracy}%</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>accuracy</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
