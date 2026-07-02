/**
 * TierUpsellModal — Shows when a user clicks a locked tab
 * Displays tier info and a link to pricing
 */

import { useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";

interface Props {
  open: boolean;
  tabLabel: string;
  tabIcon: string;
  lockedLabel: string;
  currentTier: string;
  requiredTier: string;
  onClose: () => void;
}

const TIER_INFO: Record<string, { label: string; color: string; desc: string }> = {
  builder:   { label: "Builder",   color: "var(--color-build)",    desc: "Unlock the full build experience — cable sizing, wiring diagrams, build tracking, and component recommendations." },
  traveller: { label: "Traveller", color: "var(--color-travel)",   desc: "Unlock trip planning, campsite finder, live monitoring, solar forecasting, and offline packs." },
  vanlifer:  { label: "Vanlifer",  color: "var(--color-learn)",    desc: "Get everything — all Builder + all Traveller features plus AI debrief, convoy mode, and priority support." },
};

export default function TierUpsellModal({ open, tabLabel, tabIcon, lockedLabel, currentTier, requiredTier, onClose }: Props) {
  const navigate = useNavigate();

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, handleKeyDown]);

  const tierInfo = TIER_INFO[requiredTier] ?? TIER_INFO.builder;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.5)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-md rounded-2xl border overflow-hidden"
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-surface-border)",
          animation: "modalEnter 250ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b flex items-start gap-4" style={{ borderColor: "var(--color-surface-border)" }}>
          <div
            className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `color-mix(in srgb, ${tierInfo.color} 12%, transparent)` }}
          >
            <i className={`${tabIcon} text-xl`} style={{ color: tierInfo.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
              {tabLabel} tab
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {lockedLabel}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 transition-all hover:opacity-70"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Tier badge */}
          <div
            className="rounded-xl p-4"
            style={{ background: `color-mix(in srgb, ${tierInfo.color} 6%, transparent)`, border: `1px solid color-mix(in srgb, ${tierInfo.color} 18%, transparent)` }}
          >
            <div className="flex items-center gap-2 mb-2">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-md"
                style={{ background: `color-mix(in srgb, ${tierInfo.color} 15%, transparent)` }}
              >
                <i className="ri-vip-crown-line text-xs" style={{ color: tierInfo.color }} />
              </div>
              <span className="text-xs font-black" style={{ color: tierInfo.color }}>
                {tierInfo.label}
              </span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                required
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {tierInfo.desc}
            </p>
          </div>

          {/* Current tier */}
          <div className="flex items-center gap-2 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-user-line" />
            <span>You&apos;re on <strong style={{ color: "var(--color-ink)" }}>{currentTier}</strong></span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex items-center justify-end gap-3" style={{ borderColor: "var(--color-surface-border)" }}>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
          >
            Not now
          </button>
          <button
            onClick={() => { onClose(); navigate("/pricing"); }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: tierInfo.color }}
          >
            <i className="ri-arrow-right-up-line" />
            See plans
          </button>
        </div>
      </div>

      <style>{`
        @keyframes modalEnter {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}