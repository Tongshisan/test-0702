// src/components/feature/RigCompletionChecklist.tsx
// v1 — Friendly completion checklist for new users with incomplete rigs

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

export interface GapItem {
  id: string;
  label: string;
  severity: "critical" | "warning" | "optimise";
  category: "core" | "location" | "loads" | "identity" | "distribution";
}

interface RigCompletionChecklistProps {
  rigName: string;
  gaps: GapItem[];
  acknowledgedGaps: Set<string>;
  onAcknowledge: (gapId: string) => void;
  onDismiss?: () => void;
  compact?: boolean;
}

const CATEGORY_META: Record<string, { label: string; icon: string; color: string; description: string }> = {
  core: { label: "Core Components", icon: "ri-cpu-line", color: "var(--color-warning)", description: "Battery, solar, and charging hardware" },
  location: { label: "Location", icon: "ri-map-pin-line", color: "var(--color-success)", description: "Where you camp — drives solar estimates" },
  loads: { label: "Loads", icon: "ri-plug-line", color: "#06b6d4", description: "What you plug in — determines battery size" },
  identity: { label: "Rig Identity", icon: "ri-id-card-line", color: "var(--color-warning-alt)", description: "Name, photo, and rig details" },
  distribution: { label: "Distribution", icon: "ri-node-tree", color: "#a3e635", description: "Cables, fuses, and wiring" },
};

export default function RigCompletionChecklist({
  rigName,
  gaps,
  acknowledgedGaps,
  onAcknowledge,
  onDismiss,
  compact = false,
}: RigCompletionChecklistProps) {
  const navigate = useNavigate();

  const unacknowledged = useMemo(
    () => gaps.filter((g) => !acknowledgedGaps.has(g.id)),
    [gaps, acknowledgedGaps]
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, GapItem[]>();
    for (const g of unacknowledged) {
      const list = map.get(g.category) ?? [];
      list.push(g);
      map.set(g.category, list);
    }
    return map;
  }, [unacknowledged]);

  const criticalCount = unacknowledged.filter((g) => g.severity === "critical").length;
  const progress = gaps.length > 0 ? Math.round(((gaps.length - unacknowledged.length) / gaps.length) * 100) : 100;

  if (unacknowledged.length === 0) return null;

  const handleAction = (gap: GapItem) => {
    switch (gap.category) {
      case "core":
        navigate(`/rigs`);
        break;
      case "location":
        navigate(`/rigs`);
        break;
      case "loads":
        navigate(`/rigs`);
        break;
      case "identity":
        navigate(`/rigs`);
        break;
      case "distribution":
        navigate(`/wiring`);
        break;
      default:
        navigate(`/rigs`);
    }
  };

  if (compact) {
    return (
      <div className="rounded-2xl border p-4 mb-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${criticalCount > 0 ? "var(--color-warning)" : "var(--color-warning-alt)"}12` }}>
            <i className="ri-checkbox-multiple-line text-sm" style={{ color: criticalCount > 0 ? "var(--color-warning)" : "var(--color-warning-alt)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold truncate" style={{ color: "var(--color-ink)" }}>
              {rigName} — {unacknowledged.length} item{unacknowledged.length > 1 ? "s" : ""} to complete
            </p>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progress}%`, background: criticalCount > 0 ? "var(--color-warning)" : "var(--color-success)" }}
                />
              </div>
              <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{progress}%</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {unacknowledged.slice(0, 4).map((g) => (
            <button
              key={g.id}
              onClick={() => handleAction(g)}
              className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{
                background: g.severity === "critical" ? "#fef2e8" : "#f0ece4",
                color: g.severity === "critical" ? "#c2410c" : "#6b7c6e",
                border: g.severity === "critical" ? "1px solid #fed7aa" : "1px solid transparent",
              }}
            >
              {g.severity === "critical" && <i className="ri-error-warning-line text-[8px]" />}
              {g.label}
            </button>
          ))}
          {unacknowledged.length > 4 && (
            <span className="text-[9px] font-bold px-2 py-1 rounded-md" style={{ color: "var(--color-ink-faint)", background: "#f0ece4" }}>
              +{unacknowledged.length - 4} more
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden mb-6" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="px-5 py-4 flex items-center gap-3" style={{ background: "#faf8f4", borderBottom: "1px solid #e8e3da" }}>
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${criticalCount > 0 ? "var(--color-warning)" : "var(--color-warning-alt)"}12` }}>
          <i className="ri-checkbox-multiple-line text-base" style={{ color: criticalCount > 0 ? "var(--color-warning)" : "var(--color-warning-alt)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            Finish setting up {rigName}
          </p>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
            {unacknowledged.length} thing{unacknowledged.length > 1 ? "s" : ""} left — complete your rig to unlock the full dashboard
          </p>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors hover:opacity-70 shrink-0"
            style={{ color: "var(--color-ink-faint)" }}
            aria-label="Dismiss checklist"
          >
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: "1px solid #f0ece4" }}>
        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${progress}%`, background: criticalCount > 0 ? "var(--color-warning)" : "var(--color-success)" }}
          />
        </div>
        <span className="text-[10px] font-black" style={{ color: "var(--color-ink-faint)" }}>{progress}%</span>
      </div>

      {/* Categories */}
      <div className="p-4 space-y-3">
        {Array.from(byCategory.entries()).map(([catId, items]) => {
          const meta = CATEGORY_META[catId] ?? CATEGORY_META.core;
          return (
            <div key={catId} className="rounded-xl border p-3" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${meta.color}12` }}>
                  <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                </div>
                <div>
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{meta.label}</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{meta.description}</p>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                {items.map((gap) => (
                  <div
                    key={gap.id}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 group"
                    style={{ background: gap.severity === "critical" ? "#fef2e8" : "transparent" }}
                  >
                    <button
                      onClick={() => onAcknowledge(gap.id)}
                      className="w-5 h-5 flex items-center justify-center rounded border cursor-pointer transition-all shrink-0 hover:border-current"
                      style={{
                        borderColor: gap.severity === "critical" ? "var(--color-warning)" : "#d4cfc6",
                        background: acknowledgedGaps.has(gap.id) ? (gap.severity === "critical" ? "var(--color-warning)" : "var(--color-success)") : "transparent",
                      }}
                      aria-label={`Mark ${gap.label} as done`}
                    >
                      {acknowledgedGaps.has(gap.id) && <i className="ri-check-line text-[10px] text-white" />}
                    </button>
                    <span
                      className="text-[11px] font-semibold flex-1"
                      style={{
                        color: gap.severity === "critical" ? "#c2410c" : "var(--color-ink)",
                        textDecoration: acknowledgedGaps.has(gap.id) ? "line-through" : "none",
                        opacity: acknowledgedGaps.has(gap.id) ? 0.5 : 1,
                      }}
                    >
                      {gap.label}
                    </span>
                    {gap.severity === "critical" && (
                      <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: "#fef2e8", color: "#c2410c" }}>
                        NEEDS ACTION
                      </span>
                    )}
                    <button
                      onClick={() => handleAction(gap)}
                      className="text-[10px] font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70 shrink-0"
                      style={{ color: meta.color }}
                    >
                      Fix →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer nudge */}
      {progress < 50 && (
        <div className="px-5 py-3 flex items-center gap-2" style={{ background: "#faf8f4", borderTop: "1px solid #f0ece4" }}>
          <i className="ri-lightbulb-line text-xs" style={{ color: "var(--color-warning-alt)" }} />
          <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            Tip: Completing your load list unlocks accurate autonomy estimates and trip viability scores.
          </p>
        </div>
      )}
    </div>
  );
}