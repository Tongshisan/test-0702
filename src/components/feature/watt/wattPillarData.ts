/**
 * Watt Pillar Data — 7 pillars mapped to tier-gated questions
 *
 * Design:
 * - 7 pillars = 7 core areas Watt covers
 * - Each load shows 6 of 7 (one hidden, cycles per session)
 * - Locked pillars show upgrade CTA instead of going to AI
 * - AI responses are gated client-side before hitting the edge function
 */

import type { FeatureKey } from "@/hooks/useFeatureAccess";

export interface PillarQuestion {
  pillarId: string;
  pillarLabel: string;
  pillarIcon: string;
  pillarColor: string;
  question: string;
  featureGate: FeatureKey | null;
  requiredTier: string;
  ctaPath: string;
  ctaLabel: string;
}

export const PILLAR_QUESTIONS: PillarQuestion[] = [
  {
    pillarId: "plan",
    pillarLabel: "Plan It",
    pillarIcon: "ri-compass-3-line",
    pillarColor: "#c8860a",
    question: "What size battery and solar do I need for my rig?",
    featureGate: null,
    requiredTier: "scout",
    ctaPath: "/pricing",
    ctaLabel: "Upgrade to Builder",
  },
  {
    pillarId: "understand",
    pillarLabel: "Understand It",
    pillarIcon: "ri-book-open-line",
    pillarColor: "#0891b2",
    question: "Explain how MPPT charge controllers work and why I need one",
    featureGate: null,
    requiredTier: "scout",
    ctaPath: "/pricing",
    ctaLabel: "Upgrade to Builder",
  },
  {
    pillarId: "build",
    pillarLabel: "Build It",
    pillarIcon: "ri-hammer-line",
    pillarColor: "#8b5cf6",
    question: "Walk me through wiring my solar panels to my battery safely",
    featureGate: "build_guide",
    requiredTier: "builder",
    ctaPath: "/pricing",
    ctaLabel: "Unlock Build Guide — Builder tier",
  },
  {
    pillarId: "monitor",
    pillarLabel: "Monitor It",
    pillarIcon: "ri-pulse-line",
    pillarColor: "#22c55e",
    question: "Why is my battery draining faster than it used to?",
    featureGate: "live_dashboard",
    requiredTier: "traveller",
    ctaPath: "/pricing",
    ctaLabel: "Unlock Monitoring — Traveller tier",
  },
  {
    pillarId: "live",
    pillarLabel: "Live With It",
    pillarIcon: "ri-map-2-line",
    pillarColor: "#f97316",
    question: "Will my system handle a 5-day trip to the mountains?",
    featureGate: "trip_mode",
    requiredTier: "traveller",
    ctaPath: "/pricing",
    ctaLabel: "Unlock Trip Mode — Traveller tier",
  },
  {
    pillarId: "connect",
    pillarLabel: "Connect",
    pillarIcon: "ri-group-line",
    pillarColor: "#ec4899",
    question: "What are other builders with my van setup using for power?",
    featureGate: null,
    requiredTier: "scout",
    ctaPath: "/pricing",
    ctaLabel: "Upgrade to Builder",
  },
  {
    pillarId: "support",
    pillarLabel: "Support",
    pillarIcon: "ri-robot-2-line",
    pillarColor: "#ef4444",
    question: "Check my build for any safety issues or red flags",
    featureGate: "component_wizard",
    requiredTier: "builder",
    ctaPath: "/pricing",
    ctaLabel: "Unlock Full Support — Builder tier",
  },
];

/**
 * Get which 6 of 7 questions to show this session.
 * Cycles deterministically using a session counter.
 */
export function getCycledQuestions(): PillarQuestion[] {
  try {
    const count = parseInt(sessionStorage.getItem("watt_open_load_count") ?? "0", 10);
    const hiddenIndex = count % PILLAR_QUESTIONS.length;
    sessionStorage.setItem("watt_open_load_count", String(count + 1));
    return PILLAR_QUESTIONS.filter((_, i) => i !== hiddenIndex);
  } catch {
    return PILLAR_QUESTIONS.slice(0, 6);
  }
}

/**
 * Check if a user's free-text question maps to a gated pillar.
 * Returns the matching pillar if the question is out of license scope.
 */
export function detectGatedPillar(
  text: string,
  userTier: string
): PillarQuestion | null {
  const lower = text.toLowerCase();
  for (const q of PILLAR_QUESTIONS) {
    if (!q.featureGate) continue;
    // Simple keyword matching per pillar
    const keywords: Record<string, string[]> = {
      build: ["wire", "wiring", "install", "crimp", "fuse", "build guide", "step by step"],
      monitor: ["drain", "draining", "monitor", "soc", "health", "dashboard", "tracking"],
      live: ["trip", "mountains", "route", "travel", "campsite", "autonomy", "days"],
      support: ["safety", "red flag", "check my build", "inspect", "compliance", "issue"],
    };
    const kws = keywords[q.pillarId] ?? [];
    const matched = kws.some((kw) => lower.includes(kw));
    if (matched) {
      // Check if user's tier is sufficient
      const tierRanks: Record<string, number> = {
        scout: 0,
        builder: 1,
        traveller: 2,
        vanlifer: 3,
        fleet: 4,
        installer: 4,
        admin: 99,
      };
      const userRank = tierRanks[userTier] ?? 0;
      const requiredRank = tierRanks[q.requiredTier] ?? 0;
      if (userRank < requiredRank) {
        return q;
      }
    }
  }
  return null;
}