import { useState, useEffect, useCallback } from "react";
import type { LoadPreset, LoadType } from "@/pages/rig-hub/loads/data";
import { DC_LOAD_PRESETS, AC_LOAD_PRESETS } from "@/pages/rig-hub/loads/data";
import { supabase } from "@/lib/supabase";

export interface SeasonalDefault {
  times_per_day: number;
  hours_per_use: number;
}

/** Extended LoadPreset with seasonal defaults from DB */
export interface AppliancePreset extends LoadPreset {
  seasonalDefaults?: Partial<Record<"summer" | "autumn" | "winter" | "spring", SeasonalDefault>>;
  groupingName?: string;
  timesPer?: "day" | "week" | "season";
}

interface UseAppliancesOptions {
  type: LoadType;
  rigType: string;
  enabled?: boolean;
}

interface UseAppliancesResult {
  presets: AppliancePreset[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Compute effective hoursPerDay from seasonal_defaults for a given season.
 * Falls back to the preset's hoursPerDay if no seasonal data.
 * Handles times_per: "week" by dividing total weekly hours by 7.
 */
export function getEffectiveHoursForSeason(
  preset: AppliancePreset,
  season: "summer" | "autumn" | "winter" | "spring",
): number {
  const sd = preset.seasonalDefaults?.[season];
  if (!sd) return preset.hoursPerDay;
  const { times_per_day, hours_per_use } = sd;
  const totalUnscaled = times_per_day * hours_per_use;
  // Weekly appliances: divide by 7 to get daily average
  const dailyHours = preset.timesPer === "week" ? totalUnscaled / 7 : totalUnscaled;
  // Cap at 24h, minimum 0
  return Math.min(24, Math.max(0, dailyHours));
}

/**
 * Fetch appliances from the edge function and merge with local TypeScript presets.
 * Database appliances replace local ones for the same ID (enabling live updates),
 * while generic presets that aren't in the database are preserved.
 */
export function useAppliances({
  type,
  rigType,
  enabled = true,
}: UseAppliancesOptions): UseAppliancesResult {
  const [presets, setPresets] = useState<AppliancePreset[]>(
    type === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAppliances = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      const url = new URL(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/get-appliances-by-region`
      );
      url.searchParams.set("rig_type", rigType);
      url.searchParams.set("type", type);
      url.searchParams.set("limit", "500");

      const res = await fetch(url.toString(), {
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
      });

      if (!res.ok) {
        throw new Error(`Edge function returned HTTP ${res.status}`);
      }

      const json = await res.json();
      const dbAppliances: AppliancePreset[] = (json.appliances ?? []).map(
        (a: Record<string, unknown>) => {
          const preset: AppliancePreset = {
            id: String(a.id ?? ""),
            label: String(a.label ?? ""),
            icon: String(a.icon ?? "ri-plug-line"),
            watts: Number(a.watts ?? 0),
            continuousWatts:
              a.continuousWatts != null
                ? Number(a.continuousWatts)
                : undefined,
            peakWatts:
              a.peakWatts != null ? Number(a.peakWatts) : undefined,
            loadCycle:
              a.loadCycle != null ? Number(a.loadCycle) : undefined,
            hoursPerDay: Number(a.hoursPerDay ?? 1),
            qty: Number(a.qty ?? 1),
            category: String(a.category ?? "Other"),
            type: (a.type as LoadType) ?? type,
            setupTypes: Array.isArray(a.setupTypes)
              ? (a.setupTypes as string[])
              : [],
            seasons: Array.isArray(a.seasons)
              ? (a.seasons as string[])
              : undefined,
            notes:
              a.notes != null ? String(a.notes) : undefined,
            priority:
              a.priority === "critical" ||
              a.priority === "flexible" ||
              a.priority === "opportunistic"
                ? a.priority
                : "flexible",
            usageMode:
              a.usageMode === "continuous" ||
              a.usageMode === "cyclic"
                ? a.usageMode
                : "continuous",
            cycleCount:
              a.cycleCount != null ? Number(a.cycleCount) : undefined,
            cycleDurationMinutes:
              a.cycleDurationMinutes != null
                ? Number(a.cycleDurationMinutes)
                : undefined,
            concurrentGroup:
              a.concurrentGroup != null
                ? (a.concurrentGroup as LoadPreset["concurrentGroup"])
                : undefined,
            fuelModes: Array.isArray(a.fuelModes)
              ? (a.fuelModes as LoadPreset["fuelModes"])
              : undefined,
            defaultFuelIndex:
              a.defaultFuelIndex != null
                ? Number(a.defaultFuelIndex)
                : undefined,
            brand: a.brand != null ? String(a.brand) : undefined,
            model: a.model != null ? String(a.model) : undefined,
            // New fields
            seasonalDefaults:
              a.seasonalDefaults != null
                ? (a.seasonalDefaults as AppliancePreset["seasonalDefaults"])
                : undefined,
            groupingName:
              a.groupingName != null ? String(a.groupingName) : undefined,
            timesPer:
              a.timesPer === "day" || a.timesPer === "week" || a.timesPer === "season"
                ? a.timesPer
                : "day",
          };
          return preset;
        }
      );

      // Merge strategy: DB appliances override local ones with same ID.
      // Generic presets not in DB are preserved as fallback.
      const basePresets = type === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS;
      const dbIds = new Set(dbAppliances.map((p) => p.id));
      const merged: AppliancePreset[] = [
        ...basePresets.filter((p) => !dbIds.has(p.id)),
        ...dbAppliances,
      ];

      // Sort by category, then label
      merged.sort((a, b) => {
        if (a.category !== b.category)
          return a.category.localeCompare(b.category);
        return a.label.localeCompare(b.label);
      });

      setPresets(merged);
    } catch (err) {
      console.error("Failed to fetch appliances:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load appliances"
      );
      // Keep existing presets on error
    } finally {
      setLoading(false);
    }
  }, [type, rigType, enabled]);

  useEffect(() => {
    fetchAppliances();
  }, [fetchAppliances]);

  return { presets, loading, error, refetch: fetchAppliances };
}