import { useState, useCallback, useRef, useEffect } from "react";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";
import {
  REGION_IMAGES,
  REGION_IMAGE_LABELS,
  type WizardMode,
  MODE_STEP_TITLES,
  MODE_STEP_SUBTITLES,
} from "@/lib/rigTypeConfig";
import { type WizardIntent, useIntentCopy } from "@/lib/wizardIntentCopy";
import SparkleBurst from "@/components/base/SparkleBurst";
import LocationCard from "./LocationCard";
import { useClimateZoneLookup } from "@/hooks/useClimateZoneLookup";
import { THEME_PALETTE_VARIANTS, type ThemePaletteVariant } from "@/lib/themePalettes";
import { applyPalette, PALETTE_STORAGE_KEY, loadSavedPaletteId, resolvePaletteById, savePalette, getActivePalette } from "@/lib/palette";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface RegionPreset {
  id: string;
  label: string;
  country: string;
  countryLabel: string;
  lat: number;
  lon: number;
  sunHours: number;
}

interface WizardLocationStepProps {
  selectedRegion: RegionPreset | null;
  onSelect: (region: RegionPreset) => void;
  onBack: () => void;
  onNext: () => void;
  canAdvance: boolean;
  mode: WizardMode | null;
  homeCountry: string;
  groupedRegions: { code: string; label: string; regions: RegionPreset[] }[];
  otherRegions: RegionPreset[];
  systemType: string;
  selectedSeasons?: string[];
  seasonSunHours?: number | null;
  showContextCard?: boolean;
  backLabel?: string;
  intent?: WizardIntent | null;
}

// ── Region → Theme Palette mapping ──────────────────────────────────────
// Maps wizard region country + id to a palette variant ID from THEME_PALETTE_VARIANTS
function getPaletteVariantForRegion(regionId: string, country: string): ThemePaletteVariant | null {
  // Build a lookup map: try specific region first, then country fallback
  const regionMap: Record<string, string> = {
    // Australia by region
    "au-qld": "queensland-tropical-default",
    "au-nsw": "coastal-nsw-default",
    "au-vic": "temperate-south-default",
    "au-wa":  "western-australia-default",
    "au-sa":  "south-australia-default",
    "au-tas": "temperate-south-default",
    "au-nt":  "outback-default",
    "au-act": "coastal-nsw-default",
    "au-desert": "outback-default",
    // New Zealand
    "nz":         "aotearoa-default",
    "nz-north":   "aotearoa-default",
    "nz-south":   "aotearoa-fiordland",
    "nz-fiordland": "aotearoa-default",
    // South Africa
    "za":         "fynbos-default",
    "za-cape":    "fynbos-default",
    "za-highveld": "highveld-default",
    // UK
    "uk":         "uk-moorland-default",
    "uk-scotland": "dark-forest-default",
    "uk-wales":   "uk-moorland-vegetation",
    "uk-england": "uk-moorland-default",
    "uk-ni":      "uk-moorland-water",
    // US
    "us-pacific": "pacific-nw-default",
    "us-southwest": "california-sw-default",
    "us-rocky":   "rocky-mountain-default",
    "us-plains":  "great-plains-default",
    "us-east":    "eastern-seaboard-default",
    "us-south":   "eastern-seaboard-default",
    // Canada
    "ca-bc":      "british-columbia-default",
    "ca-alberta": "alberta-default",
    "ca-ontario": "ontario-quebec-default",
    "ca-maritime": "maritime-canada-default",
    "ca-arctic":  "canadian-arctic-default",
    // European regions
    "eu-north":   "nordic-default",
    "eu-med":     "mediterranean-default",
    "eu-central": "earthy-default",
    // Scandinavia — north sub-regions get same Nordic palette but different climate zones
    "sc":               "nordic-default",
    "sc-norway":        "nordic-default",
    "sc-norway-north":  "nordic-night",    // darker, colder variant for polar Norway
    "sc-sweden":        "nordic-default",
    "sc-finland":       "nordic-default",
    "sc-finland-north": "nordic-night",    // darker, harsher for Lapland
    // Japan
    "jp":         "east-asian-default",
    // India
    "in":         "indian-subcontinent-default",
    // Other
    "other":      "earthy-default",
  };

  // Country fallbacks
  const countryFallback: Record<string, string> = {
    "AU": "outback-default",
    "NZ": "aotearoa-default",
    "ZA": "fynbos-default",
    "UK": "uk-moorland-default",
    "US": "california-sw-default",
    "CA": "british-columbia-default",
    "EU": "mediterranean-default",
    "SC": "nordic-default",
    "JP": "east-asian-default",
    "IN": "indian-subcontinent-default",
  };

  const variantId = regionMap[regionId] ?? countryFallback[country] ?? "earthy-default";

  // Search THEME_PALETTE_VARIANTS for the matching variant
  for (const variants of Object.values(THEME_PALETTE_VARIANTS)) {
    const found = variants.find((v) => v.id === variantId);
    if (found) return found;
  }
  // Fallback: first earthy variant
  return THEME_PALETTE_VARIANTS["earthy"]?.[0] ?? null;
}

