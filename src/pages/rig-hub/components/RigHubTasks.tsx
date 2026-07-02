/**
 * RigHubTasks — Rig task tracker for the Rig Hub
 * Moved from Project Hub — scoped to a single rig
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import { getTaskTemplatesForRig, isTaskUnlocked } from "@/lib/taskTemplates";
import {
  OffGridSystem,
  LocationProfile,
} from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { usePredictiveAlerts } from "@/hooks/usePredictiveAlerts";
import { useDynamicDecisions } from "@/hooks/useDynamicDecisions";
import IssuesSummaryRow from "@/components/feature/IssuesSummaryRow";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { getControllerCapabilities, type ChargeControllerType } from "@/lib/atomicComponents";
import type { TopologyClassification } from "@/lib/topologyModel";
import RigBomGenerator from "./RigBomGenerator";
import RigSafetyFlags from "./RigSafetyFlags";

interface ProjectTask {
  id: string;
  label: string;
  done: boolean;
  priority: "high" | "medium" | "low";
  category: string;
  link?: string;
  locked?: boolean;
  lockReason?: string;
}

// ── Label helpers — build display text from atomic_inventory or existing_components ─

function buildBatteryLabel(ai: Record<string, unknown[]> | null, ec: Record<string, unknown>): string {
  const batteries = ai?.batteries as Array<Record<string, unknown>> | undefined;
  if (batteries && batteries.length > 0) {
    const totalAh = batteries.reduce((sum, b) => sum + ((b.nominalAh as number) ?? 0) * ((b.qty as number) ?? 1), 0);
    const brand = batteries[0].brand as string ?? "";
    return `Batteries logged — ${brand ? `${brand} ` : ""}${totalAh}Ah`;
  }
  const b = ec?.battery as Record<string, unknown> | null;
  if (b) return `Battery bank logged — ${(b.ah as number) * ((b.qty as number) ?? 1)}Ah`;
  return "Log your battery bank";
}

function buildPanelsLabel(ai: Record<string, unknown[]> | null, ec: Record<string, unknown>): string {
  const arrays = ai?.solarArrays as Array<Record<string, unknown>> | undefined;
  if (arrays && arrays.length > 0) {
    const totalW = arrays.reduce((sum, arr) => sum + ((arr.wattsPerPanel as number) ?? 0) * ((arr.qty as number) ?? 1), 0);
    return `Solar panels logged — ${totalW}W`;
  }
  const p = ec?.panels as Record<string, unknown> | null;
  if (p) return `Solar panels logged — ${(p.watts as number) * ((p.qty as number) ?? 1)}W`;
  return "Add your solar panels";
}

function buildMpptLabel(ai: Record<string, unknown[]> | null, ec: Record<string, unknown>): string {
  const controllers = ai?.chargeControllers as Array<Record<string, unknown>> | undefined;
  if (controllers && controllers.length > 0) {
    const maxA = Math.max(...controllers.map((c) => (c.maxChargeA as number) ?? 0));
    return `Charge controller logged — ${maxA}A`;
  }
  const m = ec?.mppt as Record<string, unknown> | null;
  if (m) return `MPPT logged — ${m.maxChargeA}A`;
  return "Size your MPPT charge controller";
}

function buildInverterLabel(ai: Record<string, unknown[]> | null, ec: Record<string, unknown>): string {
  const inverters = ai?.inverters as Array<Record<string, unknown>> | undefined;
  if (inverters && inverters.length > 0) {
    const totalW = inverters.reduce((sum, inv) => sum + ((inv.continuousW as number) ?? 0), 0);
    return `Inverter logged — ${totalW}W`;
  }
  const inv = ec?.inverter as Record<string, unknown> | null;
  if (inv) return `Inverter logged — ${inv.watts}W`;
  return "Size and log your inverter";
}

function buildDcdcLabel(ai: Record<string, unknown[]> | null, ec: Record<string, unknown>): string {
  const dcdcs = ai?.dcdcChargers as Array<Record<string, unknown>> | undefined;
  if (dcdcs && dcdcs.length > 0) {
    const d = dcdcs[0];
    return `DC-DC charger logged — ${d.brand ?? ""} ${d.model ?? ""} ${d.outputA ?? ""}A`.trim();
  }
  const dcdc = ec?.dcdc as Record<string, unknown> | null;
  if (dcdc) return `DC-DC charger logged — ${dcdc.brand ?? ""} ${dcdc.model ?? ""} ${dcdc.outputA ?? ""}A`.trim();
  return "Size your DC-DC charger for alternator charging";
}

function generateTasks(
  system: OffGridSystem,
  locationProfiles: LocationProfile[],
  taskOverrides: Record<string, boolean>,
  loadProfile: ReturnType<typeof loadAllLoadProfiles>[number] | null,
): ProjectTask[] {
  // Read from atomic_inventory (modern) first, fall back to existing_components (legacy)
  const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown[]> | null;
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
  const hasBattery = (ai?.batteries && Array.isArray(ai.batteries) && ai.batteries.length > 0) || !!ec.battery;
  const hasPanels = (ai?.solarArrays && Array.isArray(ai.solarArrays) && ai.solarArrays.length > 0) || !!ec.panels;
  const hasInverter = (ai?.inverters && Array.isArray(ai.inverters) && ai.inverters.length > 0) || !!ec.inverter;
  const hasMppt = (ai?.chargeControllers && Array.isArray(ai.chargeControllers) && ai.chargeControllers.length > 0) || !!ec.mppt;
  // Check dcdcChargers (legacy standalone), existingComponents.dcdc, OR charge controllers with DCDC capability
  const hasDcdcController = (ai?.chargeControllers as Array<Record<string, unknown>> | undefined)?.some((c) => {
    const caps = getControllerCapabilities((c.controllerType as ChargeControllerType) ?? "other");
    return caps.hasDcdc || c.sourceAlternator === true;
  }) ?? false;
  const hasDcdc = (ai?.dcdcChargers && Array.isArray(ai.dcdcChargers) && ai.dcdcChargers.length > 0) || !!ec.dcdc || hasDcdcController;

  // Build display labels for completed tasks using atomic_inventory names when available
  const hasLocation = locationProfiles.some((p) => p.systemId === system.id);
  const hasLoads =
    (loadProfile?.dcLoads ?? []).filter((l) => l.enabled).length > 0 ||
    (loadProfile?.acLoads ?? []).filter((l) => l.enabled).length > 0;

  const templates = getTaskTemplatesForRig(system.type);

  const autoCompleted: Record<string, boolean> = {
    loc: hasLocation,
    loads: hasLoads,
    battery: hasBattery,
    panels: hasPanels,
    mppt: hasMppt,
    inverter: hasInverter,
    dcdc: hasDcdc,
  };

  const completedIds = new Set<string>(
    templates
      .filter((t) =>
        taskOverrides[t.id] !== undefined
          ? taskOverrides[t.id]
          : autoCompleted[t.id] ?? false
      )
      .map((t) => t.id)
  );

  return templates.map((template) => {
    const isDone =
      taskOverrides[template.id] !== undefined
        ? taskOverrides[template.id]
        : autoCompleted[template.id] ?? false;
    const unlocked = isTaskUnlocked(template.id, completedIds, templates);
    const deps = template.dependsOn ?? [];
    const depLabels = deps.map(
      (d) => templates.find((t) => t.id === d)?.label ?? d
    );

    // Override link for completed tasks: DC-DC → Components tab, others stay
    let overrideLink = template.link;
    if (isDone && template.id === "dcdc") {
      overrideLink = "/rig-hub?tab=components";
    } else if (isDone && template.id === "battery") {
      overrideLink = "/rig-hub?tab=components";
    } else if (isDone && template.id === "panels") {
      overrideLink = "/rig-hub?tab=components";
    } else if (isDone && template.id === "mppt") {
      overrideLink = "/rig-hub?tab=components";
    } else if (isDone && template.id === "inverter") {
      overrideLink = "/rig-hub?tab=components";
    }

    return {
      id: template.id,
      label:
        isDone && template.id === "battery"
          ? buildBatteryLabel(ai, ec)
          : isDone && template.id === "panels"
          ? buildPanelsLabel(ai, ec)
          : isDone && template.id === "mppt"
          ? buildMpptLabel(ai, ec)
          : isDone && template.id === "inverter"
          ? buildInverterLabel(ai, ec)
          : isDone && template.id === "dcdc"
          ? buildDcdcLabel(ai, ec)
          : template.label,
      done: isDone,
      priority: template.priority,
      category: template.category,
      link: overrideLink,
      locked: !unlocked && !isDone,
      lockReason:
        !unlocked && !isDone && depLabels.length > 0
          ? `Complete first: ${depLabels.slice(0, 2).join(", ")}`
          : undefined,
    };
  });
}

// ── Task Row ──────────────────────────────────────────────────────────────────
function TaskRow({
  task,
  onToggle,
}: {
  task: ProjectTask;
  onToggle: (id: string) => void;
}) {
  const priorityColor =
    task.priority === "high"
      ? "var(--color-danger)"
      : task.priority === "medium"
      ? "var(--color-warning)"
      : "#a0a89e";

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all"
      style={{
        background: task.done ? "#fafaf8" : task.locked ? "#faf8f4" : "#fff",
        borderColor: task.done
          ? "#f0ece4"
          : task.locked
          ? "#f0ece4"
          : "#e8e3da",
        opacity: task.locked ? 0.6 : task.done ? 0.75 : 1,
      }}
    >
      <button
        onClick={() => !task.locked && onToggle(task.id)}
        disabled={task.locked}
        className="w-5 h-5 flex items-center justify-center rounded-full border-2 flex-shrink-0 transition-all"
        style={
          task.done
            ? { background: "var(--color-success)", borderColor: "var(--color-success)", cursor: "default" }
            : task.locked
            ? { background: "#f0ece4", borderColor: "#d0c9bc", cursor: "not-allowed" }
            : { background: "transparent", borderColor: "#d0c9bc", cursor: "pointer" }
        }
      >
        {task.done && <i className="ri-check-line text-[10px] text-white" />}
        {task.locked && <i className="ri-lock-line text-[8px]" style={{ color: "#c0b8b0" }} />}
      </button>

      <div className="flex-1 min-w-0">
        <p
          className="text-sm font-semibold leading-tight"
          style={{
            color: task.done ? "#9a9a8a" : task.locked ? "#a0a89e" : "#1c1c1c",
            textDecoration: task.done ? "line-through" : "none",
          }}
        >
          {task.label}
        </p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
            style={{ background: "#f0ece4", color: "#7a8a7c" }}
          >
            {task.category}
          </span>
          {!task.done && !task.locked && (
            <span className="text-[9px] font-bold" style={{ color: priorityColor }}>
              {task.priority === "high"
                ? "● High"
                : task.priority === "medium"
                ? "● Medium"
                : "● Low"}
            </span>
          )}
          {task.locked && task.lockReason && (
            <span className="text-[9px]" style={{ color: "#c0b8b0" }}>
              <i className="ri-lock-line text-[8px] mr-0.5" />
              {task.lockReason}
            </span>
          )}
        </div>
      </div>

      {task.link && !task.locked && (
        <Link
          to={task.link}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
          style={task.done
            ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }
            : { background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }
          }
        >
          {task.done ? (
            <><i className="ri-eye-line text-[10px]" />View</>
          ) : (
            <><i className="ri-arrow-right-line text-[10px]" />Go</>
          )}
        </Link>
      )}
    </div>
  );
}

// ── Decision Card ─────────────────────────────────────────────────────────────
function DecisionCard({ decision }: { decision: ReturnType<typeof useDynamicDecisions>[0] }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "#fff", borderColor: "#e8e3da" }}
    >
      <div className="flex items-start gap-3 px-5 py-4">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5"
          style={{
            background: decision.resolved
              ? "rgba(34,197,94,0.12)"
              : "#f0ece4",
          }}
        >
          <i
            className={`${decision.resolved ? "ri-check-line" : "ri-question-line"} text-[10px]`}
            style={{ color: decision.resolved ? "var(--color-success)" : "#a0a89e" }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            {decision.question}
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {decision.answer}
          </p>

          {expanded && (
            <div className="mt-3 flex flex-col gap-2">
              {decision.pros.length > 0 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: "var(--color-success)" }}>Pros</p>
                  <div className="flex flex-col gap-1">
                    {decision.pros.map((p, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <i className="ri-check-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                        <p className="text-[11px]" style={{ color: "#5a6b5c" }}>{p}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {decision.cons.length > 0 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: "var(--color-danger)" }}>Cons</p>
                  <div className="flex flex-col gap-1">
                    {decision.cons.map((c, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <i className="ri-close-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                        <p className="text-[11px]" style={{ color: "#5a6b5c" }}>{c}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {decision.costEstimate && (
                <p className="text-[11px] font-bold" style={{ color: "var(--color-warning)" }}>
                  Estimated cost: {decision.costEstimate}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {decision.resolved ? (
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>RESOLVED</span>
            ) : (
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#a0a89e" }}>OPEN</span>
            )}
            <span className="text-[9px] font-bold" style={{ color: "#a0a89e" }}>
              {decision.confidence}% confidence
            </span>
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-[10px] font-bold cursor-pointer"
              style={{ color: "var(--color-learn)" }}
            >
              {expanded ? "Less" : "More"}{" "}
              <i className={expanded ? "ri-arrow-up-s-line text-[9px]" : "ri-arrow-down-s-line text-[9px]"} />
            </button>
            <Link
              to={decision.link}
              className="text-[10px] font-bold cursor-pointer"
              style={{ color: "var(--color-learn)" }}
            >
              {decision.linkLabel} <i className="ri-arrow-right-line text-[9px]" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
interface Props {
  system: OffGridSystem;
  locationProfiles: LocationProfile[];
  loadProfile: ReturnType<typeof loadAllLoadProfiles>[number] | null;
  inventory?: AtomicInventory | null;
  systemVoltage?: number;
  classification?: TopologyClassification | null;
}

export default function RigHubTasks({ system, locationProfiles, loadProfile, inventory, systemVoltage, classification }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [taskOverrides, setTaskOverrides] = useState<Record<string, boolean>>({});
  const [activeSection, setActiveSection] = useState<"tasks" | "decisions" | "safety" | "bom">("tasks");

  const alerts = usePredictiveAlerts(
    system,
    loadProfile
      ? { dcLoads: loadProfile.dcLoads.map((l) => ({ enabled: l.enabled, watts: l.watts, hoursPerDay: l.hoursPerDay, qty: l.qty })), acLoads: loadProfile.acLoads.map((l) => ({ enabled: l.enabled, watts: l.watts, hoursPerDay: l.hoursPerDay, qty: l.qty })) }
      : null
  );
  const dynamicDecisions = useDynamicDecisions();

  // Load persisted task state
  useEffect(() => {
    if (!user || !system) return;
    supabase
      .from("project_tasks")
      .select("task, status")
      .eq("user_id", user.id)
      .eq("system_id", system.id)
      .then(({ data }) => {
        if (data) {
          const overrides: Record<string, boolean> = {};
          data.forEach((t: { task: string; status: string }) => {
            overrides[t.task] = t.status === "completed";
          });
          setTaskOverrides(overrides);
        }
      });
  }, [user, system]);

  const allLocationProfiles = locationProfiles;

  const tasks = useMemo(
    () => generateTasks(system, allLocationProfiles, taskOverrides, loadProfile),
    [system, allLocationProfiles, taskOverrides, loadProfile],
  );

  const completedTasks = tasks.filter((t) => t.done).length;
  const pendingTasks = tasks.filter((t) => !t.done);
  const highPriorityPending = pendingTasks.filter((t) => t.priority === "high");

  const completedList = useMemo(() => tasks.filter((t) => t.done), [tasks]);

  const handleToggleTask = useCallback(
    async (id: string) => {
      const current = tasks.find((t) => t.id === id);
      if (!current) return;
      const newDone = !current.done;
      setTaskOverrides((prev) => ({ ...prev, [id]: newDone }));

      if (user && system) {
        try {
          await supabase.from("project_tasks").upsert(
            {
              user_id: user.id,
              system_id: system.id,
              task: id,
              status: newDone ? "completed" : "open",
              completed_at: newDone ? new Date().toISOString() : null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,system_id,task" }
          );
        } catch {
          showToast("Couldn't save task", "error");
        }
      }
    },
    [tasks, user, system, showToast]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
      {/* Left: Tabs + Content */}
      <div className="xl:col-span-3 space-y-4">
      {/* Section toggle */}
      <div className="flex items-center gap-1 p-1 rounded-xl flex-wrap" style={{ background: "#f0ece4" }}>
        {[
          { id: "tasks" as const, label: "Rig Tasks", icon: "ri-checkbox-circle-line", badge: highPriorityPending.length > 0 ? highPriorityPending.length : undefined },
          { id: "decisions" as const, label: "Key Decisions", icon: "ri-question-answer-line" },
          { id: "safety" as const, label: "Safety Analysis", icon: "ri-shield-check-line" },
          ...(inventory && classification ? [{ id: "bom" as const, label: "Bill of Materials", icon: "ri-shopping-bag-line" }] : []),
        ].map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id)}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap min-w-0"
            style={
              activeSection === s.id
                ? { background: "#fff", color: "var(--color-learn)" }
                : { background: "transparent", color: "#7a8a7c" }
            }
          >
            <i className={`${s.icon} text-sm`} />
            <span className="truncate">{s.label}</span>
            {s.badge !== undefined && (
              <span
                className="flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-black text-white flex-shrink-0"
                style={{ background: "var(--color-danger)" }}
              >
                {s.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── TASKS ── */}
      {activeSection === "tasks" && (
        <div className="space-y-4">
          {/* Predictive Alerts at top */}
          <IssuesSummaryRow systemId={system.id} systemVoltage={system.voltage} />

          {/* Progress header */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                Rig Tasks
              </p>
              <p className="text-xs" style={{ color: "#9a9a8a" }}>
                {completedTasks} of {tasks.length} complete
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-32 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0}%`,
                    background: "var(--color-learn)",
                  }}
                />
              </div>
              <span className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>
                {tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0}%
              </span>
            </div>
          </div>

          {/* Smart alerts as action items */}
          {alerts.filter((a) => a.type === "action").length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-danger)" }}>
                Action Required
              </p>
              <div className="space-y-2">
                {alerts.filter((a) => a.type === "action").map((alert) => (
                  <div
                    key={alert.id}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border"
                    style={{ background: "rgba(239,68,68,0.03)", borderColor: "rgba(239,68,68,0.15)" }}
                  >
                    <div
                      className="w-5 h-5 flex items-center justify-center rounded-full border-2 flex-shrink-0"
                      style={{ borderColor: "var(--color-danger)" }}
                    >
                      <i className="ri-error-warning-line text-[9px]" style={{ color: "var(--color-danger)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{alert.title}</p>
                      <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{alert.message}</p>
                    </div>
                    {alert.link && (
                      <Link
                        to={alert.link}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                        style={{ background: "rgba(239,68,68,0.08)", color: "var(--color-danger)", border: "1px solid rgba(239,68,68,0.2)" }}
                      >
                        <i className="ri-arrow-right-line text-[10px]" />Fix
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* High priority */}
          {highPriorityPending.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-danger)" }}>High Priority</p>
              <div className="space-y-2">
                {highPriorityPending.map((task) => (
                  <TaskRow key={task.id} task={task} onToggle={handleToggleTask} />
                ))}
              </div>
            </div>
          )}

          {/* Medium priority */}
          {tasks.filter((t) => !t.done && t.priority === "medium").length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-warning)" }}>Medium Priority</p>
              <div className="space-y-2">
                {tasks.filter((t) => !t.done && t.priority === "medium").map((task) => (
                  <TaskRow key={task.id} task={task} onToggle={handleToggleTask} />
                ))}
              </div>
            </div>
          )}

          {/* Low priority */}
          {tasks.filter((t) => !t.done && t.priority === "low").length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Optional</p>
              <div className="space-y-2">
                {tasks.filter((t) => !t.done && t.priority === "low").map((task) => (
                  <TaskRow key={task.id} task={task} onToggle={handleToggleTask} />
                ))}
              </div>
            </div>
          )}

          {tasks.length === 0 && (
            <div
              className="flex flex-col items-center justify-center py-16 text-center rounded-2xl"
              style={{ border: "1px dashed #e0dbd0" }}
            >
              <i className="ri-checkbox-circle-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No tasks yet</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Log components to your rig to generate build tasks
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── DECISIONS ── */}
      {activeSection === "decisions" && (
        <div className="space-y-4">
          <div>
            <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Key Decisions</p>
            <p className="text-xs" style={{ color: "#9a9a8a" }}>
              Personalised recommendations based on your rig data
            </p>
          </div>

          {dynamicDecisions.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-16 text-center rounded-2xl"
              style={{ border: "1px dashed #e0dbd0" }}
            >
              <i className="ri-question-answer-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No decisions yet</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Log more components to get personalised recommendations
              </p>
            </div>
          ) : (
            dynamicDecisions.map((d) => <DecisionCard key={d.id} decision={d} />)
          )}
        </div>
      )}

      {/* ── SAFETY ── */}
      {activeSection === "safety" && inventory && classification && (
        <RigSafetyFlags
          inventory={inventory}
          systemVoltage={systemVoltage ?? 12}
          classification={classification}
        />
      )}
      {activeSection === "safety" && (!inventory || !classification) && (
        <div
          className="flex flex-col items-center justify-center py-16 text-center rounded-2xl"
          style={{ border: "1px dashed #e0dbd0" }}
        >
          <i className="ri-shield-check-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            Add components to see safety analysis
          </p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Log your battery, inverter, or solar panels to generate safety flags
          </p>
        </div>
      )}

      {/* ── BILL OF MATERIALS ── */}
      {activeSection === "bom" && inventory && classification && systemVoltage && (
        <div className="space-y-4">
          <div>
            <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Bill of Materials</p>
            <p className="text-xs" style={{ color: "#9a9a8a" }}>
              Auto-generated from your rig&apos;s topology and component inventory
            </p>
          </div>
          <RigBomGenerator
            inventory={inventory}
            systemVoltage={systemVoltage}
            classification={classification}
          />
        </div>
      )}
    </div>

    {/* Right: Completed sidebar */}
    <div className="xl:col-span-1">
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-success)" }}>Completed</p>
        {completedList.length > 0 ? (
          <div className="space-y-2">
            {completedList.map((task) => (
              <div key={task.id} className="flex items-start gap-2">
                <div className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: "var(--color-success)" }}>
                  <i className="ri-check-line text-[8px] text-white" />
                </div>
                <p className="text-[11px] leading-tight" style={{ color: "#9a9a8a" }}>{task.label}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px]" style={{ color: "#c0c8c2" }}>No tasks completed yet</p>
        )}
      </div>
    </div>
  </div>
);
}
