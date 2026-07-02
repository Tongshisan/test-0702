import { useState, useCallback } from "react";
import SparkleBurst from "@/components/base/SparkleBurst";

export type LifestyleProfile = "weekend" | "fulltime" | "touring" | "custom";

export interface LifestyleOption {
  id: LifestyleProfile;
  label: string;
  tagline: string;
  desc: string;
  icon: string;
  color: string;
  autonomyDays: number;
  image: string;
  batteryHint: string;
  solarHint: string;
}

export const LIFESTYLE_OPTIONS: LifestyleOption[] = [
  {
    id: "weekend",
    label: "Weekend Warrior",
    tagline: "2 day trips",
    desc: "Friday afternoon to Monday morning — 2-night getaways. Base camp or moving every day. Occasional powered sites on the way home.",
    icon: "ri-calendar-2-line",
    color: "#6b8e5a",
    autonomyDays: 1,
    image:
      "https://readdy.ai/api/search-image?query=adventure%20campervan%20parked%20at%20a%20scenic%20coastal%20cliffside%20campsite%20during%20a%20sunny%20weekend%2C%20golden%20afternoon%20light%2C%20relaxed%20atmosphere%2C%20overlanding%20lifestyle%20photography%2C%20earthy%20warm%20muted%20tones%2C%20no%20text%20no%20logos%2C%20shallow%20depth%20of%20field&width=800&height=450&seq=lifestyle-weekend-v1&orientation=landscape",
    batteryHint: "Common starting range: 100–200Ah",
    solarHint: "Common starting range: 200W for short trips",
  },
  {
    id: "touring",
    label: "Touring",
    tagline: "7 day trips",
    desc: "Week-long road trips, changing campsites every 2–3 days. You need enough storage to cover a cloudy stretch between stops.",
    icon: "ri-route-line",
    color: "#c8860a",
    autonomyDays: 2,
    image:
      "https://readdy.ai/api/search-image?query=camper%20trailer%20parked%20at%20a%20remote%20outback%20gorge%20campsite%20after%20a%20long%20week-long%20expedition%2C%20late%20afternoon%20golden%20light%2C%20dust%20on%20tyres%2C%20camp%20kitchen%20set%20up%2C%20adventure%20photography%2C%20earthy%20warm%20muted%20tones%2C%20no%20text%20no%20logos&width=800&height=450&seq=lifestyle-touring-v1&orientation=landscape",
    batteryHint: "200–300Ah covers most touring setups",
    solarHint: "300W keeps you topped up even on cloudy days",
  },
  {
    id: "fulltime",
    label: "Full-Time Off-Grid",
    tagline: "Permanent off-grid living",
    desc: "Home is wherever you park. You need the same reliability as a house — including 3+ cloudy days of reserve and no compromise on comfort.",
    icon: "ri-home-4-line",
    color: "#5a7a96",
    autonomyDays: 3,
    image:
      "https://readdy.ai/api/search-image?query=luxury%20solar-powered%20motorhome%20parked%20in%20a%20dramatic%20remote%20canyon%20landscape%2C%20full-time%20nomadic%20life%2C%20multiple%20solar%20panels%20on%20roof%2C%20off-grid%20living%20photography%2C%20warm%20cinematic%20tones%2C%20muted%20sophisticated%20color%20palette%2C%20no%20text%20no%20logos&width=800&height=450&seq=lifestyle-fulltime-v1&orientation=landscape",
    batteryHint: "300–600Ah for genuine full-time comfort",
    solarHint: "400W+ ensures daily recharge in any season",
  },
];

interface WizardLifestyleStepProps {
  selected: LifestyleProfile | null;
  onSelect: (profile: LifestyleProfile) => void;
  onBack: () => void;
  onNext: () => void;
  canAdvance: boolean;
  rigTypeLabel?: string;
}

