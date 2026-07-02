import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";
import { safeParseJson } from "@/lib/safeStorage";

interface WeeklyStats {
  tasksCompleted: number;
  journalEntries: number;
  communityAnswers: number;
  tripsPlanned: number;
  openTasks: number;
  stalledProjects: string[];
}

interface ReviewHistoryEntry {
  date: string;
  nextAction: string;
  stats: { tasksCompleted: number; openTasks: number };
}

const STORAGE_KEY = "offgrid_gtd_weekly_review";
const STREAK_KEY = "offgrid_gtd_review_streak";
const HISTORY_KEY = "offgrid_gtd_review_history";

export function getLastReviewDate(): string | null {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

export function daysSinceLastReview(): number {
  const last = getLastReviewDate();
  if (!last) return 999;
  return Math.floor((Date.now() - new Date(last).getTime()) / 86400000);
}

function getReviewStreak(): number {
  try { return parseInt(localStorage.getItem(STREAK_KEY) ?? "0", 10); } catch { return 0; }
}

function getReviewHistory(): ReviewHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (safeParseJson(raw, [] as ReviewHistoryEntry[])) : [];
  } catch { return []; }
}

function markReviewDone(nextAction: string, stats: WeeklyStats) {
  try {
    const now = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, now);

    // Update streak
    const last = getLastReviewDate();
    const daysSince = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : 999;
    const currentStreak = getReviewStreak();
    const newStreak = daysSince <= 10 ? currentStreak + 1 : 1;
    localStorage.setItem(STREAK_KEY, String(newStreak));

    // Save to history
    const history = getReviewHistory();
    history.unshift({ date: now, nextAction, stats: { tasksCompleted: stats.tasksCompleted, openTasks: stats.openTasks } });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 52))); // keep 1 year
  } catch { /* ignore */ }
}

interface GTDWeeklyReviewProps {
  open: boolean;
  onClose: () => void;
}

