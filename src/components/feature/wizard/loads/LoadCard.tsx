import { useState, useEffect, useRef } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { hapticManager } from "@/lib/hapticManager";
import SparkleBurst from "@/components/base/SparkleBurst";
import { type LoadEdit } from "./types";
import {
  fmtWh,
  fmtMinutes,
  getSliderMaxMinutes,
  getSeasonalMinutes,
  getUseDefaults,
  LOAD_VARIANTS,
} from "./utils";
import { type SeasonKey } from "@/lib/seasonDetect";
import { VariantPickerModal } from "./LoadModals";
import { OPTIONAL_SEASONAL_MINUTES } from "./utils";

/**
 * Load IDs that get inline quick-select chips instead of (or in addition to) the model picker button.
 * Key = load id, value = chip label triples [ [label, variantId], ... ]
 */
const INLINE_VARIANT_CHIPS: Record<string, Array<{ short: string; id: string }>> = {
};

const SEASON_ICONS: Record<SeasonKey, string> = {
  summer: "ri-sun-line",
  autumn: "ri-leaf-line",
  winter: "ri-snowflake-line",
  spring: "ri-flower-line",
};

const SEASON_COLORS: Record<SeasonKey, string> = {
  summer: "var(--color-season-summer)",
  autumn: "var(--color-season-autumn)",
  winter: "var(--color-season-winter)",
  spring: "var(--color-season-spring)",
};

/** Season label map for chips */
const SEASON_LABELS: Record<SeasonKey, string> = {
  summer: "Sum",
  autumn: "Aut",
  winter: "Win",
  spring: "Spr",
};

/** All seasons for display — unselected ones shown dimmed */
const ALL_SEASONS: SeasonKey[] = ["summer", "autumn", "winter", "spring"];

/** Get max minutes across selected seasons from OPTIONAL_SEASONAL_MINUTES — used to show the badge */
function getSeasonHint(
  loadId: string,
  selectedSeasons: SeasonKey[]
): { season: SeasonKey; minutes: number } | null {
  const optional = OPTIONAL_SEASONAL_MINUTES[loadId];
  if (!optional || selectedSeasons.length < 2) return null;
  const SEASONAL_LOADS = ["heater", "ac", "fan", "lights", "tv", "laptop", "hotwater", "pump"];
  if (!SEASONAL_LOADS.includes(loadId)) return null;
  let worstSeason: SeasonKey | null = null;
  let worstMins = 0;
  for (const s of selectedSeasons) {
    const mins = optional.seasonalMinutes[s] ?? optional.defaultMinutes;
    if (mins > worstMins) { worstMins = mins; worstSeason = s; }
  }
  if (!worstSeason) return null;
  // Only show badge if seasons differ meaningfully (>30 mins variance)
  const minMins = Math.min(...selectedSeasons.map((s) => optional.seasonalMinutes[s] ?? optional.defaultMinutes));
  if (worstMins - minMins < 30) return null;
  return { season: worstSeason, minutes: worstMins };
}

// ── All loads show "per use x uses/day" UI instead of a single total-minutes slider.
// Continuous loads (fridge, router, lights) simply default to 1 use per day with the
// full duration as minutes-per-use. Burst loads (coffee, toaster, pump) default to
// realistic per-use minutes and a small number of daily uses. Unknown / DB loads fall
// back to deriving defaults from load.hours.
//
// HARD CONSTRAINT: total runtime per day can NEVER exceed 24 hours (1440 minutes).
// This is physics — there are only 24h in a day.

export interface LoadModelOption {
  label: string;
  watts: number;
  note: string;
}

interface LoadCardProps {
  load: QuickLoad;
  isSelected: boolean;
  isBase: boolean;
  dailyWh: number;
  onToggle: () => void;
  onEditChange: (edit: LoadEdit) => void;
  currentEdit?: LoadEdit;
  selectedSeasons: SeasonKey[];
  models?: LoadModelOption[];
  /** The currently active season tab — drives scope UI and seasonal defaults */
  activeSeason?: SeasonKey | null;
  /** All seasons selected by the user (for scope chip toggles) */
  allSelectedSeasons?: SeasonKey[];
  /** Season color to tint the card accent — used for seasonal comfort cards */
  seasonColor?: string;
}

