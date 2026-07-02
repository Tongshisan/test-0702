/**
 * Shared types for guest build gallery data
 * Used by all 5 regional build files
 */

import type {
  ExistingBattery,
  ExistingPanels,
  ExistingInverter,
  ExistingMppt,
  ExistingDcDc,
  AlternatorInfo,
  SystemType,
  VoltageNum,
  PrimaryUse,
  BuildStatus,
} from "@/lib/systemData";

export interface GuestBuildLoad {
  id: string;
  label: string;
  watts: number;
  hoursPerDay: number;
  qty: number;
  enabled: boolean;
  peakWatts?: number;
}

export interface GuestBuildLocation {
  name: string;
  locationName: string;
  lat: number;
  lon: number;
  country: string;
  avgSunHours: number;
}

export interface GuestBuild {
  id: string;
  builderName: string;
  builderTagline: string;
  type: SystemType;
  featured: boolean;
  featuredReason?: string;
  vehicle: { make: string; model: string; year: string } | null;
  location: GuestBuildLocation;
  voltage: VoltageNum;
  currency: string;
  currencySymbol: string;
  components: {
    battery: ExistingBattery | null;
    panels: ExistingPanels | null;
    inverter: ExistingInverter | null;
    mppt: ExistingMppt | null;
    dcdc: ExistingDcDc | null;
  };
  alternator: AlternatorInfo | null;
  loads: {
    dc: GuestBuildLoad[];
    ac: GuestBuildLoad[];
  };
  healthScore: number;
  healthGrade: string;
  healthColor: string;
  dailyWh: number;
  autonomyDays: number;
  primaryUse: PrimaryUse;
  buildStatus: BuildStatus;
  imagePrompt: string;
  videoUrl?: string;
  videoThumbnail?: string;
  isCommunityBuild?: boolean;
  builderAvatarUrl?: string;
}