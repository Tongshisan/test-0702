/**
 * useActiveBuild — DEPRECATED barrel file
 * Re-exports from useActiveRig for backwards compatibility.
 * All new code should import from @/hooks/useActiveRig instead.
 */
export {
  useActiveRig as useActiveBuild,
  setActiveRigGlobal as setActiveBuildGlobal,
  broadcastActiveRigChange as broadcastActiveBuildChange,
  notifyRigSaved as notifySetupSaved,
  type ActiveRigState as ActiveBuildState,
  type ActiveRigState,
} from "@/hooks/useActiveRig";