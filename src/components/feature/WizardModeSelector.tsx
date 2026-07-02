import { useState, useCallback } from "react";
import { WIZARD_MODES, type WizardMode, type ModeConfig } from "@/lib/rigTypeConfig";
import SparkleBurst from "@/components/base/SparkleBurst";

interface WizardModeSelectorProps {
  selectedMode: WizardMode | null;
  onSelect: (mode: WizardMode) => void;
  onStart: () => void;
}

export default function WizardModeSelector({
  selectedMode,
  onSelect,
  onStart,
}: WizardModeSelectorProps) {
  const [hovered, setHovered] = useState<WizardMode | null>(null);
  const [flashMode, setFlashMode] = useState<WizardMode | null>(null);

  const handleSelect = useCallback((mode: WizardMode) => {
    setFlashMode(mode);
    onSelect(mode);
    setTimeout(() => setFlashMode(null), 600);
  }, [onSelect]);

  const activeMode = selectedMode
    ? WIZARD_MODES.find((m) => m.id === selectedMode) ?? null
    : null;

  return (
    <div className="wizard-step-enter">
      {/* ── Headline Block ── */}
      <div className="text-center mb-8 md:mb-10 animate-fade-up">
        <p
          className="text-[11px] font-bold uppercase tracking-[0.22em] mb-3"
          style={{ color: "var(--color-ink-muted)" }}
        >
          60-Second Rig Sizer
        </p>
        <h1
          className="text-3xl md:text-5xl font-extrabold leading-[1.1] mb-4"
          style={{ color: "var(--color-ink)", letterSpacing: "-0.02em" }}
        >
          What brings you here today?
        </h1>
        <p
          className="text-sm md:text-base leading-relaxed max-w-lg mx-auto"
          style={{ color: "var(--color-ink-muted)" }}
        >
          Pick your goal — then we'll build your rig profile so every recommendation is tailored to you.
        </p>
      </div>

      {/* ── Context Banner — why rig profile matters ── */}
      {activeMode && (
        <div
          className="mb-6 rounded-xl border overflow-hidden animate-fade-up"
          style={{
            borderColor: activeMode.color,
            background: "var(--color-card)",
          }}
        >
          <div
            className="px-4 py-3 flex items-start gap-3"
            style={{
              background: `color-mix(in srgb, ${activeMode.color} 6%, var(--color-card))`,
            }}
          >
            <div
              className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full mt-0.5"
              style={{ background: `color-mix(in srgb, ${activeMode.color} 15%, transparent)` }}
            >
              <i className="ri-information-line text-sm" style={{ color: activeMode.color }} />
            </div>
            <div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                {activeMode.contextBanner}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {activeMode.contextDetail}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── 4-Card Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-5 mb-8 md:mb-10 wizard-stagger">
        {WIZARD_MODES.map((mode, idx) => {
          const isSelected = selectedMode === mode.id;
          const isHovered = hovered === mode.id;
          const isFlashing = flashMode === mode.id;
          const active = isSelected || isHovered;

          return (
            <button
              key={mode.id}
              onClick={() => handleSelect(mode.id)}
              onMouseEnter={() => setHovered(mode.id)}
              onMouseLeave={() => setHovered(null)}
              className={`group relative flex flex-col text-left overflow-hidden rounded-2xl border-2 transition-all duration-300 cursor-pointer ${isFlashing ? "selection-flash" : ""}`}
              style={{
                background: "#ffffff",
                borderColor: isSelected
                  ? mode.color
                  : active
                    ? `color-mix(in srgb, ${mode.color} 35%, #e0dbd0)`
                    : "var(--color-border)",
                boxShadow: active
                  ? `0 8px 32px rgba(28,43,30,0.08), 0 0 0 1px color-mix(in srgb, ${mode.color} 20%, transparent)`
                  : "0 2px 8px rgba(28,43,30,0.03)",
                animationDelay: `${0.08 * (idx + 1)}s`,
              }}
            >
              <SparkleBurst active={isFlashing} color={mode.color} count={10} />

              {/* ── Image Band ── */}
              <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
                <img
                  src={mode.image}
                  alt={mode.label}
                  className="w-full h-full object-cover transition-transform duration-700"
                  style={{
                    transform: active ? "scale(1.06)" : "scale(1)",
                  }}
                  loading={idx < 2 ? "eager" : "lazy"}
                />
                {/* Gradient overlay for text readability + mood */}
                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{
                    background: `linear-gradient(to top, color-mix(in srgb, ${mode.color} 55%, color-mix(in srgb, #000 70%, transparent)) 0%, transparent 65%)`,
                    opacity: active ? 1 : 0.82,
                  }}
                />
                {/* Check badge */}
                {isSelected && (
                  <div
                    className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full shadow-md seal-slam"
                    style={{ background: mode.color }}
                  >
                    <i className="ri-check-line text-white text-sm" />
                  </div>
                )}
                {/* Label on image */}
                <div className="absolute bottom-0 left-0 right-0 px-4 pb-3 pt-10">
                  <p className="text-white text-lg md:text-xl font-extrabold leading-tight drop-shadow-sm">
                    {mode.label}
                  </p>
                </div>
              </div>

              {/* ── Content Area ── */}
              <div className="flex flex-col flex-1 p-4 md:p-5 gap-3">
                <p className="text-xs md:text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {mode.desc}
                </p>

                {/* ── CTA Row ── */}
                <div className="mt-auto pt-1 flex items-center gap-1.5">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap"
                    style={{ color: active ? mode.color : "var(--color-ink-muted)" }}
                  >
                    {isSelected ? "Selected" : mode.cta}
                  </span>
                  <i
                    className="ri-arrow-right-line text-xs transition-all duration-300"
                    style={{
                      color: active ? mode.color : "var(--color-ink-faint)",
                      transform: active ? "translateX(3px)" : "translateX(0)",
                    }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Continue Button — explicit, no auto-advance ── */}
      <div className="flex flex-col items-center gap-3 mb-10">
        <button
          onClick={onStart}
          disabled={!selectedMode}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
          style={{
            background: activeMode?.color ?? "var(--color-learn)",
          }}
        >
          {selectedMode ? (
            <>
              Continue to Location <i className="ri-arrow-right-line" />
            </>
          ) : (
            <>
              Select a goal first <i className="ri-arrow-down-line" />
            </>
          )}
        </button>

        {/* Context hint below button */}
        {activeMode && (
          <p className="text-xs text-center" style={{ color: "var(--color-ink-faint)" }}>
            Next: Where you travel — so we can calculate real sun hours for{" "}
            <strong style={{ color: "var(--color-ink-muted)" }}>{activeMode.label.toLowerCase()}</strong>
          </p>
        )}
      </div>

      {/* ── Social Proof ── */}
      <div className="flex items-center justify-center gap-4 animate-fade-up animate-fade-up-delay-4">
        <div className="flex -space-x-2">
          {[
            "https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20young%20woman%20with%20short%20hair%20smiling%20naturally%2C%20warm%20outdoor%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=wiz-avatar-1&orientation=squarish",
            "https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20middle-aged%20man%20with%20beard%20and%20cap%2C%20natural%20smile%2C%20warm%20outdoor%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=wiz-avatar-2&orientation=squarish",
            "https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20young%20man%20with%20glasses%20and%20stubble%2C%20friendly%20expression%2C%20warm%20natural%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=wiz-avatar-3&orientation=squarish",
          ].map((src, i) => (
            <img
              key={i}
              src={src}
              alt=""
              className="w-7 h-7 md:w-8 md:h-8 rounded-full object-cover border-2 border-white"
              loading="lazy"
            />
          ))}
        </div>
        <p className="text-[11px] md:text-xs" style={{ color: "var(--color-ink-muted)" }}>
          <strong style={{ color: "var(--color-ink)" }}>10,000+</strong> members started here
        </p>
      </div>
    </div>
  );
}