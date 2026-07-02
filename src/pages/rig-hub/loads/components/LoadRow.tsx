import { useState } from "react";
import { LoadItem, LoadPriority, UsageMode, FuelMode } from "@/pages/rig-hub/loads/data";
import PriorityBadge from "@/pages/rig-hub/loads/components/PriorityBadge";
import LoadSpecEditor from "@/pages/rig-hub/loads/components/LoadSpecEditor";
import { getLoadImageForPreset } from "@/lib/loadImages";

interface Props {
  load: LoadItem;
  color: string;
  voltage?: number;
  onChange: (updated: LoadItem) => void;
  onRemove: () => void;
}

function NumInput({
  value, min, max, step, onChange,
}: {
  value: number; min: number; max: number; step: number; onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => onChange(Math.max(min, parseFloat((value - step).toFixed(2))))}
        className="min-w-[44px] min-h-[44px] md:w-6 md:h-6 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-md bg-surface-muted hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
      >
        <i className="ri-subtract-line text-xs" />
      </button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
        className="w-14 bg-surface-subtle border border-surface-border rounded-lg px-1.5 py-1 text-xs text-ink text-center focus:outline-none focus:border-primary/40 transition-colors"
      />
      <button
        onClick={() => onChange(Math.min(max, parseFloat((value + step).toFixed(2))))}
        className="min-w-[44px] min-h-[44px] md:w-6 md:h-6 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-md bg-surface-muted hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
      >
        <i className="ri-add-line text-xs" />
      </button>
    </div>
  );
}

function hoursToHM(h: number): { hours: number; minutes: number } {
  const totalMins = Math.round(h * 60);
  return { hours: Math.floor(totalMins / 60), minutes: totalMins % 60 };
}

function hmToHours(hours: number, minutes: number): number {
  return parseFloat(((hours * 60 + minutes) / 60).toFixed(4));
}

interface HMInputProps {
  hoursPerDay: number;
  onChange: (v: number) => void;
}

function HMInput({ hoursPerDay, onChange }: HMInputProps) {
  const { hours, minutes } = hoursToHM(hoursPerDay);

  const setHours = (h: number) => {
    const clamped = Math.max(0, Math.min(24, h));
    const newVal = hmToHours(clamped, clamped === 24 ? 0 : minutes);
    onChange(Math.min(24, newVal));
  };

  const setMinutes = (m: number) => {
    const clamped = Math.max(0, Math.min(59, m));
    onChange(hmToHours(hours, clamped));
  };

  return (
    <div className="flex items-center gap-1 min-w-[180px]">
      <button
        onClick={() => setHours(Math.max(0, hours - 1))}
        className="min-w-[44px] min-h-[44px] md:w-6 md:h-6 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-md bg-surface-muted hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
      >
        <i className="ri-subtract-line text-xs" />
      </button>
      <div className="flex items-center gap-0.5">
        <input
          type="number"
          value={hours}
          min={0}
          max={24}
          onChange={(e) => setHours(parseInt(e.target.value) || 0)}
          className="w-10 bg-surface-subtle border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-primary/40 transition-colors"
        />
        <span className="text-[10px] text-ink-faint">h</span>
        <input
          type="number"
          value={minutes}
          min={0}
          max={59}
          onChange={(e) => setMinutes(parseInt(e.target.value) || 0)}
          className="w-10 bg-surface-subtle border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-primary/40 transition-colors"
        />
        <span className="text-[10px] text-ink-faint">m</span>
      </div>
      <button
        onClick={() => {
          const totalMins = hours * 60 + minutes + 15;
          const newH = Math.floor(totalMins / 60);
          const newM = totalMins % 60;
          if (newH <= 24) onChange(hmToHours(Math.min(24, newH), newH === 24 ? 0 : newM));
        }}
        className="min-w-[44px] min-h-[44px] md:w-6 md:h-6 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-md bg-surface-muted hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
      >
        <i className="ri-add-line text-xs" />
      </button>
    </div>
  );
}

const PRIORITY_OPTIONS: { value: LoadPriority; label: string; desc: string }[] = [
  { value: "critical", label: "Critical", desc: "Always on — never shed" },
  { value: "flexible", label: "Flexible", desc: "Adjust based on weather & SOC" },
  { value: "opportunistic", label: "Opportunistic", desc: "Run when surplus available" },
];

