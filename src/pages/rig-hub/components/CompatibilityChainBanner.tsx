/**
 * CompatibilityChainBanner — visual chain of Solar → MPPT → Battery → Inverter
 * with status indicators showing the health of each link.
 *
 * Brings the wizard's expert validation chain into the rig hub components tab.
 */

import { useMemo } from "react";
import { runExpertValidation } from "@/components/feature/wizard/wiring/validation";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { ValidationIssue } from "@/lib/atomicComponents";

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  /** Optional: actual peak load in Watts for runtime checks */
  actualPeakLoadW?: number;
  /** Optional: dismissed warning IDs */
  dismissedWarnings?: Set<string>;
  /** Optional: callback when a warning is dismissed */
  onDismissWarning?: (id: string) => void;
}

export default function CompatibilityChainBanner({
  inventory,
  systemVoltage,
  actualPeakLoadW,
  dismissedWarnings = new Set(),
  onDismissWarning,
}: Props) {
  const issues = useMemo(
    () => runExpertValidation(inventory, systemVoltage, actualPeakLoadW),
    [inventory, systemVoltage, actualPeakLoadW]
  );

  const visibleIssues = issues.filter((i) => !dismissedWarnings.has(i.id));

  // Collect per-node status
  const solarIssues = visibleIssues.filter((i) => i.category === "solar_array");
  const mpptIssues = visibleIssues.filter((i) => i.category === "charge_controller");
  const batteryIssues = visibleIssues.filter((i) => i.category === "battery");
  const inverterIssues = visibleIssues.filter((i) => i.category === "inverter");
  const dcdcIssues = visibleIssues.filter((i) => i.category === "dcdc_charger");

  const hasSolar = inventory.solarArrays.length > 0;
  const hasMppt = inventory.chargeControllers.length > 0 || inventory.inverters.some((i) => i.hasMppt);
  const hasBattery = inventory.batteries.length > 0;
  const hasInverter = inventory.inverters.length > 0;
  const hasDcdc = inventory.dcdcChargers.length > 0;

  const getNodeStatus = (issuesForNode: ValidationIssue[], hasNode: boolean): "ok" | "warn" | "error" | "missing" => {
    if (!hasNode) return "missing";
    if (issuesForNode.some((i) => i.severity === "error")) return "error";
    if (issuesForNode.some((i) => i.severity === "warn")) return "warn";
    return "ok";
  };

  const solarStatus = getNodeStatus(solarIssues, hasSolar);
  const mpptStatus = getNodeStatus(mpptIssues, hasMppt);
  const batteryStatus = getNodeStatus(batteryIssues, hasBattery);
  const inverterStatus = getNodeStatus(inverterIssues, hasInverter);
  const dcdcStatus = getNodeStatus(dcdcIssues, hasDcdc);

  const statusMeta = {
    ok: { color: "var(--color-success)", icon: "ri-check-line", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)" },
    warn: { color: "var(--color-warning)", icon: "ri-alert-line", bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)" },
    error: { color: "var(--color-danger)", icon: "ri-error-warning-line", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)" },
    missing: { color: "var(--color-ink-faint)", icon: "ri-forbid-line", bg: "var(--color-surface-muted)" },
  };

  interface ChainNode {
    id: string;
    label: string;
    icon: string;
    status: ReturnType<typeof getNodeStatus>;
  }

  const nodes: ChainNode[] = [
    { id: "solar", label: "Solar", icon: "ri-sun-line", status: solarStatus },
    { id: "mppt", label: "MPPT", icon: "ri-cpu-line", status: mpptStatus },
    { id: "battery", label: "Battery", icon: "ri-battery-2-charge-line", status: batteryStatus },
    { id: "inverter", label: "Inverter", icon: "ri-flashlight-line", status: inverterStatus },
  ];

  // Only show DC-DC if present
  if (hasDcdc) {
    nodes.push({ id: "dcdc", label: "DC-DC", icon: "ri-car-line", status: dcdcStatus });
  }

  const firstError = visibleIssues.find((i) => i.severity === "error");
  const firstWarn = visibleIssues.find((i) => i.severity === "warn");

  return (
    <div className="rounded-2xl border p-4 space-y-3" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
          <i className="ri-links-line text-xs" style={{ color: "var(--color-learn)" }} />
        </div>
        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Compatibility Chain</p>
        {(firstError || firstWarn) && (
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: firstError ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: firstError ? "var(--color-danger)" : "var(--color-warning)" }}>
            {firstError ? `${visibleIssues.filter((i) => i.severity === "error").length} error${visibleIssues.filter((i) => i.severity === "error").length > 1 ? "s" : ""}` : `${visibleIssues.filter((i) => i.severity === "warn").length} warning${visibleIssues.filter((i) => i.severity === "warn").length > 1 ? "s" : ""}`}
          </span>
        )}
      </div>

      {/* Chain nodes */}
      <div className="flex items-center gap-1 flex-wrap">
        {nodes.map((node, idx) => {
          const meta = statusMeta[node.status];
          return (
            <div key={node.id} className="flex items-center gap-1">
              <div
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold"
                style={{ background: meta.bg, color: meta.color }}
              >
                <i className={`${meta.icon} text-[9px]`} />
                <i className={`${node.icon} text-[9px]`} />
                {node.label}
              </div>
              {idx < nodes.length - 1 && (
                <i className="ri-arrow-right-line text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Most critical issue */}
      {firstError && (
        <div className="flex items-start gap-2.5 rounded-xl border p-3" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-danger) 22%, var(--color-border))" }}>
          <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
          <p className="text-[10px] leading-relaxed flex-1" style={{ color: "var(--color-danger)" }}>{firstError.message}</p>
          {onDismissWarning && (
            <button
              onClick={() => onDismissWarning(firstError.id)}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer flex-shrink-0"
              style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-alt)" }}
            >
              Dismiss
            </button>
          )}
        </div>
      )}
      {!firstError && firstWarn && (
        <div className="flex items-start gap-2.5 rounded-xl border p-3" style={{ background: "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 22%, var(--color-border))" }}>
          <i className="ri-alert-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <p className="text-[10px] leading-relaxed flex-1" style={{ color: "var(--color-warning)" }}>{firstWarn.message}</p>
          {onDismissWarning && (
            <button
              onClick={() => onDismissWarning(firstWarn.id)}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer flex-shrink-0"
              style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-alt)" }}
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* All issues expander */}
      {visibleIssues.length > 1 && (
        <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
          {visibleIssues.length} total {visibleIssues.length === 1 ? "issue" : "issues"} found. Fix the critical one above first.
        </p>
      )}
    </div>
  );
}