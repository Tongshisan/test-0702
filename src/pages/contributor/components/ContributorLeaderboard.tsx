/**
 * ContributorLeaderboard — Shows top contributors ranked by community points.
 * Displays tier badges, progress to next level, and contribution breakdown.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { SENTINEL_TIERS, getContributorLevel } from "@/lib/communityPoints";
import { useAuth } from "@/contexts/AuthContext";

interface LeaderboardEntry {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  contributor_level: string;
  community_points_total: number;
  country: string | null;
}

const PERIOD_OPTIONS = [
  { id: "all_time", label: "All Time" },
  { id: "this_month", label: "This Month" },
  { id: "this_week", label: "This Week" },
];

const LEVEL_FILTERS = [
  { id: "all", label: "All Levels" },
  { id: "sentinel", label: "Sentinel" },
  { id: "guardian", label: "Guardian" },
  { id: "sleuth", label: "Sleuth" },
  { id: "spotter", label: "Spotter" },
];

export default function ContributorLeaderboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("all_time");
  const [levelFilter, setLevelFilter] = useState("all");
  const [userRank, setUserRank] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, contributor_level, community_points_total, country")
        .gt("community_points_total", 0)
        .order("community_points_total", { ascending: false })
        .limit(50);

      const list = (data ?? []) as LeaderboardEntry[];
      setEntries(list);

      // Find current user's rank
      if (user) {
        const rank = list.findIndex((e) => e.id === user.id);
        setUserRank(rank >= 0 ? rank + 1 : null);
      }

      setLoading(false);
    };
    load();
  }, [user]);

  const filtered = entries.filter((e) => {
    if (levelFilter !== "all" && e.contributor_level !== levelFilter) return false;
    return true;
  });

  const getTierMeta = (level: string) => SENTINEL_TIERS.find((t) => t.key === level) ?? SENTINEL_TIERS[SENTINEL_TIERS.length - 1];

  const getRankStyle = (rank: number) => {
    if (rank === 1) return { bg: "rgba(234,179,8,0.12)", color: "#b45309", border: "rgba(234,179,8,0.3)", icon: "ri-trophy-fill" };
    if (rank === 2) return { bg: "rgba(148,163,184,0.12)", color: "#64748b", border: "rgba(148,163,184,0.3)", icon: "ri-medal-fill" };
    if (rank === 3) return { bg: "rgba(180,83,9,0.12)", color: "#b45309", border: "rgba(180,83,9,0.3)", icon: "ri-award-fill" };
    return { bg: "color-mix(in srgb, #0000.02)", color: "#a0b0a4", border: "transparent", icon: "" };
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-extrabold" style={{ color: "#1c2b1e" }}>Contributor Leaderboard</h2>
          <p className="text-sm mt-0.5" style={{ color: "#6b7c6e" }}>
            Top contributors ranked by community points earned through answers, bug reports, spec corrections and more.
          </p>
        </div>
        {userRank && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl"
            style={{ background: "rgba(26,92,58,0.08)", border: "1px solid rgba(26,92,58,0.2)" }}>
            <i className="ri-user-line text-sm" style={{ color: "#1a5c3a" }} />
            <div>
              <p className="text-[10px] font-bold" style={{ color: "#1a5c3a" }}>Your rank</p>
              <p className="text-lg font-black leading-none" style={{ color: "#1a5c3a" }}>#{userRank}</p>
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: "#f0ece4" }}>
          {PERIOD_OPTIONS.map((p) => (
            <button key={p.id} onClick={() => setPeriod(p.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
              style={period === p.id ? { background: "#fff", color: "#1c2b1e", border: "1px solid #e0dbd0" } : { color: "#6b7c6e" }}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 flex-wrap">
          {LEVEL_FILTERS.map((f) => {
            const tierMeta = f.id !== "all" ? getTierMeta(f.id) : null;
            return (
              <button key={f.id} onClick={() => setLevelFilter(f.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-all"
                style={levelFilter === f.id
                  ? { background: tierMeta ? `${tierMeta.color}12` : "rgba(26,92,58,0.1)", color: tierMeta?.color ?? "#1a5c3a", border: `1px solid ${tierMeta ? `${tierMeta.color}25` : "rgba(26,92,58,0.25)"}` }
                  : { border: "1px solid #e0dbd0", color: "#6b7c6e" }}>
                {tierMeta && <i className={`${tierMeta.icon} text-[10px]`} />}
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top 3 podium */}
      {!loading && filtered.length >= 3 && levelFilter === "all" && (
        <div className="grid grid-cols-3 gap-3">
          {[filtered[1], filtered[0], filtered[2]].map((entry, podiumIdx) => {
            const rank = podiumIdx === 0 ? 2 : podiumIdx === 1 ? 1 : 3;
            const tierMeta = getTierMeta(entry.contributor_level);
            const rankStyle = getRankStyle(rank);
            const heights = ["h-24", "h-32", "h-20"];
            return (
              <button key={entry.id}
                onClick={() => navigate(`/contributor/${entry.display_name?.replace(/\s+/g, "-").toLowerCase() ?? entry.id}`)}
                className={`flex flex-col items-center justify-end gap-2 pb-4 rounded-2xl cursor-pointer transition-all hover:opacity-90 ${heights[podiumIdx]}`}
                style={{ background: rankStyle.bg, border: `1px solid ${rankStyle.border}` }}>
                <div className="relative">
                  {entry.avatar_url ? (
                    <img src={entry.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold"
                      style={{ background: `${tierMeta.color}20`, color: tierMeta.color }}>
                      {(entry.display_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black"
                    style={{ background: rankStyle.color, color: "#fff" }}>
                    {rank}
                  </div>
                </div>
                <p className="text-[10px] font-bold text-center px-2 truncate w-full" style={{ color: "#1c2b1e" }}>
                  {entry.display_name ?? "Anonymous"}
                </p>
                <p className="text-[9px] font-black" style={{ color: tierMeta.color }}>
                  {entry.community_points_total.toLocaleString()} pts
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Full list */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(26,92,58,0.2)", borderTopColor: "#1a5c3a" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-2xl text-center"
          style={{ border: "2px dashed #e0dbd0" }}>
          <i className="ri-user-search-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold" style={{ color: "#6b7c6e" }}>No contributors found</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid #e0dbd0" }}>
          {filtered.map((entry, idx) => {
            const rank = idx + 1;
            const tierMeta = getTierMeta(entry.contributor_level);
            const rankStyle = getRankStyle(rank);
            const isCurrentUser = entry.id === user?.id;
            const nextTier = SENTINEL_TIERS.find((t) => t.minPts > entry.community_points_total);
            const progressPct = nextTier
              ? Math.min(100, Math.round((entry.community_points_total / nextTier.minPts) * 100))
              : 100;

            return (
              <button key={entry.id}
                onClick={() => navigate(`/contributor/${entry.display_name?.replace(/\s+/g, "-").toLowerCase() ?? entry.id}`)}
                className="w-full flex items-center gap-4 px-4 py-3.5 text-left cursor-pointer transition-colors"
                style={{
                  borderBottom: idx < filtered.length - 1 ? "1px solid #f0ece4" : "none",
                  background: isCurrentUser ? "rgba(26,92,58,0.04)" : rank <= 3 ? rankStyle.bg : "transparent",
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(26,92,58,0.04)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = isCurrentUser ? "rgba(26,92,58,0.04)" : rank <= 3 ? rankStyle.bg : "transparent"; }}>
                {/* Rank */}
                <div className="w-8 flex-shrink-0 text-center">
                  {rank <= 3 ? (
                    <i className={`${rankStyle.icon} text-base`} style={{ color: rankStyle.color }} />
                  ) : (
                    <span className="text-sm font-black" style={{ color: "#a0b0a4" }}>#{rank}</span>
                  )}
                </div>

                {/* Avatar */}
                <div className="relative flex-shrink-0">
                  {entry.avatar_url ? (
                    <img src={entry.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
                      style={{ background: `${tierMeta.color}15`, color: tierMeta.color }}>
                      {(entry.display_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Name + tier + progress */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold truncate" style={{ color: "#1c2b1e" }}>
                      {entry.display_name ?? "Anonymous"}
                    </p>
                    {isCurrentUser && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                        style={{ background: "rgba(26,92,58,0.1)", color: "#1a5c3a" }}>You</span>
                    )}
                    <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: `${tierMeta.color}10`, color: tierMeta.color, border: `1px solid ${tierMeta.color}20` }}>
                      <i className={`${tierMeta.icon} text-[9px]`} />
                      {tierMeta.label}
                    </span>
                    {entry.country && (
                      <span className="text-[10px]" style={{ color: "#a0b0a4" }}>{entry.country}</span>
                    )}
                  </div>
                  {/* Progress bar */}
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
                      <div className="h-full rounded-full" style={{ width: `${progressPct}%`, background: tierMeta.color }} />
                    </div>
                    {nextTier && (
                      <span className="text-[9px] flex-shrink-0" style={{ color: "#a0b0a4" }}>
                        {(nextTier.minPts - entry.community_points_total).toLocaleString()} to {nextTier.label}
                      </span>
                    )}
                  </div>
                </div>

                {/* Points */}
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-black" style={{ color: tierMeta.color }}>
                    {entry.community_points_total.toLocaleString()}
                  </p>
                  <p className="text-[9px]" style={{ color: "#a0b0a4" }}>pts</p>
                </div>

                <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: "#c0c8c2" }} />
              </button>
            );
          })}
        </div>
      )}

      {/* CTA */}
      <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl"
        style={{ background: "rgba(26,92,58,0.05)", border: "1px solid rgba(26,92,58,0.15)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "rgba(26,92,58,0.1)" }}>
          <i className="ri-heart-3-line text-sm" style={{ color: "#1a5c3a" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Want to climb the leaderboard?</p>
          <p className="text-xs" style={{ color: "#6b7c6e" }}>Answer questions, report bugs, verify specs and contribute to the community.</p>
        </div>
        <button onClick={() => navigate("/contribute")}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: "#1a5c3a", color: "#fff" }}>
          Start contributing <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>
    </div>
  );
}