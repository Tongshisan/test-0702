import { hapticManager } from "@/lib/hapticManager";
import { useRef, useCallback, useState, useMemo, useEffect } from "react";
import type { TimelineBar, TimeSegment } from "./types";
import { fmtHour, segmentDuration, isAlwaysOn, clampHour, isStartupHour } from "./utils";

// ═══════════════════════════════════════════════════════════════
//  5-minute grid snap
// ═══════════════════════════════════════════════════════════════
const SNAP_MINUTES = 5;
const SNAP_HOURS = SNAP_MINUTES / 60;

function snapToGrid(h: number): number {
  const minutes = Math.round(h * 60);
  const snapped = Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
  return Math.max(0, Math.min(24, snapped / 60));
}

// ═══════════════════════════════════════════════════════════════
//  Timeline compression: night hours are visually compressed
//  Day hours (06:00–22:00) get full width; night gets 0.45×
// ═══════════════════════════════════════════════════════════════
const NIGHT_HOURS = new Set([0, 1, 2, 3, 4, 5, 22, 23]);
const NIGHT_WEIGHT = 0.45;
const DAY_WEIGHT = 1.0;

function hourWeight(h: number): number {
  return NIGHT_HOURS.has(Math.floor(h % 24)) ? NIGHT_WEIGHT : DAY_WEIGHT;
}

function cumPos(h: number): number {
  const intH = Math.floor(h);
  const frac = h - intH;
  let pos = 0;
  for (let i = 0; i < intH; i++) {
    pos += hourWeight(i);
  }
  pos += frac * hourWeight(intH);
  return pos;
}

const TOTAL_UNITS = cumPos(24);

function hourToPct(h: number): number {
  return (cumPos(Math.max(0, Math.min(24, h))) / TOTAL_UNITS) * 100;
}

function pctToHour(pct: number): number {
  const target = (pct / 100) * TOTAL_UNITS;
  let pos = 0;
  for (let h = 0; h < 24; h++) {
    const w = hourWeight(h);
    if (pos + w >= target) {
      return snapToGrid(h + (target - pos) / w);
    }
    pos += w;
  }
  return snapToGrid(24);
}

function splitWrappingSegment(seg: TimeSegment): TimeSegment[] {
  if (seg.endHour < seg.startHour) {
    return [
      { startHour: seg.startHour, endHour: 24 },
      { startHour: 0, endHour: seg.endHour },
    ];
  }
  return [seg];
}

// ── Collapse adjacent hours into ranges for cleaner badges ──
function collapseAdjacentHours(hours: number[]): Array<{ start: number; end: number }> {
  if (hours.length === 0) return [];
  const sorted = [...hours].sort((a, b) => a - b);
  const ranges: Array<{ start: number; end: number }> = [];
  let start = sorted[0];
  let end = sorted[0];
  const TOLERANCE = 5 / 60 + 0.001;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] <= end + TOLERANCE) {
      end = sorted[i];
    } else {
      ranges.push({ start, end });
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push({ start, end });
  return ranges;
}

function coversHour(startHour: number, endHour: number, h: number): boolean {
  return endHour < startHour
    ? (h >= startHour || h < endHour)
    : (h >= startHour && h < endHour);
}

// ═══════════════════════════════════════════════════════════════
//  Props
// ═══════════════════════════════════════════════════════════════
interface TimelinePreviewProps {
  bars: TimelineBar[];
  onDragSegment: (barId: string, segIdx: number, newStartHour: number, newEndHour: number) => void;
  onAddSegment: (barId: string) => void;
  onEditSegment: (barId: string, segIdx: number) => void;
  onRemoveLoad?: (barId: string) => void;
  onRemoveSegment?: (barId: string, segIdx: number) => void;
  viewMode: "bars" | "stacked";
  capacityWatts?: number;
  highlightedBarId?: string | null;
  onHoverBar?: (barId: string | null) => void;
  onUndoLastDrag?: () => void;
  undoSnapshot?: { barId: string; previousSegments: TimeSegment[] } | null;
  /** Active season — used to tint the background time bands with seasonal color variants */
  activeSeason?: import("@/lib/seasonDetect").SeasonKey | null;
  /** Called during drag with live peak wattage so parent can update its summary bar */
  onLivePeakChange?: (peakW: number | null) => void;
}

