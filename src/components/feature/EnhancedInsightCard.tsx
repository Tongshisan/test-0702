/**
 * EnhancedInsightCard — Full-featured insight with:
 *   - ROI estimation
 *   - Causal chain mapping
 *   - A/B test suggestions
 *   - Status management (new → in_progress → fixed → verified)
 *   - Snooze / dismiss with reason
 *   - Before/after metric tracking
 *   - Add to Stack integration
 */

import { useState, useCallback } from "react";
import { useWattExecutionStack } from "@/contexts/WattExecutionStackContext";
import type { HealthInsight } from "@/hooks/useHealthInsights";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

const SEVERITY_STYLES: Record<string, { bg: string; text: string; border: string; icon: string; label: string }> = {
  critical: { bg: "#fef2f2", text: "var(--color-danger)", border: "#fecaca", icon: "ri-error-warning-line", label: "CRITICAL" },
  warning:  { bg: "#fff7ed", text: "#c2410c", border: "#fed7aa", icon: "ri-alert-line", label: "WARNING" },
  info:     { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe", icon: "ri-information-line", label: "INFO" },
  positive: { bg: "#f0fdf4", text: "var(--color-success)", border: "#bbf7d0", icon: "ri-checkbox-circle-line", label: "OPPORTUNITY" },
};

const EFFORT_LABELS: Record<string, { label: string; color: string }> = {
  small:  { label: "Quick Win", color: "var(--color-success)" },
  medium: { label: "Sprint Task", color: "#ca8a04" },
  large:  { label: "Major Project", color: "var(--color-danger)" },
};

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  new:         { label: "New", color: "#6b7c6e", bg: "#f8f6f1" },
  in_progress: { label: "In Progress", color: "#1d4ed8", bg: "#eff6ff" },
  fixed:       { label: "Fixed", color: "var(--color-success)", bg: "#f0fdf4" },
  verified:    { label: "Verified", color: "#0891b2", bg: "#ecfeff" },
  dismissed:   { label: "Dismissed", color: "#6b7280", bg: "#f3f4f6" },
  snoozed:     { label: "Snoozed", color: "#ca8a04", bg: "#fefce8" },
};

interface Props {
  insight: HealthInsight;
  onStatusChange: (id: string, status: HealthInsight["status"], extra?: { dismiss_reason?: string; snoozed_until?: string }) => void;
  onSaveBeforeAfter: (id: string, before: Record<string, number>, after: Record<string, number>) => void;
  onAskWatt: (command: string) => void;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
}

