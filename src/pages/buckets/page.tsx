import { useParams, useNavigate, Link } from "react-router-dom";
import { useState, useEffect, useMemo, useRef } from "react";
import { trackEvent } from "@/lib/telemetry";
import { getBucket, type BucketId, type BucketFeature, getBucketCategories } from "@/lib/bucketRegistry";
import { getBucketPreview } from "@/mocks/bucketFeatures";
import { useScrollReveal } from "@/hooks/useScrollReveal";

function FeatureCard({
  feature,
  accentColor,
  index,
  total,
}: {
  feature: BucketFeature;
  accentColor: string;
  index: number;
  total: number;
}) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(false);
  const [cardRef, visible] = useScrollReveal<HTMLButtonElement>({ threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

  const delayMs = Math.min(index * 50, 400);

  return (
    <button
      ref={cardRef}
      onClick={() => {
        trackEvent("bucket_feature_click", {
          bucketId: feature.route,
          featureLabel: feature.label,
          category: feature.category,
        });
        navigate(feature.route);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="flex items-start gap-4 w-full text-left p-4 md:p-5 rounded-xl border transition-all duration-200 cursor-pointer"
      style={{
        background: hovered
          ? `color-mix(in srgb, ${accentColor} 3%, var(--color-card))`
          : "var(--color-card)",
        borderColor: hovered
          ? `color-mix(in srgb, ${accentColor} 15%, var(--color-border-light))`
          : "var(--color-border-light)",
        transform: visible ? "translateY(0)" : "translateY(16px)",
        opacity: visible ? 1 : 0,
        transition: `opacity 0.5s cubic-bezier(0.22,1,0.36,1) ${delayMs}ms, transform 0.5s cubic-bezier(0.22,1,0.36,1) ${delayMs}ms, background 0.2s ease, border-color 0.2s ease`,
        boxShadow: hovered ? "var(--shadow-md)" : "none",
      }}
    >
      <div
        className="w-10 h-10 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors duration-200"
        style={{
          background: hovered
            ? `color-mix(in srgb, ${accentColor} 10%, transparent)`
            : `color-mix(in srgb, ${accentColor} 5%, transparent)`,
        }}
      >
        <i className={`${feature.icon} text-sm`} style={{ color: accentColor }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>
            {feature.label}
          </span>
          {feature.isPopular && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: "var(--color-success-10)",
                color: "var(--color-success)",
              }}
            >
              Popular
            </span>
          )}
          {feature.isNew && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: `color-mix(in srgb, ${accentColor} 8%, transparent)`,
                color: accentColor,
              }}
            >
              New
            </span>
          )}
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {feature.description}
        </p>
        <span
          className="inline-block mt-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
          style={{
            background: `color-mix(in srgb, ${accentColor} 6%, var(--color-surface-muted))`,
            color: accentColor,
          }}
        >
          {feature.category}
        </span>
      </div>
      <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
        <i
          className="ri-arrow-right-line text-sm transition-colors duration-200"
          style={{ color: hovered ? accentColor : "var(--color-ink-faint)" }}
        />
      </div>
    </button>
  );
}

