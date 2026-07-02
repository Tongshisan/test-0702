import { useMemo } from "react";
import type { TimelineBar, TimeSegment } from "./types";
import { segmentDuration, fmtHour } from "./utils";
import { computeBucketPeakW } from "./calcEngine";
import { getAcOverhead } from "@/lib/solarCapacity";
import { type SeasonKey } from "@/lib/seasonDetect";

type BucketId = "morning" | "afternoon" | "evening" | "overnight";

interface TimeBucket {
  id: BucketId;
  label: string;
  hours: string;
  startHour: number;
  endHour: number;
  icon: string;
  color: string;
}

const BUCKETS: TimeBucket[] = [
  {
    id: "morning",
    label: "Morning",
    hours: "6am–12pm",
    startHour: 6,
    endHour: 12,
    icon: "ri-sun-foggy-line",
    color: "var(--color-period-morning)",
  },
  {
    id: "afternoon",
    label: "Afternoon",
    hours: "12pm–5pm",
    startHour: 12,
    endHour: 17,
    icon: "ri-sun-line",
    color: "var(--color-period-afternoon)",
  },
  {
    id: "evening",
    label: "Evening",
    hours: "5pm–10pm",
    startHour: 17,
    endHour: 22,
    icon: "ri-moon-line",
    color: "var(--color-period-evening)",
  },
  {
    id: "overnight",
    label: "Overnight",
    hours: "10pm–6am",
    startHour: 22,
    endHour: 30,
    icon: "ri-moon-foggy-line",
    color: "var(--color-period-night)",
  },
];

/** Convert a segment to non-wrapping pieces in 0-48h linear space. */
function unwrapSegments(seg: TimeSegment): Array<{ start: number; end: number }> {
  const s = seg.startHour;
  const e = seg.endHour;
  if (e < s) {
    return [
      { start: s, end: 24 },
      { start: 24, end: 24 + e },
    ];
  }
  return [{ start: s, end: e }];
}

/** Check if a segment overlaps with a bucket. */
function segmentOverlapsBucket(seg: TimeSegment, bucket: TimeBucket): boolean {
  const pieces = unwrapSegments(seg);
  const bStart = bucket.startHour;
  const bEnd = bucket.endHour;
  return pieces.some((p) => p.start < bEnd && p.end > bStart);
}

/** Return true if any segment of the bar overlaps the bucket. */
export function barInBucket(bar: TimelineBar, bucket: TimeBucket): boolean {
  return bar.segments.some((seg) => segmentOverlapsBucket(seg, bucket));
}

/** Get all bucket IDs a bar belongs to. */
export function getBarBuckets(bar: TimelineBar): BucketId[] {
  const ids = new Set<BucketId>();
  for (const b of BUCKETS) {
    if (barInBucket(bar, b)) ids.add(b.id);
  }
  return Array.from(ids);
}

interface BucketLoad {
  id: string;
  label: string;
  watts: number;
  color: string;
  icon: string;
  bucketWh: number;
  bucketRanges: string[];
}

/** Compute overlap hours for a segment within a bucket. */
function computeBucketOverlap(
  seg: TimeSegment,
  bucket: TimeBucket,
): { hours: number; ranges: string[] } {
  const pieces = unwrapSegments(seg);
  const bStart = bucket.startHour;
  const bEnd = bucket.endHour;

  let totalHours = 0;
  const ranges: string[] = [];

  for (const p of pieces) {
    const overlapStart = Math.max(p.start, bStart);
    const overlapEnd = Math.min(p.end, bEnd);
    const hours = Math.max(0, overlapEnd - overlapStart);
    if (hours > 0.01) {
      totalHours += hours;
      const ds = p.start >= 24 ? p.start - 24 : p.start;
      const de = p.end >= 24 ? p.end - 24 : p.end;
      const actualStart = Math.max(ds, overlapStart >= 24 ? overlapStart - 24 : overlapStart);
      const actualEnd = Math.min(de, overlapEnd >= 24 ? overlapEnd - 24 : overlapEnd);
      if (actualEnd > actualStart) {
        ranges.push(`${fmtHour(actualStart)}–${fmtHour(actualEnd)}`);
      }
    }
  }

  return { hours: totalHours, ranges };
}

/* ── Format helpers ─────────────────────────────────────────── */
function fmtKw(w: number): string {
  if (w >= 1000) {
    return `${(w / 1000).toFixed(2)}kW`;
  }
  return `${Math.round(w)}W`;
}

function fmtAmps(a: number): string {
  if (a >= 100) return `${Math.round(a)}A`;
  if (a >= 10) return `${a.toFixed(1)}A`;
  return `${a.toFixed(2)}A`;
}

