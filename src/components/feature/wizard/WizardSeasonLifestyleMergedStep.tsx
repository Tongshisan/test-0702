/**
 * WizardSeasonLifestyleMergedStep — Season + Duration in one card
 *
 * Guest flow: pick exactly ONE season. Configured loads + sizing is for that season only.
 * Signed-up flow: pick multiple seasons with per-season duration. Sized for worst-case.
 *
 * UI pattern:
 *   - Season photo cards (same as WizardSeasonStep)
 *   - Guest: radio single-select, duration pills for selected season
 *   - Signed-up: checkbox multi-select, duration pills per selected season
 *   - Live summary bar reflects the active flow
 */

import { useState, useCallback, useMemo, useRef } from "react";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";
import {
  type WizardMode,
  MODE_STEP_TITLES,
  MODE_STEP_SUBTITLES,
  getSeasonalNoteForSelection,
  getSeasonalImagesForRegion,
  SEASONAL_IMAGE_LABELS,
  type SeasonalImageSet,
} from "@/lib/rigTypeConfig";
import { type WizardIntent, useIntentCopy } from "@/lib/wizardIntentCopy";
import { type SeasonKey } from "@/lib/seasonDetect";
import { useSeasonIntel, type SeasonIntelWithSolar } from "@/hooks/useSeasonIntel";
import { type LifestyleProfile } from "./WizardLifestyleStep";
import { DC_BASE_LOAD_META } from "@/lib/wizardShared";
import SparkleBurst from "@/components/base/SparkleBurst";

/* ── Seasonal load impact helper ──────────────────────────────────── */
function getSeasonLoadImpact(season: SeasonKey): { label: string; level: "low" | "moderate" | "high" | "highest" } {
  let totalMinutes = 0;
  let heaterMins = 0;
  let fanMins = 0;
  let lightsMins = 0;
  for (const meta of Object.values(DC_BASE_LOAD_META)) {
    const mins = meta.seasonalMinutes[season] ?? meta.defaultMinutes;
    totalMinutes += mins;
  }
  heaterMins = DC_BASE_LOAD_META.heater?.seasonalMinutes[season] ?? DC_BASE_LOAD_META.heater?.defaultMinutes ?? 0;
  fanMins = DC_BASE_LOAD_META.fan?.seasonalMinutes[season] ?? DC_BASE_LOAD_META.fan?.defaultMinutes ?? 0;
  lightsMins = DC_BASE_LOAD_META.lights?.seasonalMinutes[season] ?? DC_BASE_LOAD_META.lights?.defaultMinutes ?? 0;

  const seasonTotals: Record<SeasonKey, number> = { summer: 0, autumn: 0, winter: 0, spring: 0 };
  for (const s of ["summer", "autumn", "winter", "spring"] as SeasonKey[]) {
    let sTotal = 0;
    for (const meta of Object.values(DC_BASE_LOAD_META)) {
      sTotal += meta.seasonalMinutes[s] ?? meta.defaultMinutes;
    }
    seasonTotals[s] = sTotal;
  }
  const maxTotal = Math.max(...Object.values(seasonTotals));
  const minTotal = Math.min(...Object.values(seasonTotals));
  const ratio = (totalMinutes - minTotal) / (maxTotal - minTotal || 1);

  if (season === "winter") {
    return {
      label: `Heater ${Math.round(heaterMins / 60)}h + lights ${Math.round(lightsMins / 60)}h — highest daily load`,
      level: "highest",
    };
  }
  if (season === "summer") {
    return {
      label: `Fan ${Math.round(fanMins / 60)}h — moderate load increase`,
      level: "moderate",
    };
  }
  const isHigh = ratio > 0.6;
  return {
    label: "Balanced loads — moderate consumption",
    level: isHigh ? "moderate" : "low",
  };
}

interface SeasonPreset {
  key: SeasonKey;
  label: string;
  icon: string;
  color: string;
}

const SEASONS: SeasonPreset[] = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
];

