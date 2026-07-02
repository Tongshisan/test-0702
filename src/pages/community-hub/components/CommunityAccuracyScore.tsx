import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface AccuracyStats {
  correctionsThisMonth: number;
  bugsFixedThisMonth: number;
  topContributorName: string;
  topContributorPoints: number;
  totalContributors: number;
  accuracyScore: number;
}

export default function CommunityAccuracyScore() {
  const [stats, setStats] = useState<AccuracyStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      const [corrections, bugs, topContrib, totalContribs] = await Promise.all([
        supabase.from("spec_pending_corrections").select("id", { count: "exact", head: true })
          .eq("status", "approved")
          .gte("created_at", monthStart.toISOString()),
        supabase.from("bug_reports").select("id", { count: "exact", head: true })
          .eq("status", "resolved")
          .gte("created_at", monthStart.toISOString()),
        supabase.from("profiles")
          .select("display_name, community_points_total")
          .order("community_points_total", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.from("community_points").select("user_id", { count: "exact", head: true })
          .gte("created_at", monthStart.toISOString()),
      ]);

      const corrCount = corrections.count ?? 0;
      const bugCount = bugs.count ?? 0;
      const topData = topContrib.data as { display_name?: string; community_points_total?: number } | null;
      const contribCount = totalContribs.count ?? 0;

      // Accuracy score: weighted combination of corrections + bugs fixed
      const score = Math.min(100, Math.round(70 + (corrCount * 2) + (bugCount * 3)));

      setStats({
        correctionsThisMonth: corrCount,
        bugsFixedThisMonth: bugCount,
        topContributorName: topData?.display_name ?? "Anonymous",
        topContributorPoints: topData?.community_points_total ?? 0,
        totalContributors: contribCount,
        accuracyScore: score,
      });
      setLoading(false);
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border overflow-hidden animate-pulse" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="h-32" style={{ background: "var(--color-surface-muted)" }} />
      </div>
    );
  }

  if (!stats) return null;

  const scoreColor = stats.accuracyScore >= 90 ? "var(--color-success)" : stats.accuracyScore >= 75 ? "var(--color-warning)" : "var(--color-danger)";

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      {/* Header */}
      <div className="px-4 py-3 flex items-center gap-2.5" style={{ borderBottom: "1px solid var(--color-border)", background: "var(--color-surface-subtle)" }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
          <i className="ri-shield-star-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>Community Accuracy</p>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Powered by the Sentinel program</p>
        </div>
        <Link
          to="/contribute"
          className="text-[9px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-learn)" }}
        >
          Contribute
        </Link>
      </div>

      <div className="p-4">
        {/* Score ring */}
        <div className="flex items-center gap-4 mb-4">
          <div className="relative w-14 h-14 flex-shrink-0">
            <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r="22" fill="none" stroke="var(--color-surface-muted)" strokeWidth="5" />
              <circle
                cx="28" cy="28" r="22" fill="none"
                stroke={scoreColor} strokeWidth="5"
                strokeDasharray={`${(stats.accuracyScore / 100) * 138.2} 138.2`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-black" style={{ color: scoreColor }}>{stats.accuracyScore}</span>
            </div>
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Platform Accuracy Score</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Based on community corrections this month</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="rounded-xl p-2.5 text-center" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
            <p className="text-lg font-black" style={{ color: "var(--color-success)" }}>{stats.correctionsThisMonth}</p>
            <p className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Corrections this month</p>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
            <p className="text-lg font-black" style={{ color: "var(--color-build)" }}>{stats.bugsFixedThisMonth}</p>
            <p className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Bugs fixed this month</p>
          </div>
        </div>

        {/* Top contributor */}
        <div className="flex items-center gap-2 rounded-xl p-2.5 mb-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-border)" }}>
          <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <i className="ri-trophy-line text-xs" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black truncate" style={{ color: "var(--color-ink)" }}>{stats.topContributorName}</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Top contributor · {stats.topContributorPoints.toLocaleString()} pts</p>
          </div>
          <Link
            to="/security/hall-of-fame"
            className="text-[9px] font-bold whitespace-nowrap cursor-pointer"
            style={{ color: "var(--color-learn)" }}
          >
            Hall of Fame
          </Link>
        </div>

        {/* CTA */}
        <Link
          to="/report-issue"
          className="flex items-center justify-center gap-2 w-full py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
          style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}
        >
          <i className="ri-shield-star-line text-xs" />
          Submit a report — earn points
        </Link>
      </div>
    </div>
  );
}
