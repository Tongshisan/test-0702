/**
 * wattSnapshot.ts — DEPRECATED (Phase 3 cleanup)
 *
 * The build-rig-snapshot edge function and rig_snapshots table have been removed.
 * Watt now receives context directly from the frontend via buildWattRigContext().
 *
 * refreshSnapshot / refreshSnapshotAndNotify are kept as no-ops to avoid breaking imports.
 */

export function refreshSnapshot(_systemId?: string | null, _force?: boolean): void {
  // No-op: context is now built client-side via buildWattRigContext()
}

export function refreshSnapshotAndNotify(systemId?: string | null): void {
  // Still dispatch the event for any in-page listeners that need it
  if (systemId) {
    window.dispatchEvent(
      new CustomEvent("offgrid:rig-updated", { detail: { systemId } })
    );
  }
}