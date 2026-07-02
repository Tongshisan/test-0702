/**
 * TripModeProfiles
 *
 * Save and switch between different load plans for different trip modes:
 *   - Summer Road Trip (more AC, longer days)
 *   - Winter Stationary (heating, shorter days)
 *   - Boondocking Mode (minimal loads, maximum autonomy)
 *   - Work Trip (laptop, internet, long hours)
 *
 * Each trip mode is a named variation of the base load profile
 * with seasonal overrides applied.
 */

import { useState, useMemo } from "react";
import {
  LoadItem,
  Season,
  SavedLoadProfile,
  SeasonalOverride,
} from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

export interface TripMode {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  season: Season;
  loadAdjustments: Record<string, { enabled?: boolean; hoursMultiplier?: number }>;
  notes: string;
}

const TRIP_MODES: TripMode[] = [
  {
    id: "summer-road",
    name: "Summer Road Trip",
    description: "Hot days, AC running, long driving hours",
    icon: "ri-sun-line",
    color: "#fbbf24",
    season: "summer",
    loadAdjustments: {
      "air-con-small": { enabled: true },
      "dc-aircon-van": { enabled: true },
      "inverter-ac-van": { enabled: true },
      "12v-fan": { hoursMultiplier: 1.5 },
      "roof-fan": { hoursMultiplier: 1.5 },
      "diesel-heater-full": { enabled: false },
      "heated-blanket-12v": { enabled: false },
    },
    notes: "High consumption mode — expect 30-50% more daily Wh",
  },
  {
    id: "winter-stationary",
    name: "Winter Stationary",
    description: "Cold nights, heating on, short solar days",
    icon: "ri-snowflake-line",
    color: "#60a5fa",
    season: "winter",
    loadAdjustments: {
      "diesel-heater-full": { enabled: true },
      "heated-blanket-12v": { enabled: true },
      "12v-fan": { enabled: false },
      "roof-fan": { enabled: false },
      "air-con-small": { enabled: false },
      "dc-aircon-van": { enabled: false },
    },
    notes: "High heating load — battery drains faster, plan for generator backup",
  },
  {
    id: "boondocking",
    name: "Boondocking Mode",
    description: "Minimal loads, maximum autonomy days",
    icon: "ri-compass-line",
    color: "#34d399",
    season: "summer",
    loadAdjustments: {
      "starlink": { enabled: false },
      "starlink-ac": { enabled: false },
      "12v-tv": { enabled: false },
      "tv-32": { enabled: false },
      "tv-55": { enabled: false },
      "gaming-console": { enabled: false },
      "gaming-console-ac": { enabled: false },
      "stereo-12v": { enabled: false },
      "stereo-ac": { enabled: false },
      "induction-cooktop": { enabled: false },
      "induction-cooktop-2": { enabled: false },
      "coffee-machine": { enabled: false },
      "espresso-machine": { enabled: false },
      "microwave": { enabled: false },
      "microwave-small": { enabled: false },
    },
    notes: "Survival mode — only essentials: fridge, lights, phone, water pump",
  },
  {
    id: "work-trip",
    name: "Work Trip",
    description: "Full work setup — laptop, internet, long hours",
    icon: "ri-briefcase-line",
    color: "#a78bfa",
    season: "spring",
    loadAdjustments: {
      "laptop-12v": { hoursMultiplier: 2 },
      "laptop-ac": { hoursMultiplier: 2 },
      "4g-router": { hoursMultiplier: 1.5 },
      "starlink": { enabled: true },
      "starlink-ac": { enabled: true },
      "desktop-pc": { enabled: true },
      "monitor": { enabled: true },
    },
    notes: "High electronics load — ensure robust internet and power for devices",
  },
  {
    id: "weekend-escape",
    name: "Weekend Escape",
    description: "Light use — arrive Friday, leave Sunday",
    icon: "ri-calendar-event-line",
    color: "#fb923c",
    season: "spring",
    loadAdjustments: {
      "12v-fridge-40l": { enabled: true },
      "led-strip": { enabled: true },
      "usb-charging": { enabled: true },
      "12v-kettle": { enabled: true },
      "induction-cooktop": { enabled: true },
    },
    notes: "Light and easy — minimal planning needed for short trips",
  },
];

interface Props {
  profile: SavedLoadProfile;
  color: string;
  onApplyTripMode: (mode: TripMode, seasonalOverrides: Record<string, SeasonalOverride>) => void;
  onSaveAsTripMode: (name: string, description: string) => void;
}

function calculateModeImpact(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  mode: TripMode,
): { totalWh: number; deltaWh: number; deltaPct: number; enabledCount: number; disabledCount: number } {
  const allLoads = [...dcLoads, ...acLoads];
  let baseWh = 0;
  let modeWh = 0;
  let enabledCount = 0;
  let disabledCount = 0;

  for (const load of allLoads) {
    const loadWh = calcDailyWh(load);
    baseWh += loadWh;

    const adjustment = mode.loadAdjustments[load.presetId ?? ""];
    if (adjustment) {
      if (adjustment.enabled === false) {
        disabledCount++;
        // Load is disabled in this mode
        continue;
      }
      if (adjustment.enabled === true && !load.enabled) {
        enabledCount++;
        // Load would be enabled
        modeWh += loadWh;
        continue;
      }
      if (adjustment.hoursMultiplier) {
        modeWh += loadWh * adjustment.hoursMultiplier;
        continue;
      }
    }
    modeWh += loadWh;
  }

  const deltaWh = modeWh - baseWh;
  const deltaPct = baseWh > 0 ? (deltaWh / baseWh) * 100 : 0;

  return { totalWh: modeWh, deltaWh, deltaPct, enabledCount, disabledCount };
}

