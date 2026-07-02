/**
 * FeatureIntroModal — Universal first-time-use modal system
 *
 * Every feature gets a featureKey. The first time a user encounters it,
 * Watt introduces it in his voice. Once seen, it never shows again.
 * Persisted to localStorage (and optionally Supabase for logged-in users).
 *
 * Usage:
 *   <FeatureIntroModal featureKey="offload" onDone={() => setOpen(true)} />
 *
 * The modal fires onDone() when the user clicks "Got it" — the parent
 * then opens the actual feature.
 */

import { useState, useEffect } from "react";
import FadeIn from "@/components/base/FadeIn";

export interface FeatureIntroConfig {
  featureKey: string;
  icon: string;
  iconColor: string;
  title: string;
  wattSays: string;
  bullets: { icon: string; text: string }[];
  ctaLabel: string;
  /** Optional: keyboard shortcut hint shown in footer */
  shortcut?: string;
}

// ── Feature registry — add new features here ─────────────────────────────────
export const FEATURE_INTROS: Record<string, FeatureIntroConfig> = {
  offload: {
    featureKey: "offload",
    icon: "ri-brain-line",
    iconColor: "#1a5c3a",
    title: "Meet your second brain",
    wattSays: "This is Offload — your rig's memory. Throw anything at me: tasks, ideas, worries, questions, things you don't want to forget. I'll process it, remember it, and bring it back when it matters. You never have to categorise anything.",
    bullets: [
      { icon: "ri-lightbulb-line", text: "Ideas, tasks, questions, parts to buy — anything goes" },
      { icon: "ri-robot-line", text: "Watt processes it and decides what to do with it" },
      { icon: "ri-history-line", text: "Nothing gets forgotten — it's all stored to your rig" },
      { icon: "ri-keyboard-line", text: "Press C anywhere to capture instantly" },
    ],
    ctaLabel: "Let's offload something",
    shortcut: "C",
  },
  watt: {
    featureKey: "watt",
    icon: "ri-robot-2-line",
    iconColor: "#1a5c3a",
    title: "Hi, I'm Watt",
    wattSays: "I'm your off-grid AI companion. I know your rig, your history, and everything you've ever told me. Ask me anything — sizing questions, fault diagnosis, trip planning, or just 'what should I do next?' I'm not a search engine. I'm your rig partner.",
    bullets: [
      { icon: "ri-cpu-line", text: "Knows your exact rig specs and build history" },
      { icon: "ri-tools-line", text: "Diagnoses faults, sizes components, plans trips" },
      { icon: "ri-database-2-line", text: "Remembers everything you tell me across sessions" },
      { icon: "ri-sparkling-line", text: "Gets smarter the more you use it" },
    ],
    ctaLabel: "Ask me something",
    shortcut: undefined,
  },
  weekly_review: {
    featureKey: "weekly_review",
    icon: "ri-calendar-check-line",
    iconColor: "#8b5cf6",
    title: "Weekly Review",
    wattSays: "This is your weekly review — the most important habit in any productivity system. We'll go through your Offload inbox together, clear out what's done, and make sure nothing important is slipping through the cracks. Takes about 5 minutes.",
    bullets: [
      { icon: "ri-inbox-line", text: "Clear your Offload inbox — process everything" },
      { icon: "ri-time-line", text: "Review your Waiting For list — chase up anything overdue" },
      { icon: "ri-archive-line", text: "Revisit Someday/Maybe — activate anything that's ready" },
      { icon: "ri-checkbox-circle-line", text: "Set your focus for the week ahead" },
    ],
    ctaLabel: "Start my review",
    shortcut: "R",
  },
  focus_mode: {
    featureKey: "focus_mode",
    icon: "ri-focus-3-line",
    iconColor: "#ef4444",
    title: "Focus Mode",
    wattSays: "Focus Mode locks you in on one thing. No distractions, no inbox, no notifications. Just you and the single most important task for your rig right now. I'll keep everything else out of the way.",
    bullets: [
      { icon: "ri-eye-off-line", text: "Hides everything except your current task" },
      { icon: "ri-timer-line", text: "Optional Pomodoro timer to keep you on track" },
      { icon: "ri-checkbox-circle-line", text: "Mark it done and move to the next thing" },
    ],
    ctaLabel: "Enter focus mode",
    shortcut: "F",
  },
};

const SEEN_KEY_PREFIX = "offgrid_feature_intro_seen_";

export function hasSeenFeatureIntro(featureKey: string): boolean {
  try { return localStorage.getItem(`${SEEN_KEY_PREFIX}${featureKey}`) === "1"; }
  catch { return false; }
}

