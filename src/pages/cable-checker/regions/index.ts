// ── Region-Aware Cable & Fuse Data Index ──────────────────────────────────────
//
// Maps region codes (AU, US, CA, UK, EU, ZA, GLOBAL) to the appropriate
// manufacturer-backed cable and fuse manifest for that market.
//
// Usage:
//   import { getRegionManifest, getCableSizesForRegion } from "./regions";
//   const manifest = getRegionManifest("AU");
//   const cables = manifest.cables;  // Tycab B&S data

import { AU_NZ_MANIFEST } from "./au-nz";
import { US_CA_MANIFEST } from "./us-ca";
import { EU_UK_MANIFEST } from "./eu-uk";
import type {
  RegionCableManifest,
  ManufacturerCableSize,
  ManufacturerFuseData,
  RegionInstallMethod,
  RegionInsulationType,
  CableRecommendation,
  FuseRecommendation,
  ParallelCableRecommendation,
  InstallMethodId,
  CableSpec,
} from "./types";

// ── Region mapping ────────────────────────────────────────────────────────────
// CA (Canada) uses the same AWG/ABYC standards as US
// UK uses EU/IEC standards (pre-Brexit harmonisation continues)
// ZA (South Africa) uses a mix — default to AU for now (similar 230V, B&S legacy)
// NZ is grouped with AU (same Tycab market)
const REGION_MANIFESTS: Record<string, RegionCableManifest> = {
  AU: AU_NZ_MANIFEST,
  NZ: AU_NZ_MANIFEST,
  US: US_CA_MANIFEST,
  CA: US_CA_MANIFEST,
  UK: EU_UK_MANIFEST,
  EU: EU_UK_MANIFEST,
  ZA: AU_NZ_MANIFEST,    // ZA defaults to AU until proper ZA data is added
  GLOBAL: US_CA_MANIFEST, // Global fallback
};

// ── Core exports ──────────────────────────────────────────────────────────────

/** Get the full region manifest including cables, fuses, install methods, and derating tables. */
export function getRegionManifest(regionCode: string): RegionCableManifest {
  return REGION_MANIFESTS[regionCode] ?? US_CA_MANIFEST;
}

/** Get just the cable size array for a region. */
export function getCableSizesForRegion(regionCode: string): ManufacturerCableSize[] {
  return getRegionManifest(regionCode).cables;
}

/** Get the standard fuse sizes available in a region. */
export function getFuseSizesForRegion(regionCode: string): number[] {
  return getRegionManifest(regionCode).fuseSizes;
}

/** Get installation methods with region-specific standard references. */
export function getInstallMethodsForRegion(regionCode: string): RegionInstallMethod[] {
  return getRegionManifest(regionCode).installMethods;
}

/** Get insulation types available in this region. */
export function getInsulationTypesForRegion(regionCode: string): RegionInsulationType[] {
  return getRegionManifest(regionCode).insulationTypes;
}

// ── Recommendation engine ─────────────────────────────────────────────────────

/**
 * Recommend a cable size based on load current, cable length, system voltage,
 * and installation conditions. Uses the region's manufacturer ampacity data.
 *
 * installMethods: array of install conditions — derating factors are stacked (multiplied).
 * ambientTempC: optional ambient temperature for additional cable derating.
 */
