/**
 * SeasonCopilotModal — AI-assisted multi-step wizard for setting seasons + autonomy.
 *
 * Step 1: Seasons — which seasons does the user travel?
 * Step 2: Autonomy — how many days off-grid per season?
 * Step 3: Summary — review and save.
 *
 * Replaces the old "Edit Rig Use" button on the dashboard.
 */

import { useState, useCallback, useEffect } from "react";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import type { OffGridSystem } from "@/lib/systemData";
import { SYSTEM_TYPE_META, getDisplayName, upsertSystemAsync, upsertLocationProfileAsync } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import Portal from "@/components/base/Portal";

type SeasonKey = "summer" | "autumn" | "winter" | "spring";

const SEASON_BASE: Array<{ key: SeasonKey; label: string; icon: string; color: string }> = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
];

/** Get region-aware season description based on country/location */
function getSeasonDesc(key: SeasonKey, country?: string | null, locationName?: string | null): string {
  const loc = (locationName ?? "").toLowerCase();
  const cnt = (country ?? "").toLowerCase();
  const isSouthernHemisphere = cnt === "au" || cnt === "australia" || cnt === "nz" || cnt === "new zealand" || cnt === "za" || cnt === "south africa" || cnt === "ar" || cnt === "cl" || cnt === "br" || (!!loc && (loc.includes("tasmania") || loc.includes("victoria") || loc.includes("queensland") || loc.includes("nsw") || loc.includes("south australia") || loc.includes("western australia") || loc.includes("new south wales")));
  const isTasmania = loc.includes("tasmania") || loc.includes("hobart") || loc.includes("launceston");
  const isQld = loc.includes("queensland") || loc.includes("qld") || loc.includes("cairns") || loc.includes("townsville") || loc.includes("gold coast");
  const isNorthernTerritory = loc.includes("northern territory") || loc.includes(" nt ") || loc.includes("darwin") || loc.includes("kakadu");
  const isUK = cnt === "gb" || cnt === "uk" || cnt === "united kingdom";
  const isUS = cnt === "us" || cnt === "usa" || cnt === "united states";
  const isCanada = cnt === "ca" || cnt === "canada";

  if (isSouthernHemisphere) {
    if (isTasmania) {
      const desc: Record<SeasonKey, string> = {
        summer: "Mild summers, ideal for coastal and highland camping",
        autumn: "Moody skies, forest colours, great hiking weather",
        winter: "Cold, wet, and unpredictable — heater is a must",
        spring: "Wildflowers, variable weather, uncrowded parks",
      };
      return desc[key];
    }
    if (isQld) {
      const desc: Record<SeasonKey, string> = {
        summer: "Hot and humid, wet season up north — watch for storms",
        autumn: "Cooling down, excellent dry conditions inland",
        winter: "Peak camping season — warm days, cool nights",
        spring: "Heating up fast, start of wildflower season",
      };
      return desc[key];
    }
    if (isNorthernTerritory) {
      const desc: Record<SeasonKey, string> = {
        summer: "Wet season — roads may close, stunning lightning storms",
        autumn: "Dry season beginning — cooler and more accessible",
        winter: "Peak dry season — perfect conditions for remote travel",
        spring: "Heating fast, dry season winding down",
      };
      return desc[key];
    }
    // Generic southern hemisphere (AU/NZ/ZA)
    const desc: Record<SeasonKey, string> = {
      summer: "Peak camping season, beach and outback trips",
      autumn: "Shoulder season — mild temperatures, less crowded",
      winter: "Cold weather trips, heater required at altitude",
      spring: "Wildflowers and moderate weather, good solar",
    };
    return desc[key];
  }
  if (isUK) {
    const desc: Record<SeasonKey, string> = {
      summer: "Best weather window — festivals, highlands, coasts",
      autumn: "Shorter days, leaf colour, good for off-grid retreats",
      winter: "Very low solar, high heating loads, short trips only",
      spring: "Improving weather, variable — good test for your system",
    };
    return desc[key];
  }
  if (isCanada) {
    const desc: Record<SeasonKey, string> = {
      summer: "Peak season — long days, best solar window",
      autumn: "Stunning foliage, cooling fast, good shoulder trips",
      winter: "Extreme cold, very low solar, high battery demand",
      spring: "Mud season — warming up, solar improving",
    };
    return desc[key];
  }
  if (isUS) {
    const desc: Record<SeasonKey, string> = {
      summer: "Peak camping season, high AC demand in desert/south",
      autumn: "Excellent conditions across most regions",
      winter: "Cold in north, mild in south — solar varies a lot",
      spring: "Great conditions, build season for new rigs",
    };
    return desc[key];
  }
  // Generic northern hemisphere fallback
  const desc: Record<SeasonKey, string> = {
    summer: "Best solar window, peak camping and travel season",
    autumn: "Shoulder season, mild temperatures, good conditions",
    winter: "Low solar output, cold weather, heater required",
    spring: "Solar improving, wildflowers, moderate weather",
  };
  return desc[key];
}

