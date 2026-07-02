// ── Visual Violation Overlay — Red pulsing wires, pulsing nodes on diagram ──
// R4.4: When rules are violated, the wiring diagram shows it. Hover to see details.
// Rolls Royce: Smooth pulse animations, elegant tooltips, "Fix all" action.

import { useState, useMemo } from "react";
import type { Violation } from "@/hooks/useRigValidation";

interface Props {
  violations: Violation[];
  wireSegments: Array<{ id: string; from: string; to: string; label: string }>;
  onHoverViolation?: (violation: Violation | null) => void;
  onFixAll?: () => void;
}

export default function VisualViolationOverlay({ violations, wireSegments, onHoverViolation, onFixAll }: Props) {
  const [hoveredViolation, setHoveredViolation] = useState<string | null>(null);

  const hardViolations = useMemo(() => violations.filter((v) => v.severity === "hard"), [violations]);
  const softViolations = useMemo(() => violations.filter((v) => v.severity === "soft"), [violations]);

  // Map violations to wire segments
  const violatedWireIds = useMemo(() => {
    const map: Record<string, Violation[]> = {};
    for (const v of violations) {
      if (!v.affectedComponent) continue;
      const matching = wireSegments.filter((w) => 
        w.from.includes(v.affectedComponent!) || w.to.includes(v.affectedComponent!)
      );
      for (const w of matching) {
        if (!map[w.id]) map[w.id] = [];
        map[w.id].push(v);
      }
    }
    return map;
  }, [violations, wireSegments]);

  if (violations.length === 0) return null;

  return (
    <div className="space-y-3">
      {/* Violation summary bar */}
      <div
        className="rounded-xl border p-3 flex items-center justify-between"
        style={{
          background: hardViolations.length > 0 ? "rgba(239,68,68,0.04)" : "rgba(249,115,22,0.04)",
          borderColor: hardViolations.length > 0 ? "rgba(239,68,68,0.15)" : "rgba(249,115,22,0.15)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: hardViolations.length > 0 ? "rgba(239,68,68,0.1)" : "rgba(249,115,22,0.1)" }}
          >
            <i
              className={`${hardViolations.length > 0 ? "ri-error-warning-line" : "ri-alert-line"} text-sm`}
              style={{ color: hardViolations.length > 0 ? "var(--color-danger)" : "var(--color-warning)" }}
            />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: hardViolations.length > 0 ? "var(--color-danger)" : "var(--color-warning)" }}>
              {violations.length} rule{violations.length > 1 ? "s" : ""} violated on diagram
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {hardViolations.length} hard, {softViolations.length} soft — hover wires to see details
            </p>
          </div>
        </div>
        {onFixAll && (
          <button
            onClick={onFixAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-magic-line" />
            Fix All
          </button>
        )}
      </div>

      {/* Violation list with wire mapping */}
      <div className="space-y-2">
        {violations.map((v) => {
          const isHovered = hoveredViolation === v.ruleId;
          const sevColor = v.severity === "hard" ? "var(--color-danger)" : v.severity === "soft" ? "var(--color-warning)" : "var(--color-info)";

          return (
            <div
              key={v.ruleId}
              className="rounded-xl border p-3 cursor-pointer transition-all"
              style={{
                background: isHovered ? `${sevColor}08` : "var(--color-card)",
                borderColor: isHovered ? `${sevColor}30` : "var(--color-surface-border)",
              }}
              onMouseEnter={() => {
                setHoveredViolation(v.ruleId);
                onHoverViolation?.(v);
              }}
              onMouseLeave={() => {
                setHoveredViolation(null);
                onHoverViolation?.(null);
              }}
            >
              <div className="flex items-start gap-2">
                <div
                  className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0 mt-0.5"
                  style={{ background: `${sevColor}15` }}
                >
                  <i
                    className={`${v.severity === "hard" ? "ri-error-warning-line" : v.severity === "soft" ? "ri-alert-line" : "ri-information-line"} text-[10px]`}
                    style={{ color: sevColor }}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{v.rule?.title ?? v.ruleId}</span>
                    <span
                      className="text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase"
                      style={{ background: `${sevColor}10`, color: sevColor }}
                    >
                      {v.severity}
                    </span>
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{v.message}</p>
                  {v.fixSuggestion && (
                    <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-lightbulb-line mr-0.5" />{v.fixSuggestion}
                    </p>
                  )}
                  {v.affectedComponent && (
                    <p className="text-[9px] mt-1 font-semibold" style={{ color: sevColor }}>
                      <i className="ri-git-branch-line mr-0.5" />
                      Affects: {v.affectedComponent}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend for diagram overlay */}
      <div className="flex items-center gap-4 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-0.5 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
          <span>Hard violation wire</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-0.5 rounded-full" style={{ background: "var(--color-warning)", opacity: 0.6 }} />
          <span>Soft violation wire</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full animate-ping" style={{ background: "var(--color-danger)" }} />
          <span>Pulsing node</span>
        </div>
      </div>
    </div>
  );
}