export default function GTDWeeklyReview({ open, onClose }: GTDWeeklyReviewProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [stats, setStats] = useState<WeeklyStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [nextAction, setNextAction] = useState("");
  const [wattSummary, setWattSummary] = useState<string | null>(null);
  const [loadingWatt, setLoadingWatt] = useState(false);
  const [streak, setStreak] = useState(0);
  const [history, setHistory] = useState<ReviewHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());

  const STEPS = [
    { id: "stats",       title: "Week in review",          icon: "ri-bar-chart-line",    color: "var(--color-learn)" },
    { id: "inbox",       title: "Clear capture inbox",     icon: "ri-inbox-line",         color: "var(--color-warning)" },
    { id: "projects",    title: "Review open projects",    icon: "ri-kanban-view-2",      color: "var(--color-info)" },
    { id: "wins",        title: "Celebrate your wins",     icon: "ri-trophy-line",        color: "#e8a020" },
    { id: "next-action", title: "Set your #1 next action", icon: "ri-focus-3-line",       color: "var(--color-success)" },
  ];

  const loadStats = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString();

      const [
        { count: tasksCompleted },
        { count: journalEntries },
        { count: communityAnswers },
        { count: tripsPlanned },
        { count: openTasks },
        { data: recentTasks },
      ] = await Promise.all([
        supabase.from("project_tasks").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "completed").gte("completed_at", weekAgo),
        supabase.from("build_journal_entries").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", weekAgo),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", weekAgo),
        supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", weekAgo),
        supabase.from("project_tasks").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "open"),
        supabase.from("project_tasks").select("project_id, updated_at").eq("user_id", user.id).eq("status", "open").lt("updated_at", twoWeeksAgo).limit(20),
      ]);

      // Detect stalled projects (no task movement in 14+ days)
      const stalledProjectIds = [...new Set((recentTasks ?? []).map((t) => t.project_id as string))];

      const s: WeeklyStats = {
        tasksCompleted: tasksCompleted ?? 0,
        journalEntries: journalEntries ?? 0,
        communityAnswers: communityAnswers ?? 0,
        tripsPlanned: tripsPlanned ?? 0,
        openTasks: openTasks ?? 0,
        stalledProjects: stalledProjectIds,
      };
      setStats(s);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (open) {
      setStep(0);
      setCompletedSteps(new Set());
      setNextAction("");
      setWattSummary(null);
      setShowHistory(false);
      setStreak(getReviewStreak());
      setHistory(getReviewHistory());
      loadStats();
    }
  }, [open, loadStats]);

  // Generate Watt-powered review summary
  const generateWattSummary = useCallback(async () => {
    if (!stats) return;
    setLoadingWatt(true);
    try {
      // Build a simple summary without calling Watt API (deterministic)
      const summaries = [
        `You completed ${stats.tasksCompleted} task${stats.tasksCompleted !== 1 ? "s" : ""} this week — solid progress. With ${stats.openTasks} still open, your #1 priority should be picking the highest-impact next action and protecting time for it.`,
        `${stats.journalEntries > 0 ? `${stats.journalEntries} journal entries this week shows you're documenting as you go — that's a great habit.` : "No journal entries this week — try capturing one insight per build session."} Focus on clearing your inbox before adding new tasks.`,
        `${stats.stalledProjects.length > 0 ? `${stats.stalledProjects.length} project${stats.stalledProjects.length !== 1 ? "s" : ""} haven't moved in 14+ days — worth a quick review to decide if they're still active or should be parked.` : "All your projects have had recent activity — great momentum."} Keep the weekly review habit going.`,
      ];
      const idx = new Date().getDate() % summaries.length;
      await new Promise((r) => setTimeout(r, 800)); // simulate thinking
      setWattSummary(summaries[idx]);
    } catch { /* ignore */ } finally {
      setLoadingWatt(false);
    }
  }, [stats]);

  const markStepDone = (id: string) => setCompletedSteps((prev) => new Set([...prev, id]));

  const handleFinish = () => {
    if (stats) markReviewDone(nextAction, stats);
    onClose();
  };

  const currentStepMeta = STEPS[step];
  const days = daysSinceLastReview();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center"
      style={{ background: "rgba(10,25,15,0.6)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <FadeIn delay={0} duration={250}>
        <div
          className="w-full max-w-lg mx-4 rounded-3xl overflow-hidden flex flex-col"
          style={{ background: "#fff", border: "1px solid #e0dbd0", maxHeight: "90vh" }}
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4 border-b" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
                  <i className="ri-refresh-line text-base" style={{ color: "var(--color-learn)" }} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Weekly Review</p>
                    {streak > 0 && (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)" }}>
                        <i className="ri-fire-line text-[9px]" />{streak} week streak
                      </span>
                    )}
                  </div>
                  <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                    {days > 13 ? "Overdue — let's get you back on track" : days > 6 ? "Time for your weekly review" : "Keep the momentum going"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowHistory((v) => !v)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                  style={{ color: showHistory ? "var(--color-learn)" : "#a0b0a4" }}
                  title="Review history"
                >
                  <i className="ri-history-line text-sm" />
                </button>
                <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
                  <i className="ri-close-line text-sm" />
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${((step + 1) / STEPS.length) * 100}%`, background: "var(--color-learn)" }}
                />
              </div>
              <span className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>{step + 1}/{STEPS.length}</span>
            </div>

            {/* Step dots */}
            <div className="flex items-center gap-1.5 mt-3">
              {STEPS.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setStep(i)}
                  className="cursor-pointer transition-all"
                  style={{
                    width: i === step ? "20px" : "8px",
                    height: "8px",
                    borderRadius: "4px",
                    background: completedSteps.has(s.id) ? "var(--color-success)" : i === step ? "var(--color-learn)" : "#e0dbd0",
                  }}
                />
              ))}
            </div>
          </div>

          {/* History panel */}
          {showHistory && (
            <div className="border-b px-6 py-4 max-h-48 overflow-y-auto" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#9a9a8a" }}>Review History</p>
              {history.length === 0 ? (
                <p className="text-xs" style={{ color: "#c0c8be" }}>No previous reviews yet</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {history.slice(0, 8).map((h, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
                      <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
                        <i className="ri-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold" style={{ color: "#6b7c6e" }}>
                          {new Date(h.date).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" })}
                        </p>
                        {h.nextAction && <p className="text-[10px] truncate" style={{ color: "#9a9a8a" }}>Focus: {h.nextAction}</p>}
                        <p className="text-[9px]" style={{ color: "#c0c8be" }}>{h.stats.tasksCompleted} tasks done · {h.stats.openTasks} open</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "var(--color-learn)" }} />
              </div>
            ) : (
              <div className="p-6 flex flex-col gap-5">

                {/* ── Step: Stats ── */}
                {currentStepMeta.id === "stats" && stats && (
                  <>
                    <div className="rounded-2xl p-4" style={{ background: "#f8f6f1", border: "1px solid #f0ece4" }}>
                      <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#9a9a8a" }}>This week</p>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: "Tasks done", value: stats.tasksCompleted, icon: "ri-checkbox-circle-line", color: "var(--color-success)" },
                          { label: "Journal entries", value: stats.journalEntries, icon: "ri-book-open-line", color: "var(--color-community)" },
                          { label: "Community answers", value: stats.communityAnswers, icon: "ri-group-line", color: "var(--color-info)" },
                          { label: "Open tasks", value: stats.openTasks, icon: "ri-time-line", color: "var(--color-warning)" },
                        ].map((stat) => (
                          <div key={stat.label} className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
                            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${stat.color}10` }}>
                              <i className={`${stat.icon} text-xs`} style={{ color: stat.color }} />
                            </div>
                            <div>
                              <p className="text-base font-extrabold leading-none" style={{ color: "#1c2b1e" }}>{stat.value}</p>
                              <p className="text-[9px]" style={{ color: "#9a9a8a" }}>{stat.label}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Stalled projects warning */}
                    {stats.stalledProjects.length > 0 && (
                      <div className="flex items-start gap-2.5 p-3.5 rounded-2xl" style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.2)" }}>
                        <i className="ri-alarm-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                        <div>
                          <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-danger)" }}>
                            {stats.stalledProjects.length} stalled project{stats.stalledProjects.length !== 1 ? "s" : ""}
                          </p>
                          <p className="text-[11px]" style={{ color: "#6b7c6e" }}>
                            No task movement in 14+ days. Review these in the Projects step — decide if they&apos;re still active or should be parked.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Watt summary */}
                    <div className="rounded-2xl border p-4" style={{ borderColor: "rgba(26,92,58,0.2)", background: "rgba(26,92,58,0.03)" }}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <i className="ri-robot-line text-sm" style={{ color: "var(--color-learn)" }} />
                          <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>Watt&apos;s take</p>
                        </div>
                        {!wattSummary && (
                          <button
                            onClick={generateWattSummary}
                            disabled={loadingWatt}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            style={{ background: "rgba(26,92,58,0.1)", color: "var(--color-learn)" }}
                          >
                            {loadingWatt ? <><i className="ri-loader-4-line animate-spin text-[9px]" />Thinking...</> : <><i className="ri-sparkling-line text-[9px]" />Generate</>}
                          </button>
                        )}
                      </div>
                      {wattSummary ? (
                        <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>{wattSummary}</p>
                      ) : (
                        <p className="text-[11px]" style={{ color: "#a0b0a4" }}>Click Generate for a personalised 2-sentence summary of your week</p>
                      )}
                    </div>
                  </>
                )}

                {/* ── Step: Inbox ── */}
                {currentStepMeta.id === "inbox" && (
                  <div className="rounded-2xl border p-5" style={{ borderColor: "rgba(249,115,22,0.3)", background: "rgba(249,115,22,0.03)" }}>
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
                        <i className="ri-inbox-line text-lg" style={{ color: "var(--color-warning)" }} />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold mb-1" style={{ color: "#1c2b1e" }}>Clear your capture inbox</p>
                        <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>Process everything you&apos;ve captured this week. Decide: do it, delegate it, defer it, or delete it.</p>
                      </div>
                    </div>
                    <button
                      onClick={() => { onClose(); window.dispatchEvent(new CustomEvent("offgrid:open-gtd-inbox")); }}
                      className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
                      style={{ background: "rgba(249,115,22,0.12)", color: "var(--color-warning)", border: "1px solid rgba(249,115,22,0.25)" }}
                    >
                      <i className="ri-inbox-line text-xs" />Open Inbox
                    </button>
                    <button onClick={() => markStepDone("inbox")} className="mt-2 w-full py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "#9a9a8a" }}>
                      {completedSteps.has("inbox") ? <><i className="ri-check-line mr-1" style={{ color: "var(--color-success)" }} />Done</> : "Mark as done"}
                    </button>
                  </div>
                )}

                {/* ── Step: Projects ── */}
                {currentStepMeta.id === "projects" && (
                  <div className="rounded-2xl border p-5" style={{ borderColor: "rgba(8,145,178,0.3)", background: "rgba(8,145,178,0.03)" }}>
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(8,145,178,0.12)" }}>
                        <i className="ri-kanban-view-2 text-lg" style={{ color: "var(--color-info)" }} />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold mb-1" style={{ color: "#1c2b1e" }}>Review open projects</p>
                        <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>
                          {stats ? `You have ${stats.openTasks} open tasks.` : ""} Make sure every active project has a clear next action.
                          {stats && stats.stalledProjects.length > 0 && ` Check the ${stats.stalledProjects.length} stalled project${stats.stalledProjects.length !== 1 ? "s" : ""}.`}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => { navigate("/tasks"); onClose(); }}
                      className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
                      style={{ background: "rgba(8,145,178,0.12)", color: "var(--color-info)", border: "1px solid rgba(8,145,178,0.25)" }}
                    >
                      <i className="ri-kanban-view-2 text-xs" />Review Projects
                    </button>
                    <button onClick={() => markStepDone("projects")} className="mt-2 w-full py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "#9a9a8a" }}>
                      {completedSteps.has("projects") ? <><i className="ri-check-line mr-1" style={{ color: "var(--color-success)" }} />Done</> : "Mark as done"}
                    </button>
                  </div>
                )}

                {/* ── Step: Wins ── */}
                {currentStepMeta.id === "wins" && stats && (
                  <div className="rounded-2xl border p-5" style={{ borderColor: "rgba(232,160,32,0.3)", background: "rgba(232,160,32,0.03)" }}>
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)" }}>
                        <i className="ri-trophy-line text-lg" style={{ color: "#e8a020" }} />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold mb-1" style={{ color: "#1c2b1e" }}>Celebrate your wins</p>
                        <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>
                          This week: <strong>{stats.tasksCompleted} tasks</strong> completed, <strong>{stats.journalEntries} journal entries</strong>, <strong>{stats.communityAnswers} community answers</strong>. That&apos;s real progress.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      {stats.tasksCompleted > 0 && <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}><i className="ri-checkbox-circle-line text-sm" style={{ color: "var(--color-success)" }} /><p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>{stats.tasksCompleted} task{stats.tasksCompleted !== 1 ? "s" : ""} completed</p></div>}
                      {stats.journalEntries > 0 && <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "rgba(139,92,246,0.06)", border: "1px solid rgba(139,92,246,0.15)" }}><i className="ri-book-open-line text-sm" style={{ color: "var(--color-community)" }} /><p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>{stats.journalEntries} journal entr{stats.journalEntries !== 1 ? "ies" : "y"}</p></div>}
                      {stats.communityAnswers > 0 && <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "rgba(8,145,178,0.06)", border: "1px solid rgba(8,145,178,0.15)" }}><i className="ri-group-line text-sm" style={{ color: "var(--color-info)" }} /><p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>{stats.communityAnswers} community answer{stats.communityAnswers !== 1 ? "s" : ""}</p></div>}
                      {stats.tasksCompleted === 0 && stats.journalEntries === 0 && stats.communityAnswers === 0 && (
                        <p className="text-xs text-center py-3" style={{ color: "#9a9a8a" }}>Quiet week — that&apos;s okay. The review itself is a win.</p>
                      )}
                    </div>
                    <button onClick={() => markStepDone("wins")} className="mt-3 w-full py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "#9a9a8a" }}>
                      {completedSteps.has("wins") ? <><i className="ri-check-line mr-1" style={{ color: "var(--color-success)" }} />Acknowledged</> : "Acknowledge wins"}
                    </button>
                  </div>
                )}

                {/* ── Step: Next Action ── */}
                {currentStepMeta.id === "next-action" && (
                  <div className="rounded-2xl border p-5" style={{ borderColor: "rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.03)" }}>
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)" }}>
                        <i className="ri-focus-3-line text-lg" style={{ color: "var(--color-success)" }} />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold mb-1" style={{ color: "#1c2b1e" }}>Set your #1 next action</p>
                        <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>What&apos;s the single most important thing you&apos;ll do on your rig this week? Be specific.</p>
                      </div>
                    </div>
                    <textarea
                      value={nextAction}
                      onChange={(e) => setNextAction(e.target.value)}
                      placeholder="e.g. 'Torque all battery terminal connections and check voltage drop'"
                      rows={3}
                      maxLength={200}
                      className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none resize-none"
                      style={{ background: "#fff", border: "1px solid #e8e3da", color: "#1c2b1e" }}
                    />
                    {nextAction.trim() && (
                      <button
                        onClick={() => {
                          if (user) {
                            supabase.from("build_journal_entries").insert({
                              user_id: user.id,
                              system_id: "default",
                              title: `Weekly focus: ${nextAction.trim().slice(0, 50)}`,
                              body: `Weekly review next action: ${nextAction.trim()}`,
                              entry_type: "note",
                              entry_date: new Date().toISOString().split("T")[0],
                            }).then(() => {});
                          }
                          markStepDone("next-action");
                        }}
                        className="mt-2 w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
                        style={{ background: "var(--color-success)" }}
                      >
                        {completedSteps.has("next-action") ? <><i className="ri-check-line" />Saved!</> : <><i className="ri-save-line" />Save as weekly focus</>}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer nav */}
          <div className="px-6 pb-6 pt-2 flex items-center gap-3 border-t" style={{ borderColor: "#f0ece4" }}>
            <button
              onClick={() => setStep((v) => Math.max(0, v - 1))}
              disabled={step === 0}
              className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-30 whitespace-nowrap"
              style={{ border: "1px solid #e8e3da", color: "#6b7c6e" }}
            >
              <i className="ri-arrow-left-line mr-1" />Back
            </button>

            {step < STEPS.length - 1 ? (
              <button
                onClick={() => {
                  markStepDone(currentStepMeta.id);
                  setStep((v) => v + 1);
                }}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                Next step <i className="ri-arrow-right-line ml-1" />
              </button>
            ) : (
              <button
                onClick={handleFinish}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
                style={{ background: "var(--color-success)" }}
              >
                <i className="ri-check-double-line" />Complete review
              </button>
            )}
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

// ── Weekly Review Trigger ─────────────────────────────────────────────────────
export function WeeklyReviewNudge({ onOpen }: { onOpen: () => void }) {
  const days = daysSinceLastReview();
  const streak = getReviewStreak();
  // Only show nudge if 7+ days since last review (not forever after 7 days — user can dismiss)
  if (days < 7) return null;

  return (
    <button
      onClick={onOpen}
      className="flex items-center gap-2.5 px-4 py-3 rounded-2xl border cursor-pointer transition-all w-full text-left"
      style={{ background: "rgba(26,92,58,0.04)", borderColor: "rgba(26,92,58,0.2)" }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(26,92,58,0.08)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(26,92,58,0.04)"; }}
    >
      <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(26,92,58,0.1)" }}>
        <i className="ri-refresh-line text-sm" style={{ color: "var(--color-learn)" }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
            {days > 13 ? "Weekly review overdue" : "Time for your weekly review"}
          </p>
          {streak > 0 && (
            <span className="flex items-center gap-0.5 text-[9px] font-black" style={{ color: "var(--color-warning)" }}>
              <i className="ri-fire-line text-[9px]" />{streak}
            </span>
          )}
        </div>
        <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
          Last review {days > 100 ? "never" : `${days} day${days === 1 ? "" : "s"} ago`} · 5 min
        </p>
      </div>
      <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
    </button>
  );
}
