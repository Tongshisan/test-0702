import { useEffect, useState, useCallback } from "react";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";
import { useUserStage } from "@/hooks/useUserStage";
import { supabase } from "@/lib/supabase";
import { useWattMemory } from "@/hooks/useWattMemory";
import { normaliseJsonbArray, normaliseJsonbNumber, normaliseJsonbString } from "@/lib/normaliseSupabase";

interface GreetingContext {
  stage: string;
  healthScore: number | null;
  hasTripSoon: boolean;
  daysUntilTrip: number | null;
  pendingUpgrades: number;
  unansweredQuestions: number;
  lastLearnModule: string | null;
  buildProgress: number;
  hasComponents: boolean;
  userName: string | null;
  lastWattInteraction: Date | null;
  streakDays: number;
  favoriteTopic: string | null;
}

// ── Emotional Intelligence Engine ────────────────────────────────────────────
// Generates greetings that feel like they came from a person who knows you

function getTimeOfDay(): "morning" | "afternoon" | "evening" | "night" {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  if (hour < 22) return "evening";
  return "night";
}

function getDayContext(): { isWeekend: boolean; isMonday: boolean; isFriday: boolean } {
  const day = new Date().getDay();
  return {
    isWeekend: day === 0 || day === 6,
    isMonday: day === 1,
    isFriday: day === 5,
  };
}