function fmtAh(ah: number): string {
  if (ah >= 100) return `${Math.round(ah)}Ah`;
  if (ah >= 10) return `${ah.toFixed(1)}Ah`;
  return `${ah.toFixed(2)}Ah`;
}

/* ── Peak intensity colour helper ─────────────────────────── */
function peakColorClass(watts: number, maxW: number): string {
  const ratio = maxW > 0 ? watts / maxW : 0;
  if (ratio > 0.8) return "#b91c1c";   // deep red — cable territory
  if (ratio > 0.5) return "#c2410c";   // burnt orange — inverter check
  if (ratio > 0.3) return "#b45309";   // amber
  if (ratio > 0.15) return "#047857";  // emerald
  return "#059669";                    // soft green — easy
}

interface TimeBucketSectionProps {
  bars: TimelineBar[];
  highlightedBarId: string | null;
  onHoverBar: (barId: string | null) => void;
  /** System voltage — required for A / Ah calculations */
  voltage: number;
  /** Active season — used to tint bucket section bars with the season's theme color */
  activeSeason?: SeasonKey | null;
}

// Season CSS variable map for tinting buckets
const SEASON_CSS_VAR: Record<SeasonKey, string> = {
  summer: "var(--color-season-summer)",
  autumn: "var(--color-season-autumn)",
  winter: "var(--color-season-winter)",
  spring: "var(--color-season-spring)",
};

