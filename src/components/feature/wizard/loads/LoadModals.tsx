import { useState, useMemo } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { hapticManager } from "@/lib/hapticManager";
import Portal from "@/components/base/Portal";
import { type TimelineBar, type TimeOverride, type LoadEdit, type LoadProfileTemplate, type TimeSegment } from "./types";
import {
  fmtHour,
  fmtWh,
  fmtMinutes,
  isAlwaysOn,
  getStaggerPlan,
  computePostStaggerPeak,
  DURATION_PRESETS,
  LOAD_VARIANTS,
  LOAD_PROFILE_STORAGE_KEY,
  getSavedTemplates,
  getSliderMaxMinutes,
} from "./utils";
import { getLoadColor } from "@/lib/loadColors";
import { getAcOverhead } from "@/lib/solarCapacity";

// ═══════════════════════════════════════════════════════════════
//  All loads now use per-use × uses/day. Defaults mirror LoadCard.tsx.
// ═══════════════════════════════════════════════════════════════
const SINGLE_USE_DEFAULTS_MODAL: Record<string, { minutesPerUse: number; usesPerDay: number }> = {
  fridge:      { minutesPerUse: 1440, usesPerDay: 1 },
  router:      { minutesPerUse: 1440, usesPerDay: 1 },
  vhf:         { minutesPerUse: 1440, usesPerDay: 1 },
  bilge:       { minutesPerUse: 1440, usesPerDay: 1 },
  inverter:    { minutesPerUse: 900,  usesPerDay: 1 },
  starlink:    { minutesPerUse: 1440, usesPerDay: 1 },
  lights:      { minutesPerUse: 300,  usesPerDay: 1 },
  fan:         { minutesPerUse: 480,  usesPerDay: 1 },
  heater:      { minutesPerUse: 360,  usesPerDay: 1 },
  laptop:      { minutesPerUse: 240,  usesPerDay: 1 },
  tv:          { minutesPerUse: 180,  usesPerDay: 1 },
  ac:          { minutesPerUse: 120,  usesPerDay: 1 },
  speaker:     { minutesPerUse: 240,  usesPerDay: 1 },
  phone:       { minutesPerUse: 120,  usesPerDay: 1 },
  camera:      { minutesPerUse: 120,  usesPerDay: 1 },
  nav:         { minutesPerUse: 600,  usesPerDay: 1 },
  autopilot:   { minutesPerUse: 720,  usesPerDay: 1 },
  uhf:         { minutesPerUse: 480,  usesPerDay: 1 },
  radio:       { minutesPerUse: 300,  usesPerDay: 1 },
  charger:     { minutesPerUse: 90,   usesPerDay: 1 },
  tools:       { minutesPerUse: 30,   usesPerDay: 1 },
  watermaker:  { minutesPerUse: 120,  usesPerDay: 1 },
  washing:     { minutesPerUse: 60,   usesPerDay: 1 },
  hotwater:    { minutesPerUse: 30,   usesPerDay: 1 },
  coffee:      { minutesPerUse: 10,   usesPerDay: 1 },
  kettle:      { minutesPerUse: 4,    usesPerDay: 2 },
  toaster:     { minutesPerUse: 5,    usesPerDay: 1 },
  microwave:   { minutesPerUse: 5,    usesPerDay: 1 },
  airfryer:    { minutesPerUse: 18,   usesPerDay: 1 },
  induction:   { minutesPerUse: 15,   usesPerDay: 1 },
  pump:        { minutesPerUse: 4,    usesPerDay: 3 },
  compressor:  { minutesPerUse: 12,   usesPerDay: 1 },
  grinder:     { minutesPerUse: 5,    usesPerDay: 1 },
  drill:       { minutesPerUse: 5,    usesPerDay: 1 },
  welder:      { minutesPerUse: 5,    usesPerDay: 1 },
  winch:       { minutesPerUse: 2,    usesPerDay: 1 },
  windlass:    { minutesPerUse: 3,    usesPerDay: 1 },
  air_pump:    { minutesPerUse: 9,    usesPerDay: 1 },
};

// All loads use per-use model — treat every id as a single-use load
const SINGLE_USE_LOADS_MODAL = { has: (_id: string) => true };

