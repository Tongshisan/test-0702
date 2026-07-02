/**
 * InteractiveHealthGrid
 * - Dimension averages, Top Gainers, Biggest Gaps — all click-to-open
 * - Hover reveals checkbox for multi-select
 * - Sticky bottom bar when items selected: Send to Watt / Copy to clipboard
 */

import { useState, useCallback } from "react";
import HubScoreRing, { scoreColor } from "./HubScoreRing";
import type { HubHealth } from "@/lib/hubHealthData";

const BG     = "#f8f6f1";
const CARD   = "#ffffff";
const TEXT   = "#1c2b1e";
const MUTED  = "#6b7c6e";
const FAINT  = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

const PRIORITY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  critical: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca" },
  high:     { bg: "#fff7ed", text: "#c2410c", border: "#fed7aa" },
  medium:   { bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
  low:      { bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" },
};

// ── Types ─────────────────────────────────────────────────────────────────────
export interface SelectableItem {
  id: string;
  label: string;
  type: "dimension" | "gainer" | "gap" | "quickwin";
  score?: number;
  priority?: string;
  detail: string;
  actions: string[];
  hub?: string;
}

interface DimAvg {
  name: string;
  avg: number;
  trend: "up" | "down" | "stable";
  bestHub: string;
  worstHub: string;
}

interface Props {
  dimAvgs: DimAvg[];
  topGainers: HubHealth[];
  biggestGaps: HubHealth[];
  quickWins: { hub: string; wins: string[]; impact: "high" | "medium" | "low" }[];
  onSendToWatt: (prompt: string) => void;
}

// ── Dimension Detail Drawer ───────────────────────────────────────────────────
function DimDetailDrawer({ dim, hubs }: { dim: DimAvg; hubs: HubHealth[] }) {
  const dimScores = hubs.map((h) => ({
    name: h.name,
    score: h.dimensions.find((d) => d.name === dim.name)?.score ?? 0,
    details: h.dimensions.find((d) => d.name === dim.name)?.details ?? [],
    color: h.color,
    icon: h.icon,
    priority: h.priority,
  })).sort((a, b) => a.score - b.score);

  return (
    <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
      <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>
        All Hubs — {dim.name}
      </p>
      <div className="flex flex-col gap-2">
        {dimScores.map((h) => (
          <div key={h.name} className="flex items-start gap-3 p-2.5 rounded-lg" style={{ background: BG }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${h.color}12` }}>
              <i className={`${h.icon} text-xs`} style={{ color: h.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold" style={{ color: TEXT }}>{h.name}</span>
                <span className="text-xs font-black" style={{ color: scoreColor(h.score) }}>{h.score}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden mb-2" style={{ background: BORDER }}>
                <div className="h-full rounded-full" style={{ width: `${h.score}%`, background: scoreColor(h.score) }} />
              </div>
              <div className="flex flex-col gap-0.5">
                {h.details.slice(0, 3).map((d, i) => (
                  <p key={i} className="text-[10px]" style={{ color: d.startsWith("Missing") ? "#c2410c" : MUTED }}>
                    {d.startsWith("Missing") ? "⚠ " : "✓ "}{d}
                  </p>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Hub Detail Drawer ─────────────────────────────────────────────────────────
function HubDetailDrawer({ hub }: { hub: HubHealth }) {
  const pc = PRIORITY_COLORS[hub.priority];
  return (
    <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: FAINT }}>Dimension Breakdown</p>
          <div className="flex flex-col gap-2">
            {hub.dimensions.map((d) => (
              <div key={d.name} className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold" style={{ color: TEXT }}>{d.name}</span>
                  <span className="text-[11px] font-bold" style={{ color: scoreColor(d.score) }}>{d.score}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                  <div className="h-full rounded-full" style={{ width: `${d.score}%`, background: scoreColor(d.score) }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-lg p-3" style={{ background: `${ACCENT}06`, border: `1px solid ${ACCENT}20` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: ACCENT }}>Recommendation</p>
            <p className="text-xs leading-relaxed" style={{ color: TEXT }}>{hub.recommendation}</p>
          </div>
          {hub.quickWins.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: FAINT }}>Quick Wins</p>
              <div className="flex flex-col gap-1">
                {hub.quickWins.map((w, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[11px]" style={{ color: MUTED }}>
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
                  <div key={i} className="flex items-start gap-1.5 text-[11px]" style={{ color: MUTED }}>
                    <i className="ri-lock-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "#dc2626" }} />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Selectable Row Wrapper ────────────────────────────────────────────────────
function SelectableRow({
  itemId,
  selected,
  onToggle,
  children,
  expandable = true,
}: {
  itemId: string;
  selected: boolean;
  onToggle: (id: string) => void;
  children: (expanded: boolean, toggleExpand: () => void) => React.ReactNode;
  expandable?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="relative rounded-xl border overflow-hidden transition-all"
      style={{
        background: selected ? `${ACCENT}06` : CARD,
        borderColor: selected ? `${ACCENT}40` : BORDER,
        outline: selected ? `2px solid ${ACCENT}30` : "none",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Checkbox — appears on hover or when selected */}
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(itemId); }}
        className="absolute top-2.5 left-2.5 z-10 w-5 h-5 flex items-center justify-center rounded-md border transition-all cursor-pointer"
        style={{
          opacity: hovered || selected ? 1 : 0,
          background: selected ? ACCENT : CARD,
          borderColor: selected ? ACCENT : BORDER,
          pointerEvents: hovered || selected ? "auto" : "none",
        }}
        title={selected ? "Deselect" : "Select"}
      >
        {selected && <i className="ri-check-line text-[10px] text-white" />}
      </button>

      {children(expanded, () => expandable && setExpanded((v) => !v))}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function InteractiveHealthGrid({
  dimAvgs,
  topGainers,
  biggestGaps,
  quickWins,
  onSendToWatt,
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expandedDim, setExpandedDim] = useState<string | null>(null);
  const [expandedGainer, setExpandedGainer] = useState<string | null>(null);
  const [expandedGap, setExpandedGap] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // All hubs for dim detail
  const allHubs = [...topGainers, ...biggestGaps].filter(
    (h, i, arr) => arr.findIndex((x) => x.id === h.id) === i
  );

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    const allIds = [
      ...dimAvgs.map((d) => `dim:${d.name}`),
      ...topGainers.map((h) => `gainer:${h.id}`),
      ...biggestGaps.map((h) => `gap:${h.id}`),
    ];
    setSelected(new Set(allIds));
  }, [dimAvgs, topGainers, biggestGaps]);

  const clearAll = useCallback(() => setSelected(new Set()), []);

  // Build a structured prompt from selected items
  const buildPrompt = useCallback((): string => {
    const lines: string[] = ["# Hub Health — Selected Items for Review\n"];

    selected.forEach((id) => {
      if (id.startsWith("dim:")) {
        const name = id.replace("dim:", "");
        const d = dimAvgs.find((x) => x.name === name);
        if (d) {
          lines.push(`## Dimension: ${d.name}`);
          lines.push(`- Average score: ${d.avg}/100`);
          lines.push(`- Best hub: ${d.bestHub}`);
          lines.push(`- Needs most work: ${d.worstHub}`);
          lines.push(`- Trend: ${d.trend}\n`);
        }
      } else if (id.startsWith("gainer:")) {
        const hubId = id.replace("gainer:", "");
        const h = topGainers.find((x) => x.id === hubId);
        if (h) {
          lines.push(`## Top Gainer: ${h.name}`);
          lines.push(`- Score: ${h.overallScore} (was ${h.previousScore}, +${h.overallScore - h.previousScore})`);
          lines.push(`- ${h.featuresShipped}/${h.featuresPlanned} features shipped`);
          lines.push(`- Recommendation: ${h.recommendation}`);
          lines.push(`- Quick wins: ${h.quickWins.join("; ")}\n`);
        }
      } else if (id.startsWith("gap:")) {
        const hubId = id.replace("gap:", "");
        const h = biggestGaps.find((x) => x.id === hubId);
        if (h) {
          lines.push(`## Biggest Gap: ${h.name} [${h.priority.toUpperCase()}]`);
          lines.push(`- Score: ${h.overallScore}/100`);
          lines.push(`- Recommendation: ${h.recommendation}`);
          lines.push(`- Quick wins: ${h.quickWins.join("; ")}`);
          lines.push(`- Blockers: ${h.blockers.join("; ")}\n`);
        }
      }
    });

    lines.push("---");
    lines.push("Please analyse these items and suggest a prioritised action plan. For each item, tell me: what to do first, estimated effort, and expected impact.");

    return lines.join("\n");
  }, [selected, dimAvgs, topGainers, biggestGaps]);

  const handleSendToWatt = useCallback(() => {
    onSendToWatt(buildPrompt());
  }, [buildPrompt, onSendToWatt]);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(buildPrompt());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [buildPrompt]);

  const selectedCount = selected.size;

  return (
    <div className="flex flex-col gap-4 relative">

      {/* ── Section header with select-all ── */}
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: FAINT }}>
          Platform Snapshot — Click any item to expand · Hover to select
        </p>
        <div className="flex items-center gap-2">
          {selectedCount > 0 && (
            <button
              onClick={clearAll}
              className="text-[10px] font-bold cursor-pointer px-2 py-1 rounded-lg transition-colors"
              style={{ color: MUTED, border: `1px solid ${BORDER}`, background: CARD }}
            >
              Clear ({selectedCount})
            </button>
          )}
          <button
            onClick={selectAll}
            className="text-[10px] font-bold cursor-pointer px-2 py-1 rounded-lg transition-colors"
            style={{ color: ACCENT, border: `1px solid ${ACCENT}30`, background: `${ACCENT}08` }}
          >
            Select All
          </button>
        </div>
      </div>

      {/* ── Dimension Averages ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: FAINT }}>
          Dimension Averages Across All Hubs
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {dimAvgs.map((d) => {
            const itemId = `dim:${d.name}`;
            const isSelected = selected.has(itemId);
            const isExpanded = expandedDim === d.name;

            return (
              <div
                key={d.name}
                className="relative rounded-xl border overflow-hidden transition-all cursor-pointer"
                style={{
                  background: isSelected ? `${ACCENT}06` : BG,
                  borderColor: isSelected ? `${ACCENT}40` : BORDER,
                  outline: isSelected ? `2px solid ${ACCENT}30` : "none",
                }}
                onMouseEnter={(e) => {
                  const cb = e.currentTarget.querySelector<HTMLButtonElement>(".dim-checkbox");
                  if (cb) cb.style.opacity = "1";
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) {
                    const cb = e.currentTarget.querySelector<HTMLButtonElement>(".dim-checkbox");
                    if (cb) cb.style.opacity = "0";
                  }
                }}
              >
                {/* Checkbox */}
                <button
                  className="dim-checkbox absolute top-2 right-2 z-10 w-5 h-5 flex items-center justify-center rounded-md border transition-all cursor-pointer"
                  style={{
                    opacity: isSelected ? 1 : 0,
                    background: isSelected ? ACCENT : CARD,
                    borderColor: isSelected ? ACCENT : BORDER,
                  }}
                  onClick={(e) => { e.stopPropagation(); toggleSelect(itemId); }}
                  title={isSelected ? "Deselect" : "Select"}
                >
                  {isSelected && <i className="ri-check-line text-[10px] text-white" />}
                </button>

                {/* Main content — click to expand */}
                <button
                  className="w-full text-left p-3 flex flex-col gap-1.5"
                  onClick={() => setExpandedDim(isExpanded ? null : d.name)}
                >
                  <div className="flex items-center justify-between pr-6">
                    <span className="text-xs font-semibold" style={{ color: TEXT }}>{d.name}</span>
                    <div className="flex items-center gap-1">
                      {d.trend === "up" && <i className="ri-arrow-up-line text-[10px]" style={{ color: "#16a34a" }} />}
                      {d.trend === "down" && <i className="ri-arrow-down-line text-[10px]" style={{ color: "#dc2626" }} />}
                      <span className="text-xs font-bold" style={{ color: scoreColor(d.avg) }}>{d.avg}</span>
                      <i className={`ri-arrow-down-s-line text-[10px] transition-transform ml-1 ${isExpanded ? "rotate-180" : ""}`} style={{ color: FAINT }} />
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                    <div className="h-full rounded-full" style={{ width: `${d.avg}%`, background: scoreColor(d.avg) }} />
                  </div>
                  <div className="flex items-center justify-between text-[9px]" style={{ color: FAINT }}>
                    <span>Best: <span className="font-semibold" style={{ color: TEXT }}>{d.bestHub}</span></span>
                    <span>Needs work: <span className="font-semibold" style={{ color: TEXT }}>{d.worstHub}</span></span>
                  </div>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="px-3 pb-3">
                    <DimDetailDrawer dim={d} hubs={allHubs} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Top Gainers + Biggest Gaps ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Top Gainers */}
        <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>Top Gainers</p>
          <div className="flex flex-col gap-2">
            {topGainers.map((h) => {
              const itemId = `gainer:${h.id}`;
              const isSelected = selected.has(itemId);
              const isExpanded = expandedGainer === h.id;
              const delta = h.overallScore - h.previousScore;

              return (
                <div
                  key={h.id}
                  className="relative rounded-xl border overflow-hidden transition-all"
                  style={{
                    background: isSelected ? `${ACCENT}06` : BG,
                    borderColor: isSelected ? `${ACCENT}40` : BORDER,
                    outline: isSelected ? `2px solid ${ACCENT}30` : "none",
                  }}
                  onMouseEnter={(e) => {
                    const cb = e.currentTarget.querySelector<HTMLButtonElement>(".gainer-checkbox");
                    if (cb) cb.style.opacity = "1";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      const cb = e.currentTarget.querySelector<HTMLButtonElement>(".gainer-checkbox");
                      if (cb) cb.style.opacity = "0";
                    }
                  }}
                >
                  {/* Checkbox */}
                  <button
                    className="gainer-checkbox absolute top-2.5 left-2.5 z-10 w-5 h-5 flex items-center justify-center rounded-md border transition-all cursor-pointer"
                    style={{
                      opacity: isSelected ? 1 : 0,
                      background: isSelected ? ACCENT : CARD,
                      borderColor: isSelected ? ACCENT : BORDER,
                    }}
                    onClick={(e) => { e.stopPropagation(); toggleSelect(itemId); }}
                  >
                    {isSelected && <i className="ri-check-line text-[10px] text-white" />}
                  </button>

                  <button
                    className="w-full text-left flex items-center gap-3 p-2.5 pl-9 cursor-pointer"
                    onClick={() => setExpandedGainer(isExpanded ? null : h.id)}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${h.color}12` }}>
                      <i className={`${h.icon} text-sm`} style={{ color: h.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: TEXT }}>{h.name}</p>
                      <p className="text-[10px] truncate" style={{ color: MUTED }}>{h.featuresShipped} features shipped</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <i className="ri-arrow-up-line text-xs" style={{ color: "#16a34a" }} />
                      <span className="text-sm font-bold" style={{ color: "#16a34a" }}>+{delta}</span>
                    </div>
                    <HubScoreRing score={h.overallScore} size={40} stroke={4} />
                    <i className={`ri-arrow-down-s-line text-xs transition-transform ${isExpanded ? "rotate-180" : ""}`} style={{ color: FAINT }} />
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3">
                      <HubDetailDrawer hub={h} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Biggest Gaps */}
        <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>
            Biggest Gaps (Critical + High Priority)
          </p>
          <div className="flex flex-col gap-2">
            {biggestGaps.map((h) => {
              const itemId = `gap:${h.id}`;
              const isSelected = selected.has(itemId);
              const isExpanded = expandedGap === h.id;
              const pc = PRIORITY_COLORS[h.priority];

              return (
                <div
                  key={h.id}
                  className="relative rounded-xl border overflow-hidden transition-all"
                  style={{
                    background: isSelected ? `${ACCENT}06` : pc.bg,
                    borderColor: isSelected ? `${ACCENT}40` : pc.border,
                    outline: isSelected ? `2px solid ${ACCENT}30` : "none",
                  }}
                  onMouseEnter={(e) => {
                    const cb = e.currentTarget.querySelector<HTMLButtonElement>(".gap-checkbox");
                    if (cb) cb.style.opacity = "1";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      const cb = e.currentTarget.querySelector<HTMLButtonElement>(".gap-checkbox");
                      if (cb) cb.style.opacity = "0";
                    }
                  }}
                >
                  {/* Checkbox */}
                  <button
                    className="gap-checkbox absolute top-2.5 left-2.5 z-10 w-5 h-5 flex items-center justify-center rounded-md border transition-all cursor-pointer"
                    style={{
                      opacity: isSelected ? 1 : 0,
                      background: isSelected ? ACCENT : CARD,
                      borderColor: isSelected ? ACCENT : BORDER,
                    }}
                    onClick={(e) => { e.stopPropagation(); toggleSelect(itemId); }}
                  >
                    {isSelected && <i className="ri-check-line text-[10px] text-white" />}
                  </button>

                  <button
                    className="w-full text-left flex items-center gap-3 p-2.5 pl-9 cursor-pointer"
                    onClick={() => setExpandedGap(isExpanded ? null : h.id)}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${h.color}12` }}>
                      <i className={`${h.icon} text-sm`} style={{ color: h.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold truncate" style={{ color: TEXT }}>{h.name}</p>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                          style={{ background: pc.bg, color: pc.text, border: `1px solid ${pc.border}` }}
                        >
                          {h.priority}
                        </span>
                      </div>
                      <p className="text-[10px] truncate" style={{ color: MUTED }}>{h.recommendation.slice(0, 70)}...</p>
                    </div>
                    <HubScoreRing score={h.overallScore} size={40} stroke={4} />
                    <i className={`ri-arrow-down-s-line text-xs transition-transform ${isExpanded ? "rotate-180" : ""}`} style={{ color: FAINT }} />
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3">
                      <HubDetailDrawer hub={h} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Quick Wins (selectable) ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>
          Quick Wins — High Impact, Low Effort
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickWins.slice(0, 9).map((q, i) => {
            const itemId = `qw:${i}`;
            const isSelected = selected.has(itemId);
            return (
              <div
                key={i}
                className="relative flex items-start gap-2.5 p-3 rounded-lg cursor-pointer transition-all"
                style={{
                  background: isSelected ? `${ACCENT}08` : BG,
                  border: `1px solid ${isSelected ? `${ACCENT}40` : BORDER}`,
                  outline: isSelected ? `2px solid ${ACCENT}25` : "none",
                }}
                onMouseEnter={(e) => {
                  const cb = e.currentTarget.querySelector<HTMLButtonElement>(".qw-checkbox");
                  if (cb) cb.style.opacity = "1";
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) {
                    const cb = e.currentTarget.querySelector<HTMLButtonElement>(".qw-checkbox");
                    if (cb) cb.style.opacity = "0";
                  }
                }}
                onClick={() => toggleSelect(itemId)}
              >
                <button
                  className="qw-checkbox absolute top-2 right-2 z-10 w-4 h-4 flex items-center justify-center rounded border transition-all cursor-pointer"
                  style={{
                    opacity: isSelected ? 1 : 0,
                    background: isSelected ? ACCENT : CARD,
                    borderColor: isSelected ? ACCENT : BORDER,
                  }}
                  onClick={(e) => { e.stopPropagation(); toggleSelect(itemId); }}
                >
                  {isSelected && <i className="ri-check-line text-[9px] text-white" />}
                </button>
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${ACCENT}12` }}>
                  <i className="ri-flashlight-line text-xs" style={{ color: ACCENT }} />
                </div>
                <div className="min-w-0 pr-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color: FAINT }}>{q.hub}</p>
                  <p className="text-xs" style={{ color: TEXT }}>{q.wins[0]}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Sticky Action Bar ── */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          transform: selectedCount > 0 ? "translateY(0)" : "translateY(100%)",
          pointerEvents: selectedCount > 0 ? "auto" : "none",
        }}
      >
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 pb-4">
          <div
            className="rounded-2xl p-4 flex items-center justify-between gap-4 flex-wrap"
            style={{
              background: TEXT,
              border: `1px solid ${ACCENT}40`,
              boxShadow: "0 -4px 32px color-mix(in srgb, #0000.18)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${ACCENT}30` }}
              >
                <i className="ri-checkbox-multiple-line text-sm" style={{ color: "#86efac" }} />
              </div>
              <div>
                <p className="text-sm font-black text-white">{selectedCount} item{selectedCount !== 1 ? "s" : ""} selected</p>
                <p className="text-[10px]" style={{ color: "#86efac" }}>Ready to send to Watt or copy as markdown</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={clearAll}
                className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={{ color: "#9ca3af", border: "1px solid #374151", background: "transparent" }}
              >
                Clear
              </button>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={{ color: TEXT, background: "#f3f4f6", border: "1px solid #e5e7eb" }}
              >
                <i className={`${copied ? "ri-check-line" : "ri-clipboard-line"} text-xs`} />
                {copied ? "Copied!" : "Copy as Markdown"}
              </button>
              <button
                onClick={handleSendToWatt}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap text-white"
                style={{ background: ACCENT }}
              >
                <i className="ri-robot-line text-xs" />
                Send {selectedCount} to Watt
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
