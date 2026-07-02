/**
 * useBuildContext — DEPRECATED barrel file
 * Re-exports from useRigContext for backwards compatibility.
 * All new code should import from @/hooks/useRigContext instead.
 */
export {
  useRigContext as useBuildContext,
  type RigContext as BuildContext,
  type RigComponent as BuildComponent,
} from "@/hooks/useRigContext";