/**
 * useLocationProfileBuilder — shared hook for saving location profiles.
 *
 * Used by both LocationCopilotModal (rig hub) and the wizard flow to
 * ensure consistent save logic: upsert profile → update system →
 * insert seasonal_profiles → optionally switch theme.
 */
import { useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { LocationProfile, OffGridSystem } from "@/lib/systemData";
import { upsertLocationProfileAsync, upsertSystemAsync, generateId } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

export interface SaveLocationOptions {
  /** The location profile to save */
  profile: LocationProfile;
  /** The parent system */
  system: OffGridSystem;
  /** Whether to make this the active location */
  makeActive: boolean;
  /** Whether to make this the home base (will unset other home bases) */
  makeHomeBase: boolean;
  /** Existing profiles for this system (to unset home base on others) */
  otherProfiles: LocationProfile[];
  /** Theme palette ID to apply (optional) */
  themePaletteId?: string | null;
  /** Callback to apply the theme palette */
  onApplyTheme?: (paletteId: string) => Promise<void>;
  /** Selected season keys for seasonal_profiles insert */
  selectedSeasons?: string[];
}

export interface SaveLocationResult {
  profile: LocationProfile;
  system: OffGridSystem;
}

export function useLocationProfileBuilder() {
  const { user } = useAuth();

  const saveLocationProfile = useCallback(async (options: SaveLocationOptions): Promise<SaveLocationResult> => {
    const { profile, system, makeActive, makeHomeBase, otherProfiles, themePaletteId, onApplyTheme, selectedSeasons } = options;
    const now = new Date().toISOString();

    // 1. Unset home base on other profiles if needed
    if (makeHomeBase) {
      for (const p of otherProfiles.filter(lp => lp.systemId === system.id && lp.id !== profile.id)) {
        await upsertLocationProfileAsync({ ...p, isHome: false });
      }
    }

    // 2. Upsert the location profile
    const profileWithTheme = themePaletteId
      ? { ...profile, themePaletteId, updatedAt: now }
      : { ...profile, updatedAt: now };

    await upsertLocationProfileAsync(profileWithTheme);

    // 3. Update the system
    const updatedSystem: OffGridSystem = {
      ...system,
      activeLocationProfileId: makeActive ? profile.id : system.activeLocationProfileId,
      updatedAt: now,
    } as OffGridSystem;
    await upsertSystemAsync(updatedSystem);

    // 4. Apply theme if requested
    if (makeActive && themePaletteId && onApplyTheme) {
      await onApplyTheme(themePaletteId);
    }

    // 5. Insert seasonal_profiles rows
    if (selectedSeasons && selectedSeasons.length > 0 && user) {
      for (const s of selectedSeasons) {
        const { data: existing } = await supabase
          .from("seasonal_profiles")
          .select("id")
          .eq("system_id", system.id)
          .eq("season", s)
          .maybeSingle();
        if (!existing?.id) {
          await supabase.from("seasonal_profiles").insert({
            user_id: user.id,
            system_id: system.id,
            season: s,
            label: s,
          });
        }
      }
    }

    return { profile: profileWithTheme, system: updatedSystem };
  }, [user]);

  /** Create a new location profile with defaults */
  const createNewProfile = useCallback((systemId: string, overrides: Partial<LocationProfile> = {}): LocationProfile => {
    const now = new Date().toISOString();
    return {
      id: generateId("loc"),
      systemId,
      name: overrides.name ?? "",
      locationName: overrides.locationName ?? "",
      lat: overrides.lat ?? null,
      lon: overrides.lon ?? null,
      country: overrides.country ?? null,
      selectedSeasons: overrides.selectedSeasons ?? [],
      avgSunHours: overrides.avgSunHours ?? null,
      tilt: overrides.tilt ?? 15,
      roofDirection: overrides.roofDirection ?? 180,
      shadeRisk: overrides.shadeRisk ?? "medium",
      selectedMount: overrides.selectedMount ?? "flat",
      selectedCharging: overrides.selectedCharging ?? [],
      installationZones: overrides.installationZones ?? [],
      autonomyDays: overrides.autonomyDays ?? 2,
      seasonalAutonomy: overrides.seasonalAutonomy ?? undefined,
      isHome: overrides.isHome ?? false,
      themePaletteId: overrides.themePaletteId ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }, []);

  return { saveLocationProfile, createNewProfile };
}