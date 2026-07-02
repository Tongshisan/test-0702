import { useState, useEffect } from "react";
import { calculateTripViability, type ViabilityInputStop } from "@/lib/tripViability";
import type { OffGridSystem } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

interface WhatIfScenario {
  label: string;
  description: string;
  modifySystem: (system: OffGridSystem) => OffGridSystem;
  cost: number | null;
}

interface WhatIfSimulatorProps {
  baseResult: ReturnType<typeof calculateTripViability> | null;
  inputStops: ViabilityInputStop[];
  system: OffGridSystem | null;
  startingSoc: number;
}

const SCENARIOS: WhatIfScenario[] = [
  {
    label: "+100W Portable Panel",
    description: "Add a foldable 100W panel that deploys when parked",
    modifySystem: (sys) => {
      const panels = sys.existingComponents.panels;
      if (!panels) return sys;
      return { ...sys, existingComponents: { ...sys.existingComponents, panels: { ...panels, watts: panels.watts + 100 } } };
    },
    cost: 180,
  },
  {
    label: "+200W Portable Panel",
    description: "Add a larger 200W portable panel for serious boost",
    modifySystem: (sys) => {
      const panels = sys.existingComponents.panels;
      if (!panels) return sys;
      return { ...sys, existingComponents: { ...sys.existingComponents, panels: { ...panels, watts: panels.watts + 200 } } };
    },
    cost: 320,
  },
  {
    label: "Add DC-DC Charger",
    description: "Capture alternator power while driving between stops",
    modifySystem: (sys) => ({
      ...sys,
      existingComponents: {
        ...sys.existingComponents,
        dcdc: { brand: "Redarc", model: "BCDC1225D", outputA: 25, meta: undefined },
      },
    }),
    cost: 220,
  },
  {
    label: "+100Ah Battery",
    description: "Upgrade battery bank for 2 extra days of autonomy",
    modifySystem: (sys) => {
      const battery = sys.existingComponents.battery;
      if (!battery) return sys;
      return { ...sys, existingComponents: { ...sys.existingComponents, battery: { ...battery, ah: battery.ah + 100 } } };
    },
    cost: 800,
  },
  {
    label: "Reduce all stays by 1 night",
    description: "Shorter stops = less consumption, more driving charge",
    modifySystem: (sys) => sys,
    cost: null,
  },
];