export default function WizardLifestyleStep({
  selected,
  onSelect,
  onBack,
  onNext,
  canAdvance,
  rigTypeLabel,
}: WizardLifestyleStepProps) {
  const [hovered, setHovered] = useState<LifestyleProfile | null>(null);
  const [flash, setFlash] = useState<LifestyleProfile | null>(null);

  const handleSelect = useCallback(
    (id: LifestyleProfile) => {
      setFlash(id);
      onSelect(id);
      setTimeout(() => setFlash(null), 600);
    },
    [onSelect],
  );

  const selectedOption = LIFESTYLE_OPTIONS.find((o) => o.id === selected);

  return (
    <div className="wizard-step-enter">
      {/* Back button */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" />
          {rigTypeLabel ? `Back to ${rigTypeLabel}` : "Back"}
        </button>
      </div>

      {/* Title */}
      <div className="mb-5">
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          How do you use your rig?
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          This sets how many days of autonomy we build into your battery. It&apos;s the single biggest lever on your sizing — more than location or rig type.
        </p>
      </div>

      {/* Subtle subtitle */}
      <p className="text-[11px] mb-4 flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-battery-line" />
        Autonomy days drives your battery size — tap <strong>Help</strong> for detail
      </p>

      {/* Profile cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5 wizard-stagger">
        {LIFESTYLE_OPTIONS.map((option, idx) => {
          const isSelected = selected === option.id;
          const isHovered = hovered === option.id;
          const isFlashing = flash === option.id;
          const active = isSelected || isHovered;

          return (
            <button
              key={option.id}
              onClick={() => handleSelect(option.id)}
              onMouseEnter={() => setHovered(option.id)}
              onMouseLeave={() => setHovered(null)}
              className={`group relative flex flex-col text-left overflow-hidden rounded-2xl border-2 transition-all duration-300 cursor-pointer ${isFlashing ? "selection-flash" : ""}`}
              style={{
                animationDelay: `${idx * 80}ms`,
                background: "#ffffff",
                borderColor: isSelected
                  ? option.color
                  : active
                    ? `color-mix(in srgb, ${option.color} 35%, #e0dbd0)`
                    : "var(--color-border)",
                boxShadow: isSelected
                  ? `0 8px 32px rgba(28,43,30,0.08), 0 0 0 1px ${option.color}20`
                  : active
                    ? "0 6px 24px rgba(28,43,30,0.06)"
                    : "0 2px 8px rgba(28,43,30,0.03)",
                transform: active ? "translateY(-3px)" : "translateY(0)",
              }}
            >
              <SparkleBurst active={isFlashing} color={option.color} count={8} />

              {/* Card image */}
              <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
                <img
                  src={option.image}
                  alt={option.label}
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, color-mix(in srgb, ${option.color} 55%, color-mix(in srgb, #000 70%, transparent)) 0%, transparent 65%)`,
                    opacity: 0.82,
                  }}
                />
                {/* Autonomy days badge */}
                <div className="absolute top-3 right-3">
                  <span
                    className="text-[10px] font-black px-2.5 py-1 rounded-full text-white"
                    style={{ background: option.color }}
                  >
                    {option.autonomyDays} day reserve
                  </span>
                </div>
                {/* Selection check */}
                {isSelected && (
                  <div
                    className="absolute top-3 left-3 w-7 h-7 flex items-center justify-center rounded-full seal-slam"
                    style={{ background: option.color }}
                  >
                    <i className="ri-check-line text-white text-xs" />
                  </div>
                )}
                {/* Label overlay */}
                <div className="absolute bottom-0 left-0 right-0 px-4 pb-3 pt-10">
                  <p className="text-white text-sm md:text-base font-extrabold leading-tight drop-shadow-sm">
                    {option.label}
                  </p>
                  <p className="text-white/70 text-[10px] mt-0.5">{option.tagline}</p>
                </div>
              </div>

              {/* Card body */}
              <div className="flex flex-col flex-1 p-4 gap-3">
                <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {option.desc}
                </p>

                {/* Sizing hints */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <i className="ri-battery-line text-[10px]" style={{ color: option.color }} />
                    <span style={{ color: "var(--color-ink-muted)" }}>{option.batteryHint}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <i className="ri-sun-line text-[10px]" style={{ color: option.color }} />
                    <span style={{ color: "var(--color-ink-muted)" }}>{option.solarHint}</span>
                  </div>
                </div>

                {/* Select indicator */}
                <div className="mt-auto pt-1 flex items-center gap-1.5">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap"
                    style={{ color: option.color }}
                  >
                    {isSelected ? "Selected" : "Tap to select"}
                  </span>
                  <i
                    className="ri-arrow-right-line text-xs transition-all duration-300 group-hover:translate-x-1"
                    style={{ color: option.color }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live preview of what this means */}
      {selectedOption && (
        <div
          className="rounded-2xl p-4 mb-5"
          style={{
            background: `color-mix(in srgb, ${selectedOption.color} 6%, var(--color-surface))`,
            border: `1px solid color-mix(in srgb, ${selectedOption.color} 20%, var(--color-border))`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${selectedOption.color}15` }}
            >
              <i className={`${selectedOption.icon} text-lg`} style={{ color: selectedOption.color }} />
            </div>
            <div>
              <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>
                {selectedOption.label} — {selectedOption.autonomyDays} days autonomy target
              </p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                We&apos;ll size your battery to run {selectedOption.autonomyDays} full days with zero sun input.{" "}
                {selectedOption.id === "fulltime"
                  ? "This is the most conservative (and safest) sizing for permanent living."
                  : selectedOption.id === "touring"
                    ? "Covers a cloudy stretch mid-trip without stress."
                    : "Right-sized for weekend use — not paying for reserve you won't need."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Next button */}
      <button
        onClick={onNext}
        disabled={!canAdvance}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
        style={{ background: "var(--color-learn)" }}
      >
        {selected ? (
          <>
            Next: tell us what you want to power <i className="ri-arrow-right-line" />
          </>
        ) : (
          <>
            Pick a profile to continue <i className="ri-plug-line" />
          </>
        )}
      </button>
    </div>
  );
}