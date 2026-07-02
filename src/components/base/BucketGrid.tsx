import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";
import { getAllBuckets } from "@/lib/bucketRegistry";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import BucketCard from "./BucketCard";

export default function BucketGrid() {
  const navigate = useNavigate();
  const buckets = getAllBuckets();
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.08 });

  const handleExploreAll = () => {
    trackEvent("bucket_grid_explore_all");
    navigate("/learn-hub");
  };

  return (
    <section className="w-full py-10 md:py-14" style={{ background: "var(--color-surface)" }}>
      <div className="max-w-[1400px] mx-auto px-4 md:px-6">
        {/* Section header */}
        <div className="text-center mb-8 md:mb-10">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full mb-3"
            style={{ background: "var(--color-learn-10)", color: "var(--color-learn)" }}
          >
            <i className="ri-apps-line text-[10px]" />
            Four Buckets. Every Tool.
          </span>
          <h2 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: "var(--color-ink)" }}>
            Everything in its place
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            60+ tools organized into four natural buckets. Pick one and start building.
          </p>
        </div>

        {/* Grid */}
        <div
          ref={ref}
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5 transition-all duration-700 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          {buckets.map((bucket, index) => (
            <div
              key={bucket.id}
              className={visible ? `reveal-delay-${Math.min(index + 1, 5)}` : ""}
              style={visible ? { animationDelay: `${index * 80}ms` } : undefined}
            >
              <BucketCard bucket={bucket} index={index} />
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="text-center mt-8">
          <button
            onClick={handleExploreAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all hover:-translate-y-0.5"
            style={{
              border: "1px solid var(--color-border-light)",
              color: "var(--color-ink-muted)",
              background: "var(--color-surface-raised)",
            }}
          >
            <i className="ri-arrow-right-line text-xs" />
            Explore all tools
          </button>
        </div>
      </div>
    </section>
  );
}