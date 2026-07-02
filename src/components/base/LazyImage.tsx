/**
 * LazyImage — Reusable lazy-loaded image component
 *
 * Features:
 * - loading="lazy" by default for below-fold images
 * - loading="eager" opt-in for above-fold hero images
 * - Skeleton shimmer while loading
 * - Graceful fallback on error
 * - objectFit and objectPosition configurable
 */

import { useState } from "react";

interface LazyImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  eager?: boolean; // Set true for above-fold/hero images
  objectPosition?: string;
  objectFit?: "cover" | "contain" | "fill" | "none" | "scale-down";
  fallbackIcon?: string; // Remix icon class for fallback
  onLoad?: () => void;
  onError?: () => void;
}

export default function LazyImage({
  src,
  alt,
  className = "",
  style,
  eager = false,
  objectPosition = "top",
  objectFit = "cover",
  fallbackIcon = "ri-image-line",
  onLoad,
  onError,
}: LazyImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ background: "var(--color-surface-alt)", ...style }}
      >
        <i className={`${fallbackIcon} text-2xl`} style={{ color: "var(--color-ink-faint)" }} />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`} style={style}>
      {/* Shimmer skeleton while loading */}
      {!loaded && (
        <div
          className="absolute inset-0 animate-pulse"
          style={{
            background: "linear-gradient(90deg, var(--color-surface-alt) 25%, var(--color-surface-muted, #e8e4dc) 50%, var(--color-surface-alt) 75%)",
            backgroundSize: "200% 100%",
          }}
        />
      )}
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="w-full h-full transition-opacity duration-500"
        style={{
          objectFit,
          objectPosition,
          opacity: loaded ? 1 : 0,
        }}
        onLoad={() => {
          setLoaded(true);
          onLoad?.();
        }}
        onError={() => {
          setErrored(true);
          onError?.();
        }}
      />
    </div>
  );
}