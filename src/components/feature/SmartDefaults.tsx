import { useEffect, useCallback, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useRigContext } from "@/hooks/useRigContext";
import { safeParseJson } from "@/lib/safeStorage";
import { normaliseJsonbArray } from "@/lib/normaliseSupabase";

/**
 * SmartDefaults — silently pre-fills forms and inputs based on build context.
 * This is an invisible component that runs in the background.
 */
export default function SmartDefaults() {
  const { user } = useAuth();
  const location = useLocation();
  const rigContext = useRigContext();

  const applyDefaults = useCallback(async () => {
    if (!user || !rigContext.ready) return;

    const path = location.pathname;

    // ── Trip Planner: pre-fill last destination ──
    if (path === "/trip-planner" || path === "/trip-mode") {
      const { data: lastTrip } = await supabase
        .from("trips")
        .select("destination_name, destination_lat, destination_lon")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastTrip) {
        // Store in session for trip components to read
        sessionStorage.setItem("smart_default_destination", JSON.stringify({
          name: lastTrip.destination_name,
          lat: lastTrip.destination_lat,
          lon: lastTrip.destination_lon,
        }));
      }
    }

    // ── Cable Checker: pre-fill system voltage ──
    if (path === "/cable-checker") {
      if (rigContext.systemVoltage) {
        sessionStorage.setItem("smart_default_voltage", rigContext.systemVoltage);
      }
    }

    // ── Component Wizard: pre-fill voltage + setup type ──
    if (path === "/components") {
      const defaults: Record<string, string> = {};
      if (rigContext.systemVoltage) defaults.voltage = rigContext.systemVoltage;
      if (rigContext.rigType) defaults.setupType = rigContext.rigType;
      if (Object.keys(defaults).length > 0) {
        sessionStorage.setItem("smart_default_wizard", JSON.stringify(defaults));
      }
    }

    // ── Learn Hub: suggest next module ──
    if (path === "/learn-hub") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("learn_progress")
        .eq("id", user.id)
        .maybeSingle();

      // normaliseJsonbArray safely handles string[], null, stringified JSON, and wrong types
      const progress = normaliseJsonbArray<string>((profile as Record<string, unknown> | null)?.learn_progress);
      const allModules = ["electrical-basics", "solar-panels", "battery-banks", "mppt-charge-controllers", "inverters", "cable-sizing", "system-design"];
      const nextModule = allModules.find((m) => !progress.includes(m));
      if (nextModule) {
        sessionStorage.setItem("smart_default_next_module", nextModule);
      }
    }

    // ── Loads: pre-fill from active load_profiles ──
    if (path === "/rigs") {
      const { data: setupLoads } = await supabase
        .from("load_profiles")
        .select("dc_loads, ac_loads")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (setupLoads) {
        // Use normaliser for both JSONB arrays to prevent crashes on unexpected shapes
        const dc = normaliseJsonbArray((setupLoads as Record<string, unknown>).dc_loads);
        const ac = normaliseJsonbArray((setupLoads as Record<string, unknown>).ac_loads);
        const allLoads = [...dc, ...ac];
        sessionStorage.setItem("smart_default_loads", JSON.stringify(allLoads));
      }
    }
  }, [user, rigContext, location.pathname]);

  useEffect(() => {
    applyDefaults();
  }, [applyDefaults]);

  return null; // Invisible component
}

// ── Hook for components to read smart defaults ──
export function useSmartDefault<T>(key: string): T | null {
  const [value, setValue] = useState<T | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem(`smart_default_${key}`);
    if (raw) {
      try {
        setValue(safeParseJson(raw, null) as T);
      } catch {
        setValue(raw as unknown as T);
      }
    }
  }, [key]);

  return value;
}

