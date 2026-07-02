import { useState } from "react";
import { useNavigate } from "react-router-dom";
import HubScoreRing, { scoreColor, scoreLabel } from "./HubScoreRing";
import type { HubHealth, HubDimension } from "@/lib/hubHealthData";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

const PRIORITY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  critical: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca" },
  high:     { bg: "#fff7ed", text: "#c2410c", border: "#fed7aa" },
  medium:   { bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
  low:      { bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" },
};

function DimensionBar({ d }: { d: HubDimension }) {
  const color = scoreColor(d.score);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold" style={{ color: TEXT }}>{d.name}</span>
        <div className="flex items-center gap-1.5">
          {d.trend === "up"     && <i className="ri-arrow-up-line text-[10px]"   style={{ color: "#16a34a" }} />}
          {d.trend === "down"   && <i className="ri-arrow-down-line text-[10px]" style={{ color: "#dc2626" }} />}
          {d.trend === "stable" && <i className="ri-subtract-line text-[10px]"   style={{ color: FAINT }} />}
          <span className="text-xs font-bold" style={{ color }}>{d.score}</span>
          {d.delta !== 0 && (
            <span className="text-[10px] font-semibold" style={{ color: d.delta > 0 ? "#16a34a" : "#dc2626" }}>
              {d.delta > 0 ? "+" : ""}{d.delta}
            </span>
          )}
        </div>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${d.score}%`, background: color }} />
      </div>
    </div>
  );
}

interface Props {
  hub: HubHealth;
  index: number;
}

export default function HubCard({ hub, index }: Props) {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();
  const pc = PRIORITY_COLORS[hub.priority];
  const trendDelta = hub.overallScore - hub.previousScore;

  return (
    <div className="rounded-xl border overflow-hidden transition-all" style={{ background: CARD, borderColor: BORDER }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-left cursor-pointer"
      >
        <span className="text-xs font-black w-5 text-center flex-shrink-0" style={{ color: FAINT }}>{index + 1}</span>
        <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${hub.color}12` }}>
          <i className={`${hub.icon} text-sm`} style={{ color: hub.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold truncate" style={{ color: TEXT }}>{hub.name}</span>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
              style={{ background: pc.bg, color: pc.text, border: `1px solid ${pc.border}` }}
            >
              {hub.priority}
            </span>
          </div>
          <p className="text-[10px] truncate" style={{ color: MUTED }}>{hub.description}</p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="hidden sm:flex flex-col items-end gap-0.5">
            <span className="text-[10px] font-bold" style={{ color: scoreColor(hub.overallScore) }}>{scoreLabel(hub.overallScore)}</span>
            <span className="text-[9px]" style={{ color: FAINT }}>{hub.featuresShipped}/{hub.featuresPlanned} features</span>
          </div>
          <HubScoreRing score={hub.overallScore} size={56} stroke={5} />
          {trendDelta !== 0 && (
            <div className="hidden md:flex flex-col items-center">
              {trendDelta > 0
                ? <i className="ri-arrow-up-line text-xs" style={{ color: "#16a34a" }} />
                : <i className="ri-arrow-down-line text-xs" style={{ color: "#dc2626" }} />}
              <span className="text-[9px] font-bold" style={{ color: trendDelta > 0 ? "#16a34a" : "#dc2626" }}>
                {trendDelta > 0 ? "+" : ""}{trendDelta}
              </span>
            </div>
          )}
          <i className={`ri-arrow-down-s-line text-sm transition-transform ${expanded ? "rotate-180" : ""}`} style={{ color: FAINT }} />
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-1" style={{ borderTop: `1px solid ${BORDER}` }}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-3">
            <div className="flex flex-col gap-3">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: FAINT }}>Dimension Breakdown</p>
              {hub.dimensions.map((d) => <DimensionBar key={d.name} d={d} />)}
            </div>
            <div className="flex flex-col gap-4">
              <div className="rounded-lg p-3" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: FAINT }}>Usage (Mock)</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Daily Visits",    value: hub.usageMock.dailyVisits.toLocaleString() },
                    { label: "Weekly Active",   value: hub.usageMock.weeklyActive.toLocaleString() },
                    { label: "Completion Rate", value: `${hub.usageMock.completionRate}%` },
                    { label: "Return Rate",     value: `${hub.usageMock.returnRate}%` },
                    { label: "Avg Session",     value: `${hub.usageMock.avgSessionMin}m` },
                  ].map((m) => (
                    <div key={m.label} className="flex flex-col">
                      <span className="text-[9px]" style={{ color: FAINT }}>{m.label}</span>
                      <span className="text-sm font-bold" style={{ color: TEXT }}>{m.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg p-3" style={{ background: `${ACCENT}06`, border: `1px solid ${ACCENT}20` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: ACCENT }}>Recommendation</p>
                <p className="text-xs leading-relaxed" style={{ color: TEXT }}>{hub.recommendation}</p>
              </div>
              {hub.quickWins.length > 0 && (
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: FAINT }}>Quick Wins</p>
                  <div className="flex flex-col gap-1">
                    {hub.quickWins.map((w, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs" style={{ color: MUTED }}>
                        <i className="ri-flashlight-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "#ca8a04" }} />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {hub.blockers.length > 0 && (
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: FAINT }}>Blockers</p>
                  <div className="flex flex-col gap-1">
                    {hub.blockers.map((b, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs" style={{ color: MUTED }}>
                        <i className="ri-lock-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "#dc2626" }} />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button
                onClick={() => navigate(hub.route)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-opacity hover:opacity-90"
                style={{ background: hub.color }}
              >
                <i className="ri-external-link-line text-xs" />
                Open {hub.name}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
