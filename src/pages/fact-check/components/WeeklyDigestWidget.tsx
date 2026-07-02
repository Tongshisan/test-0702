import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface DigestStats {
  resolvedThisWeek: number;
  stillOpen: number;
  topContributor: { name: string; count: number } | null;
  avgResolutionDays: number | null;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function WeeklyDigestWidget({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const [stats, setStats] = useState<DigestStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDigest = useCallback(async () => {
    setLoading(true);
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();

    const [resolvedRes, openRes, claimsRes] = await Promise.all([
      supabase.from("fact_checks").select("id, updated_at").in("status", ["corrected", "dismissed"]).gte("updated_at", weekAgo),
      supabase.from("fact_checks").select("id", { count: "exact", head: true }).in("status", ["pending", "investigating"]),
      supabase.from("fact_check_claims").select("reviewer_id, completed_at, verdict").not("verdict", "is", null).gte("completed_at", weekAgo),
    ]);

    const resolved = (resolvedRes.data ?? []) as { id: string; updated_at: string }[];
    const claims = (claimsRes.data ?? []) as { reviewer_id: string; completed_at: string; verdict: string }[];

    // Find top contributor
    const counts = new Map<string, number>();
    claims.forEach((c) => counts.set(c.reviewer_id, (counts.get(c.reviewer_id) ?? 0) + 1));
    let topId: string | null = null;
    let topCount = 0;
    counts.forEach((c, id) => { if (c > topCount) { topCount = c; topId = id; } });

    let topName = "Unknown";
    if (topId) {
      const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", topId).maybeSingle();
      topName = profile?.display_name ?? "Unknown";
    }

    // Avg resolution time
    let avgDays: number | null = null;
    if (resolved.length > 0) {
      const { data: allClaims } = await supabase
        .from("fact_check_claims")
        .select("fact_check_id, completed_at")
        .in("fact_check_id", resolved.map((r) => r.id))
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: true });

      if (allClaims && allClaims.length > 0) {
        const firstCompleted = new Map<string, string>();
        allClaims.forEach((c) => {
          if (!firstCompleted.has(c.fact_check_id) || c.completed_at < firstCompleted.get(c.fact_check_id)!) {
            firstCompleted.set(c.fact_check_id, c.completed_at);
          }
        });

        const { data: fcData } = await supabase
          .from("fact_checks")
          .select("id, created_at")
          .in("id", Array.from(firstCompleted.keys()));

        if (fcData) {
          let totalDays = 0;
          let validCount = 0;
          fcData.forEach((fc) => {
            const first = firstCompleted.get(fc.id);
            if (first) {
              const days = (new Date(first).getTime() - new Date(fc.created_at).getTime()) / 86400000;
              if (days >= 0) { totalDays += days; validCount++; }
            }
          });
          avgDays = validCount > 0 ? Math.round(totalDays / validCount) : null;
        }
      }
    }

    setStats({
      resolvedThisWeek: resolved.length,
      stillOpen: openRes.count ?? 0,
      topContributor: topId ? { name: topName, count: topCount } : null,
      avgResolutionDays: avgDays,
    });
    setLoading(false);
  }, []);

  useEffect(() => { fetchDigest(); }, [fetchDigest]);

  if (loading) {
    return (
      <div className="rounded-xl p-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
          <span className="text-xs" style={{ color: textFaint }}>Loading weekly digest...</span>
        </div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="rounded-xl p-4" style={{ background: `${accent}04`, border: `1px solid ${accent}15` }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}12` }}>
          <i className="ri-bar-chart-box-line text-sm" style={{ color: accent }} />
        </div>
        <p className="text-xs font-bold" style={{ color: text }}>This Week&apos;s Digest</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg p-2.5" style={{ background: cardBg, border: `1px solid ${border}` }}>
          <p className="text-lg font-black" style={{ color: "var(--color-success)" }}>{stats.resolvedThisWeek}</p>
          <p className="text-[10px]" style={{ color: textMuted }}>Resolved</p>
        </div>
        <div className="rounded-lg p-2.5" style={{ background: cardBg, border: `1px solid ${border}` }}>
          <p className="text-lg font-black" style={{ color: stats.stillOpen > 0 ? "#ef4444" : textFaint }}>{stats.stillOpen}</p>
          <p className="text-[10px]" style={{ color: textMuted }}>Still open</p>
        </div>
        {stats.topContributor && (
          <div className="rounded-lg p-2.5 col-span-2" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px]" style={{ color: textMuted }}>Top contributor</p>
                <p className="text-sm font-bold" style={{ color: text }}>{stats.topContributor.name}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-black" style={{ color: accent }}>{stats.topContributor.count}</p>
                <p className="text-[10px]" style={{ color: textMuted }}>verdicts</p>
              </div>
            </div>
          </div>
        )}
        {stats.avgResolutionDays !== null && (
          <div className="rounded-lg p-2.5 col-span-2" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="flex items-center gap-2">
              <i className="ri-time-line text-xs" style={{ color: textFaint }} />
              <span className="text-[10px]" style={{ color: textMuted }}>
                Avg. resolution time: <strong style={{ color: text }}>{stats.avgResolutionDays}d</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}