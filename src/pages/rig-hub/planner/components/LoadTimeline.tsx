/**
 * LoadTimeline — Single-track 24h planner with solar weather overlay
 *
 * Every load sits on its own horizontal row. Drag to move, resize to stretch.
 * Solar yield band rendered as a background gradient behind the load rows.
 * Battery SoC line overlays behind everything.
 * Features: Alt+drag to duplicate, priority visual weight, sleep overlay,
 * quiet hours warning, inverter waveform hints.
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import type { SolarDayResult } from "../lib/solarCalc";

interface Props {
  loads: Array<LoadItem & { scheduledStartHour: number; scheduledDurationHours: number }>;
  onMove: (loadId: string, newStartHour: number) => void;
  onResize: (loadId: string, newDuration: number) => void;
  inverterLimit: number;
  batteryCurve?: number[];
  solarResult?: SolarDayResult | null;
  systemType?: string;
  voltage?: number;
  onDuplicate?: (loadId: string, newStartHour: number) => void;
  /** Active season — if provided, tints the background bands with seasonal color variants */
  activeSeason?: string | null;
}

const SLOT_WIDTH = 36;
const HOUR_LABELS = Array.from({ length: 25 }, (_, i) => i);

// Time-of-day background bands — 4 distinct tints per hour range
// Index: 0=midnight→6, 1=6→12, 2=12→17, 3=17→22, 4=22→24
const TIME_BANDS = [
  { startH: 0,  endH: 6,  label: "Night",     defaultColor: "#1e3a5f", opacity: 0.06, seasonIdx: 3 }, // overnight
  { startH: 6,  endH: 12, label: "Morning",   defaultColor: "#f59e0b", opacity: 0.06, seasonIdx: 0 }, // morning
  { startH: 12, endH: 17, label: "Afternoon", defaultColor: "#fcd34d", opacity: 0.06, seasonIdx: 1 }, // afternoon
  { startH: 17, endH: 22, label: "Evening",   defaultColor: "#f97316", opacity: 0.06, seasonIdx: 2 }, // evening
  { startH: 22, endH: 24, label: "Night",     defaultColor: "#1e3a5f", opacity: 0.06, seasonIdx: 3 }, // overnight
];

// 4 seasonal color variants — matches TimeBucketSection and PowerEnvelopeGraph
const SEASON_BAND_COLORS_PLANNER: Record<string, [string, string, string, string]> = {
  summer: [
    "var(--color-season-summer)",
    "color-mix(in srgb, var(--color-season-summer) 25%, #fff)",
    "color-mix(in srgb, var(--color-season-summer) 55%, #cc4400)",
    "color-mix(in srgb, var(--color-season-summer) 30%, #331100)",
  ],
  autumn: [
    "var(--color-season-autumn)",
    "color-mix(in srgb, var(--color-season-autumn) 25%, #fff)",
    "color-mix(in srgb, var(--color-season-autumn) 55%, #772200)",
    "color-mix(in srgb, var(--color-season-autumn) 30%, #220a00)",
  ],
  winter: [
    "var(--color-season-winter)",
    "color-mix(in srgb, var(--color-season-winter) 25%, #fff)",
    "color-mix(in srgb, var(--color-season-winter) 55%, #334466)",
    "color-mix(in srgb, var(--color-season-winter) 30%, #111822)",
  ],
  spring: [
    "var(--color-season-spring)",
    "color-mix(in srgb, var(--color-season-spring) 25%, #fff)",
    "color-mix(in srgb, var(--color-season-spring) 55%, #556b2f)",
    "color-mix(in srgb, var(--color-season-spring) 30%, #0f1f0f)",
  ],
};

const TYPE_COLORS: Record<string, { bg: string; border: string }> = {
  dc: { bg: "rgba(34,197,94,0.22)", border: "var(--color-success)" },
  ac: { bg: "rgba(139,92,246,0.22)", border: "#8b5cf6" },
};

const PRIORITY_STYLES: Record<string, { borderWidth: number; borderStyle: string; shadow: string; opacity: number }> = {
  critical: { borderWidth: 2, borderStyle: "solid", shadow: "0 1px 3px color-mix(in srgb, #0000.12)", opacity: 1 },
  comfort:  { borderWidth: 1.5, borderStyle: "solid", shadow: "none", opacity: 1 },
  flexible: { borderWidth: 1.5, borderStyle: "dashed", shadow: "none", opacity: 0.85 },
};

function formatHourShort(h: number): string {
  if (h === 0) return "12AM";
  if (h === 12) return "12PM";
  if (h === 24) return "";
  return `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "PM" : "AM"}`;
}