const DURATION_OPTIONS: { id: LifestyleProfile; label: string; tripDays: number; autonomyDays: number; desc: string; isCustom?: boolean }[] = [
  { id: "weekend",  label: "Weekend",   tripDays: 2,   autonomyDays: 1, desc: "2-day trips — 1 cloudy day buffer" },
  { id: "touring",  label: "Week",   tripDays: 7,   autonomyDays: 2, desc: "7-day trips — 2-day rain buffer" },
  { id: "fulltime", label: "Full-time", tripDays: 365, autonomyDays: 3, desc: "Permanent off-grid — solar + alternator daily" },
];

interface RegionPreset {
  id: string;
  label: string;
  country: string;
  countryLabel: string;
  lat: number;
  lon: number;
  sunHours: number;
}

interface WizardSeasonLifestyleMergedStepProps {
  selectedRegion: RegionPreset | null;
  selectedType: string | null;
  selectedSeasons: SeasonKey[];
  seasonDurations: Record<SeasonKey, LifestyleProfile | null>;
  onToggleSeason: (season: SeasonKey) => void;
  onSetSeasonDuration: (season: SeasonKey, duration: LifestyleProfile) => void;
  onBack: () => void;
  onNext: () => void;
  canAdvance: boolean;
  mode: WizardMode | null;
  showContextCard?: boolean;
  intent?: WizardIntent | null;
  isGuest?: boolean;
}