// ═══════════════════════════════════════════════════════════════
//  Hour labels — show key hours: 0, 6, 12, 18, 24
//  IMPORTANT: must use the same 3-column grid as the bar rows so
//  the label percentages align with the track column, not full width
// ═══════════════════════════════════════════════════════════════
function HourLabels() {
  const markers = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  return (
    <div className="grid items-center gap-1 grid-cols-[5.5rem_minmax(0,1fr)_3rem] sm:grid-cols-[7rem_minmax(0,1fr)_4rem]">
      {/* label column — empty spacer */}
      <div />
      {/* track column — the only part that matters */}
      <div className="relative h-4 select-none pointer-events-none">
        {markers.map((h) => (
          <span
            key={h}
            className="absolute text-[8px] sm:text-[9px] font-bold transform -translate-x-1/2"
            style={{ color: "var(--color-ink-faint)", left: `${hourToPct(h)}%` }}
          >
            {h}
          </span>
        ))}
      </div>
      {/* actions column — empty spacer */}
      <div />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  Time-of-day bucket bands — match Power Consumption chart colours
// ═══════════════════════════════════════════════════════════════
// Season CSS vars — 4 variants per season so each band feels different
const SEASON_BAND_COLORS: Record<string, [string, string, string, string]> = {
  summer: [
    "var(--color-season-summer)",                              // morning — vivid
    "color-mix(in srgb, var(--color-season-summer) 25%, #fff)",   // afternoon — very pale
    "color-mix(in srgb, var(--color-season-summer) 55%, #cc4400)", // evening — burnt orange
    "color-mix(in srgb, var(--color-season-summer) 30%, #331100)",  // overnight — deep dark
  ],
  autumn: [
    "var(--color-season-autumn)",                              // morning — vivid
    "color-mix(in srgb, var(--color-season-autumn) 25%, #fff)",   // afternoon — very pale cream
    "color-mix(in srgb, var(--color-season-autumn) 55%, #772200)",  // evening — burnt sienna
    "color-mix(in srgb, var(--color-season-autumn) 30%, #220a00)",  // overnight — deep dark
  ],
  winter: [
    "var(--color-season-winter)",                              // morning — vivid
    "color-mix(in srgb, var(--color-season-winter) 25%, #fff)",   // afternoon — very pale ice
    "color-mix(in srgb, var(--color-season-winter) 55%, #334466)",  // evening — steel blue
    "color-mix(in srgb, var(--color-season-winter) 30%, #111822)",  // overnight — deep dark
  ],
  spring: [
    "var(--color-season-spring)",                              // morning — vivid
    "color-mix(in srgb, var(--color-season-spring) 25%, #fff)",   // afternoon — very pale mint
    "color-mix(in srgb, var(--color-season-spring) 55%, #556b2f)",  // evening — olive
    "color-mix(in srgb, var(--color-season-spring) 30%, #0f1f0f)",  // overnight — deep dark
  ],
};

// TIMELINE_BUCKETS reads from CSS vars so they respond to regional season changes
const TIMELINE_BUCKETS = [
  { start: 6,  end: 12, color: "var(--color-period-morning)",   label: "Morning",   opacity: 0.14, seasonIdx: 0 },
  { start: 12, end: 17, color: "var(--color-period-afternoon)", label: "Afternoon", opacity: 0.14, seasonIdx: 1 },
  { start: 17, end: 22, color: "var(--color-period-evening)",   label: "Evening",   opacity: 0.14, seasonIdx: 2 },
  { start: 22, end: 30, color: "var(--color-period-night)",     label: "Overnight", opacity: 0.16, seasonIdx: 3 },
];

function TimeBucketBands({ activeSeason }: { activeSeason?: import("@/lib/seasonDetect").SeasonKey | null }) {
  const seasonColors = activeSeason ? SEASON_BAND_COLORS[activeSeason] : null;
  return (
    <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden rounded-md">
      {TIMELINE_BUCKETS.map((bucket) => {
        const bandColor = seasonColors ? seasonColors[bucket.seasonIdx] : bucket.color;
        const bandOpacity = seasonColors ? 0.22 : bucket.opacity;
        const wraps = bucket.end > 24;
        if (!wraps) {
          const left = hourToPct(bucket.start);
          const right = hourToPct(bucket.end);
          return (
            <div
              key={bucket.label}
              className="absolute top-0 bottom-0"
              style={{
                left: `${left}%`,
                width: `${right - left}%`,
                background: bandColor,
                opacity: bandOpacity,
              }}
            />
          );
        }
        // Overnight wraps 22→24 + 0→6
        const left1 = hourToPct(bucket.start);
        const right2 = hourToPct(bucket.end - 24);
        return (
          <div key={bucket.label}>
            <div
              className="absolute top-0 bottom-0"
              style={{
                left: `${left1}%`,
                width: `${100 - left1}%`,
                background: bandColor,
                opacity: bandOpacity,
              }}
            />
            <div
              className="absolute top-0 bottom-0"
              style={{
                left: "0%",
                width: `${right2}%`,
                background: bandColor,
                opacity: bandOpacity,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  Vertical boundary lines at bucket edges (6, 12, 17, 22)
// ═══════════════════════════════════════════════════════════════
function BucketBoundaries() {
  const boundaries = [6, 12, 17, 22];
  return (
    <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden rounded-md">
      {boundaries.map((h) => (
        <div
          key={h}
          className="absolute top-0 bottom-0"
          style={{
            left: `${hourToPct(h)}%`,
            width: "1px",
            background: "var(--color-border)",
            opacity: 0.5,
          }}
        />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  Main component
// ═══════════════════════════════════════════════════════════════
export default function TimelinePreview({
  bars,
  onDragSegment,
  onAddSegment,
  onEditSegment,
  onRemoveLoad,
  onRemoveSegment,
  viewMode,
  capacityWatts,
  highlightedBarId,
  onHoverBar,
  onUndoLastDrag,
  undoSnapshot,
  activeSeason,
  onLivePeakChange,
}: TimelinePreviewProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  // Mobile detection at component level
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 640;
  });
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handler);
    handler();
    return () => window.removeEventListener("resize", handler);
  }, []);

  // Drag ref holds everything we need during a drag — no state updates until drop
  const dragRef = useRef<{
    barId: string;
    segIdx: number;
    startHour: number;
    endHour: number;
    dur: number;
    dragStartHour: number;
    trackWidth: number;
    trackLeft: number;
    pendingStart: number;
    pendingEnd: number;
    resizeEdge: "left" | "right" | null;
  } | null>(null);

  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<{ barId: string; segIdx: number; startHour: number; endHour: number } | null>(null);
  const [deletePickerBarId, setDeletePickerBarId] = useState<string | null>(null);

  // Keyboard focus state
  const [focusedSeg, setFocusedSeg] = useState<{ barId: string; segIdx: number } | null>(null);
  const [snapLine, setSnapLine] = useState<{ hour: number; label: string } | null>(null);
  const [peakChip, setPeakChip] = useState<{ peak: number; prevPeak: number; hour: number } | null>(null);

  const clickCandidateRef = useRef<{ barId: string; segIdx: number; startX: number; startY: number } | null>(null);
  const preDragPeakRef = useRef<{ peak: number; hour: number }>({ peak: 0, hour: 0 });

  const MIN_SEG_DURATION_HOURS = 0.08;

  // ── Close delete picker on outside click ──────────────────
  useEffect(() => {
    if (!deletePickerBarId) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(`[data-delete-picker="${deletePickerBarId}"]`)) {
        setDeletePickerBarId(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [deletePickerBarId]);

  // ── Keyboard nudge + focus ────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!focusedSeg) {
        if (e.key === "Tab" && bars.length > 0) {
          e.preventDefault();
          setFocusedSeg({ barId: bars[0].id, segIdx: 0 });
        }
        return;
      }
      const bar = bars.find((b) => b.id === focusedSeg.barId);
      if (!bar) return;
      const seg = bar.segments[focusedSeg.segIdx];
      if (!seg) return;

      if (e.key === "Tab") {
        e.preventDefault();
        const allSegs = bars.flatMap((b) => b.segments.map((_, i) => ({ barId: b.id, segIdx: i })));
        const idx = allSegs.findIndex((s) => s.barId === focusedSeg.barId && s.segIdx === focusedSeg.segIdx);
        const next = e.shiftKey ? (idx - 1 + allSegs.length) % allSegs.length : (idx + 1) % allSegs.length;
        setFocusedSeg(allSegs[next]);
        return;
      }

      const nudge = e.shiftKey ? 1.0 : 0.25;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const sign = e.key === "ArrowLeft" ? -1 : 1;
        const dur = segmentDuration(seg);
        const newStart = clampHour(seg.startHour + sign * nudge);
        const newEnd = (newStart + dur) > 24 ? (newStart + dur) - 24 : clampHour(newStart + dur);
        onDragSegment(bar.id, focusedSeg.segIdx, newStart, newEnd);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        onEditSegment(bar.id, focusedSeg.segIdx);
      }
      if (e.key === "Escape") {
        setFocusedSeg(null);
        setSnapLine(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [focusedSeg, bars, onDragSegment, onEditSegment]);

  // ── Click-vs-drag handler ─────────────────────────────────
  const handleMouseDown = useCallback((
    e: React.MouseEvent | React.TouchEvent,
    bar: TimelineBar,
    segIdx: number,
  ) => {
    // Mobile: disable drag, use tap-to-edit instead
    if (window.innerWidth < 640) {
      onEditSegment(bar.id, segIdx);
      return;
    }

    // Only prevent default if the event is cancelable (avoids passive listener warnings)
    if (e.cancelable) {
      e.preventDefault();
    }
    e.stopPropagation();

    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;

    const clientX = "touches" in e ? e.touches[0]?.clientX ?? 0 : e.clientX;
    const clientY = "touches" in e ? e.touches[0]?.clientY ?? 0 : e.clientY;
    const startPct = ((clientX - rect.left) / rect.width) * 100;
    const dragStartHour = pctToHour(startPct);
    const seg = bar.segments[segIdx];
    if (!seg) return;

    const dur = segmentDuration(seg);

    // Compute the pre-drag peak for live comparison
    let preDragPeak = 0;
    let preDragPeakHour = 0;
    const PEAK_STEP = 5 / 60;
    for (let h = 0; h < 24; h += PEAK_STEP) {
      let total = 0;
      for (const b of bars) {
        if (b.segments.some((s) => {
          const sH = s.startHour;
          const eH = s.endHour;
          return eH < sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        })) {
          total += b.watts;
        }
      }
      if (total > preDragPeak) { preDragPeak = total; preDragPeakHour = h; }
    }
    preDragPeakRef.current = { peak: preDragPeak, hour: preDragPeakHour };

    // ── Detect resize edge ────────────────────────────────────
    let resizeEdge: "left" | "right" | null = null;
    if (dur > MIN_SEG_DURATION_HOURS * 2) {
      const distFromStart = Math.abs(dragStartHour - seg.startHour);
      const distFromEnd = Math.abs(dragStartHour - seg.endHour);
      const RESIZE_THRESHOLD = 0.15; // ~9 minutes
      if (distFromStart < RESIZE_THRESHOLD && distFromStart < distFromEnd) {
        resizeEdge = "left";
      } else if (distFromEnd < RESIZE_THRESHOLD) {
        resizeEdge = "right";
      }
    }

    dragRef.current = {
      barId: bar.id,
      segIdx,
      startHour: seg.startHour,
      endHour: seg.endHour,
      dur,
      dragStartHour,
      trackWidth: rect.width,
      trackLeft: rect.left,
      pendingStart: seg.startHour,
      pendingEnd: seg.endHour,
      resizeEdge,
    };

    setFocusedSeg(null); // clear keyboard focus on mouse interaction

    // Register a click candidate — if user releases without moving much, it's a click
    clickCandidateRef.current = { barId: bar.id, segIdx, startX: clientX, startY: clientY };

    const handleMove = (ev: MouseEvent | TouchEvent) => {
      const d = dragRef.current;
      if (!d) return;

      const cx = "touches" in ev
        ? (ev.touches[0]?.clientX ?? 0)
        : ev.clientX;
      const cy = "touches" in ev
        ? (ev.touches[0]?.clientY ?? 0)
        : ev.clientY;
      if (cx === 0 && "touches" in ev) return;

      // Check if we should promote click candidate to drag
      const cc = clickCandidateRef.current;
      if (cc && cc.barId === d.barId && cc.segIdx === d.segIdx) {
        const dist = Math.hypot(cx - cc.startX, cy - cc.startY);
        if (dist > 5) {
          clickCandidateRef.current = null;
          hapticManager.trigger("lightClick");
          setDraggingKey(`${d.barId}-${d.segIdx}`);
          setDragPreview({ barId: d.barId, segIdx: d.segIdx, startHour: d.startHour, endHour: d.pendingEnd });
        } else {
          return;
        }
      }

      const cxPct = ((cx - d.trackLeft) / d.trackWidth) * 100;
      const cxHour = pctToHour(cxPct);
      const deltaHours = cxHour - d.dragStartHour;
      let newStart: number;
      let newEnd: number;

      if (d.resizeEdge === "left") {
        // Resize left edge: adjust startHour, anchor endHour
        const rawStart = clampHour(d.startHour + deltaHours);
        const gap = d.endHour < rawStart ? d.endHour + 24 - rawStart : d.endHour - rawStart;
        newStart = gap < MIN_SEG_DURATION_HOURS ? clampHour(d.endHour - MIN_SEG_DURATION_HOURS) : rawStart;
        newEnd = d.endHour;
      } else if (d.resizeEdge === "right") {
        // Resize right edge: adjust endHour, anchor startHour
        const rawEnd = clampHour(d.endHour + deltaHours);
        const gap = rawEnd < d.startHour ? rawEnd + 24 - d.startHour : rawEnd - d.startHour;
        newEnd = gap < MIN_SEG_DURATION_HOURS ? clampHour(d.startHour + MIN_SEG_DURATION_HOURS) : rawEnd;
        newStart = d.startHour;
      } else {
        // Move whole segment
        newStart = clampHour(d.startHour + deltaHours);
        newEnd = (newStart + d.dur) > 24
          ? (newStart + d.dur) - 24
          : clampHour(newStart + d.dur);
      }

      // ── Snap to other segments (move mode only) ──────────────
      if (!d.resizeEdge) {
        const SNAP_THRESHOLD_HOURS = 0.25;
        let snapHour: number | null = null;
        let snapLabel = "";
        let bestSnapDelta = SNAP_THRESHOLD_HOURS;

        for (const other of bars) {
          if (other.id === d.barId) continue;
          for (const s of other.segments) {
            for (const target of [s.startHour, s.endHour]) {
              const delta = Math.abs(newStart - target);
              if (delta < bestSnapDelta) {
                bestSnapDelta = delta;
                newStart = target;
                newEnd = (newStart + d.dur) > 24 ? (newStart + d.dur) - 24 : clampHour(newStart + d.dur);
                snapHour = target;
                // Explicit label for "after" vs "at" snaps
                const isEndSnap = target === s.endHour;
                snapLabel = isEndSnap
                  ? `after ${other.label} end`
                  : `${other.label} start`;
              }
            }
          }
        }
        setSnapLine(snapHour !== null ? { hour: snapHour, label: snapLabel } : null);
      }

      d.pendingStart = newStart;
      d.pendingEnd = newEnd;
      setDragPreview({ barId: d.barId, segIdx: d.segIdx, startHour: newStart, endHour: newEnd });

      // ── Live peak recalculation during drag ──────────────
      if (!d.resizeEdge) {
        const proposedSegs = bars.map((bar) => {
          if (bar.id !== d.barId) return bar;
          const newSegs = bar.segments.map((seg, idx) =>
            idx === d.segIdx
              ? { startHour: newStart, endHour: newEnd }
              : seg
          );
          return { ...bar, segments: newSegs };
        });

        let peak = 0;
        let peakHour = 0;
        const PEAK_STEP = 5 / 60;
        for (let h = 0; h < 24; h += PEAK_STEP) {
          let total = 0;
          for (const bar of proposedSegs) {
            if (bar.segments.some((s) => {
              const sH = s.startHour;
              const eH = s.endHour;
              return eH < sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
            })) {
              total += bar.watts;
            }
          }
          if (total > peak) { peak = total; peakHour = h; }
        }

        const prevPeak = preDragPeakRef.current.peak;

        setPeakChip({ peak, prevPeak, hour: peakHour });
        onLivePeakChange?.(peak);
      }
    };

    const handleUp = () => {
      const d = dragRef.current;
      const cc = clickCandidateRef.current;

      // If click candidate was never promoted to drag, treat as a click
      if (cc && d && cc.barId === d.barId && cc.segIdx === d.segIdx) {
        clickCandidateRef.current = null;
        dragRef.current = null;
        onEditSegment(d.barId, d.segIdx);
        window.removeEventListener("mousemove", handleMove);
        window.removeEventListener("mouseup", handleUp);
        window.removeEventListener("touchmove", handleMove);
        window.removeEventListener("touchend", handleUp);
        return;
      }

      if (d) {
        try {
          if (Math.abs(d.pendingStart - d.startHour) >= 0.05 || Math.abs(d.pendingEnd - d.endHour) >= 0.05) {
            onDragSegment(d.barId, d.segIdx, d.pendingStart, d.pendingEnd);
          }
        } catch {
          // Guard against any callback errors during drag end
        }
      }
      dragRef.current = null;
      setDraggingKey(null);
      setDragPreview(null);
      setSnapLine(null);
      setPeakChip(null);
      onLivePeakChange?.(null);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleUp);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    window.addEventListener("touchmove", handleMove, { passive: false });
    window.addEventListener("touchend", handleUp);
  }, [onDragSegment, onEditSegment, bars]);

  // ── Segment renderer ────────────────────────────────────────
  const renderSegment = (bar: TimelineBar, seg: TimeSegment, segIdx: number) => {
    const dur = segmentDuration(seg);
    const isShort = dur < 0.5;  // tiny segment — show dot not text
    const durationLabel = dur < 1
      ? `${Math.round(dur * 60)}m`
      : `${Math.round(dur * 10) / 10}h`;

    // Use drag preview position if this segment is currently being dragged
    const isDragging = draggingKey === `${bar.id}-${segIdx}`;
    const isGhost = draggingKey != null && draggingKey.startsWith(`${bar.id}-`) && !isDragging;
    const isFocused = focusedSeg?.barId === bar.id && focusedSeg?.segIdx === segIdx;
    const visualSeg = (isDragging && dragPreview && dragPreview.barId === bar.id && dragPreview.segIdx === segIdx)
      ? { startHour: dragPreview.startHour, endHour: dragPreview.endHour }
      : seg;

    const pieces = splitWrappingSegment(visualSeg);

    // Format start time for drag label
    const startTimeLabel = (() => {
      const h = Math.floor(visualSeg.startHour);
      const m = Math.round((visualSeg.startHour - h) * 60);
      const ampm = h >= 12 ? "pm" : "am";
      const hr = h % 12 || 12;
      return m === 0 ? `${hr}${ampm}` : `${hr}:${m.toString().padStart(2, "0")}${ampm}`;
    })();

    return (
      <>
        {pieces.map((piece, pieceIdx) => {
          const left = hourToPct(piece.startHour);
          const right = hourToPct(piece.endHour);
          const rawWidth = right - left;
          const visWidth = Math.max(rawWidth, 3.5);
          const tooNarrowForText = visWidth < 5; // under 5% track width — dot only
          const key = `${segIdx}-${pieceIdx}`;

          return (
            <div
              key={key}
              className={`absolute top-0 h-full select-none touch-none ${isMobile ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"} ${isDragging ? "opacity-70 z-10" : ""} ${isGhost ? "opacity-30" : ""} ${isFocused ? "ring-2 ring-white/80 rounded-sm z-20" : ""}`}
              style={{
                left: `${left}%`,
                width: `${visWidth}%`,
              }}
              aria-label={`${bar.label}: ${bar.watts}W, ${fmtHour(piece.startHour)} to ${fmtHour(piece.endHour)}`}
              title={`${durationLabel} · ${fmtHour(piece.startHour)}–${fmtHour(piece.endHour)}`}
              role="button"
              tabIndex={0}
              draggable={false}
              onDragStart={(e) => e.preventDefault()}
              onMouseDown={(e) => handleMouseDown(e, bar, segIdx)}
              onTouchStart={(e) => handleMouseDown(e, bar, segIdx)}
            >
              <div
                className={`h-full w-full rounded-sm flex items-center justify-center relative ${isAlwaysOn(bar) ? "border border-dashed border-white/40" : ""}`}
                style={{ background: bar.color }}
              >
                {/* Start time label above bar during drag */}
                {isDragging && pieceIdx === 0 && (
                  <div
                    className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-black px-1.5 py-0.5 rounded-full pointer-events-none z-30 shadow-sm"
                    style={{ background: bar.color, color: "#fff", opacity: 0.95 }}
                  >
                    {startTimeLabel}
                  </div>
                )}
                {/* Duration label only for short segments that fit the text, hidden for wider ones to avoid overflow */}
                {isShort && !tooNarrowForText && (
                  <span className="h-full inline-flex items-center justify-center text-[9px] font-bold text-white whitespace-nowrap px-1 leading-none">
                    {durationLabel}
                  </span>
                )}
                {/* Dot marker for very short or very narrow segments */}
                {(isShort && tooNarrowForText) || (tooNarrowForText) ? (
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-white shadow-sm ring-1 ring-white/30" />
                ) : null}
              </div>
            </div>
          );
        })}
      </>
    );
  };

  // ── Derive effective bars (applying drag preview positions so surge lines move live) ──
  const effectiveBars = useMemo(() => {
    if (!dragPreview) return bars;
    return bars.map((bar) => {
      if (bar.id !== dragPreview.barId) return bar;
      const newSegs = bar.segments.map((seg, idx) =>
        idx === dragPreview.segIdx
          ? { startHour: dragPreview.startHour, endHour: dragPreview.endHour }
          : seg
      );
      return { ...bar, segments: newSegs };
    });
  }, [bars, dragPreview]);

  // ── Capacity line helper ─────────────────────────────────
  function CapacityLine({
    hour,
    color,
  }: {
    hour: number;
    color: string;
  }) {
    return (
      <div
        className="absolute top-0 bottom-0 z-10 pointer-events-none"
        style={{ left: `${hourToPct(hour)}%`, transform: "translateX(-50%)" }}
      >
        <div className="h-full rounded-full" style={{ width: "2px", background: color, opacity: 0.45 }} />
      </div>
    );
  }

  // ── Bar renderer ────────────────────────────────────────────
  const renderBar = (bar: TimelineBar) => {
    const alwaysOn = isAlwaysOn(bar);
    const segCount = bar.segments.length;
    const showDeletePicker = deletePickerBarId === bar.id;
    const isHighlighted = highlightedBarId === bar.id;

    return (
      <div
        key={bar.id}
        className={`relative grid items-center gap-1 min-w-0 py-1 sm:py-1.5 grid-cols-[5.5rem_minmax(0,1fr)_3rem] sm:grid-cols-[7rem_minmax(0,1fr)_4rem] border-b last:border-b-0 group ${isHighlighted ? "rounded-md" : ""}`}
        style={{
          borderColor: "color-mix(in srgb, var(--color-border) 50%, transparent)",
          background: isHighlighted ? "color-mix(in srgb, var(--color-learn) 6%, transparent)" : undefined,
        }}
        onMouseEnter={() => onHoverBar?.(bar.id)}
        onMouseLeave={() => onHoverBar?.(null)}
      >
        {/* Label — name + wattage + dailyWh stacked */}
        <div className="flex flex-col justify-center min-w-0 overflow-hidden pr-1">
          <div className="flex items-center gap-1 min-w-0">
            <i className={`${bar.icon} text-[9px] flex-shrink-0`} style={{ color: bar.color }} />
            <span
              className="text-[10px] sm:text-[11px] font-bold leading-tight truncate"
              style={{ color: "var(--color-ink-muted)" }}
              title={bar.label}
            >
              {bar.label}
            </span>
            {alwaysOn && (
              <span className="text-[8px] font-bold px-1 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-surface))", color: "var(--color-ink-faint)" }} title="Always on — runs 24/7">
                <i className="ri-infinity-line" />
              </span>
            )}
            {bar.usesPerDay != null && bar.usesPerDay > 1 && (
              <span
                className="text-[8px] font-bold px-1 py-0.5 rounded-full flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}
                title={`Runs ${bar.usesPerDay} times per day`}
              >
                {bar.usesPerDay}×/day
              </span>
            )}
          </div>
          <span className="text-[9px] font-semibold leading-none mt-0.5" style={{ color: bar.color }}>
            {bar.watts}W {bar.dailyWh != null && bar.dailyWh > 0 ? `· ${bar.dailyWh >= 1000 ? `${(bar.dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(bar.dailyWh)}Wh`}` : ""}
          </span>
        </div>
        {/* Track */}
        <div
          className="relative h-6 sm:h-7 rounded-md"
          style={{ background: "var(--color-surface-muted)" }}
        >
          <TimeBucketBands activeSeason={activeSeason} />
          <BucketBoundaries />
          {bar.segments.map((seg, idx) => renderSegment(bar, seg, idx))}
        </div>
        {/* Action buttons — stacked vertical on mobile, side by side on desktop */}
        <div className="flex flex-row items-center justify-end gap-0.5 sm:gap-1 border-l border-[var(--color-border)]/30 pl-1 sm:border-l-0 sm:pl-0 transition-opacity duration-200">
          {onRemoveLoad && (
            <div className="relative opacity-70 hover:opacity-100 transition-opacity duration-200" data-delete-picker={bar.id}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (segCount === 1) {
                    // Single segment: remove directly (no confirmation needed)
                    hapticManager.trigger("deleteConfirm");
                    onRemoveLoad(bar.id);
                  } else {
                    setDeletePickerBarId(showDeletePicker ? null : bar.id);
                  }
                }}
                className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-70"
                style={{ color: "var(--color-ink-faint)" }}
                aria-label={`Remove ${bar.label}`}
                title={segCount === 1 ? "Remove from timeline" : "Choose which block to remove"}
              >
                <i className="ri-close-line text-sm sm:text-base" />
              </button>

              {/* Single-segment: direct remove (no confirmation modal needed) */}

              {/* Full segment picker for multi-segment removal */}
              {segCount > 1 && showDeletePicker && (
                <div
                  className="absolute right-0 bottom-full mb-1 z-30 rounded-xl p-2.5 min-w-[180px] max-w-[260px] shadow-lg overflow-hidden"
                  style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                    Remove a time block
                  </p>
                  <div className="space-y-1">
                    {bar.segments.map((seg, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg" style={{ background: "var(--color-surface-muted)" }}>
                        <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                          {fmtHour(seg.startHour)} – {fmtHour(seg.endHour)}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveSegment?.(bar.id, idx);
                            setDeletePickerBarId(null);
                          }}
                          className="w-5 h-5 flex items-center justify-center rounded cursor-pointer hover:opacity-70"
                          style={{ color: "var(--color-warning)" }}
                          title="Remove this block"
                        >
                          <i className="ri-delete-bin-line text-[10px]" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveLoad(bar.id);
                      setDeletePickerBarId(null);
                    }}
                    className="w-full mt-2 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all hover:opacity-80"
                    style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}
                  >
                    Remove all blocks
                  </button>
                </div>
              )}
            </div>
          )}
          {!alwaysOn && (
            <button
              onClick={() => onAddSegment(bar.id)}
              className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-100 opacity-60"
              style={{ color: "var(--color-learn)" }}
              aria-label={`Add another time block for ${bar.label}`}
              title="Add time block"
            >
              <i className="ri-add-line text-sm" />
            </button>
          )}
        </div>
      </div>
    );
  };

  // ── Stacked area chart ──────────────────────────────────────
  const { stackedData, continuousBreachHours, surgeBreachHours, peakHour, peakTotal, peakSuggestions, peakAnalysis } = useMemo(() => {
    const hours: Array<{
      hour: number;
      loads: Array<{ id: string; label: string; watts: number; color: string }>;
      total: number;
      surgeTotal: number;
    }> = [];
    const TIME_STEP = 5 / 60;
    for (let h = 0; h < 24; h += TIME_STEP) {
      const active: Array<{ id: string; label: string; watts: number; color: string }> = [];
      let total = 0;
      let surgeTotal = 0;
      for (const bar of effectiveBars) {
        const activeSegments = bar.segments.filter((s) => {
          const sH = s.startHour;
          const eH = s.endHour;
          return eH < sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        });
        if (activeSegments.length > 0) {
          active.push({ id: bar.id, label: bar.label, watts: bar.watts, color: bar.color });
          total += bar.watts;
          // surge multiplier only applies at segment start times
          if (isStartupHour(h, bar.segments)) {
            const surge = bar.startupSurgeMultiplier ?? 1;
            surgeTotal += bar.watts * surge;
          } else {
            surgeTotal += bar.watts;
          }
        }
      }
      hours.push({ hour: h, loads: active, total, surgeTotal });
    }
    const cBreaches: number[] = [];
    const sBreaches: number[] = [];
    for (const d of hours) {
      if (capacityWatts != null && capacityWatts > 0) {
        if (d.total > capacityWatts) cBreaches.push(d.hour);
        if (d.surgeTotal > capacityWatts && d.total <= capacityWatts) sBreaches.push(d.hour);
      }
    }
    let peakHour = 0;
    let peakTotal = 0;
    for (const d of hours) {
      if (d.total > peakTotal) {
        peakTotal = d.total;
        peakHour = d.hour;
      }
    }

    // ── Peak shift suggestions for continuous breaches ─────────
    const peakSuggestions: Array<{
      range: { start: number; end: number };
      peakHour: number;
      peakTotal: number;
      activeLoads: Array<{ id: string; label: string; watts: number; color: string }>;
      suggestion: string;
    }> = [];

    if (capacityWatts && capacityWatts > 0 && cBreaches.length > 0) {
      const collapsed = collapseAdjacentHours(cBreaches);
      for (const range of collapsed) {
        let rangePeakHour = range.start;
        let rangePeakTotal = 0;
        for (const d of hours) {
          if (d.hour >= range.start && d.hour <= range.end && d.total > rangePeakTotal) {
            rangePeakTotal = d.total;
            rangePeakHour = d.hour;
          }
        }

        const peakEntry = hours.find(d => d.hour === rangePeakHour);
        const active = [...(peakEntry?.loads ?? [])].sort((a, b) => b.watts - a.watts);
        if (active.length === 0) continue;

        let suggestion = "";

        // Try to find a specific load that can be shifted ≤30 min
        shiftSearch: for (const candidate of active) {
          const bar = effectiveBars.find((b) => b.id === candidate.id);
          if (!bar || bar.segments.length !== 1) continue;
          // Skip always-on loads — they can't be shifted
          if (isAlwaysOn(bar)) continue;
          // Skip loads with duration >= 4h — runtime-based, not point-in-time
          const seg = bar.segments[0];
          const dur = segmentDuration(seg);
          if (dur >= 4) continue;
          // Skip micro-duration loads — shifting them is pointless
          if (dur < 0.5) continue;
          // Skip small loads < 300W — doesn't meaningfully move the needle
          if (bar.watts < 300) continue;

          for (const deltaMin of [15, 30]) {
            for (const sign of [1, -1]) {
              const delta = (deltaMin / 60) * sign;
              const newStart = clampHour(seg.startHour + delta);
              const newEnd = (newStart + dur) > 24 ? (newStart + dur) - 24 : newStart + dur;

              if (coversHour(newStart, newEnd, rangePeakHour)) continue;

              // Simulate: would this create a new breach elsewhere?
              let createsBreach = false;
              for (let h = 0; h < 24; h++) {
                if (h === rangePeakHour) continue;
                let total = 0;
                for (const b of effectiveBars) {
                  if (b.id === candidate.id) {
                    if (coversHour(newStart, newEnd, h)) total += b.watts;
                  } else {
                    if (b.segments.some((s) => coversHour(s.startHour, s.endHour, h))) total += b.watts;
                  }
                }
                if (total > capacityWatts) {
                  createsBreach = true;
                  break;
                }
              }

              if (!createsBreach) {
                const dir = sign > 0 ? "later" : "earlier";
                const newPeak = rangePeakTotal - candidate.watts;
                suggestion = `Move ${candidate.label} (${candidate.watts}W) ${deltaMin} min ${dir} — drops peak from ${rangePeakTotal.toLocaleString()}W to ${newPeak.toLocaleString()}W`;
                break shiftSearch;
              }
            }
          }
        }

        // Fallback: generic stagger suggestion (only if there are shiftable loads)
        if (!suggestion && active.length >= 2) {
          const shiftable = active.filter((l) => {
            const b = effectiveBars.find((bb) => bb.id === l.id);
            if (!b) return false;
            if (isAlwaysOn(b)) return false;
            const dur = segmentDuration(b.segments[0] ?? { startHour: 0, endHour: 1 });
            if (dur >= 4) return false; // runtime-based loads, skip
            if (b.watts < 300) return false; // too small to matter
            return dur >= 0.5;
          });
          if (shiftable.length >= 2) {
            const list = shiftable.map((l) => `${l.label} (${l.watts}W)`).join(" + ");
            suggestion = `${list} all run together at ${fmtHour(rangePeakHour)} (${rangePeakTotal.toLocaleString()}W). Try staggering them — run one after the other instead of simultaneously.`;
          } else if (shiftable.length === 1) {
            suggestion = `${shiftable[0].label} is the only shiftable load at peak. Try running it at a different time.`;
          }
        }

        peakSuggestions.push({
          range,
          peakHour: rangePeakHour,
          peakTotal: rangePeakTotal,
          activeLoads: active,
          suggestion,
        });
      }
    }

    // Peak analysis for any peak (even non-overload)
    const peakAnalysis = (() => {
      if (hours.length === 0) return null;
      const peak = hours.reduce((max, d) => d.total > max.total ? d : max, hours[0]);
      if (!peak || peak.loads.length === 0) return null;
      return {
        hour: peak.hour,
        total: peak.total,
        loads: [...peak.loads].sort((a, b) => b.watts - a.watts),
      };
    })();

    return { stackedData: hours, continuousBreachHours: cBreaches, surgeBreachHours: sBreaches, peakHour, peakTotal, peakSuggestions, peakAnalysis };
  }, [effectiveBars, capacityWatts]);

  // Collapsed breach ranges for cleaner badges
  const collapsedContinuous = useMemo(() => collapseAdjacentHours(continuousBreachHours), [continuousBreachHours]);
  const collapsedSurge = useMemo(() => collapseAdjacentHours(surgeBreachHours), [surgeBreachHours]);

  // ── Container ───────────────────────────────────────────────
  return (
    <div className="space-y-1 p-3 sm:p-4">
      {/* Peak breakdown — always shows what runs at the highest peak */}
      {peakAnalysis && peakAnalysis.loads.length >= 2 && (
        <div
          className="rounded-xl p-3 mb-2"
          style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}
        >
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 12%, var(--color-surface))" }}>
              <i className="ri-bar-chart-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                Peak at {fmtHour(peakAnalysis.hour)} — {peakAnalysis.total.toLocaleString()}W
              </p>
              <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {peakAnalysis.loads.map((l) => `${l.label} (${l.watts}W)`).join(" + ")}
              </p>
              {capacityWatts && peakAnalysis.total > capacityWatts && (
                <p className="text-[10px] mt-1 font-bold" style={{ color: "var(--color-warning)" }}>
                  <i className="ri-error-warning-line mr-1" />
                  Exceeds {capacityWatts.toLocaleString()}W capacity
                </p>
              )}
              {(() => {
                // Only suggest staggering for loads that CAN be moved:
                // - Skip always-on (24h) loads
                // - Skip loads < 300W (doesn't move the needle)
                // - Skip loads with duration >= 4h (runtime-based, not point-in-time)
                const shiftable = peakAnalysis.loads.filter((l) => {
                  const bar = effectiveBars.find((b) => b.id === l.id);
                  if (!bar) return false;
                  if (isAlwaysOn(bar)) return false;
                  if (l.watts < 300) return false;
                  const dur = bar.segments.reduce((s, seg) => s + segmentDuration(seg), 0);
                  if (dur >= 4) return false;
                  return dur >= 0.5;
                });
                if (shiftable.length < 2) return null;
                return (
                  <p className="text-[10px] mt-1.5 font-medium" style={{ color: "var(--color-learn)" }}>
                    <i className="ri-arrow-right-line mr-1" />
                    {shiftable[0].label} and {shiftable[1].label} both run at {fmtHour(peakAnalysis.hour)}. Try staggering them — run one after the other.
                  </p>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Peak overload suggestions */}
      {peakSuggestions.length > 0 && (
        <div className="space-y-2 mb-2">
          {peakSuggestions.map((ps, idx) => (
            <div
              key={`suggest-${idx}`}
              className="rounded-xl p-3 sm:p-4"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-card))",
                border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))",
              }}
            >
              <div className="flex items-start gap-2.5 mb-2">
                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
                  <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-warning)" }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    Peak overload at {fmtHour(ps.peakHour)} — {ps.peakTotal.toLocaleString()}W exceeds {capacityWatts?.toLocaleString()}W
                  </p>
                  <p className="text-[10px] sm:text-xs mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    {ps.activeLoads.map((l) => `${l.label} (${l.watts}W)`).join(" + ")}
                  </p>
                </div>
              </div>
              {ps.suggestion && (
                <div
                  className="rounded-lg p-2.5 sm:p-3 text-xs sm:text-sm font-semibold leading-relaxed"
                  style={{
                    background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
                    color: "var(--color-learn)",
                    border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
                  }}
                >
                  <i className="ri-arrow-right-line mr-1.5" />
                  {ps.suggestion}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Undo button */}
      {undoSnapshot && (
        <div className="flex items-center justify-end mb-1">
          <button
            onClick={() => { onUndoLastDrag?.(); }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all hover:opacity-80"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
          >
            <i className="ri-arrow-go-back-line" /> Undo last move
          </button>
        </div>
      )}

      <HourLabels />
      <div className="space-y-0 relative" ref={trackRef} style={{ userSelect: "none" }}>
        {/* ── Capacity breach overlay lines ───────────────────────────── */}
        {bars.length > 0 && (continuousBreachHours.length > 0 || surgeBreachHours.length > 0) && (
          <div
            className="absolute z-10 pointer-events-none left-[calc(5.5rem+0.25rem)] right-[calc(3rem+0.25rem)] sm:left-[calc(7rem+0.25rem)] sm:right-[calc(4rem+0.25rem)]"
            style={{ top: 0, bottom: 0 }}
          >
            {continuousBreachHours.map((h) => (
              <CapacityLine
                key={`c-${h}`}
                hour={h}
                color="#ef4444"
              />
            ))}
            {surgeBreachHours.map((h) => (
              <CapacityLine
                key={`s-${h}`}
                hour={h}
                color="var(--color-warning)"
              />
            ))}
          </div>
        )}

        {/* Snap line */}
        {snapLine && (
          <div
            className="absolute top-0 bottom-0 z-20 pointer-events-none"
            style={{ left: `${hourToPct(snapLine.hour)}%`, width: "1px", background: "var(--color-learn)", opacity: 0.6 }}
          >
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[8px] font-bold whitespace-nowrap" style={{ color: "var(--color-learn)" }}>{snapLine.label}</span>
          </div>
        )}

        {/* Live peak chip during drag */}
        {peakChip && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full text-[10px] font-bold shadow-lg pointer-events-none flex items-center gap-1.5"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: peakChip.peak > (capacityWatts ?? Infinity) ? "var(--color-warning)" : "var(--color-learn)" }}>
            <i className={`${peakChip.peak > (capacityWatts ?? Infinity) ? "ri-error-warning-line" : peakChip.peak < peakChip.prevPeak ? "ri-arrow-down-line" : peakChip.peak > peakChip.prevPeak ? "ri-arrow-up-line" : "ri-equalizer-line"}`} />
            Peak {fmtHour(peakChip.hour)}: {peakChip.peak.toLocaleString()}W
            {peakChip.peak !== peakChip.prevPeak && (
              <span className="opacity-80">
                {peakChip.peak < peakChip.prevPeak ? ` (-${(peakChip.prevPeak - peakChip.peak).toLocaleString()}W)` : ` (+${(peakChip.peak - peakChip.prevPeak).toLocaleString()}W)`}
              </span>
            )}
          </div>
        )}

        {bars.map(renderBar)}
      </div>
      {bars.length === 0 && (
        <div className="text-center py-4">
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Select loads above to see them on the timeline</p>
        </div>
      )}

      {/* Keyboard hint */}
      <div className="flex items-center gap-2 mt-2 px-1">
        <i className="ri-keyboard-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
          <strong>Tab</strong> focus · <strong>←→</strong> nudge · drag edges to resize · <strong>Enter</strong> edit
        </span>
      </div>
    </div>
  );
}