/**
 * FeatureTaste — Blur preview + partial unlock mechanic for locked features
 *
 * Shows a blurred/faded preview of locked content with a clear CTA to upgrade.
 * This is the "taste mechanic" — users can see what they're missing without full access.
 *
 * Variants:
 * - "blur" — blurs the children content with an overlay CTA
 * - "partial" — shows first N pixels then fades to CTA
 * - "teaser" — shows a small snippet with locked badge
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserTier } from "@/hooks/useUserTier";

export type TasteVariant = "blur" | "partial" | "teaser";

interface FeatureTasteProps {
  /** The feature name shown in the CTA */
  featureName: string;
  /** Short description of what unlocks */
  description?: string;
  /** Required tier: "pro" | "founding" */
  requiredTier?: "pro" | "founding";
  /** Variant of the taste mechanic */
  variant?: TasteVariant;
  /** How many pixels to show in partial mode */
  partialHeight?: number;
  /** The actual content (shown blurred or partially) */
  children: React.ReactNode;
  /** Whether to show the taste (if false, renders children normally) */
  locked?: boolean;
  /** Icon for the feature */
  icon?: string;
  /** Compact mode — less padding */
  compact?: boolean;
}

export default function FeatureTaste({
  featureName,
  description,
  requiredTier = "pro",
  variant = "blur",
  partialHeight = 120,
  children,
  locked = true,
  icon = "ri-lock-line",
  compact = false,
}: FeatureTasteProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tier } = useUserTier();
  const [hovered, setHovered] = useState(false);

  // If not actually locked (user has required tier), render normally
  const isActuallyLocked = (() => {
    if (!locked) return false;
    if (!user) return true;
    if (requiredTier === "founding") return tier !== "founding";
    if (requiredTier === "pro") return tier !== "pro" && tier !== "founding";
    return false;
  })();

  if (!isActuallyLocked) return <>{children}</>;

  const tierLabel = requiredTier === "founding" ? "Founding Member" : "Pro";
  const tierColor = requiredTier === "founding" ? "#f97316" : "#22c55e";
  const tierBg = requiredTier === "founding" ? "rgba(249,115,22,0.08)" : "rgba(34,197,94,0.08)";

  const handleUpgrade = () => {
    navigate("/pricing");
  };

  // ── Blur variant ──────────────────────────────────────────────────────────
  if (variant === "blur") {
    return (
      <div
        className="relative overflow-hidden rounded-2xl"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Blurred content */}
        <div
          className="transition-all duration-300"
          style={{
            filter: hovered ? "blur(6px)" : "blur(4px)",
            opacity: hovered ? 0.3 : 0.4,
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          {children}
        </div>

        {/* Overlay */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 transition-all duration-300"
          style={{
            background: hovered
              ? "color-mix(in srgb, #000 12%, transparent)"
              : "color-mix(in srgb, #000 6%, transparent)",
          }}
        >
          <div
            className="rounded-2xl border px-6 py-5 text-center max-w-xs mx-4"
            style={{
              background: "var(--color-card)",
              borderColor: `${tierColor}30`,
              backdropFilter: "blur(16px)",
            }}
          >
            <div
              className="w-10 h-10 mx-auto mb-3 flex items-center justify-center rounded-2xl"
              style={{ background: tierBg }}
            >
              <i className={`${icon} text-lg`} style={{ color: tierColor }} />
            </div>
            <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
              {featureName}
            </p>
            {description && (
              <p className="text-xs mb-3 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {description}
              </p>
            )}
            <span
              className="text-[9px] font-black px-2 py-1 rounded-full inline-block mb-3"
              style={{ background: tierBg, color: tierColor }}
            >
              {tierLabel} Feature
            </span>
            <button
              onClick={handleUpgrade}
              className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: tierColor }}
            >
              <i className="ri-arrow-up-circle-line mr-1" />
              Unlock {tierLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Partial variant ────────────────────────────────────────────────────────
  if (variant === "partial") {
    return (
      <div className="relative overflow-hidden rounded-2xl">
        {/* Partial content */}
        <div
          style={{
            maxHeight: partialHeight,
            overflow: "hidden",
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          {children}
        </div>

        {/* Fade + CTA */}
        <div
          className="relative"
          style={{
            marginTop: -40,
          }}
        >
          {/* Gradient fade */}
          <div
            className="h-16"
            style={{
              background:
                "linear-gradient(to bottom, transparent, var(--color-surface))",
              pointerEvents: "none",
            }}
          />
          {/* CTA card */}
          <div
            className={`rounded-2xl border ${compact ? "p-3" : "p-4"} flex flex-col items-center gap-2 text-center`}
            style={{
              background: "var(--color-card)",
              borderColor: `${tierColor}25`,
            }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: tierBg }}
              >
                <i className={`${icon} text-sm`} style={{ color: tierColor }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                {featureName}
              </p>
              <span
                className="text-[9px] font-black px-2 py-0.5 rounded-full"
                style={{ background: tierBg, color: tierColor }}
              >
                {tierLabel}
              </span>
            </div>
            {description && (
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                {description}
              </p>
            )}
            <button
              onClick={handleUpgrade}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: tierColor }}
            >
              Unlock {tierLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Teaser variant ─────────────────────────────────────────────────────────
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ borderColor: `${tierColor}20` }}
    >
      {/* Tiny content preview */}
      <div
        className="relative overflow-hidden"
        style={{ maxHeight: 60 }}
      >
        <div
          style={{
            filter: "blur(2px)",
            opacity: 0.35,
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          {children}
        </div>
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(to bottom, transparent 20%, var(--color-surface))",
          }}
        />
      </div>

      {/* CTA bar */}
      <div
        className={`flex items-center gap-3 ${compact ? "px-3 py-2.5" : "px-4 py-3"}`}
        style={{ background: tierBg, borderTop: `1px solid ${tierColor}20` }}
      >
        <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
          <i className={`${icon} text-sm`} style={{ color: tierColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
            {featureName}
          </p>
          {description && (
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>
              {description}
            </p>
          )}
        </div>
        <button
          onClick={handleUpgrade}
          className="flex-shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: tierColor }}
        >
          Unlock
        </button>
      </div>
    </div>
  );
}