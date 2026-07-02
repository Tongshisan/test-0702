export { default as RigIdentityCard } from "./RigIdentityCard";
export { default as RigPreviewHero } from "./RigPreviewHero";
export { default as InlineInput } from "./primitives/InlineInput";
export { default as PillSelector } from "./primitives/PillSelector";
export { default as DirectionPicker } from "./primitives/DirectionPicker";
export { default as TiltSelector } from "./primitives/TiltSelector";
export { P, DIRECTIONS, TILT_PRESETS, CHARGING_SOURCE_META } from "./constants";
export type { IdentityCardProps, IdentityCardId } from "./types";

/* Card contents */
export { default as VehicleIdentityCard } from "./cards/VehicleIdentityCard";
export { default as PowerCoreCard } from "./cards/PowerCoreCard";
export { default as SolarCard } from "./cards/SolarCard";
export { default as ChargingCard } from "./cards/ChargingCard";
export { default as ProfileCard } from "./cards/ProfileCard";

/* Completion helpers */
export { getVehicleCompletion, getVehicleSummary } from "./cards/VehicleIdentityCard";
export { getPowerCompletion, getPowerSummary } from "./cards/PowerCoreCard";
export { getSolarCompletion, getSolarSummary } from "./cards/SolarCard";
export { getChargingCompletion, getChargingSummary } from "./cards/ChargingCard";
export { getProfileCompletion, getProfileSummary } from "./cards/ProfileCard";