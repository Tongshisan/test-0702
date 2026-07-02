import { useMemo } from "react";
import { useActiveSetup } from "@/hooks/useActiveSetup";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { safeParseJson } from "@/lib/safeStorage";
import { deriveExistingComponents, type OffGridSystem } from "@/lib/systemData";

export interface PredictiveAlert {
  id: string;
  type: "warning" | "info" | "action";
  icon: string;
  title: string;
  message: string;
  link?: string;
  linkLabel?: string;
  priority: number; // 1 = highest
}

export function usePredictiveAlerts(
  system?: OffGridSystem | null,
  loadProfileOverride?: { dcLoads: Array<{ enabled: boolean; watts: number; hoursPerDay: number; qty: number }>; acLoads: Array<{ enabled: boolean; watts: number; hoursPerDay: number; qty: number }> } | null
): PredictiveAlert[] {
  const setup = useActiveSetup();

  return useMemo(() => {
    const alerts: PredictiveAlert[] = [];

    // Determine effective data source
    const hasSystem = !!system && !!system.id;
    const effectiveId = system?.id ?? setup.id;
    if (!effectiveId) return alerts;

    // Component detection
    let batteryAh = 0;
    let batteryChemistry: string | null = null;
    let panelWatts = 0;
    let hasBattery = false;
    let hasPanels = false;
    let hasMppt = false;
    let hasInverter = false;
    let systemAgeMonths = 0;
    let effectiveLocationName: string | null = null;
    let voltage = setup.voltage_num ?? 12;

    if (hasSystem && system) {
      // PRIMARY PATH: use deriveExistingComponents — reads atomicInventory first, falls back to existingComponents
      const ec = deriveExistingComponents(system);
      if (ec.battery) {
        hasBattery = true;
        batteryAh = ec.battery.ah * ec.battery.qty;
        batteryChemistry = ec.battery.chemistry ?? null;
      }
      if (ec.panels) {
        hasPanels = true;
        panelWatts = ec.panels.watts * ec.panels.qty;
      }
      if (ec.mppt) hasMppt = true;
      if (ec.inverter) hasInverter = true;
      if (system.createdAt) {
        const created = new Date(system.createdAt);
        systemAgeMonths = Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24 * 30));
      }
      effectiveLocationName = (system as Record<string, unknown>).location_name as string ?? null;
      voltage = system.voltage ?? 12;
    } else {
      // FALLBACK: localStorage — for callers that don't pass a system
      try {
        const systemsRaw = localStorage.getItem("offgrid_saved_systems");
        if (systemsRaw) {
          const systems = safeParseJson(systemsRaw, [] as Array<{
            id: string;
            createdAt?: string;
            existingComponents?: {
              battery?: { ah: number; qty: number; chemistry?: string } | null;
              panels?: { watts: number; qty: number } | null;
              mppt?: { maxChargeA: number } | null;
              inverter?: { watts: number } | null;
            };
          }>);
          const sys = systems.find((s) => s.id === effectiveId);
          if (sys?.existingComponents) {
            const ec = sys.existingComponents;
            if (ec.battery) {
              hasBattery = true;
              batteryAh = ec.battery.ah * ec.battery.qty;
              batteryChemistry = ec.battery.chemistry ?? null;
            }
            if (ec.panels) {
              hasPanels = true;
              panelWatts = ec.panels.watts * ec.panels.qty;
            }
            if (ec.mppt) hasMppt = true;
            if (ec.inverter) hasInverter = true;
            if (sys.createdAt) {
              const created = new Date(sys.createdAt);
              systemAgeMonths = Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24 * 30));
            }
          }
        }
      } catch { /* ignore */ }
      effectiveLocationName = setup.location_name ?? null;
      voltage = setup.voltage_num ?? 12;
    }

    // Get load data — prefer override if provided, fall back to localStorage
    let totalDcWh = 0;
    let totalAcWh = 0;
    if (loadProfileOverride) {
      totalDcWh = loadProfileOverride.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
      totalAcWh = loadProfileOverride.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
    } else {
      try {
        const profiles = loadAllLoadProfiles();
        const profile = profiles.find((p) => p.setupId === effectiveId);
        if (profile) {
          totalDcWh = profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
          totalAcWh = profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
        }
      } catch { /* ignore */ }
    }

    const totalWh = totalDcWh + totalAcWh;

    // Alert 1: Missing critical components
    if (!hasBattery) {
      alerts.push({
        id: "missing-battery",
        type: "action",
        icon: "ri-battery-2-charge-line",
        title: "No battery logged",
        message: "Your rig has no battery bank configured. This is required for all other calculations.",
        link: "/rigs",
        linkLabel: "Log battery",
        priority: 1,
      });
    }

    if (!hasPanels) {
      alerts.push({
        id: "missing-panels",
        type: "action",
        icon: "ri-sun-line",
        title: "No solar panels logged",
        message: "Add your panels to get solar coverage estimates and MPPT sizing.",
        link: "/rigs",
        linkLabel: "Log panels",
        priority: 2,
      });
    }

    // Alert 2: Battery ageing (lead-acid)
    if (hasBattery && batteryChemistry !== "lifepo4" && systemAgeMonths > 12) {
      alerts.push({
        id: "battery-ageing",
        type: "warning",
        icon: "ri-time-line",
        title: "Battery may be losing capacity",
        message: `Your ${batteryChemistry ?? "lead-acid"} battery is ${systemAgeMonths} months old. Capacity may be down 15-30%. Consider a capacity test.`,
        link: "/lithium-upgrade",
        linkLabel: "Explore LiFePO4",
        priority: 3,
      });
    }

    // Alert 3: LiFePO4 cold weather
    if (hasBattery && batteryChemistry === "lifepo4" && effectiveLocationName) {
      const coldLocations = ["Tasmania", "Victoria", "NZ", "UK", "Canada", "Alaska"];
      const isCold = coldLocations.some((loc) => effectiveLocationName?.toLowerCase().includes(loc.toLowerCase()));
      if (isCold) {
        alerts.push({
          id: "lifepo4-cold",
          type: "warning",
          icon: "ri-temp-cold-line",
          title: "LiFePO4 cold weather risk",
          message: "Your location has cold winters. LiFePO4 batteries should not charge below 0°C without low-temp cutoff.",
          link: "/buyers-guide",
          linkLabel: "Check BMS specs",
          priority: 4,
        });
      }
    }

    // Alert 4: Undersized solar
    if (hasBattery && hasPanels && totalWh > 0) {
      const usableWh = batteryAh * voltage * (batteryChemistry === "lifepo4" ? 0.8 : 0.5);
      const daysAutonomy = usableWh / totalWh;
      const peakSunHours = 5; // rough average
      const dailySolarWh = panelWatts * peakSunHours * 0.8; // 80% efficiency
      const solarCoverage = dailySolarWh / totalWh;

      if (solarCoverage < 0.8) {
        alerts.push({
          id: "undersized-solar",
          type: "warning",
          icon: "ri-sun-cloudy-line",
          title: "Solar array may be undersized",
          message: `Your ${panelWatts}W array produces ~${Math.round(dailySolarWh)}Wh/day, but your loads need ${Math.round(totalWh)}Wh. Consider more panels or reducing loads.`,
          link: "/mppt-sizer",
          linkLabel: "Size solar",
          priority: 2,
        });
      }

      if (daysAutonomy < 1.5) {
        alerts.push({
          id: "low-autonomy",
          type: "warning",
          icon: "ri-battery-low-line",
          title: "Low battery autonomy",
          message: `Your bank gives only ${daysAutonomy.toFixed(1)} days of autonomy. 2+ days is recommended for cloudy weather.`,
          link: "/battery-bank",
          linkLabel: "Size battery",
          priority: 3,
        });
      }
    }

    // Alert 5: 12V with high loads
    if (voltage === 12 && totalWh > 2000) {
      alerts.push({
        id: "12v-high-loads",
        type: "info",
        icon: "ri-arrow-up-circle-line",
        title: "Consider 24V upgrade",
        message: `Your 12V system handles ${Math.round(totalWh)}Wh/day. At 24V, current halves for the same power — allowing thinner cables and improving inverter efficiency.`,
        link: "/voltage-upgrade",
        linkLabel: "Explore 24V",
        priority: 5,
      });
    }

    // Alert 6: Missing MPPT
    if (hasPanels && !hasMppt) {
      alerts.push({
        id: "missing-mppt",
        type: "action",
        icon: "ri-cpu-line",
        title: "No MPPT charge controller",
        message: "You have panels but no MPPT logged. Every solar array needs a charge controller.",
        link: "/mppt-sizer",
        linkLabel: "Size MPPT",
        priority: 2,
      });
    }

    // Alert 7: Missing inverter for AC loads
    if (totalAcWh > 0 && !hasInverter) {
      alerts.push({
        id: "missing-inverter",
        type: "action",
        icon: "ri-flashlight-line",
        title: "AC loads but no inverter",
        message: `You have ${Math.round(totalAcWh)}Wh/day of AC loads but no inverter configured.`,
        link: "/inverter-sizer",
        linkLabel: "Size inverter",
        priority: 2,
      });
    }

    // Alert 8: No loads calculated
    if (hasBattery && totalWh === 0) {
      alerts.push({
        id: "no-loads",
        type: "action",
        icon: "ri-plug-2-line",
        title: "No loads calculated",
        message: "Calculate your daily energy needs to properly size your system.",
        link: "/rigs",
        linkLabel: "Load Planner",
        priority: 1,
      });
    }

    return alerts.sort((a, b) => a.priority - b.priority);
  }, [system, setup.id, setup.voltage_num, setup.location_name, setup.system_type]);
}