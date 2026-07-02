// ── Regional Cable & Fuse Data — Shared Types ─────────────────────────────────
//
// Every region exports its own cable sizes, fuse data, and installation methods
// sourced directly from the dominant manufacturers in that market.
//
// Design principle: each ampacity figure must be traceable to a specific
// manufacturer data sheet or published standard. No "IEC cross-check" without
// citing the exact table and revision.

// ── Unified conservative cable spec (for topology/per-edge validation) ──────────
//
// This is the simplified cable representation used by the topology validator
// and per-edge wiring graph validator. It is derived from the full region
// ManufacturerCableSize data via getConservativeCableTable().
export interface CableSpec {
  mm2: number;           // approximate IEC mm² equivalent
  awg: string;           // region-native size label ("6 B&S", "4/0 AWG", "240mm²")
  ampacity: number;      // derated continuous ampacity (bundled, 40°C by default)
  milliOhmPerM: number;  // resistance per metre in mΩ/m
}

// ── Data provenance ───────────────────────────────────────────────────────────
export interface DataSource {
  manufacturer: string;       // "Tycab Australia"
  productLine: string;        // "V90 Tinned Copper Battery Cable"
  standard: string;           // "JASO D609 @ 30°C ambient"
  specUrl: string;            // link to manufacturer product page or spec sheet
  dateAccessed: string;       // "2026-06"
}

// ── Cable sizing ──────────────────────────────────────────────────────────────
export interface ManufacturerCableSize {
  // Native sizing — this is what users in this region actually see and buy
  nativeSize: string;         // "6 B&S" or "4/0 AWG" or "120mm²"
  sizingSystem: "B&S" | "AWG" | "mm²";

  // Physical properties
  mm2Approx: number;          // approximate IEC mm² equivalent for cross-reference
  conductorMaterial: string;  // "Tinned Copper" | "Bare Copper"
  insulationType: string;     // "PVC V90" | "XLPE 90°C" | "PVC 70°C"

  // Ampacity — manufacturer's published figures at 30°C ambient
  ampsFreeAir: number;        // open air, single conductor
  ampsEngineBay?: number;     // engine compartment / high-temp (if published)

  // Resistance
  resistanceOhmPerM: number;  // Ω/m at conductor operating temperature

  // Sourcing
  source: DataSource;
}

// ── Temperature derating ──────────────────────────────────────────────────────
export interface TempDeratingEntry {
  ambientC: number;
  factor: number;
}

export interface ManufacturerDerating {
  source: DataSource;
  entries: TempDeratingEntry[];
  note?: string;
}

// ── Installation methods (region-specific standards) ──────────────────────────
export type InstallMethodId = "free-air" | "conduit" | "bundled" | "engine-bay" | "insulation";

export interface RegionInstallMethod {
  id: InstallMethodId;
  label: string;
  shortLabel: string;
  icon: string;
  deratingFactor: number;        // multiplier on free-air ampacity
  description: string;
  example: string;
  warning?: string;
  standardRef: string;           // "AS/NZS 3008.1.1 Table X" or "ABYC E-11 §Y"
}

// ── Insulation types ──────────────────────────────────────────────────────────
export type InsulationTypeId = "pvc" | "xlpe" | "lszh" | "tinned-marine";

export interface RegionInsulationType {
  id: InsulationTypeId;
  label: string;
  tempRating: string;            // "70°C" | "90°C" | "105°C"
  description: string;
  bestFor: string;
  caution?: string;
  isRecommended?: boolean;
  // Whether this insulation is commonly available in this region's cable sizes
  availableInRegion: boolean;
}

// ── Fuse data ─────────────────────────────────────────────────────────────────
export interface ManufacturerFuseData {
  type: string;                  // "Class T Fuse" | "Mega Fuse" | "ANL Fuse" etc.
  manufacturerModel: string;     // "Littelfuse JLLN" | "Narva 54400" | "Bussmann JJN"
  icon: string;
  ampRange: string;              // "100–400A" | "30–200A"
  voltageRating: string;         // "32V DC" | "160V DC" | "125V DC"
  interruptRatingDC: string;     // "20kA" | "50kA" | "2kA"
  whenToUse: string;
  caution: string;
  pros: string[];
  // For recommendations
  maxAmpsForRecommendation?: number;  // use this type up to this many amps
  source: DataSource;
}

// ── Region manifest (the complete export for one region) ──────────────────────
export interface RegionCableManifest {
  regionCode: string;            // "AU" | "US" | "CA" | "UK" | "EU"
  displayName: string;           // "Australia & New Zealand"
  sizingSystem: "B&S" | "AWG" | "mm²";
  standards: string[];           // ["AS/NZS 3008.1.1:2017", "JASO D609"]

  cables: ManufacturerCableSize[];
  cableSource: DataSource;       // overall source for the cable table

  tempDerating: ManufacturerDerating;
  installMethods: RegionInstallMethod[];
  insulationTypes: RegionInsulationType[];

  // Fuses
  fuseSizes: number[];           // standard available fuse sizes in this market
  fuseTypes: ManufacturerFuseData[];
  fuseDefaultSource: DataSource; // fallback source when individual fuse lacks one

  // Voltage drop
  maxVoltageDropPct: number;     // 3 for most, could be region-specific
}

// ── Unified return type (what recommendCable returns) ──────────────────────────
export interface CableRecommendation {
  cable: ManufacturerCableSize;
  voltDrop: number;
  voltDropPct: number;
  adequate: boolean;
  deratedAmps: number;
  deratingNote: string;
  /** When the single cable is marginal or largest available, suggest a parallel alternative */
  parallelAlternative?: ParallelCableRecommendation;
}

export interface ParallelCableRecommendation {
  /** Two of these cables in parallel (each carries half the current) */
  cable: ManufacturerCableSize;
  /** Each cable's derated ampacity at half the load current */
  singleCableDeratedAmps: number;
  /** Voltage drop of the parallel pair */
  voltDrop: number;
  voltDropPct: number;
  /** Whether the parallel pair is adequate for the load */
  adequate: boolean;
  /** Human-readable note about this being a parallel recommendation */
  note: string;
}

export interface FuseRecommendation {
  amps: number;
  targetAmps: number;            // amps × 1.25
  fuseSize: number;
  fuseType: ManufacturerFuseData;
}