/**
 * FirstContributionCeremony
 *
 * The single most important moment in the contribution system.
 * Fires when a user submits their FIRST contribution of any type.
 * Confetti burst + tier badge reveal + "You're now a Scout" + what's next.
 *
 * Usage:
 *   import { fireFirstContributionCeremony } from "@/components/feature/FirstContributionCeremony";
 *   fireFirstContributionCeremony({ type: "answer", pts: 12 });
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { fireConfetti } from "@/components/feature/CelebrationConfetti";

export interface FirstContributionPayload {
  type: "answer" | "build" | "report" | "price" | "campsite" | "experience" | "spec";
  pts: number;
}

const TYPE_META: Record<string, { icon: string; color: string; label: string; next: string }> = {
  answer:     { icon: "ri-question-answer-line", color: "#22c55e", label: "answered your first question", next: "Answer 5 more to reach Spotter" },
  build:      { icon: "ri-car-line",             color: "#f97316", label: "shared your first build",     next: "Share 2 more builds to earn 24 pts" },
  report:     { icon: "ri-shield-star-line",     color: "#ef4444", label: "filed your first report",     next: "Verified reports earn 50 pts each" },
  price:      { icon: "ri-price-tag-3-line",     color: "#a78bfa", label: "reported your first price",   next: "Report 10 prices to reach Spotter" },
  campsite:   { icon: "ri-tent-line",            color: "#e8a020", label: "added your first campsite",   next: "Add 3 more campsites for 45 pts" },
  experience: { icon: "ri-book-open-line",       color: "#38bdf8", label: "wrote your first experience report", next: "Approved reports earn 15 pts each" },
  spec:       { icon: "ri-database-2-line",      color: "#6366f1", label: "verified your first spec",    next: "Spec corrections earn 30 pts each" },
};

export function fireFirstContributionCeremony(payload: FirstContributionPayload) {
  window.dispatchEvent(new CustomEvent("offgrid:first-contribution", { detail: payload }));
}

export default function FirstContributionCeremony() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<FirstContributionPayload | null>(null);
  const [phase, setPhase] = useState<"enter" | "visible" | "exit">("enter");

  const close = useCallback(() => {
    setPhase("exit");
    setTimeout(() => { setOpen(false); setPayload(null); setPhase("enter"); }, 350);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<FirstContributionPayload>).detail;
      // Only fire once per session per type
      const key = `offgrid_first_contrib_${detail.type}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      setPayload(detail);
      setOpen(true);
      setTimeout(() => setPhase("visible"), 50);
      // Fire confetti
      setTimeout(() => fireConfetti(window.innerWidth / 2, window.innerHeight / 2), 200);
    };
    window.addEventListener("offgrid:first-contribution", handler);
    return () => window.removeEventListener("offgrid:first-contribution", handler);
  }, []);

  if (!open || !payload) return null;

  const meta = TYPE_META[payload.type] ?? TYPE_META.answer;

  return (
    <div
      className="fixed inset-0 z-[9995] flex items-center justify-center px-4"
      style={{
        background: phase === "visible" ? "color-mix(in srgb, #000 60%, transparent)" : "transparent",
        transition: "background 0.35s ease",
        backdropFilter: phase === "visible" ? "blur(4px)" : "none",
      }}
      onClick={close}
    >
      <div
        className="relative max-w-md w-full rounded-3xl overflow-hidden"
        style={{
          background: "#0f1a0f",
          border: `1px solid ${meta.color}30`,
          transform: phase === "visible" ? "scale(1) translateY(0)" : "scale(0.9) translateY(20px)",
          opacity: phase === "visible" ? 1 : 0,
          transition: "transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.35s ease",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top glow */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 rounded-full pointer-events-none"
          style={{ background: `radial-gradient(ellipse, ${meta.color}25 0%, transparent 70%)`, filter: "blur(20px)" }}
        />

        <div className="relative px-8 py-8 text-center">
          {/* Icon */}
          <div
            className="w-20 h-20 flex items-center justify-center rounded-3xl mx-auto mb-5"
            style={{ background: `${meta.color}15`, border: `1px solid ${meta.color}25` }}
          >
            <i className={`${meta.icon} text-4xl`} style={{ color: meta.color }} />
          </div>

          {/* Badge */}
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-4"
            style={{ background: `${meta.color}15`, border: `1px solid ${meta.color}25` }}
          >
            <i className="ri-seedling-line text-xs" style={{ color: meta.color }} />
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: meta.color }}>
              You&apos;re now a Scout
            </span>
          </div>

          {/* Headline */}
          <h2 className="text-2xl font-black text-white mb-2 leading-tight">
            First contribution!
          </h2>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.55)" }}>
            You just {meta.label}
          </p>
          <p className="text-lg font-black mb-5" style={{ color: meta.color }}>
            +{payload.pts} pts
          </p>

          {/* What's next */}
          <div
            className="rounded-2xl px-5 py-4 mb-6 text-left"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
          >
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.3)" }}>
              What&apos;s next
            </p>
            <p className="text-sm font-semibold text-white mb-1">{meta.next}</p>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
              Reach 100 pts to become a Spotter — your contributions start carrying more weight.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => { close(); navigate("/contribute"); }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: meta.color }}
            >
              <i className="ri-heart-3-line" />
              See all ways to contribute
            </button>
            <button
              onClick={close}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.04)" }}
            >
              Keep going
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