function getFlagForCountry(code: string): string {
  switch (code) {
    case "AU": return "🇦🇺";
    case "US": return "🇺🇸";
    case "UK": return "🇬🇧";
    case "EU": return "🇪🇺";
    case "SC": return "🇸🇪"; // Scandinavia — use Sweden flag as representative
    case "NZ": return "🇳🇿";
    case "CA": return "🇨🇦";
    case "ZA": return "🇿🇦";
    case "JP": return "🇯🇵";
    default: return "🌍";
  }
}

export default function WizardLocationStep({
  selectedRegion,
  onSelect,
  onBack,
  onNext,
  canAdvance,
  mode,
  homeCountry,
  groupedRegions,
  otherRegions,
  systemType,
  selectedSeasons = [],
  seasonSunHours,
  showContextCard = true,
  backLabel = "Back",
  intent,
}: WizardLocationStepProps) {
  // If there's already a selected region, figure out which country it belongs to
  const getInitialHomeExpanded = () => {
    if (!selectedRegion) return true;
    // If selected region is from home country, keep home expanded
    const homeGroup = groupedRegions.find((g) => g.code === homeCountry);
    if (homeGroup && homeGroup.regions.some((r) => r.id === selectedRegion.id)) return true;
    // Otherwise it's from another country — home should be collapsed
    return false;
  };

  const getInitialExpandedCountry = () => {
    if (!selectedRegion) return null;
    const homeGroup = groupedRegions.find((g) => g.code === homeCountry);
    if (homeGroup && homeGroup.regions.some((r) => r.id === selectedRegion.id)) return null;
    // Find which country the selected region belongs to
    const ownerGroup = groupedRegions.find((g) => g.regions.some((r) => r.id === selectedRegion.id));
    return ownerGroup?.code ?? null;
  };

  const getInitialShowOtherCountries = () => {
    if (!selectedRegion) return false;
    const homeGroup = groupedRegions.find((g) => g.code === homeCountry);
    if (homeGroup && homeGroup.regions.some((r) => r.id === selectedRegion.id)) return false;
    return true;
  };

  const [homeCountryExpanded, setHomeCountryExpanded] = useState(getInitialHomeExpanded);
  const [expandedCountry, setExpandedCountry] = useState<string | null>(getInitialExpandedCountry);
  const [showOtherCountries, setShowOtherCountries] = useState(getInitialShowOtherCountries);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [flashRegion, setFlashRegion] = useState<string | null>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // ── Theme suggestion state ────────────────────────────────────
  const prefersReducedMotion = useReducedMotion();
  const [themeSuggestion, setThemeSuggestion] = useState<ThemePaletteVariant | null>(null);
  const [themeTransitioning, setThemeTransitioning] = useState(false);
  const [themeDismissed, setThemeDismissed] = useState(false);
  const [themeApplied, setThemeApplied] = useState(false);

  const handleSelect = useCallback((region: RegionPreset) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("buttonClick");
    setFlashRegion(region.id);
    onSelect(region);
    const homeGroup = groupedRegions.find((g) => g.code === homeCountry);
    const isFromHomeCountry = homeGroup?.regions.some((r) => r.id === region.id);
    if (!isFromHomeCountry) {
      setHomeCountryExpanded(false);
    } else {
      setShowOtherCountries(false);
    }
    setExpandedCountry(null);

    // ── Theme suggestion logic ───────────────────────────────
    const targetPalette = getPaletteVariantForRegion(region.id, region.country);
    const currentPaletteId = loadSavedPaletteId();
    const targetPaletteId = targetPalette?.id ?? null;

    // Only suggest if the target palette is VISUALLY different from current.
    // Compare both the palette ID and the primary color (c1) — if they match
    // the user is already on the right theme and there's no point prompting.
    const currentPalette = currentPaletteId ? (() => {
      for (const variants of Object.values(THEME_PALETTE_VARIANTS)) {
        const found = variants.find((v) => v.id === currentPaletteId);
        if (found) return found;
      }
      return null;
    })() : null;

    const currentC1 = currentPalette?.palette.c1 ?? null;
    const targetC1 = targetPalette?.palette.c1 ?? null;

    // Don't suggest if: same palette ID, OR same primary color (visually identical)
    const sameId = !!targetPaletteId && targetPaletteId === currentPaletteId;
    const sameColor = !!currentC1 && !!targetC1 && currentC1.toLowerCase() === targetC1.toLowerCase();
    const shouldSuggest = !!targetPaletteId && !sameId && !sameColor;

    if (shouldSuggest) {
      // TTL-based dismissal check — 30 days before re-prompting
      const dismissKey = `offgrid_theme_prompt_dismissed_${targetPaletteId}`;
      const dismissedAt = localStorage.getItem(dismissKey);
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      const alreadyDismissed = !!dismissedAt && (Date.now() - parseInt(dismissedAt, 10)) < THIRTY_DAYS_MS;

      if (!alreadyDismissed) {
        setThemeSuggestion(targetPalette);
        setThemeDismissed(false);
        setThemeApplied(false);
      } else {
        setThemeSuggestion(null);
      }
    } else {
      // Same palette — no need to suggest
      setThemeSuggestion(null);
      setThemeDismissed(false);
    }

    setTimeout(() => {
      setFlashRegion(null);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }, 600);
  }, [onSelect, groupedRegions, homeCountry]);

  const activeMode = mode ?? "build";

  // For "other" or newly added regions that lack community data,
  // fetch the climate zone so we can show the "Similar climates" UX
  const isOther = selectedRegion?.id === "other";
  const isPolarOrTropical = selectedRegion && (selectedRegion.id.startsWith("sc-") || selectedRegion.id.startsWith("jp-"));
  const showClimateZone = !!selectedRegion;

  // Extract the country code from the region (for climate zone lookup)
  // sc-norway-north → "NO", sc-finland-north → "FI", sc-norway → "NO", etc.
  const climateCountryCode: string | null = isOther ? null : (() => {
    if (!selectedRegion) return null;
    const id = selectedRegion.id;
    if (id === "sc-norway-north") return "NO";
    if (id === "sc-finland-north") return "FI";
    if (id.startsWith("sc-")) return id.replace("sc-", "").toUpperCase().slice(0, 2);
    if (id.startsWith("jp-")) return "JP";
    return id.split("-")[0].toUpperCase();
  })();

  const climateZone = useClimateZoneLookup(
    climateCountryCode ?? (isOther ? "AU" : null), // fallback to AU for "other"
    isOther ? undefined : selectedRegion?.lat,
    isOther ? undefined : selectedRegion?.lon,
    isOther ? undefined : selectedRegion?.id, // pass region ID for precise climate zone
  );

  const copy = useIntentCopy(intent, "location", {
    title: MODE_STEP_TITLES[activeMode]?.location ?? "Where do you travel?",
    subtitle: MODE_STEP_SUBTITLES[activeMode]?.location ?? "We use this to calculate your real sun hours and solar yield.",
    contextBanner: "Why your location drives every number",
    contextDetail: "Your region drives real ERA5 satellite solar data (sun hours, hottest month for panel derating, coldest month for battery cold capacity loss). A rig sized for Queensland won't survive a Scottish winter — and vice versa. This single answer changes your battery, solar, and autonomy estimates significantly.",
    contextTrust: "Saved to your rig profile — used across all wizard paths",
  });

  const homeGroup = groupedRegions.find((g) => g.code === homeCountry);
  const otherGroups = groupedRegions.filter((g) => g.code !== homeCountry);

  const expandCountry = useCallback((code: string) => {
    setExpandedCountry((prev) => (prev === code ? null : code));
  }, []);

  const regionIsSelected = !!selectedRegion;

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
      </div>

      {/* Title */}
      <div className="mb-5">
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          {copy.title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {copy.subtitle}
        </p>
      </div>

      {/* Subtle subtitle — full context lives in the Help tab */}
      {showContextCard && (
        <p className="text-[11px] mb-4 flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-sun-line" />
          {copy.contextTrust} — tap <strong>Help</strong> for detail
        </p>
      )}

      {/* ── LIKELY YOURS ── */}
      {homeGroup && (
        <div
          className="rounded-2xl border overflow-hidden mb-5"
          style={{
            borderColor: "var(--color-learn)",
            background: "var(--color-card)",
            boxShadow: "var(--shadow-md)",
          }}
        >
          {/* Collapsible header */}
          <button
            onClick={() => {
              hapticManager.trigger("toggle");
              soundManager.play("toggle");
              setHomeCountryExpanded((p) => !p);
            }}
            className="w-full flex items-center justify-between px-4 py-3 cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-lg">{getFlagForCountry(homeGroup.code)}</span>
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                {homeGroup.label}
              </span>
              <span
                className="text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
                style={{
                  background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
                  color: "var(--color-learn)",
                }}
              >
                Likely yours
              </span>
            </div>
            <i
              className={`ri-arrow-down-s-line text-sm transition-transform duration-300 ${homeCountryExpanded ? "rotate-180" : ""}`}
              style={{ color: "var(--color-ink-muted)" }}
            />
          </button>

          {/* Region grid — only when expanded */}
          {homeCountryExpanded && (
            <div className="px-3 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-2 wizard-stagger">
              {homeGroup.regions.map((region, idx) => {
                const isSelected = selectedRegion?.id === region.id;
                const isHovered = hoveredRegion === region.id;
                const isFlashing = flashRegion === region.id;
                const image = REGION_IMAGES[region.id];

                return (
                  <button
                    key={region.id}
                    onClick={() => handleSelect(region)}
                    onMouseEnter={() => setHoveredRegion(region.id)}
                    onMouseLeave={() => setHoveredRegion(null)}
                    className={`relative flex flex-col rounded-xl overflow-hidden text-left transition-all duration-300 cursor-pointer group img-card-zoom ${isFlashing ? "selection-flash" : ""}`}
                    style={{
                      animationDelay: `${0.05 * idx}s`,
                      background: isSelected
                        ? "color-mix(in srgb, var(--color-learn) 8%, var(--color-card))"
                        : "var(--color-surface-muted)",
                      border: isSelected
                        ? "2px solid var(--color-learn)"
                        : isHovered
                          ? "2px solid color-mix(in srgb, var(--color-learn) 30%, var(--color-border))"
                          : "2px solid transparent",
                      boxShadow: isSelected ? "var(--shadow-md)" : "none",
                    }}
                  >
                    <SparkleBurst active={isFlashing} count={8} />

                    {image && (
                      <div className="relative w-full h-[180px] overflow-hidden flex-shrink-0">
                        <img
                          src={image}
                          alt={region.label}
                          className="w-full h-full object-cover object-center"
                          loading="lazy"
                        />
                        <div
                          className="absolute inset-0"
                          style={{
                            background: "linear-gradient(to top, color-mix(in srgb, #000 45%, transparent) 0%, transparent 55%)",
                          }}
                        />
                        {/* Location label — bottom-left */}
                        {REGION_IMAGE_LABELS[region.id] && (
                          <div className="absolute bottom-2 left-2 z-10">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold" style={{ background: "color-mix(in srgb, #000 55%, transparent)", color: "rgba(255,255,255,0.85)", backdropFilter: "blur(4px)" }}>
                              <i className="ri-camera-line text-[8px]" />
                              {REGION_IMAGE_LABELS[region.id]}
                            </span>
                          </div>
                        )}
                        {/* Selection checkmark — top-right */}
                        {isSelected && (
                          <div
                            className="absolute top-3 right-3 z-20 w-6 h-6 flex items-center justify-center rounded-full"
                            style={{ background: "var(--color-learn)" }}
                          >
                            <i className="ri-check-line text-white text-[10px]" />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Body */}
                    <div className="flex flex-col flex-1 p-3 gap-2">
                      <div className="flex items-center justify-between">
                        <span
                          className="text-sm font-semibold"
                          style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}
                        >
                          {region.label}
                        </span>
                        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-sun-line mr-0.5" />
                          {region.sunHours}h/day
                        </span>
                      </div>

                      {/* CTA row */}
                      <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--color-border-light)" }}>
                        <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: isSelected ? "var(--color-learn)" : "var(--color-ink-faint)" }}>
                          {isSelected ? "Selected" : "Select"}
                        </span>
                        <div
                          className="w-6 h-6 flex items-center justify-center rounded-full border transition-all duration-200"
                          style={{
                            borderColor: isSelected ? "var(--color-learn)" : "var(--color-border)",
                            background: isSelected ? "var(--color-learn)" : "transparent",
                          }}
                        >
                          <i className={`${isSelected ? "ri-check-line" : "ri-arrow-right-line"} text-xs`} style={{ color: isSelected ? "#fff" : "var(--color-ink-muted)" }} />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── "Not where you are?" reveal ── */}
      {!showOtherCountries && (
        <button
          onClick={() => {
            hapticManager.trigger("buttonPress");
            setShowOtherCountries(true);
            // Collapse home country when showing other countries
            setHomeCountryExpanded(false);
          }}
          className="w-full flex items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all mb-6"
          style={{
            borderColor: "var(--color-border)",
            color: "var(--color-ink-muted)",
            background: "var(--color-card)",
          }}
        >
          <i className="ri-map-pin-line" />
          Not where you are? Show other countries
        </button>
      )}

      {/* ── Other countries accordion ── */}
      {showOtherCountries && (
        <div className="space-y-2 mb-6">
          {otherGroups.map((group) => {
            const flag = getFlagForCountry(group.code);
            const isExpanded = expandedCountry === group.code;
            return (
              <div
                key={group.code}
                className="rounded-2xl border overflow-hidden transition-all"
                style={{
                  borderColor: isExpanded ? "var(--color-learn)" : "var(--color-border)",
                  background: "var(--color-card)",
                  boxShadow: isExpanded ? "var(--shadow-md)" : "var(--shadow-sm)",
                }}
              >
                {/* Country header — always visible */}
                <button
                  onClick={() => {
                    hapticManager.trigger("toggle");
                    expandCountry(group.code);
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{flag}</span>
                    <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                      {group.label}
                    </span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      {group.regions.length} region{group.regions.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <i
                    className={`ri-arrow-down-s-line text-sm transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
                    style={{ color: "var(--color-ink-muted)" }}
                  />
                </button>

                {/* Region grid — only visible when expanded */}
                {isExpanded && (
                  <div className="px-3 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {group.regions.map((region) => {
                      const isSelected = selectedRegion?.id === region.id;
                      const isHovered = hoveredRegion === region.id;
                      const isFlashing = flashRegion === region.id;
                      const image = REGION_IMAGES[region.id];

                      return (
                        <button
                          key={region.id}
                          onClick={() => handleSelect(region)}
                          onMouseEnter={() => setHoveredRegion(region.id)}
                          onMouseLeave={() => setHoveredRegion(null)}
                          className={`relative flex flex-col rounded-xl overflow-hidden text-left transition-all duration-300 cursor-pointer overflow-hidden group img-card-zoom ${isFlashing ? "selection-flash" : ""}`}
                          style={{
                            background: isSelected
                              ? "color-mix(in srgb, var(--color-learn) 8%, var(--color-card))"
                              : "var(--color-surface-muted)",
                            border: isSelected
                              ? "2px solid var(--color-learn)"
                              : isHovered
                                ? "2px solid color-mix(in srgb, var(--color-learn) 30%, var(--color-border))"
                                : "2px solid transparent",
                            boxShadow: isSelected ? "var(--shadow-md)" : "none",
                          }}
                        >
                          <SparkleBurst active={isFlashing} count={8} />

                          {image && (
                            <div className="relative w-full h-[180px] overflow-hidden flex-shrink-0">
                              <img
                                src={image}
                                alt={region.label}
                                className="w-full h-full object-cover object-center"
                                loading="lazy"
                              />
                              <div
                                className="absolute inset-0"
                                style={{
                                  background: "linear-gradient(to top, color-mix(in srgb, #000 45%, transparent) 0%, transparent 55%)",
                                }}
                              />
                              {/* Location label — bottom-left */}
                              {REGION_IMAGE_LABELS[region.id] && (
                                <div className="absolute bottom-2 left-2 z-10">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold" style={{ background: "color-mix(in srgb, #000 55%, transparent)", color: "rgba(255,255,255,0.85)", backdropFilter: "blur(4px)" }}>
                                    <i className="ri-camera-line text-[8px]" />
                                    {REGION_IMAGE_LABELS[region.id]}
                                  </span>
                                </div>
                              )}
                              {/* Selection checkmark — top-right */}
                              {isSelected && (
                                <div
                                  className="absolute top-3 right-3 z-20 w-6 h-6 flex items-center justify-center rounded-full"
                                  style={{ background: "var(--color-learn)" }}
                                >
                                  <i className="ri-check-line text-white text-[10px]" />
                                </div>
                              )}
                            </div>
                          )}

                          {/* Body */}
                          <div className="flex flex-col flex-1 p-3 gap-2">
                            <div className="flex items-center justify-between">
                              <span
                                className="text-sm font-semibold"
                                style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}
                              >
                                {region.label}
                              </span>
                              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                                <i className="ri-sun-line mr-0.5" />
                                {region.sunHours}h/day
                              </span>
                            </div>

                            {/* CTA row */}
                            <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--color-border-light)" }}>
                              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: isSelected ? "var(--color-learn)" : "var(--color-ink-faint)" }}>
                                {isSelected ? "Selected" : "Select"}
                              </span>
                              <div
                                className="w-6 h-6 flex items-center justify-center rounded-full border transition-all duration-200"
                                style={{
                                  borderColor: isSelected ? "var(--color-learn)" : "var(--color-border)",
                                  background: isSelected ? "var(--color-learn)" : "transparent",
                                }}
                              >
                                <i className={`${isSelected ? "ri-check-line" : "ri-arrow-right-line"} text-xs`} style={{ color: isSelected ? "#fff" : "var(--color-ink-muted)" }} />
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* "Somewhere else" option */}
          {otherRegions.length > 0 && (
            <button
              onClick={() => handleSelect(otherRegions[0])}
              className={`relative flex flex-col rounded-2xl border-2 text-left transition-all duration-300 cursor-pointer overflow-hidden ${flashRegion === "other" ? "selection-flash" : ""}`}
              style={{
                background: selectedRegion?.id === "other"
                  ? "color-mix(in srgb, var(--color-learn) 8%, var(--color-card))"
                  : "var(--color-card)",
                borderColor: selectedRegion?.id === "other" ? "var(--color-learn)" : "var(--color-border)",
                boxShadow: selectedRegion?.id === "other" ? "var(--shadow-md)" : "var(--shadow-sm)",
              }}
            >
              <div className="relative w-full h-[180px] overflow-hidden flex-shrink-0">
                <img
                  src={REGION_IMAGES["other"]}
                  alt="Somewhere else"
                  className="w-full h-full object-cover object-center"
                  loading="lazy"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: "linear-gradient(to top, color-mix(in srgb, #000 25%, transparent) 0%, transparent 50%)",
                  }}
                />
                {/* Selection checkmark — top-right */}
                {selectedRegion?.id === "other" && (
                  <div
                    className="absolute top-3 right-3 z-20 w-6 h-6 flex items-center justify-center rounded-full"
                    style={{ background: "var(--color-learn)" }}
                  >
                    <i className="ri-check-line text-white text-[10px]" />
                  </div>
                )}
              </div>
              <div className="flex flex-col flex-1 p-3 gap-2">
                <div className="flex items-center justify-between">
                  <span
                    className="text-sm font-semibold"
                    style={{ color: selectedRegion?.id === "other" ? "var(--color-ink)" : "var(--color-ink-muted)" }}
                  >
                    Somewhere else
                  </span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-sun-line mr-0.5" />
                    5.0h/day
                  </span>
                </div>
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  We&apos;ll use your climate zone&apos;s real ERA5 solar data
                </span>

                {/* CTA row */}
                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--color-border-light)" }}>
                  <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: selectedRegion?.id === "other" ? "var(--color-learn)" : "var(--color-ink-faint)" }}>
                    {selectedRegion?.id === "other" ? "Selected" : "Select"}
                  </span>
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-full border transition-all duration-200"
                    style={{
                      borderColor: selectedRegion?.id === "other" ? "var(--color-learn)" : "var(--color-border)",
                      background: selectedRegion?.id === "other" ? "var(--color-learn)" : "transparent",
                    }}
                  >
                    <i className={`${selectedRegion?.id === "other" ? "ri-check-line" : "ri-arrow-right-line"} text-xs`} style={{ color: selectedRegion?.id === "other" ? "#fff" : "var(--color-ink-muted)" }} />
                  </div>
                </div>
              </div>
            </button>
          )}

          {/* Collapse back */}
          <button
            onClick={() => { setShowOtherCountries(false); setExpandedCountry(null); }}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ color: "var(--color-ink-muted)" }}
          >
            <i className="ri-arrow-up-line" />
            Hide other countries
          </button>
        </div>
      )}

      {/* ── Results area: LocationCard + Climate zone banner + Next button ── */}
      <div ref={resultsRef} className="space-y-4">
        {selectedRegion && (
          <LocationCard
            region={selectedRegion}
            systemType={systemType}
            selectedSeasons={selectedSeasons}
            worstCasePsh={seasonSunHours}
          />
        )}

        {/* ── Climate zone banner — now shown for ALL regions ── */}
        {selectedRegion && showClimateZone && (
          <div
            className="rounded-2xl p-4 border"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))",
              borderColor: "color-mix(in srgb, var(--color-learn) 18%, var(--color-border))",
            }}
          >
            <div className="flex items-start gap-3 mb-3">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}
              >
                <i className="ri-global-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  {isOther ? "Global climate template applied" : `${selectedRegion.label} climate profile`}
                </p>
                {climateZone.isLoading ? (
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Fetching solar data...</p>
                ) : (
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    {climateZone.zone.name} — {climateZone.zone.description}
                  </p>
                )}
              </div>
            </div>

            {/* Real PSH from ERA5 */}
            {climateZone.seasonalPsh && (
              <div className="grid grid-cols-4 gap-2 mb-3">
                {(["summer", "autumn", "winter", "spring"] as const).map((s) => {
                  const psh = climateZone.seasonalPsh![s];
                  const pshColor = psh < 2 ? "var(--color-error)" : psh < 3.5 ? "var(--color-warning)" : psh < 5 ? "var(--color-learn)" : "var(--color-success)";
                  return (
                    <div key={s} className="flex flex-col items-center p-2 rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
                      <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                        {s.slice(0, 3)}
                      </span>
                      <span className="text-sm font-black mt-0.5" style={{ color: pshColor }}>{psh}h</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Similar to */}
            <div
              className="rounded-xl p-3"
              style={{
                background: "var(--color-surface-muted)",
                border: "1px solid var(--color-border-light)",
              }}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Similar climate to
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {climateZone.similarToLabel}
              </p>
            </div>

            {/* Polar/tropical warnings */}
            {climateZone.zone.hasPolarExtreme && (
              <div className="flex items-start gap-2 mt-2 p-2 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <i className="ri-sun-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  <strong>Polar day/night:</strong> {climateZone.zone.tempNotes}
                </p>
              </div>
            )}
            {climateZone.zone.hasTropicalSeasons && (
              <div className="flex items-start gap-2 mt-2 p-2 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}>
                <i className="ri-cloud-line text-sm flex-shrink-0" style={{ color: "var(--color-build)" }} />
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  <strong>Tropical wet/dry seasons:</strong> Wet season can cut solar yield by 40–50%. Size for dry season peak.
                </p>
              </div>
            )}

            <p className="text-[9px] mt-2 font-semibold" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-0.5" />
              Data from ERA5 climate reanalysis — used across all wizard calculations
            </p>
          </div>
        )}

        {/* ── Cinematic Theme Suggestion Banner ─────────────────────────────── */}
        {themeSuggestion && !themeDismissed && !themeApplied && selectedRegion && (
          <div
            className="rounded-2xl border overflow-hidden animate-fade-up"
            style={{
              background: `linear-gradient(135deg, ${themeSuggestion.palette.c5}22 0%, ${themeSuggestion.palette.c1}12 100%)`,
              borderColor: `${themeSuggestion.palette.c1}35`,
            }}
          >
            {/* Header */}
            <div className="px-4 pt-4 pb-3">
              <div className="flex items-start gap-3">
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ background: `${themeSuggestion.palette.c1}18` }}
                >
                  <i className="ri-palette-line text-base" style={{ color: themeSuggestion.palette.c1 }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    Match the look to {selectedRegion.label}?
                  </p>
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    We’ve got a <strong>{themeSuggestion.name}</strong> theme inspired by this landscape. Switch now or keep your current look.
                  </p>
                </div>
              </div>
            </div>

            {/* Side-by-side swatch preview */}
            <div className="px-4 pb-3 grid grid-cols-2 gap-3">
              {/* Current theme — uses real saved palette colors */}
              <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="h-8 flex" aria-label="Current theme swatch">
                  {(() => {
                    const curPal = getActivePalette();
                    return [curPal.c1, curPal.c2, curPal.c3, curPal.c5, curPal.c6].map((c, i) => (
                      <div key={i} className="flex-1" style={{ background: c }} />
                    ));
                  })()}
                </div>
                <div className="px-2.5 py-1.5" style={{ background: "var(--color-card)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Current</p>
                </div>
              </div>

              {/* Suggested theme — purely visual, no live preview */}
              <div
                className="rounded-xl overflow-hidden border transition-all hover:opacity-90"
                style={{ borderColor: `${themeSuggestion.palette.c1}40` }}
                title={themeSuggestion.name}
              >
                <div className="h-8 flex" aria-label={`${themeSuggestion.name} swatch`}>
                  {([themeSuggestion.palette.c1, themeSuggestion.palette.c2, themeSuggestion.palette.c3, themeSuggestion.palette.c5, themeSuggestion.palette.c6] as string[]).map((c, i) => (
                    <div key={i} className="flex-1" style={{ background: c }} />
                  ))}
                </div>
                <div className="px-2.5 py-1.5 flex items-center gap-1" style={{ background: `${themeSuggestion.palette.c1}10` }}>
                  <p className="text-[9px] font-bold uppercase tracking-wider truncate" style={{ color: themeSuggestion.palette.c1 }}>
                    {themeSuggestion.name}
                  </p>
                  <i className="ri-eye-line text-[8px] flex-shrink-0" style={{ color: themeSuggestion.palette.c1 }} />
                </div>
              </div>
            </div>

            {/* CTA buttons */}
            <div className="px-4 pb-4 flex items-center gap-2">
              <button
                disabled={themeTransitioning}
                onClick={() => {
                  setThemeTransitioning(true);
                  const root = document.documentElement;

                  if (prefersReducedMotion) {
                    // Simple crossfade for reduced motion
                    applyPalette(themeSuggestion!.palette);
                    savePalette(themeSuggestion!.id);
                    setThemeApplied(true);
                    setThemeTransitioning(false);
                    // Dispatch so usePalette refreshes across the app
                    window.dispatchEvent(new StorageEvent("storage", {
                      key: PALETTE_STORAGE_KEY,
                      newValue: themeSuggestion!.id,
                      storageArea: localStorage,
                    }));
                    return;
                  }

                  // Cinematic gradient wipe transition
                  const wiper = document.createElement("div");
                  wiper.style.cssText = [
                    "position: fixed",
                    "inset: 0",
                    "z-index: 9999",
                    "pointer-events: none",
                    `background: linear-gradient(90deg, ${themeSuggestion!.palette.c1} 0%, ${themeSuggestion!.palette.c2} 40%, ${themeSuggestion!.palette.c3} 70%, ${themeSuggestion!.palette.c5} 100%)`,
                    "opacity: 0",
                    "transition: opacity 0.4s ease",
                  ].join("; ");
                  document.body.appendChild(wiper);

                  // Phase 1: fade wiper in
                  requestAnimationFrame(() => {
                    wiper.style.opacity = "0.85";
                    setTimeout(() => {
                      // Phase 2: apply new theme
                      applyPalette(themeSuggestion!.palette);
                      savePalette(themeSuggestion!.id);
                      window.dispatchEvent(new StorageEvent("storage", {
                        key: PALETTE_STORAGE_KEY,
                        newValue: themeSuggestion!.id,
                        storageArea: localStorage,
                      }));
                      // Phase 3: fade wiper out
                      wiper.style.transition = "opacity 0.6s ease";
                      wiper.style.opacity = "0";
                      setTimeout(() => {
                        document.body.removeChild(wiper);
                        setThemeApplied(true);
                        setThemeTransitioning(false);
                        // Subtle pulse on Next button to celebrate the switch
                        nextButtonRef.current?.classList.add("action-glow");
                        setTimeout(() => nextButtonRef.current?.classList.remove("action-glow"), 3000);
                      }, 700);
                    }, 450);
                  });
                }}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap disabled:opacity-60"
                style={{ background: themeSuggestion.palette.c1, color: "#fff" }}
              >
                {themeTransitioning ? (
                  <><i className="ri-loader-4-line" style={{ animation: "spin 0.8s linear infinite" }} />Switching…</>
                ) : (
                  <><i className="ri-palette-fill" />Yes, switch theme</>
                )}
              </button>
              <button
                onClick={() => {
                  // Mark with timestamp for 30-day TTL — will re-prompt after a month
                  if (themeSuggestion) {
                    localStorage.setItem(`offgrid_theme_prompt_dismissed_${themeSuggestion.id}`, String(Date.now()));
                  }
                  setThemeDismissed(true);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap hover:opacity-80"
                style={{ borderColor: `${themeSuggestion.palette.c1}30`, color: "var(--color-ink-muted)", background: "var(--color-card)" }}
              >
                Keep current
              </button>
            </div>
          </div>
        )}

        {/* Confirmed theme switch message */}
        {themeApplied && themeSuggestion && (
          <div
            className="rounded-xl px-4 py-3 flex items-center gap-2.5 animate-fade-up"
            style={{ background: `${themeSuggestion.palette.c1}12`, border: `1px solid ${themeSuggestion.palette.c1}30` }}
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${themeSuggestion.palette.c1}18` }}>
              <i className="ri-check-line text-sm" style={{ color: themeSuggestion.palette.c1 }} />
            </div>
            <p className="text-xs font-semibold flex-1" style={{ color: themeSuggestion.palette.c1 }}>
              {themeSuggestion.name} theme applied — looking good for {selectedRegion?.label}!
            </p>
            <button
              onClick={() => setThemeApplied(false)}
              className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>
        )}

        {/* Next button */}
        <div className="flex flex-col gap-2">
          {!canAdvance && !regionIsSelected && (
            <div className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}>
              <i className="ri-map-pin-line" />
              Select a region above to continue
            </div>
          )}
          <button
            ref={nextButtonRef}
            onClick={() => {
              hapticManager.trigger("buttonPress");
              soundManager.play("buttonClick");
              onNext();
            }}
            disabled={!canAdvance}
            className="w-full flex items-center justify-center gap-2 py-3.5 md:py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            {selectedRegion ? (
              <>
                Next <i className="ri-arrow-right-line" />
              </>
            ) : (
              <>
                Select a region first <i className="ri-map-pin-line" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}