export function markFeatureIntroSeen(featureKey: string): void {
  try { localStorage.setItem(`${SEEN_KEY_PREFIX}${featureKey}`, "1"); }
  catch { /* ignore */ }
}

interface FeatureIntroModalProps {
  featureKey: string;
  /** Called when user clicks CTA — open the actual feature */
  onDone: () => void;
  /** Called if user dismisses without proceeding */
  onDismiss?: () => void;
  /** Force show even if already seen (for previewing) */
  forceShow?: boolean;
}

export default function FeatureIntroModal({ featureKey, onDone, onDismiss, forceShow }: FeatureIntroModalProps) {
  const [visible, setVisible] = useState(false);
  const [wattTyped, setWattTyped] = useState("");

  const config = FEATURE_INTROS[featureKey];

  useEffect(() => {
    if (!config) return;
    if (forceShow || !hasSeenFeatureIntro(featureKey)) {
      setVisible(true);
    } else {
      // Already seen — skip straight to onDone
      onDone();
    }
  }, [featureKey, forceShow]);

  // Typewriter effect for Watt's message
  useEffect(() => {
    if (!visible || !config) return;
    setWattTyped("");
    let i = 0;
    const full = config.wattSays;
    const interval = setInterval(() => {
      i++;
      setWattTyped(full.slice(0, i));
      if (i >= full.length) clearInterval(interval);
    }, 18);
    return () => clearInterval(interval);
  }, [visible, config]);

  const handleDone = () => {
    markFeatureIntroSeen(featureKey);
    setVisible(false);
    onDone();
  };

  const handleDismiss = () => {
    markFeatureIntroSeen(featureKey);
    setVisible(false);
    onDismiss?.();
  };

  if (!visible || !config) return null;

  return (
    <div
      className="fixed inset-0 z-[600] flex items-center justify-center"
      style={{ background: "rgba(10,25,15,0.65)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) handleDismiss(); }}
    >
      <FadeIn delay={0} duration={250}>
        <div
          className="w-full max-w-md mx-4 rounded-3xl overflow-hidden"
          style={{ background: "#fff", border: "1px solid #e0dbd0" }}
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4">
            <div className="flex items-start gap-4 mb-5">
              {/* Watt avatar */}
              <div
                className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0"
                style={{ background: `${config.iconColor}12`, border: `1px solid ${config.iconColor}20` }}
              >
                <i className={`${config.icon} text-xl`} style={{ color: config.iconColor }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: config.iconColor }}>Watt</span>
                  <span
                    className="w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ background: "#22c55e" }}
                  />
                </div>
                <h2 className="text-lg font-extrabold leading-tight" style={{ color: "#1c2b1e" }}>
                  {config.title}
                </h2>
              </div>
              <button
                onClick={handleDismiss}
                className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                style={{ color: "#a0b0a4" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* Watt's message — typewriter */}
            <div
              className="rounded-2xl px-4 py-3.5 mb-5"
              style={{ background: `${config.iconColor}06`, border: `1px solid ${config.iconColor}15` }}
            >
              <p className="text-sm leading-relaxed" style={{ color: "#3a4a3c" }}>
                {wattTyped}
                {wattTyped.length < config.wattSays.length && (
                  <span className="inline-block w-0.5 h-4 ml-0.5 align-middle animate-pulse" style={{ background: config.iconColor }} />
                )}
              </p>
            </div>

            {/* Bullets */}
            <div className="flex flex-col gap-2.5 mb-6">
              {config.bullets.map((b, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                    style={{ background: `${config.iconColor}10` }}
                  >
                    <i className={`${b.icon} text-xs`} style={{ color: config.iconColor }} />
                  </div>
                  <p className="text-sm leading-snug" style={{ color: "#5a6b5c" }}>{b.text}</p>
                </div>
              ))}
            </div>

            {/* CTA */}
            <button
              onClick={handleDone}
              className="w-full py-3.5 rounded-2xl text-sm font-bold text-white cursor-pointer transition-all hover:opacity-90 flex items-center justify-center gap-2 whitespace-nowrap"
              style={{ background: `linear-gradient(135deg, ${config.iconColor} 0%, #0f3d26 100%)` }}
            >
              <i className="ri-arrow-right-line text-sm" />
              {config.ctaLabel}
            </button>

            {config.shortcut && (
              <p className="text-center text-[10px] mt-3" style={{ color: "#c0c8be" }}>
                Tip: press <kbd className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: "#f0ece4", color: "#6b7c6e" }}>{config.shortcut}</kbd> anywhere to open this instantly
              </p>
            )}
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
