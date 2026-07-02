import { useState, useEffect } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import { calculateTripViability, type ViabilityInputStop } from "@/lib/tripViability";

interface UpgradeOption {
  id: string;
  label: string;
  description: string;
  costAud: number;
  modifySystem: (system: OffGridSystem) => OffGridSystem;
  icon: string;
  color: string;
}

interface Props {
  inputStops: ViabilityInputStop[];
  system: OffGridSystem | null;
  startingSoc: number;
  onApplyUpgrade?: (modifiedSystem: OffGridSystem) => void;
}

const UPGRADES: UpgradeOption[] = [
  {
    id: "portable-100w",
    label: "+100W Portable Panel",
    description: "Foldable panel that deploys when parked. Adds ~400Wh/day in good sun.",
    costAud: 180,
    modifySystem: (sys) => {
      const panels = sys.existingComponents?.panels;
      if (!panels) return sys;
      return { ...sys, existingComponents: { ...sys.existingComponents, panels: { ...panels, watts: panels.watts + 100 } } };
    },
    icon: "ri-sun-line",
    color: "var(--color-warning)",
  },
  {
    id: "portable-200w",
    label: "+200W Portable Panel",
    description: "Larger portable panel for serious boost. Adds ~800Wh/day in good sun.",
    costAud: 320,
    modifySystem: (sys) => {
      const panels = sys.existingComponents?.panels;
      if (!panels) return sys;
      return { ...sys, existingComponents: { ...sys.existingComponents, panels: { ...panels, watts: panels.watts + 200 } } };
    },
    icon: "ri-sun-line",
    color: "var(--color-warning)",
  },
  {
    id: "dcdc-25a",
    label: "Add DC-DC Charger",
    description: "25A DC-DC captures alternator power while driving. ~300Wh per driving hour.",
    costAud: 220,
    modifySystem: (sys) => ({
      ...sys,
      existingComponents: { ...sys.existingComponents, dcdc: { brand: "Redarc", model: "BCDC1225D", outputA: 25 } },
    }),
    icon: "ri-flashlight-line",
    color: "#38bdf8",
  },
  {
    id: "battery-100ah",
    label: "+100Ah LiFePO4",
    description: "Extra 100Ah extends autonomy by ~1.5 days. Same chemistry as your existing battery.",
    costAud: 800,
    modifySystem: (sys) => {
      const battery = sys.existingComponents?.battery;
      if (!battery) return sys;
      return { ...sys, existingComponents: { ...sys.existingComponents, battery: { ...battery, ah: battery.ah + 100 } } };
    },
    icon: "ri-battery-charge-line",
    color: "var(--color-success)",
  },
  {
    id: "reduce-nights",
    label: "Reduce Stays by 1 Night",
    description: "Shorter stops = less consumption. Free fix, just adjust your itinerary.",
    costAud: 0,
    modifySystem: (sys) => sys,
    icon: "ri-time-line",
    color: "var(--color-warning-alt)",
  },
];

