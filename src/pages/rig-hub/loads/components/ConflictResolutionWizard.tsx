/**
 * ConflictResolutionWizard
 *
 * Step-by-step UI for resolving concurrent load conflicts.
 * Detects overlapping high-draw loads and guides the user through
 * options: reschedule, reduce hours, or accept the risk.
 */

import { useState, useMemo } from "react";
import { LoadItem, SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";
import { safeParseJson } from "@/lib/safeStorage";

interface Conflict {
  id: string;
  loads: LoadItem[];
  combinedPeakWatts: number;
  combinedRunningWatts: number;
  severity: "critical" | "warning";
  group: string;
  description: string;
}

interface Resolution {
  conflictId: string;
  type: "reschedule" | "reduce" | "accept" | "shed";
  loadId?: string;
  newHours?: number;
  newStartHour?: number;
}

const ACCEPTED_KEY = "offgrid_conflict_accepted";

function loadAccepted(): Set<string> {
  try {
    return new Set(safeParseJson(localStorage.getItem(ACCEPTED_KEY), [] as string[]));
  } catch { return new Set(); }
}

function saveAccepted(accepted: Set<string>) {
  try {
    localStorage.setItem(ACCEPTED_KEY, JSON.stringify(Array.from(accepted)));
  } catch { /* ignore */ }
}

function detectConflicts(dcLoads: LoadItem[], acLoads: LoadItem[], inverterWatts: number | null, acceptedIds: Set<string>): Conflict[] {
  const allLoads = [...dcLoads, ...acLoads].filter((l) => l.enabled);
  const conflicts: Conflict[] = [];

  // Group by concurrent group
  const groups = new Map<string, LoadItem[]>();
  for (const load of allLoads) {
    if (!load.concurrentGroup) continue;
    if (!groups.has(load.concurrentGroup)) groups.set(load.concurrentGroup, []);
    groups.get(load.concurrentGroup)!.push(load);
  }

  for (const [group, loads] of groups) {
    if (loads.length < 2) continue;

    const combinedPeak = loads.reduce((s, l) => s + (l.peakWatts ?? l.watts) * l.qty, 0);
    const combinedRunning = loads.reduce((s, l) => s + l.watts * l.qty, 0);

    // Check if combined peak exceeds inverter or is just very high
    const exceedsInverter = inverterWatts !== null && combinedPeak > inverterWatts;
    const isHighDraw = combinedPeak > 3000;

    if (exceedsInverter || isHighDraw) {
      const groupLabels: Record<string, string> = {
        cooking: "Cooking Appliances",
        climate: "Climate Control",
        tools: "Power Tools",
        refrigeration: "Refrigeration",
        electronics: "Electronics",
        lighting: "Lighting",
        plumbing: "Plumbing",
        navigation: "Navigation",
        entertainment: "Entertainment",
        other: "Other",
      };

      conflicts.push({
        id: `conflict-${group}`,
        loads,
        combinedPeakWatts: combinedPeak,
        combinedRunningWatts: combinedRunning,
        severity: exceedsInverter ? "critical" : "warning",
        group,
        description: exceedsInverter
          ? `${groupLabels[group] ?? group} combined peak (${combinedPeak.toLocaleString()}W) exceeds your ${inverterWatts?.toLocaleString()}W inverter`
          : `${groupLabels[group] ?? group} combined peak (${combinedPeak.toLocaleString()}W) is very high — risk of tripping breakers`,
      });
    }
  }

  // Also check for AC loads that individually exceed inverter
  if (inverterWatts !== null) {
    for (const load of allLoads.filter((l) => l.type === "ac")) {
      const peak = (load.peakWatts ?? load.watts) * load.qty;
      if (peak > inverterWatts && !conflicts.find((c) => c.loads.some((cl) => cl.id === load.id))) {
        conflicts.push({
          id: `conflict-single-${load.id}`,
          loads: [load],
          combinedPeakWatts: peak,
          combinedRunningWatts: load.watts * load.qty,
          severity: "critical",
          group: load.concurrentGroup ?? "other",
          description: `${load.label} peak draw (${peak.toLocaleString()}W) exceeds your ${inverterWatts.toLocaleString()}W inverter`,
        });
      }
    }
  }

  return conflicts.filter((c) => !acceptedIds.has(c.id));
}

interface Props {
  profile: SavedLoadProfile;
  color: string;
  inverterWatts: number | null;
  onApplyResolution: (loadId: string, patch: Partial<LoadItem>) => void;
}

const STEP_LABELS = ["Detect", "Review", "Resolve", "Done"];

export default function ConflictResolutionWizard({ profile, color, inverterWatts, onApplyResolution }: Props) {
  const [step, setStep] = useState(0);
  const [currentConflictIdx, setCurrentConflictIdx] = useState(0);
  const [resolutions, setResolutions] = useState<Resolution[]>([]);
  const [appliedCount, setAppliedCount] = useState(0);
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(loadAccepted);

  const conflicts = useMemo(
    () => detectConflicts(profile.dcLoads, profile.acLoads, inverterWatts, acceptedIds),
    [profile, inverterWatts, acceptedIds]
  );

  const currentConflict = conflicts[currentConflictIdx];

  const handleStartWizard = () => {
    if (conflicts.length === 0) return;
    setStep(1);
    setCurrentConflictIdx(0);
    setResolutions([]);
  };

  const handleChooseResolution = (type: Resolution["type"], loadId?: string, patch?: Partial<LoadItem>) => {
    const res: Resolution = {
      conflictId: currentConflict.id,
      type,
      loadId,
    };
    setResolutions((prev) => [...prev.filter((r) => r.conflictId !== currentConflict.id), res]);

    if (type === "accept") {
      const next = new Set(acceptedIds);
      next.add(currentConflict.id);
      setAcceptedIds(next);
      saveAccepted(next);
    }

    if (type !== "accept" && loadId && patch) {
      onApplyResolution(loadId, patch);
      setAppliedCount((c) => c + 1);
    }

    // Move to next conflict or finish
    if (currentConflictIdx < conflicts.length - 1) {
      setCurrentConflictIdx((i) => i + 1);
    } else {
      setStep(3);
    }
  };

  const handleReset = () => {
    setStep(0);
    setCurrentConflictIdx(0);
    setResolutions([]);
    setAppliedCount(0);
  };

  const formatW = (w: number) => w >= 1000 ? `${(w / 1000).toFixed(1)}kW` : `${w}W`;

  const [showAccepted, setShowAccepted] = useState(false);
  const [recentlyAccepted, setRecentlyAccepted] = useState<string | null>(null);

  const handleUndoAccept = (conflictId: string) => {
    const next = new Set(acceptedIds);
    next.delete(conflictId);
    setAcceptedIds(next);
    saveAccepted(next);
    setRecentlyAccepted(null);
  };

  const allAcceptedConflicts = useMemo(() => {
    const accepted = loadAccepted();
    return Array.from(accepted);
  }, [acceptedIds]);

  // Step 0: Detection overview
  if (step === 0) {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className="ri-shield-check-line text-sm" style={{ color }} />
            <h2 className="text-sm font-bold text-ink">Conflict Resolution Wizard</h2>
          </div>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Detect and resolve concurrent load conflicts step by step
          </p>
        </div>

        {conflicts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl border mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
              <i className="ri-shield-check-line text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-sm font-bold text-ink mb-1">No conflicts detected</p>
            <p className="text-xs text-ink-muted max-w-sm">
              Your load plan has no concurrent conflicts. All loads can run simultaneously without overloading your system.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {conflicts.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-xl p-4 border`}
                  style={c.severity === "critical"
                    ? { background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }
                    : { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }
                  }
                >
                  <div className="flex items-center gap-2 mb-2">
                    <i className={`${c.severity === "critical" ? "ri-error-warning-line" : "ri-alert-line"} text-sm`} style={{ color: c.severity === "critical" ? "var(--color-danger)" : "var(--color-warning)" }} />
                    <span className={`text-xs font-bold`} style={{ color: c.severity === "critical" ? "var(--color-danger)" : "var(--color-warning)" }}>
                      {c.severity === "critical" ? "Critical" : "Warning"}
                    </span>
                    <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full bg-[var(--color-surface-subtle)]" style={{ color: "var(--color-ink-faint)" }}>{formatW(c.combinedPeakWatts)} peak</span>
                  </div>
                  <p className="text-[11px] text-ink-muted leading-relaxed">{c.description}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {c.loads.map((l) => (
                      <span key={l.id} className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-surface-muted text-ink-muted">
                        {l.label}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleStartWizard}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap self-start"
              style={{ backgroundColor: color }}
            >
              <i className="ri-magic-line" />
              Start Wizard — Resolve {conflicts.length} Conflict{conflicts.length !== 1 ? "s" : ""}
            </button>
          </>
        )}

        {/* Accepted conflicts toggle */}
        {allAcceptedConflicts.length > 0 && (
          <div className="border-t border-surface-border pt-4">
            <button
              onClick={() => setShowAccepted((v) => !v)}
              className="flex items-center gap-2 text-xs text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              <i className={showAccepted ? "ri-eye-off-line" : "ri-eye-line"} />
              {showAccepted ? "Hide" : "Show"} {allAcceptedConflicts.length} accepted conflict{allAcceptedConflicts.length !== 1 ? "s" : ""}
            </button>
            {showAccepted && (
              <div className="mt-3 flex flex-col gap-2">
                {allAcceptedConflicts.map((id) => (
                  <div key={id} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-surface-subtle border border-surface-border">
                    <div className="flex items-center gap-2">
                      <i className="ri-checkbox-circle-line text-ink-faint text-sm" />
                      <span className="text-xs text-ink-muted truncate">{id.replace("conflict-", "").replace("conflict-single-", "")}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#e8e3da] text-ink-faint">Accepted</span>
                    </div>
                    <button
                      onClick={() => handleUndoAccept(id)}
                      className="text-[10px] font-bold text-[#e8a020] hover:text-[#d4911a] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                    >
                      Undo Accept
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Undo accept toast */}
        {recentlyAccepted && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-subtle border border-surface-border">
            <i className="ri-information-line text-[#e8a020] text-sm" />
            <p className="text-xs text-ink-muted flex-1">Conflict accepted — it won&apos;t appear again unless you undo.</p>
            <button
              onClick={() => handleUndoAccept(recentlyAccepted)}
              className="text-xs font-bold text-[#e8a020] cursor-pointer whitespace-nowrap"
            >
              Undo
            </button>
          </div>
        )}
      </div>
    );
  }

  // Step 3: Done
  if (step === 3) {
    const accepted = resolutions.filter((r) => r.type === "accept").length;
    const resolved = resolutions.filter((r) => r.type !== "accept").length;

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ backgroundColor: `${color}15`, border: `1px solid ${color}30` }}>
            <i className="ri-check-double-line text-2xl" style={{ color }} />
          </div>
          <p className="text-sm font-bold text-ink mb-1">Wizard Complete</p>
          <p className="text-xs text-ink-muted max-w-sm">
            {resolved > 0 ? `${resolved} conflict${resolved !== 1 ? "s" : ""} resolved` : ""}
            {resolved > 0 && accepted > 0 ? " · " : ""}
            {accepted > 0 ? `${accepted} accepted as-is` : ""}
          </p>
        </div>

        <div className="border border-surface-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-surface-border bg-surface-subtle">
            <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">Resolution Summary</p>
          </div>
          {resolutions.map((r, i) => {
            const conflict = conflicts.find((c) => c.id === r.conflictId);
            return (
              <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-[#f0ece4]">
                <div className={`w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 ${
                  r.type === "accept" ? "bg-surface-muted" : "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]"
                }`}>
                  <i className={`${r.type === "accept" ? "ri-checkbox-blank-circle-line text-ink-faint" : "ri-check-line text-[var(--color-success)]"} text-xs`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">{conflict?.description ?? "Conflict"}</p>
                  <p className="text-[10px] text-ink-muted">
                    {r.type === "accept" ? "Accepted as-is" : r.type === "shed" ? "Load shed" : r.type === "reduce" ? "Hours reduced" : "Rescheduled"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-surface-border text-ink-muted hover:text-ink transition-all cursor-pointer whitespace-nowrap self-start"
        >
          <i className="ri-restart-line text-xs" />
          Run Again
        </button>
      </div>
    );
  }

  // Steps 1-2: Review & Resolve
  if (!currentConflict) return null;

  const progress = ((currentConflictIdx) / conflicts.length) * 100;

  return (
    <div className="flex flex-col gap-5">
      {/* Progress */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <i className="ri-shield-check-line text-sm" style={{ color }} />
            <h2 className="text-sm font-bold text-ink">Conflict Resolution Wizard</h2>
          </div>
          <span className="text-xs text-ink-muted">{currentConflictIdx + 1} of {conflicts.length}</span>
        </div>
        <div className="h-1.5 bg-[#e8e3da] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, backgroundColor: color }}
          />
        </div>
      </div>

      {/* Current conflict */}
      <div className={`rounded-xl p-4 border`} style={currentConflict.severity === "critical"
        ? { background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }
        : { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }
      }>
        <div className="flex items-center gap-2 mb-2">
          <i className={`${currentConflict.severity === "critical" ? "ri-error-warning-line" : "ri-alert-line"} text-sm`} style={{ color: currentConflict.severity === "critical" ? "var(--color-danger)" : "var(--color-warning)" }} />
          <span className={`text-sm font-bold`} style={{ color: currentConflict.severity === "critical" ? "var(--color-danger)" : "var(--color-warning)" }}>
            {currentConflict.severity === "critical" ? "Critical Conflict" : "Warning"}
          </span>
        </div>
        <p className="text-xs text-ink-muted leading-relaxed mb-3">{currentConflict.description}</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white rounded-lg p-2 border border-surface-border">
            <p className="text-[9px] text-ink-faint uppercase tracking-wider">Combined Peak</p>
            <p className="text-sm font-bold text-ink">{formatW(currentConflict.combinedPeakWatts)}</p>
          </div>
          <div className="bg-white rounded-lg p-2 border border-surface-border">
            <p className="text-[9px] text-ink-faint uppercase tracking-wider">Running Draw</p>
            <p className="text-sm font-bold text-ink">{formatW(currentConflict.combinedRunningWatts)}</p>
          </div>
        </div>
      </div>

      {/* Resolution options */}
      <div className="flex flex-col gap-2">
        <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">Choose a Resolution</p>

        {/* Option: Shed the highest-draw load */}
        {currentConflict.loads.length > 1 && (() => {
          const highestDraw = [...currentConflict.loads].sort((a, b) => (b.peakWatts ?? b.watts) - (a.peakWatts ?? a.watts))[0];
          return (
            <button
              onClick={() => handleChooseResolution("shed", highestDraw.id, { enabled: false })}
              className="flex items-start gap-3 p-4 rounded-xl border border-surface-border bg-white hover:bg-surface-subtle transition-all cursor-pointer text-left"
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)" }}>
                <i className="ri-scissors-line text-sm" style={{ color: "var(--color-danger)" }} />
              </div>
              <div>
                <p className="text-xs font-bold text-ink">Shed &quot;{highestDraw.label}&quot;</p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Disable the highest-draw load ({formatW((highestDraw.peakWatts ?? highestDraw.watts) * highestDraw.qty)} peak).
                  Saves {highestDraw.hoursPerDay >= 1000 ? `${(calcDailyWh(highestDraw) / 1000).toFixed(1)}kWh` : `${Math.round(calcDailyWh(highestDraw))}Wh`}/day.
                </p>
              </div>
            </button>
          );
        })()}

        {/* Option: Reduce hours on highest-draw load */}
        {currentConflict.loads.length > 0 && (() => {
          const highestDraw = [...currentConflict.loads].sort((a, b) => (b.peakWatts ?? b.watts) - (a.peakWatts ?? a.watts))[0];
          const reducedHours = Math.max(0.5, highestDraw.hoursPerDay * 0.5);
          return (
            <button
              onClick={() => handleChooseResolution("reduce", highestDraw.id, { hoursPerDay: reducedHours })}
              className="flex items-start gap-3 p-4 rounded-xl border border-surface-border bg-white hover:bg-surface-subtle transition-all cursor-pointer text-left"
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
                <i className="ri-time-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-xs font-bold text-ink">Halve hours on &quot;{highestDraw.label}&quot;</p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Reduce from {highestDraw.hoursPerDay}h to {reducedHours}h/day.
                  Cuts daily energy use by ~50% for this load.
                </p>
              </div>
            </button>
          );
        })()}

        {/* Option: Accept risk */}
        <button
          onClick={() => {
            handleChooseResolution("accept");
            setRecentlyAccepted(currentConflict.id);
            setTimeout(() => setRecentlyAccepted(null), 5000);
          }}
          className="flex items-start gap-3 p-4 rounded-xl border border-surface-border bg-white hover:bg-surface-subtle transition-all cursor-pointer text-left"
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-surface-muted flex-shrink-0 mt-0.5">
            <i className="ri-checkbox-blank-circle-line text-ink-faint text-sm" />
          </div>
          <div>
            <p className="text-xs font-bold text-ink-muted">Accept as-is</p>
            <p className="text-[11px] text-ink-faint mt-0.5">
              Keep the current plan. You understand the risk and will manage loads manually.
            </p>
          </div>
        </button>
      </div>

      {/* Skip */}
      <button
        onClick={() => {
          if (currentConflictIdx < conflicts.length - 1) {
            setCurrentConflictIdx((i) => i + 1);
          } else {
            setStep(3);
          }
        }}
        className="text-xs text-ink-faint hover:text-ink-muted transition-colors cursor-pointer self-start"
      >
        Skip this conflict →
      </button>
    </div>
  );
}