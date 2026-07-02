/**
 * DraggableHourlyGrid
 *
 * Enhanced 24-hour load plan with draggable time blocks.
 * Uses @dnd-kit/core for proper touch, mouse, and keyboard support.
 * Users can drag any load block to a different time slot,
 * and the schedule is persisted per-load.
 */

import { useState, useMemo, useCallback, useRef } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
  type DragMoveEvent,
} from "@dnd-kit/core";
import {
  LoadItem,
  Season,
  SEASON_LABELS,
  SEASON_ICONS,
  SEASON_COLORS,
  SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import PriorityBadge from "@/pages/rig-hub/loads/components/PriorityBadge";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => i * 0.5);
const SNAP_INTERVAL = 0.5;

interface TimeBlock {
  loadId: string;
  blockIndex: number;
  startHour: number;
  durationHours: number;
  watts: number;
  peakWatts: number;
  label: string;
  color: string;
  priority: string;
  concurrentGroup?: string;
}

interface Props {
  profile: SavedLoadProfile;
  color: string;
  currentSeason: Season;
  seasonalOverrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>;
  onUpdateLoadSchedule: (loadId: string, newStartHour: number) => void;
  onToggleLoadEnabled: (loadId: string) => void;
}

function getSeasonalValue<T>(
  load: LoadItem,
  season: Season,
  overrides: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }> | undefined,
  key: "hoursPerDay" | "cycleCount" | "cycleDurationMinutes",
  fallback: T
): T {
  const k = `${load.id}-${season}`;
  const ov = overrides?.[k];
  if (ov && key in ov) return (ov as Record<string, unknown>)[key] as T;
  if (key === "hoursPerDay") return (load.hoursPerDay as unknown) as T;
  if (key === "cycleCount") return (load.cycleCount as unknown) as T;
  if (key === "cycleDurationMinutes") return (load.cycleDurationMinutes as unknown) as T;
  return fallback;
}

function isSeasonallyEnabled(load: LoadItem, season: Season, overrides?: Record<string, { enabled?: boolean }>): boolean {
  const k = `${load.id}-${season}`;
  const ov = overrides?.[k];
  if (ov && "enabled" in ov) return ov.enabled ?? true;
  const presetSeasons = (load as LoadItem & { seasons?: string[] }).seasons;
  if (presetSeasons && presetSeasons.length > 0) {
    return presetSeasons.includes(season);
  }
  return true;
}

function generateTimeBlocks(load: LoadItem, season: Season, overrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>): TimeBlock[] {
  if (!isSeasonallyEnabled(load, season, overrides)) return [];

  const isCyclic = load.usageMode === "cyclic";
  const totalHours = isCyclic
    ? ((getSeasonalValue(load, season, overrides, "cycleCount", load.cycleCount ?? 1) *
        getSeasonalValue(load, season, overrides, "cycleDurationMinutes", load.cycleDurationMinutes ?? 5)) / 60)
    : getSeasonalValue(load, season, overrides, "hoursPerDay", load.hoursPerDay);

  if (totalHours <= 0) return [];

  const blocks: TimeBlock[] = [];
  const baseColor = load.type === "dc" ? "#34d399" : "#fbbf24";

  let startHour = load.scheduledStartHour ?? null;

  if (startHour === null) {
    if (load.category === "Lighting") startHour = 18;
    else if (load.category === "Refrigeration") startHour = 0;
    else if (load.category === "Climate" && load.seasons?.includes("summer")) startHour = 10;
    else if (load.category === "Heating") startHour = 18;
    else if (load.category === "Cooking") startHour = 7;
    else if (load.category === "Entertainment") startHour = 19;
    else if (load.category === "Electronics") startHour = 8;
    else startHour = 8;
  }

  if (isCyclic) {
    const cycleCount = getSeasonalValue(load, season, overrides, "cycleCount", load.cycleCount ?? 1);
    const cycleDurationHours = getSeasonalValue(load, season, overrides, "cycleDurationMinutes", load.cycleDurationMinutes ?? 5) / 60;
    const interval = Math.max(cycleDurationHours + 0.5, (24 - totalHours) / Math.max(1, cycleCount - 1));

    for (let i = 0; i < cycleCount; i++) {
      const cycleStart = Math.min(23.5, startHour + i * interval);
      blocks.push({
        loadId: load.id,
        blockIndex: i,
        startHour: cycleStart,
        durationHours: cycleDurationHours,
        watts: load.watts,
        peakWatts: load.peakWatts ?? load.watts,
        label: load.label,
        color: baseColor,
        priority: load.priority ?? "flexible",
        concurrentGroup: load.concurrentGroup,
      });
    }
  } else {
    const duration = Math.min(totalHours, 24 - startHour);
    blocks.push({
      loadId: load.id,
      blockIndex: 0,
      startHour,
      durationHours: duration,
      watts: load.watts,
      peakWatts: load.peakWatts ?? load.watts,
      label: load.label,
      color: baseColor,
      priority: load.priority ?? "flexible",
      concurrentGroup: load.concurrentGroup,
    });
  }

  return blocks;
}