export function recommendCableForRegion(
  amps: number,
  roundTripMeters: number,
  systemVoltage: number,
  regionCode: string,
  installMethods: InstallMethodId[] = ["bundled"],
  insulationType: string = "",
  ambientTempC?: number,
  maxDropPct?: number,
): CableRecommendation {
  const manifest = getRegionManifest(regionCode);
  const cables = manifest.cables;
  const allInstallMethods = manifest.installMethods;
  const targetDropPct = maxDropPct ?? manifest.maxVoltageDropPct;
  const maxDropVolts = systemVoltage * (targetDropPct / 100);

  // Compute combined derating factor from all selected install methods
  let combinedDerating = 1.0;
  const methodLabels: string[] = [];
  const methodShortLabels: string[] = [];
  for (const mId of installMethods) {
    const method = allInstallMethods.find((m) => m.id === mId);
    if (method) {
      combinedDerating *= method.deratingFactor;
      methodLabels.push(method.label);
      methodShortLabels.push(method.shortLabel);
    }
  }
  // If no methods matched, default to free-air
  if (methodLabels.length === 0) {
    const freeAir = allInstallMethods.find((m) => m.id === "free-air") ?? allInstallMethods[0];
    combinedDerating = freeAir.deratingFactor;
    methodLabels.push(freeAir.label);
    methodShortLabels.push(freeAir.shortLabel);
  }
  const combinedLabel = methodShortLabels.join(" + ");

  // Temperature derating from region manifest
  let tempDeratingFactor = 1.0;
  let tempDeratingNote = "";
  if (ambientTempC !== undefined && ambientTempC > 30) {
    const entries = manifest.tempDerating.entries;
    // Find the closest (highest ≤) ambient temp entry
    let best = entries[0];
    for (const e of entries) {
      if (e.ambientC <= ambientTempC && (!best || e.ambientC >= best.ambientC)) {
        best = e;
      }
    }
    tempDeratingFactor = best.factor;
    tempDeratingNote = ` × ${tempDeratingFactor.toFixed(2)} temp derating @ ${ambientTempC}°C`;
  }

  // Sort cables smallest → largest
  const sorted = [...cables].sort((a, b) => a.mm2Approx - b.mm2Approx);

  for (const cable of sorted) {
    // Determine which ampacity to use: engine bay column if engine-bay, otherwise free-air
    let baseAmps: number;
    if (installMethods.includes("engine-bay") && cable.ampsEngineBay !== undefined) {
      baseAmps = cable.ampsEngineBay;
    } else {
      baseAmps = cable.ampsFreeAir;
    }

    // Insulation type correction — only applied when an explicit non-empty override is passed.
    // When omitted (empty string), cable table ampacity is used as-is, since the table
    // already reflects the insulation rating (e.g. Tycab V90 @ 90°C, IEC XLPE @ 90°C).
    let insulationDerating = 1.0;
    if (insulationType === "xlpe" && cable.insulationType.includes("70°C")) {
      // Explicit XLPE override on a PVC 70°C cable — apply 1.23× for 70→90°C jump
      insulationDerating = 1.23;
    }

    const deratedAmps = Math.floor(baseAmps * insulationDerating * combinedDerating * tempDeratingFactor);

    if (deratedAmps < amps) continue;

    const resistanceOhms = cable.resistanceOhmPerM * roundTripMeters;
    const voltDrop = amps * resistanceOhms;
    const voltDropPct = (voltDrop / systemVoltage) * 100;

    if (voltDrop <= maxDropVolts) {
      const standardRef = `per ${manifest.cableSource.standard}`;
      return {
        cable,
        voltDrop,
        voltDropPct,
        adequate: true,
        deratedAmps,
        deratingNote: `${combinedLabel} (${combinedDerating.toFixed(2)}×${tempDeratingNote} ${standardRef})`,
      };
    }
  }

  // No adequate cable — return largest available with its derated rating
  const largest = sorted[sorted.length - 1];
  let largestBase: number;
  if (installMethods.includes("engine-bay") && largest.ampsEngineBay !== undefined) {
    largestBase = largest.ampsEngineBay;
  } else {
    largestBase = largest.ampsFreeAir;
  }
  let insulationDerating = 1.0;
  if (insulationType === "xlpe" && largest.insulationType.includes("70°C")) {
    insulationDerating = 1.23;
  }
  const deratedAmps = Math.floor(largestBase * insulationDerating * combinedDerating * tempDeratingFactor);
  const resistanceOhms = largest.resistanceOhmPerM * roundTripMeters;
  const voltDrop = amps * resistanceOhms;
  const voltDropPct = (voltDrop / systemVoltage) * 100;

  const standardRef = `per ${manifest.cableSource.standard}`;

  // ── Parallel cable alternative ──────────────────────────────────────────────
  const halfAmps = amps / 2;
  let parallelAlternative: ParallelCableRecommendation | undefined;

  for (const pCandidate of sorted) {
    let pBase: number;
    if (installMethods.includes("engine-bay") && pCandidate.ampsEngineBay !== undefined) {
      pBase = pCandidate.ampsEngineBay;
    } else {
      pBase = pCandidate.ampsFreeAir;
    }
    let pInsDerating = 1.0;
    if (insulationType === "xlpe" && pCandidate.insulationType.includes("70°C")) {
      pInsDerating = 1.23;
    }
    const pDeratedAmps = Math.floor(pBase * pInsDerating * combinedDerating * tempDeratingFactor);

    if (pDeratedAmps < halfAmps) continue;

    const combinedResistance = pCandidate.resistanceOhmPerM * roundTripMeters / 2;
    const pVoltDrop = amps * combinedResistance;
    const pVoltDropPct = (pVoltDrop / systemVoltage) * 100;

    if (pVoltDrop <= maxDropVolts) {
      parallelAlternative = {
        cable: pCandidate,
        singleCableDeratedAmps: pDeratedAmps,
        voltDrop: pVoltDrop,
        voltDropPct: pVoltDropPct,
        adequate: true,
        note: `Two ${pCandidate.nativeSize} cables in parallel (each carrying ${halfAmps.toFixed(1)}A). Combined resistance is half — easier to route and often cheaper than one ${largest.nativeSize}. Same gauge and length on both runs is critical for current sharing.`,
      };
      break;
    }

    if (!parallelAlternative || parallelAlternative.voltDrop > pVoltDrop) {
      parallelAlternative = {
        cable: pCandidate,
        singleCableDeratedAmps: pDeratedAmps,
        voltDrop: pVoltDrop,
        voltDropPct: pVoltDropPct,
        adequate: false,
        note: `Two ${pCandidate.nativeSize} cables in parallel — nearly there but volt drop still at ${pVoltDropPct.toFixed(1)}%. Consider shortening the run or using larger cables.`,
      };
    }
  }

  return {
    cable: largest,
    voltDrop,
    voltDropPct,
    adequate: false,
    deratedAmps,
    deratingNote: `Largest available cable — ${largest.nativeSize} rated ${deratedAmps}A in ${combinedLabel}${tempDeratingNote} ${standardRef}. Load requires ${amps}A.`,
    parallelAlternative,
  };
}

