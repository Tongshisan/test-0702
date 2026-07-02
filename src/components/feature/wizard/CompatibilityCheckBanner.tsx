import { useState } from "react";
import { type ValidationIssue } from "@/lib/atomicComponents";
import type { AtomicInventory } from "@/lib/atomicComponents";

const CHAIN_STEPS = [
  { key: "solar",    icon: "ri-sun-line",              label: "Solar",   color: "var(--color-build)" },
  { key: "mppt",     icon: "ri-charging-pile-line",    label: "MPPT",    color: "var(--color-success)" },
  { key: "battery",  icon: "ri-battery-2-charge-line", label: "Battery", color: "var(--color-learn)" },
  { key: "inverter", icon: "ri-flashlight-line",        label: "Inverter",color: "var(--color-warning)" },
];

interface CompatibilityCheckBannerProps {
  inventory: AtomicInventory;
  systemVoltage: number;
  allIssues: ValidationIssue[];
}

export default function CompatibilityCheckBanner({
  inventory,
  allIssues,
}: CompatibilityCheckBannerProps) {
  const [expanded, setExpanded] = useState(false);

  const presentSteps = [
    inventory.solarArrays.length > 0,
    inventory.chargeControllers.length > 0,
    inventory.batteries.length > 0,
    inventory.inverters.length > 0,
  ];
  const presentCount = presentSteps.filter(Boolean).length;
  if (presentCount < 2) return null;

  const hasInverter = presentSteps[3];
  const errors = allIssues.filter((i) => i.severity === "error");
  const warns  = allIssues.filter((i) => i.severity === "warn");
  const isClean = errors.length === 0 && warns.length === 0;

  const issuesByCategory = new Map<string, ValidationIssue[]>();
  for (const issue of allIssues) {
    if (!issuesByCategory.has(issue.category)) issuesByCategory.set(issue.category, []);
    issuesByCategory.get(issue.category)!.push(issue);
  }

  const categoryForStep: Record<string, string[]> = {
    solar:    ["solar_array"],
    mppt:     ["charge_controller"],
    battery:  ["battery"],
    inverter: ["inverter"],
  };
  const stepIssues = (stepKey: string): ValidationIssue[] =>
    (categoryForStep[stepKey] ?? []).flatMap((c) => issuesByCategory.get(c) ?? []);

  const statusColor  = errors.length > 0 ? "var(--color-danger)" : warns.length > 0 ? "var(--color-warning)" : "var(--color-success)";
  const statusBg     = errors.length > 0 ? "color-mix(in srgb, var(--color-danger) 5%, var(--color-surface))" : warns.length > 0 ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" : "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))";
  const statusBorder = errors.length > 0 ? "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" : warns.length > 0 ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-success) 20%, var(--color-border))";
  const statusIcon   = errors.length > 0 ? "ri-close-circle-line" : warns.length > 0 ? "ri-alert-line" : "ri-shield-check-line";
  const statusLabel  = errors.length > 0 ? `${errors.length} issue${errors.length > 1 ? "s" : ""} — save blocked` : warns.length > 0 ? `${warns.length} warning${warns.length > 1 ? "s" : ""} — review before saving` : "Full chain validated";

  return (
    <div className="rounded-2xl overflow-hidden mt-3 mb-4" style={{ background: statusBg, border: `1px solid ${statusBorder}` }}>
      <button onClick={() => setExpanded((v) => !v)} className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-all">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${statusColor} 12%, var(--color-surface))` }}>
          <i className={`${statusIcon} text-sm`} style={{ color: statusColor }} />
        </div>
        <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto pb-0.5">
          {CHAIN_STEPS.map((step, idx) => {
            const present = presentSteps[idx];
            const issues  = stepIssues(step.key);
            const hasErr  = issues.some((i) => i.severity === "error");
            const hasWrn  = issues.some((i) => i.severity === "warn");
            const dotColor = !present ? "var(--color-ink-faint)" : hasErr ? "var(--color-danger)" : hasWrn ? "var(--color-warning)" : "var(--color-success)";
            return (
              <span key={step.key} className="flex items-center gap-1">
                {idx > 0 && <i className="ri-arrow-right-s-line text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />}
                <span className="flex items-center gap-1 px-2 py-1 rounded-lg flex-shrink-0" style={{ background: present ? `color-mix(in srgb, ${step.color} 8%, var(--color-surface))` : "var(--color-surface-muted)", opacity: present ? 1 : 0.4 }}>
                  <i className={`${step.icon} text-[9px]`} style={{ color: present ? step.color : "var(--color-ink-faint)" }} />
                  <span className="text-[9px] font-bold whitespace-nowrap" style={{ color: present ? step.color : "var(--color-ink-faint)" }}>{step.label}</span>
                  {present && <i className={`${hasErr ? "ri-close-circle-fill" : hasWrn ? "ri-error-warning-fill" : "ri-check-fill"} text-[8px]`} style={{ color: dotColor }} />}
                </span>
              </span>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-[10px] font-semibold hidden sm:block" style={{ color: statusColor }}>{statusLabel}</span>
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3">
          {isClean && (
            <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-success) 18%, var(--color-border))" }}>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-check-double-line mr-1" style={{ color: "var(--color-success)" }} />
                Solar→MPPT→Battery{hasInverter ? "→Inverter" : ""} chain validated.
              </p>
            </div>
          )}
          {CHAIN_STEPS.map((step, idx) => {
            const present = presentSteps[idx];
            const issues  = stepIssues(step.key);
            if (!present && issues.length === 0) return null;
            const stepHasIssues = issues.length > 0;
            return (
              <div key={step.key} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${step.color} 10%, var(--color-surface))` }}>
                    <i className={`${step.icon} text-[10px]`} style={{ color: step.color }} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{step.label}</span>
                  {!present && <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>Not added yet</span>}
                  {present && !stepHasIssues && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)" }}>
                      <i className="ri-check-line text-[8px]" />OK
                    </span>
                  )}
                </div>
                {issues.map((issue) => (
                  <div key={issue.id} className="ml-8 rounded-lg px-3 py-2" style={{ background: issue.severity === "error" ? "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))", border: `1px solid ${issue.severity === "error" ? "color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" : "color-mix(in srgb, var(--color-warning) 18%, var(--color-border))"}` }}>
                    <p className="text-[10px] leading-relaxed" style={{ color: issue.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}>
                      <i className={`${issue.severity === "error" ? "ri-close-circle-line" : "ri-error-warning-line"} mr-1`} />{issue.message}
                    </p>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}