function generatePersonalGreeting(ctx: GreetingContext): { 
  greeting: string; 
  suggestion: string; 
  action: string;
  tone: "warm" | "urgent" | "celebratory" | "gentle" | "casual";
  memoryReference?: string;
} {
  const timeOfDay = getTimeOfDay();
  const dayCtx = getDayContext();
  const name = ctx.userName ? `, ${ctx.userName}` : "";

  // ── Priority 1: Health alert (urgent) ──
  if (ctx.healthScore !== null && ctx.healthScore < 50) {
    return {
      greeting: `Hey${name}`,
      suggestion: `Your system health dropped to ${ctx.healthScore}%. I noticed this yesterday too — want me to run a full diagnostic and figure out what's going on?`,
      action: "Run diagnostic",
      tone: "urgent",
      memoryReference: ctx.lastWattInteraction 
        ? "Last time we talked, you were working on your battery setup."
        : undefined,
    };
  }

  // ── Priority 2: Trip soon (urgent but exciting) ──
  if (ctx.hasTripSoon && ctx.daysUntilTrip !== null) {
    const tripMessages = [
      `Your trip is in ${ctx.daysUntilTrip} day${ctx.daysUntilTrip === 1 ? "" : "s"}${name}! I've been tracking the weather at your destination — looks like you'll get ${ctx.daysUntilTrip <= 2 ? "great" : "decent"} solar. Want me to run a full readiness check?`,
      `${ctx.daysUntilTrip === 1 ? "Tomorrow's the day" : `Only ${ctx.daysUntilTrip} days to go`}${name}! I can check your cable connections, battery health, and solar forecast in one go.`,
    ];
    return {
      greeting: timeOfDay === "morning" ? `Good morning${name}` : `Hey${name}`,
      suggestion: tripMessages[Math.floor(Math.random() * tripMessages.length)],
      action: "Check trip readiness",
      tone: "urgent",
    };
  }

  // ── Priority 3: Build milestone (celebratory) ──
  if (ctx.buildProgress >= 75 && ctx.buildProgress < 90) {
    return {
      greeting: `Hey${name}!`,
      suggestion: `You're ${ctx.buildProgress}% through your build — that's incredible. The finish line is in sight. Want me to help you plan the final wiring and safety checks?`,
      action: "Plan final steps",
      tone: "celebratory",
      memoryReference: ctx.streakDays > 3 
        ? `You've been building for ${ctx.streakDays} days straight. That's dedication.`
        : undefined,
    };
  }

  // ── Priority 4: First build milestone (celebratory) ──
  if (ctx.buildProgress >= 25 && ctx.buildProgress < 40) {
    return {
      greeting: `Nice work${name}!`,
      suggestion: `You just crossed the 25% mark on your build. That's the hardest part — understanding your loads and sizing your core components. Everything from here gets easier.`,
      action: "Continue building",
      tone: "celebratory",
    };
  }

  // ── Priority 5: Pending upgrades (gentle nudge) ──
  if (ctx.pendingUpgrades > 0) {
    return {
      greeting: `Hey${name}`,
      suggestion: `You have ${ctx.pendingUpgrades} upgrade${ctx.pendingUpgrades === 1 ? "" : "s"} on your list. I can help you figure out which one gives you the biggest improvement per dollar.`,
      action: "Review upgrades",
      tone: "gentle",
    };
  }

  // ── Priority 6: Unanswered questions (community) ──
  if (ctx.unansweredQuestions > 0) {
    return {
      greeting: `Hey${name}`,
      suggestion: `You have ${ctx.unansweredQuestions} unanswered question${ctx.unansweredQuestions === 1 ? "" : "s"} in the community. I can help draft an answer, or we can find someone who's solved this before.`,
      action: "View questions",
      tone: "gentle",
    };
  }

  // ── Priority 7: Weekend builder (casual) ──
  if (dayCtx.isWeekend && ctx.stage === "active_builder") {
    return {
      greeting: `Weekend build time${name}?`,
      suggestion: dayCtx.isWeekend 
        ? "Perfect weather for a build day. Want me to pull up your current progress and suggest what to tackle next?"
        : "Hope you had a good weekend. Ready to pick up where you left off?",
      action: "Continue build",
      tone: "casual",
    };
  }

  // ── Priority 8: Early builder, no components (mentor) ──
  if (ctx.stage === "early_builder" && !ctx.hasComponents) {
    const mentorMessages = [
      `Welcome back${name}! Last time you were looking at load sizing. Ready to move on to picking your battery?`,
      `Hey${name}! I remember you were figuring out your daily power needs. Want to jump into the component wizard and start sizing?`,
    ];
    return {
      greeting: `Hey${name}`,
      suggestion: mentorMessages[Math.floor(Math.random() * mentorMessages.length)],
      action: "Start component wizard",
      tone: "warm",
      memoryReference: ctx.favoriteTopic 
        ? `You've been asking a lot about ${ctx.favoriteTopic}. Want to go deeper?`
        : undefined,
    };
  }

  // ── Priority 9: Active builder (warm progress) ──
  if (ctx.stage === "active_builder") {
    const progressMessages = [
      `Your build is ${ctx.buildProgress}% complete${name}. Want to knock out the next section?`,
      `Back at it${name}? Your build is ${ctx.buildProgress}% done. I can suggest the next step based on what you've already completed.`,
    ];
    return {
      greeting: timeOfDay === "morning" ? `Good morning${name}` : `Hey${name}`,
      suggestion: progressMessages[Math.floor(Math.random() * progressMessages.length)],
      action: "Continue build",
      tone: "warm",
      memoryReference: ctx.lastWattInteraction && Date.now() - ctx.lastWattInteraction.getTime() < 86400000
        ? "We were just talking about this yesterday."
        : ctx.lastWattInteraction
        ? `Last time we talked was ${Math.ceil((Date.now() - ctx.lastWattInteraction.getTime()) / 86400000)} days ago. Welcome back!`
        : undefined,
    };
  }

  // ── Priority 10: Living / power user (casual, helpful) ──
  if (ctx.stage === "living" || ctx.stage === "power_user") {
    const casualMessages = [
      `Everything looks good${name}. Your system is running smoothly. Want me to suggest a destination based on this week's weather?`,
      `All systems green${name}. Want to plan your next trip, or is there something else I can help with?`,
      `Hey${name}! Your build is solid. Want to explore some advanced topics, or plan your next adventure?`,
    ];
    return {
      greeting: timeOfDay === "morning" ? `Good morning${name}` : `Hey${name}`,
      suggestion: casualMessages[Math.floor(Math.random() * casualMessages.length)],
      action: "Suggest destination",
      tone: "casual",
    };
  }

  // ── Default (warm, welcoming) ──
  const defaultGreetings = [
    `Hey${name}!`,
    `Good ${timeOfDay}${name}!`,
    `Welcome back${name}!`,
  ];
  return {
    greeting: defaultGreetings[Math.floor(Math.random() * defaultGreetings.length)],
    suggestion: "I'm Watt — your off-grid advisor. I know your build, your trips, and your goals. Ask me anything, or let me suggest something useful.",
    action: "What can you do?",
    tone: "warm",
  };
}