export default function SmartEquipmentRecommendations({ inputStops, system, startingSoc, onApplyUpgrade }: Props) {
  const [results, setResults] = useState<Map<string, ReturnType<typeof calculateTripViability>>>(new Map());
  const [calculating, setCalculating] = useState(false);
  const [selectedUpgrade, setSelectedUpgrade] = useState<string | null>(null);

  const baseResult = system ? calculateTripViability(inputStops, system, startingSoc) : null;

  useEffect(() => {
    if (!system || inputStops.length === 0) return;
    setCalculating(true);
    const newResults = new Map<string, ReturnType<typeof calculateTripViability>>();

    for (const upgrade of UPGRADES) {
      if (upgrade.id === "reduce-nights") {
        // Special: reduce all stays by 1 night
        const modifiedStops = inputStops.map((s) => ({ ...s, nights: Math.max(1, (s.nights ?? 1) - 1) }));
        newResults.set(upgrade.id, calculateTripViability(modifiedStops, system, startingSoc));
      } else {
        const modifiedSystem = upgrade.modifySystem(system);
        newResults.set(upgrade.id, calculateTripViability(inputStops, modifiedSystem, startingSoc));
      }
    }

    setResults(newResults);
    setCalculating(false);
  }, [inputStops, system, startingSoc]);

  if (!baseResult || inputStops.length === 0) return null;

  // If trip is already excellent, show a success message
  if (baseResult.overallViabilityPct >= 90 && baseResult.summary.criticalDays === 0) {
    return (
      <div className="rounded-2xl p-4 border" style={{ background: "rgba(34,197,94,0.06)", borderColor: "rgba(34,197,94,0.2)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.15)" }}>
            <i className="ri-check-double-line text-sm" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Your system is solid for this trip</p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{baseResult.overallViabilityPct}% viability · No upgrades needed</p>
          </div>
        </div>
      </div>
    );
  }

  const ranked = UPGRADES.map((upgrade) => {
    const result = results.get(upgrade.id);
    if (!result) return { ...upgrade, viabilityDelta: 0, worstStopDelta: 0, costPerPoint: Infinity, newViability: 0 };
    const viabilityDelta = result.overallViabilityPct - baseResult.overallViabilityPct;
    const worstStopDelta = result.worstStopSoc - baseResult.worstStopSoc;
    const costPerPoint = viabilityDelta > 0 && upgrade.costAud > 0 ? Math.round(upgrade.costAud / viabilityDelta) : upgrade.costAud === 0 ? 0 : Infinity;
    return { ...upgrade, viabilityDelta, worstStopDelta, costPerPoint, newViability: result.overallViabilityPct };
  }).sort((a, b) => {
    // Sort by cost-effectiveness: free first, then lowest cost per point
    if (a.costAud === 0 && b.costAud !== 0) return -1;
    if (b.costAud === 0 && a.costAud !== 0) return 1;
    if (a.costPerPoint !== Infinity && b.costPerPoint !== Infinity) return a.costPerPoint - b.costPerPoint;
    if (a.costPerPoint === Infinity) return 1;
    if (b.costPerPoint === Infinity) return -1;
    return b.viabilityDelta - a.viabilityDelta;
  });

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(167,139,250,0.1)", border: "1px solid rgba(167,139,250,0.2)" }}>
          <i className="ri-lightbulb-flash-line text-sm" style={{ color: "#a78bfa" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Smart Upgrades</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>ROI-ranked equipment to improve your trip</p>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2">
        {calculating ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
          ))
        ) : (
          ranked.map((upgrade) => {
            const isSelected = selectedUpgrade === upgrade.id;
            const isFree = upgrade.costAud === 0;
            const isEffective = upgrade.viabilityDelta > 0;

            return (
              <button
                key={upgrade.id}
                onClick={() => setSelectedUpgrade(isSelected ? null : upgrade.id)}
                className="flex items-start gap-3 p-3 rounded-xl text-left cursor-pointer transition-all"
                style={{
                  background: isSelected ? `${upgrade.color}08` : "#fff",
                  border: `1px solid ${isSelected ? upgrade.color : "#e8e3da"}`,
                }}
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${upgrade.color}12` }}>
                  <i className={`${upgrade.icon} text-sm`} style={{ color: upgrade.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{upgrade.label}</p>
                    <span className="text-[10px] font-bold flex-shrink-0" style={{ color: isFree ? "var(--color-success)" : "#7a8a7c" }}>
                      {isFree ? "Free" : `~$${upgrade.costAud} AUD`}
                    </span>
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>{upgrade.description}</p>

                  {isSelected && (
                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      {isEffective ? (
                        <>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.12)", color: "var(--color-success)" }}>
                            +{upgrade.viabilityDelta.toFixed(1)}% viability
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(56,189,248,0.12)", color: "#0ea5e9" }}>
                            {upgrade.newViability}% total
                          </span>
                          {!isFree && upgrade.costPerPoint !== Infinity && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.12)", color: "var(--color-warning)" }}>
                              ${upgrade.costPerPoint} per +1%
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(244,63,94,0.12)", color: "var(--color-danger)" }}>
                          No improvement for this trip
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <i className={`${isSelected ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs flex-shrink-0`} style={{ color: "#a0b0a4" }} />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}