/**
 * Recommend fuse size (amps × 1.25 rounded to next standard size).
 * Uses region-specific standard fuse sizes.
 */
export function recommendFuseForRegion(amps: number, regionCode: string): FuseRecommendation {
  const manifest = getRegionManifest(regionCode);
  const sizes = manifest.fuseSizes;
  const target = amps * 1.25;
  const fuseSize = sizes.find((f) => f >= target) ?? sizes[sizes.length - 1];
  const fuseType = recommendFuseTypeForRegion(amps, regionCode, fuseSize);
  return { amps, targetAmps: Math.round(target * 10) / 10, fuseSize, fuseType };
}

/**
 * Recommend the appropriate fuse type for a given amp load.
 * Uses region-specific manufacturer fuse data when available.
 *
 * Blade fuses (ATO/ATC) are excluded from the recommendation for power component
 * runs. They are only suitable for small branch circuits (≤40A accessories/lighting)
 * and are never appropriate for battery, inverter, MPPT, or DC-DC wiring.
 * The caller (cable-checker intake) handles small accessory circuits separately.
 */
export function recommendFuseTypeForRegion(
  amps: number,
  regionCode: string,
  actualFuseSize?: number,
): ManufacturerFuseData {
  const manifest = getRegionManifest(regionCode);
  const types = manifest.fuseTypes;

  // Exclude blade fuses from recommendation for power component runs
  // Blade fuses max at ~40A and are for small branch circuits only
  const powerTypes = types.filter((t) => !t.type.toLowerCase().includes("blade"));
  const candidates = powerTypes.length > 0 ? powerTypes : types;

  // Current-based selection using each fuse type's maxAmpsForRecommendation
  const eligible = candidates
    .filter((t) => t.maxAmpsForRecommendation !== undefined)
    .sort((a, b) => (a.maxAmpsForRecommendation ?? 9999) - (b.maxAmpsForRecommendation ?? 9999));

  for (const fuse of eligible) {
    if ((actualFuseSize ?? (amps * 1.25)) <= (fuse.maxAmpsForRecommendation ?? 9999)) {
      return fuse;
    }
  }

  // Fallback: largest available fuse type
  return candidates[candidates.length - 1] ?? types[types.length - 1];
}

/**
 * Rate a cable for a given load: green (≤2% drop), amber (≤3%), red (>3%), overload.
 */
