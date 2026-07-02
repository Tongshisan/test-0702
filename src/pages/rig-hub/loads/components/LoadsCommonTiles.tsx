import { useState } from "react";
import type { LoadPreset, LoadItem } from "@/pages/rig-hub/loads/data";
import { AC_LOAD_PRESETS, DC_LOAD_PRESETS, getCommonLoadsForSetup } from "@/pages/rig-hub/loads/data";
import { getLoadImageForPreset } from "@/lib/loadImages";

interface Props {
  setupType: string;
  setupName: string;
  color: string;
  activeTab: "dc" | "ac";
  selectedSeasons: string[];
  existingPresetIds: string[];
  existingLoads: LoadItem[];
  onAddLoads: (items: LoadItem[]) => void;
  onEditLoad?: (updated: LoadItem) => void;
  onRemoveLoad?: (id: string) => void;
}

function presetToLoadItem(p: LoadPreset): LoadItem {
  return {
    id: `${p.id}-tile-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    presetId: p.id,
    label: p.label,
    icon: p.icon,
    watts: p.watts,
    continuousWatts: p.continuousWatts,
    peakWatts: p.peakWatts,
    loadCycle: p.loadCycle,
    hoursPerDay: p.hoursPerDay,
    qty: p.qty,
    type: p.type,
    category: p.category,
    enabled: true,
    notes: p.notes,
    priority: p.priority ?? "flexible",
    usageMode: p.usageMode ?? "continuous",
    cycleCount: p.cycleCount,
    cycleDurationMinutes: p.cycleDurationMinutes,
    concurrentGroup: p.concurrentGroup,
  };
}

function calcWh(item: LoadItem): number {
  const cycle = item.loadCycle ?? 1;
  return item.watts * item.hoursPerDay * item.qty * cycle;
}

function NumStepper({
  value, min, max, step, onChange, label, unit,
}: {
  value: number; min: number; max: number; step: number;
  onChange: (v: number) => void;
  label: string; unit: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] font-medium text-[var(--color-ink-secondary)] w-10">{label}</span>
      <div className="flex items-center gap-1">
        <button
          onClick={(e) => { e.stopPropagation(); onChange(Math.max(min, parseFloat((value - step).toFixed(2)))); }}
          className="w-5 h-5 flex items-center justify-center rounded-md bg-[var(--color-surface)] hover:bg-[var(--color-surface)] text-[var(--color-ink-muted)] transition-all cursor-pointer flex-shrink-0"
        >
          <i className="ri-subtract-line text-[10px]" />
        </button>
        <div className="min-w-[36px] text-center">
          <span className="text-xs font-bold text-[var(--color-ink-primary)]">{value}</span>
          <span className="text-[9px] text-[var(--color-ink-muted)] ml-0.5">{unit}</span>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onChange(Math.min(max, parseFloat((value + step).toFixed(2)))); }}
          className="w-5 h-5 flex items-center justify-center rounded-md bg-[var(--color-surface)] hover:bg-[var(--color-surface)] text-[var(--color-ink-muted)] transition-all cursor-pointer flex-shrink-0"
        >
          <i className="ri-add-line text-[10px]" />
        </button>
      </div>
    </div>
  );
}

export default function LoadsCommonTiles({
  setupType,
  setupName,
  color,
  activeTab,
  selectedSeasons,
  existingPresetIds,
  existingLoads,
  onAddLoads,
  onEditLoad,
  onRemoveLoad,
}: Props) {
  const [addedItems, setAddedItems] = useState<Map<string, LoadItem>>(new Map());
  const [editingId, setEditingId] = useState<string | null>(null);

  // Pre-populate from existing loads that match common presets
  const presetMap = new Map<string, LoadPreset>();
  const allPresets = activeTab === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS;
  allPresets.forEach((p) => presetMap.set(p.id, p));

  // Seed addedItems from existing loads that came from common presets
  const mergedAddedItems = useState(() => {
    const map = new Map(addedItems);
    existingLoads.forEach((load) => {
      if (load.presetId && presetMap.has(load.presetId) && !map.has(load.presetId)) {
        map.set(load.presetId, load);
      }
    });
    return map;
  })[0];

  const common = getCommonLoadsForSetup(setupType, selectedSeasons, activeTab, existingPresetIds);

  if (common.length === 0) return null;

  // Take top 4 most common
  const topFour = common.slice(0, 4);

  const handleAdd = (preset: LoadPreset) => {
    const item = presetToLoadItem(preset);
    onAddLoads([item]);
    setAddedItems((prev) => {
      const next = new Map(prev);
      next.set(preset.id, item);
      return next;
    });
    // Auto-enter edit mode so user knows they can tweak it
    setEditingId(preset.id);
  };

  const handleAddAll = () => {
    const items = topFour
      .filter((p) => !mergedAddedItems.has(p.id))
      .map(presetToLoadItem);
    if (items.length > 0) {
      onAddLoads(items);
      setAddedItems((prev) => {
        const next = new Map(prev);
        items.forEach((item) => {
          if (item.presetId) next.set(item.presetId, item);
        });
        return next;
      });
    }
  };

  const handleEditChange = (presetId: string, field: "watts" | "hoursPerDay" | "qty", value: number) => {
    const existing = mergedAddedItems.get(presetId);
    if (!existing) return;
    const updated = { ...existing, [field]: value };
    setAddedItems((prev) => {
      const next = new Map(prev);
      next.set(presetId, updated);
      return next;
    });
    onEditLoad?.(updated);
  };

  const handleRemove = (presetId: string) => {
    const existing = mergedAddedItems.get(presetId);
    if (existing && onRemoveLoad) {
      onRemoveLoad(existing.id);
    }
    setAddedItems((prev) => {
      const next = new Map(prev);
      next.delete(presetId);
      return next;
    });
    setEditingId(null);
  };

  const totalWh = topFour.reduce((sum, p) => {
    const cycle = p.loadCycle ?? 1;
    return sum + p.watts * p.hoursPerDay * p.qty * cycle;
  }, 0);

  return (
    <div>
      {/* Tile grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {topFour.map((preset) => {
          const isAdded = mergedAddedItems.has(preset.id);
          const isEditing = editingId === preset.id;
          const item = mergedAddedItems.get(preset.id);
          const displayWatts = item?.watts ?? preset.watts;
          const displayHours = item?.hoursPerDay ?? preset.hoursPerDay;
          const displayQty = item?.qty ?? preset.qty;
          const wh = calcWh({ watts: displayWatts, hoursPerDay: displayHours, qty: displayQty, loadCycle: preset.loadCycle ?? 1 } as LoadItem);
          const imgUrl = getLoadImageForPreset(preset.id, preset.category, preset.label);

          return (
            <div
              key={preset.id}
              className={`relative flex flex-col gap-2 rounded-xl border-2 transition-all duration-200 overflow-hidden ${
                isAdded
                  ? "bg-[var(--color-card)] border-[var(--color-surface-border)]"
                  : "bg-[var(--color-card)] border-[var(--color-surface-border)] hover:border-[var(--color-surface-border)] hover:shadow-sm cursor-pointer"
              } ${isEditing ? "ring-2 ring-offset-1" : ""}`}
              style={isEditing ? { ringColor: color, borderColor: color } : {}}
              onClick={() => {
                if (!isAdded) {
                  handleAdd(preset);
                } else if (!isEditing) {
                  setEditingId(preset.id);
                }
              }}
            >
              {/* Added check badge */}
              {isAdded && !isEditing && (
                <div className="absolute top-2 right-2 w-5 h-5 flex items-center justify-center rounded-full bg-[var(--color-success)] shadow-sm z-10">
                  <i className="ri-check-line text-white text-[10px]" />
                </div>
              )}

              {/* Image hero — shown when available */}
              {imgUrl && !isEditing && (
                <div className="w-full h-20 overflow-hidden flex-shrink-0">
                  <img
                    src={imgUrl}
                    alt={preset.label}
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                    draggable={false}
                  />
                </div>
              )}

              <div className="flex flex-col gap-2 p-3.5">
                {/* Icon + Name (icon only shown if no image) */}
                <div className="flex items-center gap-2">
                  {!imgUrl && (
                    <div
                      className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ backgroundColor: `${color}12` }}
                    >
                      <i className={`${preset.icon} text-xs`} style={{ color }} />
                    </div>
                  )}
                  <p className="text-xs font-semibold text-[var(--color-ink-primary)] flex-1 min-w-0 leading-tight">
                    {preset.label}
                  </p>
                </div>

                {/* Edit mode — compact steppers */}
                {isEditing && item ? (
                  <div className="flex flex-col gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                    <NumStepper
                      label="Watts"
                      value={item.watts}
                      min={1}
                      max={20000}
                      step={item.watts >= 1000 ? 100 : item.watts >= 100 ? 50 : 5}
                      onChange={(v) => handleEditChange(preset.id, "watts", v)}
                      unit="W"
                    />
                    <NumStepper
                      label="Hours"
                      value={parseFloat(item.hoursPerDay.toFixed(2))}
                      min={0}
                      max={24}
                      step={0.25}
                      onChange={(v) => handleEditChange(preset.id, "hoursPerDay", v)}
                      unit="h"
                    />
                    <NumStepper
                      label="Qty"
                      value={item.qty}
                      min={1}
                      max={50}
                      step={1}
                      onChange={(v) => handleEditChange(preset.id, "qty", v)}
                      unit=""
                    />
                    <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'var(--color-surface-muted)' }}>
                      <span className="text-[10px] text-[var(--color-ink-muted)]">Daily</span>
                      <span className="text-xs font-bold" style={{ color }}>
                        {wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => setEditingId(null)}
                        className="flex-1 py-1.5 rounded-lg text-[10px] font-bold text-white transition-all cursor-pointer"
                        style={{ backgroundColor: color }}
                      >
                        Done
                      </button>
                      <button
                        onClick={() => handleRemove(preset.id)}
                        className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] transition-all cursor-pointer border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"
                      >
                        <i className="ri-delete-bin-line" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-[var(--color-ink-secondary)]">{displayWatts}W</span>
                      <span className="text-[10px] text-[var(--color-ink-muted)]">·</span>
                      <span className="text-[10px] text-[var(--color-ink-secondary)]">{displayHours}h</span>
                      {displayQty > 1 && (
                        <>
                          <span className="text-[10px] text-[var(--color-ink-muted)]">·</span>
                          <span className="text-[10px] text-[var(--color-ink-secondary)]">x{displayQty}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[10px] font-bold" style={{ color }}>
                      {wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`}/day
                    </p>
                    {!isAdded ? (
                      <div className="mt-auto w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-semibold transition-all"
                        style={{ backgroundColor: `${color}10`, color }}
                      >
                        <i className="ri-add-line text-[10px]" />
                        Add
                      </div>
                    ) : (
                      <div className="mt-auto w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-semibold bg-[var(--color-surface)] text-[var(--color-ink-secondary)] hover:bg-[#e8e3da] transition-all cursor-pointer">
                        <i className="ri-pencil-line text-[10px]" />
                        Tap to edit
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
