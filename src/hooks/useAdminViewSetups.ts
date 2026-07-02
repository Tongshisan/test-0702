/**
 * useAdminViewSetups
 *
 * When an admin is in "View As" mode, this hook fetches the viewed user's
 * saved_systems, location_profiles, and load_profiles from Supabase and returns
 * them in the same shape as the local-storage data structures used by Setup,
 * Loads, and Wizard.
 *
 * When NOT in View As mode it returns null for everything so the pages fall
 * back to their normal localStorage reads.
 */

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAdminView } from "@/contexts/AdminViewContext";
import { SavedSetup, SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import {
  normalizeSavedSetup,
  normalizeLoadProfile,
} from "@/lib/loadsSchema";
import {
  normalizeLocationProfile,
} from "@/lib/systemSchema";

export interface AdminViewSetupsResult {
  /** null = not in view-as mode; use localStorage as normal */
  setups: SavedSetup[] | null;
  /** Load profiles from load_profiles table */
  loadProfiles: SavedLoadProfile[] | null;
  loading: boolean;
  error: string | null;
}

export function useAdminViewSetups(): AdminViewSetupsResult {
  const { isViewingAs, viewedUser } = useAdminView();
  const [setups, setSetups] = useState<SavedSetup[] | null>(null);
  const [loadProfiles, setLoadProfiles] = useState<SavedLoadProfile[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isViewingAs || !viewedUser) {
      setSetups(null);
      setLoadProfiles(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const fetchData = async () => {
      try {
        // ── Fetch systems + location_profiles in parallel ─────────────────
        const [setupRes, locRes] = await Promise.all([
          supabase
            .from("saved_systems")
            .select("*")
            .eq("user_id", viewedUser.id)
            .is("deleted_at", null)
            .order("created_at", { ascending: true }),
          supabase
            .from("location_profiles")
            .select("*")
            .eq("user_id", viewedUser.id)
            .order("created_at", { ascending: true }),
        ]);

        if (setupRes.error) throw new Error(setupRes.error.message);
        if (cancelled) return;

        const setupRows = setupRes.data ?? [];
        const locRows = locRes.data ?? [];

        // ── Map each system, enriching with its active LocationProfile ────
        const fetchedSetups: SavedSetup[] = setupRows.map((r) => {
          // Find location profiles for this system
          const systemLocProfiles = locRows.filter((lp) => lp.system_id === r.id);
          // Use active_location_profile_id if set, otherwise first profile
          const activeLoc =
            systemLocProfiles.find((lp) => lp.id === r.active_location_profile_id) ??
            systemLocProfiles[0] ??
            null;

          return normalizeSavedSetup({
            id: r.id,
            name: r.name,
            setupType: r.system_type,
            setupLabel: r.system_label ?? r.system_type,
            setupColor: r.system_color ?? "#f97316",
            voltage: r.voltage_num ?? parseInt((r.voltage ?? "12V").replace("V", ""), 10),
            selectedSeasons: activeLoc?.selected_seasons ?? r.selected_seasons ?? [],
            avgSunHours: activeLoc?.avg_sun_hours ?? r.avg_sun_hours ?? null,
            locationName: activeLoc?.location_name ?? r.location_name ?? "",
            locationLat: activeLoc?.lat ?? r.location_lat ?? null,
            locationLon: activeLoc?.lon ?? r.location_lon ?? null,
            locationCountry: activeLoc?.country ?? r.location_country ?? null,
            autonomyDays: activeLoc?.autonomy_days ?? r.autonomy_days ?? undefined,
            selectedCharging: activeLoc?.selected_charging ?? r.selected_charging ?? [],
            selectedMount: activeLoc?.selected_mount ?? r.mount_type ?? undefined,
            tilt: activeLoc?.tilt ?? r.tilt_angle ?? undefined,
            roofDirection: activeLoc?.roof_direction ?? r.roof_direction ?? undefined,
            shadeRisk: activeLoc?.shade_risk ?? r.shade_risk ?? undefined,
            powerMode: r.power_mode ?? "ac-dc",
            savedAt: r.updated_at ?? r.created_at ?? new Date().toISOString(),
          });
        });

        setSetups(fetchedSetups);

        // ── Fetch load profiles from load_profiles table ──────────────────
        if (fetchedSetups.length > 0) {
          const { data: profileRows, error: profileErr } = await supabase
            .from("load_profiles")
            .select("id, system_id, name, dc_loads, ac_loads, updated_at, created_at")
            .eq("user_id", viewedUser.id)
            .order("created_at", { ascending: true });

          if (profileErr) throw new Error(profileErr.message);
          if (cancelled) return;

          const profiles: SavedLoadProfile[] = (profileRows ?? []).map((r) =>
            normalizeLoadProfile(r)
          );
          setLoadProfiles(profiles);
        } else {
          setLoadProfiles([]);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load user data");
        setSetups([]);
        setLoadProfiles([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchData();
    return () => { cancelled = true; };
  }, [isViewingAs, viewedUser]);

  return { setups, loadProfiles, loading, error };
}
