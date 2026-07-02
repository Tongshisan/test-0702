/**
 * SampleRigBanner — Reusable dismissible banner for preview mode
 *
 * Shows on any page when the user is viewing sample/demo data instead of
 * their own rig. Dismissible for 7 days. Always offers a path to create
 * their real rig.
 */

import { useState, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface SampleRigBannerProps {
  rigName?: string;
  rigType?: string;
  onDismiss?: () => void;
}

const DISMISS_KEY = "offgrid_sample_banner_dismissed";
const DISMISS_DURATION = 7 * 24 * 60 * 60 * 1000;

export default function SampleRigBanner({
  rigName = "Sprinter Van Rig",
  rigType = "van",
  onDismiss,
}: SampleRigBannerProps) {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw) {
        const age = Date.now() - parseInt(raw, 10);
        if (age < DISMISS_DURATION) {
          setDismissed(true);
        } else {
          localStorage.removeItem(DISMISS_KEY);
        }
      }
    } catch { /* ignore */ }
  }, []);

  const handleDismiss = useCallback(() => {
    setAnimating(true);
    setTimeout(() => {
      setDismissed(true);
      try {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch { /* ignore */ }
      onDismiss?.();
    }, 300);
  }, [onDismiss]);

  // NEVER show for logged-in users — this is a guest-only banner
  if (user) return null;
  if (dismissed) return null;

  return (
    <div
      className="sticky top-0 z-50 border-b px-4 py-3 transition-all duration-300"
      style={{
        background: "color-mix(in srgb, var(--color-build) 6%, #faf8f4)",
        borderColor: "color-mix(in srgb, var(--color-build) 20%, transparent)",
        opacity: animating ? 0 : 1,
        transform: animating ? "translateY(-100%)" : "translateY(0)",
      }}
    >
      <div className="max-w-5xl mx-auto flex items-center gap-3 flex-wrap">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{
            background: "color-mix(in srgb, var(--color-build) 12%, transparent)",
            border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)",
          }}
        >
          <i className="ri-eye-line text-xs" style={{ color: "var(--color-build)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold leading-tight" style={{ color: "#1c2b1e" }}>
            You&apos;re seeing sample data from a typical {rigType} rig
          </p>
          <p className="text-[11px] leading-tight hidden sm:block" style={{ color: "#6b7c6e" }}>
            Create your own rig to get real results — takes 60 seconds, no credit card
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            to="/rigs"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white whitespace-nowrap cursor-pointer transition-all"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-line text-xs" />
            Create My Rig
          </Link>
          <button
            onClick={handleDismiss}
            className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
            style={{ color: "#a0b0a4" }}
          >
            <i className="ri-close-line text-xs" />
            <span className="hidden sm:inline">Keep exploring</span>
          </button>
        </div>
      </div>
    </div>
  );
}