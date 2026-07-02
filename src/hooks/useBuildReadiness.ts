/**
 * useBuildReadiness — DEPRECATED barrel file
 * Re-exports from useRigReadiness for backwards compatibility.
 * All new code should import from @/hooks/useRigReadiness instead.
 */
export {
  useRigReadiness as useBuildReadiness,
  type RigReadinessResult as BuildReadinessResult,
} from "@/hooks/useRigReadiness";