/**
 * useBuildLog — DEPRECATED barrel file
 * Re-exports from useRigLog for backwards compatibility.
 * All new code should import from @/hooks/useRigLog instead.
 */
export {
  useRigLog as useBuildLog,
  type RigLogEntry as BuildLogEntry,
} from "@/hooks/useRigLog";