/* ── Digital Clock Input ─────────────────────────────────── */
function DigitalClockInput({
  hour,
  minute,
  onHourChange,
  onMinuteChange,
  accentColor,
}: {
  hour: number;
  minute: number;
  onHourChange: (h: number) => void;
  onMinuteChange: (m: number) => void;
  accentColor?: string;
}) {
  const ampm = hour >= 12 ? "PM" : "AM";
  const display12 = hour % 12 === 0 ? 12 : hour % 12;

  return (
    <div className="flex items-center justify-center gap-2">
      {/* Hour block */}
      <div className="flex flex-col items-center gap-1">
        <button
          onClick={() => onHourChange((hour + 1) % 24)}
          className="w-7 h-6 flex items-center justify-center rounded cursor-pointer transition-all hover:opacity-80"
          style={{ background: "var(--color-surface-muted)", color: accentColor ?? "var(--color-ink-muted)" }}
          aria-label="Increase hour"
        >
          <i className="ri-arrow-up-s-line text-sm" />
        </button>
        <div
          className="w-12 h-10 flex items-center justify-center rounded-lg text-xl font-black tabular-nums"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
        >
          {String(display12).padStart(2, "0")}
        </div>
        <button
          onClick={() => onHourChange((hour - 1 + 24) % 24)}
          className="w-7 h-6 flex items-center justify-center rounded cursor-pointer transition-all hover:opacity-80"
          style={{ background: "var(--color-surface-muted)", color: accentColor ?? "var(--color-ink-muted)" }}
          aria-label="Decrease hour"
        >
          <i className="ri-arrow-down-s-line text-sm" />
        </button>
        <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>hr</span>
      </div>

      <span className="text-xl font-black pb-5" style={{ color: "var(--color-ink-muted)" }}>:</span>

      {/* Minute block */}
      <div className="flex flex-col items-center gap-1">
        <button
          onClick={() => onMinuteChange((minute + 15) % 60)}
          className="w-7 h-6 flex items-center justify-center rounded cursor-pointer transition-all hover:opacity-80"
          style={{ background: "var(--color-surface-muted)", color: accentColor ?? "var(--color-ink-muted)" }}
          aria-label="Increase 15 minutes"
        >
          <i className="ri-arrow-up-s-line text-sm" />
        </button>
        <div
          className="w-12 h-10 flex items-center justify-center rounded-lg text-xl font-black tabular-nums"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
        >
          {String(minute).padStart(2, "0")}
        </div>
        <button
          onClick={() => onMinuteChange((minute - 15 + 60) % 60)}
          className="w-7 h-6 flex items-center justify-center rounded cursor-pointer transition-all hover:opacity-80"
          style={{ background: "var(--color-surface-muted)", color: accentColor ?? "var(--color-ink-muted)" }}
          aria-label="Decrease 15 minutes"
        >
          <i className="ri-arrow-down-s-line text-sm" />
        </button>
        <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>min</span>
      </div>

      {/* AM/PM toggle */}
      <div className="flex flex-col gap-1 pb-5">
        <button
          onClick={() => {
            // Toggle AM/PM
            if (hour < 12) {
              onHourChange(hour + 12);
            } else {
              onHourChange(hour - 12);
            }
          }}
          className="flex flex-col items-center justify-center px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-all hover:opacity-80"
          style={{
            background: `color-mix(in srgb, ${accentColor ?? "var(--color-learn)"} 12%, var(--color-surface))`,
            color: accentColor ?? "var(--color-learn)",
            border: `1.5px solid color-mix(in srgb, ${accentColor ?? "var(--color-learn)"} 30%, var(--color-border))`,
          }}
          title="Toggle AM/PM"
        >
          {ampm}
        </button>
      </div>
    </div>
  );
}

