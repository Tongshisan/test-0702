/**
 * WizardRigTypeStep — Cinematic rig type selector with community popularity
 * and region/season-aware AI-generated rig images from the config matrix.
 */

import { useState, useCallback, useRef } from "react";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";
import {
  RIG_TYPE_IMAGES,
  type WizardMode,
  type RegionalRigType,
  MODE_STEP_TITLES,
  MODE_STEP_SUBTITLES,
  getRigPeakSeason,
} from "@/lib/rigTypeConfig";

// ── Marine / Cabin vertical hint banner ─────────────────────────────────
interface VerticalHintBannerProps {
  rigType: string | null;
}

const MARINE_TYPES = ["marine", "houseboat", "narrowboat"];
const CABIN_TYPES = ["cabin", "tiny_home", "skoolie"];

function VerticalHintBanner({ rigType }: VerticalHintBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  if (!rigType || dismissed) return null;

  if (MARINE_TYPES.includes(rigType)) {
    return (
      <div
        className="rounded-2xl p-4 mb-5 flex items-start gap-3"
        style={{
          background: "color-mix(in srgb, #0a6a8a 6%, var(--color-surface))",
          border: "1px solid color-mix(in srgb, #0a6a8a 20%, var(--color-border))",
        }}
      >
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "color-mix(in srgb, #0a6a8a 10%, var(--color-surface))" }}
        >
          <i className="ri-ship-line text-sm" style={{ color: "#0a6a8a" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-1" style={{ color: "#0a6a8a" }}>Marine electrical — ABYC E-11 standards apply</p>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Boat systems need tinned copper cable, a galvanic isolator on shore power, unswitched bilge pump circuit, and
            fuses within 7" of the battery. The wizard will apply ABYC-compliant defaults for your components.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {["Tinned copper cable", "Galvanic isolator", "7\" fuse rule", "IP67+ connections"].map((tag) => (
              <span
                key={tag}
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
                style={{ background: "color-mix(in srgb, #0a6a8a 8%, transparent)", color: "#0a6a8a", border: "1px solid color-mix(in srgb, #0a6a8a 20%, transparent)" }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-[10px] flex-shrink-0 mt-0.5 cursor-pointer opacity-60 hover:opacity-100"
          style={{ color: "#0a6a8a" }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    );
  }

  if (CABIN_TYPES.includes(rigType)) {
    return (
      <div
        className="rounded-2xl p-4 mb-5 flex items-start gap-3"
        style={{
          background: "color-mix(in srgb, #5a6a2a 6%, var(--color-surface))",
          border: "1px solid color-mix(in srgb, #5a6a2a 20%, var(--color-border))",
        }}
      >
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "color-mix(in srgb, #5a6a2a 10%, var(--color-surface))" }}
        >
          <i className="ri-home-3-line text-sm" style={{ color: "#5a6a2a" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-1" style={{ color: "#5a6a2a" }}>Cabin / off-grid home — 24V system recommended</p>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Fixed structures benefit from 24V — halves cable losses, allows larger battery banks, and supports grid-tie hybrid modes.
            The wizard will size for year-round loads including winter heating. Local permit compliance varies by jurisdiction.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {["24V recommended", "Winter sizing", "Grid-tie compatible", "Permit check"].map((tag) => (
              <span
                key={tag}
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
                style={{ background: "color-mix(in srgb, #5a6a2a 8%, transparent)", color: "#5a6a2a", border: "1px solid color-mix(in srgb, #5a6a2a 20%, transparent)" }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-[10px] flex-shrink-0 mt-0.5 cursor-pointer opacity-60 hover:opacity-100"
          style={{ color: "#5a6a2a" }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    );
  }

  return null;
}

// Regional RV image overrides — US/CA users see a 5th wheel / travel trailer
const REGIONAL_RV_IMAGES: Record<string, string> = {
  US: "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20large%20American%20fifth%20wheel%20travel%20trailer%20being%20towed%20by%20a%20pickup%20truck%20on%20a%20wide%20open%20highway%2C%20the%20fifth%20wheel%20dominates%20the%20foreground%20as%20the%20unmistakable%20hero%20subject%2C%20wide%20angle%20automotive%20adventure%20photography%2C%20refined%20color%20palette%20of%20warm%20earth%20tones%20and%20pale%20sky%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-rv-us-v2&orientation=landscape",
  CA: "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20large%20American%20fifth%20wheel%20travel%20trailer%20being%20towed%20by%20a%20pickup%20truck%20on%20a%20wide%20open%20highway%2C%20the%20fifth%20wheel%20dominates%20the%20foreground%20as%20the%20unmistakable%20hero%20subject%2C%20wide%20angle%20automotive%20adventure%20photography%2C%20refined%20color%20palette%20of%20warm%20earth%20tones%20and%20pale%20sky%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-rv-ca-v2&orientation=landscape",
};

function getRegionalRvImage(country: string): string {
  return REGIONAL_RV_IMAGES[country] ?? RIG_TYPE_IMAGES.rv;
}
import { type WizardIntent, useIntentCopy } from "@/lib/wizardIntentCopy";
import { type SeasonKey } from "@/lib/seasonDetect";
import { useSeasonIntel } from "@/hooks/useSeasonIntel";
import WizardRigImage from "@/components/feature/wizard/WizardRigImage";
import SparkleBurst from "@/components/base/SparkleBurst";

// ── Scroll into view helper ──────────────────────────────────────────────
function useSmoothScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = useCallback(() => {
    setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 100);
  }, []);
  return { ref, scroll };
}

interface RegionPreset {
  id: string;
  label: string;
  country: string;
  countryLabel: string;
  lat: number;
  lon: number;
  sunHours: number;
}

interface WizardRigTypeStepProps {
  buildTypes: RegionalRigType[];
  selectedType: string | null;
  onSelect: (id: string) => void;
  onBack: () => void;
  onNext: () => void;
  canAdvance: boolean;
  selectedRegion: RegionPreset | null;
  selectedSeasons: SeasonKey[];
  mode: WizardMode | null;
  intent?: WizardIntent | null;
  backLabel?: string;
}

// ── Season display helpers ────────────────────────────────────────────────
const SEASON_META: Record<SeasonKey, { label: string; icon: string; color: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  autumn: { label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  spring: { label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
};

export default function WizardRigTypeStep({
  buildTypes,
  selectedType,
  onSelect,
  onBack,
  onNext,
  canAdvance,
  selectedRegion,
  selectedSeasons,
  mode,
  intent,
  backLabel = "Back",
}: WizardRigTypeStepProps) {
  const [hoveredType, setHoveredType] = useState<string | null>(null);
  const [flashType, setFlashType] = useState<string | null>(null);
  const { ref: summaryRef, scroll: scrollToSummary } = useSmoothScroll();

  // Detect country for peak-season badge
  const guessedCountry = (() => {
    if (selectedRegion?.id) return selectedRegion.id.split("-")[0].toUpperCase();
    try {
      const lang = navigator.language || "en-AU";
      const parts = lang.split("-");
      return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "AU";
    } catch {
      return "AU";
    }
  })();

  // Community intelligence for rig type popularity
  const intel = useSeasonIntel(selectedRegion?.id ?? null, selectedType);

  // Show all 7 rig types in a clean 3-column grid (no show-more needed)
  const safeRigTypes = buildTypes ?? [];
  const visible = safeRigTypes;
  const regionLabel = selectedRegion?.countryLabel ?? "";

  const activeMode = mode ?? "build";

  // ── Intent-aware copy ──────────────────────────────────────────────
  const copy = useIntentCopy(intent, "rigType", {
    title: MODE_STEP_TITLES[activeMode]?.type ?? "What rig are you setting up?",
    subtitle: MODE_STEP_SUBTITLES[activeMode]?.type ?? "We'll tailor everything to your build type.",
    contextBanner: "Your rig type sets every default in your permanent profile",
    contextDetail: "Battery voltage, panel mount defaults, soiling assumptions, pre-selected loads, and typical solar sizing — all flow from what you select here. Vans get flat-roof heat penalties. Marines get ABYC wiring rules. Cabins default to 24V. Starting right saves a lot of tweaking later.",
    contextTrust: "Saved to your rig profile — used across all wizard paths",
  });

  // Season-aware subtitle
  const subtitle = (() => {
    if (selectedSeasons.length > 0) {
      const labels = selectedSeasons.map((s) => SEASON_META[s].label);
      const seasonText = labels.length === 1 ? labels[0] : labels.length === 2 ? `${labels[0]} + ${labels[1]}` : labels.length === 3 ? `${labels[0]} + ${labels[1]} + ${labels[2]}` : "All year round";
      return `You travel in ${seasonText}. We're showing rigs that handle ${selectedSeasons.includes("winter") ? "winter's short days and heater drain" : selectedSeasons.includes("summer") ? "summer's peak cooling loads" : "your chosen seasons"}.`;
    }
    // When no season selected yet, show a simple subtitle
    const detectedLabel = selectedRegion?.label ?? "your region";
    return `Choose the rig type that best describes your setup — we'll tailor every recommendation to it.`;
  })();

  const handleSelect = useCallback((id: string) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("buttonClick");
    setFlashType(id);
    onSelect(id);
    setTimeout(() => {
      setFlashType(null);
      scrollToSummary();
    }, 600);
  }, [onSelect, scrollToSummary]);

  // Build a lookup for community rig popularity
  const popularityMap = new Map<string, number>();
  for (const rt of intel.topRigTypes) {
    popularityMap.set(rt.type, rt.count);
  }

  // contextCopy is now provided by intent-aware copy above

  return (
    <div className="wizard-step-enter">
      {/* Back button */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> {backLabel}
        </button>

        {/* Region badge */}
        {selectedRegion && (
          <span
            className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
              color: "var(--color-learn)",
              border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
            }}
          >
            <i className="ri-map-pin-line text-[10px]" />
            {selectedRegion.countryLabel ?? selectedRegion.label}
          </span>
        )}
      </div>

      {/* Title */}
      <div className="mb-5">
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          {copy.title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {subtitle}
        </p>
      </div>

      {/* Subtle subtitle — full context lives in the Help tab */}
      <p className="text-[11px] mb-4 flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-car-line" />
        {copy.contextTrust} — tap <strong>Help</strong> for detail
      </p>

      {/* ── Community popularity strip ─────────────────────────────────── */}
      {intel.communityRigCount > 0 && selectedRegion && (
        <div
          className="rounded-2xl p-4 mb-5"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
              }}
            >
              <i className="ri-group-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                Popular rig types in {selectedRegion.label}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                <strong style={{ color: "var(--color-learn)" }}>{intel.communityRigCount} rig{intel.communityRigCount !== 1 ? "s" : ""}</strong>{" "}
                shared by community members. The most common are{" "}
                {intel.topRigTypes.slice(0, 3).map((rt, i) => (
                  <span key={rt.type}>
                    <strong style={{ color: "var(--color-learn)" }}>
                      {rt.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </strong>
                    {i < Math.min(2, intel.topRigTypes.length - 1) ? ", " : ""}
                    {i === Math.min(2, intel.topRigTypes.length - 1) && intel.topRigTypes.length > 3 ? " and more" : ""}
                  </span>
                ))}.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Community data loading shimmer */}
      {intel.loading && selectedRegion && (
        <div
          className="rounded-2xl p-4 mb-5"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
          }}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl flex-shrink-0 animate-pulse" style={{ background: "var(--color-surface)" }} />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-40 rounded animate-pulse" style={{ background: "var(--color-surface)" }} />
              <div className="h-2.5 w-full rounded animate-pulse" style={{ background: "var(--color-surface)" }} />
              <div className="h-2.5 w-3/4 rounded animate-pulse" style={{ background: "var(--color-surface)" }} />
            </div>
          </div>
        </div>
      )}

      {/* Empty state guard */}
      {safeRigTypes.length === 0 && (
        <div
          className="rounded-2xl p-8 text-center mb-5"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
        >
          <i className="ri-error-warning-line text-3xl mb-3 block" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
            No rig types available
          </p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Please go back and select a location first.
          </p>
        </div>
      )}

      {/* Image-rich rig type grid — 7 types in 3-column layout */}
      {safeRigTypes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-5 wizard-stagger">
          {visible.map((bt, idx) => {
            const isSelected = selectedType === bt.id;
            const isHovered = hoveredType === bt.id;
            const isFlashing = flashType === bt.id;
            const active = isSelected || isHovered;

            // ── Per-rig peak season for badge ────────────────────────────────
            const rigSeason = selectedSeasons.length > 0
              ? (selectedSeasons[0] as SeasonKey)
              : getRigPeakSeason(bt.id, guessedCountry);

            return (
              <button
                key={bt.id}
                onClick={() => handleSelect(bt.id)}
                onMouseEnter={() => setHoveredType(bt.id)}
                onMouseLeave={() => setHoveredType(null)}
                className={`group relative flex flex-col text-left overflow-hidden rounded-2xl border-2 transition-all duration-300 cursor-pointer ${isFlashing ? "selection-flash" : ""}`}
                style={{
                  background: "var(--color-card)",
                  borderColor: isSelected
                    ? bt.color
                    : active
                      ? `color-mix(in srgb, ${bt.color} 35%, #e0dbd0)`
                      : "var(--color-border)",
                  boxShadow: active
                    ? `0 12px 40px rgba(28,43,30,0.1), 0 0 0 1px color-mix(in srgb, ${bt.color} 20%, transparent)`
                    : "0 2px 8px rgba(28,43,30,0.03)",
                  transform: active ? "translateY(-3px)" : "translateY(0)",
                }}
              >
                <SparkleBurst active={isFlashing} color={bt.color} count={3} />

                {/* Image section */}
                <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
                  <WizardRigImage
                    url={bt.id === "rv" ? getRegionalRvImage(guessedCountry) : (RIG_TYPE_IMAGES[bt.id] ?? RIG_TYPE_IMAGES.van)}
                    rigType={bt.id}
                    index={idx}
                    isActive={active}
                    label={bt.label}
                    rigColor={bt.color}
                    rigIcon={bt.icon}
                    season={rigSeason}
                  />

                {/* Local region badge */}
                  {bt.isLocal && regionLabel && (
                    <div className="absolute top-2.5 right-2.5 z-10">
                      <span
                        className="text-[9px] font-bold px-2 py-1 rounded-full backdrop-blur-md whitespace-nowrap"
                        style={{
                          background: "rgba(255,255,255,0.85)",
                          color: bt.color,
                        }}
                      >
                        Popular in {regionLabel}
                      </span>
                    </div>
                  )}

                  <div className="absolute bottom-0 left-0 right-0 px-3 pb-2.5 pt-8 z-10">
                    <p className="text-white text-sm md:text-base font-extrabold leading-tight drop-shadow-sm">
                      {bt.label}
                    </p>
                  </div>

                  {isSelected && (
                    <div
                      className="absolute top-2.5 right-2.5 w-7 h-7 flex items-center justify-center rounded-full shadow-md seal-slam z-10"
                      style={{ background: bt.color }}
                    >
                      <i className="ri-check-line text-white text-xs" />
                    </div>
                  )}
                </div>

                <div
                  className="flex flex-col flex-1 p-3 gap-2"
                  style={{
                    background: "var(--color-surface)",
                  }}
                >
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    {bt.desc}
                  </p>
                  <div className="mt-auto flex items-center gap-1">
                    <i
                      className={`${bt.icon} text-xs transition-colors duration-300`}
                      style={{ color: active ? bt.color : "var(--color-ink-faint)" }}
                    />
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider transition-colors duration-300 whitespace-nowrap"
                      style={{ color: active ? bt.color : "var(--color-ink-faint)" }}
                    >
                      {isSelected ? "Selected" : "Tap to select"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* No show-more needed — all 7 types always visible */}

      {/* ── Marine / Cabin vertical hint ──────────────────────────────── */}
      <VerticalHintBanner rigType={selectedType} />

      {/* ── Selection summary + Next button ────────────────────────────── */}
      <div ref={summaryRef} className="flex flex-col gap-2">
        {/* Selection required message */}
        {!selectedType && (
          <div className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}>
            <i className="ri-car-line" />
            Tap a rig type above to continue
          </div>
        )}

        {/* Summary when selected */}
        {selectedType && (
          <div
            className="rounded-xl p-3 mb-2 flex items-center gap-3"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
            }}
          >
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}
            >
              <i className="ri-check-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                {safeRigTypes.find((bt) => bt.id === selectedType)?.label ?? "Selected"}
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Your rig type is set. Ready for the next step.
              </p>
            </div>
          </div>
        )}

        <button
          onClick={() => { hapticManager.trigger("buttonPress"); soundManager.play("buttonClick"); onNext(); }}
          disabled={!canAdvance}
          className="w-full flex items-center justify-center gap-2 py-3.5 md:py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
          style={{ background: "var(--color-learn)" }}
        >
          {selectedType ? (
            <>Next <i className="ri-arrow-right-line" /></>
          ) : (
            <>Select a rig type first <i className="ri-car-line" /></>
          )}
        </button>
      </div>
    </div>
  );
}