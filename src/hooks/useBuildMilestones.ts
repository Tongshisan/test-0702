/**
 * useBuildMilestones — DEPRECATED barrel file
 * Re-exports from useRigMilestones for backwards compatibility.
 * All new code should import from @/hooks/useRigMilestones instead.
 */
export {
  useRigMilestones as useBuildMilestones,
  markMilestoneComplete,
  type RigMilestone as BuildMilestone,
  type MilestoneState,
} from "@/hooks/useRigMilestones";