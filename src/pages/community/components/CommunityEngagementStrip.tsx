/**
 * CommunityEngagementStrip
 *
 * Shown at the top of the community feed.
 * – Rotating daily question to prompt discussion
 * – "Helped X people this week" stat
 * – Trending badge counts
 */

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  questions: Array<{
    id: string;
    title: string;
    answer_count: number;
    upvotes: number;
    status: string;
    created_at: string;
    tags: string[];
  }>;
  onAskQuestion: () => void;
  onSelectQuestion: (id: string) => void;
}

const DAILY_PROMPTS = [
  "What's one thing you wish you knew before buying your battery?",
  "What's the most underrated component in your build?",
  "What's your fridge draw at cruise and how do you manage it?",
  "How did you find your first off-grid location?",
  "What cable-sizing mistake did you make and how did you fix it?",
  "Victron, Redarc, or Renogy — what are you running and why?",
  "What's the one upgrade that made the biggest difference to your setup?",
  "LiFePO4 vs AGM — which did you go with and do you regret it?",
];

function getDailyPrompt(): string {
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  return DAILY_PROMPTS[dayIndex % DAILY_PROMPTS.length];
}

export default function CommunityEngagementStrip({ questions, onAskQuestion, onSelectQuestion }: Props) {
  const { user } = useAuth();
  const [promptDismissed, setPromptDismissed] = useState(false);

  const dailyPrompt = useMemo(() => getDailyPrompt(), []);

  // Check if the daily prompt was already dismissed today
  useEffect(() => {
    try {
      const dismissed = localStorage.getItem("offgrid_daily_prompt_dismissed");
      if (dismissed) {
        const dismissedDay = Math.floor(parseInt(dismissed, 10) / (1000 * 60 * 60 * 24));
        const today = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
        if (dismissedDay === today) setPromptDismissed(true);
      }
    } catch { /* ignore */ }
  }, []);

  const handleDismissPrompt = () => {
    try { localStorage.setItem("offgrid_daily_prompt_dismissed", String(Date.now())); } catch { /* ignore */ }
    setPromptDismissed(true);
  };

  // Community stats
  const approvedQuestions = questions.filter((q) => q.status === "approved");
  const totalAnswers = approvedQuestions.reduce((sum, q) => sum + q.answer_count, 0);
  const totalUpvotes = approvedQuestions.reduce((sum, q) => sum + q.upvotes, 0);

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeekAnswers = approvedQuestions
    .filter((q) => new Date(q.created_at).getTime() > sevenDaysAgo)
    .reduce((sum, q) => sum + q.answer_count, 0);

  // Unanswered questions = good engagement opportunity
  const unansweredCount = approvedQuestions.filter((q) => q.answer_count === 0).length;

  // Most active question this week
  const hotQuestion = useMemo(() => {
    return approvedQuestions
      .filter((q) => new Date(q.created_at).getTime() > sevenDaysAgo)
      .sort((a, b) => (b.upvotes * 2 + b.answer_count * 3) - (a.upvotes * 2 + a.answer_count * 3))[0] ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions]);

  return (
    <div className="space-y-3 mb-4">
      {/* Stats strip */}
      <div
        className="rounded-2xl border p-4"
        style={{ background: "#fff", borderColor: "#e5e7eb" }}
      >
        <div className="flex flex-wrap items-center gap-4 mb-3">
          {[
            {
              icon: "ri-question-answer-line",
              label: "Answers shared",
              value: totalAnswers.toLocaleString(),
              accent: "var(--color-learn)",
              sub: `${thisWeekAnswers > 0 ? `+${thisWeekAnswers} this week` : "growing daily"}`,
            },
            {
              icon: "ri-heart-line",
              label: "Helpful votes",
              value: totalUpvotes.toLocaleString(),
              accent: "var(--color-warning)",
              sub: "from the community",
            },
            {
              icon: "ri-group-line",
              label: "Questions answered",
              value: `${Math.max(0, approvedQuestions.length - unansweredCount)}`,
              accent: "var(--color-success)",
              sub: unansweredCount > 0 ? `${unansweredCount} still need answers` : "all answered!",
            },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-2.5 flex-1 min-w-[140px]">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `color-mix(in srgb, ${stat.accent} 12%, transparent)` }}
              >
                <i className={`${stat.icon} text-base`} style={{ color: stat.accent }} />
              </div>
              <div>
                <p className="text-base font-extrabold leading-tight" style={{ color: "#1c2b1e" }}>{stat.value}</p>
                <p className="text-[10px] leading-tight" style={{ color: "#a0a89e" }}>{stat.label}</p>
                <p className="text-[9px] leading-tight" style={{ color: "#c0bab0" }}>{stat.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Unanswered call to action */}
        {unansweredCount > 0 && (
          <div
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border"
            style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.18)" }}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
              <i className="ri-chat-3-line text-xs" style={{ color: "var(--color-warning)" }} />
            </div>
            <p className="text-xs flex-1 leading-snug" style={{ color: "#5a6b5c" }}>
              <strong style={{ color: "var(--color-warning)" }}>{unansweredCount} question{unansweredCount !== 1 ? "s" : ""}</strong> still waiting for an answer. Think you can help?
            </p>
            {user && (
              <button
                onClick={() => {
                  // Navigate to unanswered
                  const unanswered = approvedQuestions.filter((q) => q.answer_count === 0)[0];
                  if (unanswered) onSelectQuestion(unanswered.id);
                }}
                className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-lg transition-all text-white"
                style={{ background: "var(--color-warning)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                Answer now <i className="ri-arrow-right-line text-[9px]" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Daily discussion prompt */}
      {!promptDismissed && (
        <div
          className="rounded-2xl border p-4"
          style={{ background: "linear-gradient(135deg, rgba(74,140,92,0.06) 0%, rgba(232,160,32,0.04) 100%)", borderColor: "color-mix(in srgb, var(--color-learn) 25%, transparent)" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 flex-1">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}
              >
                <i className="ri-question-fill text-base" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1">
                <p
                  className="text-[10px] font-bold uppercase tracking-widest mb-1"
                  style={{ color: "var(--color-learn)" }}
                >
                  Today&apos;s discussion
                </p>
                <p className="text-sm font-semibold leading-snug mb-2" style={{ color: "#1c2b1e" }}>
                  {dailyPrompt}
                </p>
                <button
                  onClick={onAskQuestion}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition-all text-white whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                >
                  <i className="ri-chat-4-line text-[10px]" />
                  Share your answer
                </button>
              </div>
            </div>
            <button
              onClick={handleDismissPrompt}
              className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0 transition-all"
              style={{ color: "#c0bab0" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#c0bab0"; }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>
      )}

      {/* Hot question card */}
      {hotQuestion && (
        <div
          className="rounded-2xl border px-4 py-3 flex items-center gap-3 cursor-pointer transition-all"
          style={{ background: "#fff", borderColor: "#e5e7eb" }}
          onClick={() => onSelectQuestion(hotQuestion.id)}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-learn) 35%, transparent)";
            (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 3%, #fff)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = "#e5e7eb";
            (e.currentTarget as HTMLElement).style.background = "#fff";
          }}
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
            <i className="ri-fire-line text-sm text-[var(--color-warning)]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>Hot this week</span>
              <div className="flex items-center gap-2">
                {hotQuestion.tags.slice(0, 2).map((tag) => (
                  <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--color-surface)] text-[var(--color-ink-tertiary)]">{tag}</span>
                ))}
              </div>
            </div>
            <p className="text-sm font-semibold leading-snug truncate" style={{ color: "#1c2b1e" }}>
              {hotQuestion.title}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="flex items-center gap-1 text-[10px]" style={{ color: "#a0a89e" }}>
              <i className="ri-arrow-up-line text-[10px]" />
              {hotQuestion.upvotes}
            </div>
            <div className="flex items-center gap-1 text-[10px]" style={{ color: "#a0a89e" }}>
              <i className="ri-chat-3-line text-[10px]" />
              {hotQuestion.answer_count}
            </div>
            <i className="ri-arrow-right-line text-xs" style={{ color: "#c0bab0" }} />
          </div>
        </div>
      )}
    </div>
  );
}
