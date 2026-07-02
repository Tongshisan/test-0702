// ── Cable & Fuse Data — Region-Aware Engine (June 2026) ──────────────────────
//
// All cable ampacity, fuse ratings, installation methods, and insulation types
// are now sourced directly from manufacturer data sheets.
//
// Region data sources:
//   AU/NZ: Tycab Australia V90 Tinned Copper — JASO D609 ampacity @ 30°C
//   US/CA: Ancor Marine Grade — ABYC E-11 ampacity
//   EU/UK: IEC 60364-5-52 (Nexans, Prysmian, LAPP, Helukabel)
//   Fuses: AU= Narva/Littelfuse, US= Littelfuse/Bussmann, EU= Mersen/SIBA

import {
  recommendCableForRegion,
  recommendFuseForRegion,
  recommendFuseTypeForRegion,
  getCableRatingForRegion,
  getRegionManifest,
  getCableSizesForRegion,
  getFuseSizesForRegion,
  getInstallMethodsForRegion,
  getInsulationTypesForRegion,
} from "./regions";
import type {
  ManufacturerCableSize,
  ManufacturerFuseData,
  RegionInstallMethod,
  RegionInsulationType,
  RegionCableManifest,
  CableRecommendation,
  FuseRecommendation,
  DataSource,
  InstallMethodId,
  InsulationTypeId,
} from "./regions/types";

// ── Type exports (re-exported from regions) ───────────────────────────────────
export type InstallMethod = InstallMethodId;
export type InsulationType = InsulationTypeId;

export type {
  ManufacturerCableSize,
  ManufacturerFuseData,
  RegionInstallMethod,
  RegionInsulationType,
  RegionCableManifest,
  CableRecommendation,
  FuseRecommendation,
  DataSource,
};

// ── Region manifest access ────────────────────────────────────────────────────
export { getRegionManifest };
export { getCableSizesForRegion };
export { getFuseSizesForRegion };
export { getInstallMethodsForRegion };
export { getInsulationTypesForRegion };

// ── Default data arrays (AU — Tycab Australia) ───────────────────────────────
const AU = getRegionManifest("AU");

/** Cable size table — Tycab B&S sizes with JASO D609 ampacity */
export const CABLE_SIZES: ManufacturerCableSize[] = AU.cables;

/** Installation method configs — AS/NZS 3008.1.1 derating factors */
export const INSTALL_METHODS: RegionInstallMethod[] = AU.installMethods;

/** Insulation type configs — PVC V90, XLPE/TFX, Tinned Marine */
export const INSULATION_TYPES: RegionInsulationType[] = AU.insulationTypes;

/** Standard fuse sizes available in AU/NZ market */
export const FUSE_SIZES: number[] = AU.fuseSizes;

/** Fuse type reference — Narva & Littelfuse manufacturer data */
export const FUSE_TYPES: ManufacturerFuseData[] = AU.fuseTypes;

// ── Recommendation engine ────────────────────────────────────────────────────

/**
 * Recommend cable size based on load current, length, voltage, and installation conditions.
 * Defaults to AU region (Tycab data). Pass regionCode for other markets.
 *
 * installMethods: array of install conditions — derating factors stack (multiply).
 * ambientTempC: optional ambient temperature for additional derating.
 */
export function recommendCable(
  amps: number,
  roundTripMeters: number,
  systemVoltage: number,
  insulationType: string = "",
  installMethods: InstallMethod[] = ["bundled"],
  regionCode: string = "AU",
  ambientTempC?: number,
  maxDropPct?: number,
): CableRecommendation {
  return recommendCableForRegion(amps, roundTripMeters, systemVoltage, regionCode, installMethods, insulationType, ambientTempC, maxDropPct);
}

/**
 * Recommend fuse size (amps × 1.25 → next standard size).
 * Defaults to AU standard fuse sizes.
 */
export function recommendFuse(amps: number, regionCode: string = "AU"): number {
  const result = recommendFuseForRegion(amps, regionCode);
  return result.fuseSize;
}

/**
 * Recommend fuse type based on current level and region.
 * Returns manufacturer-specific data with model numbers and interrupt ratings.
 */
export function recommendFuseType(amps: number, isLithium: boolean, regionCode: string = "AU"): ManufacturerFuseData {
  return recommendFuseTypeForRegion(amps, regionCode);
}

/**
 * Rate a cable for given load: green (≤2% drop), amber (≤3%), red (>3%), overload.
 */
export function getCableRating(
  cable: ManufacturerCableSize,
  amps: number,
  roundTripMeters: number,
  systemVoltage: number,
  insulationType: string = "",
  installMethods: InstallMethod[] = ["bundled"],
  regionCode: string = "AU",
): "green" | "amber" | "red" | "overload" {
  return getCableRatingForRegion(cable, amps, roundTripMeters, systemVoltage, regionCode, installMethods, insulationType);
}

// ── Rating display config (UI constants) ──────────────────────────────────────
export const RATING_CONFIG: Record<string, { label: string; color: string; bg: string; border: string; dot: string }> = {
  green:    { label: "Excellent",  color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", dot: "bg-[var(--color-success)]" },
  amber:    { label: "Acceptable", color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", dot: "bg-[var(--color-warning)]" },
  red:      { label: "Too small",  color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]",      border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", dot: "bg-[var(--color-danger)]" },
  overload: { label: "Overload",   color: "text-[color-mix(in_srgb,var(--color-danger)_80%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", dot: "bg-[color-mix(in_srgb,var(--color-danger)_80%,transparent)]" },
};

// ── Region-aware recommendation wrappers (for explicit region usage) ──────────
export { recommendCableForRegion as recommendCableRegional };
export { recommendFuseForRegion as recommendFuseRegional };
export { recommendFuseTypeForRegion as recommendFuseTypeRegional };
export { getCableRatingForRegion as getCableRatingRegional };