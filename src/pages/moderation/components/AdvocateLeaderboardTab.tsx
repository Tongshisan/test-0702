import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface LeaderEntry {
  userId: string;
  displayName: string | null;
  avatarUrl: string | null;
  outreachSent: number;
  signalsHandled: number;
  questionsAnswered: number;
  ticketsResolved: number;
  specTasksDone: number;
  total: number;
  rank: number;
}

type Period = "week" | "month" | "alltime";

const PERIOD_LABELS: Record<Period, string> = {
  week: "This Week",
  month: "This Month",
  alltime: "All Time",
};

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="text-lg">🥇</span>;
  if (rank === 2) return <span className="text-lg">🥈</span>;
  if (rank === 3) return <span className="text-lg">🥉</span>;
  return (
    <span className="w-7 h-7 flex items-center justify-center rounded-full text-xs font-black bg-stone-100 text-stone-500">
      {rank}
    </span>
  );
}

export default function AdvocateLeaderboardTab({
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("week");
  const [entries, setEntries] = useState<LeaderEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [myRank, setMyRank] = useState<LeaderEntry | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const now = Date.now();
        const cutoff =
          period === "week"
            ? new Date(now - 7 * 86400000).toISOString()
            : period === "month"
            ? new Date(now - 30 * 86400000).toISOString()
            : new Date(0).toISOString();

        // Pull audit log actions by mod users
        const { data: auditRows } = await supabase
          .from("community_audit_log")
          .select("mod_id, action_type, created_at")
          .gte("created_at", cutoff)
          .limit(2000);

        // Pull resolved support tickets
        const { data: resolvedTickets } = await supabase
          .from("support_tickets")
          .select("assigned_to, resolved_at")
          .eq("status", "resolved")
          .gte("resolved_at", cutoff)
          .not("assigned_to", "is", null)
          .limit(500);

        // Pull spec reviews
        const { data: specReviews } = await supabase
          .from("product_spec_reviews")
          .select("claimed_by, last_reviewed_at")
          .eq("status", "confirmed")
          .gte("last_reviewed_at", cutoff)
          .not("claimed_by", "is", null)
          .limit(500);

        // Aggregate
        const scoreMap = new Map<string, Omit<LeaderEntry, "rank" | "displayName" | "avatarUrl">>();

        const getOrCreate = (uid: string) => {
          if (!scoreMap.has(uid)) {
            scoreMap.set(uid, {
              userId: uid,
              outreachSent: 0,
              signalsHandled: 0,
              questionsAnswered: 0,
              ticketsResolved: 0,
              specTasksDone: 0,
              total: 0,
            });
          }
          return scoreMap.get(uid)!;
        };

        (auditRows ?? []).forEach((row) => {
          if (!row.mod_id) return;
          const e = getOrCreate(row.mod_id);
          if (row.action_type === "question_approved" || row.action_type === "answer_posted") {
            e.questionsAnswered++;
          } else if (
            row.action_type === "outreach_sent" ||
            row.action_type === "signal_handled"
          ) {
            e.outreachSent++;
          } else {
            e.signalsHandled++;
          }
        });

        (resolvedTickets ?? []).forEach((t) => {
          if (!t.assigned_to) return;
          const e = getOrCreate(t.assigned_to);
          e.ticketsResolved++;
        });

        (specReviews ?? []).forEach((s) => {
          if (!s.claimed_by) return;
          const e = getOrCreate(s.claimed_by);
          e.specTasksDone++;
        });

        // Compute totals
        scoreMap.forEach((e) => {
          e.total =
            e.outreachSent * 3 +
            e.signalsHandled * 2 +
            e.questionsAnswered * 2 +
            e.ticketsResolved * 4 +
            e.specTasksDone * 1;
        });

        if (scoreMap.size === 0) {
          setEntries([]);
          setLoading(false);
          return;
        }

        // Fetch profiles
        const userIds = [...scoreMap.keys()];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name, avatar_url")
          .in("id", userIds);

        const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

        const sorted = [...scoreMap.values()]
          .sort((a, b) => b.total - a.total)
          .map((e, i) => ({
            ...e,
            rank: i + 1,
            displayName: profileMap.get(e.userId)?.display_name ?? null,
            avatarUrl: profileMap.get(e.userId)?.avatar_url ?? null,
          }));

        setEntries(sorted);
        const mine = sorted.find((e) => e.userId === user?.id) ?? null;
        setMyRank(mine);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [period, user?.id]);

  const topThree = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div
        className="rounded-xl p-4"
        style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${accent}15` }}
          >
            <i className="ri-trophy-line text-sm" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: text }}>
              Advocate Leaderboard
            </p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              Recognition for the advocates making the biggest impact. Points are earned for outreach
              messages sent, signals handled, questions answered, tickets resolved, and spec tasks completed.
            </p>
          </div>
        </div>
      </div>

      {/* Period selector */}
      <div className="flex items-center gap-2">
        {(["week", "month", "alltime"] as Period[]).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{
              border: `1px solid ${period === p ? accent : border}`,
              color: period === p ? accent : textMuted,
              background: period === p ? `${accent}10` : cardBg,
            }}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>

      {/* My rank card */}
      {myRank && (
        <div
          className="rounded-xl p-4 flex items-center gap-3"
          style={{ background: `${accent}08`, border: `1px solid ${accent}25` }}
        >
          <RankBadge rank={myRank.rank} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: text }}>
              Your rank this {period === "alltime" ? "time" : period}
            </p>
            <p className="text-[10px]" style={{ color: textMuted }}>
              {myRank.total} pts · {myRank.outreachSent} outreach · {myRank.ticketsResolved} tickets · {myRank.specTasksDone} specs
            </p>
          </div>
          <span className="text-2xl font-black" style={{ color: accent }}>
            #{myRank.rank}
          </span>
        </div>
      )}

      {/* Scoring guide */}
      <div
        className="rounded-xl p-3 flex flex-wrap gap-3"
        style={{ background: `${textFaint}06`, border: `1px solid ${border}` }}
      >
        <p className="text-[10px] font-bold uppercase tracking-widest w-full" style={{ color: textFaint }}>
          How points are scored
        </p>
        {[
          { label: "Ticket resolved", pts: 4, icon: "ri-ticket-line" },
          { label: "Outreach sent", pts: 3, icon: "ri-send-plane-line" },
          { label: "Signal handled", pts: 2, icon: "ri-heart-pulse-line" },
          { label: "Question answered", pts: 2, icon: "ri-question-answer-line" },
          { label: "Spec task done", pts: 1, icon: "ri-database-2-line" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-1.5">
            <div
              className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
              style={{ background: `${accent}12` }}
            >
              <i className={`${s.icon} text-[9px]`} style={{ color: accent }} />
            </div>
            <span className="text-[10px]" style={{ color: textFaint }}>
              {s.label}
            </span>
            <span className="text-[10px] font-black" style={{ color: accent }}>
              +{s.pts}
            </span>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-xl animate-pulse"
              style={{ background: `${accent}06`, border: `1px solid ${border}` }}
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center py-16 rounded-2xl text-center"
          style={{ border: `1px solid ${border}`, background: `${accent}04` }}
        >
          <div
            className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
            style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}
          >
            <i className="ri-trophy-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-base font-bold mb-1" style={{ color: text }}>
            No activity yet this {period === "alltime" ? "period" : period}
          </p>
          <p className="text-sm" style={{ color: textMuted }}>
            Start handling signals and resolving tickets to appear on the leaderboard.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 podium */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {topThree.map((e) => (
                <div
                  key={e.userId}
                  className="flex flex-col items-center gap-2 p-4 rounded-2xl text-center"
                  style={{
                    border: `1px solid ${e.rank === 1 ? "#f59e0b40" : border}`,
                    background: e.rank === 1 ? "#f59e0b06" : cardBg,
                  }}
                >
                  <RankBadge rank={e.rank} />
                  {e.avatarUrl ? (
                    <img
                      src={e.avatarUrl}
                      alt="avatar"
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ background: `${accent}15` }}
                    >
                      <i className="ri-user-line text-sm" style={{ color: accent }} />
                    </div>
                  )}
                  <p className="text-xs font-bold truncate w-full" style={{ color: text }}>
                    {e.displayName ?? "Advocate"}
                  </p>
                  <p className="text-lg font-black" style={{ color: accent }}>
                    {e.total}
                    <span className="text-[10px] font-normal ml-0.5" style={{ color: textFaint }}>
                      pts
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Rest of leaderboard */}
          {rest.length > 0 && (
            <div className="flex flex-col gap-2">
              {rest.map((e) => (
                <div
                  key={e.userId}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl"
                  style={{
                    border: `1px solid ${e.userId === user?.id ? `${accent}30` : border}`,
                    background: e.userId === user?.id ? `${accent}06` : cardBg,
                  }}
                >
                  <span className="w-6 text-center text-xs font-black" style={{ color: textFaint }}>
                    {e.rank}
                  </span>
                  {e.avatarUrl ? (
                    <img
                      src={e.avatarUrl}
                      alt="avatar"
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: `${accent}12` }}
                    >
                      <i className="ri-user-line text-xs" style={{ color: accent }} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: text }}>
                      {e.displayName ?? "Advocate"}
                      {e.userId === user?.id && (
                        <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${accent}15`, color: accent }}>
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-[10px]" style={{ color: textFaint }}>
                      {e.outreachSent} outreach · {e.ticketsResolved} tickets · {e.specTasksDone} specs
                    </p>
                  </div>
                  <span className="text-sm font-black flex-shrink-0" style={{ color: accent }}>
                    {e.total}
                    <span className="text-[9px] font-normal ml-0.5" style={{ color: textFaint }}>
                      pts
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
