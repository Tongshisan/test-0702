import { useMemo, useState, useCallback, useRef, type ReactNode } from "react";
import type { TimelineBar, TimeSegment } from "./types";
import { getAcOverhead } from "@/lib/solarCapacity";

interface SliceLoad {
  id: string;
  label: string;
  watts: number;
  color: string;
  icon: string;
  overlapMin: number;
  wh: number;
}

interface SliceData {
  startHour: number;
  endHour: number;
  totalWh: number;
  concurrentWatts: number;
  /** Battery-side concurrent watts including inverter overhead for AC loads */
  batteryConcurrentWatts: number;
  loads: SliceLoad[];
}

interface PowerEnvelopeGraphProps {
  bars: TimelineBar[];
  capacityWatts?: number;
  systemVoltage?: number;
  highlightedBarId?: string | null;
  onHoverBar?: (barId: string | null) => void;
  activeSeason?: import("@/lib/seasonDetect").SeasonKey | null;
  /** Content to show in the inspection panel when nothing is hovered/selected */
  defaultPanelContent?: ReactNode;
}

const BUCKET_BANDS_BASE = [
  { start: 6,  end: 12, color: "var(--color-period-morning)",   label: "Morning",   opacity: 0.18, seasonIdx: 0 },
  { start: 12, end: 17, color: "var(--color-period-afternoon)", label: "Afternoon", opacity: 0.18, seasonIdx: 1 },
  { start: 17, end: 22, color: "var(--color-period-evening)",   label: "Evening",   opacity: 0.18, seasonIdx: 2 },
  { start: 22, end: 30, color: "var(--color-period-night)",     label: "Overnight", opacity: 0.18, seasonIdx: 3 },
];

const SEASON_BAND_COLORS_PEG: Record<string, [string, string, string, string]> = {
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

const BOUNDARIES = [0, 6, 12, 17, 22, 24];

function coversHour(startHour: number, endHour: number, h: number): boolean {
  return endHour < startHour
    ? (h >= startHour || h < endHour)
    : (h >= startHour && h < endHour);
}

function timeOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  // Full-day segment (0→24) is always active — norm(24)=0 would otherwise make it zero-length
  const aDur = aEnd < aStart ? (24 - aStart) + aEnd : aEnd - aStart;
  const bDur = bEnd < bStart ? (24 - bStart) + bEnd : bEnd - bStart;
  if (aDur >= 24) return bDur;
  if (bDur >= 24) return aDur;

  const norm = (h: number) => ((h % 24) + 24) % 24;
  const unwrap = (s: number, e: number) => (e < s ? [[s, 24], [0, e]] : [[s, e]]) as Array<[number, number]>;
  const segsA = unwrap(norm(aStart), norm(aEnd));
  const segsB = unwrap(norm(bStart), norm(bEnd));
  let overlap = 0;
  for (const [a1, a2] of segsA) {
    for (const [b1, b2] of segsB) {
      overlap += Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
    }
  }
  return overlap;
}

function isSegmentActiveAtSlice(seg: TimeSegment, sliceStart: number, sliceEnd: number): boolean {
  return timeOverlap(seg.startHour, seg.endHour, sliceStart, sliceEnd) > 0;
}

const SEASON_META_PEG: Record<string, { label: string; icon: string; color: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line",       color: "var(--color-season-summer)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "var(--color-season-autumn)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)" },
  spring: { label: "Spring", icon: "ri-flower-line",    color: "var(--color-season-spring)" },
};

function fmtKw(w: number): string {
  if (w >= 1000) {
    const kw = w / 1000;
    return `${kw.toFixed(2)}kW`;
  }
  return `${Math.round(w)}W`;
}

function fmtWh(wh: number): string {
  if (wh >= 1000) {
    return `${(wh / 1000).toFixed(2)}kWh`;
  }
  return `${Math.round(wh)}Wh`;
}

function fmtAh(ah: number): string {
  if (ah >= 100) return `${Math.round(ah)}Ah`;
  if (ah >= 10) return `${ah.toFixed(1)}Ah`;
  return `${ah.toFixed(2)}Ah`;
}

function fmtHourShort(h: number): string {
  if (h === 24) return "24h";
  const hr = Math.floor(h) % 24;
  return `${hr}h`;
}

