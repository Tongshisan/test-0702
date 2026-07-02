import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import ContributorDrawer from "./ContributorDrawer";

interface Contributor {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  email: string;
  score: number;
  questions: number;
  answers: number;
  builds: number;
  journalEntries: number;
  bestAnswers: number;
  badges: string[];
}

function ContributorBadge({ badge }: { badge: string }) {
  const map: Record<string, { icon: string; color: string; label: string }> = {
    helper: { icon: "ri-hand-heart-line", color: "#22c55e", label: "Top Helper" },
    builder: { icon: "ri-tools-line", color: "#f97316", label: "Builder" },
    expert: { icon: "ri-award-line", color: "#eab308", label: "Expert" },
    active: { icon: "ri-fire-line", color: "#f43f5e", label: "Active" },
    journalist: { icon: "ri-book-2-line", color: "#a78bfa", label: "Journalist" },
  };
  const b = map[badge];
  if (!b) return null;
  return (
    <span
      title={b.label}
      className="w-5 h-5 flex items-center justify-center rounded-full"
      style={{ backgroundColor: `${b.color}15` }}
    >
      <i className={`${b.icon} text-[9px]`} style={{ color: b.color }} />
    </span>
  );
}

function ScoreBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--color-border)" }}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-700"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Avatar({ name, url, size = 36 }: { name: string; url: string | null; size?: number }) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const colors = ["#f97316", "#22c55e", "#eab308", "#f43f5e", "#a78bfa", "#38bdf8"];
  const color = colors[name.charCodeAt(0) % colors.length];

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className="rounded-full object-cover flex-shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="rounded-full flex items-center justify-center flex-shrink-0 font-bold text-white"
      style={{ width: size, height: size, backgroundColor: `${color}25`, border: `1.5px solid ${color}40`, fontSize: size * 0.35 }}
    >
      {initials}
    </div>
  );
}

export default function TopContributors() {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedContributor, setSelectedContributor] = useState<Contributor | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const [questionsRes, answersRes, buildsRes, journalRes, profilesRes] = await Promise.all([
          supabase.from("community_questions").select("user_id").not("user_id", "is", null),
          supabase.from("community_answers").select("user_id, is_best_answer").not("user_id", "is", null),
          supabase.from("community_rigs").select("user_id").not("user_id", "is", null),
          supabase.from("build_journal_entries").select("user_id").not("user_id", "is", null),
          supabase.from("profiles").select("id, display_name, avatar_url, email"),
        ]);

        const profileMap = new Map<string, { display_name: string; avatar_url: string | null; email: string }>();
        (profilesRes.data ?? []).forEach((p) => {
          profileMap.set(p.id, { display_name: p.display_name, avatar_url: p.avatar_url, email: p.email });
        });

        const scoreMap = new Map<string, Contributor>();

        const ensure = (uid: string) => {
          if (!scoreMap.has(uid)) {
            const profile = profileMap.get(uid);
            scoreMap.set(uid, {
              userId: uid,
              displayName: profile?.display_name ?? "Anonymous",
              avatarUrl: profile?.avatar_url ?? null,
              email: profile?.email ?? "",
              score: 0,
              questions: 0,
              answers: 0,
              builds: 0,
              journalEntries: 0,
              bestAnswers: 0,
              badges: [],
            });
          }
          return scoreMap.get(uid)!;
        };

        (questionsRes.data ?? []).forEach(({ user_id }) => {
          const c = ensure(user_id);
          c.questions += 1;
          c.score += 3;
        });

        (answersRes.data ?? []).forEach(({ user_id, is_best_answer }) => {
          const c = ensure(user_id);
          c.answers += 1;
          c.score += 5;
          if (is_best_answer) {
            c.bestAnswers += 1;
            c.score += 10;
          }
        });

        (buildsRes.data ?? []).forEach(({ user_id }) => {
          const c = ensure(user_id);
          c.builds += 1;
          c.score += 8;
        });

        (journalRes.data ?? []).forEach(({ user_id }) => {
          const c = ensure(user_id);
          c.journalEntries += 1;
          c.score += 2;
        });

        // Assign badges
        scoreMap.forEach((c) => {
          if (c.answers >= 5) c.badges.push("helper");
          if (c.builds >= 2) c.badges.push("builder");
          if (c.bestAnswers >= 3) c.badges.push("expert");
          if (c.score >= 50) c.badges.push("active");
          if (c.journalEntries >= 5) c.badges.push("journalist");
        });

        const sorted = Array.from(scoreMap.values())
          .sort((a, b) => b.score - a.score)
          .slice(0, 10);

        setContributors(sorted);
      } finally {
        setLoading(false);
      }
    };

    fetch();
  }, []);

  const maxScore = contributors[0]?.score ?? 1;
  const rankColors = ["#eab308", "#94a3b8", "#cd7c3a"];

  return (
    <>
      <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}` }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]">
              <i className="ri-trophy-line text-sm text-[var(--color-warning)]" />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: text }}>Top Contributors</p>
              <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Click any row to view full profile</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[9px]" style={{ color: textFaint }}>
            <span className="flex items-center gap-1"><i className="ri-question-answer-line" />Q&amp;A</span>
            <span className="flex items-center gap-1"><i className="ri-tools-line" />Builds</span>
            <span className="flex items-center gap-1"><i className="ri-book-2-line" />Journal</span>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
          </div>
        ) : contributors.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <i className="ri-user-line text-2xl" style={{ color: textFaint }} />
            <p className="text-xs" style={{ color: textFaint }}>No contributor data yet</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: border }}>
            {contributors.map((c, i) => (
              <button
                key={c.userId}
                onClick={() => setSelectedContributor(c)}
                className="w-full flex items-center gap-3 px-5 py-3 transition-colors cursor-pointer text-left group"
                style={{ background: "transparent" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = sidebarBg; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
              >
                <div className="w-6 flex-shrink-0 text-center">
                  {i < 3 ? (
                    <i className="ri-medal-line text-sm" style={{ color: rankColors[i] }} />
                  ) : (
                    <span className="text-[11px] font-bold" style={{ color: textFaint }}>{i + 1}</span>
                  )}
                </div>
                <Avatar name={c.displayName} url={c.avatarUrl} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold truncate transition-colors" style={{ color: text }}>{c.displayName}</span>
                    {c.badges.slice(0, 3).map((b) => (
                      <ContributorBadge key={b} badge={b} />
                    ))}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[9px]" style={{ color: textFaint }}>{c.questions}Q · {c.answers}A · {c.builds}B · {c.journalEntries}J</span>
                    {c.bestAnswers > 0 && (
                      <span className="text-[9px] text-[var(--color-success)] font-semibold">{c.bestAnswers} best</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 w-28 flex-shrink-0">
                  <ScoreBar value={c.score} max={maxScore} />
                  <span className="text-[11px] font-black w-8 text-right" style={{ color: textMuted }}>{c.score}</span>
                </div>
                <i className="ri-arrow-right-s-line text-xs flex-shrink-0 transition-colors" style={{ color: textFaint }} />
              </button>
            ))}
          </div>
        )}

        <div className="px-5 py-3 flex items-center gap-4 text-[9px]" style={{ borderTop: `1px solid ${border}`, color: textFaint }}>
          <span>Scoring: Q asked +3 · Answer +5 · Best answer +10 · Build shared +8 · Journal entry +2</span>
        </div>
      </div>

      <ContributorDrawer
        contributor={selectedContributor}
        onClose={() => setSelectedContributor(null)}
      />
    </>
  );
}
