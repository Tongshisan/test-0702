import { useMemo } from "react";
import { useActiveSetup } from "@/hooks/useActiveSetup";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { safeParseJson } from "@/lib/safeStorage";
import { getEffectiveComponents } from "@/lib/componentsBridge";
import { getControllerCapabilities, type ChargeControllerType } from "@/lib/atomicComponents";

export interface DynamicDecision {
  id: string;
  question: string;
  answer: string;
  confidence: number;
  pros: string[];
  cons: string[];
  costEstimate: string | null;
  link: string;
  linkLabel: string;
  resolved: boolean;
  category: string;
}

export function useDynamicDecisions(): DynamicDecision[] {
  const setup = useActiveSetup();

  return useMemo(() => {
    const decisions: DynamicDecision[] = [];
    if (!setup.id) return decisions;

    let batteryAh = 0;
    let batteryChemistry: string | null = null;
    let panelWatts = 0;
    let inverterWatts = 0;
    let hasDcdc = false;
    let voltage = setup.voltage_num ?? 12;
    let systemType = setup.system_type ?? "van";

    try {
      const systemsRaw = localStorage.getItem("offgrid_saved_systems");
      if (systemsRaw) {
        const systems = safeParseJson(systemsRaw, [] as Array<{
          id: string;
          type: string;
          voltage?: number;
          existingComponents?: {
            battery?: { ah: number; qty: number; chemistry?: string } | null;
            panels?: { watts: number; qty: number } | null;
            inverter?: { watts: number } | null;
            dcdc?: { outputA: number } | null;
          };
          atomicInventory?: {
            batteries?: Array<{ nominalAh: number; parallelCount?: number; chemistry?: string }>;
            solarArrays?: Array<{ wattsPerPanel: number; qty: number; isActive?: boolean }>;
            inverters?: Array<{ continuousW: number }>;
            dcdcChargers?: Array<{ outputA: number }>;
            chargeControllers?: Array<{ controllerType?: string; sourceAlternator?: boolean }>;
          };
        }>);
        const sys = systems.find((s) => s.id === setup.id);
        if (sys) {
          systemType = sys.type ?? "van";
          // Use atomicInventory first, fall back to existingComponents
          if (sys.atomicInventory?.batteries?.length) {
            const ai = sys.atomicInventory;
            batteryAh = ai.batteries.reduce((s: number, b) => s + b.nominalAh * (b.parallelCount ?? 1), 0);
            batteryChemistry = ai.batteries[0]?.chemistry ?? "lifepo4";
          } else if (sys.existingComponents?.battery) {
            batteryAh = sys.existingComponents.battery.ah * sys.existingComponents.battery.qty;
            batteryChemistry = sys.existingComponents.battery.chemistry ?? null;
          }

          if (sys.atomicInventory?.solarArrays?.length) {
            panelWatts = sys.atomicInventory.solarArrays
              .filter((a: { isActive?: boolean }) => a.isActive !== false)
              .reduce((s: number, a) => s + a.wattsPerPanel * a.qty, 0);
          } else if (sys.existingComponents?.panels) {
            panelWatts = sys.existingComponents.panels.watts * sys.existingComponents.panels.qty;
          }

          if (sys.atomicInventory?.inverters?.length) {
            inverterWatts = sys.atomicInventory.inverters[0]?.continuousW ?? 0;
          } else if (sys.existingComponents?.inverter) {
            inverterWatts = sys.existingComponents.inverter.watts ?? 0;
          }

          // Detect DC-DC from all possible sources
          const aiDcdcChargers = sys.atomicInventory?.dcdcChargers?.length ?? 0;
          const ecDcdc = !!sys.existingComponents?.dcdc;
          const hasDcdcController = sys.atomicInventory?.chargeControllers?.some((c) => {
            const caps = getControllerCapabilities((c.controllerType ?? "other") as ChargeControllerType);
            return caps.hasDcdc || c.sourceAlternator === true;
          }) ?? false;
          hasDcdc = aiDcdcChargers > 0 || ecDcdc || hasDcdcController;
        }
      }
    } catch { /* ignore */ }

    let totalWh = 0;
    let peakAcW = 0;
    try {
      const profiles = loadAllLoadProfiles();
      const profile = profiles.find((p) => p.setupId === setup.id);
      if (profile) {
        totalWh = profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0)
          + profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
        peakAcW = profile.acLoads.filter((l) => l.enabled).reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0);
      }
    } catch { /* ignore */ }

    const usableWh = batteryAh * voltage * (batteryChemistry === "lifepo4" ? 0.8 : 0.5);

    if (voltage === 12 && (batteryAh > 200 || panelWatts > 400 || totalWh > 1500)) {
      decisions.push({
        id: "voltage-upgrade",
        question: "Should I upgrade to 24V?",
        answer: `Your 12V system handles ${batteryAh}Ah battery and ${panelWatts}W solar. At 24V, current halves for the same power — allowing thinner cables, improving inverter efficiency 5–10%, and reducing MPPT current by 50%.`,
        confidence: batteryAh > 300 || panelWatts > 600 ? 90 : 75,
        pros: ["Thinner cables (current halves)", "Better inverter efficiency", "More MPPT headroom"],
        cons: ["Need new 24V inverter", "Need DC-DC for 12V devices"],
        costEstimate: "$200-400",
        link: "/voltage-upgrade",
        linkLabel: "Voltage Upgrade Tool",
        resolved: false,
        category: "System Design",
      });
    }

    if (batteryChemistry !== "lifepo4" && batteryAh > 0) {
      decisions.push({
        id: "lithium-upgrade",
        question: "Should I switch to LiFePO4?",
        answer: `Your ${batteryAh}Ah ${batteryChemistry ?? "lead-acid"} gives ${Math.round(usableWh)}Wh usable. LiFePO4 would give ${Math.round(batteryAh * voltage * 0.8)}Wh usable (60% more) and last 5–10× longer.`,
        confidence: 85,
        pros: ["80% usable vs 50% (60% more energy)", "2000-5000 cycles vs 300-500", "Half the weight"],
        cons: ["Higher upfront cost", "Needs BMS with low-temp cutoff"],
        costEstimate: "~$300-800 more upfront",
        link: "/lithium-upgrade",
        linkLabel: "Lithium Upgrade Calculator",
        resolved: false,
        category: "Battery",
      });
    }

    if (hasDcdc) {
      // Build the label for the resolved card
      let resolvedLabel = "DC-DC charger";
      try {
        const systemsRaw = localStorage.getItem("offgrid_saved_systems");
        if (systemsRaw) {
          const systems = safeParseJson(systemsRaw, [] as Array<Record<string, unknown>>);
          const sys = systems.find((s) => (s as Record<string, unknown>).id === setup.id) as Record<string, unknown> | undefined;
          if (sys) {
            const ai = sys.atomicInventory as Record<string, unknown[]> | undefined;
            const dcdcChargers = ai?.dcdcChargers as Array<Record<string, unknown>> | undefined;
            if (dcdcChargers && dcdcChargers.length > 0) {
              const d = dcdcChargers[0];
              resolvedLabel = `${d.brand ?? ""} ${d.model ?? ""} ${d.outputA ?? ""}A`.trim();
            } else {
              const chargeControllers = ai?.chargeControllers as Array<Record<string, unknown>> | undefined;
              const cc = chargeControllers?.find((c) => {
                const ctrlType = (c.controllerType as string) ?? "other";
                return ctrlType.includes("dcdc") || ctrlType === "power_hub" || c.sourceAlternator === true;
              });
              if (cc) resolvedLabel = `${cc.brand ?? ""} ${cc.model ?? ""} ${cc.maxChargeA ?? ""}A`.trim();
            }
          }
        }
      } catch { /* ignore */ }

      decisions.push({
        id: "dcdc-charger",
        question: "DC-DC charger confirmed",
        answer: `Your rig already has a ${resolvedLabel} — this covers your alternator-to-house charging. No action needed.`,
        confidence: 100,
        pros: ["Already logged in your rig", "Covers alternator charging"],
        cons: [],
        costEstimate: null,
        link: "/rig-hub?tab=components",
        linkLabel: "View in Components",
        resolved: true,
        category: "Charging",
      });
    } else if (systemType === "van") {
      // Check for smart alternator — makes DC-DC mandatory, not optional
      let isSmartAlternator = false;
      try {
        const systemsRaw = localStorage.getItem("offgrid_saved_systems");
        if (systemsRaw) {
          const systems = safeParseJson(systemsRaw, [] as Array<Record<string, unknown>>);
          const sys = systems.find((s) => (s as Record<string, unknown>).id === setup.id) as Record<string, unknown> | undefined;
          if (sys) {
            const alt = sys.alternator as Record<string, unknown> | undefined;
            isSmartAlternator = (alt?.isSmart as boolean) === true || (alt?.type as string) === "smart" || (alt?.type as string) === "variable";
          }
        }
      } catch { /* ignore */ }

      const dcdcAnswer = isSmartAlternator
        ? "Your vehicle has a smart (variable-voltage) alternator. A DC-DC charger is MANDATORY — a simple VSR cannot charge your house battery because the alternator voltage drops below battery voltage during eco mode."
        : "If you drive more than 30 minutes every 2-3 days, a DC-DC charger adds significant charging while protecting your alternator.";

      decisions.push({
        id: "dcdc-charger",
        question: "Do I need a DC-DC charger?",
        answer: dcdcAnswer,
        confidence: isSmartAlternator ? 100 : 80,
        pros: isSmartAlternator
          ? ["Required for smart alternator", "Protects alternator", "Smart charging profile"]
          : ["Charges while driving", "Protects alternator", "Smart charging profile"],
        cons: isSmartAlternator
          ? ["$250-500 cost", "Wiring complexity"]
          : ["$250-500 cost", "Wiring complexity"],
        costEstimate: "$250-500",
        link: "/dcdc-sizer",
        linkLabel: "DC-DC Sizer",
        resolved: false,
        category: "Charging",
      });
    }

    if (inverterWatts > 0 && peakAcW > inverterWatts * 0.9) {
      decisions.push({
        id: "inverter-oversized",
        question: "Is my inverter big enough?",
        answer: `Your ${inverterWatts}W inverter is within 10% of your peak load (${peakAcW}W). No headroom for startup surges.`,
        confidence: 90,
        pros: ["Handles startup surges", "Room for future loads"],
        cons: ["Higher cost", "Higher idle draw"],
        costEstimate: `~$${Math.round((peakAcW * 1.3 - inverterWatts) / 10)}`,
        link: "/inverter-sizer",
        linkLabel: "Inverter Sizer",
        resolved: false,
        category: "Inverter",
      });
    }

    const peakSunHours = 5;
    const dailySolarWh = panelWatts * peakSunHours * 0.8;
    if (panelWatts > 0 && totalWh > dailySolarWh * 1.2) {
      const neededWatts = Math.ceil((totalWh / (peakSunHours * 0.8) - panelWatts) / 50) * 50;
      decisions.push({
        id: "more-solar",
        question: "Do I need more solar panels?",
        answer: `Your ${panelWatts}W array produces ~${Math.round(dailySolarWh)}Wh/day, but your loads need ${Math.round(totalWh)}Wh. You need ~${neededWatts}W more panels.`,
        confidence: 85,
        pros: ["Full solar coverage", "Less generator use"],
        cons: ["More roof space needed", "Higher cost"],
        costEstimate: `~$${Math.round(neededWatts * 1.5)}`,
        link: "/mppt-sizer",
        linkLabel: "MPPT Sizer",
        resolved: false,
        category: "Solar",
      });
    }

    return decisions;
  }, [setup.id, setup.voltage_num, setup.system_type]);
}