export default function TripModeProfiles({
  profile,
  color,
  onApplyTripMode,
  onSaveAsTripMode,
}: Props) {
  const [selectedMode, setSelectedMode] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveDescription, setSaveDescription] = useState("");

  const modeImpacts = useMemo(() => {
    const impacts: Record<string, ReturnType<typeof calculateModeImpact>> = {};
    for (const mode of TRIP_MODES) {
      impacts[mode.id] = calculateModeImpact(profile.dcLoads, profile.acLoads, mode);
    }
    return impacts;
  }, [profile]);

  const handleApply = (mode: TripMode) => {
    // Build seasonal overrides from the mode adjustments
    const overrides: Record<string, SeasonalOverride> = {};
    const allLoads = [...profile.dcLoads, ...profile.acLoads];

    for (const load of allLoads) {
      const adjustment = mode.loadAdjustments[load.presetId ?? ""];
      if (adjustment) {
        const key = `${load.id}-${mode.season}`;
        overrides[key] = {
          enabled: adjustment.enabled !== undefined ? adjustment.enabled : load.enabled,
          hoursPerDay: adjustment.hoursMultiplier
            ? load.hoursPerDay * adjustment.hoursMultiplier
            : load.hoursPerDay,
        };
      }
    }

    onApplyTripMode(mode, overrides);
    setSelectedMode(null);
  };

  const handleSave = () => {
    if (!saveName.trim()) return;
    onSaveAsTripMode(saveName.trim(), saveDescription.trim());
    setShowSaveModal(false);
    setSaveName("");
    setSaveDescription("");
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className="ri-route-line text-sm" style={{ color }} />
            <h2 className="text-sm font-bold text-[var(--color-ink-primary)]">Trip Modes</h2>
          </div>
          <p className="text-xs text-[var(--color-ink-secondary)]">
            Switch between different load plans for different types of trips
          </p>
        </div>
        <button
          onClick={() => setShowSaveModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-[var(--color-surface-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)] hover:border-[var(--color-surface-border)] transition-all cursor-pointer whitespace-nowrap"
        >
          <i className="ri-save-line text-xs" />
          Save Current as Trip Mode
        </button>
      </div>

      {/* Mode cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {TRIP_MODES.map((mode) => {
          const impact = modeImpacts[mode.id];
          const isSelected = selectedMode === mode.id;

          return (
            <button
              key={mode.id}
              onClick={() => setSelectedMode(isSelected ? null : mode.id)}
              className="flex flex-col gap-2 p-4 rounded-xl border text-left transition-all cursor-pointer bg-[var(--color-card)]"
              style={isSelected
                ? { borderColor: `${mode.color}40` }
                : { borderColor: "#e0dbd0" }
              }
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ backgroundColor: `${mode.color}15` }}
                >
                  <i className={`${mode.icon} text-sm`} style={{ color: mode.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[var(--color-ink-primary)] truncate">{mode.name}</p>
                  <p className="text-[10px] text-[var(--color-ink-muted)] truncate">{mode.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: `${mode.color}15`, color: mode.color }}>
                  {impact.totalWh >= 1000 ? `${(impact.totalWh / 1000).toFixed(1)}kWh` : `${Math.round(impact.totalWh)}Wh`}/day
                </span>
                {impact.deltaWh !== 0 && (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${impact.deltaWh > 0 ? "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}>
                    {impact.deltaWh > 0 ? "+" : ""}{impact.deltaPct.toFixed(0)}% vs base
                  </span>
                )}
                {impact.disabledCount > 0 && (
                  <span className="text-[10px] text-[var(--color-ink-muted)] px-1.5 py-0.5 rounded-full bg-[var(--color-surface)]">
                    {impact.disabledCount} loads off
                  </span>
                )}
              </div>

              {isSelected && (
                <div className="flex flex-col gap-2 mt-1">
                  <p className="text-[11px] text-[var(--color-ink-secondary)] leading-relaxed">{mode.notes}</p>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleApply(mode); }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap hover:opacity-90"
                    style={{ backgroundColor: mode.color }}
                  >
                    <i className="ri-check-line text-xs" />
                    Apply {mode.name}
                  </button>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Save modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowSaveModal(false)} />
          <div className="relative bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl w-full max-w-sm p-5 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-surface)] border border-[#e8e3da]">
                <i className="ri-save-line text-[var(--color-ink-secondary)] text-lg" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--color-ink-primary)]">Save Trip Mode</p>
                <p className="text-xs text-[var(--color-ink-secondary)]">Save your current load plan as a named trip mode</p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Name</label>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g. Desert Crossing"
                  className="w-full bg-[#f8f6f1] border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--color-ink-primary)] placeholder:text-[var(--color-ink-muted)] focus:outline-none focus:border-[#c8d4ca] transition-colors"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Description</label>
                <textarea
                  value={saveDescription}
                  onChange={(e) => setSaveDescription(e.target.value)}
                  placeholder="What makes this trip mode special?"
                  rows={3}
                  className="w-full bg-[#f8f6f1] border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--color-ink-primary)] placeholder:text-[var(--color-ink-muted)] focus:outline-none focus:border-[#c8d4ca] transition-colors resize-none"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-4">
              <button
                onClick={() => setShowSaveModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--color-ink-secondary)] border border-[var(--color-surface-border)] hover:border-[var(--color-surface-border)] transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!saveName.trim()}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: color }}
              >
                Save Trip Mode
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}