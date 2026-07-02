import { useState } from "react";
import type { CascadeConflict, CascadeResolution, CascadeActionId } from "@/lib/cascadeWarnings";
import { allConflictsResolved } from "@/lib/cascadeWarnings";

interface CascadeWarningModalProps {
  conflicts: CascadeConflict[];
  systemName: string;
  color: string;
  onConfirm: (resolutions: CascadeResolution[]) => void;
  onCancel: () => void;
}

export default function CascadeWarningModal({
  conflicts,
  systemName,
  color,
  onConfirm,
  onCancel,
}: CascadeWarningModalProps) {
  const [resolutions, setResolutions] = useState<CascadeResolution[]>([]);

  const actionableConflicts = conflicts.filter((c) => !c.isInfoOnly && c.actions.length > 0);
  const infoConflicts = conflicts.filter((c) => c.isInfoOnly || c.actions.length === 0);
  const infoOnlyConflicts = conflicts.filter((c) => c.isInfoOnly && c.actions.length > 0);

  const canProceed = allConflictsResolved(conflicts, resolutions);

  const setResolution = (conflictId: string, actionId: CascadeActionId, affectedComponent: CascadeConflict["affectedComponent"]) => {
    setResolutions((prev) => {
      const filtered = prev.filter((r) => r.conflictId !== conflictId);
      return [...filtered, { conflictId, actionId, affectedComponent }];
    });
  };

  const getResolution = (conflictId: string): CascadeActionId | null => {
    return resolutions.find((r) => r.conflictId === conflictId)?.actionId ?? null;
  };

  const severityConfig = {
    critical: { color: "var(--color-danger)", bg: "rgba(239,68,68,0.06)", border: "rgba(239,68,68,0.2)", icon: "ri-error-warning-line" },
    warning:  { color: "var(--color-warning)", bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.2)", icon: "ri-alert-line" },
    info:     { color: "#38bdf8", bg: "rgba(56,189,248,0.06)", border: "rgba(56,189,248,0.15)", icon: "ri-information-line" },
  };

  // Separate the voltage-change main conflict from its sub-impacts
  const voltageMainConflict = conflicts.find((c) => c.id === "voltage-change");
  const voltageImpacts = conflicts.filter((c) => c.id.startsWith("voltage-impact-"));
  const nonVoltageConflicts = conflicts.filter((c) => c.id !== "voltage-change" && !c.id.startsWith("voltage-impact-"));

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col z-10">

        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/8 flex-shrink-0">
          <div className="flex items-start gap-3 mb-1">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: "rgba(249,115,22,0.15)" }}>
              <i className="ri-links-line text-lg" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold text-white">Setup change affects your components</h2>
              <p className="text-[11px] text-white/40 mt-0.5 leading-relaxed">
                Your changes to <strong className="text-white/60">{systemName}</strong> conflict with components you&apos;ve already recorded. Review each one before saving.
              </p>
            </div>
            <button onClick={onCancel} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-all cursor-pointer flex-shrink-0">
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 px-6 py-4 flex flex-col gap-4">

          {/* Voltage change block — special treatment */}
          {voltageMainConflict && (
            <div className="rounded-xl overflow-hidden border" style={{ borderColor: severityConfig.critical.border }}>
              {/* Main voltage warning */}
              <div className="px-4 py-3 flex items-start gap-3" style={{ backgroundColor: severityConfig.critical.bg }}>
                <i className={`${severityConfig.critical.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color: severityConfig.critical.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: severityConfig.critical.color }}>{voltageMainConflict.title}</p>
                  <p className="text-[10px] text-white/45 leading-relaxed mt-0.5">{voltageMainConflict.detail}</p>
                </div>
              </div>

              {/* Impact list */}
              {voltageImpacts.length > 0 && (
                <div className="border-t border-white/6 px-4 py-3 flex flex-col gap-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-white/30">Components affected</p>
                  {voltageImpacts.map((impact) => (
                    <div key={impact.id} className="flex items-start gap-2">
                      <i className="ri-arrow-right-line text-[10px] text-white/25 flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-white/60">{impact.title}</span>
                        <span className="text-[10px] text-white/30"> — {impact.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Acknowledge action — required to unlock Save */}
              <div className="border-t border-white/6 px-4 py-3" style={{ background: "rgba(249,115,22,0.04)" }}>
                <div className="flex items-center gap-2 mb-2.5">
                  <i className="ri-checkbox-circle-line text-xs" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-warning)" }}>
                    Action required — choose how to proceed
                  </p>
                </div>
                {voltageMainConflict.actions.map((action) => {
                  const selected = getResolution(voltageMainConflict.id) === action.id;
                  return (
                    <button
                      key={action.id}
                      onClick={() => setResolution(voltageMainConflict.id, action.id, voltageMainConflict.affectedComponent)}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-xl border transition-all cursor-pointer text-left mb-1.5 last:mb-0"
                      style={selected
                        ? { backgroundColor: `${action.color}18`, borderColor: `${action.color}50` }
                        : { backgroundColor: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.12)" }
                      }
                    >
                      <i className={`${action.icon} text-base flex-shrink-0`} style={{ color: selected ? action.color : "rgba(255,255,255,0.3)" }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold" style={{ color: selected ? action.color : "rgba(255,255,255,0.7)" }}>{action.label}</p>
                        <p className="text-[10px] text-white/35 mt-0.5">{action.desc}</p>
                      </div>
                      <div
                        className="w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all"
                        style={selected ? { borderColor: action.color, backgroundColor: action.color } : { borderColor: "rgba(255,255,255,0.25)" }}
                      >
                        {selected && <i className="ri-check-line text-[10px] text-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Non-voltage actionable conflicts */}
          {nonVoltageConflicts.filter((c) => !c.isInfoOnly).map((conflict) => {
            const cfg = severityConfig[conflict.severity];
            const resolved = getResolution(conflict.id);

            return (
              <div key={conflict.id} className="rounded-xl overflow-hidden border" style={{ borderColor: cfg.border }}>
                {/* Conflict header */}
                <div className="px-4 py-3 flex items-start gap-3" style={{ backgroundColor: cfg.bg }}>
                  <i className={`${conflict.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color: cfg.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: cfg.color }}>{conflict.title}</p>
                    <p className="text-[10px] text-white/45 leading-relaxed mt-0.5">{conflict.detail}</p>
                  </div>
                </div>

                {/* Action choices */}
                <div className="px-4 py-3 border-t border-white/6 flex flex-col gap-1.5">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-white/30 mb-1">What would you like to do?</p>
                  {conflict.actions.map((action) => {
                    const selected = resolved === action.id;
                    return (
                      <button
                        key={action.id}
                        onClick={() => setResolution(conflict.id, action.id, conflict.affectedComponent)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                        style={selected
                          ? { backgroundColor: `${action.color}15`, borderColor: `${action.color}40` }
                          : { backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.07)" }
                        }
                      >
                        <i className={`${action.icon} text-sm flex-shrink-0`} style={{ color: selected ? action.color : "rgba(255,255,255,0.25)" }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold" style={{ color: selected ? action.color : "rgba(255,255,255,0.55)" }}>{action.label}</p>
                          <p className="text-[9px] text-white/25 leading-tight mt-0.5">{action.desc}</p>
                        </div>
                        <div
                          className="w-4 h-4 rounded-full border-2 flex-shrink-0 transition-all"
                          style={selected ? { borderColor: action.color, backgroundColor: action.color } : { borderColor: "rgba(255,255,255,0.2)" }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Info-only non-voltage conflicts */}
          {infoConflicts.filter((c) => !c.id.startsWith("voltage-")).map((conflict) => {
            const cfg = severityConfig[conflict.severity];
            return (
              <div key={conflict.id} className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ backgroundColor: cfg.bg, borderColor: cfg.border }}>
                <i className={`${cfg.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color: cfg.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: cfg.color }}>{conflict.title}</p>
                  <p className="text-[10px] text-white/40 leading-relaxed mt-0.5">{conflict.detail}</p>
                </div>
              </div>
            );
          })}

          {/* Progress indicator */}
          {actionableConflicts.length > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/3 border border-white/6">
              <div className="flex gap-1">
                {actionableConflicts.map((c) => {
                  const isResolved = resolutions.some((r) => r.conflictId === c.id);
                  return (
                    <div
                      key={c.id}
                      className="w-2 h-2 rounded-full transition-all"
                      style={{ backgroundColor: isResolved ? "#22c55e" : "rgba(255,255,255,0.15)" }}
                    />
                  );
                })}
              </div>
              <p className="text-[10px] text-white/35">
                {resolutions.filter((r) => actionableConflicts.some((c) => c.id === r.conflictId)).length} of {actionableConflicts.length} resolved
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/8 flex gap-3 flex-shrink-0">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm font-semibold text-white/50 hover:text-white hover:bg-white/5 transition-all cursor-pointer whitespace-nowrap"
          >
            Cancel save
          </button>
          <button
            onClick={() => onConfirm(resolutions)}
            disabled={!canProceed}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ backgroundColor: canProceed ? color : "#374151" }}
          >
            {canProceed ? (
              <span className="flex items-center justify-center gap-2">
                <i className="ri-check-line text-sm" />
                Save Changes
              </span>
            ) : (
              "Resolve all conflicts to continue"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
