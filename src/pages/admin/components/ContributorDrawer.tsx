import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface ContributorActivity {
  questions: { id: string; title: string; created_at: string; answer_count: number; upvotes: number }[];
  answers: { id: string; body: string; created_at: string; is_best_answer: boolean; upvotes: number }[];
  builds: { id: string; system_type: string; total_cost_aud: number | null; published_at: string; upvotes: number }[];
  journalEntries: { id: string; title: string; entry_type: string; created_at: string }[];
}

interface ContributorProfile {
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

interface Props {
  contributor: ContributorProfile | null;
  onClose: () => void;
}

const BADGE_MAP: Record<string, { icon: string; color: string; label: string; desc: string }> = {
  helper: { icon: "ri-hand-heart-line", color: "#22c55e", label: "Top Helper", desc: "Answered 5+ community questions" },
  builder: { icon: "ri-tools-line", color: "#f97316", label: "Builder", desc: "Shared 2+ community builds" },
  expert: { icon: "ri-award-line", color: "#eab308", label: "Expert", desc: "Earned 3+ best answer marks" },
  active: { icon: "ri-fire-line", color: "#f43f5e", label: "Active", desc: "Engagement score over 50 pts" },
  journalist: { icon: "ri-book-2-line", color: "#a78bfa", label: "Journalist", desc: "Written 5+ journal entries" },
};

function Avatar({ name, url, size = 48 }: { name: string; url: string | null; size?: number }) {
  const initials = name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const colors = ["#f97316", "#22c55e", "#eab308", "#f43f5e", "#a78bfa", "#38bdf8"];
  const color = colors[name.charCodeAt(0) % colors.length];
  if (url) {
    return <img src={url} alt={name} className="rounded-full object-cover flex-shrink-0" style={{ width: size, height: size }} loading="lazy" />;
  }
  return (
    <div className="rounded-full flex items-center justify-center flex-shrink-0 font-bold text-white"
      style={{ width: size, height: size, backgroundColor: `${color}25`, border: `2px solid ${color}40`, fontSize: size * 0.35 }}>
      {initials}
    </div>
  );
}

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

export default function ContributorDrawer({ contributor, onClose }: Props) {
  const [activity, setActivity] = useState<ContributorActivity | null>(null);
  const [loading, setLoading] = useState(false);
  const [recognitionSent, setRecognitionSent] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "questions" | "answers" | "builds" | "journal">("overview");

  useEffect(() => {
    if (!contributor) return;
    setActivity(null);
    setLoading(true);
    setActiveTab("overview");
    setRecognitionSent(false);

    Promise.all([
      supabase.from("community_questions").select("id, title, created_at, answer_count, upvotes")
        .eq("user_id", contributor.userId).order("created_at", { ascending: false }).limit(10),
      supabase.from("community_answers").select("id, body, created_at, is_best_answer, upvotes")
        .eq("user_id", contributor.userId).order("created_at", { ascending: false }).limit(10),
      supabase.from("community_rigs").select("id, system_type, total_cost_aud, published_at, upvotes")
        .eq("user_id", contributor.userId).order("published_at", { ascending: false }).limit(10),
      supabase.from("build_journal_entries").select("id, title, entry_type, created_at")
        .eq("user_id", contributor.userId).order("created_at", { ascending: false }).limit(10),
    ]).then(([q, a, b, j]) => {
      setActivity({
        questions: (q.data ?? []) as ContributorActivity["questions"],
        answers: (a.data ?? []) as ContributorActivity["answers"],
        builds: (b.data ?? []) as ContributorActivity["builds"],
        journalEntries: (j.data ?? []) as ContributorActivity["journalEntries"],
      });
      setLoading(false);
    });
  }, [contributor?.userId]);

  if (!contributor) return null;

  const tabs = [
    { id: "overview" as const, label: "Overview", icon: "ri-user-line" },
    { id: "questions" as const, label: `Q&A (${contributor.questions})`, icon: "ri-question-answer-line" },
    { id: "answers" as const, label: `Answers (${contributor.answers})`, icon: "ri-chat-3-line" },
    { id: "builds" as const, label: `Builds (${contributor.builds})`, icon: "ri-tools-line" },
    { id: "journal" as const, label: `Journal (${contributor.journalEntries})`, icon: "ri-book-2-line" },
  ];

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 bottom-0 z-[201] w-full max-w-md bg-[var(--color-card)] border-l border-[var(--color-border)] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)] flex-shrink-0">
          <p className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Contributor Profile</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 transition-colors cursor-pointer">
            <i className="ri-close-line text-white/50" />
          </button>
        </div>

        {/* Profile hero */}
        <div className="px-5 py-5 border-b border-white/6 flex-shrink-0">
          <div className="flex items-start gap-4">
            <Avatar name={contributor.displayName} url={contributor.avatarUrl} size={52} />
            <div className="flex-1 min-w-0">
              <p className="text-base font-bold text-white truncate">{contributor.displayName}</p>
              <p className="text-xs text-white/30 truncate">{contributor.email}</p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {contributor.badges.map((b) => {
                  const bd = BADGE_MAP[b];
                  if (!bd) return null;
                  return (
                    <span key={b} title={bd.desc}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold"
                      style={{ backgroundColor: `${bd.color}15`, color: bd.color, border: `1px solid ${bd.color}30` }}>
                      <i className={`${bd.icon} text-[9px]`} />
                      {bd.label}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-2xl font-black text-white">{contributor.score}</p>
              <p className="text-[9px] text-white/25">pts</p>
            </div>
          </div>

          {/* Score breakdown pills */}
          <div className="grid grid-cols-4 gap-2 mt-4">
            {[
              { label: "Questions", value: contributor.questions, icon: "ri-question-line", color: "#38bdf8" },
              { label: "Answers", value: contributor.answers, icon: "ri-chat-3-line", color: "#22c55e" },
              { label: "Builds", value: contributor.builds, icon: "ri-tools-line", color: "#f97316" },
              { label: "Journal", value: contributor.journalEntries, icon: "ri-book-2-line", color: "#a78bfa" },
            ].map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
                <div className="w-5 h-5 flex items-center justify-center">
                  <i className={`${s.icon} text-xs`} style={{ color: s.color }} />
                </div>
                <p className="text-sm font-black text-white">{s.value}</p>
                <p className="text-[8px] text-white/25">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Recognition button */}
          {!recognitionSent ? (
            <button
              onClick={() => setRecognitionSent(true)}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] transition-all cursor-pointer whitespace-nowrap"
            >
              <i className="ri-trophy-line text-xs" />
              Send Recognition Message
            </button>
          ) : (
            <div className="mt-3 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)]">
              <i className="ri-check-line text-xs" />
              Recognition noted — feature coming soon
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 py-2 border-b border-white/6 flex-shrink-0 overflow-x-auto">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === t.id ? "bg-white/10 text-white" : "text-white/30 hover:text-[var(--color-ink-muted)]"
              }`}>
              <i className={`${t.icon} text-[10px]`} />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <i className="ri-loader-4-line text-xl text-[var(--color-ink-faint)] animate-spin" />
            </div>
          ) : !activity ? null : (
            <>
              {activeTab === "overview" && (
                <div className="flex flex-col gap-4">
                  <div>
                    <p className="text-[9px] font-bold text-[var(--color-ink-faint)] uppercase tracking-widest mb-2">Badges Earned</p>
                    <div className="flex flex-col gap-2">
                      {contributor.badges.length === 0 && (
                        <p className="text-xs text-white/25">No badges yet</p>
                      )}
                      {contributor.badges.map((b) => {
                        const bd = BADGE_MAP[b];
                        if (!bd) return null;
                        return (
                          <div key={b} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
                            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${bd.color}15` }}>
                              <i className={`${bd.icon} text-sm`} style={{ color: bd.color }} />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white">{bd.label}</p>
                              <p className="text-[10px] text-white/30">{bd.desc}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-[var(--color-ink-faint)] uppercase tracking-widest mb-2">Recent Activity</p>
                    <div className="flex flex-col gap-1.5">
                      {[
                        ...activity.questions.slice(0, 2).map((q) => ({ type: "question", text: q.title, date: q.created_at, icon: "ri-question-line", color: "#38bdf8" })),
                        ...activity.answers.slice(0, 2).map((a) => ({ type: "answer", text: a.body.slice(0, 60) + "...", date: a.created_at, icon: "ri-chat-3-line", color: "#22c55e" })),
                        ...activity.builds.slice(0, 1).map((b) => ({ type: "build", text: `${b.system_type} build shared`, date: b.published_at, icon: "ri-tools-line", color: "#f97316" })),
                      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6).map((item, i) => (
                        <div key={i} className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-white/2">
                          <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ backgroundColor: `${item.color}15` }}>
                            <i className={`${item.icon} text-[9px]`} style={{ color: item.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] text-[var(--color-ink)] truncate">{item.text}</p>
                            <p className="text-[9px] text-white/25">{daysSince(item.date)}d ago</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "questions" && (
                <div className="flex flex-col gap-2">
                  {activity.questions.length === 0 && <p className="text-xs text-white/25 py-4 text-center">No questions yet</p>}
                  {activity.questions.map((q) => (
                    <div key={q.id} className="px-3 py-3 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
                      <p className="text-xs font-semibold text-white mb-1 leading-snug">{q.title}</p>
                      <div className="flex items-center gap-3 text-[9px] text-white/25">
                        <span>{daysSince(q.created_at)}d ago</span>
                        <span>{q.answer_count} answers</span>
                        <span>{q.upvotes} upvotes</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "answers" && (
                <div className="flex flex-col gap-2">
                  {activity.answers.length === 0 && <p className="text-xs text-white/25 py-4 text-center">No answers yet</p>}
                  {activity.answers.map((a) => (
                    <div key={a.id} className="px-3 py-3 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
                      <div className="flex items-center gap-2 mb-1">
                        {a.is_best_answer && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]">Best Answer</span>
                        )}
                        <span className="text-[9px] text-white/25">{daysSince(a.created_at)}d ago · {a.upvotes} upvotes</span>
                      </div>
                      <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed line-clamp-3">{a.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "builds" && (
                <div className="flex flex-col gap-2">
                  {activity.builds.length === 0 && <p className="text-xs text-white/25 py-4 text-center">No builds shared yet</p>}
                  {activity.builds.map((b) => (
                    <div key={b.id} className="px-3 py-3 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
                      <p className="text-xs font-semibold text-white capitalize mb-1">{b.system_type} Build</p>
                      <div className="flex items-center gap-3 text-[9px] text-white/25">
                        <span>{daysSince(b.published_at)}d ago</span>
                        {b.total_cost_aud && <span>${b.total_cost_aud.toLocaleString()} AUD</span>}
                        <span>{b.upvotes} upvotes</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "journal" && (
                <div className="flex flex-col gap-2">
                  {activity.journalEntries.length === 0 && <p className="text-xs text-white/25 py-4 text-center">No journal entries yet</p>}
                  {activity.journalEntries.map((j) => (
                    <div key={j.id} className="px-3 py-3 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
                      <p className="text-xs font-semibold text-white mb-1">{j.title}</p>
                      <div className="flex items-center gap-3 text-[9px] text-white/25">
                        <span className="capitalize">{j.entry_type}</span>
                        <span>{daysSince(j.created_at)}d ago</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