function fmtHourLabel(h: number): string {
  const hr = Math.floor(h) % 24;
  const min = Math.floor((h % 1) * 60);
  if (min === 0) return `${hr}:00`;
  return `${hr}:${String(min).padStart(2, "0")}`;
}

export default function PowerEnvelopeGraph({
  bars,
  capacityWatts,
  systemVoltage = 12,
  highlightedBarId,
  onHoverBar,
  activeSeason = null,
  defaultPanelContent,
}: PowerEnvelopeGraphProps) {
  const [hoveredSlice, setHoveredSlice] = useState<number | null>(null);

  const SLICE_COUNT = 48;
  const chartWidth = 100;
  const chartHeight = 80;
  const pad = { top: 8, right: 4, bottom: 20, left: 4 };
  const SLICE_WIDTH = chartWidth / SLICE_COUNT;
  const MIN_SEGMENT_H = 0;

  const slices = useMemo((): SliceData[] => {
    const barDurationMap = new Map<string, number>();
    bars.forEach((bar) => {
      const totalHours = bar.segments.reduce((sum, seg) => {
        if (seg.endHour < seg.startHour) {
          return sum + (24 - seg.startHour) + seg.endHour;
        }
        return sum + (seg.endHour - seg.startHour);
      }, 0);
      barDurationMap.set(bar.id, totalHours);
    });

    const sliceDurationH = 24 / SLICE_COUNT;
    const result: SliceData[] = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      const startHour = (i / SLICE_COUNT) * 24;
      const endHour = ((i + 1) / SLICE_COUNT) * 24;
      const activeLoads = bars
        .filter((bar) => bar.segments.some((seg) => isSegmentActiveAtSlice(seg, startHour, endHour)))
        .sort((a, b) => {
          const durA = barDurationMap.get(a.id) ?? 0;
          const durB = barDurationMap.get(b.id) ?? 0;
          if (durB !== durA) return durB - durA;
          return b.watts - a.watts;
        });

      // Concurrent watts = sum of full AC wattages for any active load (for inverter sizing)
      const concurrentWatts = activeLoads.reduce((s, l) => s + l.watts, 0);

      // Battery-side concurrent watts = AC watts plus inverter overhead
      const batteryConcurrentWatts = activeLoads.reduce(
        (s, l) => s + l.watts * (l.isAc ? getAcOverhead() : 1),
        0
      );

      // Energy = sum of time-weighted watt-hours in this slice.
      // Apply duty cycle and AC overhead so the graph cumulative matches the summary.
      let totalWh = 0;
      const loads: SliceLoad[] = [];
      for (const bar of activeLoads) {
        const overlap = bar.segments.reduce(
          (s, seg) => s + timeOverlap(seg.startHour, seg.endHour, startHour, endHour),
          0,
        );
        const acOverhead = bar.isAc ? getAcOverhead() : 1;
        const effectiveWatts = bar.watts * bar.dutyCycle * acOverhead;
        const wh = effectiveWatts * Math.min(overlap, sliceDurationH);
        totalWh += wh;
        loads.push({
          id: bar.id,
          label: bar.label,
          watts: bar.watts,
          color: bar.color,
          icon: bar.icon,
          overlapMin: Math.round(overlap * 60),
          wh,
        });
      }

      result.push({
        startHour,
        endHour,
        totalWh,
        concurrentWatts,
        batteryConcurrentWatts,
        loads,
      });
    }
    return result;
  }, [bars]);

  // Cumulative Wh through the day
  const { cumulativeWh, totalDailyWh } = useMemo(() => {
    const arr: number[] = [];
    let sum = 0;
    for (let i = 0; i < SLICE_COUNT; i++) {
      sum += slices[i].totalWh;
      arr.push(sum);
    }
    return { cumulativeWh: arr, totalDailyWh: sum };
  }, [slices]);

  // Actual peak watts across all half-hour steps (for inverter sizing annotation)
  const { peakWatts, batteryPeakWatts } = useMemo(() => {
    let maxAc = 0;
    let maxDc = 0;
    for (let h = 0; h < 24; h += 0.5) {
      let concurrentAc = 0;
      let concurrentDc = 0;
      for (const bar of bars) {
        if (bar.segments.some((seg) => coversHour(seg.startHour, seg.endHour, h))) {
          concurrentAc += bar.watts;
          concurrentDc += bar.watts * (bar.isAc ? getAcOverhead() : 1);
        }
      }
      if (concurrentAc > maxAc) maxAc = concurrentAc;
      if (concurrentDc > maxDc) maxDc = concurrentDc;
    }
    return { peakWatts: maxAc, batteryPeakWatts: maxDc };
  }, [bars]);

  const recommendedInverterWatts = useMemo(() => {
    if (peakWatts <= 0) return 0;
    const sizes = [1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000];
    const headroom = peakWatts * 1.2;
    return sizes.find((s) => s >= headroom) ?? sizes[sizes.length - 1];
  }, [peakWatts]);

  // Scale left axis to max energy per slice (linear Wh scale)
  const { niceMaxTotalWh, stepWh } = useMemo(() => {
    const sliceMax = slices.length > 0 ? Math.max(...slices.map((s) => s.totalWh)) : 0;
    const maxWh = Math.max(sliceMax, 1);
    const rawStep = Math.max(maxWh / 4, 1);
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const niceStep = [1, 2, 5, 10].map((f) => f * magnitude).find((s) => s >= rawStep) ?? magnitude * 10;
    const niceMax = Math.ceil(maxWh / niceStep) * niceStep;
    return { niceMaxTotalWh: Math.max(niceMax, niceStep, 1), stepWh: Math.max(niceStep, 1) };
  }, [slices]);

  // Right axis — cumulative Wh steps (linear, tied to cumulative line)
  const rightAxisSteps = useMemo(() => {
    if (totalDailyWh <= 0) return [];
    const rawStep = totalDailyWh / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const niceStep = [1, 2, 5, 10].map((f) => f * magnitude).find((s) => s >= rawStep) ?? magnitude * 10;
    const steps: number[] = [];
    for (let v = 0; v <= totalDailyWh + niceStep * 0.1; v += niceStep) {
      steps.push(Math.round(v * 10) / 10);
    }
    return steps;
  }, [totalDailyWh]);

  // Peak concurrent slice (highest simultaneous wattage in any slice)
  const { peakConcurrentSliceIndex, peakConcurrentWatts, peakBatteryConcurrentWatts } = useMemo(() => {
    let maxWatts = 0;
    let maxBatteryWatts = 0;
    let idx = 0;
    slices.forEach((s, i) => {
      if (s.concurrentWatts > maxWatts) {
        maxWatts = s.concurrentWatts;
        idx = i;
      }
      if (s.batteryConcurrentWatts > maxBatteryWatts) {
        maxBatteryWatts = s.batteryConcurrentWatts;
      }
    });
    return { peakConcurrentSliceIndex: maxWatts > 0 ? idx : null, peakConcurrentWatts: maxWatts, peakBatteryConcurrentWatts: maxBatteryWatts };
  }, [slices]);

  function generateSliceAnalysis(slice: SliceData, idx: number): {
    thoughts: string[];
    comments: string[];
    refinements: Array<{ label: string; action: string; impact: string; color: string }>;
  } {
    const thoughts: string[] = [];
    const comments: string[] = [];
    const refinements: Array<{ label: string; action: string; impact: string; color: string }> = [];

    const hour = (idx / SLICE_COUNT) * 24;
    const isDaytime = hour >= 6 && hour < 18;
    const isEvening = hour >= 17 && hour < 22;
    const isOvernight = hour >= 22 || hour < 6;
    const highWattageLoads = slice.loads.filter((l) => l.watts >= 500);
    const loadCount = slice.loads.length;
    const sliceEffectiveCap = (capacityWatts ?? 0) > 0 ? (capacityWatts ?? 0) : recommendedInverterWatts;

    if (slice.totalWh === 0) {
      thoughts.push("Nothing running — your system is at rest.");
    } else if (highWattageLoads.length >= 3) {
      thoughts.push(`${highWattageLoads.length} high-wattage loads active — this is a peak stress window (${fmtKw(slice.batteryConcurrentWatts)} from battery).`);
    } else if (loadCount >= 4) {
      thoughts.push(`${loadCount} loads active — moderate demand period (${fmtWh(slice.totalWh)} in this slice).`);
    } else if (loadCount > 0) {
      thoughts.push(`${loadCount} load${loadCount !== 1 ? "s" : ""} running — light demand.`);
    }

    if (isDaytime && slice.totalWh > 0) {
      thoughts.push("Solar is likely producing now — good time for heavy loads.");
    }
    if ((isEvening || isOvernight) && slice.batteryConcurrentWatts > sliceEffectiveCap * 0.5 && sliceEffectiveCap > 0) {
      thoughts.push("High draw after sunset — everything comes from battery.");
    }

    const acLoads = slice.loads.filter((l) => l.label.toLowerCase().includes("ac") || l.label.toLowerCase().includes("air"));
    const heatLoads = slice.loads.filter((l) => l.label.toLowerCase().includes("heat"));
    if (acLoads.length > 0 && heatLoads.length > 0) {
      comments.push("AC and heating loads overlap — these are seasonal opposites and shouldn't run together.");
    }

    const effectiveCap = sliceEffectiveCap;
    if (slice.concurrentWatts > effectiveCap && effectiveCap > 0) {
      comments.push(`Peak concurrent load exceeds inverter capacity by ${fmtKw(slice.concurrentWatts - effectiveCap)} — risk of shutdown or overload.`);
    }

    const peakLoad = slice.loads[0];
    if (peakLoad && peakLoad.watts > 1500 && (isEvening || isOvernight)) {
      comments.push(`${peakLoad.label} is a heavy evening draw — consider pre-cooling/heating during the day.`);
    }

    if (slice.loads.length === 1 && slice.loads[0].watts < 100) {
      comments.push("Only light loads — your battery can easily handle this for hours.");
    }

    if (slice.concurrentWatts > effectiveCap && effectiveCap > 0) {
      const biggest = slice.loads[0];
      if (biggest) {
        refinements.push({
          label: "Stagger peak load",
          action: `Move ${biggest.label} to a different time`,
          impact: `Drop concurrent peak by ${fmtKw(biggest.watts)}`,
          color: "var(--color-warning)",
        });
      }
    }

    if (highWattageLoads.length >= 2 && (isEvening || isOvernight)) {
      const target = highWattageLoads.find((l) => !l.label.toLowerCase().includes("fridge"));
      if (target) {
        refinements.push({
          label: "Shift to solar hours",
          action: `Run ${target.label} in the afternoon instead`,
          impact: "Reduce evening battery drain",
          color: "var(--color-learn)",
        });
      }
    }

    if (isDaytime && slice.concurrentWatts < (capacityWatts ?? Infinity) * 0.3 && capacityWatts && capacityWatts > 0) {
      refinements.push({
        label: "Use solar surplus",
        action: "Move heavy loads here if your solar is sized for it",
        impact: "Free solar energy instead of battery drain",
        color: "var(--color-success)",
      });
    }

    if (acLoads.length > 0 && heatLoads.length > 0) {
      refinements.push({
        label: "Fix seasonal overlap",
        action: "Remove one — AC and heater serve the same purpose",
        impact: "Eliminate redundant peak draw",
        color: "var(--color-warning)",
      });
    }

    if (slice.loads.length >= 5) {
      const smallest = slice.loads[slice.loads.length - 1];
      refinements.push({
        label: "Trim low-value loads",
        action: `Consider if ${smallest.label} is essential here`,
        impact: `Save ${fmtWh(smallest.wh)} with minimal lifestyle impact`,
        color: "var(--color-build)",
      });
    }

    return { thoughts, comments, refinements };
  }

  const [selectedSliceIndex, setSelectedSliceIndex] = useState<number | null>(null);

  const handleSvgClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const idx = Math.floor((x / rect.width) * SLICE_COUNT);
    const clamped = Math.max(0, Math.min(SLICE_COUNT - 1, idx));
    setSelectedSliceIndex((prev) => (prev === clamped ? null : clamped));
  }, []);

  const inspectedSliceIndex = hoveredSlice ?? selectedSliceIndex;
  const inspectedSlice = inspectedSliceIndex != null ? slices[inspectedSliceIndex] : null;
  const inspectedAnalysis = inspectedSlice && inspectedSliceIndex != null
    ? generateSliceAnalysis(inspectedSlice, inspectedSliceIndex)
    : null;

  // Linear energy scale (not sqrt — energy is additive)
  const yForWh = useCallback((wh: number) => {
    return pad.top + chartHeight - (Math.min(wh, niceMaxTotalWh) / niceMaxTotalWh) * chartHeight;
  }, [niceMaxTotalWh]);

  const mouseThrottleRef = useRef<number>(0);
  const lastHoveredSliceRef = useRef<number | null>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const now = Date.now();
    if (now - mouseThrottleRef.current < 50) return;
    mouseThrottleRef.current = now;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const idx = Math.floor((x / rect.width) * SLICE_COUNT);
    const clamped = Math.max(0, Math.min(SLICE_COUNT - 1, idx));

    if (lastHoveredSliceRef.current !== clamped) {
      lastHoveredSliceRef.current = clamped;
      setHoveredSlice(clamped);
    }

  }, []);

  const handleMouseLeave = useCallback(() => {
    setHoveredSlice(null);
    onHoverBar?.(null);
  }, [onHoverBar]);

  // Build cumulative Wh line path
  const cumulativePath = useMemo(() => {
    if (totalDailyWh <= 0) return "";
    const ceiling = totalDailyWh;
    let d = "";
    for (let i = 0; i < SLICE_COUNT; i++) {
      const x = pad.left + (i + 0.5) * SLICE_WIDTH;
      const y = pad.top + chartHeight - (cumulativeWh[i] / ceiling) * chartHeight;
      d += i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
    }
    return d;
  }, [cumulativeWh, totalDailyWh]);

  const cumulativeAreaPath = useMemo(() => {
    if (totalDailyWh <= 0) return "";
    const ceiling = totalDailyWh;
    let d = "";
    for (let i = 0; i < SLICE_COUNT; i++) {
      const x = pad.left + (i + 0.5) * SLICE_WIDTH;
      const y = pad.top + chartHeight - (cumulativeWh[i] / ceiling) * chartHeight;
      d += i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
    }
    const lastX = pad.left + (SLICE_COUNT - 0.5) * SLICE_WIDTH;
    const firstX = pad.left + 0.5 * SLICE_WIDTH;
    d += ` L ${lastX} ${pad.top + chartHeight} L ${firstX} ${pad.top + chartHeight} Z`;
    return d;
  }, [cumulativeWh, totalDailyWh]);

  // Color legend: unique loads from bars
  const loadLegend = useMemo(() => {
    const map = new Map<string, { label: string; color: string }>();
    for (const bar of bars) {
      if (!map.has(bar.id)) {
        map.set(bar.id, { label: bar.label, color: bar.color });
      }
    }
    return Array.from(map.entries()).map(([id, data]) => ({ id, ...data }));
  }, [bars]);

  return (
    <div className="relative select-none">
      {/* Click hint */}
      <div className="flex items-center justify-end mb-1">
        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-cursor-line mr-0.5" />
          Click any bar to inspect · hover to preview
        </p>
      </div>

      <svg
        viewBox={`0 0 ${pad.left + chartWidth + pad.right} ${pad.top + chartHeight + pad.bottom}`}
        className="w-full h-auto"
        style={{ minHeight: "140px", cursor: "crosshair" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleSvgClick}
      >
        {/* Background time-of-day bands — tinted with seasonal color variants when a season is active */}
        {BUCKET_BANDS_BASE.map((band, i) => {
          const seasonColors = activeSeason ? SEASON_BAND_COLORS_PEG[activeSeason] : null;
          const bandColor = seasonColors ? seasonColors[band.seasonIdx] : band.color;
          const bandOpacity = seasonColors ? 0.22 : band.opacity;
          const wraps = band.end > 24 || band.end < band.start;
          if (!wraps) {
            return (
              <rect
                key={`band-${i}`}
                x={pad.left + (band.start / 24) * chartWidth}
                y={pad.top}
                width={((band.end - band.start) / 24) * chartWidth}
                height={chartHeight}
                fill={bandColor}
                opacity={bandOpacity}
                rx="2"
              />
            );
          }
          const wrapEnd = band.end > 24 ? band.end - 24 : band.end;
          return (
            <g key={`band-${i}`}>
              <rect
                x={pad.left + (band.start / 24) * chartWidth}
                y={pad.top}
                width={((24 - band.start) / 24) * chartWidth}
                height={chartHeight}
                fill={bandColor}
                opacity={bandOpacity}
                rx="2"
              />
              <rect
                x={pad.left}
                y={pad.top}
                width={(wrapEnd / 24) * chartWidth}
                height={chartHeight}
                fill={bandColor}
                opacity={bandOpacity}
                rx="2"
              />
            </g>
          );
        })}

        {/* Bucket boundary lines */}
        {BOUNDARIES.map((h) => {
          const x = pad.left + (h / 24) * chartWidth;
          const isEdge = h === 0 || h === 24;
          return (
            <line
              key={`bound-${h}`}
              x1={x}
              x2={x}
              y1={pad.top}
              y2={pad.top + chartHeight}
              stroke="var(--color-border)"
              strokeWidth={isEdge ? "0.5" : "0.35"}
              opacity={isEdge ? 0.5 : 0.35}
            />
          );
        })}

        {/* Y-axis grid lines — left axis (Wh per slice, linear scale) */}
        {(() => {
          const lines: number[] = [];
          for (let wh = 0; wh <= niceMaxTotalWh; wh += stepWh) {
            lines.push(wh);
          }
          return lines;
        })().map((wh) => {
          const y = pad.top + chartHeight * (1 - wh / niceMaxTotalWh);
          return (
            <g key={`grid-${wh}`}>
              <line
                x1={pad.left}
                x2={pad.left + chartWidth}
                y1={y}
                y2={y}
                stroke="var(--color-border)"
                strokeWidth="0.3"
                strokeDasharray={wh === 0 ? "" : "2,2"}
                opacity={0.5}
              />
              <text x={pad.left + 1} y={y + 2.5} textAnchor="start" fontSize="2.8" fill="var(--color-ink-faint)" fontWeight="600">
                {fmtWh(wh)}
              </text>
            </g>
          );
        })}

        {/* Left axis title */}
        <text
          x={pad.left + 1}
          y={pad.top - 1}
          textAnchor="start"
          fontSize="2.6"
          fill="var(--color-ink-faint)"
          fontWeight="700"
          opacity="0.85"
        >
          Wh per 30-min
        </text>

        {/* Right axis — cumulative Wh labels (linear) */}
        {rightAxisSteps.map((wh) => {
          const y = pad.top + chartHeight * (1 - wh / totalDailyWh);
          return (
            <text
              key={`rah-${wh}`}
              x={pad.left + chartWidth - 1}
              y={y + 2.5}
              textAnchor="end"
              fontSize="2.6"
              fill="var(--color-ink-faint)"
              fontWeight="600"
              opacity="0.6"
              fontStyle="italic"
            >
              {fmtWh(wh)}
            </text>
          );
        })}

        {/* Right axis title */}
        <text
          x={pad.left + chartWidth - 1}
          y={pad.top + chartHeight + 14}
          textAnchor="end"
          fontSize="2.6"
          fill="var(--color-ink-faint)"
          fontWeight="700"
          opacity="0.6"
          fontStyle="italic"
        >
          Cumulative Wh
        </text>

        {/* Cumulative Wh filled area + line */}
        {totalDailyWh > 0 && (
          <g>
            <path d={cumulativeAreaPath} fill="var(--color-learn)" opacity="0.06" />
            <path d={cumulativePath} fill="none" stroke="var(--color-learn)" strokeWidth="0.8" strokeDasharray="2,1.5" opacity="0.75" />
          </g>
        )}

        {/* Stacked energy columns (Wh per slice) */}
        {slices.map((slice, i) => {
          if (slice.totalWh <= 0) return null;
          const x = pad.left + i * SLICE_WIDTH;
          const colW = SLICE_WIDTH - 0.3;
          const isInspected = inspectedSliceIndex === i;

          return (
            <g key={`col-${i}`}>
              <rect x={x} y={pad.top} width={colW} height={chartHeight} fill="transparent" style={{ cursor: "pointer" }} />
              {(() => {
                let stackWh = 0;
                return slice.loads.map((load) => {
                  const yBottom = yForWh(stackWh);
                  stackWh += load.wh;
                  const yTop = yForWh(stackWh);
                  const h = Math.max(yBottom - yTop, MIN_SEGMENT_H);
                  const y = yTop;
                  const isHighlighted = highlightedBarId === load.id;
                  return (
                    <rect
                      key={`${i}-${load.id}`}
                      x={x}
                      y={y}
                      width={colW}
                      height={h}
                      fill={load.color}
                      opacity={isHighlighted ? 1 : isInspected ? 0.95 : hoveredSlice === i ? 0.85 : 0.72}
                      rx="1"
                      onMouseEnter={() => onHoverBar?.(load.id)}
                      onMouseLeave={() => onHoverBar?.(null)}
                      style={{ transition: "opacity 0.15s ease" }}
                    />
                  );
                });
              })()}
            </g>
          );
        })}

        {/* X-axis ticks */}
        {[0, 6, 12, 17, 22].map((h) => (
          <text key={`x-${h}`} x={pad.left + (h / 24) * chartWidth} y={pad.top + chartHeight + 9} textAnchor="middle" fontSize="3.2" fill="var(--color-ink-faint)" fontWeight="700">
            {fmtHourShort(h)}
          </text>
        ))}



        {/* Hover / Selected highlight column */}
        {inspectedSliceIndex != null && (
          <rect
            x={pad.left + inspectedSliceIndex * SLICE_WIDTH}
            y={pad.top}
            width={SLICE_WIDTH}
            height={chartHeight}
            fill="var(--color-ink)"
            opacity={0.04}
          />
        )}

        {/* Inspected dot on cumulative line */}
        {inspectedSliceIndex != null && totalDailyWh > 0 && (
          <circle
            cx={pad.left + (inspectedSliceIndex + 0.5) * SLICE_WIDTH}
            cy={pad.top + chartHeight - (cumulativeWh[inspectedSliceIndex] / totalDailyWh) * chartHeight}
            r="2"
            fill="var(--color-learn)"
            stroke="var(--color-card)"
            strokeWidth="1"
            opacity="0.9"
          />
        )}
      </svg>

      {/* Color legend */}
      {loadLegend.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 px-1">
          {loadLegend.map((load) => (
            <div key={load.id} className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: load.color }} />
              <span className="text-[9px] font-medium" style={{ color: "var(--color-ink-muted)" }}>{load.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Hover info panel */}
      {inspectedSlice && (
        <div className="absolute top-2 left-2 z-20 rounded-lg border shadow-lg p-2 max-w-[220px] backdrop-blur-sm" style={{ background: "color-mix(in srgb, var(--color-card) 95%, transparent)", borderColor: "var(--color-border)" }}>
          <div className="flex items-center gap-1.5 mb-1.5">
            <i className="ri-time-line text-[10px]" style={{ color: "var(--color-learn)" }} />
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
              {fmtHourLabel(inspectedSlice.startHour)} – {fmtHourLabel(inspectedSlice.endHour)}
            </span>
          </div>
          <div className="space-y-1 mb-2">
            {[...inspectedSlice.loads].sort((a, b) => b.wh - a.wh).map((load) => (
              <div key={load.id} className="flex items-center gap-1.5 text-[9px]">
                <div className="w-1.5 h-1.5 rounded-sm flex-shrink-0" style={{ background: load.color }} />
                <span className="flex-1 truncate" style={{ color: "var(--color-ink-muted)" }}>{load.label}</span>
                <span className="tabular-nums" style={{ color: "var(--color-ink-faint)" }}>{load.overlapMin}m</span>
                <span className="font-bold tabular-nums" style={{ color: load.color }}>{fmtWh(load.wh)}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1.5 border-t" style={{ borderColor: "var(--color-border)" }}>
            <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Energy</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black" style={{ color: "var(--color-learn)" }}>{fmtWh(inspectedSlice.totalWh)}</span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{fmtAh(cumulativeWh[inspectedSliceIndex] / systemVoltage)} total</span>
            </div>
          </div>
          {inspectedSlice.batteryConcurrentWatts > 0 && (
            <div className="flex items-center justify-between pt-1 mt-1 border-t" style={{ borderColor: "var(--color-border)" }}>
              <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>
                <i className="ri-flashlight-line mr-0.5" />Concurrent
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-black" style={{ color: "var(--color-warning)" }}>{fmtKw(inspectedSlice.batteryConcurrentWatts)}</span>
                {inspectedSlice.batteryConcurrentWatts !== inspectedSlice.concurrentWatts && (
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>({fmtKw(inspectedSlice.concurrentWatts)} AC)</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Persistent Inspection Panel ──────────── */}
      <div className="mt-2 rounded-xl border overflow-hidden min-h-[300px]" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        {inspectedSlice && inspectedAnalysis ? (
          <>
            {/* Header */}
            <div className="px-3 py-2 flex items-center justify-between" style={{ background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))", borderBottom: "1px solid var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                  <i className="ri-bar-chart-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                </div>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  {fmtHourLabel(inspectedSlice.startHour)} – {fmtHourLabel(inspectedSlice.endHour)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black" style={{ color: "var(--color-learn)" }}>{fmtWh(inspectedSlice.totalWh)}</span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{fmtAh(cumulativeWh[inspectedSliceIndex] / systemVoltage)}</span>
                <button
                  onClick={() => { setSelectedSliceIndex(null); setHoveredSlice(null); }}
                  className="w-5 h-5 flex items-center justify-center rounded cursor-pointer ml-1"
                  style={{ color: "var(--color-ink-faint)" }}
                  title="Close inspection"
                >
                  <i className="ri-close-line text-xs" />
                </button>
              </div>
            </div>

            <div className="p-3 space-y-3">
              {/* Concurrent watts badge */}
              {inspectedSlice.concurrentWatts > 0 && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid var(--color-warning)20" }}>
                  <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                    Battery load: {fmtKw(inspectedSlice.batteryConcurrentWatts)}
                  </span>
                  {inspectedSlice.batteryConcurrentWatts !== inspectedSlice.concurrentWatts && (
                    <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                      ({fmtKw(inspectedSlice.concurrentWatts)} AC)
                    </span>
                  )}
                  {capacityWatts && capacityWatts > 0 && inspectedSlice.concurrentWatts > capacityWatts && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-error)" }}>
                      Exceeds {fmtKw(capacityWatts)} inverter!
                    </span>
                  )}
                </div>
              )}

              {/* Thoughts */}
              {inspectedAnalysis.thoughts.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-brain-line mr-0.5" /> What&apos;s happening
                  </p>
                  <div className="space-y-1">
                    {inspectedAnalysis.thoughts.map((t, i) => (
                      <p key={`t-${i}`} className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        <span className="inline-block w-1 h-1 rounded-full mr-1.5 align-middle" style={{ background: "var(--color-learn)" }} />
                        {t}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Comments */}
              {inspectedAnalysis.comments.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-message-3-line mr-0.5" /> Observations
                  </p>
                  <div className="space-y-1">
                    {inspectedAnalysis.comments.map((c, i) => (
                      <p key={`c-${i}`} className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        <span className="inline-block w-1 h-1 rounded-full mr-1.5 align-middle" style={{ background: "var(--color-build)" }} />
                        {c}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Refinements */}
              {inspectedAnalysis.refinements.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-tools-line mr-0.5" /> Refinements
                  </p>
                  <div className="space-y-1.5">
                    {inspectedAnalysis.refinements.map((r, i) => (
                      <div key={`r-${i}`} className="flex items-start gap-2 px-2.5 py-2 rounded-lg" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                        <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${r.color}15` }}>
                          <i className="ri-lightbulb-line text-[9px]" style={{ color: r.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold" style={{ color: r.color }}>{r.label}</p>
                          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{r.action}</p>
                          <p className="text-[9px] font-semibold mt-0.5" style={{ color: "var(--color-success)" }}>
                            <i className="ri-arrow-right-line mr-0.5" />{r.impact}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Load breakdown */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Active loads</p>
                <div className="flex flex-wrap gap-1.5">
                  {[...inspectedSlice.loads].sort((a, b) => b.wh - a.wh).map((load) => (
                    <div key={load.id} className="flex items-center gap-1.5 px-2 py-1 rounded-md" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                      <div className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: load.color }} />
                      <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{load.label}</span>
                      <span className="text-[10px] font-bold tabular-nums" style={{ color: load.color }}>{fmtWh(load.wh)}</span>
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{load.overlapMin}m · {fmtKw(load.watts)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cumulative context */}
              {totalDailyWh > 0 && inspectedSliceIndex != null && (
                <div className="flex items-center gap-2 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-arrow-up-line" />
                  Used so far today: {fmtWh(cumulativeWh[inspectedSliceIndex])}
                  <span className="mx-1">·</span>
                  Remaining: {fmtWh(totalDailyWh - cumulativeWh[inspectedSliceIndex])}
                </div>
              )}
            </div>
          </>
        ) : (
          /* Default state — daily summary */
          <div className="p-3">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                <i className="ri-bar-chart-line text-[10px]" style={{ color: "var(--color-learn)" }} />
              </div>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Daily summary</span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Hover or click the chart to inspect any time slice</span>
            </div>
            {defaultPanelContent}
          </div>
        )}
      </div>
    </div>
  );
}