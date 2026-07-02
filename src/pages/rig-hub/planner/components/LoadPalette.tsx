/**
 * LoadPalette — Left sidebar: AC/DC collapsible groups, show/hide toggles,
 * edit/delete actions, quick-add button.
 */

import { useState, useMemo } from "react";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import BatchAddModal from "./BatchAddModal";
import EditLoadModal from "./EditLoadModal";

interface Props {
  loads: Array<LoadItem & { scheduledStartHour: number; scheduledDurationHours: number }>;
  onToggleVisible: (loadId: string) => void;
  onMove: (loadId: string, newStartHour: number) => void;
  onEditSave: (updated: LoadItem) => void;
  onDelete: (id: string) => void;
  onAddMultiple: (items: LoadItem[]) => void;
  peakDraw: number;
  inverterLimit: number;
  exceedsLimit: boolean;
  setupType: string;
}

const TYPE_COLORS: Record<string, string> = {
  dc: "var(--color-success)",
  ac: "#8b5cf6",
};

const PRIORITY_META: Record<string, { icon: string; color: string; label: string }> = {
  critical: { icon: "ri-shield-check-line", color: "var(--color-success)", label: "Critical" },
  comfort: { icon: "ri-star-line", color: "#8b5cf6", label: "Comfort" },
  flexible: { icon: "ri-drag-move-line", color: "var(--color-ink-faint)", label: "Flexible" },
};

function formatHour(h: number): string {
  const hr = Math.floor(h);
  const min = Math.round((h - hr) * 60);
  const ampm = hr >= 12 ? "PM" : "AM";
  const displayHr = hr % 12 === 0 ? 12 : hr % 12;
  return `${displayHr}:${min.toString().padStart(2, "0")} ${ampm}`;
}

