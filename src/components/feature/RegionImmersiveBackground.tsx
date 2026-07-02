/**
 * RegionImmersiveBackground — Theme-aware immersive backgrounds
 *
 * Applies subtle tints, textures, and gradients based on the active
 * region theme from the 216 theme palette variants.
 */

import { useMemo } from "react";
import { usePalette } from "@/hooks/usePalette";

// ── Background style generator ────────────────────────────────────────────────
function generateBackgroundStyles(palette: ReturnType<typeof usePalette>) {
  const { primary, secondary, accent, deep, warm, cool } = palette;

  // Create subtle gradient overlay
  const gradient = `radial-gradient(ellipse at 20% 0%, ${primary}08 0%, transparent 50%),
                    radial-gradient(ellipse at 80% 100%, ${secondary}06 0%, transparent 50%),
                    radial-gradient(ellipse at 50% 50%, ${accent}04 0%, transparent 70%)`;

  // Subtle texture pattern (CSS-based)
  const texture = `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='${encodeURIComponent(primary)}' fill-opacity='0.02'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`;

  return {
    background: `${gradient}, ${texture}, var(--color-bg)`,
    borderAccent: primary,
    heroTint: `linear-gradient(135deg, ${primary}10 0%, ${secondary}08 50%, transparent 100%)`,
    cardGlow: `0 0 0 1px ${primary}10, 0 4px 12px ${primary}08`,
    sectionDivider: `linear-gradient(90deg, transparent, ${primary}20, transparent)`,
  };
}

// ── Props ───────────────────────────────────────────────────────────────────
interface RegionImmersiveBackgroundProps {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "hero" | "subtle" | "card";
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function RegionImmersiveBackground({
  children,
  className = "",
  variant = "default",
}: RegionImmersiveBackgroundProps) {
  const palette = usePalette();
  const styles = useMemo(() => generateBackgroundStyles(palette), [palette]);

  const variantStyles = {
    default: {
      background: styles.background,
    },
    hero: {
      background: `${styles.heroTint}, ${styles.background}`,
    },
    subtle: {
      background: `linear-gradient(180deg, ${palette.primary}04 0%, transparent 30%), var(--color-bg)`,
    },
    card: {
      background: "var(--color-surface)",
      boxShadow: styles.cardGlow,
    },
  };

  return (
    <div
      className={`relative ${className}`}
      style={variantStyles[variant]}
    >
      {/* Subtle animated accent line at top */}
      {variant === "hero" && (
        <div
          className="absolute top-0 left-0 right-0 h-[3px]"
          style={{
            background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary}, ${palette.accent}, ${palette.primary})`,
            backgroundSize: "200% 100%",
            animation: "regionAccentSlide 8s linear infinite",
          }}
        />
      )}

      {/* Content */}
      <div className="relative z-10">{children}</div>

      {/* CSS animation */}
      <style>{`
        @keyframes regionAccentSlide {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
      `}</style>
    </div>
  );
}

// ── Hook for applying region theme to any element ────────────────────────────
export function useRegionTheme() {
  const palette = usePalette();

  return useMemo(() => ({
    accentGradient: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
    subtleTint: `${palette.primary}08`,
    borderColor: `${palette.primary}20`,
    glowColor: `${palette.primary}15`,
    textAccent: palette.primary,
    heroOverlay: `linear-gradient(180deg, ${palette.primary}15 0%, ${palette.deep}30 100%)`,
  }), [palette]);
}