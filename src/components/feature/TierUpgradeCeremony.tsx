/**
 * TierUpgradeCeremony
 *
 * Full-screen moment when a user crosses a tier threshold.
 * Scout → Spotter → Sleuth → Guardian → Sentinel
 * Shows new tier badge, what they've unlocked, shareable card.
 *
 * Usage:
 *   import { fireTierUpgradeCeremony } from "@/components/feature/TierUpgradeCeremony";
 *   fireTierUpgradeCeremony({ oldTier: "scout", newTier: "spotter", totalPts: 105 });
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { fireConfetti } from "@/components/feature/CelebrationConfetti";

export interface TierUpgradePayload {
  oldTier: string;
  newTier: string;
  totalPts: number;
}

const TIER_META: Record<string, {
  icon: string;
  color: string;
  headline: string;
  description: string;
  unlocks: string[];
  nextGoal: string;
}> = {
  spotter: {
    icon: "ri-eye-line",
    color: "#38bdf8",
    headline: "You&apos;re a Spotter now",
    description: "The community is starting to recognise your name. Your contributions carry more weight.",
    unlocks: ["Spotter badge on your profile", "Spec correction submissions", "Fact check challenges", "Priority support queue"],
    nextGoal: "500 pts to become a Sleuth",
  },
  sleuth: {
    icon: "ri-search-eye-line",
    color: "#f97316",
    headline: "You&apos;re a Sleuth now",
    description: "You&apos;re a trusted contributor. Your reports are fast-tracked in the review queue.",
    unlocks: ["Sleuth badge on your profile", "Peer review access", "Early feature previews", "Changelog credits"],
    nextGoal: "1,000 pts to become a Guardian",
  },
  guardian: {
    icon: "ri-shield-user-line",
    color: "#e8a020",
    headline: "You&apos;re a Guardian now",
    description: "You help maintain the quality of the platform. You can now approve low-risk corrections.",
    unlocks: ["Guardian badge on your profile", "Approve low-risk spec corrections", "Community moderation tools", "Monthly Guardian digest", "Premium fee waiver (stay active)"],
    nextGoal: "2,500 pts to become a Sentinel",
  },
  sentinel: {
    icon: "ri-star-line",
    color: "#ef4444",
    headline: "You&apos;re a Sentinel",
    description: "The highest tier. You&apos;re part of the advisory group that shapes the platform&apos;s future.",
    unlocks: ["Sentinel badge everywhere you appear", "Advisory board access", "Direct input on roadmap", "Profile highlight in Hall of Fame", "Premium permanently waived"],
    nextGoal: "You&apos;ve reached the top. Thank you.",
  },
};

export function fireTierUpgradeCeremony(payload: TierUpgradePayload) {
  window.dispatchEvent(new CustomEvent("offgrid:tier-upgrade", { detail: payload }));
}

export default function TierUpgradeCeremony() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<TierUpgradePayload | null>(null);
  const [phase, setPhase] = useState<"enter" | "visible" | "exit">("enter");
  const [copied, setCopied] = useState(false);

  const close = useCallback(() => {
    setPhase("exit");
    setTimeout(() => { setOpen(false); setPayload(null); setPhase("enter"); }, 350);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<TierUpgradePayload>).detail;
      setPayload(detail);
      setOpen(true);
      setTimeout(() => setPhase("visible"), 50);
      setTimeout(() => fireConfetti(window.innerWidth / 2, window.innerHeight / 3), 300);
      setTimeout(() => fireConfetti(window.innerWidth * 0.2, window.innerHeight / 2), 600);
      setTimeout(() => fireConfetti(window.innerWidth * 0.8, window.innerHeight / 2), 900);
    };
    window.addEventListener("offgrid:tier-upgrade", handler);
    return () => window.removeEventListener("offgrid:tier-upgrade", handler);
  }, []);

  const handleShare = useCallback(() => {
    if (!payload) return;
    const meta = TIER_META[payload.newTier];
    const text = `I just became a ${payload.newTier.charAt(0).toUpperCase() + payload.newTier.slice(1)} on DIY Off-Grid Advisor — ${payload.totalPts} contribution points. ${meta?.nextGoal ?? ""} diyoffgridadvisor.com/contribute`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {});
  }, [payload]);

  if (!open || !payload) return null;

  const meta = TIER_META[payload.newTier];
  if (!meta) return null;

  return (
    <div
      className="fixed inset-0 z-[9994] flex items-center justify-center px-4"
      style={{
        background: phase === "visible" ? "color-mix(in srgb, #000 75%, transparent)" : "transparent",
        transition: "background 0.35s ease",
        backdropFilter: phase === "visible" ? "blur(6px)" : "none",
      }}
      onClick={close}
    >
      <div
        className="relative max-w-lg w-full rounded-3xl overflow-hidden"
        style={{
          background: "#0a1a0a",
          border: `1px solid ${meta.color}35`,
          transform: phase === "visible" ? "scale(1) translateY(0)" : "scale(0.88) translateY(30px)",
          opacity: phase === "visible" ? 1 : 0,
          transition: "transform 0.45s cubic-bezier(0.34,1.56,0.64,1), opacity 0.35s ease",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient glow */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 pointer-events-none"
          style={{ background: `radial-gradient(ellipse, ${meta.color}30 0%, transparent 70%)`, filter: "blur(24px)" }}
        />

        <div className="relative px-8 py-8">
          {/* Old → New tier */}
          <div className="flex items-center justify-center gap-3 mb-6">
            <span className="text-xs font-bold capitalize" style={{ color: "rgba(255,255,255,0.3)" }}>
              {payload.oldTier}
            </span>
            <i className="ri-arrow-right-line text-sm" style={{ color: "rgba(255,255,255,0.2)" }} />
            <span
              className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full capitalize"
              style={{ background: `${meta.color}20`, color: meta.color, border: `1px solid ${meta.color}30` }}
            >
              {payload.newTier}
            </span>
          </div>

          {/* Big icon */}
          <div className="text-center mb-6">
            <div
              className="w-24 h-24 flex items-center justify-center rounded-3xl mx-auto mb-4"
              style={{
                background: `${meta.color}15`,
                border: `2px solid ${meta.color}30`,
              }}
            >
              <i className={`${meta.icon} text-5xl`} style={{ color: meta.color }} />
            </div>
            <h2
              className="text-2xl font-black text-white mb-2"
              dangerouslySetInnerHTML={{ __html: meta.headline }}
            />
            <p className="text-sm leading-relaxed max-w-sm mx-auto" style={{ color: "rgba(255,255,255,0.5)" }}
              dangerouslySetInnerHTML={{ __html: meta.description }}
            />
            <p className="text-base font-black mt-3" style={{ color: meta.color }}>
              {payload.totalPts.toLocaleString()} pts total
            </p>
          </div>

          {/* Unlocks */}
          <div
            className="rounded-2xl p-5 mb-5"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "rgba(255,255,255,0.3)" }}>
              You&apos;ve unlocked
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {meta.unlocks.map((unlock) => (
                <div key={unlock} className="flex items-center gap-2">
                  <div
                    className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                    style={{ background: `${meta.color}20` }}
                  >
                    <i className="ri-check-line text-[10px]" style={{ color: meta.color }} />
                  </div>
                  <span className="text-xs font-semibold text-white/70">{unlock}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Next goal */}
          <p className="text-center text-xs mb-5" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-flag-line mr-1.5" />
            {meta.nextGoal}
          </p>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                onClick={() => { close(); navigate("/profile?tab=contribution"); }}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: meta.color }}
              >
                <i className="ri-user-3-line" />
                View my profile
              </button>
              <button
                onClick={handleShare}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                style={{
                  background: copied ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.06)",
                  color: copied ? "#22c55e" : "rgba(255,255,255,0.6)",
                  border: `1px solid ${copied ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.1)"}`,
                }}
              >
                <i className={copied ? "ri-check-line" : "ri-share-line"} />
                {copied ? "Copied!" : "Share"}
              </button>
            </div>
            <button
              onClick={close}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: "rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.03)" }}
            >
              Keep contributing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