const AUTONOMY_OPTIONS = [
  { key: "weekend", days: 1, label: "Weekend trips", icon: "ri-car-line", desc: "1–2 days, leave home full, back before empty" },
  { key: "week", days: 2, label: "Week-long trips", icon: "ri-road-map-line", desc: "3–7 days, survive a few cloudy days" },
  { key: "fulltime", days: 3, label: "Full-time / extended", icon: "ri-home-heart-line", desc: "7+ days, survive extended overcast stretches" },
];

const WATT_SUGGESTIONS = [
  "Based on your seasons, I'd prioritise winter solar output since that's your tightest season.",
  "With your autonomy target set per season, I can now size your battery and solar for actual off-grid viability.",
  "These defaults drive everything: health score, seasonal performance, trip planning, and my advice to you.",
];

interface Props {
  system: OffGridSystem;
  locationProfile: import("@/lib/systemData").LocationProfile | null;
  locationProfiles: import("@/lib/systemData").LocationProfile[];
  onSave: () => void;
  onClose: () => void;
}

type Step = "seasons" | "autonomy" | "summary";

const STEPS: Step[] = ["seasons", "autonomy", "summary"];
const STEP_LABELS: Record<Step, string> = {
  seasons: "Travel seasons",
  autonomy: "Autonomy",
  summary: "All set",
};

