/**
 * rigHub.ts — Re-exports from buildHub.ts for unified terminology.
 * The underlying data is the same; this file provides the new canonical name.
 */
export {
  MOCK_BUILD_HUB as MOCK_RIG_HUB,
  MOCK_BUILD_HUB_EMPTY as MOCK_RIG_HUB_EMPTY,
  type BuildMode as RigMode,
  type BuildMode,
  type DeviceType,
  type BuildDevice as RigDevice,
  type BuildDevice,
  type BuildCategory as RigCategory,
  type BuildCategory,
  type BuildHubData as RigHubData,
  type BuildHubData,
} from "./buildHub";