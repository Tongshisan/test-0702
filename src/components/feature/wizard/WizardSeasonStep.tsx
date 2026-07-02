/**
 * WizardSeasonStep v5 — Community Intelligence + Real Solar Data
 *
 * The finished product. No fake multipliers. No fictional 0.7x/1.2x.
 * Every number comes from:
 *   Tier 1: Measured trips from solar_performance_logs (real rigs, real data)
 *   Tier 2: Open-Meteo ERA5 climate reanalysis (20 years of satellite data)
 *   Tier 3: Climate zone heuristics (last resort)
 *
 * Community intelligence shows what members ACTUALLY do in this region —
 * but never pre-selects. The data whispers. The guest decides.
 */

import { useState, useCallback, useMemo } from "react";
import {
  type WizardMode,
  MODE_STEP_TITLES,
  MODE_STEP_SUBTITLES,
  getSeasonalNoteForSelection,
  getSeasonalImagesForRegion,
  getSeasonalHeroImagesForRegion,
  SEASONAL_IMAGE_LABELS,
  type SeasonalImageSet,
} from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import { useSeasonIntel, type SeasonIntelWithSolar } from "@/hooks/useSeasonIntel";
import { hasTropicalSeasons, hasPolarExtreme, getClimateZoneCode } from "@/lib/climateZones";
import SparkleBurst from "@/components/base/SparkleBurst";

interface SeasonPreset {
  key: SeasonKey;
  label: string;
  altLabel?: string;   // label override for polar/tropical regions
  sublabel?: string;   // short descriptor shown under the season name on card
  icon: string;
  color: string;
}

const SEASONS: SeasonPreset[] = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
];

/** Polar season label overrides (Norway, Iceland, Finland, Sweden, Alaska arctic etc) */
const POLAR_SEASONS: SeasonPreset[] = [
  { key: "summer", label: "Polar Day", altLabel: "Summer / Polar Day", sublabel: "24h daylight, midnight sun", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", altLabel: "Autumn", sublabel: "Shortening days, early aurora", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Polar Night", altLabel: "Winter / Polar Night", sublabel: "Near-zero sun, aurora season", icon: "ri-moon-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", altLabel: "Spring", sublabel: "Rapid daylight return", icon: "ri-flower-line", color: "#6b8e5a" },
];

/** Tropical season label overrides (Thailand, Indonesia, sub-Saharan Africa, N Australia etc) */
const TROPICAL_SEASONS: SeasonPreset[] = [
  { key: "summer", label: "Wet Season", altLabel: "Wet Season (Summer)", sublabel: "Monsoon, frequent overcast", icon: "ri-rainy-line", color: "#5a7a96" },
  { key: "autumn", label: "Wet-Dry Shoulder", altLabel: "Shoulder (Autumn)", sublabel: "Transition, decreasing rain", icon: "ri-cloud-line", color: "#a0522d" },
  { key: "winter", label: "Dry Season", altLabel: "Dry Season (Winter)", sublabel: "Clear skies, peak solar", icon: "ri-sun-line", color: "#c8860a" },
  { key: "spring", label: "Pre-Wet Shoulder", altLabel: "Shoulder (Spring)", sublabel: "Building humidity, some cloud", icon: "ri-haze-line", color: "#6b8e5a" },
];

