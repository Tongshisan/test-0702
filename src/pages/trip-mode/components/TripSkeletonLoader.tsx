import { useState, useEffect } from "react";

interface TripSkeletonLoaderProps {
  message?: string;
  steps?: string[];
}

const DEFAULT_STEPS = [
  "Looking up solar data for this location...",
  "Checking weather forecast...",
  "Analysing your rig setup...",
  "Calculating solar yield...",
  "Comparing with your loads...",
  "Evaluating trip viability...",
];

export default function TripSkeletonLoader({ message, steps = DEFAULT_STEPS }: TripSkeletonLoaderProps) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [steps.length]);

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-warning)15" }}>
            <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
              {message ?? "Checking trip readiness..."}
            </p>
            <p className="text-[10px] animate-pulse" style={{ color: "var(--color-ink-muted)" }}>
              {steps[currentStep]}
            </p>
          </div>
        </div>
      </div>

      {/* Skeleton blocks */}
      <div className="p-5 flex flex-col gap-4">
        {/* Coverage bar skeleton */}
        <div className="flex flex-col gap-2">
          <div className="w-full h-2 rounded-full animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
        </div>

        {/* Stats grid skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-xl p-3 animate-pulse" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
              <div className="w-16 h-3 rounded mb-2" style={{ background: "var(--color-surface-muted)" }} />
              <div className="w-20 h-6 rounded" style={{ background: "var(--color-surface-muted)" }} />
            </div>
          ))}
        </div>

        {/* Tips skeleton */}
        <div className="rounded-xl p-3.5 animate-pulse" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
          <div className="w-24 h-3 rounded mb-3" style={{ background: "var(--color-surface-muted)" }} />
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "var(--color-surface-muted)" }} />
              <div className="flex-1 h-3 rounded" style={{ background: "var(--color-surface-muted)" }} />
            </div>
          ))}
        </div>

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full transition-all"
              style={{
                background: i === currentStep ? "var(--color-warning)" : "var(--color-surface-muted)",
                transform: i === currentStep ? "scale(1.5)" : "scale(1)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}