function FuelModePicker({
  modes,
  selectedIndex,
  onChange,
  color,
}: {
  modes: FuelMode[];
  selectedIndex: number;
  onChange: (index: number) => void;
  color: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = modes[selectedIndex] ?? modes[0];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
        style={{
          borderColor: `${color}40`,
          background: `${color}08`,
          color: color,
        }}
        title="Change fuel mode"
      >
        <i className={`${selected.fuel === "gas" ? "ri-fire-line" : selected.fuel === "mixed" ? "ri-exchange-line" : "ri-plug-line"} text-[10px]`} />
        {selected.label}
        <i className="ri-arrow-down-s-line text-[10px]" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-surface-border rounded-xl shadow-xl overflow-hidden w-56">
            {modes.map((mode, idx) => (
              <button
                key={idx}
                onClick={() => { onChange(idx); setOpen(false); }}
                className="w-full text-left px-3 py-2 flex items-start gap-2 hover:bg-surface-subtle transition-colors cursor-pointer"
              >
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${color}10` }}>
                  <i className={`${mode.fuel === "gas" ? "ri-fire-line" : mode.fuel === "mixed" ? "ri-exchange-line" : "ri-plug-line"} text-[10px]`} style={{ color }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-ink">{mode.label}</p>
                  <p className="text-[10px] text-ink-faint">
                    {mode.watts}W &middot; {Math.round(mode.dutyCycle * 100)}% duty
                    {mode.fuel === "gas" ? " &middot; LPG" : mode.fuel === "electric_ac" ? " &middot; 240V" : mode.fuel === "electric_dc" ? " &middot; 12V" : ""}
                  </p>
                </div>
                {selectedIndex === idx && <i className="ri-check-line text-ink-faint text-xs ml-auto mt-1 flex-shrink-0" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function LoadRow({ load, color, voltage = 12, onChange, onRemove }: Props) {
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesValue, setNotesValue] = useState(load.notes ?? "");
  const [showPriorityPicker, setShowPriorityPicker] = useState(false);
  const [showSpecEditor, setShowSpecEditor] = useState(false);

  const priority = load.priority ?? "flexible";
  const usageMode = load.usageMode ?? "continuous";
  const isCyclic = usageMode === "cyclic";

  // Fuel mode handling
  const hasFuelModes = (load.fuelModes?.length ?? 0) > 0;
  const activeFuelIndex = load.selectedFuelIndex ?? load.defaultFuelIndex ?? 0;
  const activeFuel = hasFuelModes ? load.fuelModes?.[activeFuelIndex] : null;

  // Effective watts from fuel mode override if present
  const effectiveWatts = activeFuel ? activeFuel.watts : load.watts;
  const effectiveDutyCycle = activeFuel ? activeFuel.dutyCycle : (load.loadCycle ?? 1);

  // Effective daily Wh calculation — respects fuel mode
  let dailyWh = 0;
  if (load.enabled) {
    if (isCyclic && load.cycleCount && load.cycleDurationMinutes) {
      const hoursPerDay = (load.cycleCount * load.cycleDurationMinutes) / 60;
      dailyWh = effectiveWatts * hoursPerDay * load.qty * effectiveDutyCycle;
    } else {
      dailyWh = effectiveWatts * load.hoursPerDay * load.qty * effectiveDutyCycle;
    }
  }

  const hasPeak = load.peakWatts && load.peakWatts > load.watts;
  const hasCycle = load.loadCycle !== undefined && load.loadCycle < 1;
  const hasContinuous = load.continuousWatts && load.continuousWatts !== load.watts;
  const isDC = load.type === "dc";
  const amps = isDC && voltage > 0 ? (effectiveWatts / voltage) : null;

  // Image lookup
  const imageUrl = getLoadImageForPreset(load.presetId, load.category, load.label);

  // Start-up surge warning: peak is >2× running watts
  const surgeRatio = load.peakWatts && load.watts > 0 ? load.peakWatts / load.watts : 1;
  const hasHighSurge = surgeRatio > 2;

  const commitNotes = () => {
    setEditingNotes(false);
    onChange({ ...load, notes: notesValue.trim() || undefined });
  };

  const handleUsageModeToggle = () => {
    const newMode: UsageMode = isCyclic ? "continuous" : "cyclic";
    if (newMode === "cyclic") {
      // Convert hoursPerDay to cycleCount × cycleDurationMinutes
      const totalMins = Math.round(load.hoursPerDay * 60);
      const cycleCount = Math.max(1, Math.round(totalMins / 5));
      const cycleDurationMinutes = Math.max(1, Math.round(totalMins / cycleCount));
      onChange({ ...load, usageMode: newMode, cycleCount, cycleDurationMinutes });
    } else {
      // Convert cyclic back to hoursPerDay
      const hoursPerDay = load.cycleCount && load.cycleDurationMinutes
        ? parseFloat(((load.cycleCount * load.cycleDurationMinutes) / 60).toFixed(4))
        : load.hoursPerDay;
      onChange({ ...load, usageMode: newMode, hoursPerDay });
    }
  };

  const handleFuelChange = (newIndex: number) => {
    const newFuel = load.fuelModes?.[newIndex];
    if (!newFuel) return;
    onChange({
      ...load,
      selectedFuelIndex: newIndex,
      watts: newFuel.watts,
      loadCycle: newFuel.dutyCycle,
    });
  };

  return (
    <div
      className={`border rounded-xl px-3 py-3 flex flex-col gap-2 transition-all ${
        load.enabled
          ? "bg-card border-surface-border"
          : "bg-surface-subtle border-surface-border opacity-50"
      }`}
    >
      {/* Spec editor modal */}
      {showSpecEditor && (
        <LoadSpecEditor
          load={load}
          color={color}
          onSave={(updated) => { onChange(updated); setShowSpecEditor(false); }}
          onClose={() => setShowSpecEditor(false)}
        />
      )}
      {/* Main row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        {/* Top row — name + quick actions, always visible */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0 w-full">
          {/* Checkbox */}
          <button
            onClick={() => onChange({ ...load, enabled: !load.enabled })}
            className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all cursor-pointer"
            style={load.enabled
              ? { backgroundColor: color, borderColor: color }
              : { backgroundColor: "transparent", borderColor: "var(--color-border)" }
            }
          >
            {load.enabled && <i className="ri-check-line text-white text-[10px]" />}
          </button>

          {/* Thumbnail */}
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 overflow-hidden cursor-pointer"
            style={!imageUrl ? { backgroundColor: load.enabled ? `${color}15` : "var(--color-surface-muted)" } : {}}
            onDoubleClick={() => setShowSpecEditor(true)}
            title="Double-click to edit appliance specs"
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={load.label}
                className="w-full h-full object-cover object-center"
                loading="lazy"
                draggable={false}
              />
            ) : (
              <i className={`${load.icon} text-sm`} style={{ color: load.enabled ? color : "var(--color-ink-faint)" }} />
            )}
          </div>

          {/* Name + badges */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p
                className={`text-sm font-semibold truncate cursor-pointer hover:underline ${load.enabled ? "text-ink" : "text-ink-faint"}`}
                onDoubleClick={() => setShowSpecEditor(true)}
                title="Double-click to edit appliance specs"
              >{load.label}</p>
              {/* Fuel mode picker */}
              {hasFuelModes && load.enabled && (
                <div className="hidden sm:block">
                  <FuelModePicker
                    modes={load.fuelModes!}
                    selectedIndex={activeFuelIndex}
                    onChange={handleFuelChange}
                    color={color}
                  />
                </div>
              )}
              {/* Priority badge */}
              <div className="relative hidden sm:block">
                <button
                  onClick={() => setShowPriorityPicker((v) => !v)}
                  className="cursor-pointer transition-opacity hover:opacity-80"
                  title="Change priority"
                >
                  <PriorityBadge priority={priority} size="xs" />
                </button>
                {showPriorityPicker && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowPriorityPicker(false)} />
                    <div className="absolute top-full left-0 mt-1 z-50 bg-card border border-surface-border rounded-xl shadow-xl overflow-hidden w-52">
                      {PRIORITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => { onChange({ ...load, priority: opt.value }); setShowPriorityPicker(false); }}
                          className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-surface-subtle transition-colors cursor-pointer"
                        >
                          <PriorityBadge priority={opt.value} size="xs" showLabel={false} />
                          <div>
                            <p className="text-xs font-semibold text-ink">{opt.label}</p>
                            <p className="text-[10px] text-ink-muted">{opt.desc}</p>
                          </div>
                          {priority === opt.value && <i className="ri-check-line text-ink-faint text-xs ml-auto mt-0.5" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              {/* Usage mode badge */}
              <button
                onClick={handleUsageModeToggle}
                className={`hidden sm:inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold cursor-pointer transition-all ${
                  isCyclic
                    ? "bg-[var(--color-info)]/8 text-[var(--color-info)] hover:bg-[var(--color-info)]/15 border border-[var(--color-info)]/20"
                    : "bg-surface-muted text-ink-faint hover:bg-surface-muted hover:text-ink-muted"
                }`}
                title={isCyclic ? "Switch to continuous mode" : "Switch to cyclic mode"}
              >
                <i className={`${isCyclic ? "ri-repeat-line" : "ri-time-line"} text-[9px]`} />
                {isCyclic ? "Cyclic" : "Continuous"}
              </button>
            </div>
            <p className="text-[10px] text-ink-faint mt-0.5 hidden sm:block">
              {load.category}
              {hasContinuous && ` · Cont. ${load.continuousWatts}W`}
              {hasPeak && ` · Peak ${load.peakWatts}W`}
              {load.concurrentGroup && ` · ${load.concurrentGroup}`}
              {activeFuel && ` · ${activeFuel.label}`}
            </p>
            {(load.customBrand || load.customModel) && (
              <p className="text-[9px] text-ink-faint mt-0.5 items-center gap-1 hidden sm:flex">
                <i className="ri-building-line text-[9px]" />
                {[load.customBrand, load.customModel].filter(Boolean).join(" ")}
              </p>
            )}
          </div>

          {/* Mobile inline: Daily Wh + actions */}
          <div className="flex items-center gap-0.5 sm:hidden flex-shrink-0">
            <span className="text-sm font-bold" style={{ color: load.enabled ? color : "#a0b0a4" }}>
              {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(2)}kWh` : `${Math.round(dailyWh)}Wh`}
            </span>
            <button
              onClick={() => setShowSpecEditor(true)}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer text-ink-faint hover:text-ink-muted hover:bg-surface-muted"
              title="Edit appliance specs"
            >
              <i className="ri-settings-3-line text-sm" />
            </button>
            <button
              onClick={onRemove}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] text-ink-faint hover:text-[var(--color-danger)] transition-all cursor-pointer flex-shrink-0"
            >
              <i className="ri-delete-bin-line text-sm" />
            </button>
          </div>
        </div>

        {/* Mobile controls grid */}
        <div className="grid grid-cols-3 gap-2 w-full sm:hidden">
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] text-ink-faint uppercase">Watts{amps !== null ? " / A" : ""}</span>
            <div className="flex items-center gap-1">
              <NumInput
                value={effectiveWatts}
                min={1}
                max={20000}
                step={effectiveWatts >= 1000 ? 100 : effectiveWatts >= 100 ? 50 : 5}
                onChange={(v) => {
                  if (hasFuelModes) {
                    onChange({ ...load, selectedFuelIndex: undefined, watts: v });
                  } else {
                    onChange({ ...load, watts: v });
                  }
                }}
              />
              {amps !== null && (
                <span className="text-[10px] font-semibold text-ink-muted whitespace-nowrap">
                  {amps >= 10 ? amps.toFixed(1) : amps.toFixed(2)}A
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] text-ink-faint uppercase">{isCyclic ? "Cycles" : "Duration"}</span>
            {isCyclic ? (
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  value={load.cycleCount ?? 1}
                  min={1}
                  max={50}
                  onChange={(e) => onChange({ ...load, cycleCount: Math.max(1, parseInt(e.target.value) || 1) })}
                  className="w-10 bg-surface-subtle border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[var(--color-info)]/40 transition-colors"
                />
                <span className="text-[9px] text-ink-faint">×</span>
                <input
                  type="number"
                  value={load.cycleDurationMinutes ?? 5}
                  min={1}
                  max={120}
                  onChange={(e) => onChange({ ...load, cycleDurationMinutes: Math.max(1, parseInt(e.target.value) || 1) })}
                  className="w-10 bg-surface-subtle border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[var(--color-info)]/40 transition-colors"
                />
                <span className="text-[9px] text-ink-faint">m</span>
              </div>
            ) : (
              <HMInput
                hoursPerDay={load.hoursPerDay}
                onChange={(v) => onChange({ ...load, hoursPerDay: v })}
              />
            )}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] text-ink-faint uppercase">Qty</span>
            <NumInput value={load.qty} min={1} max={50} step={1} onChange={(v) => onChange({ ...load, qty: v })} />
          </div>
        </div>

        {/* Desktop controls */}
        <div className="hidden sm:flex flex-wrap items-center gap-3">
          {/* Watts + Amps (DC only) */}
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] text-ink-faint uppercase tracking-wider">
              Watts{amps !== null ? " / Amps" : ""}
            </span>
            <div className="flex items-center gap-1.5">
              <NumInput
                value={effectiveWatts}
                min={1}
                max={20000}
                step={effectiveWatts >= 1000 ? 100 : effectiveWatts >= 100 ? 50 : 5}
                onChange={(v) => {
                  if (hasFuelModes) {
                    // User manually overriding — clear fuel mode selection
                    onChange({ ...load, selectedFuelIndex: undefined, watts: v });
                  } else {
                    onChange({ ...load, watts: v });
                  }
                }}
              />
              {amps !== null && (
                <span className="text-xs font-semibold text-ink-muted whitespace-nowrap">
                  {amps >= 10 ? amps.toFixed(1) : amps.toFixed(2)}A
                </span>
              )}
            </div>
          </div>

          {/* Duration — continuous or cyclic */}
          {isCyclic ? (
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] text-ink-faint uppercase tracking-wider">Uses/Day &times; Mins</span>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={load.cycleCount ?? 1}
                    min={1}
                    max={50}
                    onChange={(e) => onChange({ ...load, cycleCount: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-10 bg-surface-subtle border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[var(--color-info)]/40 transition-colors"
                  />
                  <span className="text-[10px] text-ink-faint">&times;</span>
                  <input
                    type="number"
                    value={load.cycleDurationMinutes ?? 5}
                    min={1}
                    max={120}
                    onChange={(e) => onChange({ ...load, cycleDurationMinutes: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-10 bg-surface-subtle border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[var(--color-info)]/40 transition-colors"
                  />
                  <span className="text-[10px] text-ink-faint">min</span>
                </div>
              </div>
              <span className="text-[9px] text-[var(--color-info)]">
                = {((( load.cycleCount ?? 1) * (load.cycleDurationMinutes ?? 5)) / 60).toFixed(2)}h/day
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] text-ink-faint uppercase tracking-wider">Duration/Day</span>
              <HMInput
                hoursPerDay={load.hoursPerDay}
                onChange={(v) => onChange({ ...load, hoursPerDay: v })}
              />
            </div>
          )}

          {/* Qty */}
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] text-ink-faint uppercase tracking-wider">Qty</span>
            <NumInput value={load.qty} min={1} max={50} step={1} onChange={(v) => onChange({ ...load, qty: v })} />
          </div>

          {/* Daily Wh */}
          <div className="flex flex-col items-center gap-1 min-w-[64px]">
            <span className="text-[10px] text-ink-faint uppercase tracking-wider">Daily</span>
            <span className="text-sm font-bold" style={{ color: load.enabled ? color : "var(--color-ink-faint)" }}>
              {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(2)}kWh` : `${Math.round(dailyWh)}Wh`}
            </span>
          </div>

          {/* Note toggle + Remove */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowSpecEditor(true)}
              className="min-w-[44px] min-h-[44px] md:w-7 md:h-7 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-lg transition-all cursor-pointer text-ink-faint hover:text-ink-muted hover:bg-surface-muted"
              title="Edit appliance specs (brand, model, power)"
            >
              <i className="ri-settings-3-line text-sm" />
            </button>
            <button
              onClick={() => { setEditingNotes((v) => !v); setNotesValue(load.notes ?? ""); }}
              className={`min-w-[44px] min-h-[44px] md:w-7 md:h-7 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-lg transition-all cursor-pointer ${
                load.notes
                  ? "text-[var(--color-warning)] hover:text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]"
                  : "text-ink-faint hover:text-ink-muted hover:bg-surface-muted"
              }`}
              title={load.notes ? "Edit note" : "Add note"}
            >
              <i className="ri-sticky-note-line text-sm" />
            </button>
            <button
              onClick={onRemove}
              className="min-w-[44px] min-h-[44px] md:w-7 md:h-7 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-lg hover:bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] text-ink-faint hover:text-[var(--color-danger)] transition-all cursor-pointer flex-shrink-0"
            >
              <i className="ri-delete-bin-line text-sm" />
            </button>
          </div>
        </div>
      </div>

      {/* Start-up surge warning */}
      {hasHighSurge && load.enabled && (
        <div className="flex items-start gap-2 pl-8 ml-0.5 pt-1 border-t border-surface-border">
          <div className="w-3 h-3 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-flashlight-line text-[var(--color-warning)] text-xs" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-semibold text-[var(--color-warning)]">
              High start-up surge: {load.peakWatts}W peak ({surgeRatio.toFixed(1)}&times; running watts)
            </p>
            <p className="text-[10px] text-ink-faint mt-0.5">
              {load.concurrentGroup === "cooking"
                ? "Ensure your inverter has surge capacity for this + other cooking loads."
                : load.concurrentGroup === "climate"
                  ? "Compressor start-up can trip smaller inverters. Size for peak, not average."
                  : "Size your inverter and fuse for peak watts, not running watts."}
            </p>
          </div>
        </div>
      )}

      {/* Duty cycle editor — only for loads that have a loadCycle */}
      {hasCycle && load.enabled && (
        <div className="flex items-center gap-3 pl-8 ml-0.5 pt-1 border-t border-surface-border">
          <div className="w-3 h-3 flex items-center justify-center flex-shrink-0">
            <i className="ri-timer-line text-ink-faint text-xs" />
          </div>
          <span className="text-[10px] text-ink-muted whitespace-nowrap">Duty cycle:</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                const current = Math.round((load.loadCycle ?? 0.5) * 100);
                const next = Math.max(5, current - 5);
                onChange({ ...load, loadCycle: next / 100 });
              }}
              className="min-w-[44px] min-h-[44px] md:w-5 md:h-5 md:min-w-0 md:min-h-0 flex items-center justify-center rounded bg-surface-muted hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
            >
              <i className="ri-subtract-line text-[10px]" />
            </button>
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={Math.round((load.loadCycle ?? 0.5) * 100)}
                min={5}
                max={100}
                step={5}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  if (!isNaN(v)) onChange({ ...load, loadCycle: Math.min(100, Math.max(5, v)) / 100 });
                }}
                className="w-12 bg-surface-subtle border border-surface-border rounded px-1 py-0.5 text-xs text-ink text-center focus:outline-none focus:border-primary/40"
              />
              <span className="text-[10px] text-ink-faint">%</span>
            </div>
            <button
              onClick={() => {
                const current = Math.round((load.loadCycle ?? 0.5) * 100);
                const next = Math.min(100, current + 5);
                onChange({ ...load, loadCycle: next / 100 });
              }}
              className="min-w-[44px] min-h-[44px] md:w-5 md:h-5 md:min-w-0 md:min-h-0 flex items-center justify-center rounded bg-surface-muted hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
            >
              <i className="ri-add-line text-[10px]" />
            </button>
          </div>
          <span className="text-[10px] text-ink-faint">
            compressor runs {Math.round((load.loadCycle ?? 0.5) * 100)}% of the time
          </span>
        </div>
      )}

      {/* Notes — inline editor */}
      {editingNotes ? (
        <div className="flex items-center gap-2 pl-8 ml-0.5 pt-1 border-t border-surface-border">
          <div className="w-3 h-3 flex items-center justify-center flex-shrink-0">
            <i className="ri-sticky-note-line text-[var(--color-warning)] text-xs" />
          </div>
          <input
            autoFocus
            type="text"
            value={notesValue}
            onChange={(e) => setNotesValue(e.target.value)}
            onBlur={commitNotes}
            onKeyDown={(e) => { if (e.key === "Enter") commitNotes(); if (e.key === "Escape") { setEditingNotes(false); setNotesValue(load.notes ?? ""); } }}
            placeholder="e.g. only in summer, bedroom fridge…"
            maxLength={120}
            className="flex-1 bg-surface-subtle border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] rounded-lg px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--color-warning)] transition-colors" placeholder="e.g. only in summer, bedroom fridge…"
          />
          <button
            onMouseDown={(e) => { e.preventDefault(); commitNotes(); }}
            className="min-w-[44px] min-h-[44px] md:w-6 md:h-6 md:min-w-0 md:min-h-0 flex items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] transition-all cursor-pointer flex-shrink-0"
          >
            <i className="ri-check-line text-xs" />
          </button>
        </div>
      ) : load.notes ? (
        <div
          className="flex items-start gap-2 pl-8 ml-0.5 cursor-pointer group"
          onClick={() => { setEditingNotes(true); setNotesValue(load.notes ?? ""); }}
        >
          <div className="w-3 h-3 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-sticky-note-line text-[var(--color-warning)] text-xs" />
          </div>
          <p className="text-[10px] text-ink-muted leading-relaxed group-hover:text-ink transition-colors">{load.notes}</p>
          <i className="ri-pencil-line text-[9px] text-ink-faint group-hover:text-ink-muted transition-colors mt-0.5 flex-shrink-0" />
        </div>
      ) : null}
    </div>
  );
}

export { hoursToHM, hmToHours };