import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { safeParseJson } from "@/lib/safeStorage";

interface StreakData {
  currentStreak: number;
  longestStreak: number;
  lastVisitDate: string;
  totalVisits: number;
}

interface DailyPrompt {
  id: string;
  question: string;
  category: string;
  icon: string;
  color: string;
}

const DAILY_PROMPTS: DailyPrompt[] = [
  { id: "p1", question: "What's one thing you learned about your rig this week?", category: "Reflection", icon: "ri-lightbulb-line", color: "var(--color-build)" },
  { id: "p2", question: "If you could upgrade one component today, what would it be?", category: "Upgrade", icon: "ri-arrow-up-circle-line", color: "var(--color-success)" },
  { id: "p3", question: "What's the biggest mistake you made setting up your rig?", category: "Lessons", icon: "ri-error-warning-line", color: "var(--color-danger)" },
  { id: "p4", question: "How many days can you go off-grid without charging?", category: "Challenge", icon: "ri-battery-line", color: "var(--color-info)" },
  { id: "p5", question: "Show us your cable management — good or bad!", category: "Photo", icon: "ri-camera-line", color: "var(--color-community)" },
  { id: "p6", question: "What's your solar production today?", category: "Data", icon: "ri-sun-line", color: "var(--color-warning)" },
];

const WEEKLY_CHALLENGES = [
  { id: "wc1", title: "Cable Run Photo Challenge", description: "Post a photo of your best (or worst) cable run", icon: "ri-camera-line", color: "var(--color-build)" },
  { id: "wc2", title: "24V vs 12V Debate Week", description: "Share your experience with either voltage", icon: "ri-discuss-line", color: "var(--color-success)" },
  { id: "wc3", title: "Winter Power Budget", description: "Share your winter daily Wh consumption", icon: "ri-battery-line", color: "var(--color-info)" },
];

function getTodayPrompt(): DailyPrompt {
  const dayIndex = new Date().getDay();
  return DAILY_PROMPTS[dayIndex % DAILY_PROMPTS.length];
}

function useStreak(): StreakData {
  const [streak, setStreak] = useState<StreakData>({
    currentStreak: 0,
    longestStreak: 0,
    lastVisitDate: new Date().toISOString(),
    totalVisits: 0,
  });

  useEffect(() => {
    const saved = localStorage.getItem("offgrid_community_streak");
    if (saved) {
      try {
        const parsed = safeParseJson(saved, null);
        if (parsed) setStreak(parsed);
      } catch { /* ignore */ }
    }
  }, []);

  return streak;
}

export default function DailyRituals() {
  const streak = useStreak();
  const todayPrompt = getTodayPrompt();
  const [answered, setAnswered] = useState(false);
  const [currentChallenge] = useState(WEEKLY_CHALLENGES[0]);

  const handleAnswerPrompt = () => {
    setAnswered(true);
  };

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-fire-line text-sm" style={{ color: "var(--color-build)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Daily Rituals</span>
          {streak.currentStreak > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 15%, transparent)", color: "var(--color-build)" }}>
              {streak.currentStreak} day streak
            </span>
          )}
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {/* Streak bar */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Weekly Progress</span>
            <span className="text-[10px] font-bold" style={{ color: "var(--color-build)" }}>{streak.currentStreak}/7 days</span>
          </div>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <div
                key={day}
                className="flex-1 h-2 rounded-full transition-all"
                style={{
                  background: day <= streak.currentStreak ? "var(--color-build)" : "var(--color-surface-muted)",
                }}
              />
            ))}
          </div>
        </div>

        {/* Daily Prompt */}
        <div className="rounded-xl p-4" style={{ background: todayPrompt.color + "08", border: `1px solid ${todayPrompt.color}20` }}>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: todayPrompt.color + "15" }}>
              <i className={`${todayPrompt.icon} text-sm`} style={{ color: todayPrompt.color }} />
            </div>
            <div className="flex-1">
              <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: todayPrompt.color }}>
                {todayPrompt.category} Prompt
              </span>
              <p className="text-xs font-semibold mt-1 mb-2" style={{ color: "var(--color-ink)" }}>
                {todayPrompt.question}
              </p>
              {answered ? (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "var(--color-success)" }}>
                  <i className="ri-checkbox-circle-fill" />
                  Answered today — see you tomorrow!
                </div>
              ) : (
                <Link
                  to="/community-hub"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white transition-all cursor-pointer"
                  style={{ background: todayPrompt.color }}
                  onClick={handleAnswerPrompt}
                >
                  <i className="ri-edit-line" />
                  Answer Prompt
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Weekly Challenge */}
        <div className="rounded-xl p-4" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: currentChallenge.color + "15" }}>
              <i className={`${currentChallenge.icon} text-sm`} style={{ color: currentChallenge.color }} />
            </div>
            <div className="flex-1">
              <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
                This Week's Challenge
              </span>
              <p className="text-xs font-semibold mt-1" style={{ color: "var(--color-ink)" }}>
                {currentChallenge.title}
              </p>
              <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>
                {currentChallenge.description}
              </p>
              <Link
                to="/community-hub"
                className="text-[10px] font-bold cursor-pointer"
                style={{ color: currentChallenge.color }}
              >
                Join Challenge →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}