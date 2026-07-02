import { useState, useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";

interface CommissioningStep {
  id: string;
  label: string;
  description: string;
  critical: boolean;
  phase: string;
  requires?: string;
}

interface CommissioningPhase {
  id: string;
  label: string;
  icon: string;
  color: string;
  requires?: string;
}

const PHASES: CommissioningPhase[] = [
  { id: "pre-energise", label: "Pre-Energisation", icon: "ri-shield-check-line", color: "var(--color-danger)" },
  { id: "dc-power", label: "DC Power-Up", icon: "ri-flashlight-line", color: "var(--color-success)" },
  { id: "solar", label: "Solar", icon: "ri-sun-line", color: "var(--color-warning)", requires: "solar" },
  { id: "alternator", label: "Alternator / DC-DC", icon: "ri-car-line", color: "var(--color-travel)", requires: "dcdc" },
  { id: "dc-loads", label: "DC Load Test", icon: "ri-plug-line", color: "var(--color-build)" },
  { id: "inverter", label: "Inverter + AC", icon: "ri-flashlight-line", color: "var(--color-warning)", requires: "inverter" },
  { id: "shore", label: "Shore Power", icon: "ri-plug-2-line", color: "var(--color-info)", requires: "shore" },
  { id: "signoff", label: "Final Sign-Off", icon: "ri-check-double-line", color: "var(--color-learn)" },
];

function generateCommissioningSteps(inventory: AtomicInventory | null, voltage: number): CommissioningStep[] {
  const steps: CommissioningStep[] = [];
  if (!inventory) return DEFAULT_STEPS;

  const batNames = (inventory.batteries ?? []).map((b) => `${b.brand} ${b.model}`).join(" + ") || "your battery";
  const ctrlNames = (inventory.chargeControllers ?? []).map((c) => `${c.brand} ${c.model}`).join(" + ") || "your charge controller";
  const invNames = (inventory.inverters ?? []).map((i) => `${i.brand} ${i.model}`).join(" + ") || "your inverter";
  const dcdcList = inventory.dcdcChargers ?? [];
  const dcdcNames = dcdcList.length > 0
    ? dcdcList.map((d) => `${d.brand} ${d.model}`).join(" + ")
    : (inventory.chargeControllers ?? []).filter((c) => c.sourceAlternator).map((c) => `${c.brand} ${c.model}`).join(" + ") || "your DC-DC charger";
  const hasSolar = (inventory.solarArrays?.length ?? 0) > 0;
  const hasDcdc = dcdcList.length > 0 || (inventory.chargeControllers ?? []).some((c) => c.sourceAlternator);
  const hasInv = (inventory.inverters?.length ?? 0) > 0;
  const hasShore = inventory.shorePower?.hasInlet ?? false;
  const invPeakW = hasInv ? Math.max(...(inventory.inverters ?? []).map((i) => i.continuousW)) : 0;
  const lithium = (inventory.batteries ?? []).length > 0 && ((inventory.batteries?.[0]?.chemistry ?? "").toLowerCase().includes("lifepo4"));
  const batAh = (inventory.batteries ?? []).reduce((sum, b) => sum + b.nominalAh * (b.parallelCount ?? 1), 0);

  // Phase 1: Pre-Energisation
  steps.push({
    id: "comm-1",
    label: "Confirm all isolation switches are OPEN / all fuses are REMOVED",
    description: "Before touching ANY cables, verify every circuit breaker is off and every fuse is pulled. This ensures zero energy in the system during final checks.",
    critical: true,
    phase: "pre-energise",
  });
  steps.push({
    id: "comm-2",
    label: `Check SOC — ${batNames} should be ≥ 40% for first energisation`,
    description: `A deeply discharged ${lithium ? "LiFePO4" : "battery"} bank (below 20%) may not have enough energy to handle inrush current from the inverter and can trigger BMS low-voltage cutoff. Verify ${batAh}Ah bank voltage before proceeding.`,
    critical: true,
    phase: "pre-energise",
  });
  steps.push({
    id: "comm-3",
    label: lithium ? `Verify ${batNames} BMS is awake and responding` : `Check ${batNames} terminal voltage per unit`,
    description: lithium
      ? "LiFePO4 batteries may ship in sleep mode. Press the wake button or briefly apply a charge source to wake the BMS. Verify Bluetooth or display shows cell voltages."
      : "Measure each battery terminal voltage with multimeter. All should read within 0.1V of each other.",
    critical: true,
    phase: "pre-energise",
  });
  steps.push({
    id: "comm-4",
    label: "Final terminal torque check — every connection",
    description: "Go through EVERY terminal: battery, busbars, MPPT, inverter, DC-DC, fuse blocks. Loose connections heat up under load. Check torque specs from each manufacturer's datasheet.",
    critical: true,
    phase: "pre-energise",
  });

  // Phase 2: DC Power-Up
  steps.push({
    id: "comm-5",
    label: `Connect ${batNames} / close main isolation switch`,
    description: "Battery must be connected FIRST before any other component. This gives the MPPT and inverter a reference voltage. Without battery reference, MPPTs may see open-circuit voltage and fault.",
    critical: true,
    phase: "dc-power",
  });
  steps.push({
    id: "comm-6",
    label: `Verify ${voltage}V at busbars with multimeter`,
    description: `Confirm battery voltage appears at all busbars. Check polarity — reversed polarity destroys equipment instantly. Acceptable range: ${voltage}V ±0.5V for a healthy battery.`,
    critical: true,
    phase: "dc-power",
  });
  steps.push({
    id: "comm-7",
    label: "Confirm no unexpected current draw (parasitic load check)",
    description: "With all loads OFF, use clamp meter on the battery negative. Current should be < 0.05A (50mA). Anything higher means something is drawing power — find it before proceeding.",
    critical: false,
    phase: "dc-power",
  });

  // Phase 3: Solar (conditional)
  if (hasSolar) {
    steps.push({
      id: "comm-8",
      label: `Cover panels — connect solar to ${ctrlNames} MPPT input`,
      description: "Cover ALL panels with blankets or cardboard. Verify polarity with multimeter BEFORE connecting MC4 connectors. Reversed polarity destroys MPPT instantly.",
      critical: true,
      phase: "solar",
      requires: "solar",
    });
    steps.push({
      id: "comm-9",
      label: `Uncover panels — verify ${ctrlNames} enters bulk charge`,
      description: "Remove covers one string at a time. MPPT should show rising charge current. Verify the MPPT display or app shows the expected PV voltage and charge current. If MPPT doesn't wake, check panel connections.",
      critical: false,
      phase: "solar",
      requires: "solar",
    });
    steps.push({
      id: "comm-10",
      label: `Check ${ctrlNames} charge voltage matches ${lithium ? "LiFePO4" : "battery"} profile`,
      description: lithium
        ? `Verify charge voltage is 14.2-14.6V absorption, 13.5-13.8V float (for 12V). Wrong profile can overcharge and damage cells.`
        : `Verify charge voltage matches your battery chemistry specs. AGM typically 14.4-14.8V absorption.`,
      critical: true,
      phase: "solar",
      requires: "solar",
    });
  }

  // Phase 4: Alternator / DC-DC (conditional)
  if (hasDcdc) {
    steps.push({
      id: "comm-11",
      label: `Start engine — verify ${dcdcNames} activates via ignition sense`,
      description: `Start the vehicle engine. ${dcdcNames} should detect the ignition signal (D+ or voltage rise) and begin charging within 5-30 seconds. Check the DC-DC display or Bluetooth app for charge current.`,
      critical: true,
      phase: "alternator",
      requires: "dcdc",
    });
    steps.push({
      id: "comm-12",
      label: `Confirm ${dcdcNames} charge current on display or Bluetooth app`,
      description: "Verify the actual charge current matches expectations. For a 50A DC-DC, expect ~45-50A at the start of charging. If current is significantly lower, check input cable sizing and alternator voltage.",
      critical: false,
      phase: "alternator",
      requires: "dcdc",
    });
    steps.push({
      id: "comm-13",
      label: "Turn off engine — verify DC-DC stops charging",
      description: "After shutting off the engine, the DC-DC charger should stop within a few seconds. If it continues drawing from the starter battery, it could flatten your starter battery overnight.",
      critical: true,
      phase: "alternator",
      requires: "dcdc",
    });
  }

  // Phase 5: DC Load Test
  steps.push({
    id: "comm-14",
    label: "Enable DC circuits one at a time (fridge, lights, USB)",
    description: "Turn on DC loads progressively — smallest first. Start with LED lights, then USB outlets, then fridge. Check each circuit draws expected current on the shunt display.",
    critical: true,
    phase: "dc-loads",
  });
  steps.push({
    id: "comm-15",
    label: "Measure voltage at load terminal — verify drop < 0.5V",
    description: "With all DC loads running, measure voltage at the furthest DC outlet. Compare to battery voltage. Difference should be < 0.5V for 12V systems. Higher drop means cable is undersized.",
    critical: false,
    phase: "dc-loads",
  });

  // Phase 6: Inverter + AC (conditional)
  if (hasInv) {
    steps.push({
      id: "comm-16",
      label: `Turn on ${invNames} — verify AC output voltage (${voltage >= 200 ? "230V" : "120V"} ±10V)`,
      description: `Switch on ${invNames}. Use multimeter on AC range at an outlet. Should read ${voltage >= 200 ? "230V" : "120V"} ±10V and 50/60Hz. If voltage is way off, check the inverter settings or input voltage.`,
      critical: true,
      phase: "inverter",
      requires: "inverter",
    });
    steps.push({
      id: "comm-17",
      label: `Apply small AC load (phone charger) — check ${invNames} input current`,
      description: `Start with the smallest possible AC load — a phone charger (~5-10W). ${invNames} should stay cool and the battery discharge current should barely register on the shunt.`,
      critical: false,
      phase: "inverter",
      requires: "inverter",
    });
    steps.push({
      id: "comm-18",
      label: `Apply larger load (kettle ~${Math.min(invPeakW, 1500)}W) — measure ${batNames} voltage under load`,
      description: `Apply a known resistive load like a kettle or heater. Measure ${batNames} voltage at the terminals under load. For a ${batAh}Ah bank, expect ~0.5-1V sag. If voltage drops >2V, check battery cable sizing and connections.`,
      critical: true,
      phase: "inverter",
      requires: "inverter",
    });
  }

  // Phase 7: Shore Power (conditional)
  if (hasShore) {
    steps.push({
      id: "comm-19",
      label: "Connect shore power — verify polarity with tester",
      description: "Use a socket tester or multimeter to verify Live, Neutral, and Earth are wired correctly at the inlet. Reversed polarity on shore power is a shock hazard.",
      critical: true,
      phase: "shore",
      requires: "shore",
    });
    steps.push({
      id: "comm-20",
      label: "Confirm RCD trips on test button within 30ms",
      description: "Press the TEST button on the RCD. It must disconnect power immediately. If it doesn't trip, do NOT use the system — replace the RCD. This is life-safety equipment.",
      critical: true,
      phase: "shore",
      requires: "shore",
    });
    steps.push({
      id: "comm-21",
      label: hasInv ? `Verify ${invNames} switches to grid-tie / pass-through mode` : "Verify charger activates on shore power",
      description: hasInv
        ? `When shore power is connected, ${invNames} should automatically switch to pass-through mode — AC loads run from shore, battery charges from the built-in charger. Verify on the display or app.`
        : "Verify the standalone charger activates and begins charging the battery at the correct voltage.",
      critical: false,
      phase: "shore",
      requires: "shore",
    });
  }

  // Phase 8: Final Sign-Off
  steps.push({
    id: "comm-22",
    label: "All circuits confirmed working — mark commissioning complete",
    description: "Every charging source, every load circuit, every safety device has been tested and verified. Take photos of all connections for your build journal. Update the wiring diagram with as-built notes.",
    critical: true,
    phase: "signoff",
  });

  return steps;
}

const DEFAULT_STEPS: CommissioningStep[] = [
  { id: "comm-1", label: "Confirm all isolation switches are OPEN", description: "Verify every breaker is off and every fuse is pulled before starting.", critical: true, phase: "pre-energise" },
  { id: "comm-2", label: "Check battery SOC ≥ 40%", description: "A deeply discharged battery may not handle inrush current.", critical: true, phase: "pre-energise" },
  { id: "comm-3", label: "Final terminal torque check", description: "Go through every connection before energising.", critical: true, phase: "pre-energise" },
  { id: "comm-5", label: "Connect battery FIRST", description: "Battery provides reference voltage for all other devices.", critical: true, phase: "dc-power" },
  { id: "comm-6", label: "Verify voltage at busbars", description: "Confirm battery voltage appears at all distribution points.", critical: true, phase: "dc-power" },
  { id: "comm-7", label: "Parasitic load check", description: "With all loads off, current draw should be < 50mA.", critical: false, phase: "dc-power" },
  { id: "comm-14", label: "Enable DC circuits one at a time", description: "Start with smallest loads, work up to largest.", critical: true, phase: "dc-loads" },
  { id: "comm-22", label: "Mark commissioning complete", description: "All circuits tested and verified. Take photos for your journal.", critical: true, phase: "signoff" },
];

export default function CommissioningSteps({
  onToggle,
  completed,
  inventory,
  voltage,
}: {
  onToggle?: (id: string) => void;
  completed?: Set<string>;
  inventory?: AtomicInventory | null;
  voltage?: number;
}) {
  const [internalCompleted, setInternalCompleted] = useState<Set<string>>(new Set());
  const [activePhase, setActivePhase] = useState<string | null>(null);

  const steps = useMemo(
    () => generateCommissioningSteps(inventory ?? null, voltage ?? 12),
    [inventory, voltage],
  );

  const applicablePhases = useMemo(() => {
    return PHASES.filter((p) => {
      if (!p.requires) return true;
      const hasSolar = (inventory?.solarArrays?.length ?? 0) > 0;
      const hasDcdc = (inventory?.dcdcChargers?.length ?? 0) > 0 || (inventory?.chargeControllers ?? []).some((c) => c.sourceAlternator);
      const hasInv = (inventory?.inverters?.length ?? 0) > 0;
      const hasShore = inventory?.shorePower?.hasInlet ?? false;
      if (p.requires === "solar") return hasSolar;
      if (p.requires === "dcdc") return hasDcdc;
      if (p.requires === "inverter") return hasInv;
      if (p.requires === "shore") return hasShore;
      return true;
    });
  }, [inventory]);

  const toggleStep = (id: string) => {
    if (onToggle) {
      onToggle(id);
    } else {
      setInternalCompleted((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    }
  };

  const doneSet = completed ?? internalCompleted;
  const filteredSteps = activePhase ? steps.filter((s) => s.phase === activePhase) : steps;
  const applicableStepCount = steps.length;
  const progress = applicableStepCount > 0 ? Math.round((doneSet.size / applicableStepCount) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Progress */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, background: "var(--color-learn)" }}
          />
        </div>
        <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{progress}%</span>
      </div>

      {/* Phase filter */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setActivePhase(null)}
          className="px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{
            background: activePhase === null ? "var(--color-learn)" : "var(--color-surface-alt)",
            color: activePhase === null ? "white" : "var(--color-ink-muted)",
          }}
        >
          All Phases
        </button>
        {applicablePhases.map((phase) => {
          const phaseSteps = steps.filter((s) => s.phase === phase.id);
          const phaseDone = phaseSteps.filter((s) => doneSet.has(s.id)).length;
          return (
            <button
              key={phase.id}
              onClick={() => setActivePhase(activePhase === phase.id ? null : phase.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all border"
              style={{
                background: activePhase === phase.id ? `${phase.color}15` : "transparent",
                color: activePhase === phase.id ? phase.color : "var(--color-ink-muted)",
                borderColor: activePhase === phase.id ? `${phase.color}40` : "var(--color-surface-border)",
              }}
            >
              <i className={`${phase.icon} text-[9px]`} />
              {phase.label}
              <span className="text-[8px] font-black opacity-60">{phaseDone}/{phaseSteps.length}</span>
            </button>
          );
        })}
      </div>

      {/* Phases with steps */}
      {(activePhase ? applicablePhases.filter((p) => p.id === activePhase) : applicablePhases).map((phase) => {
        const phaseSteps = steps.filter((s) => s.phase === phase.id);
        if (phaseSteps.length === 0) return null;
        return (
          <div key={phase.id} className="space-y-1.5">
            {!activePhase && (
              <div className="flex items-center gap-2 pt-2 pb-1">
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${phase.color}15` }}>
                  <i className={`${phase.icon} text-[10px]`} style={{ color: phase.color }} />
                </div>
                <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: phase.color }}>
                  {phase.label}
                </span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {phaseSteps.filter((s) => doneSet.has(s.id)).length}/{phaseSteps.length}
                </span>
              </div>
            )}
            {phaseSteps.map((step) => {
              const isDone = doneSet.has(step.id);
              return (
                <div
                  key={step.id}
                  className="flex items-start gap-3 p-3 rounded-xl border transition-all"
                  style={{
                    background: isDone ? `${phase.color}06` : "var(--color-card)",
                    borderColor: isDone ? `${phase.color}25` : "var(--color-surface-border)",
                    opacity: isDone ? 0.8 : 1,
                  }}
                >
                  <button
                    onClick={() => toggleStep(step.id)}
                    className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer transition-all mt-0.5"
                    style={{
                      background: isDone ? `${phase.color}20` : "var(--color-surface-muted)",
                      border: `1.5px solid ${isDone ? phase.color : "var(--color-surface-border)"}`,
                    }}
                  >
                    {isDone && <i className="ri-check-line text-xs" style={{ color: phase.color }} />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: `${phase.color}12`, color: phase.color }}>
                        {phase.label}
                      </span>
                      {step.critical && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>
                          <i className="ri-alert-line mr-0.5" />
                          Critical
                        </span>
                      )}
                      {step.requires && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                          {step.requires === "solar" ? "Solar only" : step.requires === "dcdc" ? "DC-DC only" : step.requires === "inverter" ? "Inverter only" : "Shore only"}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-xs font-semibold"
                      style={{
                        color: isDone ? "var(--color-ink-muted)" : "var(--color-ink)",
                        textDecoration: isDone ? "line-through" : "none",
                      }}
                    >
                      {step.label}
                    </p>
                    <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}