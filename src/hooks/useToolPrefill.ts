import { useMemo } from "react";
import { useActiveSetup } from "@/hooks/useActiveSetup";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { safeParseJson } from "@/lib/safeStorage";

export interface ToolPrefillData {
  voltage: number;
  batteryAh: number | null;
  batteryChemistry: string | null;
  panelWatts: number | null;
  panelQty: number | null;
  panelVoc: number | null;
  panelVmp: number | null;
  mpptMaxA: number | null;
  inverterWatts: number | null;
  dcdcOutputA: number | null;
  totalDcWh: number;
  totalAcWh: number;
  peakAcW: number;
  systemType: string | null;
  locationName: string | null;
  avgSunHours: number | null;
}

export function useToolPrefill(): ToolPrefillData | null {
  const setup = useActiveSetup();

  return useMemo(() => {
    if (!setup.id) return null;

    // Try to get component data from localStorage cache
    let batteryAh: number | null = null;
    let batteryChemistry: string | null = null;
    let panelWatts: number | null = null;
    let panelQty: number | null = null;
    let panelVoc: number | null = null;
    let panelVmp: number | null = null;
    let mpptMaxA: number | null = null;
    let inverterWatts: number | null = null;
    let dcdcOutputA: number | null = null;

    try {
      const systemsRaw = localStorage.getItem("offgrid_saved_systems");
      if (systemsRaw) {
        const systems = safeParseJson(localStorage.getItem("offgrid_saved_systems"), [] as Array<{
          id: string;
          existingComponents?: {
            battery?: { ah: number; qty: number; chemistry?: string } | null;
            panels?: { watts: number; qty: number; voc?: number; vmp?: number } | null;
            mppt?: { maxChargeA: number } | null;
            inverter?: { watts: number } | null;
            dcdc?: { outputA: number } | null;
          };
        }>);
        const sys = systems.find((s) => s.id === setup.id);
        if (sys?.existingComponents) {
          const ec = sys.existingComponents;
          if (ec.battery) {
            batteryAh = ec.battery.ah * ec.battery.qty;
            batteryChemistry = ec.battery.chemistry ?? null;
          }
          if (ec.panels) {
            panelWatts = ec.panels.watts * ec.panels.qty;
            panelQty = ec.panels.qty;
            panelVoc = ec.panels.voc ?? null;
            panelVmp = ec.panels.vmp ?? null;
          }
          if (ec.mppt) mpptMaxA = ec.mppt.maxChargeA;
          if (ec.inverter) inverterWatts = ec.inverter.watts;
          if (ec.dcdc) dcdcOutputA = ec.dcdc.outputA;
        }
      }
    } catch { /* ignore */ }

    // Get load data
    let totalDcWh = 0;
    let totalAcWh = 0;
    let peakAcW = 0;
    try {
      const profiles = loadAllLoadProfiles();
      const profile = profiles.find((p) => p.setupId === setup.id);
      if (profile) {
        totalDcWh = profile.dcLoads
          .filter((l) => l.enabled)
          .reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
        totalAcWh = profile.acLoads
          .filter((l) => l.enabled)
          .reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
        peakAcW = profile.acLoads
          .filter((l) => l.enabled)
          .reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0);
      }
    } catch { /* ignore */ }

    const voltageNum = setup.voltage_num ?? 12;

    return {
      voltage: voltageNum,
      batteryAh,
      batteryChemistry,
      panelWatts,
      panelQty,
      panelVoc,
      panelVmp,
      mpptMaxA,
      inverterWatts,
      dcdcOutputA,
      totalDcWh,
      totalAcWh,
      peakAcW,
      systemType: setup.system_type,
      locationName: setup.location_name,
      avgSunHours: null, // would need location profile lookup
    };
  }, [setup.id, setup.voltage_num, setup.system_type, setup.location_name]);
}