export function getCableRatingForRegion(
  cable: ManufacturerCableSize,
  amps: number,
  roundTripMeters: number,
  systemVoltage: number,
  regionCode: string,
  installMethods: InstallMethodId[] = ["bundled"],
  insulationType: string = "",
): "green" | "amber" | "red" | "overload" {
  const manifest = getRegionManifest(regionCode);
  const allInstallMethods = manifest.installMethods;
  let combinedDerating = 1.0;
  let foundAnyMethod = false;
  for (const mId of installMethods) {
    const method = allInstallMethods.find((m) => m.id === mId);
    if (method) {
      combinedDerating *= method.deratingFactor;
      foundAnyMethod = true;
    }
  }
  if (installMethods.length === 0 || !foundAnyMethod) {
    const defaultMethod = allInstallMethods.find((m) => m.id === "bundled") ?? allInstallMethods[0];
    if (defaultMethod) combinedDerating = defaultMethod.deratingFactor;
  }

  let baseAmps: number;
  if (installMethods.includes("engine-bay") && cable.ampsEngineBay !== undefined) {
    baseAmps = cable.ampsEngineBay;
  } else {
    baseAmps = cable.ampsFreeAir;
  }

  let insulationDerating = 1.0;
  if (insulationType === "xlpe" && cable.insulationType.includes("70°C")) {
    insulationDerating = 1.23;
  }

  const deratedAmps = Math.floor(baseAmps * insulationDerating * combinedDerating);
  if (deratedAmps < amps) return "overload";

  const voltDrop = amps * (cable.resistanceOhmPerM * roundTripMeters);
  const voltDropPct = (voltDrop / systemVoltage) * 100;

  if (voltDropPct <= 2) return "green";
  if (voltDropPct <= manifest.maxVoltageDropPct) return "amber";
  return "red";
}

// ── Standard → region code bridge (for topology/per-edge validators) ────────────

/** Map a RegionalStandard string to the matching region code used by the cable manifests. */
export function standardToRegionCode(standard: string): string {
  const map: Record<string, string> = {
    AS_NZS: "AU",
    ABYC: "US",
    NEC: "US",
    IEC: "EU",
    BS7671: "UK",
  };
  return map[standard] ?? "US";
}

/**
 * Build a conservative (derated) CableSpec table from a region's manufacturer data.
 *
 * Applies install-method and ambient-temperature derating on top of the published
 * free-air ampacity so the returned table is ready for topology/per-edge validation
 * with no further derating needed.
 *
 * @param regionCode — e.g. "AU", "US", "EU"
 * @param installMethods — install conditions whose derating factors are stacked
 * @param ambientTempC — ambient temperature for additional cable derating (default 30°C)
 */
export function getConservativeCableTable(
  regionCode: string,
  installMethods: InstallMethodId[] = ["bundled"],
  ambientTempC: number = 30,
): CableSpec[] {
  const manifest = getRegionManifest(regionCode);

  // Compute combined install-method derating
  let combinedDerating = 1.0;
  let foundAnyMethod = false;
  for (const mId of installMethods) {
    const method = manifest.installMethods.find((m) => m.id === mId);
    if (method) {
      combinedDerating *= method.deratingFactor;
      foundAnyMethod = true;
    }
  }
  if (installMethods.length === 0 || !foundAnyMethod) {
    // Default to bundled if nothing matched
    const bundled = manifest.installMethods.find((m) => m.id === "bundled");
    if (bundled) combinedDerating = bundled.deratingFactor;
  }

  // Temperature derating from region manifest
  let tempDerating = 1.0;
  if (ambientTempC > 30) {
    const entries = manifest.tempDerating.entries;
    let best = entries[0];
    for (const e of entries) {
      if (e.ambientC <= ambientTempC && e.ambientC >= (best?.ambientC ?? 0)) {
        best = e;
      }
    }
    tempDerating = best.factor;
  }

  const totalDerating = combinedDerating * tempDerating;

  // Convert ManufacturerCableSize[] → CableSpec[]
  const result: CableSpec[] = manifest.cables.map((cable) => ({
    mm2: cable.mm2Approx,
    awg: cable.nativeSize,
    ampacity: Math.floor(cable.ampsFreeAir * totalDerating),
    milliOhmPerM: Math.round(cable.resistanceOhmPerM * 1000 * 1000) / 1000,
  }));

  // Sort by mm2 ascending
  result.sort((a, b) => a.mm2 - b.mm2);
  return result;
}

// ── Re-exports for convenience ────────────────────────────────────────────────
export type {
  RegionCableManifest,
  ManufacturerCableSize,
  ManufacturerFuseData,
  RegionInstallMethod,
  RegionInsulationType,
  CableRecommendation,
  FuseRecommendation,
  DataSource,
  CableSpec,
} from "./types";