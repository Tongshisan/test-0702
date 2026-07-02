import { useState, useMemo, useCallback } from "react";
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
import { getLoadDefaults } from "@/components/feature/wizard/loads/utils";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => i * 0.5);

interface TimeBlock {
  loadId: string;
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

  // Pull smart defaults from wizard engine — same defaults the wizard uses
  const defaults = getLoadDefaults(load.id, load.watts);
  const defaultStartHour = defaults.segments[0]?.startHour ?? 8;

  if (isCyclic) {
    // Distribute cycles evenly across the day, anchored from the default start
    const cycleCount = getSeasonalValue(load, season, overrides, "cycleCount", load.cycleCount ?? 1);
    const cycleDurationHours = getSeasonalValue(load, season, overrides, "cycleDurationMinutes", load.cycleDurationMinutes ?? 5) / 60;
    const interval = Math.max(cycleDurationHours + 0.5, (24 - totalHours) / Math.max(1, cycleCount - 1));

    for (let i = 0; i < cycleCount; i++) {
      const startHour = Math.min(23.5, (defaultStartHour + i * interval) % 24);
      blocks.push({
        loadId: load.id,
        startHour,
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
    // Continuous loads — use wizard's smart defaults for realistic start times
    let startHour = defaultStartHour;

    // Always-on loads (fridge, router) already have segment covering 0→24
    const totalSegDuration = defaults.segments.reduce((s, seg) => {
      const e = seg.endHour < seg.startHour ? seg.endHour + 24 : seg.endHour;
      return s + (e - seg.startHour);
    }, 0);
    if (totalSegDuration >= 23.5) startHour = 0;

    // Clamp so block doesn't exceed 24h
    const duration = Math.min(totalHours, 24 - startHour);
    blocks.push({
      loadId: load.id,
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
      peak += b.peakWatts;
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
    for (const [group, items] of groups) {
      if (items.length >= 2) {
        const totalPeak = items.reduce((s, b) => s + b.peakWatts, 0);
        overlaps.push({ hour: h, groups: items.map((b) => b.label), totalPeak });
      }
    }
  }
  // Deduplicate by hour
  const seen = new Set<number>();
  return overlaps.filter((o) => {
    if (seen.has(o.hour)) return false;
    seen.add(o.hour);
    return true;
  });
}

export default function HourlyLoadPlan({ profile, color, currentSeason, seasonalOverrides }: Props) {
  const [selectedLoadId, setSelectedLoadId] = useState<string | null>(null);
  const [hoverHour, setHoverHour] = useState<number | null>(null);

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
    return Math.max(100, ...powerCurve.map((p) => p.peak));
  }, [powerCurve]);

  const overlaps = useMemo(() => findOverlaps(allBlocks), [allBlocks]);

  const handleBlockClick = useCallback((block: TimeBlock) => {
    setSelectedLoadId(block.loadId);
  }, []);

  if (enabledLoads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-white/5 border border-white/10 mb-4">
          <i className="ri-time-line text-white/30 text-xl" />
        </div>
        <p className="text-sm font-semibold text-white/60 mb-1">No active loads for {SEASON_LABELS[currentSeason]}</p>
        <p className="text-xs text-white/30 max-w-sm">
          Go to the Seasonal Plan tab to enable loads for this season, then return here to see your 24-hour schedule.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className={`${SEASON_ICONS[currentSeason]} text-sm`} style={{ color: SEASON_COLORS[currentSeason] }} />
            <h2 className="text-sm font-bold text-white">24-Hour Load Plan</h2>
            <span className="text-xs text-white/40">· {SEASON_LABELS[currentSeason]} baseline</span>
          </div>
          <p className="text-xs text-white/35">
            {enabledLoads.length} loads scheduled · Peak draw {Math.round(maxPower)}W
          </p>
        </div>
        {overlaps.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]0/8 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
            <i className="ri-error-warning-line text-[var(--color-danger)] text-xs" />
            <span className="text-xs text-[var(--color-danger)]/80">{overlaps.length} overlap warning{overlaps.length !== 1 ? "s" : ""}</span>
          </div>
        )}
      </div>

      {/* Power curve */}
      <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider">Power Draw Throughout the Day</p>
          <p className="text-[10px] text-white/25">
            {hoverHour !== null ? `${String(Math.floor(hoverHour)).padStart(2, "0")}:${hoverHour % 1 === 0 ? "00" : "30"} — ${Math.round(powerCurve[Math.floor(hoverHour * 2)]?.running ?? 0)}W running` : "Hover for details"}
          </p>
        </div>
        <div className="flex items-end gap-px h-20">
          {powerCurve.map((p, i) => {
            const h = i * 0.5;
            const isOverlap = overlaps.some((o) => Math.abs(o.hour - h) < 0.25);
            const heightPct = Math.min(100, (p.peak / maxPower) * 100);
            return (
              <div
                key={i}
                className="flex-1 rounded-sm transition-all cursor-pointer relative group"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: isOverlap ? "rgba(248,113,113,0.5)" : "rgba(56,189,248,0.3)",
                  minHeight: "2px",
                }}
                onMouseEnter={() => setHoverHour(h)}
                onMouseLeave={() => setHoverHour(null)}
              >
                {/* Tooltip */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  <div className="bg-[#1a1a1a] border border-white/15 rounded-lg px-2 py-1 text-[10px] text-white whitespace-nowrap shadow-xl">
                    {String(Math.floor(h)).padStart(2, "0")}:{h % 1 === 0 ? "00" : "30"} · {Math.round(p.running)}W
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between mt-1">
          {["00:00", "06:00", "12:00", "18:00", "23:30"].map((t) => (
            <span key={t} className="text-[9px] text-white/20">{t}</span>
          ))}
        </div>
      </div>

      {/* 24h Grid */}
      <div className="border border-white/8 rounded-xl overflow-hidden">
        {/* Hour header */}
        <div className="grid grid-cols-[180px_1fr] border-b border-white/8">
          <div className="px-4 py-2 text-[10px] font-bold text-white/30 uppercase tracking-wider border-r border-white/8">
            Appliance
          </div>
          <div className="flex">
            {HOURS.map((h) => (
              <div key={h} className="flex-1 text-center py-2 border-r border-white/5 last:border-r-0">
                <span className="text-[9px] text-white/25">{String(h).padStart(2, "0")}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Load rows */}
        {enabledLoads.map((load) => {
          const blocks = allBlocks.filter((b) => b.loadId === load.id);
          const isSelected = selectedLoadId === load.id;
          const loadColor = load.type === "dc" ? "#34d399" : "#fbbf24";

          return (
            <div
              key={load.id}
              className={`grid grid-cols-[180px_1fr] border-b border-white/5 transition-colors ${
                isSelected ? "bg-white/[0.04]" : "hover:bg-white/[0.02]"
              }`}
            >
              {/* Load label */}
              <div className="px-4 py-2.5 flex items-center gap-2 border-r border-white/8 min-w-0">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                  style={{ backgroundColor: `${loadColor}15` }}
                >
                  <i className={`${load.icon} text-[10px]`} style={{ color: loadColor }} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-white truncate">{load.label}</p>
                  <div className="flex items-center gap-1">
                    <PriorityBadge priority={load.priority ?? "flexible"} size="xs" />
                    <span className="text-[9px] text-white/20">{load.watts}W</span>
                  </div>
                </div>
              </div>

              {/* Time grid */}
              <div className="relative flex h-10">
                {/* Hour grid lines */}
                {HOURS.map((h) => (
                  <div key={h} className="flex-1 border-r border-white/5 last:border-r-0" />
                ))}

                {/* Blocks */}
                {blocks.map((block, bi) => {
                  const leftPct = (block.startHour / 24) * 100;
                  const widthPct = (block.durationHours / 24) * 100;
                  return (
                    <button
                      key={bi}
                      onClick={() => handleBlockClick(block)}
                      className="absolute top-1 bottom-1 rounded-md text-[9px] font-bold text-white/80 truncate px-1 transition-all hover:brightness-110 cursor-pointer"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: `${loadColor}40`,
                        border: `1px solid ${loadColor}60`,
                      }}
                      title={`${block.label}: ${block.startHour.toFixed(1)}h — ${(block.startHour + block.durationHours).toFixed(1)}h · ${block.watts}W`}
                    >
                      {widthPct > 8 ? `${Math.round(block.watts)}W` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Overlap indicator row */}
        {overlaps.length > 0 && (
          <div className="grid grid-cols-[180px_1fr] border-t border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]0/5">
            <div className="px-4 py-2 flex items-center gap-2 border-r border-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-xs" />
              <span className="text-[10px] font-bold text-[var(--color-danger)]">Overlaps</span>
            </div>
            <div className="relative flex h-8">
              {HOURS.map((h) => (
                <div key={h} className="flex-1 border-r border-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] last:border-r-0" />
              ))}
              {overlaps.map((o, i) => {
                const leftPct = (o.hour / 24) * 100;
                const widthPct = (0.5 / 24) * 100;
                return (
                  <div
                    key={i}
                    className="absolute top-1 bottom-1 rounded-sm bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]0/40 border border-[color-mix(in_srgb,var(--color-danger)_60%,transparent)]"
                    style={{ left: `${leftPct}%`, width: `${Math.max(widthPct, 0.5)}%` }}
                    title={`${o.groups.join(" + ")} = ${o.totalPeak.toLocaleString()}W peak`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Selected load detail */}
      {selectedLoadId && (
        <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4">
          {(() => {
            const load = enabledLoads.find((l) => l.id === selectedLoadId);
            if (!load) return null;
            const blocks = allBlocks.filter((b) => b.loadId === load.id);
            return (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <i className={`${load.icon} text-sm`} style={{ color: load.type === "dc" ? "#34d399" : "#fbbf24" }} />
                    <span className="text-sm font-bold text-white">{load.label}</span>
                    <PriorityBadge priority={load.priority ?? "flexible"} size="sm" />
                  </div>
                  <button
                    onClick={() => setSelectedLoadId(null)}
                    className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/10 text-white/30 hover:text-white/60 transition-all cursor-pointer"
                  >
                    <i className="ri-close-line text-xs" />
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-black/20 rounded-lg p-2.5">
                    <p className="text-[10px] text-white/30 uppercase tracking-wider">Watts</p>
                    <p className="text-sm font-bold text-white">{load.watts}W</p>
                  </div>
                  <div className="bg-black/20 rounded-lg p-2.5">
                    <p className="text-[10px] text-white/30 uppercase tracking-wider">Peak</p>
                    <p className="text-sm font-bold text-white">{load.peakWatts ?? load.watts}W</p>
                  </div>
                  <div className="bg-black/20 rounded-lg p-2.5">
                    <p className="text-[10px] text-white/30 uppercase tracking-wider">Daily</p>
                    <p className="text-sm font-bold text-white">
                      {calcDailyWh(load) >= 1000
                        ? `${(calcDailyWh(load) / 1000).toFixed(1)}kWh`
                        : `${Math.round(calcDailyWh(load))}Wh`}
                    </p>
                  </div>
                  <div className="bg-black/20 rounded-lg p-2.5">
                    <p className="text-[10px] text-white/30 uppercase tracking-wider">Scheduled</p>
                    <p className="text-sm font-bold text-white">
                      {blocks.length} block{blocks.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {blocks.map((b, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-semibold px-2 py-1 rounded-full bg-white/5 text-white/50"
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
  );
}
