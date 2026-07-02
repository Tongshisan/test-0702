/**
 * useBuildPhotos — DEPRECATED barrel file
 * Re-exports from useRigPhotos for backwards compatibility.
 * All new code should import from @/hooks/useRigPhotos instead.
 */
export {
  useRigPhotos as useBuildPhotos,
  type RigPhoto as BuildPhoto,
} from "@/hooks/useRigPhotos";