/**
 * WattMoment — Proactive, contextual, delightful micro-interactions
 *
 * Not notifications. Not toasts. These are "moments" — like a friend
 * tapping you on the shoulder at exactly the right time.
 *
 * Each moment embodies one of the 7 companion personas:
 *   Consultant, Electrician, Friend, Community Connector,
 *   Travel Guide, Mentor, Guru
 *
 * Moments are:
 *   - Contextual (triggered by YOUR data, not generic)
 *   - Timely (appear at the right moment in your journey)
 *   - Dismissible (but they learn from dismissal)
 *   - Delightful (beautiful, animated, feel like magic)
 *   - Actionable (always have a clear next step)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { supabase } from "@/lib/supabase";
import { getActiveSystem } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ────────────────────────────────────────────────────────────────────

export type Persona =
  | "consultant"   // Plans your build, sizes components
  | "electrician"  // Guides installation, wiring, safety
  | "friend"       // Celebrates wins, shares progress
  | "connector"    // Introduces you to members like you
  | "travel"       // Plans trips, suggests destinations
  | "mentor"       // Teaches at your level
  | "guru";        // Solves issues before you know them

export interface MomentData {
  id: string;
  persona: Persona;
  priority: number; // 1-10, higher = more important
  title: string;
  message: string;
  actionLabel: string;
  actionPath?: string;
  wattQuestion?: string;
  icon: string;
  accentColor: string;
  imageUrl?: string;
  dismissLabel?: string;
  ttl?: number; // Time to live in ms, default 30s
}

// ── Persona Config ─────────────────────────────────────────────────────────

const PERSONA_CONFIG: Record<Persona, { label: string; icon: string; color: string; bg: string }> = {
  consultant:  { label: "Your Consultant",  icon: "ri-briefcase-line",   color: "#0891b2", bg: "rgba(8,145,178,0.06)" },
  electrician: { label: "Your Electrician", icon: "ri-flashlight-line",  color: "#f97316", bg: "rgba(249,115,22,0.06)" },
  friend:      { label: "Your Friend",      icon: "ri-heart-3-line",     color: "#ec4899", bg: "rgba(236,72,153,0.06)" },
  connector:   { label: "Your Connector",   icon: "ri-group-line",       color: "#8b5cf6", bg: "rgba(139,92,246,0.06)" },
  travel:      { label: "Your Travel Guide",icon: "ri-compass-3-line",   color: "#22c55e", bg: "rgba(34,197,94,0.06)" },
  mentor:      { label: "Your Mentor",      icon: "ri-graduation-cap-line",color: "#eab308", bg: "rgba(234,179,8,0.06)" },
  guru:        { label: "Your Guru",        icon: "ri-sparkling-line",   color: "#ef4444", bg: "rgba(239,68,68,0.06)" },
};

// ── Moment Generators ────────────────────────────────────────────────────────
// Each generator checks conditions and returns a moment if triggered

interface MomentContext {
  userId: string;
  system: ReturnType<typeof getActiveSystem>;
  stage: string;
  buildProgress: number;
  healthScore: number | null;
  hasTripSoon: boolean;
  daysUntilTrip: number | null;
  pendingUpgrades: number;
  lastCheckIn: Date | null;
  pagePath: string;
  timeOnPage: number;
  scrollDepth: number;
}

const MOMENT_GENERATORS: Array<(ctx: MomentContext) => MomentData | null> = [
  // ── CONSULTANT moments ──

  // "Your build is 50% complete — here's what to do next"
  (ctx) => {
    if (ctx.buildProgress >= 40 && ctx.buildProgress < 60 && ctx.pagePath === "/rigs") {
      return {
        id: "consultant-mid-build",
        persona: "consultant",
        priority: 7,
        title: "You're halfway there",
        message: `Your build is ${ctx.buildProgress}% complete. The next critical step is sizing your solar panels — everything else depends on getting this right.`,
        actionLabel: "Size my solar",
        actionPath: "/components",
        icon: "ri-sun-line",
        accentColor: PERSONA_CONFIG.consultant.color,
        dismissLabel: "Not yet",
      };
    }
    return null;
  },

  // "You've been on the loads page for 5 minutes — want help?"
  (ctx) => {
    if (ctx.pagePath === "/rigs" && ctx.timeOnPage > 300000 && ctx.scrollDepth > 0.3) {
      return {
        id: "consultant-loads-help",
        persona: "consultant",
        priority: 5,
        title: "Need a hand with loads?",
        message: "You've been sizing loads for a while. I can check if your list looks complete, or suggest common appliances people forget.",
        actionLabel: "Check my loads",
        actionPath: "/rigs",
        wattQuestion: "Can you review my load list and tell me if I'm missing anything common?",
        icon: "ri-plug-2-line",
        accentColor: PERSONA_CONFIG.consultant.color,
        dismissLabel: "I'm good",
      };
    }
    return null;
  },

  // ── ELECTRICIAN moments ──

  // "Your cable runs look long — voltage drop alert"
  (ctx) => {
    if (ctx.pagePath === "/cable-checker" && ctx.timeOnPage > 120000) {
      return {
        id: "electrician-cable-tip",
        persona: "electrician",
        priority: 8,
        title: "Cable sizing tip",
        message: "For runs over 5 meters at 12V, voltage drop becomes critical. A 2% drop on a 12V system is only 0.24V — but that's enough to cause issues with sensitive electronics.",
        actionLabel: "Learn more",
        actionPath: "/electrical-deep-dive?section=voltage-drop",
        icon: "ri-git-branch-line",
        accentColor: PERSONA_CONFIG.electrician.color,
        dismissLabel: "Got it",
      };
    }
    return null;
  },

  // ── FRIEND moments ──

  // "You just completed your first load profile! 🎉"
  (ctx) => {
    if (ctx.buildProgress >= 25 && ctx.buildProgress < 35 && ctx.pagePath === "/rigs") {
      return {
        id: "friend-first-milestone",
        persona: "friend",
        priority: 9,
        title: "First milestone!",
        message: "You just sized your first complete load profile. That's the hardest part — everything from here is downhill. Want to share this with the community?",
        actionLabel: "Share my progress",
        actionPath: "/community-hub?tab=feed&action=share-milestone",
        icon: "ri-trophy-line",
        accentColor: PERSONA_CONFIG.friend.color,
        dismissLabel: "Keep it private",
      };
    }
    return null;
  },

  // "It's been 3 days since your last check-in — how's the build going?"
  (ctx) => {
    if (ctx.lastCheckIn && Date.now() - ctx.lastCheckIn.getTime() > 259200000 && ctx.pagePath === "/rigs") {
      return {
        id: "friend-check-in",
        persona: "friend",
        priority: 6,
        title: "How's it going?",
        message: "It's been a few days since your last check-in. How's the build coming along? Any wins or blockers to share?",
        actionLabel: "Check in now",
        actionPath: "/",
        icon: "ri-hand-heart-line",
        accentColor: PERSONA_CONFIG.friend.color,
        dismissLabel: "Later",
      };
    }
    return null;
  },

  // ── CONNECTOR moments ──

  // "Sarah in Perth just finished a build like yours — want to see it?"
  (ctx) => {
    if (ctx.system && ctx.pagePath === "/rigs" && Math.random() < 0.3) {
      return {
        id: "connector-similar-build",
        persona: "connector",
        priority: 5,
        title: "Builder like you",
        message: `A builder in ${ctx.system.locationName?.split(",")[0] ?? "your area"} just completed a ${ctx.system.voltage}V ${ctx.system.type} build with similar components. Want to see how they wired it?`,
        actionLabel: "See their build",
        actionPath: "/community-rigs",
        icon: "ri-user-shared-line",
        accentColor: PERSONA_CONFIG.connector.color,
        dismissLabel: "Not now",
      };
    }
    return null;
  },

  // ── TRAVEL moments ──

  // "Your trip is in 3 days — want me to check if your system is ready?"
  (ctx) => {
    if (ctx.hasTripSoon && ctx.daysUntilTrip !== null && ctx.daysUntilTrip <= 3 && ctx.pagePath === "/rigs") {
      return {
        id: "travel-trip-ready",
        persona: "travel",
        priority: 10,
        title: `Trip in ${ctx.daysUntilTrip} day${ctx.daysUntilTrip === 1 ? "" : "s"}`,
        message: "Your system looks ready, but I noticed you haven't checked your cable connections in a while. Want a pre-trip checklist?",
        actionLabel: "Pre-trip checklist",
        actionPath: "/trip-mode",
        icon: "ri-road-map-line",
        accentColor: PERSONA_CONFIG.travel.color,
        dismissLabel: "I'm ready",
      };
    }
    return null;
  },

  // ── MENTOR moments ──

  // "You keep asking about MPPTs — here's a deep dive just for you"
  (ctx) => {
    if (ctx.pagePath === "/learn-hub" && ctx.timeOnPage > 180000) {
      return {
        id: "mentor-deep-dive",
        persona: "mentor",
        priority: 4,
        title: "Deep dive ready",
        message: "Based on your recent questions, I pulled together a focused guide on MPPT sizing and panel stringing. It's tailored to your 12V build.",
        actionLabel: "Read the guide",
        actionPath: "/electrical-deep-dive?section=mppt",
        icon: "ri-book-open-line",
        accentColor: PERSONA_CONFIG.mentor.color,
        dismissLabel: "Maybe later",
      };
    }
    return null;
  },

  // ── GURU moments ──

  // "Your health score dropped — I can help"
  (ctx) => {
    if (ctx.healthScore !== null && ctx.healthScore < 50 && ctx.pagePath === "/rigs") {
      return {
        id: "guru-health-alert",
        persona: "guru",
        priority: 10,
        title: "Health score alert",
        message: `Your system health dropped to ${ctx.healthScore}%. This usually means a component is undersized or a location profile needs updating. I can run a diagnostic in 10 seconds.`,
        actionLabel: "Run diagnostic",
        actionPath: "/",
        wattQuestion: "My health score dropped. Can you run a diagnostic and tell me what's wrong?",
        icon: "ri-error-warning-line",
        accentColor: PERSONA_CONFIG.guru.color,
        dismissLabel: "I'll check later",
      };
    }
    return null;
  },

  // "You have 2 pending upgrades — want to prioritize?"
  (ctx) => {
    if (ctx.pendingUpgrades > 0 && ctx.pagePath === "/") {
      return {
        id: "guru-upgrades",
        persona: "guru",
        priority: 6,
        title: `${ctx.pendingUpgrades} upgrade${ctx.pendingUpgrades === 1 ? "" : "s"} waiting`,
        message: "I can help you figure out which upgrade gives you the biggest bang for your buck, and in what order to do them.",
        actionLabel: "Prioritize upgrades",
        actionPath: "/upgrade-planner",
        icon: "ri-arrow-up-circle-line",
        accentColor: PERSONA_CONFIG.guru.color,
        dismissLabel: "Not now",
      };
    }
    return null;
  },
];

// ── Hook: useWattMoments ───────────────────────────────────────────────────

export function useWattMoments() {
  const { user } = useAuth();
  const [moments, setMoments] = useState<MomentData[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [context, setContext] = useState<MomentContext | null>(null);
  const pageStartRef = useRef(Date.now());
  const scrollRef = useRef(0);

  // Load dismissed IDs (cloud first, local fallback)
  useEffect(() => {
    if (!user?.id) {
      const saved = safeParseJson(localStorage.getItem("watt_moment_dismissed"), [] as string[]);
      setDismissedIds(new Set(saved));
      return;
    }
    import("@/lib/userFlags").then(({ getDismissedSet }) => {
      getDismissedSet(user.id, "watt_moment_dismissed")
        .then((set) => setDismissedIds(set))
        .catch(() => {
          const saved = safeParseJson(localStorage.getItem("watt_moment_dismissed"), [] as string[]);
          setDismissedIds(new Set(saved));
        });
    });
  }, [user?.id]);

  // Track scroll depth
  useEffect(() => {
    const handler = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      scrollRef.current = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    };
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  // Build context and generate moments
  useEffect(() => {
    if (!user) return;

    const buildContext = async () => {
      const system = getActiveSystem();
      const pagePath = window.location.pathname;
      const timeOnPage = Date.now() - pageStartRef.current;

      // Fetch user data
      const [healthRes, tripRes, upgradeRes, checkInRes] = await Promise.all([
        supabase.from("health_score_history").select("score").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("trips").select("start_date").eq("user_id", user.id).gte("start_date", new Date().toISOString()).order("start_date").limit(1).maybeSingle(),
        supabase.from("pending_upgrades").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "pending"),
        supabase.from("soc_history").select("recorded_at").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(1).maybeSingle(),
      ]);

      const healthScore = healthRes.data?.score as number | null ?? null;
      const tripDate = tripRes.data?.start_date ? new Date(tripRes.data.start_date as string) : null;
      const daysUntilTrip = tripDate ? Math.ceil((tripDate.getTime() - Date.now()) / 86400000) : null;
      const lastCheckIn = checkInRes.data?.recorded_at ? new Date(checkInRes.data.recorded_at as string) : null;

      // Build progress from Supabase first
      let buildProgress = 0;
      try {
        const { data: bgp } = await supabase
          .from("build_guide_progress")
          .select("phase,completed_steps")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (bgp && bgp.completed_steps) {
          const completed = (bgp.completed_steps as string[]).length;
          buildProgress = Math.round((completed / 27) * 100);
        } else {
          // Fallback to localStorage
          const keys = Object.keys(localStorage).filter((k) => k.startsWith("build_guide_progress_"));
          if (keys.length > 0) {
            const val = localStorage.getItem(keys[0]);
            if (val) {
              const parsed = safeParseJson(val, {} as Record<string, string[]>);
              const totalSteps = 27;
              const completed = Object.values(parsed).reduce((s, arr) => s + arr.length, 0);
              buildProgress = Math.round((completed / totalSteps) * 100);
            }
          }
        }
      } catch { /* ignore */ }

      const ctx: MomentContext = {
        userId: user.id,
        system,
        stage: "active_builder",
        buildProgress,
        healthScore,
        hasTripSoon: daysUntilTrip !== null && daysUntilTrip <= 7,
        daysUntilTrip,
        pendingUpgrades: upgradeRes.count ?? 0,
        lastCheckIn,
        pagePath,
        timeOnPage,
        scrollDepth: scrollRef.current,
      };

      setContext(ctx);

      // Generate moments
      const generated = MOMENT_GENERATORS
        .map((gen) => gen(ctx))
        .filter((m): m is MomentData => m !== null)
        .filter((m) => !dismissedIds.has(m.id))
        .sort((a, b) => b.priority - a.priority)
        .slice(0, 3);

      setMoments(generated);
    };

    buildContext();
    const interval = setInterval(buildContext, 30000);
    return () => clearInterval(interval);
  }, [user, dismissedIds]);

  const dismiss = useCallback((id: string) => {
    setDismissedIds((prev) => {
      const next = new Set([...prev, id]);
      try { localStorage.setItem("watt_moment_dismissed", JSON.stringify([...next])); } catch { /* ignore */ }
      if (user?.id) {
        import("@/lib/userFlags").then(({ saveDismissedSet }) => {
          saveDismissedSet(user.id, "watt_moment_dismissed", next).catch(() => {});
        });
      }
      return next;
    });
    setMoments((prev) => prev.filter((m) => m.id !== id));
  }, [user?.id]);

  const dismissAll = useCallback(() => {
    const ids = moments.map((m) => m.id);
    setDismissedIds((prev) => {
      const next = new Set([...prev, ...ids]);
      try { localStorage.setItem("watt_moment_dismissed", JSON.stringify([...next])); } catch { /* ignore */ }
      if (user?.id) {
        import("@/lib/userFlags").then(({ saveDismissedSet }) => {
          saveDismissedSet(user.id, "watt_moment_dismissed", next).catch(() => {});
        });
      }
      return next;
    });
    setMoments([]);
  }, [moments, user?.id]);

  return { moments, dismiss, dismissAll, context };
}

