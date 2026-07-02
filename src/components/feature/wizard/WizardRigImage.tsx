/**
 * WizardRigImage — simplified single-image component for wizard rig cards
 * Features:
 *  1. Blur-up lazy loading with crossfade
 *  2. Solid color fallback on error
 *  3. Gradient overlay for text readability
 *  4. Optional seasonal tint overlay
 */

import { useState, useEffect, useCallback } from "react";
import type { SeasonKey } from "@/lib/seasonDetect";

// ── Season color grading presets ───────────────────────────────────────────
const SEASON_GRADING: Record<SeasonKey, { warmth: number; contrast: number; tint: string }> = {
  summer: { warmth: 12, contrast: 1.02, tint: "#c8860a" },
  autumn: { warmth: 18, contrast: 1.05, tint: "#a0522d" },
  winter: { warmth: -8, contrast: 1.08, tint: "#5a7a96" },
  spring: { warmth: 6, contrast: 1.01, tint: "#6b8e5a" },
};

// ── Fallback solid colors (prevents layout shift) ─────────────────────────
const FALLBACK_COLORS = [
  "#8B6F47", "#6B7B5E", "#7A6B5E", "#5E7A6B", "#8B7B6B",
  "#6E8B74", "#7B8B6E", "#8B7E6B", "#6B8B7E", "#7E8B6B",
];

export interface WizardRigImageProps {
  url: string;
  rigType: string;
  index: number;
  isActive: boolean;
  label: string;
  rigColor: string;
  rigIcon: string;
  season?: SeasonKey | null;
}

export interface ImageAnalyticsEvent {
  type: "load" | "error" | "hover-start" | "hover-end";
  rigType: string;
  url?: string;
  loadTimeMs?: number;
  hoverDurationMs?: number;
}

export default function WizardRigImage({
  url,
  rigType,
  index,
  isActive,
  label,
  rigColor,
  rigIcon,
  season,
}: WizardRigImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isBlurred, setIsBlurred] = useState(true);
  const [hasError, setHasError] = useState(false);

  const fallbackBg = FALLBACK_COLORS[index % FALLBACK_COLORS.length];

  const handleLoad = useCallback(() => {
    setIsLoaded(true);
    setTimeout(() => setIsBlurred(false), 50);
  }, []);

  const handleError = useCallback(() => {
    setHasError(true);
    setIsLoaded(true);
    setIsBlurred(false);
  }, []);

  // Preload on mount / url change
  useEffect(() => {
    setIsLoaded(false);
    setIsBlurred(true);
    setHasError(false);
    const img = new Image();
    img.src = url;
    img.onload = handleLoad;
    img.onerror = handleError;
  }, [url, handleLoad, handleError]);

  // ── Season color grading CSS ─────────────────────────────────────────────
  const grading = season ? SEASON_GRADING[season] : null;
  const gradingStyle: React.CSSProperties = grading
    ? {
        filter: `sepia(${Math.abs(grading.warmth)}%) saturate(105%) contrast(${grading.contrast})`,
      }
    : {};

  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
      {/* Solid fallback (always behind) */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ background: fallbackBg }}
      >
        <i className={`${rigIcon} text-4xl text-white/60`} />
      </div>

      {/* Main image */}
      {!hasError && (
        <img
          src={url}
          alt={label}
          className="absolute inset-0 w-full h-full object-cover"
          style={{
            ...gradingStyle,
            opacity: isLoaded && !isBlurred ? 1 : 0,
            transition: "opacity 600ms ease-out, filter 600ms ease-out",
            filter: isBlurred ? "blur(12px) saturate(120%)" : "blur(0px)",
          }}
        />
      )}

      {/* Blur placeholder while loading */}
      {!hasError && !isLoaded && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${url})`,
            backgroundSize: "cover",
            filter: "blur(20px) saturate(120%)",
            opacity: 0.6,
            transform: "scale(1.05)",
          }}
        />
      )}

      {/* Gradient overlay for text readability */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: `linear-gradient(to top, color-mix(in srgb, ${rigColor} 45%, color-mix(in srgb, #000 60%, transparent)) 0%, transparent 60%)`,
          opacity: isActive ? 1 : 0.75,
        }}
      />

      {/* Seasonal tint overlay */}
      {season && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500"
          style={{
            background: `linear-gradient(135deg, ${SEASON_GRADING[season].tint}18 0%, transparent 60%)`,
            opacity: isActive ? 0.9 : 0.5,
            mixBlendMode: "multiply",
          }}
        />
      )}

      {/* Loading skeleton */}
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${fallbackBg}cc 0%, ${fallbackBg}88 50%, ${fallbackBg}cc 100%)`,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.18) 50%, transparent 100%)",
              animation: "shimmer 1.6s ease-in-out infinite",
              backgroundSize: "200% 100%",
            }}
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl"
              style={{ background: "rgba(255,255,255,0.12)" }}
            >
              <i className={`${rigIcon} text-xl`} style={{ color: "rgba(255,255,255,0.5)" }} />
            </div>
            <div
              className="h-2 rounded-full"
              style={{
                width: "60px",
                background: "rgba(255,255,255,0.15)",
                animation: "pulse 1.6s ease-in-out infinite",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}