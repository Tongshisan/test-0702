/**
 * useWattCompanion — Hook to register WattCompanionSidebar as the
 * contextual right sidebar for tool pages.
 *
 * Drop this into any page that previously manually mounted
 * <WattCompanionSidebar> and it will automatically wire up via the
 * GlobalLayoutContext.
 */

import { useMemo } from "react";
import WattCompanionSidebar, { type CompanionPersona } from "@/components/feature/WattCompanionSidebar";
import { useRightSidebar } from "@/contexts/GlobalLayoutContext";
import type { OffGridSystem } from "@/lib/systemData";

export type { CompanionPersona };

interface UseWattCompanionOptions {
  page: "loads" | "component-wizard" | "trip-planner" | "cable-checker" | "dashboard";
  system?: OffGridSystem | null;
  extraContext?: Record<string, unknown>;
  enabled?: boolean;
}

/**
 * Registers the WattCompanionSidebar for the current page via the global
 * right-sidebar slot. The sidebar is removed on page unmount automatically.
 *
 * The JSX is memoized by system id (not full object reference) to prevent
 * infinite render loops caused by useRightSidebar's useEffect detecting
 * a fresh JSX reference on every render.
 */
export function useWattCompanion({ page, system, extraContext, enabled = true }: UseWattCompanionOptions) {
  const sidebarContent = useMemo(
    () =>
      enabled ? (
        <WattCompanionSidebar
          page={page}
          system={system}
          extraContext={extraContext}
        />
      ) : null,
    [page, system?.id, enabled, extraContext],
  );

  useRightSidebar(sidebarContent);
}