// Each time-of-day bucket gets its own distinct season color variant
// Index matches BUCKETS order: morning(0), afternoon(1), evening(2), overnight(3)
const SEASON_BUCKET_COLORS: Record<SeasonKey, [string, string, string, string]> = {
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

const SEASON_ICON: Record<SeasonKey, string> = {
  summer: "ri-sun-line",
  autumn: "ri-leaf-line",
  winter: "ri-snowflake-line",
  spring: "ri-flower-line",
};

export default function TimeBucketSection({
  bars,
  highlightedBarId,
  onHoverBar,
  voltage,
  activeSeason,
}: TimeBucketSectionProps) {
  // When a season is active, use its color to tint the mini bars inside each bucket.
  // This makes it visually obvious which season context you’re viewing.
  const seasonColor = activeSeason ? SEASON_CSS_VAR[activeSeason] : null;
  const bucketData = useMemo(() => {
    const perBucket = BUCKETS.map((bucket) => {
      const loads: BucketLoad[] = [];
      for (const bar of bars) {
        if (!barInBucket(bar, bucket)) continue;

        let bucketWh = 0;
        const ranges: string[] = [];
        const acOverhead = bar.isAc ? getAcOverhead() : 1;
        for (const seg of bar.segments) {
          const { hours, ranges: segRanges } = computeBucketOverlap(seg, bucket);
          bucketWh += bar.watts * hours * bar.dutyCycle * acOverhead;
          ranges.push(...segRanges);
        }

        loads.push({
          id: bar.id,
          label: bar.label,
          watts: bar.watts,
          color: bar.color,
          icon: bar.icon,
          bucketWh,
          bucketRanges: [...new Set(ranges)],
        });
      }

      const concurrentWatts = computeBucketPeakW(bars, bucket.startHour, bucket.endHour);
      const totalBucketWh = loads.reduce((s, l) => s + l.bucketWh, 0);
      const totalBucketAh = voltage > 0 ? totalBucketWh / voltage : 0;
      const peakAmps = voltage > 0 ? concurrentWatts / voltage : 0;
      const bucketDuration = bucket.endHour > 24
        ? (24 - bucket.startHour) + (bucket.endHour - 24)
        : bucket.endHour - bucket.startHour;
      const avgWatts = bucketDuration > 0 ? totalBucketWh / bucketDuration : 0;

      const sortedLoads = [...loads].sort((a, b) => b.watts - a.watts);

      return {
        bucket,
        loads: sortedLoads,
        concurrentWatts,
        peakAmps,
        totalBucketWh,
        totalBucketAh,
        avgWatts,
        bucketDuration,
      };
    });

    return perBucket;
  }, [bars, voltage]);

  if (bars.length === 0) return null;

  const maxConcurrent = Math.max(...bucketData.map((d) => d.concurrentWatts), 1);
  const maxBucketWh = Math.max(...bucketData.map((d) => d.totalBucketWh), 1);
  const intensity = (watts: number) =>
    maxConcurrent > 0 ? watts / maxConcurrent : 0;

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{
              background: seasonColor
                ? `color-mix(in srgb, ${seasonColor} 12%, var(--color-surface))`
                : "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))",
            }}
          >
            <i
              className={activeSeason ? `${SEASON_ICON[activeSeason]} text-xs` : "ri-time-line text-xs"}
              style={{ color: seasonColor ?? "var(--color-learn)", fontSize: "12px" }}
            />
          </div>
          <div>
            <p
              className="text-xs font-bold"
              style={{ color: "var(--color-ink)" }}
            >
              When things run
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              Loads grouped by time of day
            </p>
          </div>
        </div>
        {activeSeason && seasonColor && (
          <span
            className="text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0"
            style={{
              background: `color-mix(in srgb, ${seasonColor} 12%, var(--color-surface))`,
              color: seasonColor,
              border: `1px solid ${seasonColor}30`,
            }}
          >
            <i className={SEASON_ICON[activeSeason]} style={{ fontSize: "8px" }} />
            {activeSeason.charAt(0).toUpperCase() + activeSeason.slice(1)} view
          </span>
        )}
      </div>

      {/* ── Four time buckets ─────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {bucketData.map(
          ({ bucket, loads, concurrentWatts, totalBucketWh }, bucketIdx) => {
            const isHighlighted =
              highlightedBarId != null &&
              loads.some((l) => l.id === highlightedBarId);
            const h = intensity(concurrentWatts);
            const usageRatio = maxBucketWh > 0 ? totalBucketWh / maxBucketWh : 0;

            // When a season is active, each bucket gets a distinct seasonal color variant
            const bucketSeasonColor = activeSeason
              ? SEASON_BUCKET_COLORS[activeSeason][bucketIdx]
              : null;

            const bgMix = Math.round(3 + h * 12);
            const bgColor = bucketSeasonColor
              ? `color-mix(in srgb, ${bucketSeasonColor} ${bgMix + 4}%, var(--color-card))`
              : `color-mix(in srgb, ${bucket.color} ${bgMix}%, var(--color-card))`;
            const borderColor = bucketSeasonColor
              ? h > 0.3
                ? `${bucketSeasonColor}70`
                : `${bucketSeasonColor}40`
              : h > 0.6
                ? `${bucket.color}60`
                : h > 0.3
                  ? `${bucket.color}40`
                  : "var(--color-border)";
            const barOpacity = 0.25 + h * 0.75;

            void peakColorClass(concurrentWatts, maxConcurrent);

            return (
              <div
                key={bucket.id}
                className="flex flex-col items-start p-3 rounded-xl border transition-all text-left"
                style={{
                  background: isHighlighted
                    ? `color-mix(in srgb, ${bucket.color} 6%, var(--color-card))`
                    : bgColor,
                  borderColor,
                  borderWidth: "1px",
                }}
                onMouseEnter={() => {
                  if (loads.length === 1) onHoverBar(loads[0].id);
                }}
                onMouseLeave={() => onHoverBar(null)}
              >
                {/* Mini bar — uses per-bucket season color variant for strong contrast */}
                <div className="w-full h-10 flex items-end justify-center mb-2 relative">
                  <div
                    className="w-5 rounded-full overflow-hidden"
                    style={{
                      height: "100%",
                      background: "var(--color-surface-muted)",
                    }}
                  >
                    <div
                      className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-500"
                      style={{
                        height: `${Math.max(4, usageRatio * 100)}%`,
                        background: bucketSeasonColor
                          ? bucketSeasonColor
                          : bucket.color,
                        opacity: barOpacity,
                      }}
                    />
                  </div>
                </div>

                {/* Label — includes season icon indicator when season is active */}
                <div className="flex items-center gap-1.5 mb-1">
                  <div
                    className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
                    style={{
                      background: bucketSeasonColor
                        ? `color-mix(in srgb, ${bucketSeasonColor} 18%, var(--color-surface))`
                        : `${bucket.color}12`,
                    }}
                  >
                    <i
                      className={`${bucket.icon} text-[10px]`}
                      style={{ color: bucketSeasonColor ?? bucket.color }}
                    />
                  </div>
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {bucket.label}
                  </span>
                  {/* Season icon badge — shows which season this bucket is tinted with */}
                  {activeSeason && bucketSeasonColor && (
                    <div
                      className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
                      style={{
                        background: `color-mix(in srgb, ${bucketSeasonColor} 20%, var(--color-surface))`,
                      }}
                      title={`${activeSeason} season view`}
                    >
                      <i
                        className={`${SEASON_ICON[activeSeason]} text-[8px]`}
                        style={{ color: bucketSeasonColor }}
                      />
                    </div>
                  )}
                </div>

                <span
                  className="text-[9px] mb-2"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  {bucket.hours}
                </span>

                {/* Total consumption — just Wh */}
                <div className="w-full">
                  <p
                    className="text-sm font-bold tabular-nums"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {totalBucketWh >= 1000
                      ? `${(totalBucketWh / 1000).toFixed(2)}kWh`
                      : `${Math.round(totalBucketWh)}Wh`}
                  </p>
                </div>
              </div>
            );
          },
        )}
      </div>
    </div>
  );
}