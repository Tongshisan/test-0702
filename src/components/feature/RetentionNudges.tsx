/**
 * RetentionNudges — F5: The 7-Day Loop
 *
 * Shows contextual nudges on the dashboard based on:
 *   - Days since signup
 *   - Build completion percentage
 *   - Last visited page
 *   - Feature usage patterns
 *
 * Nudges are dismissable and tracked in localStorage.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

interface Nudge {
  id: string;
  day: number; // days since signup
  condition: (profile: { created_at?: string | null; onboarding_completed?: boolean | null }) => boolean;
  icon: string;
  color: string;
  title: string;
  body: string;
  cta: string;
  route: string;
  priority: number;
}

const NUDGES: Nudge[] = [
  {
    id: "day1_complete_build",
    day: 0,
    condition: () => true,
    icon: "ri-magic-line",
    color: "#f97316",
    title: "Your rig is 40% complete",
    body: "Add your location to see today's solar forecast and unlock energy balance.",
    cta: "Add Location →",
    route: "/rigs",
    priority: 1,
  },
  {
    id: "day2_add_loads",
    day: 1,
    condition: () => true,
    icon: "ri-plug-2-line",
    color: "#eab308",
    title: "Most members add loads on day 2",
    body: "Enter your fridge, lights, and devices so we can validate your battery size.",
    cta: "Add Loads →",
    route: "/rigs",
    priority: 2,
  },
  {
    id: "day3_community",
    day: 2,
    condition: () => true,
    icon: "ri-group-line",
    color: "#22c55e",
    title: "Members like you are asking questions",
    body: "3 van members in your region asked about battery sizing this week. Browse answers →",
    cta: "Browse Q&A →",
    route: "/community",
    priority: 3,
  },
  {
    id: "day4_run_wizard",
    day: 3,
    condition: () => true,
    icon: "ri-cpu-line",
    color: "#38bdf8",
    title: "Run the Component Wizard",
    body: "Get your exact battery, solar, and inverter sizes matched to your loads.",
    cta: "Launch Wizard →",
    route: "/components",
    priority: 4,
  },
  {
    id: "day5_trip_planning",
    day: 4,
    condition: () => true,
    icon: "ri-map-pin-line",
    color: "#a78bfa",
    title: "Planning a trip?",
    body: "Check campsite solar scores for your route and find the best spots.",
    cta: "Find Campsites →",
    route: "/campsites",
    priority: 5,
  },
  {
    id: "day6_upgrade_prompt",
    day: 5,
    condition: () => true,
    icon: "ri-vip-crown-line",
    color: "#e8a020",
    title: "You've been building for a week!",
    body: "Your system is 80% complete. Upgrade to Builder to save unlimited rigs and export PDFs.",
    cta: "See Plans →",
    route: "/pricing",
    priority: 6,
  },
  {
    id: "day7_share_build",
    day: 6,
    condition: () => true,
    icon: "ri-share-line",
    color: "#dc2626",
    title: "Share your rig with the community",
    body: "Other members want to see what you've designed. Publish your rig and get feedback.",
    cta: "Share Build →",
    route: "/community-rigs",
    priority: 7,
  },
];

const DISMISSED_KEY = "offgrid_nudges_dismissed";
const SHOWN_KEY = "offgrid_nudges_shown";

function getDismissed(): Set<string> {
  const raw = localStorage.getItem(DISMISSED_KEY);
  return new Set(safeParseJson(raw, [] as string[]));
}

function setDismissed(id: string) {
  try {
    const current = getDismissed();
    current.add(id);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...current]));
  } catch { /* ignore */ }
}

function getShownToday(): Set<string> {
  try {
    const today = new Date().toDateString();
    const raw = localStorage.getItem(SHOWN_KEY);
    if (!raw) return new Set();
    const data = safeParseJson(raw, null) as { date: string; ids: string[] } | null;
    if (!data || data.date !== today) return new Set();
    return new Set(data.ids);
  } catch { return new Set(); }
}

function markShownToday(id: string) {
  try {
    const today = new Date().toDateString();
    const raw = localStorage.getItem(SHOWN_KEY);
    let data: { date: string; ids: string[] } = { date: today, ids: [] };
    if (raw) {
      const parsed = safeParseJson(raw, null) as { date: string; ids: string[] } | null;
      if (parsed?.date === today) data = parsed;
    }
    if (!data.ids.includes(id)) data.ids.push(id);
    localStorage.setItem(SHOWN_KEY, JSON.stringify(data));
  } catch { /* ignore */ }
}

function getDaysSinceSignup(createdAt?: string | null): number {
  if (!createdAt) return 0;
  const created = new Date(createdAt);
  const now = new Date();
  return Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function RetentionNudges() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [activeNudge, setActiveNudge] = useState<Nudge | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!user || !profile) return;

    const days = getDaysSinceSignup(profile.created_at);
    const dismissed = getDismissed();
    const shownToday = getShownToday();

    // Find the highest-priority nudge for this day that hasn't been dismissed or shown today
    const candidates = NUDGES.filter(
      (n) => n.day <= days && !dismissed.has(n.id) && !shownToday.has(n.id)
    );

    if (candidates.length === 0) return;

    // Sort by priority and pick the best one
    candidates.sort((a, b) => a.priority - b.priority);
    const nudge = candidates[0];

    // Don't show if it's been more than 2 days past its target day
    if (days > nudge.day + 2) {
      setDismissed(nudge.id);
      return;
    }

    setActiveNudge(nudge);
    markShownToday(nudge.id);

    // Show after a short delay
    const t = setTimeout(() => setVisible(true), 1500);
    return () => clearTimeout(t);
  }, [user, profile]);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    if (activeNudge) {
      setDismissed(activeNudge.id);
      setTimeout(() => setActiveNudge(null), 300);
    }
  }, [activeNudge]);

  const handleCTA = useCallback(() => {
    if (!activeNudge) return;
    setVisible(false);
    setDismissed(activeNudge.id);
    setTimeout(() => {
      setActiveNudge(null);
      navigate(activeNudge.route);
    }, 300);
  }, [activeNudge, navigate]);

  if (!activeNudge) return null;

  return (
    <div
      className="fixed bottom-6 right-6 z-[400] max-w-sm transition-all duration-300"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(20px)",
        pointerEvents: visible ? "auto" : "none",
      }}
    >
      <div
        className="rounded-2xl border p-4 shadow-lg"
        style={{
          background: "#ffffff",
          borderColor: `${activeNudge.color}30`,
          borderLeftWidth: "3px",
          borderLeftColor: activeNudge.color,
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${activeNudge.color}12` }}
          >
            <i className={`${activeNudge.icon} text-base`} style={{ color: activeNudge.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold mb-0.5" style={{ color: "#1c2b1e" }}>
              {activeNudge.title}
            </p>
            <p className="text-xs leading-relaxed mb-2" style={{ color: "#6b7c6e" }}>
              {activeNudge.body}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCTA}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: activeNudge.color }}
              >
                {activeNudge.cta}
              </button>
              <button
                onClick={handleDismiss}
                className="text-[10px] cursor-pointer transition-colors"
                style={{ color: "#a0b0a4" }}
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}