// ── Hook: useWattGreeting ─────────────────────────────────────────────────

export function useWattGreeting(): { 
  greeting: string; 
  suggestion: string; 
  action: string;
  tone: string;
  memoryReference?: string;
  loading: boolean;
  userName: string | null;
} {
  const { user } = useAuth();
  const stageData = useUserStage();
  const memory = useWattMemory();
  const [context, setContext] = useState<GreetingContext>({
    stage: stageData.stage,
    healthScore: null,
    hasTripSoon: false,
    daysUntilTrip: null,
    pendingUpgrades: 0,
    unansweredQuestions: 0,
    lastLearnModule: null,
    buildProgress: stageData.buildProgress,
    hasComponents: stageData.hasComponents,
    userName: null,
    lastWattInteraction: null,
    streakDays: 0,
    favoriteTopic: null,
  });
  const [loading, setLoading] = useState(true);

  // Destructure primitives to keep dependency array stable
  const stage = stageData.stage;
  const buildProgress = stageData.buildProgress;
  const hasComponents = stageData.hasComponents;
  const lastInteractionTime = memory.lastInteractionTime;
  const favoriteTopic = memory.recentTopics[0] ?? null;

  const fetchContext = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      // Parallel data fetch
      const [healthRes, tripRes, upRes, questionsRes, profileRes, checkInRes] = await Promise.all([
        supabase.from("health_score_history").select("score").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("trips").select("start_date").eq("user_id", user.id).gte("start_date", new Date().toISOString()).order("start_date").limit(1).maybeSingle(),
        supabase.from("pending_upgrades").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "pending"),
        supabase.from("community_questions").select("id, answer_count").eq("user_id", user.id),
        supabase.from("profiles").select("display_name, learn_progress").eq("id", user.id).maybeSingle(),
        supabase.from("soc_history").select("recorded_at").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(1).maybeSingle(),
      ]);

      const healthScore = normaliseJsonbNumber((healthRes.data as Record<string, unknown> | null)?.score);
      const tripDate = tripRes.data?.start_date ? new Date(tripRes.data.start_date as string) : null;
      const daysUntil = tripDate ? Math.ceil((tripDate.getTime() - Date.now()) / 86400000) : null;
      const userName = normaliseJsonbString((profileRes.data as Record<string, unknown> | null)?.display_name) ?? null;
      const learnProgress = normaliseJsonbArray<string>((profileRes.data as Record<string, unknown> | null)?.learn_progress);
      const lastModule = learnProgress.length > 0 ? learnProgress[learnProgress.length - 1] : null;
      const unanswered = (questionsRes.data ?? []).filter((q) => (normaliseJsonbNumber((q as Record<string, unknown>).answer_count) ?? 0) === 0).length;
      const lastCheckIn = checkInRes.data?.recorded_at ? new Date(checkInRes.data.recorded_at as string) : null;

      // Calculate streak from check-in history
      let streakDays = 0;
      try {
        const { data: checkIns } = await supabase
          .from("soc_history")
          .select("recorded_at")
          .eq("user_id", user.id)
          .order("recorded_at", { ascending: false })
          .limit(30);
        
        if (checkIns && checkIns.length > 0) {
          const dates = checkIns.map((c) => new Date(c.recorded_at as string).toDateString());
          const uniqueDates = [...new Set(dates)];
          const today = new Date().toDateString();
          
          for (let i = 0; i < uniqueDates.length; i++) {
            const expectedDate = new Date();
            expectedDate.setDate(expectedDate.getDate() - i);
            if (uniqueDates[i] === expectedDate.toDateString() || (i === 0 && uniqueDates[i] === today)) {
              streakDays++;
            } else {
              break;
            }
          }
        }
      } catch { /* ignore */ }

      // Get last Watt interaction from memory
      const lastWattInteraction = lastInteractionTime ? new Date(lastInteractionTime) : null;

      setContext({
        stage,
        healthScore,
        hasTripSoon: daysUntil !== null && daysUntil <= 7,
        daysUntilTrip: daysUntil,
        pendingUpgrades: upRes.count ?? 0,
        unansweredQuestions: unanswered,
        lastLearnModule: lastModule,
        buildProgress,
        hasComponents,
        userName,
        lastWattInteraction,
        streakDays,
        favoriteTopic,
      });
    } catch {
      // Fallback to stage-only context
      setContext({
        stage,
        healthScore: null,
        hasTripSoon: false,
        daysUntilTrip: null,
        pendingUpgrades: 0,
        unansweredQuestions: 0,
        lastLearnModule: null,
        buildProgress,
        hasComponents,
        userName: null,
        lastWattInteraction: null,
        streakDays: 0,
        favoriteTopic,
      });
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, stage, buildProgress, hasComponents, lastInteractionTime, favoriteTopic]);

  useEffect(() => {
    fetchContext();
  }, [fetchContext]);

  const result = generatePersonalGreeting(context);
  return { 
    ...result, 
    loading, 
    userName: context.userName,
  };
}