function calcPowerAtInterval(blocks: TimeBlock[], hour: number): { running: number; peak: number } {
  let running = 0;
  let peak = 0;
  for (const b of blocks) {
    if (hour >= b.startHour && hour < b.startHour + b.durationHours) {
      running += b.watts;
      peak += b.watts;
    }
  }
  return { running, peak };
}

function findOverlaps(blocks: TimeBlock[]): Array<{ hour: number; groups: string[]; totalPeak: number }> {
  const overlaps: Array<{ hour: number; groups: string[]; totalPeak: number }> = [];
  for (let h = 0; h < 24; h += 0.5) {
    const active = blocks.filter((b) => h >= b.startHour && h < b.startHour + b.durationHours);
    const groups = new Map<string, TimeBlock[]>();
    for (const b of active) {
      if (b.concurrentGroup) {
        if (!groups.has(b.concurrentGroup)) groups.set(b.concurrentGroup, []);
        groups.get(b.concurrentGroup)!.push(b);
      }
    }
    for (const [_group, items] of groups) {
      if (items.length >= 2) {
        const totalPeak = items.reduce((s, b) => s + b.watts, 0);
        overlaps.push({ hour: h, groups: items.map((b) => b.label), totalPeak });
      }
    }
  }
  const seen = new Set<number>();
  return overlaps.filter((o) => {
    if (seen.has(o.hour)) return false;
    seen.add(o.hour);
    return true;
  });
}

// ── Draggable Time Block ────────────────────────────────────────────────────

interface DraggableBlockProps {
  block: TimeBlock;
  loadColor: string;
  isSelected: boolean;
  onSelect: () => void;
}

function DraggableTimeBlock({ block, loadColor, isSelected, onSelect }: DraggableBlockProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `block-${block.loadId}-${block.blockIndex}`,
    data: { block },
  });

  const leftPct = (block.startHour / 24) * 100;
  const widthPct = (block.durationHours / 24) * 100;

  const style: React.CSSProperties = {
    left: `${leftPct}%`,
    width: `${widthPct}%`,
    backgroundColor: `${loadColor}${isDragging ? "60" : "40"}`,
    border: `1px solid ${loadColor}${isDragging ? "80" : "60"}`,
    boxShadow: isDragging ? `0 4px 12px ${loadColor}30` : "none",
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    zIndex: isDragging ? 30 : 10,
    opacity: isDragging ? 0.85 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`absolute top-1 bottom-1 rounded-md text-[9px] font-bold text-white/80 truncate px-1 cursor-grab active:cursor-grabbing transition-opacity hover:brightness-110 ${
        isSelected ? "ring-1 ring-white/30" : ""
      }`}
      style={style}
      title={`${block.label}: ${block.startHour.toFixed(1)}h — ${(block.startHour + block.durationHours).toFixed(1)}h · ${block.watts}W · Drag to reschedule`}
    >
      {widthPct > 8 ? `${Math.round(block.watts)}W` : ""}
    </div>
  );
}

// ── Droppable Grid Row ─────────────────────────────────────────────────────

interface DroppableRowProps {
  load: LoadItem;
  blocks: TimeBlock[];
  isSelected: boolean;
  onSelect: () => void;
  gridRef: React.RefObject<HTMLDivElement | null>;
}

