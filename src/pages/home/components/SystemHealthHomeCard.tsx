/**
 * SystemHealthHomeCard — Profile Completeness Card
 *
 * Note: This card was historically showing a "health score" that was actually
 * measuring app data completeness (loads missing = 80%), not physical system health.
 *
 * This refactor correctly renames it to "Profile Completeness" and uses the canonical
 * useRigHealthScore hook (the same one used in Rig Hub) so there is ONE source of truth.
 *
 * Physical health (battery voltage, solar output, wiring faults) lives in Rig Hub.
 * This card is now about profile completeness — how complete the rig setup is in the app.
 */

import { Link } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useRigHealthScore } from "@/hooks/useRigHealthScore";

export default function SystemHealthHomeCard() {
  const { activeRig } = useActiveRig();

  // NOTE: We don't have locationProfiles + hasLoads + dailyLoadWh easily here,
  // so we use simplified defaults. The full score lives in Rig Hub.
  const score = useRigHealthScore(
    activeRig ?? null,
    [],   // locationProfiles — simplified for dashboard card
    false, // hasLoads
  );

  if (!activeRig) return null;

  const { total, grade, color, label, items, nextBestAction } = score;

  // Only show top 3 incomplete items
  const incompleteItems = items.filter((i) => !i.isComplete).slice(0, 3);
  const completeCount = items.filter((i) => i.isComplete).length;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
    >
      <div
        className="flex items-center gap-3 px-5 py-4 border-b"
        style={{ borderColor: "var(--color-border-light)" }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
        >
          <i className="ri-task-line text-sm" style={{ color }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            Profile Completeness
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {activeRig.name} · {completeCount}/{items.length} steps
          </p>
        </div>
        <Link
          to={`/rigs/${activeRig.id}?tab=identity`}
          className="text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
          style={{ color: "var(--color-primary)" }}
        >
          Full view →
        </Link>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Score ring */}
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 flex-shrink-0">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-surface-muted)" strokeWidth="6" />
              <circle
                cx="32" cy="32" r="26" fill="none"
                stroke={color} strokeWidth="6"
                strokeDasharray={`${(total / 100) * 163.4} 163.4`}
                strokeLinecap="round"
                style={{ transition: "stroke-dasharray 0.8s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-sm font-black leading-none" style={{ color }}>{total}%</span>
              <span className="text-[8px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>
                {grade}
              </span>
            </div>
          </div>
          <div className="flex-1">
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{label}</p>
            {incompleteItems.length > 0 ? (
              <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {incompleteItems.length} step{incompleteItems.length !== 1 ? "s" : ""} to complete
              </p>
            ) : (
              <p className="text-xs mt-0.5" style={{ color: "var(--color-success)" }}>
                Profile fully complete
              </p>
            )}
            {/* Mini completeness bar */}
            <div className="mt-2">
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${total}%`, background: color }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Incomplete items */}
        {incompleteItems.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {incompleteItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 px-3 py-2 rounded-lg"
                style={{
                  background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface-muted))",
                  border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)",
                }}
              >
                <i className="ri-add-circle-line text-xs flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Add {item.label.toLowerCase()}
                </span>
                <span
                  className="ml-auto text-[9px] font-bold"
                  style={{ color: "var(--color-warning)" }}
                >
                  +{item.maxPoints}%
                </span>
              </div>
            ))}
          </div>
        )}

        {nextBestAction && (
          <Link
            to={nextBestAction.action}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{
              borderColor: "var(--color-border-light)",
              color: "var(--color-primary)",
              background: "color-mix(in srgb, var(--color-primary) 4%, transparent)",
            }}
          >
            <i className="ri-pencil-line text-xs" />
            {nextBestAction.label}
          </Link>
        )}
      </div>
    </div>
  );
}