// ── Component: WattContextGreeting ─────────────────────────────────────────

export default function WattContextGreeting({ onAction }: { onAction: (action: string) => void }) {
  const { greeting, suggestion, action, tone, memoryReference, loading, userName } = useWattGreeting();

  // Tone-based styling
  const toneStyles: Record<string, { bg: string; border: string; accent: string; icon: string }> = {
    warm:       { bg: "rgba(34,197,94,0.04)", border: "rgba(34,197,94,0.08)", accent: "#22c55e", icon: "ri-heart-3-line" },
    urgent:     { bg: "rgba(239,68,68,0.04)", border: "rgba(239,68,68,0.08)", accent: "#ef4444", icon: "ri-error-warning-line" },
    celebratory:{ bg: "rgba(236,72,153,0.04)", border: "rgba(236,72,153,0.08)", accent: "#ec4899", icon: "ri-trophy-line" },
    gentle:     { bg: "rgba(139,92,246,0.04)", border: "rgba(139,92,246,0.08)", accent: "#8b5cf6", icon: "ri-hand-heart-line" },
    casual:     { bg: "rgba(8,145,178,0.04)", border: "rgba(8,145,178,0.08)", accent: "#0891b2", icon: "ri-chat-smile-2-line" },
  };
  const style = toneStyles[tone] ?? toneStyles.warm;

  if (loading) {
    return (
      <div className="px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-surface-border)", borderTopColor: "var(--color-accent)" }} />
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Checking your context...</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="px-4 py-3" 
      style={{ background: style.bg, borderBottom: `1px solid ${style.border}` }}
    >
      {/* Greeting with tone icon */}
      <div className="flex items-center gap-2 mb-1">
        <i className={`${style.icon} text-xs`} style={{ color: style.accent }} />
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{greeting}</p>
      </div>

      {/* Memory reference (if any) */}
      {memoryReference && (
        <p className="text-[10px] mb-1.5 italic" style={{ color: "var(--color-ink-faint)" }}>
          {memoryReference}
        </p>
      )}

      {/* Main suggestion */}
      <p className="text-xs leading-relaxed mb-2.5" style={{ color: "var(--color-ink-muted)" }}>
        {suggestion}
      </p>

      {/* Action button */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onAction(action)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer whitespace-nowrap transition-all"
          style={{ background: style.accent }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        >
          <i className="ri-sparkling-line text-[10px]" />
          {action}
        </button>
        
        {/* Secondary: Ask something else */}
        <button
          onClick={() => onAction("What else can you help with?")}
          className="text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-all"
          style={{ color: "var(--color-ink-faint)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
        >
          Ask something else
        </button>
      </div>
    </div>
  );
}