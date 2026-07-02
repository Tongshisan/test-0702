/**
 * RigJourneyStrip — Guided onboarding for new/empty rigs
 *
 * Shows a 5-step progress bar that transforms the Overview tab
 * from a data dump into a clear to-do list for new users.
 */
import { useMemo } from "react";
import { OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";

interface JourneyStep {
  id: string;
  label: string;
  icon: string;
  isComplete: boolean;
  isCurrent: boolean;
  onClick?: () => void;
}

interface Props {
  system: OffGridSystem;
  hasLoads?: boolean;
  onAddBattery: () => void;
  onAddSolar: () => void;
  onAddLoads: () => void;
  onCheckReadiness: () => void;
  onSwitchTab: (tab: string) => void;
}

export default function RigJourneyStrip({
  system,
  hasLoads: hasLoadsProp = false,
  onAddBattery,
  onAddSolar,
  onAddLoads,
  onCheckReadiness,
  onSwitchTab,
}: Props) {
  const meta = SYSTEM_TYPE_META[system.type];
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };

  const hasBattery = !!ec.battery;
  const hasSolar = !!ec.panels;
  const hasName = !!system.name && system.name !== "New Rig";

  const steps: JourneyStep[] = useMemo(() => [
    { id: "name", label: "Name your rig", icon: "ri-edit-line", isComplete: hasName, isCurrent: !hasName },
    { id: "battery", label: "Add battery", icon: "ri-battery-2-charge-line", isComplete: hasBattery, isCurrent: hasName && !hasBattery },
    { id: "solar", label: "Add solar", icon: "ri-sun-line", isComplete: hasSolar, isCurrent: hasName && hasBattery && !hasSolar },
    { id: "loads", label: "Add loads", icon: "ri-plug-2-line", isComplete: hasLoadsProp, isCurrent: hasName && hasBattery && hasSolar && !hasLoadsProp },
    { id: "readiness", label: "Check readiness", icon: "ri-shield-check-line", isComplete: false, isCurrent: hasName && hasBattery && hasSolar && hasLoadsProp },
  ], [hasName, hasBattery, hasSolar, hasLoadsProp]);

  const currentStepIndex = steps.findIndex((s) => s.isCurrent);
  const progress = ((steps.filter((s) => s.isComplete).length) / steps.length) * 100;

  const handleStepClick = (step: JourneyStep) => {
    if (step.isComplete) return;
    switch (step.id) {
      case "name":
        onSwitchTab("overview");
        break;
      case "battery":
        onAddBattery();
        break;
      case "solar":
        onAddSolar();
        break;
      case "loads":
        onAddLoads();
        break;
      case "readiness":
        onCheckReadiness();
        break;
    }
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Header */}
      <div className="px-5 pt-5 pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg"
              style={{ background: `${meta.color}12` }}
            >
              <i className="ri-route-line text-sm" style={{ color: meta.color }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                Build your rig
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {Math.round(progress)}% complete · {steps.filter((s) => s.isComplete).length} of {steps.length} steps done
              </p>
            </div>
          </div>
          <span
            className="text-[10px] font-black px-2 py-0.5 rounded-full"
            style={{
              background: progress >= 60 ? "rgba(34,197,94,0.1)" : `${meta.color}15`,
              color: progress >= 60 ? "#16a34a" : meta.color,
            }}
          >
            {progress >= 100 ? "Ready!" : "In progress"}
          </span>
        </div>
        {/* Progress bar */}
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, background: meta.color }}
          />
        </div>
      </div>

      {/* Steps */}
      <div className="px-3 pb-3 flex flex-col gap-1">
        {steps.map((step, i) => {
          const isClickable = !step.isComplete && step.isCurrent;
          return (
            <button
              key={step.id}
              onClick={() => isClickable && handleStepClick(step)}
              disabled={!isClickable}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
              style={{
                background: step.isCurrent ? `${meta.color}06` : "transparent",
                border: step.isCurrent ? `1px solid ${meta.color}20` : "1px solid transparent",
                opacity: step.isComplete ? 0.6 : 1,
              }}
            >
              {/* Step number / check */}
              <div
                className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0"
                style={
                  step.isComplete
                    ? { background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)" }
                    : step.isCurrent
                    ? { background: `${meta.color}15`, border: `1px solid ${meta.color}40` }
                    : { background: "var(--color-surface-muted)", border: "1px solid var(--color-surface-border)" }
                }
              >
                {step.isComplete ? (
                  <i className="ri-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
                ) : (
                  <span className="text-[9px] font-bold" style={{ color: step.isCurrent ? meta.color : "var(--color-ink-faint)" }}>
                    {i + 1}
                  </span>
                )}
              </div>

              {/* Icon + label */}
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <i
                  className={`${step.icon} text-xs`}
                  style={{ color: step.isComplete ? "var(--color-success)" : step.isCurrent ? meta.color : "var(--color-ink-faint)" }}
                />
                <span
                  className="text-xs font-semibold"
                  style={{
                    color: step.isComplete ? "var(--color-success)" : step.isCurrent ? "var(--color-ink)" : "var(--color-ink-faint)",
                    textDecoration: step.isComplete ? "line-through" : "none",
                  }}
                >
                  {step.label}
                </span>
              </div>

              {/* Action indicator */}
              {step.isCurrent && (
                <span
                  className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: `${meta.color}15`, color: meta.color }}
                >
                  Start
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}