function DroppableGridRow({ load, blocks, isSelected, onSelect }: DroppableRowProps) {
  const { setNodeRef } = useDroppable({
    id: `row-${load.id}`,
    data: { loadId: load.id },
  });

  const loadColor = load.type === "dc" ? "#34d399" : "#fbbf24";

  return (
    <div
      ref={setNodeRef}
      className={`grid grid-cols-[180px_1fr] border-b border-surface-muted transition-colors ${
        isSelected ? "bg-surface-subtle" : "hover:bg-surface-subtle"
      }`}
    >
      {/* Load label */}
      <div className="px-4 py-2.5 flex items-center gap-2 border-r border-surface-border min-w-0">
        <div
          className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
          style={{ backgroundColor: `${loadColor}15` }}
        >
          <i className={`${load.icon} text-[10px]`} style={{ color: loadColor }} />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-ink truncate">{load.label}</p>
          <div className="flex items-center gap-1">
            <PriorityBadge priority={load.priority ?? "flexible"} size="xs" />
            <span className="text-[9px] text-ink-faint">{load.watts}W</span>
          </div>
        </div>
      </div>

      {/* Time grid */}
      <div className="relative flex h-10">
        {HOURS.map((h) => (
          <div key={h} className="flex-1 border-r border-surface-muted last:border-r-0" />
        ))}
        {blocks.map((block) => (
          <DraggableTimeBlock
            key={`${block.loadId}-${block.blockIndex}`}
            block={block}
            loadColor={loadColor}
            isSelected={isSelected}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

export default function DraggableHourlyGrid({
  profile,
  color,
  currentSeason,
  seasonalOverrides,
  onUpdateLoadSchedule,
  onToggleLoadEnabled,
}: Props) {
  const [selectedLoadId, setSelectedLoadId] = useState<string | null>(null);
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const [draggingBlock, setDraggingBlock] = useState<TimeBlock | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  );

  const allLoads = useMemo(() => [...profile.dcLoads, ...profile.acLoads], [profile]);
  const enabledLoads = useMemo(
    () => allLoads.filter((l) => isSeasonallyEnabled(l, currentSeason, seasonalOverrides)),
    [allLoads, currentSeason, seasonalOverrides]
  );

  const allBlocks = useMemo(() => {
    const blocks: TimeBlock[] = [];
    for (const load of enabledLoads) {
      blocks.push(...generateTimeBlocks(load, currentSeason, seasonalOverrides));
    }
    return blocks;
  }, [enabledLoads, currentSeason, seasonalOverrides]);

  const powerCurve = useMemo(() => {
    return HALF_HOURS.map((h) => calcPowerAtInterval(allBlocks, h));
  }, [allBlocks]);

  const maxPower = useMemo(() => {
    return Math.max(100, ...powerCurve.map((p) => p.running));
  }, [powerCurve]);

  const overlaps = useMemo(() => findOverlaps(allBlocks), [allBlocks]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const block = event.active.data.current?.block as TimeBlock | undefined;
    if (block) {
      setDraggingBlock(block);
      setSelectedLoadId(block.loadId);
    }
  }, []);

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    if (!gridRef.current || !draggingBlock || !event.delta) return;
    const rect = gridRef.current.getBoundingClientRect();
    const gridWidth = rect.width - 180;
    if (gridWidth <= 0) return;
    const hourWidth = gridWidth / 24;

    const originalLeft = (draggingBlock.startHour / 24) * gridWidth;
    const newLeft = originalLeft + event.delta.x;
    const rawHour = newLeft / hourWidth;
    const snappedHour = Math.max(0, Math.min(23.5, Math.round(rawHour / SNAP_INTERVAL) * SNAP_INTERVAL));
    setHoverHour(snappedHour);
  }, [draggingBlock]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const block = event.active.data.current?.block as TimeBlock | undefined;
    if (!block || !gridRef.current || !event.delta) {
      setDraggingBlock(null);
      setHoverHour(null);
      return;
    }

    const rect = gridRef.current.getBoundingClientRect();
    const gridWidth = rect.width - 180;
    if (gridWidth <= 0) {
      setDraggingBlock(null);
      setHoverHour(null);
      return;
    }
    const hourWidth = gridWidth / 24;

    const originalLeft = (block.startHour / 24) * gridWidth;
    const newLeft = originalLeft + event.delta.x;
    const rawHour = newLeft / hourWidth;
    const snappedHour = Math.max(0, Math.min(23.5, Math.round(rawHour / SNAP_INTERVAL) * SNAP_INTERVAL));

    if (Math.abs(snappedHour - block.startHour) >= 0.25) {
      onUpdateLoadSchedule(block.loadId, snappedHour);
    }

    setDraggingBlock(null);
    setHoverHour(null);
  }, [onUpdateLoadSchedule]);

  if (enabledLoads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-surface-muted border border-surface-border mb-4">
          <i className="ri-time-line text-ink-faint text-xl" />
        </div>
        <p className="text-sm font-semibold text-ink mb-1">No active loads for {SEASON_LABELS[currentSeason]}</p>
        <p className="text-xs text-ink-muted max-w-sm">
          Go to the Seasonal Plan tab to enable loads for this season, then return here to see your 24-hour schedule.
        </p>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-col gap-5">
        {/* Season badge + Header */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-subtle border border-surface-border w-fit">
          <i className={`${SEASON_ICONS[currentSeason]} text-xs`} style={{ color: SEASON_COLORS[currentSeason] }} />
          <span className="text-xs font-bold" style={{ color: SEASON_COLORS[currentSeason] }}>{SEASON_LABELS[currentSeason]}</span>
          <span className="text-[10px] text-ink-faint">· {enabledLoads.length} loads scheduled</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <i className={`${SEASON_ICONS[currentSeason]} text-sm`} style={{ color: SEASON_COLORS[currentSeason] }} />
              <h2 className="text-sm font-bold text-ink">24-Hour Load Plan</h2>
            </div>
            <p className="text-xs text-ink-muted">
              Peak draw {Math.round(maxPower)}W continuous · Drag blocks to reschedule
            </p>
          </div>
          {overlaps.length > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-xs" />
              <span className="text-xs text-[var(--color-danger)]">{overlaps.length} overlap warning{overlaps.length !== 1 ? "s" : ""}</span>
            </div>
          )}
        </div>

        {/* Drag hint */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-subtle border border-surface-border">
          <i className="ri-drag-move-line text-ink-faint text-xs" />
          <span className="text-xs text-ink-muted">Drag any load block to reschedule it. Snaps to 30-minute intervals. Works on touch too.</span>
        </div>

        {/* Power curve */}
        <div className="rounded-xl border border-surface-border bg-surface p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">Power Draw Throughout the Day</p>
            <p className="text-[10px] text-ink-faint">
              {hoverHour !== null && !draggingBlock ? `${String(Math.floor(hoverHour)).padStart(2, "0")}:${hoverHour % 1 === 0 ? "00" : "30"} — ${Math.round(powerCurve[Math.floor(hoverHour * 2)]?.running ?? 0)}W running` : "Hover for details"}
            </p>
          </div>
          <div className="flex items-end gap-px h-20">
            {powerCurve.map((p, i) => {
              const h = i * 0.5;
              const isOverlap = overlaps.some((o) => Math.abs(o.hour - h) < 0.25);
              const heightPct = Math.min(100, (p.running / maxPower) * 100);
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm transition-all cursor-pointer relative group"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: isOverlap ? "rgba(239,68,68,0.4)" : `${color}40`,
                    minHeight: "2px",
                  }}
                  onMouseEnter={() => setHoverHour(h)}
                  onMouseLeave={() => setHoverHour(null)}
                >
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    <div className="bg-[#1c2b1e] border border-surface-border rounded-lg px-2 py-1 text-[10px] text-white whitespace-nowrap shadow-xl">
                      {String(Math.floor(h)).padStart(2, "0")}:{h % 1 === 0 ? "00" : "30"} · {Math.round(p.running)}W
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-1">
            {["00:00", "06:00", "12:00", "18:00", "23:30"].map((t) => (
              <span key={t} className="text-[9px] text-ink-faint">{t}</span>
            ))}
          </div>
        </div>

        {/* 24h Grid */}
        <div
          ref={gridRef}
          className="border border-surface-border rounded-xl overflow-hidden select-none bg-surface"
        >
          {/* Hour header */}
          <div className="grid grid-cols-[180px_1fr] border-b border-surface-border bg-surface-subtle">
            <div className="px-4 py-2 text-[10px] font-bold text-ink-faint uppercase tracking-wider border-r border-surface-border">
              Appliance
            </div>
            <div className="flex">
              {HOURS.map((h) => (
                <div key={h} className="flex-1 text-center py-2 border-r border-surface-muted last:border-r-0">
                  <span className="text-[9px] text-ink-faint">{String(h).padStart(2, "0")}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Load rows */}
          {enabledLoads.map((load) => {
            const blocks = allBlocks.filter((b) => b.loadId === load.id);
            const isSelected = selectedLoadId === load.id;

            return (
              <DroppableGridRow
                key={load.id}
                load={load}
                blocks={blocks}
                isSelected={isSelected}
                onSelect={() => setSelectedLoadId(isSelected ? null : load.id)}
                gridRef={gridRef}
              />
            );
          })}

          {/* Overlap indicator row */}
          {overlaps.length > 0 && (
            <div className="grid grid-cols-[180px_1fr] border-t border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]">
              <div className="px-4 py-2 flex items-center gap-2 border-r border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                <i className="ri-error-warning-line text-[var(--color-danger)] text-xs" />
                <span className="text-[10px] font-bold text-[var(--color-danger)]">Overlaps</span>
              </div>
              <div className="relative flex h-8">
                {HOURS.map((h) => (
                  <div key={h} className="flex-1 border-r border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] last:border-r-0" />
                ))}
                {overlaps.map((o, i) => {
                  const leftPct = (o.hour / 24) * 100;
                  const widthPct = (0.5 / 24) * 100;
                  return (
                    <div
                      key={i}
                      className="absolute top-1 bottom-1 rounded-sm bg-[color-mix(in_srgb,var(--color-danger)_40%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_50%,transparent)]"
                      style={{ left: `${leftPct}%`, width: `${Math.max(widthPct, 0.5)}%` }}
                      title={`${o.groups.join(" + ")} = ${o.totalPeak.toLocaleString()}W continuous`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Selected load detail */}
        {selectedLoadId && (
          <div className="rounded-xl border border-surface-border bg-surface p-4">
            {(() => {
              const load = enabledLoads.find((l) => l.id === selectedLoadId);
              if (!load) return null;
              const blocks = allBlocks.filter((b) => b.loadId === load.id);
              return (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <i className={`${load.icon} text-sm`} style={{ color: load.type === "dc" ? "#34d399" : "#fbbf24" }} />
                      <span className="text-sm font-bold text-ink">{load.label}</span>
                      <PriorityBadge priority={load.priority ?? "flexible"} size="sm" />
                    </div>
                    <button
                      onClick={() => setSelectedLoadId(null)}
                      className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-surface-muted text-ink-faint hover:text-ink-muted transition-all cursor-pointer"
                    >
                      <i className="ri-close-line text-xs" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-surface-subtle rounded-lg p-2.5 border border-surface-border">
                      <p className="text-[10px] text-ink-faint uppercase tracking-wider">Watts</p>
                      <p className="text-sm font-bold text-ink">{load.watts}W</p>
                    </div>
                    <div className="bg-surface-subtle rounded-lg p-2.5 border border-surface-border">
                      <p className="text-[10px] text-ink-faint uppercase tracking-wider">Peak</p>
                      <p className="text-sm font-bold text-ink">{load.watts * load.qty}W</p>
                    </div>
                    <div className="bg-surface-subtle rounded-lg p-2.5 border border-surface-border">
                      <p className="text-[10px] text-ink-faint uppercase tracking-wider">Daily</p>
                      <p className="text-sm font-bold text-ink">
                        {calcDailyWh(load) >= 1000
                          ? `${(calcDailyWh(load) / 1000).toFixed(1)}kWh`
                          : `${Math.round(calcDailyWh(load))}Wh`}
                      </p>
                    </div>
                    <div className="bg-surface-subtle rounded-lg p-2.5 border border-surface-border">
                      <p className="text-[10px] text-ink-faint uppercase tracking-wider">Scheduled</p>
                      <p className="text-sm font-bold text-ink">
                        {blocks.length} block{blocks.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {blocks.map((b, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-semibold px-2 py-1 rounded-full bg-surface-muted text-ink-muted"
                      >
                        {String(Math.floor(b.startHour)).padStart(2, "0")}:{b.startHour % 1 === 0 ? "00" : "30"}
                        {" — "}
                        {String(Math.floor(b.startHour + b.durationHours)).padStart(2, "0")}:{(b.startHour + b.durationHours) % 1 === 0 ? "00" : "30"}
                        {" · "}{b.watts}W
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </DndContext>
  );
}