export default function WhatIfSimulator({ baseResult, inputStops, system, startingSoc: startingSocProp }: WhatIfSimulatorProps) {
  const [activeScenario, setActiveScenario] = useState<number | null>(null);
  const [scenarioResult, setScenarioResult] = useState<ReturnType<typeof calculateTripViability> | null>(null);
  const [calculating, setCalculating] = useState(false);
  // Use live monitoring SoC if available, fall back to prop
  const [liveSoc, setLiveSoc] = useState<number>(startingSocProp);

  // Fetch live monitoring SoC when system changes
  useEffect(() => {
    if (!system) return;
    const fetchSoc = async () => {
      try {
        // Try live monitoring first
        const { data: monitorData } = await supabase
          .from("monitoring_readings")
          .select("soc_percent")
          .eq("system_id", system.id)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (monitorData && monitorData.soc_percent != null) {
          setLiveSoc(monitorData.soc_percent as number);
          return;
        }
        // Fall back to soc_history
        const { data: socHistory } = await supabase
          .from("soc_history")
          .select("soc_percent")
          .eq("system_id", system.id)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (socHistory && socHistory.soc_percent != null) {
          setLiveSoc(socHistory.soc_percent as number);
        }
      } catch {
        // Keep prop value
      }
    };
    fetchSoc();
  }, [system?.id]);

  if (!baseResult || !system || baseResult.stops.length === 0) return null;

  const runScenario = async (idx: number) => {
    setActiveScenario(idx);
    setCalculating(true);

    const scenario = SCENARIOS[idx];
    let modifiedStops = inputStops;

    if (idx === 4) {
      modifiedStops = inputStops.map((s) => ({
        ...s,
        nights: Math.max(1, (s.nights ?? 1) - 1),
      }));
    }

    const modifiedSystem = scenario.modifySystem(system);
    const result = calculateTripViability(modifiedStops, modifiedSystem, liveSoc);
    setScenarioResult(result);
    setCalculating(false);
  };

  const viabilityDelta = scenarioResult ? scenarioResult.overallViabilityPct - baseResult.overallViabilityPct : 0;
  const worstStopDelta = scenarioResult && baseResult.worstStopSoc > 0
    ? scenarioResult.worstStopSoc - baseResult.worstStopSoc
    : 0;

  const socSource = liveSoc !== startingSocProp ? "live monitoring" : null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      <div className="p-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-flask-line text-sm" style={{ color: "#a78bfa" }} />
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>What If?</p>
        </div>
        <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-muted)" }}>
          Test different upgrades and see how they affect your trip viability.
        </p>
        {socSource && (
          <div className="mt-2 flex items-center gap-1.5">
            <i className="ri-wifi-line text-[10px]" style={{ color: "var(--color-success)" }} />
            <span className="text-[10px]" style={{ color: "var(--color-success)" }}>
              Starting SoC: {liveSoc}% (from {socSource})
            </span>
          </div>
        )}
      </div>

      {/* Scenario buttons */}
      <div className="p-4 flex flex-col gap-2">
        {SCENARIOS.map((scenario, i) => {
          const isActive = activeScenario === i;
          return (
            <button
              key={i}
              onClick={() => runScenario(i)}
              disabled={calculating}
              className="flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all disabled:opacity-60"
              style={{
                background: isActive ? "rgba(167,139,250,0.06)" : "var(--color-surface)",
                borderColor: isActive ? "rgba(167,139,250,0.3)" : "var(--color-border-light)",
              }}
            >
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: isActive ? "rgba(167,139,250,0.15)" : "var(--color-surface-muted)" }}
              >
                <i className="ri-flask-line text-sm" style={{ color: isActive ? "#a78bfa" : "var(--color-ink-faint)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{scenario.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{scenario.description}</p>
              </div>
              <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                {scenario.cost != null ? (
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>~${scenario.cost}</span>
                ) : (
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>Free</span>
                )}
                {isActive && calculating && (
                  <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "#a78bfa" }} />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Results */}
      {scenarioResult && activeScenario !== null && (
        <div className="px-4 pb-4">
          <div
            className="rounded-xl p-4 flex flex-col gap-3"
            style={{ background: "rgba(167,139,250,0.06)", border: "1px solid rgba(167,139,250,0.2)" }}
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                {SCENARIOS[activeScenario].label}
              </p>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{
                background: viabilityDelta >= 0 ? "rgba(74,138,74,0.12)" : "rgba(239,68,68,0.12)",
                color: viabilityDelta >= 0 ? "var(--color-success)" : "var(--color-danger)"
              }}>
                {viabilityDelta >= 0 ? "+" : ""}{viabilityDelta.toFixed(1)}% viability
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-0.5 p-2.5 rounded-lg" style={{ background: "rgba(255,255,255,0.8)" }}>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Viability</span>
                <span className="text-lg font-black" style={{ color: scenarioResult.overallViabilityPct >= 80 ? "var(--color-success)" : scenarioResult.overallViabilityPct >= 60 ? "var(--color-warning)" : "var(--color-danger)" }}>
                  {scenarioResult.overallViabilityPct}%
                </span>
              </div>
              <div className="flex flex-col gap-0.5 p-2.5 rounded-lg" style={{ background: "rgba(255,255,255,0.8)" }}>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Worst Stop SoC</span>
                <span className="text-lg font-black" style={{ color: scenarioResult.worstStopSoc >= 50 ? "var(--color-success)" : scenarioResult.worstStopSoc >= 20 ? "var(--color-warning)" : "var(--color-danger)" }}>
                  {scenarioResult.worstStopSoc}%
                </span>
              </div>
              <div className="flex flex-col gap-0.5 p-2.5 rounded-lg" style={{ background: "rgba(255,255,255,0.8)" }}>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Critical Days</span>
                <span className="text-lg font-black" style={{ color: scenarioResult.summary.criticalDays === 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                  {scenarioResult.summary.criticalDays}
                </span>
              </div>
            </div>

            {worstStopDelta > 0 && (
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Worst stop battery improves from {baseResult.worstStopSoc}% to {scenarioResult.worstStopSoc}%
              </p>
            )}

            {SCENARIOS[activeScenario].cost != null && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  Cost: ~${SCENARIOS[activeScenario].cost} AUD
                </span>
                <span className="text-[10px] font-bold" style={{ color: "#a78bfa" }}>
                  {viabilityDelta > 0 ? `$${(SCENARIOS[activeScenario].cost! / viabilityDelta).toFixed(0)} per +1%` : "No improvement"}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}