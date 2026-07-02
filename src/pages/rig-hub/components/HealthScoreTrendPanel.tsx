/**
 * HealthScoreTrendPanel — Real health score + 30-day trend on Overview
 *
 * Pulls actual health_score_history rows from Supabase and displays
 * a mini sparkline + current score / grade.
 */

import { useHealthScoreHistory } from "@/hooks/useHealthScoreHistory";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aText: "var(--color-build)",
  ok: "var(--color-success)",
  critical: "var(--color-danger)",
};

interface Props {
  systemId: string;
  currentScore: number;
  currentGrade: string;
  compact?: boolean;
  hideIfEmpty?: boolean;
}

export default function HealthScoreTrendPanel({ systemId, currentScore, currentGrade, compact, hideIfEmpty }: Props) {
  const { history, loading, trend, delta } = useHealthScoreHistory(systemId, currentScore, currentGrade);

  if (hideIfEmpty && !loading && history.length < 2) return null;

  const sparkline = (() => {
    if (history.length < 2) return null;
    const scores = history.map((h) => h.score);
    const min = Math.min(...scores);
    const max = Math.max(...scores);
    const range = max - min || 1;
    const width = 160;
    const height = compact ? 20 : 32;
    const step = width / (scores.length - 1);
    const points = scores.map((s, i) => {
      const x = i * step;
      const y = height - ((s - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    });
    const polyline = points.join(" ");
    return { polyline, width, height };
  })();

  const trendColor = trend === "up" ? P.ok : trend === "down" ? P.critical : P.aText;

  return (
    <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
      <div className={`flex items-center ${compact ? 'mb-2' : 'justify-between mb-3'}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-heart-pulse-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Health Trend</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>30-day trend</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`font-black ${compact ? 'text-lg' : 'text-2xl'}`} style={{ color: currentScore >= 80 ? P.ok : currentScore >= 60 ? P.aText : P.critical }}>{currentScore}</span>
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${currentScore >= 80 ? P.ok : currentScore >= 60 ? P.aText : P.critical}15`, color: currentScore >= 80 ? P.ok : currentScore >= 60 ? P.aText : P.critical }}>
            {currentGrade}
          </span>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-3">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      )}

      {!loading && history.length < 2 && (
        <div className="flex flex-col items-center justify-center py-3 text-center">
          <p className="text-[10px]" style={{ color: P.inkMuted }}>Not enough history yet.</p>
        </div>
      )}

      {!loading && sparkline && (
        <div className="space-y-2">
          <svg width="100%" viewBox={`0 0 ${sparkline.width} ${sparkline.height}`} className="rounded-lg" style={{ background: `${P.a}04` }}>
            <polyline
              points={sparkline.polyline}
              fill="none"
              stroke={trendColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx={sparkline.width}
              cy={sparkline.height - ((history[history.length - 1].score - Math.min(...history.map((h) => h.score))) / (Math.max(...history.map((h) => h.score)) - Math.min(...history.map((h) => h.score)) || 1)) * (sparkline.height - 4) - 2}
              r="3"
              fill={trendColor}
            />
          </svg>
          {!compact && (
            <div className="flex items-center justify-between">
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {history.length} snapshots · {new Date(history[0].recordedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – {new Date(history[history.length - 1].recordedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </p>
              {trend && delta !== null && (
                <span className="text-[10px] font-bold" style={{ color: trendColor }}>
                  {trend === "up" ? "↑" : trend === "down" ? "↓" : "→"} {Math.abs(delta)} pts
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}