/** Get the season presets appropriate for a region's climate */
function getSeasonPresetsForRegion(regionId: string | null): SeasonPreset[] {
  if (!regionId) return SEASONS;
  // Extract country code from region ID (e.g. "sc-norway" → "NO", "au-nt" → "AU")
  // Scandinavia sub-regions
  const polarRegions = new Set(["sc-norway", "sc-sweden", "sc-finland", "sc-iceland", "us-alaska", "ca-north"]);
  if (polarRegions.has(regionId)) return POLAR_SEASONS;
  // Check by country code for Scandinavia (sc- prefix)
  if (regionId.startsWith("sc-")) return POLAR_SEASONS;
  // Tropical regions
  const tropicalRegions = new Set(["au-nt", "au-qld"]);
  if (tropicalRegions.has(regionId)) return TROPICAL_SEASONS;
  // Check climate zone code by mapping region to country
  const regionCountryMap: Record<string, string> = {
    "au-": "AU", "us-": "US", "uk-": "GB", "eu-": "DE",
    "ca-": "CA", "nz-": "NZ", "jp-": "JP", "za-": "ZA",
  };
  for (const [prefix, country] of Object.entries(regionCountryMap)) {
    if (regionId.startsWith(prefix)) {
      if (hasPolarExtreme(country)) return POLAR_SEASONS;
      if (hasTropicalSeasons(country)) return TROPICAL_SEASONS;
      break;
    }
  }
  return SEASONS;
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

interface WizardSeasonStepProps {
  selectedRegion: RegionPreset | null;
  selectedType: string | null;
  selectedSeasons: SeasonKey[];
  onToggleSeason: (season: SeasonKey) => void;
  onBack: () => void;
  onNext: () => void;
  canAdvance: boolean;
  mode: WizardMode | null;
  showContextCard?: boolean;
}

export default function WizardSeasonStep({
  selectedRegion,
  selectedType,
  selectedSeasons,
  onToggleSeason,
  onBack,
  onNext,
  canAdvance,
  mode,
  showContextCard = true,
}: WizardSeasonStepProps) {
  const [hoveredSeason, setHoveredSeason] = useState<SeasonKey | null>(null);
  const [imageLoaded, setImageLoaded] = useState<Record<string, boolean>>({});
  const [flashSeason, setFlashSeason] = useState<SeasonKey | null>(null);

  // Climate-adaptive season presets — shows Polar Day/Night for Iceland/Norway, Wet/Dry for tropics
  const activeSeasonPresets = useMemo(
    () => getSeasonPresetsForRegion(selectedRegion?.id ?? null),
    [selectedRegion]
  );

  // Whether we're in a polar or tropical climate mode
  const isClimateAdapted = useMemo(
    () => activeSeasonPresets !== SEASONS,
    [activeSeasonPresets]
  );

  const activeMode = mode ?? "build";
  const title = MODE_STEP_TITLES[activeMode]?.season ?? "When do you travel?";
  const subtitle =
    MODE_STEP_SUBTITLES[activeMode]?.season ??
    "Solar yield changes dramatically by season. We size your system for the worst month.";

  // ── Real community + solar intelligence ──────────────────────────────
  const intel = useSeasonIntel(selectedRegion?.id ?? null, selectedType);

  const primarySeason = selectedSeasons.length > 0 ? selectedSeasons[0] : null;

  // Worst-case sun hours from real data
  // Priority: ERA5 > measured community data > region base (fallback only)
  // ERA5 is a 5-year real satellite dataset — the most reliable number available.
  // Community measured data may have a small or skewed sample, so ERA5 takes precedence.
  const worstCase = useMemo(() => {
    if (selectedSeasons.length === 0) return null;

    let worstPsh = Infinity;
    let worstSeason: SeasonKey | null = null;
    let worstSource = "";

    for (const s of selectedSeasons) {
      // Priority 1: ERA5 real satellite data (most reliable — 5+ years, global coverage)
      const era5 = intel.era5SunHours[s];
      if (era5 != null && era5 > 0) {
        if (era5 < worstPsh) {
          worstPsh = era5;
          worstSeason = s;
          worstSource = "era5";
        }
        continue;
      }

      // Priority 2: Community measured data (only if ERA5 unavailable)
      const measured = intel.measuredSunHours[s];
      if (measured != null && measured > 0) {
        if (measured < worstPsh) {
          worstPsh = measured;
          worstSeason = s;
          worstSource = "measured";
        }
        continue;
      }

      // Priority 3: Region base sunHours (last-resort fallback)
      const base = selectedRegion?.sunHours ?? 5.0;
      if (base < worstPsh) {
        worstPsh = base;
        worstSeason = s;
        worstSource = "base";
      }
    }

    if (worstPsh === Infinity || worstSeason === null) return null;

    const seasonLabel = activeSeasonPresets.find((x) => x.key === worstSeason)?.label ?? "";
    return {
      psh: Math.round(worstPsh * 10) / 10,
      season: worstSeason,
      seasonLabel,
      source: worstSource,
    };
  }, [selectedSeasons, intel, selectedRegion]);

  // Average sun hours across selected seasons (for hero display)
  // ERA5 first — it's the real satellite number, not a fake multiplier.
  const avgSunHours = useMemo(() => {
    if (selectedSeasons.length === 0) return selectedRegion?.sunHours ?? 5.0;

    let total = 0;
    let count = 0;
    for (const s of selectedSeasons) {
      // ERA5 > measured > region base
      const psh =
        (intel.era5SunHours[s] != null && intel.era5SunHours[s] > 0
          ? intel.era5SunHours[s]
          : intel.measuredSunHours[s] != null && intel.measuredSunHours[s] > 0
            ? intel.measuredSunHours[s]
            : null) ??
        selectedRegion?.sunHours ??
        5.0;
      total += psh;
      count++;
    }
    return count > 0 ? Math.round((total / count) * 10) / 10 : 5.0;
  }, [selectedSeasons, intel, selectedRegion]);

  const seasonalNote =
    selectedRegion && selectedType
      ? getSeasonalNoteForSelection(selectedSeasons, selectedType)
      : null;

  const regionCardImages: SeasonalImageSet = useMemo(
    () =>
      selectedRegion
        ? getSeasonalImagesForRegion(selectedRegion.id)
        : getSeasonalImagesForRegion("other"),
    [selectedRegion]
  );
  const regionHeroImages: SeasonalImageSet = useMemo(
    () =>
      selectedRegion
        ? getSeasonalHeroImagesForRegion(selectedRegion.id)
        : getSeasonalHeroImagesForRegion("other"),
    [selectedRegion]
  );

  // hero images re-animate when selected seasons change via CSS keyframes

  const handleToggle = useCallback(
    (seasonKey: SeasonKey) => {
      setFlashSeason(seasonKey);
      onToggleSeason(seasonKey);
      setTimeout(() => setFlashSeason(null), 600);
    },
    [onToggleSeason]
  );

  const handleImageLoad = (key: string) =>
    setImageLoaded((prev) => ({ ...prev, [key]: true }));

  const heroPanelCount = selectedSeasons.length;

  const getGridClass = (count: number): string => {
    if (count <= 1) return "";
    if (count === 2) return "grid grid-cols-2";
    if (count === 3) return "grid grid-cols-3";
    return "grid grid-cols-2 grid-rows-2";
  };

  const renderSingleHero = () => {
    const activeHeroImage = primarySeason
      ? regionHeroImages[primarySeason]
      : regionHeroImages.spring;
    const stableKey = `hero-single-${selectedRegion?.id ?? "other"}-${primarySeason ?? "spring"}`;
    return (
      <img
        key={stableKey}
        src={activeHeroImage}
        alt={`${selectedRegion?.label ?? "Your region"} in ${primarySeason ?? "spring"}`}
        className="absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out animate-hero-enter"
        onLoad={() => handleImageLoad(stableKey)}
      />
    );
  };

  const renderMultiHero = () => {
    const orderedSeasons = selectedSeasons.slice(0, 4);
    const gridClass = getGridClass(orderedSeasons.length);

    return (
      <div className={`absolute inset-0 ${gridClass} gap-0.5`}>
        {orderedSeasons.map((seasonKey, idx) => {
          const season = activeSeasonPresets.find((s) => s.key === seasonKey);
          if (!season) return null;
          const heroImg = regionHeroImages[seasonKey];
          const stableKey = `hero-${selectedRegion?.id ?? "other"}-${seasonKey}`;

          return (
            <div
              key={seasonKey}
              className="relative overflow-hidden"
              style={{ animationDelay: `${idx * 120}ms` }}
            >
              <img
                src={heroImg}
                alt={`${selectedRegion?.label ?? ""} in ${season.label}`}
                className="w-full h-full object-cover object-center animate-hero-enter"
                style={{ animationDelay: `${idx * 120}ms` }}
                onLoad={() => handleImageLoad(stableKey)}
              />
              <div className="absolute bottom-0 left-0 right-0 p-2 md:p-3">
                <div
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] md:text-xs font-bold backdrop-blur-sm"
                  style={{
                    background: "rgba(255,255,255,0.88)",
                    color: season.color,
                    border: `1px solid ${season.color}40`,
                  }}
                >
                  <i className={`${season.icon} text-[10px] md:text-xs`} />
                  {season.label}
                </div>
              </div>
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ border: `2px solid ${season.color}44` }}
              />
            </div>
          );
        })}
      </div>
    );
  };

  const heroSeasonLabel = useMemo(() => {
    if (selectedSeasons.length === 0) return "Select your seasons";
    if (selectedSeasons.length === 1)
      return activeSeasonPresets.find((s) => s.key === selectedSeasons[0])?.label ?? "";
    const labels = selectedSeasons
      .map((k) => activeSeasonPresets.find((s) => s.key === k)?.label ?? "")
      .filter(Boolean);
    if (labels.length === 2) return `${labels[0]} + ${labels[1]}`;
    if (labels.length === 3)
      return `${labels[0]} + ${labels[1]} + ${labels[2]}`;
    return isClimateAdapted ? "Full year" : "All year round";
  }, [selectedSeasons, activeSeasonPresets, isClimateAdapted]);

  // Data source badge for hero
  // ERA5 is our primary and most trusted source — label it that way.
  const dataSourceBadge = useMemo(() => {
    if (!worstCase) return null;
    if (worstCase.source === "era5")
      return { label: "ERA5 satellite data", color: "var(--color-success)" };
    if (worstCase.source === "measured")
      return { label: "Community measured", color: "#c8860a" };
    return { label: "Regional estimate", color: "var(--color-ink-faint)" };
  }, [worstCase]);

  // Helper: get sun hours for a specific season from real data
  // ERA5 first — satellite-derived, 5-year average, most reliable.
  const getSeasonPsh = (seasonKey: SeasonKey): number => {
    const era5 = intel.era5SunHours[seasonKey];
    if (era5 != null && era5 > 0) return era5;
    const measured = intel.measuredSunHours[seasonKey];
    if (measured != null && measured > 0) return measured;
    return selectedRegion?.sunHours ?? 5.0;
  };

  // Helper: get data source label for a season
  const getSeasonSource = (seasonKey: SeasonKey): string => {
    if (intel.era5SunHours[seasonKey] != null && intel.era5SunHours[seasonKey] > 0) return "era5";
    if (intel.measuredSunHours[seasonKey] != null && intel.measuredSunHours[seasonKey] > 0) return "measured";
    return "base";
  };

  // ── Mode-aware "Why this matters" context ────────────────────────────
  const whyThisMatters = useMemo(() => {
    const m = mode ?? "build";
    if (m === "build") {
      return `A rig sized for summer will die in winter. Pick every season you travel in — we size for the worst one so you're covered year-round. This becomes part of your rig profile, so every future calculation uses your real seasonal data.`;
    }
    if (m === "upgrade") {
      return `If your battery drains in winter, that's your real bottleneck. Pick the seasons you need to cover — we'll show exactly what to add. Your rig profile stores this so upgrade advice is always season-smart.`;
    }
    if (m === "travel") {
      return `Winter trips need far more battery than summer for the same stops. Pick your travel months — we'll warn you before you run flat. This goes into your rig profile for all future trip planning.`;
    }
    return `Most "my battery died" complaints happen in winter. Pick when your problem shows up — we can narrow the cause fast. Your rig profile keeps this context so Watt always gives targeted advice.`;
  }, [mode, selectedType, selectedRegion]);

  return (
    <div className="wizard-step-enter">
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> Change location
        </button>

        {/* Data confidence badge */}
        {intel.dataConfidence !== "low" && (
          <span
            className="text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
            style={{
              background:
                intel.dataConfidence === "high"
                  ? "color-mix(in srgb, #22c55e 10%, var(--color-surface))"
                  : "color-mix(in srgb, #f97316 10%, var(--color-surface))",
              color:
                intel.dataConfidence === "high" ? "var(--color-success)" : "var(--color-warning)",
              border: `1px solid ${intel.dataConfidence === "high" ? "#22c55e30" : "#f9731630"}`,
            }}
          >
            <i
              className={`${intel.dataConfidence === "high" ? "ri-shield-check-line" : "ri-bar-chart-line"} text-[9px]`}
            />
            {intel.dataConfidence === "high" ? "High confidence" : "Medium confidence"}
          </span>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          STEP TITLE
          ═══════════════════════════════════════════════════════════════ */}
      <div className="mb-5">
        <h2
          className="text-xl md:text-2xl font-black mb-1.5"
          style={{ color: "var(--color-ink)" }}
        >
          {title}
        </h2>
        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--color-ink-muted)" }}
        >
          {subtitle}
        </p>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          CINEMATIC HERO — shows selected seasons imagery
          ═══════════════════════════════════════════════════════════════ */}
      <div className="relative rounded-2xl overflow-hidden mb-5 group">
        <div
          className="relative w-full overflow-hidden"
          style={{ aspectRatio: "16 / 7", maxHeight: "240px" }}
        >
          {heroPanelCount <= 1 ? renderSingleHero() : renderMultiHero()}
          {/* Skeleton check uses stable keys based on region+season, not heroKey counter */}
          {(() => {
            const isSingleLoaded = primarySeason
              ? imageLoaded[`hero-single-${selectedRegion?.id ?? "other"}-${primarySeason}`]
              : imageLoaded[`hero-single-${selectedRegion?.id ?? "other"}-spring`];
            const allMultiLoaded = selectedSeasons.slice(0, 4).every(
              (s) => imageLoaded[`hero-${selectedRegion?.id ?? "other"}-${s}`]
            );
            const hasLoaded = heroPanelCount <= 1 ? isSingleLoaded : allMultiLoaded;

            return !hasLoaded && (
              <div className="absolute inset-0 overflow-hidden">
                {/* Shimmer base */}
                <div
                  className="absolute inset-0"
                  style={{
                    background: "linear-gradient(135deg, #d4cfc8 0%, #c8c3bc 50%, #d4cfc8 100%)",
                  }}
                />
                {/* Animated shimmer sweep */}
                <div
                  className="absolute inset-0"
                  style={{
                    background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.25) 50%, transparent 100%)",
                    animation: "shimmer 1.8s ease-in-out infinite",
                    backgroundSize: "200% 100%",
                  }}
                />
                {/* Season icon placeholder */}
                <div className="absolute inset-0 flex items-center justify-center gap-3">
                  {(selectedSeasons.length > 0 ? selectedSeasons : ["spring"]).slice(0, 4).map((s) => {
                    const meta = activeSeasonPresets.find((x) => x.key === s);
                    return meta ? (
                      <div
                        key={s}
                        className="w-10 h-10 flex items-center justify-center rounded-full"
                        style={{ background: `${meta.color}33` }}
                      >
                        <i className={`${meta.icon} text-lg`} style={{ color: `${meta.color}88` }} />
                      </div>
                    ) : null;
                  })}
                </div>
              </div>
            );
          })()}
          {/* Very subtle overlay — photos stay bright and alive */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, color-mix(in srgb, #000 18%, transparent) 0%, color-mix(in srgb, #000 2%, transparent) 60%, transparent 100%)",
            }}
          />
          <div className="absolute top-3 left-3 md:top-4 md:left-4 z-10">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm"
              style={{
                background: "rgba(255,255,255,0.15)",
                color: "rgba(255,255,255,0.9)",
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            >
              <i className="ri-map-pin-line" />
              {selectedRegion?.label ?? "Your region"}
            </span>
          </div>
          {selectedSeasons.length > 1 && (
            <div className="absolute top-3 right-3 md:top-4 md:right-4 z-10">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm"
                style={{
                  background: "rgba(255,255,255,0.15)",
                  color: "rgba(255,255,255,0.9)",
                  border: "1px solid rgba(255,255,255,0.2)",
                }}
              >
                <i className="ri-stack-line" /> {selectedSeasons.length} seasons
              </span>
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 p-4 md:p-5 z-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p
                  className="text-white/70 text-xs font-semibold uppercase tracking-wider mb-1.5"
                >
                  {heroSeasonLabel}
                </p>
                <p className="text-white text-xl md:text-2xl font-black leading-tight drop-shadow-lg">
                  {avgSunHours}h average sun / day
                </p>
                {worstCase && (
                  <p className="text-white/60 text-[11px] font-medium mt-1">
                    Sized for worst case: {worstCase.psh}h ·{" "}
                    {worstCase.seasonLabel}
                    {dataSourceBadge && (
                      <span
                        className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold"
                        style={{
                          background: `${dataSourceBadge.color}33`,
                          color: dataSourceBadge.color,
                        }}
                      >
                        {dataSourceBadge.label}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          COMMUNITY INTELLIGENCE STRIP (MOVED BELOW HERO)
          ═══════════════════════════════════════════════════════════════ */}
      {intel.sampleSize > 0 && (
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
                background:
                  "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
              }}
            >
              <i
                className="ri-group-line text-sm"
                style={{ color: "var(--color-learn)" }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-bold mb-1"
                style={{ color: "var(--color-ink)" }}
              >
                Community members like you in {selectedRegion?.label ?? "this region"}
              </p>
              <p
                className="text-[11px] leading-relaxed"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {intel.communityRigCount > 0 ? (
                  <>
                    <strong style={{ color: "var(--color-learn)" }}>
                      {intel.communityRigCount} rig{intel.communityRigCount !== 1 ? "s" : ""}
                    </strong>{" "}
                    shared their setup. Most travel in{" "}
                    <strong style={{ color: "var(--color-learn)" }}>
                      {intel.communityTopSeasons
                        .slice(0, 2)
                        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
                        .join(" & ")}
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    <strong style={{ color: "var(--color-learn)" }}>
                      {intel.sampleSize} member{intel.sampleSize !== 1 ? "s" : ""}
                    </strong>{" "}
                    shared their season choices. Most choose{" "}
                    <strong style={{ color: "var(--color-learn)" }}>
                      {intel.communityTopSeasons
                        .slice(0, 2)
                        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
                        .join(" & ")}
                    </strong>
                    .
                  </>
                )}
              </p>

              {/* Mini histogram of community season distribution */}
              {intel.communityTopSeasons.length > 0 && (
                <div className="flex items-center gap-1 mt-2.5">
                  {activeSeasonPresets.map((s) => {
                    const pct = intel.communitySeasonPct[s.key] ?? 0;
                    const isTop = intel.communityTopSeasons.includes(s.key);
                    return (
                      <div key={s.key} className="flex-1 flex flex-col gap-1">
                        <div className="flex items-end gap-0.5 h-8">
                          <div
                            className="w-full rounded-sm transition-all duration-700"
                            style={{
                              height: `${Math.max(pct, 4)}%`,
                              background: isTop
                                ? `color-mix(in srgb, ${s.color} 70%, var(--color-surface))`
                                : `color-mix(in srgb, ${s.color} 25%, var(--color-surface))`,
                              minHeight: pct > 0 ? "4px" : "2px",
                            }}
                          />
                        </div>
                        <span
                          className="text-[8px] font-bold text-center uppercase tracking-wider"
                          style={{
                            color: isTop ? s.color : "var(--color-ink-faint)",
                          }}
                        >
                          {s.label.slice(0, 3)}
                        </span>
                        {/* Polar/tropical region: show alt label tooltip */}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          SEASONAL TIP BANNER
          ═══════════════════════════════════════════════════════════════ */}
      {seasonalNote && (
        <div
          className="flex items-start gap-2.5 px-4 py-3.5 mb-5 rounded-xl"
          style={{
            background:
              "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
            border:
              "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))",
          }}
        >
          <i
            className="ri-lightbulb-flash-line text-sm mt-0.5 flex-shrink-0"
            style={{ color: "var(--color-learn)" }}
          />
          <p
            className="text-xs leading-relaxed"
            style={{ color: "var(--color-ink-muted)" }}
          >
            {seasonalNote}
          </p>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          PHOTO STRIP — Season Cards with real data (CORE SELECTION)
          ═══════════════════════════════════════════════════════════════ */}
      {/* Climate adapted label banner */}
      {isClimateAdapted && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3 text-xs"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-learn) 18%, var(--color-border))",
          }}
        >
          <i className="ri-compass-3-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
          <span style={{ color: "var(--color-ink-muted)" }}>
            <strong style={{ color: "var(--color-ink)" }}>Season labels adapted</strong> for this region’s climate —
            {activeSeasonPresets === POLAR_SEASONS
              ? " polar day/night replaces standard Summer/Winter."
              : " wet/dry seasons replace standard Summer/Winter."}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mb-5 wizard-stagger">
        {activeSeasonPresets.map((season) => {
          const isSelected = selectedSeasons.includes(season.key);
          const isHovered = hoveredSeason === season.key;
          const isFlashing = flashSeason === season.key;
          const seasonPsh = getSeasonPsh(season.key);
          const seasonSource = getSeasonSource(season.key);
          const isCommunityPopular = intel.communityTopSeasons.includes(season.key);
          const communityPct = intel.communitySeasonPct[season.key] ?? 0;
          const seasonImage = regionCardImages[season.key];

          return (
            <button
              key={season.key}
              onClick={() => handleToggle(season.key)}
              onMouseEnter={() => setHoveredSeason(season.key)}
              onMouseLeave={() => setHoveredSeason(null)}
              className={`relative flex flex-col rounded-2xl overflow-hidden border-2 text-left transition-all duration-300 cursor-pointer group ${isFlashing ? "selection-flash" : ""}`}
              style={{
                background: "var(--color-card)",
                borderColor: isSelected
                  ? season.color
                  : isHovered
                    ? "color-mix(in srgb, var(--color-learn) 40%, var(--color-border))"
                    : "var(--color-border)",
                boxShadow: isSelected
                  ? `0 12px 32px ${season.color}22, 0 0 0 1px ${season.color}18`
                  : isHovered
                    ? "0 8px 24px rgba(28,43,30,0.08)"
                    : "0 1px 4px rgba(28,43,30,0.02)",
                transform: isHovered ? "translateY(-3px)" : "translateY(0)",
              }}
            >
              <SparkleBurst
                active={flashSeason === season.key}
                color={season.color}
                count={8}
              />
              <div
                className="relative w-full overflow-hidden"
                style={{ aspectRatio: "900 / 380" }}
              >
                <img
                  src={seasonImage}
                  alt={`${selectedRegion?.label ?? ""} in ${season.label}`}
                  className={`w-full h-full object-cover object-center transition-transform duration-500 ${isHovered ? "scale-110" : "scale-100"}`}
                  loading="lazy"
                  onLoad={() => handleImageLoad(season.key)}
                />
                {!imageLoaded[season.key] && (
                  <div className="absolute inset-0 overflow-hidden">
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(135deg, ${season.color}22 0%, ${season.color}11 50%, ${season.color}22 100%)`,
                        backgroundColor: "#d4cfc8",
                      }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.2) 50%, transparent 100%)",
                        animation: "shimmer 1.6s ease-in-out infinite",
                        backgroundSize: "200% 100%",
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-full"
                        style={{ background: `${season.color}22` }}
                      >
                        <i className={`${season.icon} text-base`} style={{ color: `${season.color}66` }} />
                      </div>
                    </div>
                  </div>
                )}
                {/* Top-left frosted pill: icon + sun hours (unified model) */}
                <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20">
                  <div className="w-5 h-5 flex items-center justify-center rounded-full bg-white/20">
                    <i className={`${season.icon} text-white text-xs`} />
                  </div>
                  <span className="text-[10px] font-semibold text-white/90 whitespace-nowrap">
                    {seasonPsh}h sun
                  </span>
                </div>
                {/* Location caption — bottom-left: specific landmark if mapped, else region label */}
                {(() => {
                  const regionId = selectedRegion?.id ?? "other";
                  const label = SEASONAL_IMAGE_LABELS[regionId]?.[season.key] ?? selectedRegion?.label;
                  return label ? (
                    <div className="absolute bottom-2 left-2 z-20">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold" style={{ background: "color-mix(in srgb, #000 55%, transparent)", color: "rgba(255,255,255,0.85)", backdropFilter: "blur(4px)" }}>
                        <i className="ri-map-pin-line text-[8px]" />
                        {label}
                      </span>
                    </div>
                  ) : null;
                })()}
                {/* Selection checkmark — top-right */}
                {isSelected && (
                  <div
                    className="absolute top-3 right-3 z-20 w-6 h-6 flex items-center justify-center rounded-full"
                    style={{ background: season.color }}
                  >
                    <i className="ri-check-line text-white text-[10px]" />
                  </div>
                )}
                {/* Very subtle warm overlay */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, color-mix(in srgb, #000 18%, transparent) 0%, color-mix(in srgb, #000 2%, transparent) 60%, transparent 100%)",
                  }}
                />
                {/* Hover icon overlay */}
                <div
                  className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${isHovered ? "opacity-100" : "opacity-0"}`}
                  style={{
                    background: "rgba(248,246,241,0.18)",
                  }}
                >
                  <div
                    className="w-10 h-10 flex items-center justify-center rounded-full backdrop-blur-sm"
                    style={{ background: "rgba(255,255,255,0.2)" }}
                  >
                    <i className={`${season.icon} text-white text-lg`} />
                  </div>
                </div>
              </div>
              <div className="p-3">
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <span
                      className="text-sm font-bold"
                      style={{
                        color: isSelected ? season.color : "var(--color-ink-muted)",
                      }}
                    >
                      {season.label}
                    </span>
                    {season.sublabel && (
                      <p className="text-[8px] leading-tight mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                        {season.sublabel}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <i
                      className="ri-check-line text-sm"
                      style={{ color: season.color }}
                    />
                  )}
                </div>
                {/* Data source micro-label */}
                <p
                  className="text-[9px] font-medium mb-0.5"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  {seasonSource === "era5" ? (
                    <span style={{ color: "var(--color-success)" }}>
                      <i className="ri-earth-line mr-0.5" />
                      ERA5 satellite
                    </span>
                  ) : seasonSource === "measured" ? (
                    <span style={{ color: "#c8860a" }}>
                      <i className="ri-bar-chart-line mr-0.5" />
                      Community data
                    </span>
                  ) : (
                    <span>Regional estimate</span>
                  )}
                </p>
                {/* Community hint */}
                {isCommunityPopular && (
                  <p
                    className="text-[9px] font-medium"
                    style={{ color: season.color }}
                  >
                    <i className="ri-group-line mr-0.5 text-[8px]" />
                    {communityPct}% of members travel in {season.label}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          WINTER NOTE BANNER — only for cold regions
          ═══════════════════════════════════════════════════════════════ */}
      {selectedSeasons.includes("winter") && (() => {
        // ERA5-first for the winter warning too
        const winterPsh = (intel.era5SunHours["winter"] != null && intel.era5SunHours["winter"] > 0
          ? intel.era5SunHours["winter"]
          : intel.measuredSunHours["winter"] != null && intel.measuredSunHours["winter"] > 0
            ? intel.measuredSunHours["winter"]
            : null) ?? selectedRegion?.sunHours ?? 5.0;
        if (winterPsh >= 3.5) return null;
        return (
          <div
            className="rounded-xl px-3.5 py-3 mb-5 flex items-start gap-2.5"
            style={{
              background: "color-mix(in srgb, #5a7a96 8%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, #5a7a96 20%, var(--color-border))",
            }}
          >
            <i className="ri-snowflake-line text-sm mt-0.5 flex-shrink-0" style={{ color: "#5a7a96" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "#5a7a96" }}>Winter camping here means {winterPsh}h sun/day</strong>{" "}
              — we size for that. Your battery bank will be larger to cover the shortfall on cloudy winter days.
            </p>
          </div>
        );
      })()}

      {/* Subtle subtitle — full context lives in the Help tab */}
      {showContextCard && (
        <p className="text-[11px] mb-4 flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-sun-line" />
          We size for your worst-case season — tap <strong>Help</strong> for detail
        </p>
      )}

      {/* NEXT BUTTON */}
      <button
        onClick={onNext}
        disabled={!canAdvance}
        className="w-full flex flex-col items-center justify-center gap-0.5 py-3.5 md:py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
        style={{ background: "var(--color-learn)" }}
      >
        <span className="flex items-center gap-2">
          {selectedSeasons.length === 0
            ? "Select at least one season"
            : selectedSeasons.length === 1
              ? `Next: Size for ${activeSeasonPresets.find((s) => s.key === selectedSeasons[0])?.label ?? (selectedSeasons[0].charAt(0).toUpperCase() + selectedSeasons[0].slice(1))}`
              : `Next: Size for ${selectedSeasons.length} seasons`}
          <i className="ri-arrow-right-line" />
        </span>
        {worstCase && (
          <span className="text-[10px] font-medium opacity-80">
            Sized for worst case: {worstCase.seasonLabel} ({worstCase.psh}h{" "}
            {worstCase.source === "era5"
              ? "ERA5 satellite"
              : worstCase.source === "measured"
                ? "community data"
                : "estimate"}
            )
          </span>
        )}
      </button>
    </div>
  );
}