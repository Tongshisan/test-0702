import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

const DEMO_KEY = "offgrid_demo_mode";
const STALE_DISMISSED_KEY = "offgrid_stale_sample_dismissed";

export function isDemoMode(): boolean {
  try {
    return sessionStorage.getItem(DEMO_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDemoMode(active: boolean): void {
  try {
    if (active) sessionStorage.setItem(DEMO_KEY, "true");
    else sessionStorage.removeItem(DEMO_KEY);
  } catch { /* noop */ }
}

export function clearDemoData(): void {
  setDemoMode(false);
  try {
    const systems = safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as { name?: string }[]);
    const cleaned = systems.filter((s) => !s.name?.includes("(Sample)") && !s.name?.includes("(Demo)"));
    localStorage.setItem("offgrid_systems_v2", JSON.stringify(cleaned));
    const profiles = safeParseJson(localStorage.getItem("offgrid_location_profiles_v2"), [] as { name?: string }[]);
    const cleanedProfiles = profiles.filter((p) => !p.name?.includes("Sample") && !p.name?.includes("Demo"));
    localStorage.setItem("offgrid_location_profiles_v2", JSON.stringify(cleanedProfiles));
  } catch { /* noop */ }
}

/** Returns true if any sample/demo systems are 30+ days old */
export function hasStaleSampleData(): boolean {
  try {
    const dismissed = localStorage.getItem(STALE_DISMISSED_KEY);
    if (dismissed) return false;
    const systems = safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as { name?: string; createdAt?: string }[]);
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return systems.some((s) => {
      const isSample = s.name?.includes("(Sample)") || s.name?.includes("(Demo)");
      if (!isSample) return false;
      const created = s.createdAt ? new Date(s.createdAt).getTime() : 0;
      return created < thirtyDaysAgo;
    });
  } catch {
    return false;
  }
}

export function dismissStaleSamplePrompt(): void {
  try {
    localStorage.setItem(STALE_DISMISSED_KEY, "true");
  } catch { /* noop */ }
}

// ── Demo Mode Banner (shown during active demo session) ───────────────────────
interface DemoModeBannerProps {
  onClear?: () => void;
  /** "light" (default) for cream pages, "dark" for dark-background pages like the wizard */
  variant?: "light" | "dark";
}

export default function DemoModeBanner({ onClear, variant = "light" }: DemoModeBannerProps) {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Only show for guests — logged-in users never see demo banners
    setVisible(!user && isDemoMode() && !dismissed);
  }, [user, dismissed]);

  if (!visible) return null;

  const handleClear = () => {
    clearDemoData();
    setDismissed(true);
    onClear?.();
  };

  const isDark = variant === "dark";

  return (
    <div
      className="w-full border-b px-4 py-3"
      style={isDark
        ? { background: "rgba(232,160,32,0.08)", borderColor: "rgba(232,160,32,0.18)" }
        : { background: "rgba(232,160,32,0.06)", borderColor: "rgba(232,160,32,0.2)" }
      }
    >
      <div className="max-w-6xl mx-auto flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: "rgba(232,160,32,0.15)", border: "1px solid rgba(232,160,32,0.3)" }}
          >
            <i className="ri-eye-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <div className="min-w-0">
            <p
              className="text-xs font-bold leading-tight"
              style={{ color: isDark ? "rgba(255,255,255,0.85)" : "#1c2b1e" }}
            >
              You&apos;re exploring a sample build
            </p>
            <p
              className="text-[11px] leading-tight hidden sm:block"
              style={{ color: isDark ? "rgba(255,255,255,0.45)" : "#6b7c6e" }}
            >
              This is demo data — sign up free to save your own real build and keep your work.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            to="/auth"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-user-add-line text-xs" />
            Sign up free — save your own
          </Link>
          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap"
            style={{
              borderColor: "rgba(232,160,32,0.35)",
              color: "#e8a020",
              background: isDark ? "rgba(232,160,32,0.08)" : "transparent",
            }}
          >
            <i className="ri-delete-bin-line text-xs" />
            Clear sample
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Stale Sample Data Prompt (shown on login if sample data is 30+ days old) ──
interface StaleSamplePromptProps {
  onClear?: () => void;
}

export function StaleSamplePrompt({ onClear }: StaleSamplePromptProps) {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only show for guests — logged-in users never see sample data prompts
    setVisible(!user && hasStaleSampleData());
  }, [user]);

  if (!visible) return null;

  const handleClear = () => {
    clearDemoData();
    dismissStaleSamplePrompt();
    setVisible(false);
    onClear?.();
  };

  const handleKeep = () => {
    dismissStaleSamplePrompt();
    setVisible(false);
  };

  return (
    <div className="w-full border-b px-4 py-3" style={{ background: "rgba(232,160,32,0.05)", borderColor: "rgba(232,160,32,0.15)" }}>
      <div className="max-w-6xl mx-auto flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.1)", border: "1px solid rgba(232,160,32,0.2)" }}>
            <i className="ri-time-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold leading-tight" style={{ color: "#1c2b1e" }}>Old sample data found</p>
            <p className="text-[11px] leading-tight hidden sm:block" style={{ color: "#6b7c6e" }}>
              You have sample builds from 30+ days ago. Clear them to keep things tidy.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ background: "#e8a020" }}
          >
            <i className="ri-delete-bin-line text-xs" />
            Clear old samples
          </button>
          <button
            onClick={handleKeep}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap"
            style={{ borderColor: "rgba(232,160,32,0.25)", color: "#e8a020" }}
          >
            Keep them
          </button>
        </div>
      </div>
    </div>
  );
}