export default function EnhancedInsightCard({
  insight,
  onStatusChange,
  onSaveBeforeAfter,
  onAskWatt,
  copiedId,
  onCopy,
}: Props) {
  const s = SEVERITY_STYLES[insight.severity] ?? SEVERITY_STYLES.info;
  const e = EFFORT_LABELS[insight.effort];
  const st = STATUS_STYLES[insight.status] ?? STATUS_STYLES.new;
  const [expanded, setExpanded] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [dismissReason, setDismissReason] = useState("");
  const [showDismissForm, setShowDismissForm] = useState(false);
  const [snoozeDays, setSnoozeDays] = useState(7);
  const [showSnoozeForm, setShowSnoozeForm] = useState(false);
  const [showBeforeAfter, setShowBeforeAfter] = useState(false);
  const [beforeVal, setBeforeVal] = useState("");
  const [afterVal, setAfterVal] = useState("");

  const { addToStack, isInStack, isExecuting } = useWattExecutionStack();
  const alreadyInStack = isInStack(insight.command);

  const handleAddToStack = () => {
    if (alreadyInStack || isExecuting) return;
    addToStack({
      title: insight.title,
      command: insight.command,
      severity: insight.severity,
      effort: insight.effort,
      category: insight.category === "competitive" ? "competitive" : "issues",
    });
  };

  const handleDismiss = () => {
    if (!dismissReason.trim()) return;
    onStatusChange(insight.id, "dismissed", { dismiss_reason: dismissReason });
    setShowDismissForm(false);
    setDismissReason("");
  };

  const handleSnooze = () => {
    const until = new Date();
    until.setDate(until.getDate() + snoozeDays);
    onStatusChange(insight.id, "snoozed", { snoozed_until: until.toISOString() });
    setShowSnoozeForm(false);
  };

  const handleSaveBeforeAfter = () => {
    const before = parseFloat(beforeVal);
    const after = parseFloat(afterVal);
    if (isNaN(before) || isNaN(after)) return;
    onSaveBeforeAfter(insight.id, { value: before }, { value: after });
    setShowBeforeAfter(false);
  };

  const chain = insight.causal_chain as { symptom: string; root_cause: string; fix: string } | undefined;

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: CARD, border: `1px solid ${BORDER}` }}>
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start gap-3 px-4 py-3.5 text-left cursor-pointer"
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: s.bg, border: `1px solid ${s.border}` }}>
          <i className={`${s.icon} text-sm`} style={{ color: s.text }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-xs font-bold" style={{ color: TEXT }}>{insight.title}</span>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}` }}>
              {s.label}
            </span>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: st.bg, color: st.color, border: `1px solid ${st.color}25` }}>
              {st.label}
            </span>
            {insight.metric && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${ACCENT}12`, color: ACCENT, border: `1px solid ${ACCENT}25` }}>
                {insight.metric}
              </span>
            )}
            {e && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${e.color}12`, color: e.color, border: `1px solid ${e.color}25` }}>
                {e.label}
              </span>
            )}
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: MUTED }}>{insight.description}</p>
        </div>
        <i className={`ri-arrow-down-s-line text-sm flex-shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} style={{ color: FAINT }} />
      </button>

      {/* Expanded */}
      {expanded && (
        <div className="px-4 pb-4" style={{ borderTop: `1px solid ${BORDER}` }}>
          {/* ROI Estimate */}
          {insight.roi_estimate && (
            <div className="mt-3 rounded-lg p-3" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <div className="flex items-center gap-2 mb-1">
                <i className="ri-money-dollar-circle-line text-xs" style={{ color: "var(--color-success)" }} />
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-success)" }}>Estimated Impact</p>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: TEXT }}>{insight.roi_estimate}</p>
            </div>
          )}

          {/* Causal Chain */}
          {chain && (
            <div className="mt-3 rounded-lg p-3" style={{ background: BG, border: `1px solid ${BORDER}` }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: FAINT }}>Causal Chain</p>
              <div className="flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 text-[9px] font-black" style={{ background: "#fef2f2", color: "var(--color-danger)" }}>1</div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-danger)" }}>Symptom</p>
                    <p className="text-xs" style={{ color: MUTED }}>{chain.symptom}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 text-[9px] font-black" style={{ background: "#fff7ed", color: "#c2410c" }}>2</div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "#c2410c" }}>Root Cause</p>
                    <p className="text-xs" style={{ color: MUTED }}>{chain.root_cause}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 text-[9px] font-black" style={{ background: "#f0fdf4", color: "var(--color-success)" }}>3</div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>Fix</p>
                    <p className="text-xs" style={{ color: MUTED }}>{chain.fix}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* A/B Test Suggestion */}
          {insight.ab_test_suggestion && (
            <div className="mt-3 rounded-lg p-3" style={{ background: "#eff6ff", border: "1px solid #bfdbfe" }}>
              <div className="flex items-center gap-2 mb-1">
                <i className="ri-split-cells-horizontal text-xs" style={{ color: "#1d4ed8" }} />
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#1d4ed8" }}>A/B Test Idea</p>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: TEXT }}>{insight.ab_test_suggestion}</p>
            </div>
          )}

          {/* Why it matters */}
          <div className="mt-3 rounded-lg p-3" style={{ background: s.bg, border: `1px solid ${s.border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: s.text }}>Why this matters</p>
            <p className="text-xs leading-relaxed" style={{ color: TEXT }}>{insight.action}</p>
          </div>

          {/* Command */}
          <div className="mt-3 rounded-lg p-3" style={{ background: BG, border: `1px solid ${BORDER}` }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: FAINT }}>Command to give me</p>
              <button
                onClick={() => onCopy(insight.command, insight.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-all"
                style={{ background: copiedId === insight.id ? "#dcfce7" : `${ACCENT}12`, color: copiedId === insight.id ? "var(--color-success)" : ACCENT, border: `1px solid ${copiedId === insight.id ? "#bbf7d0" : `${ACCENT}25`}` }}
              >
                <i className={`${copiedId === insight.id ? "ri-checkbox-circle-line" : "ri-file-copy-line"} text-[10px]`} />
                {copiedId === insight.id ? "Copied!" : "Copy"}
              </button>
            </div>
            <div className="rounded-lg p-3" style={{ background: "#1c2b1e", border: "1px solid #2d3d30" }}>
              <p className="text-xs leading-relaxed font-mono" style={{ color: "#a8d5b5" }}>{insight.command}</p>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={() => onAskWatt(insight.command)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={{ background: ACCENT, color: "#fff" }}
              >
                <i className="ri-robot-line text-xs" />
                Ask Watt to do this
              </button>
              <button
                onClick={handleAddToStack}
                disabled={alreadyInStack || isExecuting}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap"
                style={{
                  background: alreadyInStack ? "#f0fdf4" : `${ACCENT}08`,
                  color: alreadyInStack ? "var(--color-success)" : ACCENT,
                  border: `1px solid ${alreadyInStack ? "#bbf7d0" : `${ACCENT}20`}`,
                }}
              >
                <i className={`${alreadyInStack ? "ri-check-line" : "ri-add-line"} text-xs`} />
                {alreadyInStack ? "In Stack" : "Add to Stack"}
              </button>
            </div>
          </div>

          {/* Status Management */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold" style={{ color: FAINT }}>Status:</span>
            {(["new", "in_progress", "fixed", "verified"] as const).map((status) => (
              <button
                key={status}
                onClick={() => onStatusChange(insight.id, status)}
                className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-all"
                style={{
                  background: insight.status === status ? STATUS_STYLES[status].bg : "transparent",
                  color: insight.status === status ? STATUS_STYLES[status].color : FAINT,
                  border: `1px solid ${insight.status === status ? STATUS_STYLES[status].color + "30" : BORDER}`,
                }}
              >
                {STATUS_STYLES[status].label}
              </button>
            ))}
            <button
              onClick={() => setShowSnoozeForm(!showSnoozeForm)}
              className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-all"
              style={{ border: `1px solid ${BORDER}`, color: FAINT }}
            >
              <i className="ri-time-line text-[10px] mr-1" />
              Snooze
            </button>
            <button
              onClick={() => setShowDismissForm(!showDismissForm)}
              className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-all"
              style={{ border: `1px solid ${BORDER}`, color: FAINT }}
            >
              <i className="ri-close-circle-line text-[10px] mr-1" />
              Dismiss
            </button>
          </div>

          {/* Snooze form */}
          {showSnoozeForm && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                value={snoozeDays}
                onChange={(e) => setSnoozeDays(parseInt(e.target.value) || 7)}
                className="w-16 px-2 py-1 rounded-md text-xs"
                style={{ border: `1px solid ${BORDER}`, background: CARD }}
                min={1}
                max={90}
              />
              <span className="text-[10px]" style={{ color: MUTED }}>days</span>
              <button
                onClick={handleSnooze}
                className="px-3 py-1 rounded-md text-[10px] font-bold cursor-pointer"
                style={{ background: ACCENT, color: "#fff" }}
              >
                Snooze
              </button>
            </div>
          )}

          {/* Dismiss form */}
          {showDismissForm && (
            <div className="mt-2 flex flex-col gap-2">
              <input
                type="text"
                value={dismissReason}
                onChange={(e) => setDismissReason(e.target.value)}
                placeholder="Why are you dismissing this?"
                className="w-full px-3 py-2 rounded-md text-xs"
                style={{ border: `1px solid ${BORDER}`, background: CARD, color: TEXT }}
              />
              <button
                onClick={handleDismiss}
                disabled={!dismissReason.trim()}
                className="px-3 py-1.5 rounded-md text-[10px] font-bold cursor-pointer disabled:opacity-50 self-start"
                style={{ background: "var(--color-danger)", color: "#fff" }}
              >
                Confirm Dismiss
              </button>
            </div>
          )}

          {/* Before/After */}
          {insight.before_metric && insight.after_metric && (
            <div className="mt-3 rounded-lg p-3" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-success)" }}>Impact Measurement</p>
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-[9px]" style={{ color: FAINT }}>Before</p>
                  <p className="text-sm font-bold" style={{ color: "var(--color-danger)" }}>
                    {Object.values(insight.before_metric)[0]}
                  </p>
                </div>
                <i className="ri-arrow-right-line text-xs" style={{ color: FAINT }} />
                <div>
                  <p className="text-[9px]" style={{ color: FAINT }}>After</p>
                  <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>
                    {Object.values(insight.after_metric)[0]}
                  </p>
                </div>
                {(() => {
                  const before = Object.values(insight.before_metric!)[0];
                  const after = Object.values(insight.after_metric!)[0];
                  const delta = after - before;
                  const pct = before !== 0 ? Math.round((delta / before) * 100) : 0;
                  return (
                    <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: delta > 0 ? "#dcfce7" : "#fee2e2", color: delta > 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                      {delta > 0 ? "+" : ""}{pct}%
                    </span>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Add before/after button */}
          <button
            onClick={() => setShowBeforeAfter(!showBeforeAfter)}
            className="mt-2 text-[10px] font-bold cursor-pointer"
            style={{ color: ACCENT }}
          >
            {showBeforeAfter ? "Cancel" : "Record before/after metrics"}
          </button>

          {showBeforeAfter && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                value={beforeVal}
                onChange={(e) => setBeforeVal(e.target.value)}
                placeholder="Before"
                className="w-20 px-2 py-1 rounded-md text-xs"
                style={{ border: `1px solid ${BORDER}`, background: CARD }}
              />
              <i className="ri-arrow-right-line text-xs" style={{ color: FAINT }} />
              <input
                type="number"
                value={afterVal}
                onChange={(e) => setAfterVal(e.target.value)}
                placeholder="After"
                className="w-20 px-2 py-1 rounded-md text-xs"
                style={{ border: `1px solid ${BORDER}`, background: CARD }}
              />
              <button
                onClick={handleSaveBeforeAfter}
                className="px-3 py-1 rounded-md text-[10px] font-bold cursor-pointer"
                style={{ background: ACCENT, color: "#fff" }}
              >
                Save
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}