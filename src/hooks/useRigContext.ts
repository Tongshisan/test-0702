import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useRegion } from "@/hooks/useRegion";

export interface RigComponent {
  id: string;
  category: string;
  brand: string;
  model: string;
  voltage: number | null;
}

export interface RigContext {
  hasSetup: boolean;
  rigId: string | null;
  rigName: string | null;
  rigType: string | null;
  systemVoltage: string | null;
  batteryChemistry: string | null;
  locationCountry: string | null;
  locationName: string | null;
  registrationRegion: string | null; // Where rig is registered (for regulations)
  currentRegion: string | null; // Where user is now
  components: RigComponent[];
  learnProgress: string[];
  ready: boolean;
}

const EMPTY: RigContext = {
  hasSetup: false,
  rigId: null,
  rigName: null,
  rigType: null,
  systemVoltage: null,
  batteryChemistry: null,
  locationCountry: null,
  locationName: null,
  registrationRegion: null,
  currentRegion: null,
  components: [],
  learnProgress: [],
  ready: false,
};

/**
 * useRigContext — queries the user's active rig, components, and region
 * to provide a contextual learning experience.
 *
 * Returns rig-aware data for filtering learn content:
 * - systemVoltage: "12V" | "24V" — filters voltage-specific content
 * - batteryChemistry: "LiFePO4" | "AGM" | "Flooded" — filters chemistry-specific content
 * - components: array of {category, brand, model} — surfaces component-specific guides
 * - registrationRegion: country code — filters regulation-specific content
 * - currentRegion: country code — for location-aware banners
 */
export function useRigContext(): RigContext {
  const { user, authReady } = useAuth();
  const region = useRegion();
  const [context, setContext] = useState<RigContext>({ ...EMPTY, ready: false });

  const fetchContext = useCallback(async () => {
    if (!user) {
      setContext({
        ...EMPTY,
        currentRegion: region.regionCode,
        ready: true,
      });
      return;
    }

    try {
      // Fetch active rig
      const { data: rigData } = await supabase
        .from("saved_systems")
        .select("id, name, system_type, voltage, location_country, location_name")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("saved_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Fetch learn progress from profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("learn_progress, unit_preferences")
        .eq("id", user.id)
        .maybeSingle();

      const components: RigComponent[] = [];

      // Extract components from saved_systems existingComponents / atomicInventory
      // This is the canonical source — component_selections table has no user_id
      // and the products FK join may not exist, so we avoid it entirely.
      if (rigData) {
        const { data: sysData } = await supabase
          .from("saved_systems")
          .select("existing_components, atomic_inventory")
          .eq("id", rigData.id)
          .maybeSingle();
        if (sysData) {
          const ec = (sysData as Record<string, unknown>).existing_components as Record<string, unknown> | null;
          const ai = (sysData as Record<string, unknown>).atomic_inventory as Record<string, unknown> | null;
          if (ai && Array.isArray((ai as Record<string, unknown[]>).batteries)) {
            const batteries = (ai as Record<string, unknown[]>).batteries as Array<Record<string, unknown>>;
            batteries.forEach((b, i) => {
              components.push({ id: `ai-bat-${i}`, category: "battery", brand: String(b.brand ?? "Unknown"), model: String(b.model ?? ""), voltage: (b.nominalVoltage as number) ?? null });
            });
          } else if (ec && (ec as Record<string, unknown>).battery) {
            const bat = (ec as Record<string, Record<string, unknown>>).battery;
            components.push({ id: "ec-battery", category: "battery", brand: String(bat.brand ?? "Unknown"), model: String(bat.model ?? ""), voltage: (bat.voltageV as number) ?? null });
          }
          if (ai && Array.isArray((ai as Record<string, unknown[]>).inverters)) {
            const invs = (ai as Record<string, unknown[]>).inverters as Array<Record<string, unknown>>;
            invs.forEach((inv, i) => {
              components.push({ id: `ai-inv-${i}`, category: "inverter", brand: String(inv.brand ?? "Unknown"), model: String(inv.model ?? ""), voltage: null });
            });
          } else if (ec && (ec as Record<string, unknown>).inverter) {
            const inv = (ec as Record<string, Record<string, unknown>>).inverter;
            components.push({ id: "ec-inverter", category: "inverter", brand: String(inv.brand ?? "Unknown"), model: String(inv.model ?? ""), voltage: null });
          }
        }
      }

      // Infer battery chemistry from components
      const batteryComp = components.find((c) => c.category === "battery");
      const batteryChemistry = batteryComp
        ? (batteryComp.model.toLowerCase().includes("lifepo4") || batteryComp.model.toLowerCase().includes("lithium")
            ? "LiFePO4"
            : batteryComp.model.toLowerCase().includes("agm")
              ? "AGM"
              : "Flooded")
        : null;

      const learnProgressRaw = (profileData as { learn_progress?: unknown } | null)?.learn_progress;
      const learnProgress = Array.isArray(learnProgressRaw) ? (learnProgressRaw as string[]) : [];

      // Registration region from rig location, current region from detected location
      const registrationRegion = rigData?.location_country ?? null;
      const currentRegion = region.regionCode;

      setContext({
        hasSetup: !!rigData,
        rigId: rigData?.id ?? null,
        rigName: rigData?.name ?? null,
        rigType: rigData?.system_type ?? null,
        systemVoltage: rigData?.voltage ?? null,
        batteryChemistry,
        locationCountry: rigData?.location_country ?? null,
        locationName: rigData?.location_name ?? null,
        registrationRegion,
        currentRegion,
        components,
        learnProgress,
        ready: true,
      });
    } catch {
      setContext({
        ...EMPTY,
        currentRegion: region.regionCode,
        ready: true,
      });
    }
  }, [user, region.regionCode]);

  useEffect(() => {
    if (!authReady) return;
    fetchContext();
  }, [authReady, fetchContext]);

  return context;
}