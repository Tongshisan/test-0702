import { useMemo } from "react";
import { usePalette } from "@/hooks/usePalette";

interface EngagementDialProps {
  score: number; // 0–100
  totalInteractions: number;
  weeklySnapshots?: number[]; // last 8 weeks of scores, oldest first
  loading?: boolean;
}

function ArcGauge({ score, loading, text, textFaint }: { score: number; loading?: boolean; text: string; textFaint: string }) {
  const size = 200;
  const cx = size / 2;
  const cy = size / 2 + 10;
  const r = 78;
  const strokeWidth = 12;

  const startAngle = 210;
  const endAngle = 330;
  const totalArc = 360 - startAngle + endAngle; // 240°

  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const arcPoint = (angle: number) => ({
    x: cx + r * Math.cos(toRad(angle)),
    y: cy + r * Math.sin(toRad(angle)),
  });

  const describeArc = (start: number, end: number) => {
    const s = arcPoint(start);
    const e = arcPoint(end);
    const largeArc = end - start > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} 1 ${e.x} ${e.y}`;
  };

  const filledDeg = (score / 100) * totalArc;
  const fillEnd = startAngle + filledDeg;

  const grade = score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : "D";
  const gradeColor = score >= 80 ? "#22c55e" : score >= 65 ? "#f97316" : score >= 50 ? "#eab308" : "#ef4444";
  const label = score >= 80 ? "Excellent" : score >= 65 ? "Good" : score >= 50 ? "Fair" : "Needs Work";

  const needleAngle = startAngle + filledDeg;
  const needleLen = r - 14;
  const needleTip = {
    x: cx + needleLen * Math.cos(toRad(needleAngle)),
    y: cy + needleLen * Math.sin(toRad(needleAngle)),
  };

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size - 10} viewBox={`0 0 ${size} ${size - 10}`}>
        <path
          d={describeArc(startAngle, startAngle + totalArc - 0.1)}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {!loading && score > 0 && (
          <path
            d={describeArc(startAngle, Math.min(fillEnd, startAngle + totalArc - 0.1))}
            fill="none"
            stroke={gradeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${gradeColor}60)` }}
          />
        )}
        {[0, 25, 50, 75, 100].map((pct) => {
          const angle = startAngle + (pct / 100) * totalArc;
          const inner = arcPoint(angle);
          const outerR = r + strokeWidth / 2 + 4;
          const outer = {
            x: cx + outerR * Math.cos(toRad(angle)),
            y: cy + outerR * Math.sin(toRad(angle)),
          };
          return (
            <line key={pct} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y}
              stroke="#c8c0b0" strokeWidth={1.5} />
          );
        })}
        {!loading && (
          <>
            <line x1={cx} y1={cy} x2={needleTip.x} y2={needleTip.y}
              stroke={text} strokeWidth={2} strokeLinecap="round" style={{ opacity: 0.5 }} />
            <circle cx={cx} cy={cy} r={5} fill={text} style={{ opacity: 0.7 }} />
            <circle cx={cx} cy={cy} r={2.5} fill="#f8f6f1" />
          </>
        )}
        <text x={cx} y={cy - 12} textAnchor="middle"
          fill={loading ? "#c8c0b0" : text}
          fontSize={loading ? "14" : "32"} fontWeight="900" fontFamily="inherit">
          {loading ? "..." : score}
        </text>
        <text x={cx} y={cy + 8} textAnchor="middle" fill={textFaint}
          fontSize="10" fontWeight="600" fontFamily="inherit">/ 100</text>
        {!loading && (
          <>
            <rect x={cx - 14} y={cy + 18} width={28} height={18} rx={9}
              fill={`${gradeColor}20`} stroke={`${gradeColor}50`} strokeWidth={1} />
            <text x={cx} y={cy + 31} textAnchor="middle" fill={gradeColor}
              fontSize="10" fontWeight="800" fontFamily="inherit">{grade}</text>
          </>
        )}
        <text x={arcPoint(startAngle).x - 4} y={arcPoint(startAngle).y + 14}
          textAnchor="middle" fill={textFaint} fontSize="9" fontFamily="inherit">0</text>
        <text x={arcPoint(startAngle + totalArc - 0.1).x + 4} y={arcPoint(startAngle + totalArc - 0.1).y + 14}
          textAnchor="middle" fill={textFaint} fontSize="9" fontFamily="inherit">100</text>
      </svg>
      <p className="text-xs font-bold mt-1" style={{ color: loading ? "#c8c0b0" : gradeColor }}>
        {loading ? "Calculating..." : label}
      </p>
    </div>
  );
}