export default function BucketLandingPage() {
  const { bucketId } = useParams<{ bucketId: string }>();
  const navigate = useNavigate();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const bucket = useMemo(() => {
    if (!bucketId) return null;
    return getBucket(bucketId as BucketId);
  }, [bucketId]);

  const preview = useMemo(() => {
    if (!bucketId) return null;
    return getBucketPreview(bucketId);
  }, [bucketId]);

  const categories = useMemo(() => {
    if (!bucket) return [];
    return getBucketCategories(bucket.id);
  }, [bucket]);

  const filteredFeatures = useMemo(() => {
    if (!bucket) return [];
    let result = bucket.features;

    if (activeCategory) {
      result = result.filter((f) => f.category === activeCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (f) =>
          f.label.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q),
      );
    }

    return result;
  }, [bucket, activeCategory, searchQuery]);

  useEffect(() => {
    if (bucket) {
      trackEvent("bucket_landing_view", { bucketId: bucket.id });
    }
  }, [bucket]);

  // Keyboard shortcut: / to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (!bucket) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-surface)" }}>
        <div className="text-center">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-error-warning-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <h1 className="text-lg font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            Bucket not found
          </h1>
          <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>
            {bucketId} is not a valid bucket.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{ background: "var(--color-learn)", color: "white" }}
          >
            <i className="ri-home-line" />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface)" }}>
      {/* ── Hero ── */}
      <section className="relative w-full overflow-hidden" style={{ minHeight: "320px", maxHeight: "440px" }}>
        {preview?.coverImage && (
          <>
            <img
              src={preview.coverImage.src}
              alt={preview.coverImage.alt}
              className="absolute inset-0 w-full h-full object-cover object-top"
              style={{ opacity: imgLoaded ? 1 : 0, transition: "opacity 0.6s ease" }}
              onLoad={() => setImgLoaded(true)}
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.55) 60%, rgba(0,0,0,0.75) 100%)`,
              }}
            />
          </>
        )}

        <div className="relative z-10 w-full h-full flex flex-col justify-end px-4 md:px-6 pb-8 pt-20">
          <div className="max-w-[1400px] mx-auto w-full">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 mb-4">
              <Link
                to="/"
                className="text-xs font-semibold flex items-center gap-1 transition-colors"
                style={{ color: "rgba(255,255,255,0.6)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "white"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.6)"; }}
              >
                <i className="ri-home-4-line" />
                Home
              </Link>
              <i className="ri-arrow-right-line text-[10px]" style={{ color: "rgba(255,255,255,0.4)" }} />
              <span className="text-xs font-semibold" style={{ color: "white" }}>
                {bucket.title}
              </span>
            </div>

            <div className="flex items-end gap-4 flex-wrap">
              <div
                className="w-14 h-14 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `color-mix(in srgb, ${bucket.accentColor} 20%, transparent)`, backdropFilter: "blur(8px)" }}
              >
                <i className={`${bucket.icon} text-2xl`} style={{ color: "white" }} />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
                  {bucket.title}
                </h1>
                <p className="text-sm md:text-base max-w-xl" style={{ color: "rgba(255,255,255,0.75)" }}>
                  {bucket.description}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span
                  className="text-xs font-bold px-3 py-1.5 rounded-full"
                  style={{
                    background: "rgba(255,255,255,0.12)",
                    color: "white",
                    border: "1px solid rgba(255,255,255,0.15)",
                    backdropFilter: "blur(8px)",
                  }}
                >
                  {bucket.features.length} tools
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Search + Filter Bar ── */}
      <section className="sticky top-0 z-30 border-b" style={{ background: "var(--color-surface)", borderColor: "var(--color-border-light)" }}>
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-3 md:py-4">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
            {/* Search */}
            <div className="relative flex-1 min-w-0 max-w-xl">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
                <i className="ri-search-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${bucket.shortTitle.toLowerCase()} tools...`}
                className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm border outline-none transition-all"
                style={{
                  background: "var(--color-card)",
                  borderColor: "var(--color-border-light)",
                  color: "var(--color-ink)",
                }}
                onFocus={(e) => { e.currentTarget.style.borderColor = bucket.accentColor; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "var(--color-border-light)"; }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  <i className="ri-close-line text-xs" />
                </button>
              )}
              {!searchQuery && (
                <kbd className="absolute right-3 top-1/2 -translate-y-1/2 hidden md:flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border-light)" }}>
                  /
                </kbd>
              )}
            </div>

            {/* Category chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
              <button
                onClick={() => setActiveCategory(null)}
                className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: activeCategory === null
                    ? bucket.accentColor
                    : "var(--color-card)",
                  color: activeCategory === null
                    ? "white"
                    : "var(--color-ink-muted)",
                  border: `1px solid ${activeCategory === null ? bucket.accentColor : "var(--color-border-light)"}`,
                }}
              >
                All ({bucket.features.length})
              </button>
              {categories.map((cat) => {
                const count = bucket.features.filter((f) => f.category === cat).length;
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(isActive ? null : cat)}
                    className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                    style={{
                      background: isActive
                        ? `color-mix(in srgb, ${bucket.accentColor} 12%, var(--color-card))`
                        : "var(--color-card)",
                      color: isActive ? bucket.accentColor : "var(--color-ink-muted)",
                      border: `1px solid ${isActive ? `color-mix(in srgb, ${bucket.accentColor} 30%, var(--color-border-light))` : "var(--color-border-light)"}`,
                    }}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Result count + clear */}
          {(searchQuery || activeCategory) && (
            <div className="flex items-center justify-between mt-2">
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                {filteredFeatures.length} result{filteredFeatures.length !== 1 ? "s" : ""}
                {activeCategory ? ` in ${activeCategory}` : ""}
                {searchQuery ? ` for "${searchQuery}"` : ""}
              </p>
              <button
                onClick={() => { setSearchQuery(""); setActiveCategory(null); }}
                className="text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ color: bucket.accentColor }}
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ── Feature Grid ── */}
      <section className="w-full py-6 md:py-10">
        <div className="max-w-[1400px] mx-auto px-4 md:px-6">
          {filteredFeatures.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-search-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-ink-muted)" }}>
                No tools match your search
              </p>
              <button
                onClick={() => { setSearchQuery(""); setActiveCategory(null); }}
                className="text-xs font-bold cursor-pointer"
                style={{ color: bucket.accentColor }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
              {filteredFeatures.map((feature, index) => (
                <FeatureCard
                  key={feature.route + feature.label}
                  feature={feature}
                  accentColor={bucket.accentColor}
                  index={index}
                  total={filteredFeatures.length}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}