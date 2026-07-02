import { useState, useMemo, useCallback } from "react";
import type { SimulationDay, DayDrive, DayDriveBlock } from "./tripSimulation";

interface Props {
  trajectory: SimulationDay[];
  lowestSoc: number;
  tripDays: number;
  usableWh: number;
  dayDrive: DayDrive;
  onSetDayDrive: (day: number, block: DayDriveBlock) => void;
  /** Batch-set all days at once — avoids React batching issues with per-day loops */
  onSetDayDriveBatch?: (drive: DayDrive) => void;
  dcdcAmps: number;
  driveWhPerHour: number;
  /** Without-portable trajectory — always the lower edge */
  ghostTrajectory?: SimulationDay[];
  /** With-portable trajectory — always the upper edge */
  withPortableTrajectory?: SimulationDay[];
  /** True when portable panels are stowed — swaps which edge is solid */
  portableStowed?: boolean;
  scenario?: "weekend" | "week" | "fulltime";
  noSolarDays?: Set<number>;
  onToggleNoSolarDay?: (day: number) => void;
  /** Starting SoC % — displayed as an editable chip in the chart header */
  startingSoC?: number;
  /** Called when user edits the starting SoC */
  onStartingSoCChange?: (v: number) => void;
  /** Seasonal colour — tints generation bars and load bars so the chart matches the active season */
  seasonColor?: string;
}

const MAX_BLOCK_HOURS = 12;

export function fmtHM(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/* ── Drive Pill — compact tap-to-edit time display ─────────── */

function DrivePill({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [hovering, setHovering] = useState(false);

  const open = () => {
    if (disabled) return;
    setText(fmtHM(value));
    setEditing(true);
  };

  const save = () => {
    const parts = text.replace(/[^0-9:]/g, "").split(":");
    const h = parseInt(parts[0] ?? "0", 10);
    const m = parseInt(parts[1] ?? "0", 10);
    const v = Math.max(0, Math.min(MAX_BLOCK_HOURS, h)) + Math.max(0, Math.min(59, m)) / 60;
    onChange(v);
    setEditing(false);
  };

  const adjust = useCallback((delta: number) => {
    const currentVal = value ?? 0;
    const newVal = Math.max(0, Math.min(MAX_BLOCK_HOURS, Math.round((currentVal + delta) * 4) / 4));
    onChange(newVal);
  }, [value, onChange]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); save(); }
    if (e.key === "Escape") { setEditing(false); }
  };

  if (editing) {
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={handleKeyDown}
          style={{
            width: "42px",
            textAlign: "center",
            fontSize: "9px",
            fontWeight: "700",
            fontFamily: "var(--font-mono, monospace)",
            borderRadius: "4px",
            padding: "1px 2px",
            border: "1px solid var(--color-surface-border)",
            outline: "none",
            background: "var(--color-surface)",
            color: "var(--color-ink)",
          }}
          autoFocus
        />
      </div>
    );
  }

  const hasValue = value > 0;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      {hovering && (
        <button
          onClick={(e) => { e.stopPropagation(); adjust(-0.25); }}
          style={{
            position: "absolute",
            left: "2px",
            width: "20px",
            height: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            fontSize: "12px",
            fontWeight: "800",
            cursor: "pointer",
            zIndex: 10,
            background: "var(--color-ink)",
            color: "var(--color-surface)",
            border: "none",
            padding: 0,
            boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
            transition: "transform 100ms ease",
          }}
          onMouseDown={(e) => { (e.target as HTMLElement).style.transform = "scale(0.9)"; }}
          onMouseUp={(e) => { (e.target as HTMLElement).style.transform = "scale(1)"; }}
        >
          −
        </button>
      )}
      <button
        onClick={open}
        style={{
          fontSize: "9px",
          fontWeight: "700",
          fontFamily: "var(--font-mono, monospace)",
          borderRadius: "4px",
          padding: "1px 6px",
          cursor: "pointer",
          transition: "all 150ms ease",
          whiteSpace: "nowrap",
          minWidth: "42px",
          background: hasValue ? "color-mix(in srgb, var(--color-travel) 8%, var(--color-surface))" : "var(--color-surface-subtle)",
          border: `1px solid ${hasValue ? "color-mix(in srgb, var(--color-travel) 20%, var(--color-surface-border))" : "var(--color-surface-border)"}`,
          color: hasValue ? "var(--color-travel)" : "var(--color-ink-faint)",
        }}
      >
        {fmtHM(value)}
      </button>
      {hovering && (
        <button
          onClick={(e) => { e.stopPropagation(); adjust(0.25); }}
          style={{
            position: "absolute",
            right: "2px",
            width: "20px",
            height: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            fontSize: "12px",
            fontWeight: "800",
            cursor: "pointer",
            zIndex: 10,
            background: "var(--color-ink)",
            color: "var(--color-surface)",
            border: "none",
            padding: 0,
            boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
            transition: "transform 100ms ease",
          }}
          onMouseDown={(e) => { (e.target as HTMLElement).style.transform = "scale(0.9)"; }}
          onMouseUp={(e) => { (e.target as HTMLElement).style.transform = "scale(1)"; }}
        >
          +
        </button>
      )}
    </div>
  );
}

