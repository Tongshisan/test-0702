import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";
import type { BucketDefinition } from "@/lib/bucketRegistry";
import { getFeaturedFeatures } from "@/lib/bucketRegistry";
import { getBucketPreview } from "@/mocks/bucketFeatures";

interface BucketCardProps {
  bucket: BucketDefinition;
  index: number;
}

/** Honest stat descriptors per bucket — no fabricated counts. */
const HONEST_STATS: Record<string, { label: string; value: string }[]> = {
  myRig: [
    { value: "Wire", label: "sizing" },
    { value: "Battery", label: "config" },
    { value: "Solar", label: "planning" },
  ],
  onTheRoad: [
    { value: "Trip", label: "planning" },
    { value: "Campsite", label: "scoring" },
    { value: "Offline", label: "ready" },
  ],
  community: [
    { value: "Q&A", label: "forum" },
    { value: "Build", label: "gallery" },
    { value: "Events", label: "meetups" },
  ],
  learn: [
    { value: "Electrical", label: "basics" },
    { value: "Fault", label: "codes" },
    { value: "Glossary", label: "terms" },
  ],
};

export default function BucketCard({ bucket, index }: BucketCardProps) {
  const navigate = useNavigate();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);

  const preview = getBucketPreview(bucket.id);
  const featured = getFeaturedFeatures(bucket.id, 3);
  const honestStats = HONEST_STATS[bucket.id] ?? [];

  const handleClick = () => {
    trackEvent("bucket_card_click", { bucketId: bucket.id, position: index });
    navigate(`/bucket/${bucket.id}`);
  };

  return (
    <div
      className="group relative rounded-2xl border overflow-hidden cursor-pointer transition-all duration-300"
      style={{
        background: "var(--color-card)",
        borderColor: hovered ? `color-mix(in srgb, ${bucket.accentColor} 25%, var(--color-border-light))` : "var(--color-border-light)",
        boxShadow: hovered
          ? `0 8px 32px color-mix(in srgb, ${bucket.accentColor} 18%, transparent), 0 2px 8px color-mix(in srgb, ${bucket.accentColor} 8%, transparent)`
          : "none",
        transform: hovered ? "translateY(-4px)" : "translateY(0)",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleClick}
    >
      {/* Cover image */}
      <div className="relative w-full h-48 overflow-hidden">
        <img
          src={preview?.coverImage.src}
          alt={preview?.coverImage.alt || bucket.title}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          style={{ opacity: imgLoaded ? 1 : 0, transition: "opacity 0.5s ease, transform 0.7s ease" }}
          onLoad={() => setImgLoaded(true)}
        />
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background: `linear-gradient(to bottom, transparent 30%, color-mix(in srgb, ${bucket.accentColor} 10%, transparent) 100%)`,
            opacity: hovered ? 1 : 0.5,
          }}
        />
        {/* Accent hairline top */}
        <div
          className="absolute top-0 left-0 right-0 h-[3px] transition-transform duration-300"
          style={{ background: bucket.accentColor, transform: hovered ? "scaleX(1)" : "scaleX(0)", transformOrigin: "left" }}
        />
      </div>

      {/* Content */}
      <div className="p-5">
        <div className="flex items-center gap-2 mb-2">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors duration-200"
            style={{
              background: hovered ? `color-mix(in srgb, ${bucket.accentColor} 10%, transparent)` : `color-mix(in srgb, ${bucket.accentColor} 5%, transparent)`,
            }}
          >
            <i className={`${bucket.icon} text-sm`} style={{ color: bucket.accentColor }} />
          </div>
          <h3 className="font-bold text-base" style={{ color: "var(--color-ink)" }}>
            {bucket.title}
          </h3>
          <span
            className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: `color-mix(in srgb, ${bucket.accentColor} 6%, transparent)`, color: bucket.accentColor }}
          >
            {bucket.features.length} tools
          </span>
        </div>

        <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--color-ink)" }}>
          {bucket.description}
        </p>

        {/* Featured items */}
        <div className="space-y-2">
          {featured.map((f) => (
            <div
              key={f.label}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition-colors duration-200"
              style={{
                background: hovered ? `color-mix(in srgb, ${bucket.accentColor} 2%, transparent)` : "var(--color-surface-muted)",
                color: "var(--color-ink)",
              }}
            >
              <i className={`${f.icon} text-xs`} style={{ color: bucket.accentColor }} />
              <span className="font-medium flex-1">{f.label}</span>
              {f.isPopular && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-success-10)", color: "var(--color-success)" }}>
                  Popular
                </span>
              )}
              {f.isNew && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)" }}>
                  New
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom stats strip — honest descriptors only, no fabricated counts */}
      <div
        className="flex items-center justify-around px-4 py-3 border-t"
        style={{ borderColor: "var(--color-border-light)" }}
      >
        {honestStats.map((s) => (
          <div key={s.label} className="text-center">
            <div className="text-xs font-bold" style={{ color: bucket.accentColor }}>{s.value}</div>
            <div className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}