/** Cap total daily runtime at 24 hours (1440 minutes) */
function capDailyMins(minutesPerUse: number, usesPerDay: number): number {
  return Math.min(1440, minutesPerUse * usesPerDay);
}

/** Compute display total minutes, capped at 1440 */
function totalDailyMins(minutesPerUse: number, usesPerDay: number): number {
  return Math.min(1440, minutesPerUse * usesPerDay);
}

export default function LoadCard({
  load,
  isSelected,
  isBase,
  dailyWh,
  onToggle,
  onEditChange,
  currentEdit,
  selectedSeasons,
  models,
  activeSeason,
  allSelectedSeasons = selectedSeasons,
  seasonColor,
}: LoadCardProps) {
  const accentColor = seasonColor ?? "var(--color-learn)";
  const [flash, setFlash] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [seasonDropdownOpen, setSeasonDropdownOpen] = useState(false);
  const seasonDropdownRef = useRef<HTMLDivElement>(null);
  const [moveDropdownOpen, setMoveDropdownOpen] = useState(false);
  const [moveDropdownMode, setMoveDropdownMode] = useState<"to-seasonal" | "to-year-round" | null>(null);
  const moveDropdownRef = useRef<HTMLDivElement>(null);

  const [showAllYearConfirm, setShowAllYearConfirm] = useState(false);

  const dutyCycle = currentEdit?.dutyCycle ?? load.dutyCycle ?? 1;
  const hasModels = models && models.length > 0;
  // ALL loads now use per-use × uses/day UI
  const isSingleUse = true;
  const singleUseDefs = getUseDefaults(load.id, load.hours, load.watts);

  // Clamp derived minutesPerUse so it never exceeds the per-use max
  // AND never produces a total > 1440 when multiplied by usesPerDay
  const clampMinsPerUse = (raw: number, uses: number, maxMins: number): number => {
    const safeMins = isFinite(raw) ? raw : 1;
    const safeUses = isFinite(uses) && uses > 0 ? uses : 1;
    const cappedByTotal = Math.min(safeMins, Math.floor(1440 / safeUses));
    return Math.min(maxMins, Math.max(1, cappedByTotal));
  };

  // All loads: per-use × uses/day model
  const [minutesPerUse, setMinutesPerUse] = useState<number>(() => {
    if (currentEdit?.minutesPerUse != null && isFinite(currentEdit.minutesPerUse)) {
      return clampMinsPerUse(
        currentEdit.minutesPerUse,
        currentEdit.usesPerDay ?? singleUseDefs.usesPerDay,
        singleUseDefs.maxMins
      );
    }
    // If hours were explicitly edited, derive per-use from that total / default uses
    if (currentEdit?.hours != null && isFinite(currentEdit.hours)) {
      const defs = getUseDefaults(load.id, load.hours, load.watts);
      const uses = currentEdit.usesPerDay ?? defs.usesPerDay;
      const derived = Math.max(1, Math.round((Math.min(24, currentEdit.hours) * 60) / Math.max(1, uses)));
      return clampMinsPerUse(derived, uses, defs.maxMins);
    }
    const defs = getUseDefaults(load.id, load.hours, load.watts);
    // Initialise from seasonal minutes / uses so the initial display is season-accurate
    const seasonalMins = Math.round(getSeasonalMinutes(load.id, selectedSeasons, load.hours));
    const targetUses = Math.max(1, defs.usesPerDay);
    const targetPerUse = Math.min(
      defs.maxMins,
      Math.max(1, Math.round(Math.min(1440, seasonalMins) / targetUses))
    );
    return Math.max(1, targetPerUse);
  });

  const [usesPerDay, setUsesPerDay] = useState<number>(() => {
    if (currentEdit?.usesPerDay != null && isFinite(currentEdit.usesPerDay)) return currentEdit.usesPerDay;
    return getUseDefaults(load.id, load.hours, load.watts).usesPerDay;
  });

  // Sync if external edit changes (e.g. draft restore)
  useEffect(() => {
    if (currentEdit?.minutesPerUse != null && isFinite(currentEdit.minutesPerUse)) {
      setMinutesPerUse(
        clampMinsPerUse(
          currentEdit.minutesPerUse,
          currentEdit.usesPerDay ?? usesPerDay,
          singleUseDefs.maxMins
        )
      );
    }
    if (currentEdit?.usesPerDay != null && isFinite(currentEdit.usesPerDay)) setUsesPerDay(currentEdit.usesPerDay);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentEdit?.hours, currentEdit?.minutesPerUse, currentEdit?.usesPerDay]);

  // Sync slider to season-aware defaults whenever seasons change (unless user has explicitly edited hours).
  // For all loads we update minutesPerUse (keeping usesPerDay stable) so the Wh stays correct seasonally.
  useEffect(() => {
    if (currentEdit?.hours == null && currentEdit?.minutesPerUse == null) {
      const seasonalMins = Math.round(getSeasonalMinutes(load.id, selectedSeasons, load.hours));
      // Adjust per-use time to match seasonal total while keeping usesPerDay from defaults
      const defs = getUseDefaults(load.id, load.hours, load.watts);
      const targetUses = Math.max(1, defs.usesPerDay);
      const targetPerUse = Math.min(
        defs.maxMins,
        Math.max(1, Math.round(Math.min(1440, seasonalMins) / targetUses))
      );
      setMinutesPerUse(Math.max(1, targetPerUse));
      setUsesPerDay(targetUses);
    }
  }, [load.id, selectedSeasons, load.hours, load.watts, currentEdit?.hours, currentEdit?.minutesPerUse]);

  // Close season dropdown on outside click
  useEffect(() => {
    if (!seasonDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (!seasonDropdownRef.current?.contains(e.target as Node)) setSeasonDropdownOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [seasonDropdownOpen]);

  // Reset confirmation when dropdown closes
  useEffect(() => {
    if (!seasonDropdownOpen) setShowAllYearConfirm(false);
  }, [seasonDropdownOpen]);

  // Close move dropdown on outside click
  useEffect(() => {
    if (!moveDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (!moveDropdownRef.current?.contains(e.target as Node)) setMoveDropdownOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [moveDropdownOpen]);

  const effectiveWatts = currentEdit?.watts ?? load.watts;
  const selectedModelLabel = models?.find((m) => m.watts === effectiveWatts)?.label ?? null;

  // If no model matches exactly but models exist, show the closest/preferred default
  const displayModelLabel = selectedModelLabel ?? (hasModels && models && models.length > 0 ? models[0].label : null);

  // NOTE: We intentionally do NOT auto-apply models[0].watts on first toggle.
  // Doing so would silently change the displayed Wh/day before the user picks anything,
  // making the card look like the number "jumped" on selection.
  // The model picker button shows the default model label as a visual hint.
  // The user must explicitly tap a model to change the wattage.

  const handleToggle = () => {
    setFlash(true);
    onToggle();
    setTimeout(() => setFlash(false), 400);
  };

  const handleMoveRequest = () => {
    if (scope === "year-round") {
      setMoveDropdownMode("to-seasonal");
      setMoveDropdownOpen(true);
    } else {
      setMoveDropdownOpen(true);
    }
  };

  const finalizeMoveToSeasonal = () => {
    if (!isSelected) onToggle();
    handleScopeChange("seasonal");
    setMoveDropdownOpen(false);
  };

  const finalizeMoveToYearRound = () => {
    if (!isSelected) onToggle();
    handleScopeChange("year-round");
    setMoveDropdownOpen(false);
  };

  const handleMinutesChange = (mins: number) => {
    onEditChange({ ...currentEdit, hours: mins / 60 });
  };

  const handleSingleUseChange = (newMinsPerUse: number, newUsesPerDay: number) => {
    const clampedUses = Math.max(1, isFinite(newUsesPerDay) ? newUsesPerDay : 1);
    // HARD CONSTRAINT: total cannot exceed 24h
    const clampedMins = Math.min(
      singleUseDefs.maxMins,
      Math.min(isFinite(newMinsPerUse) ? newMinsPerUse : 1, Math.floor(1440 / clampedUses))
    );
    const totalHours = (clampedMins * clampedUses) / 60;
    onEditChange({
      ...currentEdit,
      hours: totalHours,
      minutesPerUse: clampedMins,
      usesPerDay: clampedUses,
    });
  };

  const handleModelSelect = (watts: number, dutyCycle: number, label: string) => {
    // Preserve the user's current duration settings when swapping models.
    // Only reset duration if we don't have an explicit user edit stored.
    const hasDurationEdit =
      currentEdit?.hours != null ||
      currentEdit?.minutesPerUse != null ||
      currentEdit?.usesPerDay != null;

    onEditChange({
      ...currentEdit,
      watts,
      dutyCycle,
      variantLabel: label,
      // Keep existing hours/minutesPerUse/usesPerDay if the user already set them.
      // For "known physics" appliances (kettle, coffee), we could auto-adjust here,
      // but that's intentionally left for a future enhancement.
    });
    setModelOpen(false);
  };

  const maxMinutes = getSliderMaxMinutes(load.id);
  // Slider step: 1 min for very short items, 5 min for medium, 15 min for very long
  const sliderStep = maxMinutes <= 30 ? 1 : maxMinutes <= 180 ? 5 : 15;

  const totalMinsFromSingleUse = totalDailyMins(minutesPerUse, usesPerDay);
  const totalHoursFromSingleUse = totalMinsFromSingleUse / 60;

  const displayLabel = load.label;
  const seasonHint = isSelected ? getSeasonHint(load.id, selectedSeasons) : null;

  // Scope handling
  const scope = currentEdit?.scope ?? "year-round";
  const assignedSeasons = currentEdit?.assignedSeasons ?? [];

  const handleScopeChange = (newScope: "year-round" | "seasonal") => {
    onEditChange({ ...currentEdit, scope: newScope, assignedSeasons: newScope === "seasonal" ? (assignedSeasons.length > 0 ? assignedSeasons : [activeSeason ?? allSelectedSeasons[0]]) : undefined });
  };

  const toggleAssignedSeason = (season: SeasonKey) => {
    const next = assignedSeasons.includes(season)
      ? assignedSeasons.filter((s) => s !== season)
      : [...assignedSeasons, season];
    onEditChange({ ...currentEdit, assignedSeasons: next.length > 0 ? next : [activeSeason ?? allSelectedSeasons[0]] });
  };

  return (
    <div
      className={`relative flex flex-col rounded-xl border-2 overflow-visible transition-all duration-200 ${flash ? "selection-flash" : ""}`}
      style={{
        background: isSelected
          ? `color-mix(in srgb, ${accentColor} 6%, var(--color-card))`
          : "var(--color-card)",
        borderColor: isSelected ? accentColor : "var(--color-border)",
      }}
    >
      <SparkleBurst active={flash} color={accentColor} count={4} />

      {/* Main toggle row */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          onClick={handleToggle}
          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
        >
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{
              background: isSelected
                ? `color-mix(in srgb, ${accentColor} 12%, var(--color-surface))`
                : "var(--color-surface-muted)",
            }}
          >
            <i
              className={`${load.icon} text-sm`}
              style={{ color: isSelected ? accentColor : "var(--color-ink-faint)" }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="text-xs font-bold truncate"
                style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}
              >
                {displayLabel}
              </span>
              {dutyCycle < 1 && (
                <span
                  className="text-[8px] font-semibold px-1 py-0.5 rounded-full flex-shrink-0"
                  style={{
                    background: "color-mix(in srgb, var(--color-ink-faint) 8%, var(--color-surface))",
                    color: "var(--color-ink-faint)",
                  }}
                >
                  ~{Math.round(dutyCycle * 100)}%
                </span>
              )}
              {/* Scope badge — show season color chips when seasonal */}
              {isSelected && scope === "seasonal" && (
                <>
                  {assignedSeasons.length > 0 && assignedSeasons.length < allSelectedSeasons.length ? (
                    /* Show actual season color icons */
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      {assignedSeasons.map((s) => (
                        <span
                          key={s}
                          className="w-3.5 h-3.5 flex items-center justify-center rounded-full"
                          style={{ background: `${SEASON_COLORS[s]}20`, border: `1px solid ${SEASON_COLORS[s]}50` }}
                          title={s.charAt(0).toUpperCase() + s.slice(1)}
                        >
                          <i className={SEASON_ICONS[s]} style={{ fontSize: "7px", color: SEASON_COLORS[s] }} />
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span
                      className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 flex-shrink-0"
                      style={{
                        background: `color-mix(in srgb, ${accentColor} 10%, var(--color-surface))`,
                        color: accentColor,
                        border: `1px solid color-mix(in srgb, ${accentColor} 25%, var(--color-border))`,
                      }}
                    >
                      <i className="ri-calendar-event-line" style={{ fontSize: "7px" }} />
                      {assignedSeasons.length === 0 ? "All seasons" : "All seasons"}
                    </span>
                  )}
                </>
              )}
              {/* All seasons badge — REMOVED: don't show for year-round loads */}
              {/* Season scope pills row is shown in the expanded section below */}
              {/* "Effectively always-on" hint: seasonal load assigned to all seasons */}
              {isSelected && scope === "seasonal" && allSelectedSeasons.length > 1 && assignedSeasons.length > 0 && assignedSeasons.length >= allSelectedSeasons.length && (
                <span
                  className="text-[8px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 flex-shrink-0 cursor-pointer"
                  style={{
                    background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))",
                    color: "var(--color-warning)",
                    border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))",
                  }}
                  title="Runs in all seasons — tap calendar icon to move to All-season essentials"
                >
                  <i className="ri-information-line" style={{ fontSize: "7px" }} />
                  Move to always-on?
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-0 sm:gap-1.5 mt-0.5">
              <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: accentColor }}>
                {fmtWh(dailyWh)}/day
              </span>
              <span className="text-[9px] whitespace-nowrap shrink-0" style={{ color: "var(--color-ink-faint)" }}>
                {effectiveWatts}W
              </span>
              {seasonHint && (
                <span
                  className="text-[8px] font-bold px-1 py-0.5 rounded-full flex items-center gap-0.5 flex-shrink-0"
                  title={`Peaks in ${seasonHint.season}: ${seasonHint.minutes >= 60 ? `${Math.round(seasonHint.minutes / 60)}h` : `${seasonHint.minutes}m`}/day`}
                  style={{
                    background: `${SEASON_COLORS[seasonHint.season]}15`,
                    color: SEASON_COLORS[seasonHint.season],
                    border: `1px solid ${SEASON_COLORS[seasonHint.season]}30`,
                  }}
                >
                  <i className={`${SEASON_ICONS[seasonHint.season]}`} style={{ fontSize: "7px" }} />
                  {seasonHint.minutes >= 60 ? `${Math.round(seasonHint.minutes / 60)}h` : `${seasonHint.minutes}m`}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Expand + Move + Toggle indicators */}
        {isSelected && (
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-80"
              style={{
                background: `color-mix(in srgb, ${accentColor} 10%, var(--color-surface))`,
                color: accentColor,
                border: `1px solid color-mix(in srgb, ${accentColor} 25%, var(--color-border))`,
              }}
              title={expanded ? "Collapse details" : "Expand details"}
            >
              <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} style={{ fontSize: "11px" }} />
            </button>
            {/* move dropdown button stays */}
            <div className="relative flex-shrink-0" ref={moveDropdownRef}>
              <button
                onClick={(e) => { e.stopPropagation(); handleMoveRequest(); }}
                className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-80"
                style={{
                  background: `color-mix(in srgb, ${accentColor} 10%, var(--color-surface))`,
                  color: accentColor,
                  border: `1px solid color-mix(in srgb, ${accentColor} 25%, var(--color-border))`,
                }}
                title={scope === "year-round" ? "Move to seasonal" : "Move to always-on"}
              >
                <i className={`${scope === "year-round" ? "ri-calendar-event-line" : "ri-calendar-check-line"}`} style={{ fontSize: "11px" }} />
              </button>

              {/* Move dropdown */}
              {moveDropdownOpen && (
                <div
                  className="absolute right-0 top-full mt-1 z-40 rounded-xl p-2.5 min-w-[180px]"
                  style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
                >
                  {moveDropdownMode === "to-seasonal" ? (
                    <>
                      <p className="text-[10px] font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                        Run in which seasons?
                      </p>
                      <p className="text-[9px] mb-1.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                        <i className="ri-information-line mr-0.5" />
                        Only seasons you picked earlier are selectable. Dimmed ones weren&apos;t selected on the Seasons step.
                      </p>
                      {ALL_SEASONS.map((s) => {
                        const isAssigned = assignedSeasons.includes(s);
                        const isSelectable = allSelectedSeasons.includes(s);
                        return (
                          <button
                            key={s}
                            onClick={(e) => { e.stopPropagation(); if (isSelectable) toggleAssignedSeason(s); }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] font-semibold transition-all whitespace-nowrap"
                            style={{
                              color: isAssigned ? SEASON_COLORS[s] : "var(--color-ink-muted)",
                              background: isAssigned ? `${SEASON_COLORS[s]}10` : "transparent",
                              opacity: isSelectable ? 1 : 0.4,
                              cursor: isSelectable ? "pointer" : "not-allowed",
                            }}
                          >
                            <div
                              className="w-3.5 h-3.5 rounded flex items-center justify-center flex-shrink-0"
                              style={{
                                background: isAssigned ? SEASON_COLORS[s] : "var(--color-surface-muted)",
                                border: `1.5px solid ${isAssigned ? SEASON_COLORS[s] : "var(--color-border)"}`,
                              }}
                            >
                              {isAssigned && <i className="ri-check-line text-white" style={{ fontSize: "7px" }} />}
                            </div>
                            <i className={`${SEASON_ICONS[s]}`} style={{ fontSize: "10px", color: isAssigned && isSelectable ? SEASON_COLORS[s] : "var(--color-ink-faint)" }} />
                            <span className="flex-1 text-left">{SEASON_LABELS[s]}</span>
                            {!isSelectable && (
                              <span className="text-[8px] font-medium" style={{ color: "var(--color-ink-faint)" }}>
                                Not selected
                              </span>
                            )}
                          </button>
                        );
                      })}
                      <div className="flex gap-1.5 mt-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); finalizeMoveToSeasonal(); }}
                          className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                          style={{ background: accentColor, color: "white" }}
                        >
                          Move
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setMoveDropdownOpen(false); }}
                          className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
                        >
                          Cancel
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-[10px] font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                        Move to All-season essentials?
                      </p>
                      <p className="text-[9px] mb-2 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        This will run every day in all seasons. Your current season assignments will be cleared.
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          onClick={(e) => { e.stopPropagation(); finalizeMoveToYearRound(); }}
                          className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                          style={{ background: accentColor, color: "white" }}
                        >
                          Move
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setMoveDropdownOpen(false); }}
                          className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
                        >
                          Cancel
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Toggle indicator */}
        <button
          onClick={handleToggle}
          className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 transition-all duration-200 cursor-pointer"
          style={{
            background: isSelected ? accentColor : "var(--color-surface-muted)",
            border: isSelected ? "none" : "2px solid var(--color-border)",
          }}
        >
          {isSelected && <i className="ri-check-line text-white text-[9px]" aria-hidden="true" />}
        </button>
      </div>

      {/* ── Inline season pills row — visible on every selected card ── */}
      {isSelected && (
        <div className="px-3 pb-2 -mt-1">
          <div className="flex items-center gap-1 flex-wrap">
            {/* Auto-detect scope: if all selected seasons are assigned, treat as year-round */}
            {(() => {
              const isEffectivelyAllYear = scope === "year-round" || (scope === "seasonal" && assignedSeasons.length >= allSelectedSeasons.length);
              return (
                <>
                  {/* Individual season pills — always visible, grayed out for unselected seasons */}
                  {ALL_SEASONS.map((s) => {
                    const isSelectable = allSelectedSeasons.includes(s);
                    const isAssigned = isEffectivelyAllYear ? isSelectable : assignedSeasons.includes(s);
                    return (
                      <button
                        key={s}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isSelectable && !isEffectivelyAllYear) toggleAssignedSeason(s);
                        }}
                        disabled={!isSelectable || isEffectivelyAllYear}
                        className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold cursor-pointer transition-all whitespace-nowrap"
                        style={{
                          background: isAssigned ? SEASON_COLORS[s] : "var(--color-surface-muted)",
                          color: isAssigned ? "#fff" : isSelectable ? "var(--color-ink-faint)" : "var(--color-ink-faint)",
                          border: `1px solid ${isAssigned ? SEASON_COLORS[s] : "var(--color-border)"}`,
                          opacity: isSelectable ? 1 : 0.4,
                          cursor: isSelectable && !isEffectivelyAllYear ? "pointer" : "not-allowed",
                        }}
                        title={isAssigned ? `Active in ${s}` : isEffectivelyAllYear ? "All year — all selected seasons active" : `Not active in ${s}`}
                      >
                        <i className={`${SEASON_ICONS[s]}`} style={{ fontSize: "7px" }} />
                        {SEASON_LABELS[s]}
                      </button>
                    );
                  })}
                </>
              );
            })()}
          </div>
          {/* Guest / single-season hint */}
          {allSelectedSeasons.length <= 1 && (
            <p className="text-[8px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-0.5" />
              Only {allSelectedSeasons[0] ? `${allSelectedSeasons[0].charAt(0).toUpperCase() + allSelectedSeasons[0].slice(1)}` : "your selected season"} is active — other seasons are grayed out
            </p>
          )}
        </div>
      )}

      {/* Inline editor — only when selected */}
      {isSelected && (
        <div
          className="border-t px-3 pt-2 pb-3"
          style={{ borderColor: `color-mix(in srgb, ${accentColor} 20%, var(--color-border))` }}
        >
          {/* ── Expandable detail breakdown ── */}
          {expanded && (
            <div className="mb-3 rounded-lg p-2.5 space-y-2" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Power breakdown</span>
                {load.isAc && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                    <i className="ri-flashlight-line mr-0.5" />AC
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <span style={{ color: "var(--color-ink-faint)" }}>Wattage</span>
                <span className="font-semibold text-right tabular-nums" style={{ color: "var(--color-ink)" }}>{effectiveWatts}W</span>
                <span style={{ color: "var(--color-ink-faint)" }}>Duty cycle</span>
                <span className="font-semibold text-right tabular-nums" style={{ color: "var(--color-ink)" }}>{Math.round(dutyCycle * 100)}%</span>
                <span style={{ color: "var(--color-ink-faint)" }}>Effective draw</span>
                <span className="font-semibold text-right tabular-nums" style={{ color: "var(--color-ink)" }}>{Math.round(effectiveWatts * dutyCycle)}W</span>
                <span style={{ color: "var(--color-ink-faint)" }}>Daily runtime</span>
                <span className="font-semibold text-right tabular-nums" style={{ color: "var(--color-ink)" }}>
                  {totalHoursFromSingleUse >= 1
                    ? `${Math.floor(totalHoursFromSingleUse)}h ${Math.round((totalHoursFromSingleUse % 1) * 60)}m`
                    : `${Math.round(totalHoursFromSingleUse * 60)}m`}
                </span>
                <span style={{ color: "var(--color-ink-faint)" }}>Total Wh/day</span>
                <span className="font-bold text-right tabular-nums" style={{ color: accentColor }}>{fmtWh(dailyWh)}</span>
              </div>
              {load.isAc && (
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-information-line mr-0.5" />
                  AC load — adds ~10% inverter overhead in system calculations
                </p>
              )}
            </div>
          )}

          {/* Scope toggle — REMOVED: inline pills above already handle this */}
          {/* Season pills are shown in the always-visible row directly below the toggle header */}

          {isSingleUse && singleUseDefs ? (
            /* ── Single-use: per use × uses/day ── */
            <div className="mb-2.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  Usage
                </span>
                <span className="text-[10px] font-bold tabular-nums" style={{ color: accentColor }}>
                  {fmtMinutes(totalMinsFromSingleUse)}/day
                  {totalMinsFromSingleUse >= 1440 && (
                    <span className="ml-1 text-[9px] font-normal" style={{ color: "var(--color-ink-faint)" }}>
                      (max)
                    </span>
                  )}
                </span>
              </div>

              {/* Per-use slider */}
              <div className="mb-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-timer-line mr-0.5" /> Mins per use
                  </span>
                  <span className="text-[10px] font-bold tabular-nums" style={{ color: "var(--color-ink)" }}>
                    {minutesPerUse >= 60
                      ? `${Math.floor(minutesPerUse / 60)}:${String(minutesPerUse % 60).padStart(2, "0")}`
                      : `${minutesPerUse} min`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={singleUseDefs.maxMins}
                  step={sliderStep}
                  value={Math.min(minutesPerUse, singleUseDefs.maxMins)}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMinutesPerUse(v);
                    handleSingleUseChange(v, usesPerDay);
                  }}
                  className="w-full cursor-pointer"
                  style={{ accentColor: accentColor }}
                />
                <div className="flex justify-between mt-0.5">
                  <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>0 min</span>
                  <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                    {singleUseDefs.maxMins >= 1440 ? "24h" : `${singleUseDefs.maxMins} min`}
                  </span>
                </div>
              </div>

              {/* Uses per day counter */}
              <div className="flex items-center justify-between">
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-repeat-line mr-0.5" /> Times per day
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const v = Math.max(1, usesPerDay - 1);
                      setUsesPerDay(v);
                      handleSingleUseChange(minutesPerUse, v);
                    }}
                    className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-70 text-sm font-bold"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                  >
                    −
                  </button>
                  <span className="text-[11px] font-bold w-4 text-center tabular-nums" style={{ color: "var(--color-ink)" }}>
                    {usesPerDay}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const v = Math.min(10, usesPerDay + 1);
                      setUsesPerDay(v);
                      handleSingleUseChange(minutesPerUse, v);
                    }}
                    className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-70 text-sm font-bold"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ── Continuous load: total mins/day slider ── */
            <div className="mb-2.5">
              <div className="flex items-center justify-between mb-1 gap-2">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider shrink-0"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  <i className="ri-time-line mr-0.5" /> Time <span className="hidden sm:inline">per day</span>
                </span>
                <span
                  className="text-[11px] font-bold tabular-nums text-right"
                  style={{ color: "var(--color-learn)", minWidth: "4.5rem" }}
                >
                  {fmtMinutes(minutesPerUse * usesPerDay)}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={maxMinutes}
                step={sliderStep}
                value={minutesPerUse * usesPerDay}
                onChange={(e) => handleMinutesChange(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: "var(--color-learn)" }}
              />
            </div>
          )}

          {/* Inline variant chips — quick-switch loads (pump removed, all use model picker) */}
          {INLINE_VARIANT_CHIPS[load.id] && (() => {
            const chips = INLINE_VARIANT_CHIPS[load.id];
            const variants = LOAD_VARIANTS[load.id] ?? [];
            return (
              <div className="mb-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Usage profile</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {chips.map((chip) => {
                    const variant = variants.find((v) => v.id === chip.id);
                    if (!variant) return null;
                    const isActive =
                      (currentEdit?.variantLabel ?? null) === variant.label ||
                      (!currentEdit?.variantLabel && Math.abs((currentEdit?.watts ?? effectiveWatts) - variant.watts) < 1
                        && Math.abs((currentEdit?.hours ?? load.hours) - variant.hours) < 0.01
                      ) ||
                      (displayModelLabel === variant.label);
                    return (
                      <button
                        key={chip.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          hapticManager.trigger("buttonPress");
                          handleModelSelect(variant.watts, (variant as any).dutyCycle ?? 1, variant.label);
                          // Also update hours to match this variant
                          const mins = Math.round(variant.hours * 60);
                          const uses = singleUseDefs.usesPerDay;
                          const perUse = Math.max(1, Math.round(mins / Math.max(1, uses)));
                          setMinutesPerUse(perUse);
                          onEditChange({
                            ...currentEdit,
                            watts: variant.watts,
                            variantLabel: variant.label,
                            hours: variant.hours,
                            minutesPerUse: perUse,
                            usesPerDay: uses,
                          });
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                        style={{
                          background: isActive
                            ? accentColor
                            : "var(--color-surface-muted)",
                          color: isActive ? "#fff" : "var(--color-ink-muted)",
                          border: isActive
                            ? `1.5px solid ${accentColor}`
                            : "1.5px solid var(--color-border)",
                        }}
                        title={variant.note}
                      >
                        {chip.short}
                        <span className="text-[8px] opacity-75">·{variant.watts}W</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Model picker — opens VariantPickerModal (used by all loads with models) */}
          {hasModels && (
            <div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  hapticManager.trigger("modalOpen");
                  setModelOpen(true);
                }}
                className="w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition-all hover:opacity-80"
                style={{
                  background: `color-mix(in srgb, ${accentColor} 4%, var(--color-surface))`,
                  borderColor: `color-mix(in srgb, ${accentColor} 20%, var(--color-border))`,
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <i className="ri-swap-line text-[10px] flex-shrink-0" style={{ color: accentColor }} />
                  <span className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                    {displayModelLabel ?? "Change model / size"}
                  </span>
                </div>
                <i className="ri-arrow-right-s-line text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Model picker modal — works on both mobile and desktop */}
      {modelOpen && hasModels && (
        <VariantPickerModal
          load={load}
          currentEdit={currentEdit}
          models={models}
          onSelect={(watts, dutyCycle, label) => handleModelSelect(watts, dutyCycle, label)}
          onClose={() => setModelOpen(false)}
        />
      )}
    </div>
  );
}