export default function WizardSeasonLifestyleMergedStep({
  selectedRegion,
  selectedType,
  selectedSeasons,
  seasonDurations,
  onToggleSeason,
  onSetSeasonDuration,
  onBack,
  onNext,
  canAdvance,
  mode,
  showContextCard = true,
  intent,
  isGuest = false,
}: WizardSeasonLifestyleMergedStepProps) {
  const [hoveredSeason, setHoveredSeason] = useState<SeasonKey | null>(null);
  const [flashSeason, setFlashSeason] = useState<SeasonKey | null>(null);
  const [showDurationReview, setShowDurationReview] = useState(false);
  const [customAutonomy, setCustomAutonomy] = useState<Record<SeasonKey, number>>({
    summer: 2, autumn: 2, winter: 2, spring: 2,
  });
  const seasonCardsRef = useRef<HTMLDivElement>(null);
  const reviewPanelRef = useRef<HTMLDivElement>(null);

  const activeMode = mode ?? "build";

  // ── Intent-aware copy ──────────────────────────────────────────────
  const copy = useIntentCopy(intent, "seasonLifestyle", {
    title: MODE_STEP_TITLES[activeMode]?.season ?? "When do you travel?",
    subtitle: isGuest
      ? "Pick the season you camp in most — we'll size your loads and system for that season. Sign up later to plan for all four."
      : (MODE_STEP_SUBTITLES[activeMode]?.season ?? "Pick every season you use the rig — then how long you stay. We size solar for your worst sun month and battery for your coldest month."),
    contextBanner: "Why seasons and duration together?",
    contextDetail: isGuest
      ? "Every season has different sun hours, temperatures, and loads. Summer means more fan and AC; winter means more heater and lights. We size for the one season you picked so you get accurate numbers. Sign up to unlock multi-season planning."
      : `A rig sized for summer will fail in winter. Pick every season you travel in — we size solar for worst-case sun hours and battery for coldest ambient temperature (LiFePO4 loses capacity below 10°C). This feeds directly into your rig profile so every tool on the platform uses your real seasonal data.`,
    contextTrust: isGuest
      ? "Your seasonal profile powers automatic derating and trip forecasts when you sign up"
      : "Your seasonal profile powers automatic derating and trip forecasts",
  });

  // ── Real community + solar intelligence ──────────────────────────────
  const intel = useSeasonIntel(selectedRegion?.id ?? null, selectedType);

  // Worst-case sun hours from real data
  const worstCase = useMemo(() => {
    if (selectedSeasons.length === 0) return null;

    let worstPsh = Infinity;
    let worstSeason: SeasonKey | null = null;
    let worstSource = "";

    for (const s of selectedSeasons) {
      const measured = intel.measuredSunHours[s];
      if (measured != null) {
        if (measured < worstPsh) {
          worstPsh = measured;
          worstSeason = s;
          worstSource = "measured";
        }
        continue;
      }
      const era5 = intel.era5SunHours[s];
      if (era5 != null) {
        if (era5 < worstPsh) {
          worstPsh = era5;
          worstSeason = s;
          worstSource = "era5";
        }
        continue;
      }
      const base = selectedRegion?.sunHours ?? 5.0;
      if (base < worstPsh) {
        worstPsh = base;
        worstSeason = s;
        worstSource = "base";
      }
    }

    if (worstPsh === Infinity || worstSeason === null) return null;

    const seasonLabel = SEASONS.find((x) => x.key === worstSeason)?.label ?? "";
    return { psh: Math.round(worstPsh * 10) / 10, season: worstSeason, seasonLabel, source: worstSource };
  }, [selectedSeasons, intel, selectedRegion]);

  // Average sun hours across selected seasons
  const avgSunHours = useMemo(() => {
    if (selectedSeasons.length === 0) return selectedRegion?.sunHours ?? 5.0;

    let total = 0;
    let count = 0;
    for (const s of selectedSeasons) {
      const psh =
        intel.measuredSunHours[s] ??
        intel.era5SunHours[s] ??
        selectedRegion?.sunHours ??
        5.0;
      total += psh;
      count++;
    }
    return count > 0 ? Math.round((total / count) * 10) / 10 : 5.0;
  }, [selectedSeasons, intel, selectedRegion]);

  // ── Autonomy calculation across seasons ─────────────────────────────
  const autonomySummary = useMemo(() => {
    if (selectedSeasons.length === 0) return null;

    let maxDays = 1;
    let maxSeason: SeasonKey | null = null;
    let maxDurationId: LifestyleProfile = "weekend";

    for (const s of selectedSeasons) {
      const duration = seasonDurations[s] ?? "weekend";
      const opt = DURATION_OPTIONS.find((d) => d.id === duration);
      const days = opt?.isCustom ? (customAutonomy[s] ?? 2) : (opt?.autonomyDays ?? 1);
      if (days > maxDays) {
        maxDays = days;
        maxSeason = s;
        maxDurationId = duration;
      }
    }

    const seasonLabel = maxSeason ? SEASONS.find((x) => x.key === maxSeason)?.label ?? "" : "";
    const durationLabel = DURATION_OPTIONS.find((d) => d.id === maxDurationId)?.label ?? "";
    const isCustomMax = DURATION_OPTIONS.find((d) => d.id === maxDurationId)?.isCustom ?? false;

    return { maxDays, maxSeason, seasonLabel, durationLabel, durationId: maxDurationId, isCustomMax };
  }, [selectedSeasons, seasonDurations, customAutonomy]);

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

  const handleToggle = useCallback(
    (seasonKey: SeasonKey) => {
      hapticManager.trigger("toggle");
      setFlashSeason(seasonKey);
      onToggleSeason(seasonKey);
      setTimeout(() => setFlashSeason(null), 600);
    },
    [onToggleSeason]
  );

  const getSeasonPsh = (seasonKey: SeasonKey): number => {
    return (
      intel.measuredSunHours[seasonKey] ??
      intel.era5SunHours[seasonKey] ??
      selectedRegion?.sunHours ??
      5.0
    );
  };

  const getSeasonSource = (seasonKey: SeasonKey): string => {
    if (intel.measuredSunHours[seasonKey] != null) return "measured";
    if (intel.era5SunHours[seasonKey] != null) return "era5";
    return "base";
  };

  const selectedSeasonLabel = selectedSeasons.length === 1
    ? SEASONS.find((s) => s.key === selectedSeasons[0])?.label ?? ""
    : "";

  return (
    <div className="wizard-step-enter">
      {/* Back button */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> Back
        </button>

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

      {/* Title */}
      <div className="mb-5">
        <h2
          className="text-xl md:text-2xl font-black mb-1"
          style={{ color: "var(--color-ink)" }}
        >
          {copy.title}
        </h2>
        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--color-ink-muted)" }}
        >
          {copy.subtitle}
        </p>
      </div>

      {/* ── Context card: Why this matters ─────────────────────────────── */}
      {showContextCard && (
        <div
          className="rounded-2xl p-4 mb-5"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}
            >
              <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-learn)" }}>
                {copy.contextBanner}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {copy.contextDetail}
              </p>
              <p className="text-[10px] mt-2 font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-shield-check-line mr-1" />
                {copy.contextTrust}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          AUTONOMY SUMMARY BAR (live, based on season durations)
          ═══════════════════════════════════════════════════════════════ */}
      {autonomySummary && selectedSeasons.length > 0 && (
        <div
          className="rounded-2xl p-3.5 mb-5"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-12 h-12 flex flex-col items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))",
              }}
            >
              <span className="text-lg font-black leading-none" style={{ color: "var(--color-build)" }}>
                {autonomySummary.maxDays}
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-build)", opacity: 0.75 }}>days</span>
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-bold mb-0.5"
                style={{ color: "var(--color-ink)" }}
              >
                Sized for <span style={{ color: "var(--color-build)" }}>{autonomySummary.maxDays} days</span> of autonomy
              </p>
              <p
                className="text-[11px] leading-relaxed"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {isGuest ? (
                  <>
                    Your <strong style={{ color: "var(--color-build)" }}>{autonomySummary.durationLabel}</strong> trip
                    in <strong style={{ color: "var(--color-build)" }}>{autonomySummary.seasonLabel || "—"}</strong>
                    drives your battery size.
                  </>
                ) : (
                  <>
                    Your longest trip type is{" "}
                    <strong style={{ color: "var(--color-build)" }}>
                      {autonomySummary.durationLabel}
                    </strong>{" "}
                    in{" "}
                    <strong style={{ color: "var(--color-build)" }}>
                      {autonomySummary.seasonLabel || "—"}
                    </strong>
                    . That drives your battery size.
                  </>
                )}
              </p>
              {!isGuest && selectedSeasons.length > 1 && (
                <div className="grid grid-cols-2 gap-1.5 mt-2">
                  {selectedSeasons.map((s) => {
                    const season = SEASONS.find((x) => x.key === s);
                    const duration = seasonDurations[s] ?? "weekend";
                    const durOpt = DURATION_OPTIONS.find((d) => d.id === duration);
                    const durLabel = durOpt?.label ?? "";
                    const days = durOpt?.isCustom ? (customAutonomy[s] ?? 2) : (durOpt?.autonomyDays ?? 1);
                    const isMax =
                      s === autonomySummary.maxSeason && days === autonomySummary.maxDays;
                    return (
                      <span
                        key={s}
                        className="flex w-full items-center justify-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold"
                        style={{
                          background: isMax
                            ? `color-mix(in srgb, ${season?.color ?? "#c8860a"} 12%, var(--color-surface))`
                            : "var(--color-surface-alt)",
                          color: isMax
                            ? season?.color ?? "#c8860a"
                            : "var(--color-ink-faint)",
                          border: isMax
                            ? `1px solid ${season?.color ?? "#c8860a"}30`
                            : "1px solid var(--color-surface-border)",
                        }}
                      >
                        <i className={`${season?.icon ?? ""} text-[9px]`} />
                        {season?.label}: {durLabel}
                        {durOpt?.isCustom && (
                          <span className="text-[8px] opacity-70">({days}d)</span>
                        )}
                        {isMax && (
                          <i className="ri-star-fill text-[8px] ml-0.5" />
                        )}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          WINTER IN COLD REGIONS — contextual note banner
          Shows when user selects Winter AND that region's winter sun < 3.5h
          ═══════════════════════════════════════════════════════════════ */}
      {selectedSeasons.includes("winter") && (() => {
        const winterPsh = intel.measuredSunHours["winter"] ?? intel.era5SunHours["winter"] ?? selectedRegion?.sunHours ?? 5.0;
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

      {/* ═══════════════════════════════════════════════════════════════
          SEASON CARDS
          Guest: radio single-select
          Signed-up: checkbox multi-select
          ═══════════════════════════════════════════════════════════════ */}
      <div ref={seasonCardsRef} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5 wizard-stagger">
        {SEASONS.map((season) => {
          const isSelected = selectedSeasons.includes(season.key);
          const isHovered = hoveredSeason === season.key;
          const isFlashing = flashSeason === season.key;
          const seasonPsh = getSeasonPsh(season.key);
          const seasonSource = getSeasonSource(season.key);
          const isCommunityPopular = intel.communityTopSeasons.includes(season.key);
          const communityPct = intel.communitySeasonPct[season.key] ?? 0;
          const seasonImage = regionCardImages[season.key];
          const currentDuration = seasonDurations[season.key] ?? "weekend";

          return (
            <div
              key={season.key}
              className={`relative flex flex-col rounded-2xl overflow-hidden border-2 transition-all duration-300 ${isSelected ? "ring-2 ring-offset-1" : ""} ${isFlashing ? "selection-flash" : ""}`}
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
                ringColor: isSelected ? season.color : undefined,
              }}
              onMouseEnter={() => setHoveredSeason(season.key)}
              onMouseLeave={() => setHoveredSeason(null)}
            >
              <SparkleBurst
                active={flashSeason === season.key}
                color={season.color}
                count={8}
              />

              {/* Photo area — clickable for season selection */}
              <button
                onClick={() => handleToggle(season.key)}
                className="relative w-full overflow-hidden text-left cursor-pointer"
                style={{ aspectRatio: "16 / 8" }}
              >
                <img
                  src={seasonImage}
                  alt={`${selectedRegion?.label ?? ""} in ${season.label}`}
                  className={`w-full h-full object-cover transition-transform duration-500 ${isHovered ? "scale-110" : "scale-100"}`}
                  loading="lazy"
                />
                {isSelected && (
                  <div
                    className="absolute inset-0 pointer-events-none transition-opacity duration-300"
                    style={{
                      background: `linear-gradient(135deg, ${season.color}30 0%, ${season.color}10 50%, transparent 100%)`,
                      mixBlendMode: "multiply",
                    }}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, color-mix(in srgb, #000 18%, transparent) 0%, color-mix(in srgb, #000 2%, transparent) 60%, transparent 100%)",
                  }}
                />
                {/* Sun hours badge */}
                <div className="absolute top-2 right-2">
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-sm"
                    style={{
                      background: "rgba(255,255,255,0.85)",
                      color: "#1c2b1e",
                      border: "1px solid rgba(255,255,255,0.5)",
                    }}
                  >
                    {seasonPsh}h sun
                  </span>
                </div>
                {/* Location caption — bottom-left */}
                {(() => {
                  const regionId = selectedRegion?.id ?? "other";
                  const label = SEASONAL_IMAGE_LABELS[regionId]?.[season.key];
                  return label ? (
                    <div className="absolute bottom-2 left-2 z-10">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold" style={{ background: "color-mix(in srgb, #000 55%, transparent)", color: "color-mix(in srgb, #fff 85%, transparent)", backdropFilter: "blur(4px)" }}>
                        <i className="ri-camera-line text-[8px]" />
                        {label}
                      </span>
                    </div>
                  ) : null;
                })()}
                {/* Selection indicator — radio for guest, checkbox for signed-up */}
                {isSelected && (
                  <div
                    className="absolute top-2 left-2 w-6 h-6 flex items-center justify-center rounded-full shadow-sm"
                    style={{ background: season.color }}
                  >
                    {isGuest ? (
                      <div className="w-2.5 h-2.5 rounded-full bg-white" />
                    ) : (
                      <i className="ri-check-line text-white text-[10px]" />
                    )}
                  </div>
                )}
                {/* Community popularity badge */}
                {isCommunityPopular && !isSelected && (
                  <div className="absolute top-2 left-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[9px] font-bold backdrop-blur-sm"
                      style={{
                        background: `color-mix(in srgb, ${season.color} 80%, rgba(255,255,255,0.3))`,
                        color: "#fff",
                      }}
                    >
                      {communityPct}% popular
                    </span>
                  </div>
                )}
              </button>

              {/* Card body */}
              <div className="p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between min-h-[22px]">
                  <span
                    className="text-sm font-bold"
                    style={{
                      color: isSelected ? season.color : "var(--color-ink-muted)",
                    }}
                  >
                    {isSelected ? `${season.label} selected` : season.label}
                  </span>
                  {isSelected && (
                    <div
                      className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                      style={{ background: season.color }}
                    >
                      {isGuest ? (
                        <div className="w-2 h-2 rounded-full bg-white" />
                      ) : (
                        <i className="ri-check-line text-white text-[10px] font-bold" />
                      )}
                    </div>
                  )}
                </div>

                {/* Data source micro-label */}
                <div className="flex items-center gap-1 min-h-[14px]">
                  <i
                    className={`${seasonSource === "measured" ? "ri-bar-chart-line" : seasonSource === "era5" ? "ri-earth-line" : "ri-map-pin-line"} text-[9px]`}
                    style={{
                      color: seasonSource === "measured" ? "var(--color-success)" : seasonSource === "era5" ? "#3b82f6" : "var(--color-ink-faint)",
                    }}
                  />
                  <p
                    className="text-[9px] font-medium"
                    style={{
                      color: seasonSource === "measured" ? "var(--color-success)" : seasonSource === "era5" ? "#3b82f6" : "var(--color-ink-faint)",
                    }}
                  >
                    {seasonSource === "measured" ? "Community measured" : seasonSource === "era5" ? "ERA5 satellite data" : "Regional average"}
                  </p>
                </div>

                {/* Load impact indicator — explains why winter can be worst-case */}
                {(() => {
                  const impact = getSeasonLoadImpact(season.key);
                  const levelColors = {
                    low:      { bg: "color-mix(in srgb, #22c55e 8%, var(--color-surface))", text: "var(--color-success)", border: "#22c55e25" },
                    moderate: { bg: "color-mix(in srgb, #f59e0b 8%, var(--color-surface))", text: "#f59e0b", border: "#f59e0b25" },
                    high:     { bg: "color-mix(in srgb, #f97316 8%, var(--color-surface))", text: "var(--color-warning)", border: "#f9731625" },
                    highest:  { bg: "color-mix(in srgb, #ef4444 8%, var(--color-surface))", text: "#ef4444", border: "#ef444425" },
                  };
                  const c = levelColors[impact.level];
                  return (
                    <div className="flex items-center gap-1 min-h-[14px] -mt-0.5">
                      <i className="ri-plug-line text-[9px]" style={{ color: c.text }} />
                      <p className="text-[9px] font-medium" style={{ color: c.text }}>
                        {impact.label}
                      </p>
                    </div>
                  );
                })()}

                {/* Duration pills — show on ALL season cards, not just selected */}
                <div className={`flex flex-col gap-2 pt-2 ${isSelected ? "animate-fade-up" : ""}`}>
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
                      style={{ background: `${season.color}18` }}
                    >
                      <i className="ri-time-line text-[9px]" style={{ color: season.color, opacity: isSelected ? 1 : 0.5 }} />
                    </div>
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: isSelected ? season.color : "var(--color-ink-faint)" }}
                    >
                      {isSelected ? `How long in ${season.label}?` : `${season.label} trips`}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {DURATION_OPTIONS.map((opt) => {
                      const isActive = currentDuration === opt.id;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => {
                            hapticManager.trigger("toggle");
                            if (!isSelected) {
                              onToggleSeason(season.key);
                            }
                            onSetSeasonDuration(season.key, opt.id);
                          }}
                          className="flex-1 px-1.5 py-1.5 rounded-lg text-[9px] font-bold text-center transition-all cursor-pointer"
                          style={{
                            background: isActive
                              ? `color-mix(in srgb, ${season.color} 15%, var(--color-surface))`
                              : "var(--color-surface-alt)",
                            color: isActive
                              ? season.color
                              : "var(--color-ink-faint)",
                            border: isActive
                              ? `1.5px solid ${season.color}60`
                              : "1px solid var(--color-surface-border)",
                            transform: isActive ? "scale(1.03)" : "scale(1)",
                            lineHeight: "1.2",
                            opacity: isSelected ? 1 : 0.75,
                          }}
                        >
                          {opt.id === "fulltime" ? "Full-time" : opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {/* Custom autonomy override */}
                  {currentDuration === "custom" && isSelected && (
                    <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: "var(--color-surface-alt)", border: `1px solid ${season.color}30` }}>
                      <i className="ri-battery-charge-line text-[9px]" style={{ color: season.color }} />
                      <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                        Autonomy:
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setCustomAutonomy((prev) => ({ ...prev, [season.key]: Math.max(1, (prev[season.key] ?? 2) - 1) }))}
                          className="w-5 h-5 flex items-center justify-center rounded border cursor-pointer"
                          style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
                        >
                          <i className="ri-subtract-line text-[8px]" />
                        </button>
                        <span className="text-[10px] font-bold w-4 text-center" style={{ color: season.color }}>
                          {customAutonomy[season.key] ?? 2}
                        </span>
                        <button
                          onClick={() => setCustomAutonomy((prev) => ({ ...prev, [season.key]: Math.min(7, (prev[season.key] ?? 2) + 1) }))}
                          className="w-5 h-5 flex items-center justify-center rounded border cursor-pointer"
                          style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
                        >
                          <i className="ri-add-line text-[8px]" />
                        </button>
                      </div>
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                        days
                      </span>
                    </div>
                  )}
                  <p
                    className="text-[9px] font-medium"
                    style={{ color: isSelected ? "var(--color-ink-faint)" : "var(--color-ink-faint)", opacity: isSelected ? 1 : 0.6 }}
                  >
                    {
                      DURATION_OPTIONS.find((d) => d.id === currentDuration)?.desc ?? ""
                    }
                  </p>
                </div>

                {/* Select to configure hint for unselected seasons */}
                {!isSelected && (
                  <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)", opacity: 0.7 }}>
                    <i className="ri-information-line mr-0.5 text-[8px]" />
                    Tap a duration above to select {season.label}
                  </p>
                )}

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
            </div>
          );
        })}
      </div>

      {/* Guest CTA: unlock all seasons */}
      {isGuest && selectedSeasons.length === 1 && (
        <div
          className="rounded-xl p-3.5 mb-5 flex items-start gap-2.5"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
          }}
        >
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
            <i className="ri-calendar-2-line text-xs" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>
              Sizing for {selectedSeasonLabel} only
            </p>
            <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              As a signed-up user you can build a <strong>seasonal profile for each season</strong> — configure exactly which loads run in winter vs summer, how many hours, and we size your entire system for your real travel pattern across all four seasons.
            </p>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {(["summer","autumn","winter","spring"] as const).map((s) => {
                const icons: Record<string,string> = { summer:"ri-sun-line", autumn:"ri-leaf-line", winter:"ri-snowflake-line", spring:"ri-flower-line" };
                const colors: Record<string,string> = { summer:"#c8860a", autumn:"#a0522d", winter:"#5a7a96", spring:"#6b8e5a" };
                const labels: Record<string,string> = { summer:"Summer", autumn:"Autumn", winter:"Winter", spring:"Spring" };
                const isActive = selectedSeasons.includes(s);
                return (
                  <span key={s} className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold" style={{ background: isActive ? `${colors[s]}18` : "var(--color-surface-muted)", color: isActive ? colors[s] : "var(--color-ink-faint)", border: `1px solid ${isActive ? colors[s]+"30" : "var(--color-border)"}`, opacity: isActive ? 1 : 0.55 }}>
                    <i className={`${icons[s]} text-[8px]`} />
                    {labels[s]}
                    {!isActive && <i className="ri-lock-line text-[7px]" />}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          DURATION REVIEW GATE
          Forces users to consciously review their per-season durations
          before advancing.
          ═══════════════════════════════════════════════════════════════ */}
      {showDurationReview && autonomySummary && (
        <div
          ref={reviewPanelRef}
          className="rounded-2xl border p-5 mb-5 animate-fade-up"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div className="flex items-start gap-3 mb-4">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background:
                  "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))",
              }}
            >
              <i
                className="ri-calendar-check-line text-sm"
                style={{ color: "var(--color-build)" }}
              />
            </div>
            <div>
              <p
                className="text-sm font-bold"
                style={{ color: "var(--color-ink)" }}
              >
                {isGuest ? "Review your trip length" : "Review your trip lengths"}
              </p>
              <p
                className="text-[11px] mt-0.5"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {isGuest
                  ? "We size your battery for the trip length below. Double-check it looks right."
                  : "We size for your longest trip. Double-check each season below — most people camp differently in winter vs summer."}
              </p>
            </div>
          </div>

          {/* Season-by-season review table */}
          <div className="space-y-2 mb-4">
            {SEASONS.map((season) => {
              const isSelected = selectedSeasons.includes(season.key);
              if (!isSelected) return null;
              const duration = seasonDurations[season.key] ?? "weekend";
              const opt = DURATION_OPTIONS.find((d) => d.id === duration);
              const days = opt?.isCustom ? (customAutonomy[season.key] ?? 2) : (opt?.autonomyDays ?? 1);
              const isDriving =
                season.key === autonomySummary.maxSeason &&
                days === autonomySummary.maxDays;

              return (
                <div
                  key={season.key}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                  style={{
                    background: isDriving
                      ? `color-mix(in srgb, ${season.color} 8%, var(--color-surface))`
                      : "var(--color-surface-alt)",
                    border: isDriving
                      ? `1.5px solid ${season.color}40`
                      : "1px solid var(--color-surface-border)",
                  }}
                >
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${season.color}18` }}
                  >
                    <i
                      className={`${season.icon} text-xs`}
                      style={{ color: season.color }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-xs font-bold"
                        style={{ color: "var(--color-ink)" }}
                      >
                        {season.label}
                      </span>
                      {isDriving && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold"
                          style={{
                            background: `${season.color}20`,
                            color: season.color,
                          }}
                        >
                          <i className="ri-star-fill text-[8px] mr-0.5" />
                          Driving your battery size
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[10px]"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      {opt?.label} trips · {opt?.desc}
                      {opt?.isCustom && (
                        <span className="ml-1 font-bold" style={{ color: season.color }}>
                          ({days} days autonomy)
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowDurationReview(false)}
                    className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                    style={{
                      color: season.color,
                      background: `${season.color}12`,
                    }}
                  >
                    Edit
                  </button>
                </div>
              );
            })}
          </div>

          {/* Summary line */}
          <div
            className="rounded-xl p-3 mb-4"
            style={{
              background:
                "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))",
              border:
                "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))",
            }}
          >
            <p
              className="text-xs font-bold"
              style={{ color: "var(--color-ink)" }}
            >
              We will size your battery for{" "}
              <span style={{ color: "var(--color-build)" }}>
                {autonomySummary.maxDays} days
              </span>{" "}
              of autonomy
              {autonomySummary.isCustomMax && (
                <span className="ml-1 text-[10px] font-medium" style={{ color: "var(--color-ink-muted)" }}>
                  (Custom)
                </span>
              )}
            </p>
            <p
              className="text-[11px] mt-0.5"
              style={{ color: "var(--color-ink-muted)" }}
            >
              That is your{" "}
              <strong style={{ color: "var(--color-build)" }}>
                {autonomySummary.durationLabel}
              </strong>{" "}
              trip in{" "}
              <strong style={{ color: "var(--color-build)" }}>
                {autonomySummary.seasonLabel}
              </strong>
              . If that does not sound right, tap Edit on any season above.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                hapticManager.trigger("buttonPress");
                soundManager.play("buttonClick");
                onNext();
              }}
              disabled={!canAdvance}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 hover:opacity-90"
              style={{ background: "var(--color-learn)" }}
            >
              Looks right — continue{" "}
              <i className="ri-arrow-right-line" />
            </button>
          </div>
        </div>
      )}

      {/* NEXT BUTTON — reveals review gate first */}
      {!showDurationReview && (
        <button
          onClick={() => {
            hapticManager.trigger("buttonPress");
            setShowDurationReview(true);
            setTimeout(() => {
              reviewPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 80);
          }}
          disabled={!canAdvance || selectedSeasons.length === 0}
          className="w-full flex flex-col items-center justify-center gap-0.5 py-3.5 md:py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
          style={{ background: "var(--color-learn)" }}
        >
          <span className="flex items-center gap-2">
            {selectedSeasons.length === 0 ? (
              "Select a season"
            ) : autonomySummary ? (
              <>
                {isGuest ? "Review trip length" : "Review trip lengths"}{" "}
                <i className="ri-arrow-right-line" />
              </>
            ) : (
              <>
                Next <i className="ri-arrow-right-line" />
              </>
            )}
          </span>
          {autonomySummary && worstCase && (
            <span className="text-[10px] font-medium opacity-80">
              {isGuest
                ? `${selectedSeasonLabel}: ${worstCase.psh}h sun, ${autonomySummary.durationLabel} trips`
                : `${worstCase.seasonLabel} is your worst sun (${worstCase.psh}h) · ${autonomySummary.seasonLabel} is your longest trip`}
            </span>
          )}
        </button>
      )}
    </div>
  );
}