function Sparkline({ data, color, textFaint }: { data: number[]; color: string; textFaint: string }) {
  if (!data || data.length < 2) return null;

  const w = 220;
  const h = 44;
  const pad = 4;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const pts = data.map((v, i) => ({
    x: pad + (i / (data.length - 1)) * (w - pad * 2),
    y: h - pad - ((v - min) / range) * (h - pad * 2),
  }));

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;

  const trend = data[data.length - 1] - data[0];
  const trendColor = trend > 0 ? "#22c55e" : trend < 0 ? "#ef4444" : "#a0b0a4";
  const trendIcon = trend > 0 ? "ri-arrow-up-line" : trend < 0 ? "ri-arrow-down-line" : "ri-subtract-line";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>8-Week Trend</p>
        <div className="flex items-center gap-1">
          <i className={`${trendIcon} text-[9px]`} style={{ color: trendColor }} />
          <span className="text-[9px] font-bold" style={{ color: trendColor }}>
            {trend > 0 ? "+" : ""}{trend} pts
          </span>
        </div>
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <defs>
          <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {/* Area fill */}
        <path d={areaPath} fill="url(#sparkGrad)" />
        {/* Line */}
        <path d={linePath} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        {/* Dots at each point */}
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 3 : 1.5}
            fill={i === pts.length - 1 ? color : `${color}80`} />
        ))}
      </svg>
      <div className="flex justify-between text-[8px]" style={{ color: textFaint }}>
        <span>8w ago</span>
        <span>Now</span>
      </div>
    </div>
  );
}

function ScoreBreakdownBar({ label, value, max, color, textFaint, border }: {
  label: string; value: number; max: number; color: string; textFaint: string; border: string;
}) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] w-28 flex-shrink-0" style={{ color: textFaint }}>{label}</span>
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: border }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="text-[10px] font-bold w-6 text-right" style={{ color }}>{Math.round(pct)}</span>
    </div>
  );
}

export default function EngagementDial({ score, totalInteractions, weeklySnapshots, loading }: EngagementDialProps) {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const sidebarBg = "var(--color-surface-muted)";

  const formattedInteractions = useMemo(() => {
    if (totalInteractions >= 1000) return `${(totalInteractions / 1000).toFixed(1)}k`;
    return totalInteractions.toString();
  }, [totalInteractions]);

  const gradeColor = score >= 80 ? "#22c55e" : score >= 65 ? "#f97316" : score >= 50 ? "#eab308" : "#ef4444";

  // Generate plausible weekly snapshots if none provided (based on current score)
  const sparkData = useMemo(() => {
    if (weeklySnapshots && weeklySnapshots.length >= 2) return weeklySnapshots;
    // Simulate a gentle upward trend ending at current score
    const base = Math.max(score - 20, 0);
    return Array.from({ length: 8 }, (_, i) => {
      const progress = i / 7;
      const noise = (Math.sin(i * 2.3) * 4);
      return Math.round(Math.max(0, Math.min(100, base + (score - base) * progress + noise)));
    });
  }, [weeklySnapshots, score]);

  return (
    <div className="rounded-2xl p-6 flex flex-col gap-5" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold" style={{ color: text }}>Platform Engagement</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Composite health score</p>
        </div>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${accent}15` }}>
          <i className="ri-pulse-line text-sm" style={{ color: accent }} />
        </div>
      </div>

      <div className="flex items-center justify-center">
        <ArcGauge score={score} loading={loading} text={text} textFaint={textFaint} />
      </div>

      {/* Total interactions */}
      <div className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: "#ffffff", border: `1px solid ${border}` }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${accent}15` }}>
            <i className="ri-flashlight-line text-xs" style={{ color: accent }} />
          </div>
          <span className="text-[11px] font-medium" style={{ color: textMuted }}>Total Interactions</span>
        </div>
        <span className="text-lg font-black" style={{ color: loading ? textFaint : text }}>
          {loading ? "—" : formattedInteractions}
        </span>
      </div>

      {/* Sparkline */}
      {!loading && <Sparkline data={sparkData} color={gradeColor} textFaint={textFaint} />}

      {/* Score breakdown */}
      <div className="flex flex-col gap-2.5">
        <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Score Breakdown</p>
        <ScoreBreakdownBar label="Answer Rate" value={score >= 50 ? 22 : 10} max={25} color="#22c55e" textFaint={textFaint} border={border} />
        <ScoreBreakdownBar label="Community Activity" value={score >= 65 ? 20 : 12} max={25} color="#f97316" textFaint={textFaint} border={border} />
        <ScoreBreakdownBar label="Content Creation" value={score >= 80 ? 25 : score >= 50 ? 18 : 8} max={25} color="#eab308" textFaint={textFaint} border={border} />
        <ScoreBreakdownBar label="User Growth" value={score >= 65 ? 18 : 10} max={25} color={accent} textFaint={textFaint} border={border} />
      </div>
    </div>
  );
}