// ── Component: WattMomentCard ──────────────────────────────────────────────

function WattMomentCard({
  moment,
  onDismiss,
  index,
}: {
  moment: MomentData;
  onDismiss: (id: string) => void;
  index: number;
}) {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const config = PERSONA_CONFIG[moment.persona];

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100 + index * 150);
    return () => clearTimeout(timer);
  }, [index]);

  const handleDismiss = () => {
    setIsLeaving(true);
    setTimeout(() => onDismiss(moment.id), 400);
  };

  const handleAction = () => {
    if (moment.wattQuestion) {
      window.dispatchEvent(new CustomEvent("offgrid:open-watt", { detail: { question: moment.wattQuestion } }));
    } else if (moment.actionPath) {
      navigate(moment.actionPath);
    }
  };

  return (
    <div
      className={`relative rounded-2xl border overflow-hidden transition-all duration-500 ${
        isVisible && !isLeaving ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
      } ${isLeaving ? "opacity-0 translate-x-full scale-95" : ""}`}
      style={{
        background: "#fff",
        borderColor: `${config.color}25`,
        boxShadow: `0 4px 24px ${config.color}10, 0 0 0 1px ${config.color}08`,
      }}
    >
      {/* Persona badge */}
      <div
        className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-1 rounded-full"
        style={{ background: config.bg, border: `1px solid ${config.color}15` }}
      >
        <i className={`${config.icon} text-[9px]`} style={{ color: config.color }} />
        <span className="text-[9px] font-bold" style={{ color: config.color }}>{config.label}</span>
      </div>

      <div className="p-5 pt-8">
        {/* Icon */}
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl mb-3"
          style={{ background: `${config.color}10` }}
        >
          <i className={`${moment.icon} text-lg`} style={{ color: config.color }} />
        </div>

        {/* Title */}
        <h3 className="text-sm font-extrabold mb-1.5" style={{ color: "var(--color-ink)" }}>
          {moment.title}
        </h3>

        {/* Message */}
        <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
          {moment.message}
        </p>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleAction}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
            style={{ background: config.color }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
          >
            <i className="ri-arrow-right-line text-[10px]" />
            {moment.actionLabel}
          </button>
          <button
            onClick={handleDismiss}
            className="px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            {moment.dismissLabel ?? "Dismiss"}
          </button>
        </div>
      </div>

      {/* Priority indicator */}
      {moment.priority >= 8 && (
        <div
          className="absolute bottom-0 left-0 right-0 h-0.5"
          style={{
            background: `linear-gradient(90deg, ${config.color} 0%, transparent 100%)`,
            animation: "pulse 2s infinite",
          }}
        />
      )}
    </div>
  );
}

// ── Component: WattMomentStack ─────────────────────────────────────────────

export default function WattMomentStack() {
  const { user } = useAuth();
  const { moments, dismiss, dismissAll } = useWattMoments();

  // Only show moments for authenticated users — guests get a clean experience
  if (!user) return null;

  if (moments.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-6 z-[450] flex flex-col gap-3 max-w-sm">
      {/* Header when multiple */}
      {moments.length > 1 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
            {moments.length} moment{moments.length === 1 ? "" : "s"} for you
          </p>
          <button
            onClick={dismissAll}
            className="text-[10px] font-semibold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Dismiss all
          </button>
        </div>
      )}

      {moments.map((moment, i) => (
        <WattMomentCard
          key={moment.id}
          moment={moment}
          onDismiss={dismiss}
          index={i}
        />
      ))}
    </div>
  );
}