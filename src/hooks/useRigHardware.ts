/**
 * useRigHardware
 *
 * Reads actual hardware configuration from saved_systems.existing_components
 * so load intelligence components can use real data instead of hardcoded defaults.
 */

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { DEV_FORCE_LOGIN, DEV_USER_ID } from "@/lib/devAuth";

export interface RigHardware {
  batteryAh: number | null;
  batteryVoltage: number | null;
  batteryChemistry: string | null;
  solarWatts: number | null;
  inverterWatts: number | null;
  mpptMaxA: number | null;
  dcdcOutputA: number | null;
  hasAlternator: boolean | null;
  alternatorAmps: number | null;
  loading: boolean;
}

const DEFAULT_HARDWARE: RigHardware = {
  batteryAh: null,
  batteryVoltage: null,
  batteryChemistry: null,
  solarWatts: null,
  inverterWatts: null,
  mpptMaxA: null,
  dcdcOutputA: null,
  hasAlternator: null,
  alternatorAmps: null,
  loading: true,
};

export function useRigHardware(systemId: string | null): RigHardware {
  const [hardware, setHardware] = useState<RigHardware>(DEFAULT_HARDWARE);

  useEffect(() => {
    if (!systemId) {
      setHardware((h) => ({ ...h, loading: false }));
      return;
    }

    let cancelled = false;

    const load = async () => {
      const userId = DEV_FORCE_LOGIN
        ? DEV_USER_ID
        : (await supabase.auth.getSession()).data.session?.user?.id;

      if (!userId) {
        if (!cancelled) setHardware((h) => ({ ...h, loading: false }));
        return;
      }

      const { data, error } = await supabase
        .from("saved_systems")
        .select("voltage_num, existing_components, atomic_inventory, alternator")
        .eq("id", systemId)
        .eq("user_id", userId)
        .maybeSingle();

      if (cancelled) return;

      if (error || !data) {
        setHardware((h) => ({ ...h, loading: false }));
        return;
      }

      const ec = (data.existing_components ?? {}) as Record<string, unknown>;
      const ai = data.atomic_inventory as Record<string, unknown[]> | null;

      // Batteries — prefer atomic_inventory, fall back to existing_components
      const aiBatteries = ai?.batteries as Array<Record<string, unknown>> | undefined;
      const battFromAi = aiBatteries && aiBatteries.length > 0 ? aiBatteries[0] : null;
      const battFromEc = ec.battery as Record<string, unknown> | null;

      const batteryAh = battFromAi
        ? (battFromAi.nominalAh as number) * ((battFromAi.qty as number) || 1)
        : battFromEc
        ? (battFromEc.ah as number) * ((battFromEc.qty as number) || 1)
        : null;
      const batteryVoltage = battFromAi
        ? (battFromAi.nominalVoltage as number)
        : battFromEc
        ? (battFromEc.voltageV as number)
        : (data.voltage_num as number) || null;
      const batteryChemistry = battFromAi
        ? (battFromAi.chemistry as string) ?? (battFromAi.dbSnapshot as Record<string, unknown>)?.chemistry as string
        : battFromEc
        ? (battFromEc.chemistry as string)
        : null;

      // Solar panels — prefer atomic_inventory solarArrays
      const aiSolarArrays = ai?.solarArrays as Array<Record<string, unknown>> | undefined;
      const panelsFromEc = ec.panels as Record<string, unknown> | null;
      const solarWatts = aiSolarArrays && aiSolarArrays.length > 0
        ? aiSolarArrays.reduce((sum, arr) => sum + ((arr.wattsPerPanel as number) ?? 0) * ((arr.qty as number) ?? 1), 0)
        : panelsFromEc
        ? (panelsFromEc.watts as number) * ((panelsFromEc.qty as number) || 1)
        : null;

      // Inverter — prefer atomic_inventory inverters
      const aiInverters = ai?.inverters as Array<Record<string, unknown>> | undefined;
      const invFromAi = aiInverters && aiInverters.length > 0 ? aiInverters[0] : null;
      const invFromEc = ec.inverter as Record<string, unknown> | null;
      const inverterWatts = invFromAi
        ? (invFromAi.continuousW as number) ?? (invFromAi.watts as number)
        : invFromEc
        ? (invFromEc.watts as number)
        : null;

      // MPPT — prefer atomic_inventory chargeControllers
      const aiControllers = ai?.chargeControllers as Array<Record<string, unknown>> | undefined;
      const mpptFromAi = aiControllers && aiControllers.length > 0 ? aiControllers[0] : null;
      const mpptFromEc = ec.mppt as Record<string, unknown> | null;
      const mpptMaxA = mpptFromAi
        ? (mpptFromAi.maxChargeA as number)
        : mpptFromEc
        ? (mpptFromEc.maxChargeA as number)
        : null;

      // DC-DC — prefer atomic_inventory dcdcChargers
      const aiDcdcChargers = ai?.dcdcChargers as Array<Record<string, unknown>> | undefined;
      const dcdcFromAi = aiDcdcChargers && aiDcdcChargers.length > 0 ? aiDcdcChargers[0] : null;
      const dcdcFromEc = ec.dcdc as Record<string, unknown> | null;
      const dcdcOutputA = dcdcFromAi
        ? (dcdcFromAi.maxChargeA as number) ?? (dcdcFromAi.outputA as number)
        : dcdcFromEc
        ? (dcdcFromEc.outputA as number)
        : null;

      const alt = (data.alternator ?? null) as Record<string, unknown> | null;

      setHardware({
        batteryAh,
        batteryVoltage,
        batteryChemistry,
        solarWatts,
        inverterWatts,
        mpptMaxA,
        dcdcOutputA,
        hasAlternator: alt ? (alt.hasAlternator as boolean) : null,
        alternatorAmps: alt ? (alt.alternatorAmps as number) : null,
        loading: false,
      });
    };

    load();

    return () => { cancelled = true; };
  }, [systemId]);

  return hardware;
}