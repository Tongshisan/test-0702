/**
 * useRig — Unified hook for all rig/build/system state
 * Consolidates: useActiveRig + useActiveBuild + useActiveSetup
 */
export {
  useActiveRig as useRig,
  useActiveRig,
  useActiveBuild,
  useActiveSetup,
  setActiveRigGlobal,
  setActiveBuildGlobal,
  broadcastActiveRigChange,
  broadcastActiveBuildChange,
  notifyRigSaved,
  notifySetupSaved,
  type ActiveRigState,
  type ActiveSetupInfo,
  type PlanningDestination,
} from "./useActiveRig";