/* ── Timeline Load Edit Modal (unified time + duration + model) ── */
export function TimelineLoadEditModal({
  load,
  segments,
  segmentIndex,
  currentEdit,
  models,
  onSave,
  onClose,
}: {
  load: QuickLoad;
  segments: TimeSegment[];
  segmentIndex: number;
  currentEdit?: LoadEdit;
  models?: Array<{ label: string; watts: number; note: string }>;
  onSave: (payload: {
    segments: TimeSegment[];
    loadEdit: Partial<LoadEdit>;
  }) => void;
  onClose: () => void;
}) {
  const seg = segments[segmentIndex] ?? { startHour: 0, endHour: 1 };

  // ── Start time ──
  const [hour, setHour] = useState(() => Math.floor(seg.startHour) % 24);
  const [minute, setMinute] = useState(() => {
    const m = Math.round((seg.startHour % 1) * 60);
    return Math.round(m / 15) * 15; // quantise to 15 min
  });

  // ── Duration / model state ──
  const isSingleUse = true; // All loads use per-use × uses/day
  const singleDef = SINGLE_USE_DEFAULTS_MODAL[load.id] ?? {
    minutesPerUse: Math.max(1, Math.round(load.hours * 60)),
    usesPerDay: 1,
  };

  const [continuousMinutes, setContinuousMinutes] = useState(() => {
    if (currentEdit?.hours != null) return Math.round(currentEdit.hours * 60);
    return Math.round(load.hours * 60);
  });

  const [minutesPerUse, setMinutesPerUse] = useState(() => {
    if (currentEdit?.minutesPerUse != null) return currentEdit.minutesPerUse;
    return singleDef?.minutesPerUse ?? Math.round(load.hours * 60);
  });

  const [usesPerDay, setUsesPerDay] = useState(() => {
    if (currentEdit?.usesPerDay != null) return currentEdit.usesPerDay;
    return singleDef?.usesPerDay ?? 1;
  });

  const [selectedModel, setSelectedModel] = useState(() => {
    const w = currentEdit?.watts ?? load.watts;
    return models?.find((m) => m.watts === w) ?? null;
  });

  const accentColor = useMemo(() => getLoadColor(load.id), [load.id]);

  const handleSave = () => {
    const startHour = hour + minute / 60;
    let durationHours: number;

    if (isSingleUse) {
      durationHours = minutesPerUse / 60;
    } else {
      durationHours = continuousMinutes / 60;
    }

    let endHour = startHour + durationHours;
    if (endHour >= 24) endHour -= 24;

    // Build updated segments
    const newSegments = segments.map((s, idx) => {
      if (idx === segmentIndex) {
        return { startHour, endHour };
      }
      // For single-use loads: keep other segment start times but update duration
      if (isSingleUse) {
        const e = s.startHour + durationHours;
        return { startHour: s.startHour, endHour: e >= 24 ? e - 24 : e };
      }
      return s;
    });

    const loadEdit: Partial<LoadEdit> = {};
    if (isSingleUse) {
      loadEdit.minutesPerUse = minutesPerUse;
      loadEdit.usesPerDay = usesPerDay;
      loadEdit.hours = (minutesPerUse * usesPerDay) / 60;
    } else {
      loadEdit.hours = durationHours;
    }
    if (selectedModel) {
      loadEdit.watts = selectedModel.watts;
      loadEdit.variantLabel = selectedModel.label;
      // Derive dutyCycle from model if present in LOAD_VARIANTS
      const variant = LOAD_VARIANTS[load.id]?.find((v) => v.label === selectedModel.label);
      if (variant?.dutyCycle != null) {
        loadEdit.dutyCycle = variant.dutyCycle;
      }
    }

    hapticManager.trigger("buttonPress");
    onSave({ segments: newSegments, loadEdit });
    onClose();
  };

  const maxSliderMins = getSliderMaxMinutes(load.id);
  const sliderStep = maxSliderMins <= 120 ? 5 : 15;

  return (
    <Portal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-sm mx-4 rounded-2xl p-5 max-h-[90vh] overflow-y-auto"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 mb-5">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${accentColor} 10%, var(--color-surface))` }}
            >
              <i className={`${load.icon} text-sm`} style={{ color: accentColor }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {load.label}
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {isSingleUse ? "Set time per use and model" : "Set start time, runtime and model"}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Start Time */}
          <div className="mb-5">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-3 text-center" style={{ color: "var(--color-ink-faint)" }}>
              Start time
            </p>
            <DigitalClockInput
              hour={hour}
              minute={minute}
              onHourChange={setHour}
              onMinuteChange={setMinute}
              accentColor={accentColor}
            />
            <p className="text-[10px] text-center mt-2" style={{ color: "var(--color-ink-faint)" }}>
              Ends at <strong style={{ color: "var(--color-ink)" }}>{fmtHour(Math.min(23, hour + minute / 60 + (isSingleUse ? minutesPerUse / 60 : continuousMinutes / 60)))}</strong>
            </p>
          </div>

          {/* Duration */}
          <div className="mb-5" style={{ borderTop: "1px solid var(--color-border-light)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mt-4 mb-3" style={{ color: "var(--color-ink-faint)" }}>
              How long it runs
            </p>

            {isSingleUse ? (
              <div className="space-y-3">
                {/* Minutes per use */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                      <i className="ri-timer-line mr-0.5" /> Minutes per use
                    </span>
                    <span className="text-[11px] font-bold tabular-nums" style={{ color: accentColor }}>
                      {minutesPerUse} min
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={singleDef ? Math.max(singleDef.minutesPerUse * 3, 30) : 60}
                    step={1}
                    value={minutesPerUse}
                    onChange={(e) => setMinutesPerUse(Number(e.target.value))}
                    className="w-full cursor-pointer"
                    style={{ accentColor }}
                  />
                </div>
                {/* Uses per day */}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-repeat-line mr-0.5" /> Uses per day
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setUsesPerDay((v) => Math.max(1, v - 1))}
                      className="w-7 h-7 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-70 text-sm font-bold"
                      style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                    >
                      −
                    </button>
                    <span className="text-sm font-bold w-5 text-center tabular-nums" style={{ color: "var(--color-ink)" }}>
                      {usesPerDay}
                    </span>
                    <button
                      onClick={() => setUsesPerDay((v) => Math.min(10, v + 1))}
                      className="w-7 h-7 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-70 text-sm font-bold"
                      style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                    >
                      +
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-right" style={{ color: "var(--color-ink-faint)" }}>
                  Total {fmtMinutes(minutesPerUse * usesPerDay)}/day
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-time-line mr-0.5" /> Hours per day
                  </span>
                  <span className="text-[11px] font-bold tabular-nums" style={{ color: accentColor }}>
                    {fmtMinutes(continuousMinutes)}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={maxSliderMins}
                  step={sliderStep}
                  value={continuousMinutes}
                  onChange={(e) => setContinuousMinutes(Number(e.target.value))}
                  className="w-full cursor-pointer"
                  style={{ accentColor }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>5m</span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{fmtMinutes(maxSliderMins)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Model / Size selector */}
          {models && models.length > 0 && (
            <div className="mb-5" style={{ borderTop: "1px solid var(--color-border-light)" }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mt-4 mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Model / size
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {models.map((m) => {
                  const isActive = selectedModel?.label === m.label;
                  const variant = LOAD_VARIANTS[load.id]?.find((v) => v.label === m.label);
                  const vHours = variant?.hours ?? load.hours ?? 1;
                  const vDuty = variant?.dutyCycle ?? load.dutyCycle ?? 1;
                  const dailyWh = Math.round(m.watts * vHours * vDuty);
                  return (
                    <button
                      key={m.label}
                      onClick={() => setSelectedModel(m)}
                      className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl border-2 text-left transition-all cursor-pointer hover:opacity-90"
                      style={{
                        background: isActive
                          ? `color-mix(in srgb, ${accentColor} 6%, var(--color-card))`
                          : "var(--color-surface-muted)",
                        borderColor: isActive ? accentColor : "var(--color-border-light)",
                      }}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{m.label}</span>
                          {isActive && (
                            <span
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                              style={{ background: accentColor, color: "#fff" }}
                            >
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                          {m.note}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs font-bold" style={{ color: accentColor }}>{m.watts}W</p>
                        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{dailyWh}Wh/day</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Save */}
          <button
            onClick={handleSave}
            className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: accentColor }}
          >
            <i className="ri-check-line" /> Save changes
          </button>
        </div>
      </div>
    </Portal>
  );
}

/* ── Stagger Modal ─────────────────────────────────────────── */
export function StaggerModal({
  bars,
  peakLoad,
  peakHour,
  peakBarIds,
  onApplyStagger,
  onManualFix,
  onClose,
}: {
  bars: TimelineBar[];
  peakLoad: number;
  peakHour: number;
  peakBarIds: string[];
  onApplyStagger: () => void;
  onManualFix: () => void;
  onClose: () => void;
}) {
  const peakBarDetails = bars
    .filter((b) => peakBarIds.includes(b.id))
    .sort((a, b) => b.watts - a.watts);
  const staggerPlan = getStaggerPlan(bars);
  const fixableCount = staggerPlan.length;
  const alwaysOnItems = peakBarDetails.filter((b) => isAlwaysOn(b));

  const postStaggerPeak = useMemo(() => computePostStaggerPeak(bars), [bars]);
  const staggerImprovement = peakLoad - postStaggerPeak;
  const staggerWorked = staggerImprovement > 100;

  return (
    <Portal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-sm mx-4 rounded-2xl p-5 max-h-[90vh] overflow-y-auto"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
              <i className="ri-alert-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Overload at {fmtHour(peakHour)}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{peakLoad.toLocaleString()}W simultaneous — inverter risk</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          <div className="mb-4">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Loads running simultaneously at {fmtHour(peakHour)}</p>
            <div className="space-y-2">
              {peakBarDetails.map((b, idx) => (
                <div key={b.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl" style={{ background: "var(--color-surface-muted)", border: `1px solid ${b.color}30` }}>
                  <i className={`${b.icon} text-sm`} style={{ color: b.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{b.label}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {b.watts}W · {fmtHour(b.segments[0]?.startHour ?? 0)}–{fmtHour(b.segments[0]?.endHour ?? 0)}
                    </p>
                  </div>
                  {isAlwaysOn(b) ? (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-surface))", color: "var(--color-ink-faint)" }}>Always on</span>
                  ) : idx < 2 ? (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}>Keep</span>
                  ) : (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>Shift</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Your fix options</p>
            <div className="space-y-2">
              <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
                <div className="flex items-start gap-2">
                  <i className="ri-shuffle-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                  <div className="flex-1">
                    <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Auto-stagger loads</p>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      {staggerPlan.length > 0
                        ? `We'll shift ${staggerPlan.map((p) => p.bar.label).join(", ")} by ${staggerPlan.map((p) => `${p.shiftHours > 0 ? "+" : ""}${p.shiftHours}h`).join(", ")} from their current time. Durations stay the same — only start times move.`
                        : "No shiftable loads found — all peak loads run 24/7."}
                    </p>
                    {fixableCount > 0 && (
                      <div className="mt-2 flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: staggerWorked ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))" }}>
                        <i className={`${staggerWorked ? "ri-arrow-down-line" : "ri-alert-line"} text-[10px]`} style={{ color: staggerWorked ? "var(--color-build)" : "var(--color-warning)" }} />
                        <span className="text-[10px] font-bold" style={{ color: staggerWorked ? "var(--color-build)" : "var(--color-warning)" }}>
                          {staggerWorked
                            ? `After stagger: ~${postStaggerPeak.toLocaleString()}W peak — saves ${Math.round(staggerImprovement)}W`
                            : `After stagger: ~${postStaggerPeak.toLocaleString()}W — minimal improvement (loads overlap elsewhere)`}
                        </span>
                      </div>
                    )}
                    {alwaysOnItems.length > 0 && (
                      <p className="text-[10px] mt-1 italic" style={{ color: "var(--color-ink-faint)" }}>
                        Note: {alwaysOnItems.map((b) => b.label).join(", ")} run 24/7 and can&apos;t be staggered.
                      </p>
                    )}
                    {fixableCount === 0 && (
                      <p className="text-[10px] mt-1" style={{ color: "var(--color-warning)" }}>
                        All overlapping loads run 24/7 — they can&apos;t be shifted. Consider option 2 or 3 below.
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="rounded-xl p-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
                <div className="flex items-start gap-2">
                  <i className="ri-drag-move-2-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  <div>
                    <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Manually drag the timeline</p>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Drag any bar in the timeline below to move it to a time that doesn&apos;t overlap with other high-draw loads.</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl p-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
                <div className="flex items-start gap-2">
                  <i className="ri-flashlight-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  <div>
                    <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Upsize your inverter</p>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>A 3000W pure-sine inverter can handle {peakLoad.toLocaleString()}W. The Load Planner planner recommends the right size after you save.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {fixableCount > 0 && (
              <button
                onClick={() => { onApplyStagger(); onClose(); }}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-warning)" }}
              >
                <i className="ri-shuffle-line text-xs" />
                Auto-stagger now
              </button>
            )}
            <button
              onClick={() => { onManualFix(); onClose(); }}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
            >
              <i className="ri-drag-move-2-line text-xs" />
              I&apos;ll drag it manually
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

/* ── Variant Picker Modal ───────────────────────────────────── */
export function VariantPickerModal({
  load,
  currentEdit,
  models,
  onSelect,
  onClose,
}: {
  load: QuickLoad;
  currentEdit?: LoadEdit;
  models?: Array<{ label: string; watts: number; note: string }>;
  onSelect: (watts: number, dutyCycle: number, label: string) => void;
  onClose: () => void;
}) {
  const variants = models ?? LOAD_VARIANTS[load.id];
  if (!variants) return null;

  const currentWatts = currentEdit?.watts ?? load.watts;
  const currentDuty = currentEdit?.dutyCycle ?? load.dutyCycle ?? 1;
  const currentLabel = currentEdit?.variantLabel;

  return (
    <Portal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-sm mx-4 rounded-2xl p-5 max-h-[85vh] overflow-y-auto"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
              <i className={`${load.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Choose a model</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Tap to select — updates wattage &amp; daily Wh</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          <div className="space-y-2">
            {variants.map((v) => {
              const isActive = currentLabel
                ? currentLabel === v.label
                : (Math.abs(v.watts - currentWatts) < 5 && Math.abs(((v as any).dutyCycle ?? 1) - currentDuty) < 0.05);
              const hours = (v as any).hours ?? load.hours ?? 1;
              const duty = (v as any).dutyCycle ?? 1;
              const acOverhead = load.isAc ? getAcOverhead() : 1;
              const dailyWh = v.watts * hours * duty * acOverhead;
              return (
                <button
                  key={v.label}
                  onClick={() => {
                    hapticManager.trigger("buttonPress");
                    onSelect(v.watts, (v as any).dutyCycle ?? 1, v.label);
                    onClose();
                  }}
                  className="w-full flex items-start gap-3 px-3 py-3 rounded-xl border-2 text-left transition-all cursor-pointer hover:opacity-90"
                  style={{
                    background: isActive ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-card))" : "var(--color-surface-muted)",
                    borderColor: isActive ? "var(--color-learn)" : "var(--color-border-light)",
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{v.label}</span>
                      {isActive && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-learn)", color: "#fff" }}>Selected</span>}
                    </div>
                    <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{v.note}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>{v.watts}W</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{Math.round(dailyWh)}Wh/day</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Portal>
  );
}

/* ── Duration Picker Modal ──────────────────────────────────── */
export function DurationPickerModal({
  load,
  currentHours,
  onSelect,
  onClose,
}: {
  load: QuickLoad;
  currentHours: number;
  onSelect: (hours: number) => void;
  onClose: () => void;
}) {
  const [customHours, setCustomHours] = useState<string>("");
  const [customError, setCustomError] = useState<string>("");

  const handleCustomSubmit = () => {
    const parsed = parseFloat(customHours);
    if (isNaN(parsed) || parsed <= 0 || parsed > 24) {
      setCustomError("Enter a value between 0.1 and 24");
      hapticManager.trigger("error");
      return;
    }
    hapticManager.trigger("buttonPress");
    onSelect(parsed);
    onClose();
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-sm mx-4 rounded-2xl p-5 max-h-[85vh] overflow-y-auto"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
              <i className={`${load.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>How long do you run it?</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Tap to select or enter a custom time</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4">
            {DURATION_PRESETS.map((preset) => {
              const isActive = Math.abs(preset.hours - currentHours) < 0.01;
              const dailyWh = Math.round(load.watts * preset.hours * (load.dutyCycle ?? 1));
              return (
                <button
                  key={preset.label}
                  onClick={() => {
                    hapticManager.trigger("buttonPress");
                    onSelect(preset.hours);
                    onClose();
                  }}
                  className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-xl border-2 text-left transition-all cursor-pointer hover:opacity-90"
                  style={{
                    background: isActive ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-card))" : "var(--color-surface-muted)",
                    borderColor: isActive ? "var(--color-learn)" : "var(--color-border-light)",
                  }}
                >
                  <span className="text-xs font-bold" style={{ color: isActive ? "var(--color-learn)" : "var(--color-ink)" }}>{preset.label}</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{dailyWh}Wh/day</span>
                </button>
              );
            })}
          </div>

          <div className="pt-3" style={{ borderTop: "1px solid var(--color-border-light)" }}>
            <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-faint)" }}>Or enter a custom time:</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0.1}
                max={24}
                step={0.1}
                value={customHours}
                onChange={(e) => { setCustomHours(e.target.value); setCustomError(""); }}
                placeholder="e.g. 3.5"
                className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
                style={{ background: "var(--color-surface-muted)", border: `1.5px solid ${customError ? "var(--color-warning)" : "var(--color-border)"}`, color: "var(--color-ink)", fontSize: "13px" }}
                onKeyDown={(e) => e.key === "Enter" && handleCustomSubmit()}
              />
              <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>hours/day</span>
              <button
                onClick={handleCustomSubmit}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer transition-all hover:opacity-90 whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                Set
              </button>
            </div>
            {customError && (
              <p className="text-[10px] mt-1" style={{ color: "var(--color-warning)" }}>{customError}</p>
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}

/* ── Segment Edit Modal (double-click to set precise times) ─────── */
export function SegmentEditModal({
  barLabel,
  segment,
  segmentIndex,
  loadId,
  onSave,
  onClose,
  onLabelChange,
}: {
  barLabel: string;
  segment: { startHour: number; endHour: number };
  segmentIndex: number;
  loadId?: string;
  onSave: (updated: { startHour: number; endHour: number }) => void;
  onClose: () => void;
  onLabelChange?: (newLabel: string) => void;
}) {
  const toHHMM = (h: number) => {
    const hrs = Math.floor(h) % 24;
    const mins = Math.round((h % 1) * 60);
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  };
  const fromHHMM = (s: string): number => {
    const [h, m] = s.split(":").map(Number);
    return (h ?? 0) + (m ?? 0) / 60;
  };

  const initialDurHours = (() => {
    const d = segment.endHour < segment.startHour
      ? (24 - segment.startHour) + segment.endHour
      : segment.endHour - segment.startHour;
    return Math.max(0.1, Math.round(d * 10) / 10);
  })();

  const [startVal, setStartVal] = useState(toHHMM(segment.startHour));
  const [durMinutes, setDurMinutes] = useState(Math.round(initialDurHours * 60));
  const [error, setError] = useState("");
  const [editingLabel, setEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState(barLabel);

  const startHour = fromHHMM(startVal);
  const durHours = durMinutes / 60;
  let endHour = startHour + durHours;
  if (endHour >= 24) endHour -= 24;

  const handleSave = () => {
    if (isNaN(startHour)) { setError("Enter a valid start time"); hapticManager.trigger("error"); return; }
    if (durMinutes <= 0) { setError("Duration must be at least 5 minutes"); hapticManager.trigger("error"); return; }
    hapticManager.trigger("buttonPress");
    onSave({ startHour, endHour });
    onClose();
  };

  const fmtMinutes = (m: number) => {
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return rm === 0 ? `${h}h` : `${h}h ${rm}m`;
  };

  // Suppress unused variable warnings
  void loadId;
  void segmentIndex;

  return (
    <Portal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-xs mx-4 rounded-2xl p-5 shadow-xl"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
              <i className="ri-time-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              {editingLabel && onLabelChange ? (
                <input
                  type="text"
                  value={labelDraft}
                  onChange={(e) => setLabelDraft(e.target.value)}
                  onBlur={() => {
                    if (labelDraft.trim()) onLabelChange(labelDraft.trim());
                    setEditingLabel(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      if (labelDraft.trim()) onLabelChange(labelDraft.trim());
                      setEditingLabel(false);
                    }
                    if (e.key === "Escape") { setLabelDraft(barLabel); setEditingLabel(false); }
                  }}
                  className="w-full text-sm font-bold outline-none px-2 py-0.5 rounded-lg"
                  style={{ background: "var(--color-surface-muted)", border: "1.5px solid var(--color-learn)", color: "var(--color-ink)" }}
                  autoFocus
                />
              ) : (
                <div className="flex items-center gap-1.5 group">
                  <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{barLabel}</p>
                  {onLabelChange && (
                    <button
                      onClick={() => setEditingLabel(true)}
                      className="opacity-0 group-hover:opacity-100 w-5 h-5 flex items-center justify-center rounded cursor-pointer transition-opacity flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }}
                    >
                      <i className="ri-pencil-line text-[10px]" />
                    </button>
                  )}
                </div>
              )}
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Set start time and duration</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          <div className="mb-4">
            <label className="text-[10px] font-bold mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Start time</label>
            <input
              type="time"
              value={startVal}
              onChange={(e) => { setStartVal(e.target.value); setError(""); }}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: "var(--color-surface-muted)", border: "1.5px solid var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Duration</label>
              <span className="text-[11px] font-bold tabular-nums" style={{ color: "var(--color-learn)", minWidth: "4rem" }}>{fmtMinutes(durMinutes)}</span>
            </div>
            <input
              type="range"
              min={5}
              max={720}
              step={5}
              value={durMinutes}
              onChange={(e) => { setDurMinutes(Number(e.target.value)); setError(""); }}
              className="w-full cursor-pointer"
              style={{ accentColor: "var(--color-learn)" }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>5m</span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>12h</span>
            </div>
          </div>

          <p className="text-[11px] mb-4 text-center" style={{ color: "var(--color-ink-muted)" }}>
            Ends at <strong style={{ color: "var(--color-ink)" }}>{toHHMM(Math.min(23, endHour))}</strong>
          </p>

          {error && <p className="text-[11px] mb-3 text-center" style={{ color: "var(--color-warning)" }}>{error}</p>}

          <button
            onClick={handleSave}
            className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-check-line" />Set time
          </button>
        </div>
      </div>
    </Portal>
  );
}

/* ── Save Profile Modal ─────────────────────────────────────── */
export function SaveProfileModal({
  rigType,
  selectedLoads,
  loadEdits,
  timeOverrides,
  onClose,
}: {
  rigType: string;
  selectedLoads: Set<string>;
  loadEdits: Record<string, LoadEdit>;
  timeOverrides: Record<string, TimeOverride>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    if (!name.trim()) return;
    const templates = getSavedTemplates();
    const newTemplate: LoadProfileTemplate = {
      id: `tpl-${Date.now()}`,
      name: name.trim(),
      rigType,
      selectedLoads: Array.from(selectedLoads),
      loadEdits,
      timeOverrides,
      savedAt: new Date().toISOString(),
    };
    templates.push(newTemplate);
    localStorage.setItem(LOAD_PROFILE_STORAGE_KEY, JSON.stringify(templates));
    setSaved(true);
    setTimeout(onClose, 1200);
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
        <div className="absolute inset-0 bg-black/40" />
        <div
          className="relative w-full max-w-sm mx-4 rounded-2xl p-5"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
              <i className="ri-bookmark-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Save load profile as template</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{Array.from(selectedLoads).length} loads · reuse on any rig</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          {saved ? (
            <div className="flex items-center gap-2 py-3 px-4 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))" }}>
              <i className="ri-check-line text-sm" style={{ color: "var(--color-learn)" }} />
              <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>Template saved!</p>
            </div>
          ) : (
            <>
              <div className="mb-3">
                <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Template name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Winter van build, Summer RTT..."
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: "var(--color-surface-muted)", border: "1.5px solid var(--color-border)", color: "var(--color-ink)", fontSize: "13px" }}
                  onKeyDown={(e) => e.key === "Enter" && handleSave()}
                  autoFocus
                />
              </div>
              <div className="mb-4 rounded-xl p-2.5" style={{ background: "var(--color-surface-muted)" }}>
                <p className="text-[10px] font-semibold mb-1" style={{ color: "var(--color-ink-muted)" }}>Saves: load selection, custom durations &amp; timeline segments</p>
              </div>
              <button
                onClick={handleSave}
                disabled={!name.trim()}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 hover:opacity-90"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-bookmark-fill text-sm" />
                Save template
              </button>
            </>
          )}
        </div>
      </div>
    </Portal>
  );
}