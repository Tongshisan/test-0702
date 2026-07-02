import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";
import type { BucketDefinition, BucketFeature } from "@/lib/bucketRegistry";
import { getBucketPreview } from "@/mocks/bucketFeatures";

interface BucketFeatureStripProps {
  bucket: BucketDefinition;
}

export default function BucketFeatureStrip({ bucket }: BucketFeatureStripProps) {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);
  const preview = getBucketPreview(bucket.id);

  const handleFeatureClick = (feature: BucketFeature) => {
    trackEvent("bucket_feature_click", { bucketId: bucket.id, feature: feature.label });
    navigate(feature.route);
  };

  const featureImages = preview?.featureImages ?? [];

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-surface-raised)", borderColor: "var(--color-border-light)" }}>
      {/* Top: bucket identity */}
      <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${bucket.accentColor}10` }}>
          <i className={`${bucket.icon} text-sm`} style={{ color: bucket.accentColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{bucket.title}</h3>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{bucket.description}</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: `${bucket.accentColor}10`, color: bucket.accentColor }}>
          {bucket.features.length} tools
        </span>
      </div>

      {/* Horizontal scroll: feature image + context per feature */}
      <div className="relative">
        <div className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide gap-0">
          {bucket.features.slice(0, 4).map((feature, index) => (
            <div
              key={feature.label}
              className="flex-shrink-0 w-full sm:w-1/2 lg:w-1/3 snap-start cursor-pointer"
              onClick={() => handleFeatureClick(feature)}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <div className="p-4">
                {/* Image */}
                {featureImages[index] && (
                  <div className="relative w-full h-32 rounded-xl overflow-hidden mb-3">
                    <img
                      src={featureImages[index].src}
                      alt={featureImages[index].alt}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute bottom-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/50 text-white backdrop-blur-sm">
                      {featureImages[index].caption || feature.label}
                    </div>
                  </div>
                )}
                {/* Label */}
                <div className="flex items-center gap-2">
                  <i className={`${feature.icon} text-xs`} style={{ color: bucket.accentColor }} />
                  <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{feature.label}</span>
                </div>
                <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-muted)" }}>{feature.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-1.5 pb-3">
          {bucket.features.slice(0, 4).map((_, i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full transition-all duration-200"
              style={{
                background: activeIndex === i ? bucket.accentColor : "var(--color-border)",
                transform: activeIndex === i ? "scale(1.2)" : "scale(1)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}