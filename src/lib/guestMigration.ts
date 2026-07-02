/**
 * guestMigration.ts
 *
 * Seamlessly migrates guest session data (explored builds, toggled loads,
 * changed locations, stage preferences) into a real user build on sign-up.
 *
 * This is the critical bridge between "guest play" and "logged-in user."
 * Zero friction. Everything carries over.
 */

import type { GuestBuild, GuestBuildLoad } from "@/mocks/guestBuilds";
import {
  type OffGridSystem,
  type LocationProfile,
  type LoadProfile,
  generateId,
  upsertSystem,
  upsertLocationProfile,
  setActiveSystemId,
} from "@/lib/systemData";
import { type SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { supabase } from "@/lib/supabase";

import { safeJsonParse } from "@/lib/storageSchemas";
import { GuestBuildCacheSchema, GuestEditsMapSchema, LoadProfilesV2ArraySchema } from "@/lib/storageSchemas";

const GUEST_EDITS_KEY = "offgrid_guest_edits";
const GUEST_LAST_BUILD_KEY = "offgrid_guest_last_build";

export interface MigratedBuild {
  system: OffGridSystem;
  location: LocationProfile;
  loadProfile: SavedLoadProfile;
}

export function hasGuestData(): boolean {
  try {
    const edits = localStorage.getItem(GUEST_EDITS_KEY);
    const lastBuild = localStorage.getItem(GUEST_LAST_BUILD_KEY);
    return !!(edits || lastBuild);
  } catch { return false; }
}

export function getLastGuestBuild(): { buildId: string; buildName: string } | null {
  const raw = localStorage.getItem(GUEST_LAST_BUILD_KEY);
  return safeJsonParse(raw, GuestBuildCacheSchema, null);
}

export function setLastGuestBuild(buildId: string, buildName: string): void {
  try {
    localStorage.setItem(GUEST_LAST_BUILD_KEY, JSON.stringify({ buildId, buildName }));
  } catch { /* ignore */ }
}

export function getGuestEdits(buildId: string): {
  dcLoads: GuestBuildLoad[];
  acLoads: GuestBuildLoad[];
  locationName: string;
  lastStage: string;
} | null {
  const raw = localStorage.getItem(GUEST_EDITS_KEY);
  if (!raw) return null;
  const all = safeJsonParse(raw, GuestEditsMapSchema, {});
  return all[buildId] ?? null;
}

export function migrateGuestBuildToUser(
  build: GuestBuild,
  userId: string
): MigratedBuild {
  const now = new Date().toISOString();
  const systemId = generateId("sys");
  const locId = generateId("loc");
  const loadProfileId = generateId("lp");

  const edits = getGuestEdits(build.id);
  const dcLoads = edits?.dcLoads ?? build.loads.dc;
  const acLoads = edits?.acLoads ?? build.loads.ac;
  const locationName = edits?.locationName ?? build.location.locationName;

  const system: OffGridSystem = {
    id: systemId,
    name: `${build.builderName}'s ${build.type}`,
    type: build.type,
    color: build.type === "van" ? "#f97316" : build.type === "rv" ? "#eab308" : build.type === "cabin" ? "#22c55e" : build.type === "marine" ? "#38bdf8" : build.type === "shed" ? "#a78bfa" : "#dc2626",
    voltage: build.voltage,
    powerMode: "ac-dc",
    vehicleMake: build.vehicle?.make ?? null,
    vehicleModel: build.vehicle?.model ?? null,
    vehicleYear: build.vehicle?.year ?? null,
    vehicleColor: null,
    alternator: build.alternator,
    existingComponents: build.components,
    locationProfileIds: [locId],
    activeLocationProfileId: locId,
    photoUrl: null,
    sortOrder: 0,
    buildStatus: "built",
    primaryUse: build.primaryUse,
    locationHint: null,
    autonomyDays: build.autonomyDays ?? 2,
    createdAt: now,
    updatedAt: now,
  };

  const location: LocationProfile = {
    id: locId,
    systemId,
    name: build.location.name,
    locationName,
    lat: build.location.lat,
    lon: build.location.lon,
    country: build.location.country,
    selectedSeasons: ["summer", "autumn", "winter", "spring"],
    avgSunHours: build.location.avgSunHours,
    tilt: 15,
    roofDirection: 0,
    shadeRisk: "medium",
    selectedMount: "roof_fixed",
    selectedCharging: build.components.panels ? ["solar"] : [],
    installationZones: [],
    autonomyDays: build.autonomyDays,
    createdAt: now,
    updatedAt: now,
  };

  const loadProfile: SavedLoadProfile = {
    id: loadProfileId,
    setupId: systemId,
    name: "Default Load Profile",
    dcLoads: dcLoads.map((l) => ({
      id: l.id,
      label: l.label,
      watts: l.watts,
      hoursPerDay: l.hoursPerDay,
      qty: l.qty,
      enabled: l.enabled,
      loadCycle: null,
      notes: null,
    })),
    acLoads: acLoads.map((l) => ({
      id: l.id,
      label: l.label,
      watts: l.watts,
      hoursPerDay: l.hoursPerDay,
      qty: l.qty,
      enabled: l.enabled,
      peakWatts: l.peakWatts ?? l.watts,
      loadCycle: null,
      notes: null,
    })),
    createdAt: now,
    updatedAt: now,
  };

  upsertSystem(system);
  setActiveSystemId(systemId);
  upsertLocationProfile(location);

  // Save load profile to localStorage (legacy)
  try {
    const all = safeJsonParse(localStorage.getItem("offgrid_load_profiles_v2"), LoadProfilesV2ArraySchema, []);
    all.push(loadProfile as unknown as typeof all[0]);
    localStorage.setItem("offgrid_load_profiles_v2", JSON.stringify(all));
  } catch { /* ignore */ }

  // Also sync load profile to Supabase (new canonical source)
  supabase.from("load_profiles").insert({
    user_id: userId,
    system_id: systemId,
    dc_loads: loadProfile.dcLoads,
    ac_loads: loadProfile.acLoads,
  }).then(({ error }) => {
    if (error) console.warn("Guest migration: failed to sync load profile to Supabase:", error.message);
  }).catch(() => {});

  try {
    const editsRaw = localStorage.getItem(GUEST_EDITS_KEY);
    if (editsRaw) {
      const all = safeJsonParse(editsRaw, GuestEditsMapSchema, {});
      delete all[build.id];
      localStorage.setItem(GUEST_EDITS_KEY, JSON.stringify(all));
    }
    localStorage.removeItem(GUEST_LAST_BUILD_KEY);
  } catch { /* ignore */ }

  return { system, location, loadProfile };
}

export function getMigrationWelcomeMessage(build: GuestBuild): string {
  const edits = getGuestEdits(build.id);
  const enabledCount = (edits?.dcLoads ?? build.loads.dc).filter((l) => l.enabled).length +
    (edits?.acLoads ?? build.loads.ac).filter((l) => l.enabled).length;
  const totalCount = build.loads.dc.length + build.loads.ac.length;

  if (edits?.locationName && edits.locationName !== build.location.locationName) {
    return `Welcome back! We saved your rig with ${enabledCount} of ${totalCount} loads enabled, and your custom location (${edits.locationName}). Ready to make it yours?`;
  }

  if (enabledCount !== totalCount) {
    return `Welcome back! We saved your rig with ${enabledCount} of ${totalCount} loads enabled. You can always adjust these later.`;
  }

  return `Welcome! We've set up your rig based on ${build.builderName}'s ${build.type}. You can customise everything \u2014 vehicle, loads, location, components.`;
}