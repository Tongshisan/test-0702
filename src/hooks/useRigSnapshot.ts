/**
 * useRigSnapshot — DEPRECATED (Phase 3 cleanup)
 *
 * The build-rig-snapshot edge function and rig_snapshots table have been removed.
 * Watt now receives rig context directly from the frontend via buildWattRigContext(),
 * which flows through systemContext in the ask-my-system payload.
 *
 * This hook is kept as a no-op to avoid breaking imports.
 */

import { useState, useCallback } from "react";

interface SnapshotStatus {
  isBuilding: boolean;
  lastBuiltAt: string | null;
  error: string | null;
  systemId: string | null;
}

export function useRigSnapshot(systemId: string | null | undefined) {
  const [status] = useState<SnapshotStatus>({
    isBuilding: false,
    lastBuiltAt: null,
    error: null,
    systemId: systemId ?? null,
  });

  const rebuildSnapshot = useCallback(() => {
    // No-op: snapshots are now built client-side via buildWattRigContext()
  }, []);

  return { ...status, rebuildSnapshot };
}