/* ── Main Chart ─────────────────────────────────────────────── */

export default function SoCTrajectoryChart({
  trajectory,
  lowestSoc,
  tripDays,
  usableWh,
  dayDrive,
  onSetDayDrive,
  onSetDayDriveBatch,
  dcdcAmps,
  driveWhPerHour,
  ghostTrajectory,
  withPortableTrajectory,
  portableStowed = false,
  scenario = "weekend",
  noSolarDays = new Set(),
  onToggleNoSolarDay,
  startingSoC,
  onStartingSoCChange,
  seasonColor,
}: Props) {
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  const [editingSoC, setEditingSoC] = useState(false);
  const [socText, setSocText] = useState("");

  const labelInterval = 1;
  const isFulltime = scenario === "fulltime";
  const hasDcDc = dcdcAmps > 0;

  // Use full trajectory for all scenarios — no downsampling
  const sampled: SimulationDay[] = useMemo(() => {
    return trajectory;
  }, [trajectory]);

  // ── Chart dimensions ──
  const WIDTH = tripDays > 10 ? 900 : 720;

  // Layout (top to bottom):
  //   0..44     → sun/cloud icon row (icons at y=36, r=9 → 27..45)
  //   44..44+CHART_H → actual chart area (SoC line, bars)
  //   44+CHART_H..   → bottom labels + driving pills + label

  const ICON_CY = 36;           // sun/cloud icon center y
  const CHART_TOP = 46;         // where SoC chart area starts
  const CHART_H = 130;          // main SoC line area height

  const PADDING = { top: CHART_TOP, right: 72, bottom: 14, left: 56 };
  const CHART_W = WIDTH - PADDING.left - PADDING.right;

  const LABEL_GAP = 12;
  const DRIVE_PILL_H = 28;
  const DRIVE_LABEL_GAP = 12;

  const labelY = PADDING.top + CHART_H + LABEL_GAP;          // X labels
  const DRIVE_PILL_Y = labelY + 6;                           // drive pills below X labels
  const DRIVE_LABEL_Y = DRIVE_PILL_Y + DRIVE_PILL_H + DRIVE_LABEL_GAP;  // "DRIVING TIME" label

  const AXIS_LABEL_OFFSET = 20;
  const AXIS_FONT = 10;

  const SVG_H = DRIVE_LABEL_Y + PADDING.bottom;

  const scaleY = (soc: number) => PADDING.top + CHART_H - (soc / 100) * CHART_H;
  const scaleX = (idx: number) => PADDING.left + (idx / (sampled.length - 1 || 1)) * CHART_W;

  // ── Unified line builder — handles sampling, zero-crossing, and dot ──
  function buildLineData(srcTrajectory: SimulationDay[]) {
    // Find zero crossing
    let zcInfo: { dayIndex: number; prevDayIndex: number; currDayIndex: number } | null = null;
    for (let i = 1; i < srcTrajectory.length; i++) {
      const prev = srcTrajectory[i - 1];
      const curr = srcTrajectory[i];
      if (prev.soc > 0 && curr.soc <= 0) {
        const drop = prev.soc - curr.soc;
        const fraction = drop > 0 ? prev.soc / drop : 0;
        zcInfo = { dayIndex: prev.day + fraction, prevDayIndex: prev.day, currDayIndex: curr.day };
        break;
      }
    }

    // Use full trajectory — no downsampling
    const gs = srcTrajectory;

    const points: string[] = gs.map((d, i) => `${scaleX(i)},${scaleY(d.soc)}`);
    let zcDot: { x: number; y: number; dayIndex: number } | null = null;

    if (zcInfo && zcInfo.currDayIndex <= tripDays) {
      const trIdx = srcTrajectory.findIndex((d) => d.day === zcInfo.prevDayIndex);
      if (trIdx >= 0 && trIdx < srcTrajectory.length - 1) {
        const nextDay = srcTrajectory[trIdx + 1].day;
        const fraction = zcInfo.dayIndex - zcInfo.prevDayIndex;
        const startIdx = gs.findIndex((s) => s.day === zcInfo.prevDayIndex);
        const endIdx = gs.findIndex((s) => s.day === nextDay);
        if (startIdx >= 0 && endIdx >= 0 && endIdx > startIdx) {
          const x = scaleX(startIdx) + (scaleX(endIdx) - scaleX(startIdx)) * fraction;
          const y = scaleY(0);
          const keepIdx = startIdx + 1;
          const newPoints = points.slice(0, keepIdx);
          newPoints.push(`${x},${y}`);
          zcDot = { x, y, dayIndex: zcInfo.dayIndex };
          return { points: newPoints.join(" "), zcDot, sampled: gs };
        }
      }
    }
    return { points: points.join(" "), zcDot, sampled: gs };
  }

  const mainLine = useMemo(() => buildLineData(trajectory), [trajectory]);
  const upperLine = useMemo(() => withPortableTrajectory ? buildLineData(withPortableTrajectory) : mainLine, [withPortableTrajectory]);
  const lowerLine = useMemo(() => ghostTrajectory ? buildLineData(ghostTrajectory) : mainLine, [ghostTrajectory]);

  const lineColor = lowestSoc >= 50
    ? "var(--color-success)"
    : lowestSoc >= 30
      ? "var(--color-warning)"
      : "var(--color-danger)";

  // Day boundary lines between columns
  const dayBoundaries = sampled.slice(0, -1).map((_, i) => (scaleX(i) + scaleX(i + 1)) / 2);

  // Column bounds for a given sampled index (full day width)
  const getColBounds = (idx: number) => {
    const left = idx === 1 ? PADDING.left : scaleX(idx - 1);
    const right = idx === sampled.length - 1 ? PADDING.left + CHART_W : scaleX(idx);
    return { left, right, center: (left + right) / 2 };
  };

  // ── Ribbon polygon — fill between upper and lower edges ──
  const ribbonPath = useMemo(() => {
    if (upperLine === lowerLine) return null;
    const upperPts = upperLine.sampled;
    const lowerPts = lowerLine.sampled;
    const len = Math.min(upperPts.length, lowerPts.length);
    const upper: string[] = [];
    const lower: string[] = [];
    for (let i = 0; i < len; i++) {
      const upperSoc = Math.max(0, upperPts[i].soc);
      const lowerSoc = Math.max(0, lowerPts[i].soc);
      upper.push(`${scaleX(i)},${scaleY(upperSoc)}`);
      lower.push(`${scaleX(i)},${scaleY(lowerSoc)}`);
    }
    return `${upper.join(" ")} ${[...lower].reverse().join(" ")}`;
  }, [upperLine, lowerLine]);

  // ── Daily energy scale for right axis ──
  // Scale = maxLoad × 2, accommodating total generation if it exceeds that.
  const { maxLoad, maxCharge } = useMemo(() => {
    let maxLoad = 0;
    let maxCharge = 0;
    for (let d = 1; d <= tripDays; d++) {
      const simDay = trajectory.find((s) => s.day === d);
      if (simDay) {
        maxLoad = Math.max(maxLoad, simDay.loadWh);
        maxCharge = Math.max(maxCharge, simDay.solarWh + simDay.driveWh);
      }
    }
    if (maxLoad === 0) {
      const firstDay = trajectory.find((s) => s.day === 1);
      if (firstDay) {
        maxLoad = Math.max(firstDay.loadWh, 1);
        maxCharge = firstDay.solarWh + firstDay.driveWh;
      }
    }
    return { maxLoad: maxLoad || 1, maxCharge };
  }, [trajectory, tripDays]);

  const niceMaxEnergy = useMemo(() => {
    return Math.max(maxLoad * 2, maxCharge);
  }, [maxLoad, maxCharge]);

  // Right axis tick values (daily energy scale)
  const energyTicks = [0, 25, 50, 75, 100].map((pct) =>
    Math.round((pct / 100) * niceMaxEnergy)
  );

  // Drive charge per day for tooltip
  const driveInfoPerDay = useMemo(() => {
    const map: Record<number, { totalWh: number }> = {};
    for (let d = 1; d <= tripDays; d++) {
      const block = dayDrive?.[d] ?? { total: 0 };
      const total = block.total ?? 0;
      map[d] = { totalWh: Math.round(total * driveWhPerHour) };
    }
    return map;
  }, [dayDrive, tripDays, driveWhPerHour]);

  // Use short labels for many days
  const useShortLabels = tripDays > 5;

  // Format energy value for axis labels
  const fmtEnergyAxis = (wh: number): string => {
    if (wh >= 1000) return `${(wh / 1000).toFixed(wh >= 10000 ? 0 : 1)}k`;
    return `${wh}`;
  };

  // Intercept drive changes
  const handleSetDayDrive = useCallback((day: number, block: DayDriveBlock) => {
    onSetDayDrive(day, block);
  }, [onSetDayDrive]);



  // Base Y for bars — sits on the chart baseline (bottom of chart area)
  const barBaseY = PADDING.top + CHART_H;

  // Determine which line is current (solid) vs alternate (faint)
  const hasRibbon = upperLine !== lowerLine;
  const currentIsUpper = !portableStowed;

  // ── Editable starting SoC handlers ──
  const openSoCEdit = () => {
    if (!onStartingSoCChange) return;
    setSocText(String(startingSoC ?? 100));
    setEditingSoC(true);
  };

  const saveSoC = () => {
    const parsed = parseInt(socText.replace(/[^0-9]/g, ""), 10);
    const clamped = Math.max(0, Math.min(100, isNaN(parsed) ? (startingSoC ?? 100) : parsed));
    onStartingSoCChange?.(clamped);
    setEditingSoC(false);
  };

  const handleSoCKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); saveSoC(); }
    if (e.key === "Escape") { setEditingSoC(false); }
  };

  return (
    <div className="w-full overflow-x-auto">
      {/* ── Chart Header: Title + Legend ── */}
      <div className="flex items-center justify-between mb-1 min-w-[320px]">
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
            SoC Trajectory
          </p>
          {editingSoC ? (
            <input
              type="text"
              value={socText}
              onChange={(e) => setSocText(e.target.value)}
              onBlur={saveSoC}
              onKeyDown={handleSoCKeyDown}
              autoFocus
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full w-12 text-center"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-surface-border)",
                color: "var(--color-ink)",
                outline: "none",
              }}
            />
          ) : (
            <button
              onClick={openSoCEdit}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap cursor-pointer transition-all hover:opacity-80"
              style={{
                background: seasonColor
                  ? `color-mix(in srgb, ${seasonColor} 10%, transparent)`
                  : "color-mix(in srgb, var(--color-success) 10%, transparent)",
                color: seasonColor ?? "var(--color-success)",
                border: `1px solid ${seasonColor ? `color-mix(in srgb, ${seasonColor} 20%, transparent)` : "color-mix(in srgb, var(--color-success) 20%, transparent)"}`,
              }}
            >
              Start: {startingSoC ?? 100}%
              <i className="ri-pencil-line text-[8px] ml-0.5" />
            </button>
          )}
          {hasRibbon && (
            <span className="text-[8px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
              <span style={{ borderBottom: "2px solid " + lineColor }}>solid</span>
              {" = "}{currentIsUpper ? "with portable" : "without portable"}
            </span>
          )}
        </div>
        {/* ── Legend ── */}
        <div className="flex items-center gap-3">
          {hasRibbon && (
            <div className="flex items-center gap-1">
              <div style={{ width: 10, height: 6, borderRadius: 1, background: "color-mix(in srgb, var(--color-warning) 25%, transparent)" }} />
              <span className="text-[9px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>Portable boost</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <div style={{ width: 8, height: 6, borderRadius: 1, background: seasonColor ?? "var(--color-danger)", opacity: 0.8 }} />
            <span className="text-[9px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>Load used</span>
          </div>
          <div className="flex items-center gap-1">
            <div style={{ width: 8, height: 6, borderRadius: 1, background: seasonColor ?? "var(--color-success)", opacity: 0.7 }} />
            <span className="text-[9px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>Generation</span>
          </div>
        </div>
      </div>

      {/* ── SVG Chart ── */}
      <svg
        viewBox={`0 0 ${WIDTH} ${SVG_H}`}
        className="w-full h-auto min-w-[320px]"
        onMouseLeave={() => setHoverDay(null)}
      >
        {/* Background */}
        <rect x={0} y={0} width={WIDTH} height={SVG_H} rx={8} fill="var(--color-surface-subtle)" />

        {/* Alternating day columns — tinted when no-solar */}
        {sampled.slice(1).map((d, relIdx) => {
          const idx = relIdx + 1;
          const { left, right } = getColBounds(idx);
          const blockW = right - left;
          const isNoSolar = noSolarDays.has(d.day);
          const isEven = d.day % 2 === 0;
          return (
            <rect
              key={`block-${d.day}`}
              x={left}
              y={PADDING.top}
              width={Math.max(0, blockW)}
              height={CHART_H}
              fill={
                isNoSolar
                  ? "color-mix(in srgb, var(--color-ink-faint) 12%, transparent)"
                  : isEven
                    ? "color-mix(in srgb, var(--color-primary) 3%, transparent)"
                    : "transparent"
              }
            />
          );
        })}

        {/* Day boundary lines */}
        {dayBoundaries.map((bx, i) => (
          <line
            key={`bound-${i}`}
            x1={bx} y1={PADDING.top} x2={bx} y2={PADDING.top + CHART_H}
            stroke="var(--color-surface-border)"
            strokeWidth={0.5}
            strokeDasharray="2,3"
            opacity={0.5}
          />
        ))}

        {/* Grid lines + Y labels (left: %, right: daily energy kWh) */}
        {[0, 25, 50, 75, 100].map((pct, ti) => (
          <g key={pct}>
            <line
              x1={PADDING.left} y1={scaleY(pct)}
              x2={WIDTH - PADDING.right} y2={scaleY(pct)}
              stroke="var(--color-surface-border)"
              strokeWidth={0.5}
              strokeDasharray={pct === 0 ? "" : "2,2"}
            />
            {/* Left axis: SoC % */}
            <text
              x={PADDING.left - AXIS_LABEL_OFFSET}
              y={scaleY(pct) + 3}
              textAnchor="end"
              fontSize={AXIS_FONT}
              fill="var(--color-ink-faint)"
              fontWeight="700"
            >
              {pct}%
            </text>
            {/* Right axis: daily energy kWh */}
            <text
              x={WIDTH - PADDING.right + AXIS_LABEL_OFFSET}
              y={scaleY(pct) + 3}
              textAnchor="start"
              fontSize={AXIS_FONT}
              fill="var(--color-ink-faint)"
              fontWeight="600"
            >
              {fmtEnergyAxis(energyTicks[ti])}
            </text>
          </g>
        ))}

        {/* Axis labels — left: SoC %, right: kWh/day */}
        <text
          x={PADDING.left - AXIS_LABEL_OFFSET}
          y={PADDING.top - 18}
          textAnchor="end"
          fontSize={AXIS_FONT}
          fill="var(--color-ink-faint)"
          fontWeight="700"
        >
          SoC %
        </text>
        <text
          x={WIDTH - PADDING.right + AXIS_LABEL_OFFSET}
          y={PADDING.top - 18}
          textAnchor="start"
          fontSize={AXIS_FONT}
          fill="var(--color-ink-faint)"
          fontWeight="600"
        >
          kWh/day
        </text>

        {/* ── No-solar toggle icons — centered on each column, above the chart area ── */}
        {onToggleNoSolarDay && Array.from({ length: tripDays }, (_, i) => i + 1).map((dayNum) => {
          const idx = sampled.findIndex((s) => s.day === dayNum);
          if (idx <= 0) return null;
          const { center } = getColBounds(idx);
          const isNoSolar = noSolarDays.has(dayNum);
          const iconCY = ICON_CY;

          return (
            <g
              key={`nosolar-${dayNum}`}
              style={{ cursor: "pointer" }}
              onClick={() => onToggleNoSolarDay(dayNum)}
            >
              <circle
                cx={center}
                cy={iconCY}
                r={9}
                fill={isNoSolar ? "color-mix(in srgb, var(--color-ink-faint) 15%, var(--color-surface))" : "var(--color-surface)"}
                stroke={isNoSolar ? "var(--color-ink-faint)" : "var(--color-surface-border)"}
                strokeWidth={0.8}
              />
              {/* Sun icon */}
              {!isNoSolar && (
                <g transform={`translate(${center - 6}, ${iconCY - 6})`}>
                  <svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="4.5" fill="var(--color-warning)" />
                    <path
                      d="M12 2.5v2.5M12 19v2.5M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2.5 12h2.5M19 12h2.5M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"
                      stroke="var(--color-warning)"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                    />
                  </svg>
                </g>
              )}
              {/* Cloud icon */}
              {isNoSolar && (
                <g transform={`translate(${center - 6}, ${iconCY - 6})`}>
                  <svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                    <path
                      d="M18.5 12.5a4.5 4.5 0 0 0-8.6-1.5A4 4 0 1 0 6 18h11a3.5 3.5 0 0 0 1.5-6.7 4.5 4.5 0 0 0 0 1.2z"
                      fill="var(--color-ink-faint)"
                    />
                  </svg>
                </g>
              )}
            </g>
          );
        })}

        {/* ── Daily load & generation bars — inside the chart area, behind the SoC line ── */}
        {sampled.slice(1).map((d, relIdx) => {
          const idx = relIdx + 1;
          const { left, right } = getColBounds(idx);
          const colW = right - left;
          const simDay = trajectory.find((s) => s.day === d.day);
          const totalGenWh = (simDay?.solarWh ?? 0) + (simDay?.driveWh ?? 0);
          const loadWh = simDay?.loadWh ?? 0;
          const startSocDay = idx > 0 ? (trajectory[idx - 1]?.soc ?? 100) : 100;
          const maxAbsorbableWh = ((100 - startSocDay) / 100) * usableWh + loadWh;
          const cappedGenWh = Math.min(totalGenWh, Math.max(0, maxAbsorbableWh));

          const totalGenH = Math.max(2, Math.min(CHART_H, Math.round((cappedGenWh / niceMaxEnergy) * CHART_H)));
          const loadH = Math.max(2, Math.min(CHART_H, Math.round((loadWh / niceMaxEnergy) * CHART_H)));

          const barW = Math.max(2, (colW / 2) - 3);
          const barLeft = left + (colW - barW * 2 - 2) / 2;

              const loadFill = seasonColor
                ? `color-mix(in srgb, ${seasonColor} 60%, var(--color-ink-faint))`
                : "var(--color-danger)";
              const genFill = seasonColor ?? "var(--color-success)";
              return (
            <g key={`bars-${d.day}`}>
              <rect
                x={barLeft}
                y={barBaseY - loadH}
                width={barW}
                height={loadH}
                rx={1.5}
                fill={loadFill}
                opacity={0.4}
              />
              <rect
                x={barLeft + barW + 2}
                y={barBaseY - totalGenH}
                width={barW}
                height={totalGenH}
                rx={1.5}
                fill={genFill}
                opacity={0.7}
              />
            </g>
          );
        })}

        {/* ── Ribbon fill between upper and lower edges ── */}
        {ribbonPath && (
          <polygon
            points={ribbonPath}
            fill="color-mix(in srgb, var(--color-warning) 12%, transparent)"
            stroke="none"
          />
        )}

        {/* ── Current state line — solid 2px ── */}
        <polyline
          points={mainLine.points}
          fill="none"
          stroke={lineColor}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={1}
        />

        {/* ── Alternate edge line — thin 1px, 20% opacity ── */}
        {hasRibbon && (
          <polyline
            points={currentIsUpper ? lowerLine.points : upperLine.points}
            fill="none"
            stroke={lineColor}
            strokeWidth={1}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.2}
          />
        )}

        {/* ── Zero-crossing termination dot — current state ── */}
        {mainLine.zcDot && (
          <g>
            <circle
              cx={mainLine.zcDot.x}
              cy={mainLine.zcDot.y}
              r={5}
              fill="var(--color-danger)"
              stroke="var(--color-card)"
              strokeWidth={2}
            />
            <circle
              cx={mainLine.zcDot.x}
              cy={mainLine.zcDot.y}
              r={8}
              fill="none"
              stroke="var(--color-danger)"
              strokeWidth={1}
              opacity={0.4}
            />
            <line
              x1={mainLine.zcDot.x}
              y1={mainLine.zcDot.y}
              x2={mainLine.zcDot.x}
              y2={PADDING.top + CHART_H}
              stroke="var(--color-danger)"
              strokeWidth={1}
              strokeDasharray="3,2"
              opacity={0.3}
            />
            <text
              x={mainLine.zcDot.x}
              y={mainLine.zcDot.y - 10}
              textAnchor="middle"
              fontSize={8}
              fill="var(--color-danger)"
              fontWeight="700"
            >
              {`0% · Day ${mainLine.zcDot.dayIndex.toFixed(1)}`}
            </text>
          </g>
        )}

        {/* ── Ghost zero-crossing termination dot — alternate state ── */}
        {hasRibbon && (currentIsUpper ? lowerLine.zcDot : upperLine.zcDot) && (
          <g>
            <circle
              cx={(currentIsUpper ? lowerLine.zcDot : upperLine.zcDot).x}
              cy={(currentIsUpper ? lowerLine.zcDot : upperLine.zcDot).y}
              r={4}
              fill="var(--color-ink-faint)"
              stroke="var(--color-card)"
              strokeWidth={1.5}
            />
            <text
              x={(currentIsUpper ? lowerLine.zcDot : upperLine.zcDot).x}
              y={(currentIsUpper ? lowerLine.zcDot : upperLine.zcDot).y - 8}
              textAnchor="middle"
              fontSize={7}
              fill="var(--color-ink-faint)"
              fontWeight="700"
            >
              {`0% · Day ${(currentIsUpper ? lowerLine.zcDot : upperLine.zcDot).dayIndex.toFixed(1)}`}
            </text>
          </g>
        )}

        {/* X labels — centered on each day column */}
        {sampled.map((d, i) => {
          const isLast = i === sampled.length - 1;
          const showLabel = (i % labelInterval === 0) || isLast;
          if (!showLabel) return null;

          const xPos = d.day === 0 ? scaleX(0) : getColBounds(i).center;

          return (
            <text
              key={`lbl-${d.day}`}
              x={xPos}
              y={labelY}
              textAnchor="middle"
              fontSize={d.day === 0 ? "10" : "9"}
              fill={d.day === 0 ? "var(--color-ink-muted)" : "var(--color-ink-faint)"}
              fontWeight={d.day === 0 ? "800" : "600"}
            >
              {d.day === 0 ? "Start" : useShortLabels ? `D${d.day}` : `Day ${d.day}`}
            </text>
          );
        })}

        {/* ── Driving time pills — bottom strip, centered on each column ── */}
        {!isFulltime && hasDcDc && (
          <>
            {Array.from({ length: tripDays }, (_, i) => i + 1).map((dayNum) => {
              const idx = sampled.findIndex((s) => s.day === dayNum);
              if (idx <= 0) return null;
              const { center } = getColBounds(idx);
              const block = dayDrive?.[dayNum] ?? { total: 0 };
              const PILL_W = 66;
              return (
                <foreignObject
                  key={`drive-pill-${dayNum}`}
                  x={center - PILL_W / 2}
                  y={DRIVE_PILL_Y}
                  width={PILL_W}
                  height={DRIVE_PILL_H}
                >
                  <DrivePill
                    value={block.total ?? 0}
                    onChange={(v) => handleSetDayDrive(dayNum, { total: v })}
                  />
                </foreignObject>
              );
            })}
          </>
        )}

        {/* Fulltime driving pills — also in bottom strip */}
        {isFulltime && hasDcDc && (
          <>
            {Array.from({ length: tripDays }, (_, i) => i + 1).map((dayNum) => {
              const idx = sampled.findIndex((s) => s.day === dayNum);
              if (idx <= 0) return null;
              const { center } = getColBounds(idx);
              const block = dayDrive?.[dayNum] ?? { total: 0 };
              const PILL_W = 66;
              return (
                <foreignObject
                  key={`drive-pill-ft-${dayNum}`}
                  x={center - PILL_W / 2}
                  y={DRIVE_PILL_Y}
                  width={PILL_W}
                  height={DRIVE_PILL_H}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%" }}>
                    <DrivePill
                      value={block.total ?? 0}
                      onChange={(v) => handleSetDayDrive(dayNum, { total: v })}
                    />
                  </div>
                </foreignObject>
              );
            })}
          </>
        )}

        {/* ── Driving time label — at bottom, below the pills ── */}
        {!isFulltime && hasDcDc && (
          <text
            x={PADDING.left}
            y={DRIVE_LABEL_Y}
            fontSize={7}
            fill="var(--color-ink-faint)"
            fontWeight="700"
          >
            DRIVING TIME (HR/DAY)
          </text>
        )}
        {isFulltime && hasDcDc && (
          <text
            x={PADDING.left}
            y={DRIVE_LABEL_Y}
            fontSize={7}
            fill="var(--color-ink-faint)"
            fontWeight="700"
          >
            DRIVING TIME (HR/DAY)
          </text>
        )}

        {/* Hover tooltip */}
        {hoverDay != null && (() => {
          const d = sampled.find((s) => s.day === hoverDay);
          if (!d) return null;
          const idx = sampled.findIndex((s) => s.day === hoverDay);
          const x = scaleX(idx);
          const y = scaleY(d.soc);
          const driveInfo = d.day > 0 ? driveInfoPerDay[d.day] : null;
          const totalGenWh = (d.solarWh ?? 0) + (d.driveWh ?? 0);
          const lines = d.day === 0
            ? [`Start: ${Math.round(d.soc)}%`]
            : [
                `Day ${d.day} · ${Math.round(d.soc)}%`,
                `Total: ${totalGenWh >= 1000 ? `${(totalGenWh / 1000).toFixed(1)}kWh` : `${totalGenWh}Wh`}`,
                `Charge: ${d.chargeWh >= 1000 ? `${(d.chargeWh / 1000).toFixed(1)}kWh` : `${d.chargeWh}Wh`}`,
                `  Solar: ${d.solarWh >= 1000 ? `${(d.solarWh / 1000).toFixed(1)}kWh` : `${d.solarWh}Wh`}`,
                ...(driveInfo && driveInfo.totalWh > 0 ? [`  Drive: +${driveInfo.totalWh >= 1000 ? `${(driveInfo.totalWh / 1000).toFixed(1)}kWh` : `${driveInfo.totalWh}Wh`}`] : []),
                `Load: ${d.loadWh >= 1000 ? `${(d.loadWh / 1000).toFixed(1)}kWh` : `${d.loadWh}Wh`}`,
                `Net: ${d.netWh >= 0 ? "+" : ""}${d.netWh >= 1000 ? `${(d.netWh / 1000).toFixed(1)}kWh` : `${d.netWh}Wh`}`,
              ];
          const tW = 110;
          const tH = lines.length * 11 + 10;
          const tx = Math.min(x + 8, WIDTH - tW - 6);
          const ty = Math.max(y - tH - 6, 6);
          return (
            <g>
              <rect x={tx} y={ty} width={tW} height={tH} rx={5} fill="var(--color-ink)" opacity={0.94} />
              {lines.map((line, li) => (
                <text key={li} x={tx + 7} y={ty + 13 + li * 11} fontSize="8" fill="var(--color-surface)" fontWeight="600">{line}</text>
              ))}
              <line x1={x} y1={y} x2={x} y2={ty + tH} stroke="var(--color-ink)" strokeWidth={0.5} strokeDasharray="2,2" opacity={0.4} />
            </g>
          );
        })()}
      </svg>

    </div>
  );
}