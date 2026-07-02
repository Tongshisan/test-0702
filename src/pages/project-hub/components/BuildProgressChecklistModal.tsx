/**
 * BuildProgressChecklistModal — Interactive check-off UI for build phases
 *
 * Opens from the Project Hub "Build Progress" section.
 * Reads/writes build_guide_progress table so the bars update in real time.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useEscClose } from "@/hooks/useEscClose";

// ── Step definitions per phase ────────────────────────────────────────────

interface BuildStep {
  stepId: string;
  label: string;
}

interface BuildPhaseDef {
  key: string;
  label: string;
  icon: string;
  color: string;
  steps: BuildStep[];
}

const BUILD_PHASES_DEF: BuildPhaseDef[] = [
  {
    key: "prep",
    label: "Preparation",
    icon: "ri-clipboard-line",
    color: "#d97706",
    steps: [
      { stepId: "prep_1", label: "Vehicle prep & floor layout" },
      { stepId: "prep_2", label: "Wire routing plan drawn" },
      { stepId: "prep_3", label: "Component placement mockup" },
      { stepId: "prep_4", label: "Ventilation & cooling planned" },
      { stepId: "prep_5", label: "Tools & parts inventoried" },
    ],
  },
  {
    key: "battery_bank",
    label: "Battery Bank",
    icon: "ri-battery-charge-line",
    color: "#10b981",
    steps: [
      { stepId: "battery_1", label: "Battery tray/box fabricated" },
      { stepId: "battery_2", label: "Battery secured & vented" },
      { stepId: "battery_3", label: "Main fuse installed" },
      { stepId: "battery_4", label: "Disconnect switch wired" },
      { stepId: "battery_5", label: "BMS installed & configured" },
      { stepId: "battery_6", label: "Battery bank tested" },
    ],
  },
  {
    key: "solar_mppt",
    label: "Solar & MPPT",
    icon: "ri-sun-line",
    color: "#f59e0b",
    steps: [
      { stepId: "solar_1", label: "Roof mounts installed" },
      { stepId: "solar_2", label: "Panels mounted & secured" },
      { stepId: "solar_3", label: "MC4 connections made" },
      { stepId: "solar_4", label: "Panel wiring to entry gland" },
      { stepId: "solar_5", label: "MPPT controller mounted" },
      { stepId: "solar_6", label: "MPPT wired to battery bus" },
      { stepId: "solar_7", label: "Solar system tested" },
    ],
  },
  {
    key: "distribution",
    label: "Distribution",
    icon: "ri-git-branch-line",
    color: "#0891b2",
    steps: [
      { stepId: "dist_1", label: "DC distribution panel mounted" },
      { stepId: "dist_2", label: "Main busbars installed" },
      { stepId: "dist_3", label: "Branch circuits wired" },
      { stepId: "dist_4", label: "Fuses & breakers installed" },
      { stepId: "dist_5", label: "AC inverter connected" },
    ],
  },
  {
    key: "commissioning",
    label: "Commissioning",
    icon: "ri-check-double-line",
    color: "#7c3aed",
    steps: [
      { stepId: "comm_1", label: "All connections torqued" },
      { stepId: "comm_2", label: "Smoke test — power on" },
      { stepId: "comm_3", label: "Load test under real draw" },
      { stepId: "comm_4", label: "Final inspection complete" },
    ],
  },
];

// ── Props ─────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  onProgressChanged: () => void;
  systemId: string;
}

export default function BuildProgressChecklistModal({ open, onClose, onProgressChanged, systemId }: Props) {
  const { user } = useAuth();
  const [completedSet, setCompletedSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  // ── Load current progress ──
  const loadProgress = useCallback(async () => {
    if (!user || !systemId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("build_guide_progress")
        .select("phase, step_id, completed")
        .eq("user_id", user.id)
        .eq("system_id", systemId);
      if (err) throw err;
      const set = new Set<string>();
      if (data) {
        for (const row of data) {
          if (row.completed) set.add(row.step_id);
        }
      }
      setCompletedSet(set);
    } catch {
      setError("Couldn't load progress. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [user, systemId]);

  useEffect(() => {
    if (open) loadProgress();
  }, [open, loadProgress]);

  // ── Toggle a step ──
  const toggleStep = useCallback(async (phase: string, stepId: string) => {
    if (!user || !systemId) return;

    const currentlyCompleted = completedSet.has(stepId);
    // Optimistic update
    setCompletedSet((prev) => {
      const next = new Set(prev);
      if (currentlyCompleted) next.delete(stepId);
      else next.add(stepId);
      return next;
    });

    setSaving((prev) => {
      const next = new Set(prev);
      next.add(stepId);
      return next;
    });

    try {
      // Check if row exists first
      const { data: existing } = await supabase
        .from("build_guide_progress")
        .select("id")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .eq("phase", phase)
        .eq("step_id", stepId)
        .maybeSingle();

      if (existing?.id) {
        // Update existing row
        const { error: err } = await supabase
          .from("build_guide_progress")
          .update({
            completed: !currentlyCompleted,
            completed_at: currentlyCompleted ? null : new Date().toISOString(),
          })
          .eq("id", existing.id);
        if (err) throw err;
      } else if (!currentlyCompleted) {
        // Insert new row (only when marking complete — no need to insert if unmarking a non-existent row)
        const { error: err } = await supabase
          .from("build_guide_progress")
          .insert({
            user_id: user.id,
            system_id: systemId,
            phase,
            step_id: stepId,
            completed: true,
            completed_at: new Date().toISOString(),
          });
        if (err) throw err;
      }
      onProgressChanged();
    } catch {
      // Revert on failure
      setCompletedSet((prev) => {
        const next = new Set(prev);
        if (currentlyCompleted) next.add(stepId);
        else next.delete(stepId);
        return next;
      });
    } finally {
      setSaving((prev) => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
    }
  }, [user, systemId, completedSet, onProgressChanged]);

  // ── Compute stats ──
  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    const phaseStats: Record<string, { total: number; done: number }> = {};
    for (const phase of BUILD_PHASES_DEF) {
      let pTotal = 0;
      let pDone = 0;
      for (const step of phase.steps) {
        pTotal++;
        total++;
        if (completedSet.has(step.stepId)) {
          pDone++;
          done++;
        }
      }
      phaseStats[phase.key] = { total: pTotal, done: pDone };
    }
    return { total, done, overallPct: total > 0 ? Math.round((done / total) * 100) : 0, phaseStats };
  }, [completedSet]);

  useEscClose(onClose, { enabled: open });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-start justify-center pt-[10vh] p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="absolute inset-0"
        style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(6px)" }}
      />
      <div
        className="relative w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-2xl border"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-hammer-line text-sm" style={{ color: "var(--color-build)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Build Progress Checklist</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {stats.done} of {stats.total} steps checked off — {stats.overallPct}% complete
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-80"
            style={{ background: "var(--color-surface-subtle)" }}
          >
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-build) 20%, transparent)", borderTopColor: "var(--color-build)" }} />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center py-8">
              <p className="text-xs mb-3" style={{ color: "var(--color-danger)" }}>{error}</p>
              <button onClick={loadProgress} className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                <i className="ri-refresh-line mr-1.5" />Retry
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Overall bar */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${stats.overallPct}%`, background: "var(--color-build)" }}
                  />
                </div>
                <span className="text-sm font-black" style={{ color: "var(--color-build)" }}>{stats.overallPct}%</span>
              </div>

              {/* Phases */}
              {BUILD_PHASES_DEF.map((phase) => {
                const ps = stats.phaseStats[phase.key];
                const phasePct = ps && ps.total > 0 ? Math.round((ps.done / ps.total) * 100) : 0;
                const allDone = ps && ps.done === ps.total;

                return (
                  <div key={phase.key}>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, ${phase.color} 12%, transparent)` }}>
                        <i className={`${allDone ? "ri-check-line" : phase.icon} text-[10px]`} style={{ color: allDone ? "var(--color-success)" : phase.color }} />
                      </div>
                      <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{phase.label}</span>
                      <span className="text-[10px] font-bold ml-auto" style={{ color: allDone ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                        {ps.done}/{ps.total} ({phasePct}%)
                      </span>
                    </div>
                    <div className="h-1 rounded-full overflow-hidden mb-2.5" style={{ background: "var(--color-surface-muted)" }}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${phasePct}%`, background: allDone ? "var(--color-success)" : phase.color }}
                      />
                    </div>

                    {/* Step checkboxes */}
                    <div className="space-y-1">
                      {phase.steps.map((step) => {
                        const isCompleted = completedSet.has(step.stepId);
                        const isSaving = saving.has(step.stepId);
                        return (
                          <button
                            key={step.stepId}
                            onClick={() => toggleStep(phase.key, step.stepId)}
                            disabled={isSaving}
                            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left cursor-pointer transition-all hover:opacity-90 disabled:opacity-60"
                            style={{ background: isCompleted ? `color-mix(in srgb, var(--color-success) 5%, var(--color-surface-subtle))` : "var(--color-surface-subtle)" }}
                          >
                            <div
                              className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 border-2 transition-all"
                              style={{
                                background: isCompleted ? "var(--color-success)" : "transparent",
                                borderColor: isCompleted ? "var(--color-success)" : "var(--color-surface-border)",
                              }}
                            >
                              {isSaving ? (
                                <div className="w-3 h-3 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(255,255,255,0.3)", borderTopColor: "white" }} />
                              ) : isCompleted ? (
                                <i className="ri-check-line text-[10px] text-white" />
                              ) : null}
                            </div>
                            <span
                              className="text-xs font-medium flex-1"
                              style={{
                                color: isCompleted ? "var(--color-ink-muted)" : "var(--color-ink)",
                                textDecoration: isCompleted ? "line-through" : "none",
                              }}
                            >
                              {step.label}
                            </span>
                            {isCompleted && (
                              <i className="ri-check-line text-[10px] flex-shrink-0" style={{ color: "var(--color-success)" }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}