/**
 * NextBestActionCard — Dynamic empty state / progress card for Rig Hub.
 *
 * Shows a single, clear next action based on the rig's current state.
 * Replaces the static "blank canvas" empty state.
 */

import { useNavigate } from "react-router-dom";
import { useNextBestAction } from "@/hooks/useNextBestAction";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  hasLoads: boolean;
  isMonitoringConnected: boolean;
  /** compact mode for rig list cards */
  compact?: boolean;
}

const STEPS = [
  { id: "add-loads",          label: "Add loads",       icon: "ri-plug-line" },
  { id: "run-wizard",         label: "Size system",     icon: "ri-magic-line" },
  { id: "add-location",       label: "Set location",    icon: "ri-map-pin-line" },
  { id: "connect-monitoring", label: "Connect monitor", icon: "ri-wifi-line" },
  { id: "plan-trip",          label: "Plan trip",       icon: "ri-map-2-line" },
];

export default function NextBestActionCard({ system, locationProfile, hasLoads, isMonitoringConnected, compact = false }: Props) {
  const navigate = useNavigate();
  const action = useNextBestAction({ system, locationProfile, hasLoads, isMonitoringConnected });

  const currentStepIdx = STEPS.findIndex((s) => s.id === action.id);

  if (compact) {
    return (
      <button
        onClick={() => navigate(action.path)}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all text-left"
        style={{
          background: `color-mix(in srgb, ${action.color} 4%, var(--color-card))`,
          borderColor: `color-mix(in srgb, ${action.color} 25%, transparent)`,
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${action.color} 50%, transparent)`; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${action.color} 25%, transparent)`; }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${action.color} 12%, transparent)` }}>
          <i className={`${action.icon} text-sm`} style={{ color: action.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{action.cta}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <div className="h-1 flex-1 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${action.completionPct}%`, background: action.color }} />
            </div>
            <span className="text-[9px] font-bold flex-shrink-0" style={{ color: action.color }}>{action.completionPct}%</span>
          </div>
        </div>
        <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: action.color }} />
      </button>
    );
  }

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Progress steps */}
      <div className="px-5 pt-5 pb-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-1 mb-1">
          {STEPS.map((step, i) => {
            const isDone = i < currentStepIdx;
            const isCurrent = i === currentStepIdx;
            return (
              <div key={step.id} className="flex items-center gap-1 flex-1 min-w-0">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 transition-all"
                  style={{
                    background: isDone ? "var(--color-success)" : isCurrent ? action.color : "var(--color-surface-muted)",
                    border: isCurrent ? `2px solid ${action.color}` : "none",
                  }}
                >
                  {isDone
                    ? <i className="ri-check-line text-[9px]" style={{ color: "var(--color-card)" }} />
                    : <i className={`${step.icon} text-[9px]`} style={{ color: isCurrent ? "var(--color-card)" : "var(--color-ink-faint)" }} />
                  }
                </div>
                {i < STEPS.length - 1 && (
                  <div className="flex-1 h-0.5 rounded-full" style={{ background: isDone ? "var(--color-success)" : "var(--color-surface-muted)" }} />
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between mt-2">
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Step {currentStepIdx + 1} of {STEPS.length}
          </p>
          <p className="text-[10px] font-bold" style={{ color: action.color }}>
            {action.completionPct}% complete
          </p>
        </div>
      </div>

      {/* Action content */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `color-mix(in srgb, ${action.color} 10%, transparent)` }}
          >
            <i className={`${action.icon} text-xl`} style={{ color: action.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-extrabold mb-1 leading-snug" style={{ color: "var(--color-ink)" }}>
              {action.headline}
            </h3>
            <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
              {action.sub}
            </p>
            <button
              onClick={() => navigate(action.path)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: action.color, color: "var(--color-card)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              {action.cta}
              <i className="ri-arrow-right-line text-sm" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
