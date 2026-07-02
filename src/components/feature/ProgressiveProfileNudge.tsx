/**
 * ProgressiveProfileNudge — Soft, one-at-a-time profile completion prompts
 *
 * After a user's first rig is created, softly asks for 1 more thing each session:
 *   Session 1: Profile photo
 *   Session 2: Camping style (weekend warrior / full-time / grey nomad)
 *   Session 3: Home region (for local community matching)
 *
 * Rules:
 *   - Only 1 nudge per session
 *   - Never shows more than once per 24h
 *   - Fully dismissible — dismissed nudges are skipped forever
 *   - Only shows when user has at least 1 rig (no empty-state fatigue)
 *   - Reads as a small soft card, not a modal — no blocking
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";

interface NudgeConfig {
  id: string;
  icon: string;
  color: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaRoute: string;
  ctaIcon: string;
}

const NUDGE_SEQUENCE: NudgeConfig[] = [
  {
    id: "profile_photo",
    icon: "ri-user-smile-line",
    color: "var(--color-community)",
    title: "Add a profile photo",
    body: "Members with photos get 3× more helpful responses from the community.",
    ctaLabel: "Add photo",
    ctaRoute: "/profile",
    ctaIcon: "ri-camera-line",
  },
  {
    id: "camping_style",
    icon: "ri-tent-line",
    color: "var(--color-travel)",
    title: "What's your camping style?",
    body: "Tell us — weekend warrior, grey nomad, or full-timer. We'll tailor our recommendations.",
    ctaLabel: "Set style",
    ctaRoute: "/profile?tab=preferences",
    ctaIcon: "ri-settings-line",
  },
  {
    id: "home_region",
    icon: "ri-map-pin-line",
    color: "var(--color-build)",
    title: "Where do you base out of?",
    body: "Your home region helps us match you with local community members and seasonal tips.",
    ctaLabel: "Set region",
    ctaRoute: "/profile?tab=preferences",
    ctaIcon: "ri-map-pin-2-line",
  },
];

const SESSION_KEY = "offgrid_profile_nudge_session";
const DISMISSED_KEY = "offgrid_profile_nudge_dismissed";
const LAST_SHOWN_KEY = "offgrid_profile_nudge_last_shown";
const NUDGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function getDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch { return new Set(); }
}

function addDismissed(id: string) {
  try {
    const set = getDismissed();
    set.add(id);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(Array.from(set)));
  } catch { /* noop */ }
}

function wasShownThisSession(): boolean {
  try { return !!sessionStorage.getItem(SESSION_KEY); } catch { return false; }
}

function markShownThisSession() {
  try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* noop */ }
}

function isOnCooldown(): boolean {
  try {
    const last = localStorage.getItem(LAST_SHOWN_KEY);
    if (!last) return false;
    return Date.now() - Number(last) < NUDGE_COOLDOWN_MS;
  } catch { return false; }
}

function markShownNow() {
  try { localStorage.setItem(LAST_SHOWN_KEY, String(Date.now())); } catch { /* noop */ }
}

export default function ProgressiveProfileNudge() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { allRigs } = useActiveRig();
  const [nudge, setNudge] = useState<NudgeConfig | null>(null);

  useEffect(() => {
    if (!user) return;
    if (allRigs.length === 0) return;
    if (wasShownThisSession()) return;
    if (isOnCooldown()) return;

    const dismissed = getDismissed();
    const next = NUDGE_SEQUENCE.find((n) => !dismissed.has(n.id));
    if (!next) return;

    // Defer render so it doesn't compete with LCP
    const timer = setTimeout(() => {
      setNudge(next);
      markShownThisSession();
      markShownNow();
    }, 3000);
    return () => clearTimeout(timer);
  }, [user, allRigs.length]);

  const handleDismiss = () => {
    if (nudge) addDismissed(nudge.id);
    setNudge(null);
  };

  const handleCta = () => {
    if (nudge) addDismissed(nudge.id);
    setNudge(null);
    if (nudge) navigate(nudge.ctaRoute);
  };

  if (!nudge) return null;

  return (
    <div
      className="mx-4 md:mx-6 mt-3 rounded-2xl border flex items-center gap-3 px-4 py-3 animate-fadeIn"
      style={{
        background: `color-mix(in srgb, ${nudge.color} 5%, var(--color-card))`,
        borderColor: `color-mix(in srgb, ${nudge.color} 20%, var(--color-border))`,
      }}
      role="complementary"
      aria-label={nudge.title}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
        style={{ background: `color-mix(in srgb, ${nudge.color} 14%, var(--color-surface))` }}
        aria-hidden="true"
      >
        <i className={`${nudge.icon} text-sm`} style={{ color: nudge.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold leading-tight" style={{ color: "var(--color-ink)" }}>
          {nudge.title}
        </p>
        <p className="text-[11px] leading-relaxed mt-0.5 line-clamp-1" style={{ color: "var(--color-ink-muted)" }}>
          {nudge.body}
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={handleCta}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap hover:opacity-90 transition-opacity"
          style={{ background: nudge.color }}
          aria-label={`${nudge.ctaLabel} — ${nudge.body}`}
        >
          <i className={`${nudge.ctaIcon} text-[10px]`} aria-hidden="true" />
          {nudge.ctaLabel}
        </button>
        <button
          onClick={handleDismiss}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-60 transition-opacity"
          style={{ color: "var(--color-ink-faint)" }}
          title="Dismiss"
          aria-label="Dismiss suggestion"
        >
          <i className="ri-close-line text-sm" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}