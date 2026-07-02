/**
 * useActiveSetup — DEPRECATED
 * Re-exports from useActiveRig for backwards compatibility.
 * All new code should import from @/hooks/useActiveRig instead.
 *
 * NOTE: useActiveSetup previously returned a lightweight ActiveSetupInfo object
 * (id, name, system_type, voltage_num, etc.) from a localStorage cache.
 * Consumers that used those fields now get them from activeRig directly.
 */

import { useActiveRig } from "@/hooks/useActiveRig";
import type { ActiveSetupInfo, PlanningDestination } from "@/hooks/useActiveRig";

export type { ActiveSetupInfo, PlanningDestination };
export { notifySetupSaved, notifyRigSaved } from "@/hooks/useActiveRig";

/**
 * useActiveSetup — returns an ActiveSetupInfo-shaped object from the unified useActiveRig hook.
 * This preserves the old API so existing consumers don't break.
 */
export function useActiveSetup(): ActiveSetupInfo {
  const { activeRig, loading } = useActiveRig();

  if (!activeRig) {
    return {
      id: null,
      name: null,
      system_type: null,
      system_label: null,
      voltage_num: null,
      location_country: null,
      location_name: null,
      planning_destination: null,
      ready: !loading,
    };
  }

  return {
    id: activeRig.id,
    name: activeRig.name ?? null,
    system_type: activeRig.type ?? null,
    system_label: activeRig.type ?? null,
    voltage_num: activeRig.voltage ?? null,
    location_country: null, // not on OffGridSystem directly
    location_name: activeRig.locationHint ?? null,
    planning_destination: null,
    ready: !loading,
  };
}