export default function LoadPalette({
  loads,
  onToggleVisible,
  onMove,
  onEditSave,
  onDelete,
  onAddMultiple,
  peakDraw,
  inverterLimit,
  exceedsLimit,
  setupType,
}: Props) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>();
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchType, setBatchType] = useState<"dc" | "ac">("dc");
  const [editLoad, setEditLoad] = useState<(LoadItem & { scheduledStartHour: number; scheduledDurationHours: number }) | null>(null);

  const dcLoads = useMemo(() => loads.filter((l) => l.type === "dc"), [loads]);
  const acLoads = useMemo(() => loads.filter((l) => l.type === "ac"), [loads]);
  const hiddenIds = useMemo(() => new Set(loads.filter((l) => l.enabled === false).map((l) => l.id)), [loads]);

  const totalDailyWh = useMemo(
    () => loads.reduce((s, l) => s + l.watts * l.qty * l.hoursPerDay, 0),
    [loads]
  );

  const existingPresetIds = useMemo(
    () => loads.filter((l) => l.presetId).map((l) => l.presetId!),
    [loads]
  );

  const toggleCollapse = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderGroup = (title: string, type: "dc" | "ac", items: typeof loads) => {
    const color = TYPE_COLORS[type];
    const isCollapsed = collapsed[type] ?? false;

    return (
      <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--color-surface-border)" }}>
        {/* Section header */}
        <button
          onClick={() => toggleCollapse(type)}
          className="w-full flex items-center justify-between px-3 py-2.5 cursor-pointer"
          style={{ background: "var(--color-card)" }}
        >
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink)" }}>
              {title}
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: `${color}12`, color }}>
              {items.length}
            </span>
          </div>
          <i className={`${isCollapsed ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
        </button>

        {/* Items */}
        {!isCollapsed && (
          <div className="px-2 pb-2 pt-1 space-y-1">
            {items.map((load) => {
              const isHidden = hiddenIds.has(load.id);
              const isAlwaysOn = load.scheduledDurationHours >= 20;
              const start = load.scheduledStartHour;
              const end = start + load.scheduledDurationHours;
              const priority = load.priority ?? "flexible";
              const pMeta = PRIORITY_META[priority] ?? PRIORITY_META.flexible;
              const isLoud = (load.category === "Cooking" || load.category === "Climate" || load.category === "Power Tools" || load.category === "Entertainment") && (load.watts * load.qty >= 500);
              const needsSine = load.type === "ac" && ["Electronics", "Entertainment", "Cooking"].includes(load.category) && (load.peakWatts ?? load.watts) > 300;

              return (
                <div
                  key={load.id}
                  className="group flex items-center gap-2 rounded-lg px-2 py-1.5 transition-all"
                  style={{
                    background: isHidden ? "var(--color-surface-alt)" : "var(--color-card)",
                    opacity: isHidden ? 0.5 : 1,
                  }}
                >
                  {/* Show/hide toggle */}
                  <button
                    onClick={() => onToggleVisible(load.id)}
                    className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0 transition-all"
                    style={{
                      background: isHidden ? "transparent" : `${color}18`,
                      border: isHidden ? `1px solid var(--color-surface-border)` : `1px solid ${color}40`,
                    }}
                    title={isHidden ? "Show on timeline" : "Hide from timeline"}
                  >
                    {!isHidden && <i className="ri-eye-line text-[10px]" style={{ color }} />}
                    {isHidden && <i className="ri-eye-off-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />}
                  </button>

                  {/* Icon */}
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                    style={{ background: isHidden ? "var(--color-surface-alt)" : `${color}12` }}
                  >
                    <i className={`${load.icon} text-[10px]`} style={{ color: isHidden ? "var(--color-ink-faint)" : color }} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-[11px] font-semibold truncate" style={{ color: isHidden ? "var(--color-ink-faint)" : "var(--color-ink)" }}>
                        {load.label}
                        {load.qty > 1 && (
                          <span className="text-[10px] font-medium ml-1" style={{ color: "var(--color-ink-faint)" }}>×{load.qty}</span>
                        )}
                      </p>
                      {/* Priority indicator */}
                      <span
                        className="text-[8px] font-bold px-1 py-0.5 rounded"
                        style={{ background: `${pMeta.color}12`, color: pMeta.color }}
                        title={`${pMeta.label} priority`}
                      >
                        <i className={`${pMeta.icon}`} />
                      </span>
                      {/* Warning indicators */}
                      {needsSine && (
                        <span className="text-[8px]" style={{ color: "#eab308" }} title="Verify pure sine inverter">
                          <i className="ri-flashlight-line" />
                        </span>
                      )}
                      {isLoud && (start < 6 || start >= 22) && (
                        <span className="text-[8px]" style={{ color: "#ef4444" }} title="Loud load during quiet hours">
                          <i className="ri-volume-up-line" />
                        </span>
                      )}
                    </div>
                    <p className="text-[9px] truncate" style={{ color: "var(--color-ink-faint)" }}>
                      {load.watts * load.qty}W
                      {isAlwaysOn ? " · Always on" : ` · ${formatHour(start)}–${formatHour(end)}`}
                      {priority !== "flexible" && ` · ${pMeta.label}`}
                    </p>
                  </div>

                  {/* Nudge time quick buttons (visible on hover) */}
                  <div className="hidden group-hover:flex items-center gap-0.5 flex-shrink-0">
                    {!isAlwaysOn && (
                      <>
                        <button
                          onClick={() => onMove(load.id, Math.max(0, load.scheduledStartHour - 0.5))}
                          className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
                          style={{ background: "var(--color-surface-alt)" }}
                          title="Shift 30min earlier"
                        >
                          <i className="ri-arrow-left-s-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                        </button>
                        <button
                          onClick={() => onMove(load.id, Math.min(24, load.scheduledStartHour + 0.5))}
                          className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
                          style={{ background: "var(--color-surface-alt)" }}
                          title="Shift 30min later"
                        >
                          <i className="ri-arrow-right-s-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setEditLoad(load)}
                      className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
                      style={{ background: "var(--color-surface-alt)" }}
                      title="Edit"
                    >
                      <i className="ri-pencil-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                    </button>
                  </div>
                </div>
              );
            })}

            {items.length === 0 && (
              <p className="text-[10px] text-center py-2" style={{ color: "var(--color-ink-faint)" }}>
                No {type.toUpperCase()} loads yet
              </p>
            )}

            {/* Add button */}
            <button
              onClick={() => { setBatchType(type); setBatchOpen(true); }}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
              style={{
                border: `1px dashed ${color}40`,
                color,
                background: `${color}04`,
              }}
            >
              <i className="ri-add-line" />
              Add {type.toUpperCase()} Load
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="p-3 space-y-3">
        {/* Stats */}
        <div className="space-y-2">
          <div
            className="rounded-2xl border p-3"
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
              Daily Total
            </p>
            <p className="text-lg font-extrabold" style={{ color: "var(--color-ink)" }}>
              {totalDailyWh >= 1000 ? `${(totalDailyWh / 1000).toFixed(1)}` : Math.round(totalDailyWh)}
              <span className="text-xs font-bold ml-0.5">{totalDailyWh >= 1000 ? "kWh" : "Wh"}</span>
            </p>
          </div>

          {inverterLimit > 0 && (
            <div
              className="rounded-2xl border p-3"
              style={{
                borderColor: exceedsLimit ? "#ef444440" : "var(--color-surface-border)",
                background: exceedsLimit ? "rgba(239,68,68,0.06)" : "var(--color-surface-alt)",
              }}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Peak Draw
              </p>
              <p className="text-lg font-extrabold" style={{ color: exceedsLimit ? "#ef4444" : "var(--color-ink)" }}>
                {peakDraw.toLocaleString()}
                <span className="text-xs font-bold ml-0.5">W</span>
              </p>
              {exceedsLimit && (
                <p className="text-[10px] font-semibold mt-1" style={{ color: "#ef4444" }}>
                  Exceeds {inverterLimit.toLocaleString()}W limit
                </p>
              )}
            </div>
          )}
        </div>

        {/* Groups */}
        {renderGroup("DC Loads", "dc", dcLoads)}
        {renderGroup("AC Loads", "ac", acLoads)}

        {/* Legend */}
        <div className="border rounded-xl p-2 space-y-1.5" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Priority Legend</p>
          <div className="flex items-center gap-3">
            {Object.entries(PRIORITY_META).map(([key, meta]) => (
              <div key={key} className="flex items-center gap-1">
                <i className={`${meta.icon} text-[9px]`} style={{ color: meta.color }} />
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{meta.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Batch Add */}
      <BatchAddModal
        isOpen={batchOpen}
        onClose={() => setBatchOpen(false)}
        onAddMultiple={(presets) => {
          const items = presets.map((p) => ({
            id: `${p.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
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
            scheduledStartHour: p.hoursPerDay >= 20 ? 0 : 6,
            scheduledDurationHours: p.hoursPerDay >= 20 ? 24 : Math.min(p.hoursPerDay, 4),
          }));
          onAddMultiple(items);
        }}
        setupType={setupType}
        existingPresetIds={existingPresetIds}
        initialType={batchType}
      />

      {/* Edit */}
      {editLoad && (
        <EditLoadModal
          load={editLoad}
          isOpen={true}
          onClose={() => setEditLoad(null)}
          onSave={(updated) => {
            onEditSave(updated);
            setEditLoad(null);
          }}
          onDelete={(id) => {
            onDelete(id);
            setEditLoad(null);
          }}
        />
      )}
    </>
  );
}