export default function SeasonCopilotModal({ system, locationProfile, onSave, onClose }: Props) {
  const { openWatt } = useWatt();
  const { user } = useAuth();
  const { showToast } = useToast();
  const meta = SYSTEM_TYPE_META[system.type];
  const displayName = getDisplayName(system);

  // ── Local state ──
  const initialSeasons = (() => {
    const raw = (system as Record<string, unknown>).selected_seasons as SeasonKey[] | undefined;
    if (raw && raw.length > 0) return raw;
    const lp = locationProfile?.selectedSeasons as SeasonKey[] | undefined;
    if (lp && lp.length > 0) return lp;
    return [] as SeasonKey[];
  })();

  const country = locationProfile?.country ?? null;
  const locationNameForDesc = locationProfile?.locationName ?? null;

  const [step, setStep] = useState<Step>("seasons");
  const [selectedSeasons, setSelectedSeasons] = useState<SeasonKey[]>(initialSeasons);
  const [seasonAutonomy, setSeasonAutonomy] = useState<Record<SeasonKey, "weekend" | "week" | "fulltime">>(() => {
    // Read from locationProfile.seasonDurations first, fallback to smart defaults
    const sd = locationProfile?.seasonDurations as Record<string, string> | undefined;
    const mapDur = (v?: string): "weekend" | "week" | "fulltime" => {
      if (v === "weekend") return "weekend";
      if (v === "touring") return "week";
      if (v === "fulltime") return "fulltime";
      return "week"; // default
    };
    if (sd && typeof sd === "object") {
      return {
        summer: mapDur(sd.summer),
        autumn: mapDur(sd.autumn),
        winter: mapDur(sd.winter),
        spring: mapDur(sd.spring),
      };
    }
    const defaults: Record<SeasonKey, "weekend" | "week" | "fulltime"> = {
      summer: "week", autumn: "weekend", winter: "weekend", spring: "week",
    };
    return defaults;
  });
  const [saving, setSaving] = useState(false);
  const [wattSuggestion] = useState(WATT_SUGGESTIONS[Math.floor(Math.random() * WATT_SUGGESTIONS.length)]);
  const [savedSuccessfully, setSavedSuccessfully] = useState(false);

  // Keep local autonomy state in sync when locationProfile changes (e.g. after scenario pill updates)
  useEffect(() => {
    const sd = locationProfile?.seasonDurations as Record<string, string> | undefined;
    if (!sd || typeof sd !== "object") return;
    const mapDur = (v?: string): "weekend" | "week" | "fulltime" => {
      if (v === "weekend") return "weekend";
      if (v === "touring") return "week";
      if (v === "fulltime") return "fulltime";
      return "week";
    };
    setSeasonAutonomy(prev => {
      const next = {
        summer: mapDur(sd.summer) ?? prev.summer,
        autumn: mapDur(sd.autumn) ?? prev.autumn,
        winter: mapDur(sd.winter) ?? prev.winter,
        spring: mapDur(sd.spring) ?? prev.spring,
      };
      // Only update if actually different to avoid unnecessary re-renders
      if (
        next.summer !== prev.summer ||
        next.autumn !== prev.autumn ||
        next.winter !== prev.winter ||
        next.spring !== prev.spring
      ) {
        return next;
      }
      return prev;
    });
  }, [locationProfile?.seasonDurations]);

  const stepIdx = STEPS.indexOf(step);
  const isFirst = stepIdx === 0;
  const isLast = step === "summary";

  const toggleSeason = useCallback((s: SeasonKey) => {
    setSelectedSeasons((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }, []);

  const handleNext = useCallback(() => {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  }, [step]);

  const handleBack = useCallback(() => {
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
  }, [step]);

  const handleSave = useCallback(async () => {
    if (!user) {
      showToast("Sign in to save settings", "error");
      return;
    }
    setSaving(true);
    try {
      const autonomyDaysForLegacy = (() => {
        const daysMap: Record<string, number> = { weekend: 1, week: 2, fulltime: 3 };
        const vals = selectedSeasons.map((s) => daysMap[seasonAutonomy[s] ?? "week"] ?? 7);
        return Math.max(...vals, 2);
      })();

      const updatedSystem = {
        ...system,
        selected_seasons: selectedSeasons,
        autonomyDays: autonomyDaysForLegacy,
        updatedAt: new Date().toISOString(),
      } as OffGridSystem & { selected_seasons: SeasonKey[] };
      await upsertSystemAsync(updatedSystem as OffGridSystem);

      // Build season_durations map from current selections
      const dbDurMap: Record<string, string> = { weekend: "weekend", week: "touring", fulltime: "fulltime" };
      const seasonDurations: Record<string, string> = {};
      for (const s of selectedSeasons) {
        seasonDurations[s] = dbDurMap[seasonAutonomy[s] ?? "week"] ?? "touring";
      }

      // Update location profile seasons + autonomy if it exists
      if (locationProfile) {
        // Build per-season autonomy map (legacy number format)
        const daysMap: Record<string, number> = { weekend: 1, week: 2, fulltime: 3 };
        const seasonalAutonomyMap: Record<string, number> = {};
        for (const s of selectedSeasons) {
          seasonalAutonomyMap[s] = daysMap[seasonAutonomy[s] ?? "week"] ?? 2;
        }
        const updatedProfile = {
          ...locationProfile,
          selectedSeasons,
          seasonalAutonomy: seasonalAutonomyMap,
          seasonDurations: seasonDurations,
          autonomyDays: autonomyDaysForLegacy,
          updatedAt: new Date().toISOString(),
        };
        await upsertLocationProfileAsync(updatedProfile);

        // Also directly update season_durations in DB to ensure it's persisted
        if (locationProfile.id) {
          const { error: sdError } = await supabase
            .from("location_profiles")
            .update({ season_durations: seasonDurations, updated_at: new Date().toISOString() })
            .eq("id", locationProfile.id);
          if (sdError) console.error("Failed to update season_durations:", sdError);
        }
      }

      for (const s of selectedSeasons) {
        const { data: existing } = await supabase
          .from("seasonal_profiles")
          .select("id")
          .eq("system_id", system.id)
          .eq("season", s)
          .maybeSingle();
        if (!existing?.id) {
          await supabase.from("seasonal_profiles").insert({
            user_id: user.id,
            system_id: system.id,
            season: s,
            label: s,
          });
        }
      }

      setSavedSuccessfully(true);
      onSave();
    } catch (err) {
      showToast("Couldn't save settings — try again", "error");
      console.error(err);
    } finally {
      setSaving(false);
    }
  }, [user, system, selectedSeasons, seasonAutonomy, locationProfile, showToast, onSave]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const canProceedSeasons = selectedSeasons.length > 0;
  const canProceedAutonomy = true;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[600] flex items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(8px)" }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div
          className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-surface-border)",
            maxHeight: "92vh",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* ── Header ── */}
          <div
            className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0"
            style={{
              borderColor: "var(--color-surface-border)",
              background: `color-mix(in srgb, ${meta.color} 6%, var(--color-card))`,
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `color-mix(in srgb, ${meta.color} 14%, var(--color-surface))` }}
              >
                <i className="ri-robot-2-line text-base" style={{ color: meta.color }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Season & Autonomy Setup</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{displayName}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* ── Step indicator ── */}
          <div
            className="flex items-center px-5 py-3 border-b gap-1 flex-shrink-0"
            style={{ borderColor: "var(--color-surface-border)" }}
          >
            {STEPS.map((s, idx) => {
              const isActive = s === step;
              const isDone = STEPS.indexOf(step) > idx;
              return (
                <div key={s} className="flex items-center gap-1 flex-1">
                  <div className="flex items-center gap-1.5 flex-1">
                    <div
                      className="w-6 h-6 flex items-center justify-center rounded-full text-[9px] font-black flex-shrink-0"
                      style={{
                        background: isDone
                          ? "var(--color-success)"
                          : isActive
                          ? meta.color
                          : "var(--color-surface-subtle)",
                        color: isDone || isActive ? "#fff" : "var(--color-ink-faint)",
                      }}
                    >
                      {isDone ? <i className="ri-check-line text-[9px]" /> : idx + 1}
                    </div>
                    <p
                      className="text-[9px] font-bold whitespace-nowrap hidden sm:block"
                      style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}
                    >
                      {STEP_LABELS[s]}
                    </p>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <div
                      className="h-px flex-1 mx-1"
                      style={{ background: isDone ? "var(--color-success)" : "var(--color-surface-border)" }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* ── Content area (scrollable) ── */}
          <div className="flex-1 overflow-y-auto p-5">

            {/* STEP 1: Seasons */}
            {step === "seasons" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Which seasons do you use {displayName}?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    This drives season-specific solar forecasts, load planning, and battery autonomy calculations. Select all that apply.
                  </p>
                </div>

                <div
                  className="flex items-start gap-2.5 p-3 rounded-xl border"
                  style={{ background: `color-mix(in srgb, ${meta.color} 5%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${meta.color} 20%, var(--color-border))` }}
                >
                  <i className="ri-robot-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: meta.color }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    <strong style={{ color: "var(--color-ink)" }}>Watt:</strong> I use your selected seasons to calculate your worst-case solar month and size your battery for actual trips — not theoretical year-round performance.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {SEASON_BASE.map((s) => {
                    const active = selectedSeasons.includes(s.key);
                    const desc = getSeasonDesc(s.key, country, locationNameForDesc);
                    return (
                      <button
                        key={s.key}
                        onClick={() => toggleSeason(s.key)}
                        className="flex items-start gap-3 p-4 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          background: active
                            ? `color-mix(in srgb, ${s.color} 10%, var(--color-surface))`
                            : "var(--color-surface-subtle)",
                          borderColor: active ? s.color : "var(--color-surface-border)",
                          borderWidth: active ? 2 : 1,
                        }}
                      >
                        <div
                          className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
                          style={{ background: active ? `color-mix(in srgb, ${s.color} 20%, transparent)` : "var(--color-surface-muted)" }}
                        >
                          <i className={`${s.icon} text-base`} style={{ color: active ? s.color : "var(--color-ink-faint)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold" style={{ color: active ? s.color : "var(--color-ink)" }}>{s.label}</p>
                          <p className="text-[10px] leading-snug mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{desc}</p>
                        </div>
                        {active && (
                          <div
                            className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                            style={{ background: s.color }}
                          >
                            <i className="ri-check-line text-[9px] text-white" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setSelectedSeasons(selectedSeasons.length === 4 ? [] : (["summer", "autumn", "winter", "spring"] as SeasonKey[]))}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all"
                  style={{
                    background: selectedSeasons.length === 4 ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))" : "var(--color-surface-subtle)",
                    borderColor: selectedSeasons.length === 4 ? "var(--color-success)" : "var(--color-surface-border)",
                    color: selectedSeasons.length === 4 ? "var(--color-success)" : "var(--color-ink-muted)",
                  }}
                >
                  <i className="ri-calendar-line text-xs" />
                  {selectedSeasons.length === 4 ? "All year selected" : "Select all (all year)"}
                </button>
              </div>
            )}

            {/* STEP 2: Autonomy — per season trip length */}
            {step === "autonomy" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    How long do your trips typically run, per season?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Your trip length per season drives how much battery autonomy you need. A week-long winter trip needs much more battery than a weekend summer run.
                  </p>
                </div>

                <div
                  className="flex items-start gap-2.5 p-3 rounded-xl border"
                  style={{ background: `color-mix(in srgb, ${meta.color} 5%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${meta.color} 20%, var(--color-border))` }}
                >
                  <i className="ri-robot-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: meta.color }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    <strong style={{ color: "var(--color-ink)" }}>Watt:</strong> I use the trip length per season to size your battery correctly. Weekend trips in winter need less capacity than week-long winter adventures when solar is at its worst.
                  </p>
                </div>

                <div className="space-y-3">
                  {SEASON_BASE.filter((s) => selectedSeasons.includes(s.key)).map((s) => {
                    const current = seasonAutonomy[s.key] ?? "week";
                    return (
                      <div key={s.key} className="rounded-xl border overflow-hidden" style={{ borderColor: `color-mix(in srgb, ${s.color} 25%, var(--color-surface-border))` }}>
                        <div className="flex items-center gap-2.5 px-4 py-2.5" style={{ background: `color-mix(in srgb, ${s.color} 8%, var(--color-surface))` }}>
                          <i className={`${s.icon} text-sm flex-shrink-0`} style={{ color: s.color }} />
                          <p className="text-xs font-extrabold" style={{ color: s.color }}>{s.label}</p>
                        </div>
                        <div className="flex gap-1 p-2" style={{ background: "var(--color-surface-subtle)" }}>
                          {AUTONOMY_OPTIONS.map((opt) => {
                            const active = current === opt.key;
                            return (
                              <button
                                key={opt.key}
                                onClick={() => setSeasonAutonomy((prev) => ({ ...prev, [s.key]: opt.key as "weekend" | "week" | "fulltime" }))}
                                className="flex-1 flex flex-col items-center gap-0.5 py-2.5 px-1 rounded-lg text-center cursor-pointer transition-all"
                                style={{
                                  background: active ? `color-mix(in srgb, ${s.color} 12%, var(--color-surface))` : "transparent",
                                  border: active ? `2px solid ${s.color}` : "2px solid transparent",
                                }}
                              >
                                <i className={`${opt.icon} text-sm`} style={{ color: active ? s.color : "var(--color-ink-faint)" }} />
                                <p className="text-[10px] font-bold" style={{ color: active ? s.color : "var(--color-ink-muted)" }}>{opt.label}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {selectedSeasons.length === 0 && (
                  <p className="text-xs text-center" style={{ color: "var(--color-warning)" }}>Go back and select seasons first</p>
                )}
              </div>
            )}

            {/* STEP 3: Summary */}
            {step === "summary" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Here&apos;s what I&apos;ve got for {displayName}
                  </h3>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Review and save your settings.</p>
                </div>

                <div className="space-y-2.5">
                  {/* Seasons */}
                  <div
                    className="flex items-start gap-3 p-4 rounded-xl border"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                      <i className="ri-calendar-2-line text-sm" style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Travel Seasons</p>
                      {selectedSeasons.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {selectedSeasons.length === 4 ? (
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                              All year
                            </span>
                          ) : (
                            selectedSeasons.map((s) => {
                              const cfg = SEASON_BASE.find((c) => c.key === s);
                              return (
                                <span key={s} className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${cfg?.color ?? "#888"}18`, color: cfg?.color ?? "#888" }}>
                                  <i className={`${cfg?.icon} mr-0.5 text-[8px]`} />{cfg?.label}
                                </span>
                              );
                            })
                          )}
                        </div>
                      ) : (
                        <p className="text-[10px] mt-0.5" style={{ color: "var(--color-warning)" }}>No seasons selected — go back to set them</p>
                      )}
                    </div>
                    <button
                      onClick={() => setStep("seasons")}
                      className="text-[9px] font-bold cursor-pointer flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }}
                    >
                      Edit
                    </button>
                  </div>

                  {/* Per-season autonomy summary */}
                  <div
                    className="rounded-xl border overflow-hidden"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="flex items-center justify-between px-3 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)" }}>
                          <i className="ri-timer-line text-sm" style={{ color: "var(--color-travel)" }} />
                        </div>
                        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Trip Length per Season</p>
                      </div>
                      <button onClick={() => setStep("autonomy")} className="text-[9px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Edit</button>
                    </div>
                    <div className="px-3 py-2 grid grid-cols-2 gap-1.5">
                      {SEASON_BASE.filter((s) => selectedSeasons.includes(s.key)).map((s) => {
                        const opt = AUTONOMY_OPTIONS.find((o) => o.key === (seasonAutonomy[s.key] ?? "week"));
                        return (
                          <div key={s.key} className="flex items-center gap-1.5 p-2 rounded-lg" style={{ background: `color-mix(in srgb, ${s.color} 6%, var(--color-surface))` }}>
                            <i className={`${s.icon} text-[10px] flex-shrink-0`} style={{ color: s.color }} />
                            <div className="min-w-0">
                              <p className="text-[9px] font-bold" style={{ color: s.color }}>{s.label}</p>
                              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{opt?.label ?? "Week"}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Watt summary */}
                <div
                  className="flex items-start gap-3 p-4 rounded-xl border"
                  style={{ background: `color-mix(in srgb, ${meta.color} 5%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${meta.color} 20%, var(--color-border))` }}
                >
                  <i className="ri-robot-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: meta.color }} />
                  <div className="flex-1">
                    <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Watt says:</p>
                    <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{wattSuggestion}</p>
                    <button
                      onClick={() => openWatt({ prefill: `I've set my seasons to ${selectedSeasons.join(", ")} for my ${displayName}. What should I focus on next to optimise my system?`, page: "rig-hub" })}
                      className="flex items-center gap-1 mt-2 text-[10px] font-bold cursor-pointer"
                      style={{ color: meta.color }}
                    >
                      Ask Watt what to optimise next <i className="ri-arrow-right-line text-[9px]" />
                    </button>
                  </div>
                </div>

                {savedSuccessfully && (
                  <div
                    className="flex items-center gap-2 p-3 rounded-xl border"
                    style={{ background: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 30%, var(--color-border))" }}
                  >
                    <i className="ri-check-double-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
                    <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Settings saved successfully!</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Footer: navigation buttons ── */}
          <div
            className="flex items-center justify-between gap-3 px-5 py-4 border-t flex-shrink-0"
            style={{ borderColor: "var(--color-surface-border)" }}
          >
            {!isFirst ? (
              <button
                onClick={handleBack}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
              >
                <i className="ri-arrow-left-line text-xs" />
                Back
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              {!isLast && (
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Cancel
                </button>
              )}

              {isLast ? (
                <button
                  onClick={handleSave}
                  disabled={saving || selectedSeasons.length === 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: meta.color }}
                >
                  {saving ? (
                    <><i className="ri-loader-4-line animate-spin text-xs" /> Saving...</>
                  ) : savedSuccessfully ? (
                    <><i className="ri-check-line text-xs" /> Saved — Close</>
                  ) : (
                    <><i className="ri-check-line text-xs" /> Save settings</>
                  )}
                </button>
              ) : (
                <button
                  onClick={handleNext}
                  disabled={step === "seasons" && !canProceedSeasons}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: meta.color }}
                >
                  Continue
                  <i className="ri-arrow-right-line text-xs" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}