/**
 * useNearbyBuilders — DEPRECATED barrel file
 * Re-exports from useNearbyRigOwners for backwards compatibility.
 * All new code should import from @/hooks/useNearbyRigOwners instead.
 */
export {
  useNearbyRigOwners as useNearbyBuilders,
  type NearbyRigOwner as NearbyBuilder,
} from "@/hooks/useNearbyRigOwners";