function computeHourlyTotal(loads: Props["loads"]): number[] {
  const totals = new Array(48).fill(0);
  for (const load of loads) {
    const startSlot = Math.round(load.scheduledStartHour * 2);
    const endSlot = Math.round((load.scheduledStartHour + load.scheduledDurationHours) * 2);
    for (let i = startSlot; i < endSlot && i < 48; i++) {
      totals[i] += load.watts * load.qty;
    }
  }
  return totals;
}

/** Which loads are loud enough to trigger quiet-hours warning */
function isLoudLoad(load: LoadItem): boolean {
  const loudCategories = ["Cooking", "Climate", "Power Tools", "Entertainment"];
  const loudWatts = load.watts * load.qty >= 500;
  return loudCategories.includes(load.category) && loudWatts;
}

/** Should show pure-sine warning for this AC load */
function needsPureSine(load: LoadItem): boolean {
  if (load.type !== "ac") return false;
  const sensitiveCategories = ["Electronics", "Entertainment", "Cooking"];
  return sensitiveCategories.includes(load.category) && (load.peakWatts ?? load.watts) > 300;
}

export default function LoadTimeline({
  loads,
  onMove,
  onResize,
  inverterLimit,
  batteryCurve,
  solarResult,
  onDuplicate,
  activeSeason,
}: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartHour, setDragStartHour] = useState(0);
  const [resizingId, setResizingId] = useState<string | null>(null);
  const [resizeStartX, setResizeStartX] = useState(0);
  const [resizeStartDuration, setResizeStartDuration] = useState(0);
  const [hoveredLoad, setHoveredLoad] = useState<string | null>(null);
  const [altPressed, setAltPressed] = useState(false);
  const [quietWarning, setQuietWarning] = useState<string | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Alt key tracking
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key === "Alt") setAltPressed(true); };
    const up = (e: KeyboardEvent) => { if (e.key === "Alt") setAltPressed(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  const hourlyTotals = computeHourlyTotal(loads);
  const maxPower = Math.max(inverterLimit * 1.15, ...hourlyTotals, 100);

  const rowHeight = 44;
  const headerHeight = 28;
  const envelopeHeight = 64;
  const totalHeight = headerHeight + loads.length * rowHeight + envelopeHeight;
  const chartWidth = 48 * SLOT_WIDTH;

  // Sleep overlay: 10 PM to 6 AM = slots 40-47 and 0-11
  const sleepStartSlot = 40; // 10 PM
  const sleepEndSlot = 12;   // 6 AM (wraps around)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent, loadId: string, currentStartHour: number) => {
      e.preventDefault();
      if (altPressed && onDuplicate) {
        onDuplicate(loadId, currentStartHour);
        return;
      }
      setDraggingId(loadId);
      setDragStartX(e.clientX);
      setDragStartHour(currentStartHour);
    },
    [altPressed, onDuplicate]
  );

  const handleResizeMouseDown = useCallback(
    (e: React.MouseEvent, loadId: string, currentDuration: number) => {
      e.preventDefault();
      e.stopPropagation();
      setResizingId(loadId);
      setResizeStartX(e.clientX);
      setResizeStartDuration(currentDuration);
    }, []
  );

  useEffect(() => {
    if (!draggingId && !resizingId) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (draggingId) {
        const deltaPx = e.clientX - dragStartX;
        const deltaSlots = Math.round(deltaPx / SLOT_WIDTH);
        const newStart = Math.max(0, Math.min(24, dragStartHour + deltaSlots * 0.5));
        onMove(draggingId, Math.round(newStart * 2) / 2);

        // Check quiet hours warning
        const load = loads.find((l) => l.id === draggingId);
        if (load && isLoudLoad(load)) {
          const endHour = newStart + load.scheduledDurationHours;
          const overlapsSleep = (newStart < 6 || newStart >= 22) || (endHour > 22) || (endHour > 0 && endHour <= 6);
          if (overlapsSleep) {
            setQuietWarning(`${load.label} in quiet hours (10PM–6AM)`);
          } else {
            setQuietWarning(null);
          }
        }
      }
      if (resizingId) {
        const deltaPx = e.clientX - resizeStartX;
        const deltaSlots = Math.round(deltaPx / SLOT_WIDTH);
        const newDuration = Math.max(0.5, resizeStartDuration + deltaSlots * 0.5);
        onResize(resizingId, Math.round(newDuration * 2) / 2);
      }
    };

    const handleMouseUp = () => {
      setDraggingId(null);
      setResizingId(null);
      setQuietWarning(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingId, resizingId, dragStartX, dragStartHour, resizeStartX, resizeStartDuration, onMove, onResize, loads]);

  // Solar band: compute background color per slot based on solar production
  const solarBand = useMemo(() => {
    if (!solarResult) return null;
    return solarResult.slots.map((slot) => {
      const maxSolarWh = Math.max(...solarResult.slots.map((s) => s.solarWh), 1);
      const intensity = slot.solarWh / maxSolarWh;
      return {
        slot: slot.slot,
        opacity: slot.sunUp ? intensity * 0.18 : 0,
        color: slot.solarWh > 0 ? "#fbbf24" : "transparent", // warm yellow for sun
      };
    });
  }, [solarResult]);

  // Battery curve path
  const batteryPath = batteryCurve && batteryCurve.length > 0
    ? (() => {
        const envTop = headerHeight + loads.length * rowHeight;
        const envBot = envTop + envelopeHeight - 8;
        const range = envBot - envTop;
        const pts = batteryCurve.map((soc, i) => {
          const x = i * SLOT_WIDTH;
          const y = envBot - (soc / 100) * range;
          return { x, y };
        });
        const line = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
        const area = `${line} L ${chartWidth} ${envBot} L 0 ${envBot} Z`;
        return { area, line, points: pts };
      })()
    : null;

  return (
    <div className="space-y-2">
      {/* Mobile notice */}
      <div className="sm:hidden flex items-center gap-2 px-3 py-2 rounded-xl mb-2" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
        <i className="ri-smartphone-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Swipe horizontally to pan. Desktop recommended for drag editing.
        </span>
      </div>

      {/* Top toolbar hint */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {altPressed && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: "var(--color-warning)", color: "#fff" }}>
              <i className="ri-drag-move-line mr-1" />Release to duplicate
            </span>
          )}
          {quietWarning && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md animate-pulse" style={{ background: "#fef3c7", color: "#92400e" }}>
              <i className="ri-volume-mute-line mr-1" />{quietWarning}
            </span>
          )}
        </div>
        <span className="text-[9px] hidden sm:inline" style={{ color: "var(--color-ink-faint)" }}>
          <kbd className="px-1 py-0.5 rounded border text-[8px] font-mono" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}>Alt</kbd> + drag to duplicate
        </span>
      </div>

      <div className="overflow-x-auto">
      {/* Hour labels */}
      <div className="flex items-center gap-0" style={{ paddingLeft: 0 }}>
        {HOUR_LABELS.map((h) => (
          <div
            key={h}
            className="text-[9px] font-semibold text-center flex-shrink-0"
            style={{ width: SLOT_WIDTH * 2, color: "var(--color-ink-faint)" }}
          >
            {formatHourShort(h)}
          </div>
        ))}
      </div>

      {/* Timeline canvas */}
      <div
        ref={timelineRef}
        className="relative rounded-2xl border overflow-hidden"
        style={{
          borderColor: "var(--color-surface-border)",
          background: "var(--color-card)",
          height: totalHeight,
          width: chartWidth,
        }}
      >
        {/* Time-of-day background bands — tinted with seasonal color variants when season is active */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {TIME_BANDS.map((band) => {
            const seasonColors = activeSeason ? SEASON_BAND_COLORS_PLANNER[activeSeason] : null;
            const bandColor = seasonColors ? seasonColors[band.seasonIdx] : band.defaultColor;
            const bandOpacity = seasonColors ? 0.18 : band.opacity;
            return (
              <div
                key={`${band.label}-${band.startH}`}
                className="absolute top-0 bottom-0"
                style={{
                  left: band.startH * 2 * SLOT_WIDTH,
                  width: (band.endH - band.startH) * 2 * SLOT_WIDTH,
                  background: bandColor,
                  opacity: bandOpacity,
                }}
              />
            );
          })}
        </div>

        {/* Solar yield band (per-slot background — overlays time bands) */}
        {solarBand && (
          <div className="absolute inset-0 flex pointer-events-none">
            {solarBand.map((band) => (
              <div
                key={band.slot}
                className="flex-shrink-0"
                style={{
                  width: SLOT_WIDTH,
                  height: totalHeight,
                  background: band.opacity > 0 ? `rgba(251,191,36,${band.opacity})` : "transparent",
                }}
              />
            ))}
          </div>
        )}

        {/* Grid lines */}
        <div className="absolute inset-0 flex pointer-events-none">
          {HOUR_LABELS.map((h) => (
            <div
              key={h}
              className="flex-shrink-0 border-r"
              style={{
                width: SLOT_WIDTH * 2,
                borderColor: h % 6 === 0 ? "var(--color-surface-border)" : "color-mix(in srgb, #0000.03)",
                borderRightWidth: h === 24 ? 0 : 1,
              }}
            />
          ))}
        </div>

        {/* Sleep mode overlay */}
        <div
          className="absolute top-0 pointer-events-none"
          style={{
            left: sleepStartSlot * SLOT_WIDTH,
            width: (48 - sleepStartSlot) * SLOT_WIDTH,
            height: totalHeight,
            background: "rgba(15,23,42,0.04)",
          }}
        />
        <div
          className="absolute top-0 pointer-events-none"
          style={{
            left: 0,
            width: sleepEndSlot * SLOT_WIDTH,
            height: totalHeight,
            background: "rgba(15,23,42,0.04)",
          }}
        />
        {/* Sleep label */}
        <div
          className="absolute pointer-events-none text-[8px] font-bold uppercase tracking-widest"
          style={{
            left: (sleepStartSlot + 2) * SLOT_WIDTH,
            top: 4,
            color: "rgba(15,23,42,0.25)",
          }}
        >
          Sleep
        </div>
        <div
          className="absolute pointer-events-none text-[8px] font-bold uppercase tracking-widest"
          style={{
            left: 2 * SLOT_WIDTH,
            top: 4,
            color: "rgba(15,23,42,0.25)",
          }}
        >
          Sleep
        </div>

        {/* Battery SoC area (behind everything) */}
        {batteryPath && (
          <svg
            className="absolute inset-0 pointer-events-none"
            style={{ width: chartWidth, height: totalHeight, overflow: "visible" }}
          >
            <path d={batteryPath.area} fill="rgba(34,197,94,0.06)" />
            <path d={batteryPath.line} fill="none" stroke="var(--color-success)" strokeWidth="1.5" strokeLinecap="round" />
            {batteryPath.points.filter((_, i) => i % 6 === 0).map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="2" fill="var(--color-success)" />
            ))}
          </svg>
        )}

        {/* Power envelope bars (at bottom of timeline) */}
        <div className="absolute bottom-0 left-0 right-0 pointer-events-none">
          {hourlyTotals.map((total, slot) => {
            const envTop = headerHeight + loads.length * rowHeight;
            const envBot = totalHeight - 4;
            const h = (total / maxPower) * (envBot - envTop - 4);
            const exceeds = inverterLimit > 0 && total > inverterLimit;
            const x = slot * SLOT_WIDTH;
            const y = envBot - h;

            return (
              <div
                key={slot}
                className="absolute"
                style={{
                  left: x + 1,
                  top: y,
                  width: SLOT_WIDTH - 2,
                  height: Math.max(h, 2),
                  background: exceeds ? "#ef4444" : "var(--color-success)",
                  opacity: exceeds ? 0.7 : 0.35,
                  borderRadius: "1px 1px 0 0",
                }}
              />
            );
          })}

          {/* Inverter limit line inside envelope */}
          {inverterLimit > 0 && (
            <div
              className="absolute w-full pointer-events-none"
              style={{
                top: (headerHeight + loads.length * rowHeight) + (envelopeHeight - 8) * (1 - inverterLimit / maxPower),
                height: 1,
                background: "#ef4444",
                borderBottom: "1px dashed #ef4444",
                opacity: 0.6,
              }}
            />
          )}
        </div>

        {/* Load rows */}
        {loads.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2" style={{ top: headerHeight }}>
            <i className="ri-plug-2-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[11px] font-medium" style={{ color: "var(--color-ink-muted)" }}>
              No loads scheduled
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Add loads from the sidebar
            </p>
            <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              <kbd className="px-1 py-0.5 rounded border text-[8px] font-mono" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}>Alt</kbd> + drag any load to duplicate it
            </p>
          </div>
        )}

        {loads.map((load, rowIdx) => {
          const top = headerHeight + rowIdx * rowHeight;
          const left = load.scheduledStartHour * 2 * SLOT_WIDTH;
          const width = load.scheduledDurationHours * 2 * SLOT_WIDTH;
          const colors = TYPE_COLORS[load.type] ?? TYPE_COLORS.dc;
          const isHovered = hoveredLoad === load.id;
          const isAlwaysOn = load.scheduledDurationHours >= 20;
          const priority = load.priority ?? "flexible";
          const pStyle = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.flexible;
          const isLoud = isLoudLoad(load);
          const needsSine = needsPureSine(load);
          const overlapsSleep = load.scheduledStartHour < 6 || load.scheduledStartHour >= 22;

          return (
            <div
              key={load.id}
              className="absolute left-0 right-0 border-b pointer-events-none"
              style={{
                top,
                height: rowHeight,
                borderColor: "var(--color-surface-border)",
                borderBottomWidth: rowIdx === loads.length - 1 ? 0 : 1,
              }}
            >
              {/* Row label (left of bar) */}
              <div
                className="absolute left-1 top-1/2 -translate-y-1/2 pointer-events-none truncate"
                style={{
                  width: SLOT_WIDTH * 2,
                  color: isHovered ? colors.border : "var(--color-ink-faint)",
                }}
              >
                <span className="text-[9px] font-bold truncate block">{load.label}</span>
                <span className="text-[8px] block">{load.watts * load.qty}W</span>
              </div>

              {/* Load bar */}
              <div
                className="absolute rounded-md flex items-center px-2 cursor-grab active:cursor-grabbing select-none"
                style={{
                  left,
                  top: 4,
                  height: rowHeight - 8,
                  width: Math.max(width, 36),
                  background: isHovered ? `${colors.border}28` : colors.bg,
                  border: `${pStyle.borderWidth}px ${pStyle.borderStyle} ${isHovered ? colors.border : colors.border}`,
                  boxShadow: isHovered ? `0 0 0 2px ${colors.border}20` : pStyle.shadow,
                  opacity: pStyle.opacity,
                  zIndex: isHovered ? 5 : 2,
                  transition: draggingId || resizingId ? "none" : "box-shadow 0.15s",
                }}
                onMouseDown={(e) => handleMouseDown(e, load.id, load.scheduledStartHour)}
                onMouseEnter={() => setHoveredLoad(load.id)}
                onMouseLeave={() => setHoveredLoad(null)}
              >
                <i className={`${load.icon} text-[10px] mr-1.5`} style={{ color: colors.border, opacity: 0.7 }} />
                <span className="text-[10px] font-bold truncate" style={{ color: colors.border }}>
                  {isAlwaysOn ? "24h" : `${load.scheduledDurationHours}h`}
                </span>

                {/* Warning badges */}
                <div className="flex items-center gap-0.5 ml-auto">
                  {/* Pure sine warning */}
                  {needsSine && (
                    <span
                      className="text-[8px] font-bold px-1 py-0.5 rounded"
                      style={{ background: "rgba(234,179,8,0.15)", color: "#eab308" }}
                      title="Sensitive electronics — verify pure sine inverter"
                    >
                      <i className="ri-flashlight-line" />
                    </span>
                  )}
                  {/* Quiet hours warning */}
                  {isLoud && overlapsSleep && (
                    <span
                      className="text-[8px] font-bold px-1 py-0.5 rounded"
                      style={{ background: "rgba(239,68,68,0.12)", color: "#ef4444" }}
                      title="Loud load during quiet hours (10PM–6AM)"
                    >
                      <i className="ri-volume-up-line" />
                    </span>
                  )}
                  {/* Priority badge */}
                  {priority === "critical" && (
                    <span
                      className="text-[8px] font-bold px-1 py-0.5 rounded"
                      style={{ background: `${colors.border}20`, color: colors.border }}
                    >
                      <i className="ri-shield-check-line" />
                    </span>
                  )}
                </div>

                {/* Resize handle */}
                {!isAlwaysOn && (
                  <div
                    className="absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize flex items-center justify-center z-10"
                    onMouseDown={(e) => handleResizeMouseDown(e, load.id, load.scheduledDurationHours)}
                  >
                    <div className="w-0.5 h-3 rounded-full" style={{ background: `${colors.border}60` }} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      </div>

      {/* Hover tooltip */}
      {hoveredLoad && (
        (() => {
          const load = loads.find((l) => l.id === hoveredLoad);
          if (!load) return null;
          const end = load.scheduledStartHour + load.scheduledDurationHours;
          const startH = Math.floor(load.scheduledStartHour);
          const startM = Math.round((load.scheduledStartHour - startH) * 60);
          const endH = Math.floor(end);
          const endM = Math.round((end - endH) * 60);
          const fmt = (h: number, m: number) =>
            `${h % 12 === 0 ? 12 : h % 12}:${m.toString().padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
          return (
            <div className="text-[10px] font-medium" style={{ color: "var(--color-ink-faint)" }}>
              {load.label}: {fmt(startH, startM)} – {fmt(endH, endM)} · {load.watts * load.qty}W
              {altPressed && <span className="ml-2 font-bold" style={{ color: "var(--color-warning)" }}>Hold Alt to duplicate</span>}
            </div>
          );
        })()
      )}
    </div>
  );
}