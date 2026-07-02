/**
 * useRigHealthScore — Calculate rig health score from system data
 *
 * Scoring breakdown:
 * - Rig type + name: 10%
 * - Location: 10%
 * - Voltage confirmed: 10%
 * - Power intent: 10%
 * - Battery specs: 15%
 * - Solar panels: 15%
 * - Loads entered: 15%
 * - Charge controller: 10%
 * - Panel tilt / shade: 5%
 */

import { useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { getEffectiveComponents } from "@/lib/componentsBridge";

export interface HealthScoreItem {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  isComplete: boolean;
  unlocks: string;
}

export interface RigHealthScore {
  total: number;
  grade: string;
  color: string;
  label: string;
  items: HealthScoreItem[];
  nextBestAction: { label: string; action: string; pointsGain: number } | null;
}

/** Count verified defaults for the bonus score */
function countVerifiedDefaults(system: OffGridSystem | null): { verified: number; total: number } {
  if (!system) return { verified: 0, total: 0 };
  const cast = system as Record<string, unknown>;
  // Support both snake_case (direct from Supabase row) and camelCase (normalized)
  const vd = (
    cast.verified_defaults ?? cast.verifiedDefaults
  ) as Record<string, boolean> | null ?? {};
  const ai = (cast.atomicInventory ?? cast.atomic_inventory) as { solarArrays?: Array<{ id: string }> } | null;
  const arrays = ai?.solarArrays ?? [];

  // Items that need verification
  const items: string[] = [
    ...(arrays.map((a) => `solar_array_${a.id}`)),
    "location",
  ];

  const total = items.length;
  if (total === 0) return { verified: 0, total: 0 };
  const verified = items.filter((id) => vd[id] === true).length;
  return { verified, total };
}

export function calculateRigHealthScore(
  system: OffGridSystem | null,
  locationProfiles: LocationProfile[],
  hasLoads: boolean,
  dailyLoadWh?: number,
): RigHealthScore {
  if (!system) {
    return {
      total: 0,
      grade: "D",
      color: "var(--color-danger)",
      label: "No rig",
      items: [],
      nextBestAction: { label: "Create your rig", action: "/wizard", pointsGain: 40 },
    };
  }

  const ec = getEffectiveComponents(system);
  const hasLocation = locationProfiles.some((p) => p.systemId === system.id);
  const activeLoc = locationProfiles.find((p) => p.id === system.activeLocationProfileId);

  // Granular loads score based on dailyLoadWh
  let loadsPoints = 0;
  if (hasLoads && dailyLoadWh != null) {
    if (dailyLoadWh >= 1000) loadsPoints = 15;
    else if (dailyLoadWh >= 200) loadsPoints = 10;
    else loadsPoints = 5;
  } else if (hasLoads) {
    loadsPoints = 10; // fallback when dailyLoadWh not provided
  }

  const items: HealthScoreItem[] = [
    {
      id: "identity",
      label: "Rig identity",
      points: system.name && system.type ? 10 : 0,
      maxPoints: 10,
      isComplete: !!(system.name && system.type),
      unlocks: "Personalised dashboard, Watt context",
    },
    {
      id: "location",
      label: "Location set",
      points: hasLocation ? 10 : 0,
      maxPoints: 10,
      isComplete: hasLocation,
      unlocks: "Solar forecasts, regional pricing",
    },
    {
      id: "voltage",
      label: "Voltage confirmed",
      points: system.voltage ? 10 : 0,
      maxPoints: 10,
      isComplete: !!system.voltage,
      unlocks: "All calculations, compatibility checks",
    },
    {
      id: "power_mode",
      label: "Power intent",
      points: system.powerMode ? 10 : 0,
      maxPoints: 10,
      isComplete: !!system.powerMode,
      unlocks: "Load pre-population, inverter recommendation",
    },
    {
      id: "battery",
      label: "Battery specs",
      points: ec.battery ? 15 : 0,
      maxPoints: 15,
      isComplete: !!ec.battery,
      unlocks: "Autonomy calculation, health monitoring",
    },
    {
      id: "solar",
      label: "Solar panels",
      points: ec.panels ? 15 : 0,
      maxPoints: 15,
      isComplete: !!ec.panels,
      unlocks: "Generation estimates, trip viability",
    },
    {
      id: "loads",
      label: "Loads entered",
      points: loadsPoints,
      maxPoints: 15,
      isComplete: hasLoads && (dailyLoadWh == null || dailyLoadWh >= 200),
      unlocks: "Energy balance, daily forecasts",
    },
    {
      id: "mppt",
      label: "Charge controller",
      points: ec.mppt ? 10 : 0,
      maxPoints: 10,
      isComplete: !!ec.mppt,
      unlocks: "Efficiency analysis, compatibility",
    },
    {
      id: "tilt_shade",
      label: "Panel positioning",
      points: activeLoc && (activeLoc.tilt !== 15 || activeLoc.shadeRisk !== "medium") ? 5 : 0,
      maxPoints: 5,
      isComplete: !!(activeLoc && (activeLoc.tilt !== 15 || activeLoc.shadeRisk !== "medium")),
      unlocks: "Precise solar estimates",
    },
    (() => {
      const { verified, total } = countVerifiedDefaults(system);
      const allVerified = total === 0 || verified === total;
      return {
        id: "verified_defaults",
        label: "Verified defaults",
        points: allVerified ? 5 : 0,
        maxPoints: 5,
        isComplete: allVerified,
        unlocks: "Accurate forecasts from real tilt, soiling & location data",
      };
    })(),
  ];

  const total = items.reduce((s, i) => s + i.points, 0);

  let grade: string;
  let color: string;
  let label: string;

  if (total >= 86) { grade = "A+"; color = "var(--color-success)"; label = "Fully loaded"; }
  else if (total >= 61) { grade = "A"; color = "var(--color-success)"; label = "Looking good"; }
  else if (total >= 31) { grade = "B"; color = "var(--color-warning)"; label = "Building out"; }
  else if (total >= 11) { grade = "C"; color = "var(--color-warning)"; label = "Getting started"; }
  else { grade = "D"; color = "var(--color-danger)"; label = "Just begun"; }

  // Find next best action
  const incomplete = items.filter((i) => !i.isComplete);
  const nextBest = incomplete.length > 0
    ? {
        label: `Add ${incomplete[0].label.toLowerCase()}`,
        action: incomplete[0].id === "loads" ? "/rigs" : `/rigs?tab=${incomplete[0].id}`,
        pointsGain: incomplete[0].maxPoints,
      }
    : null;

  return { total, grade, color, label, items, nextBestAction: nextBest };
}

export function useRigHealthScore(
  system: OffGridSystem | null,
  locationProfiles: LocationProfile[],
  hasLoads: boolean,
  dailyLoadWh?: number,
): RigHealthScore {
  return useMemo(
    () => calculateRigHealthScore(system, locationProfiles, hasLoads, dailyLoadWh),
    [system, locationProfiles, hasLoads, dailyLoadWh],
  );
}