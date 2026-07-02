/**
 * perEdgeValidation.ts
 *
 * Per-edge fuse and cable validation for physical wiring graph.
 * Replaces single-system validation with per-wire-run checks.
 *
 * Checks for each physical edge:
 * 1. fuse ≤ cableAmpacity × 1.25
 * 2. fuse ≤ deviceMaxCurrent × 1.25
 * 3. voltageDrop ≤ 3% (main runs) or 10% (non-critical)
 * 4. Shared negative: single fuse must protect all sources
 * 5. Busbar: aggregate fuse rating ≥ sum of all source fuses
 */

import type { PhysicalEdge, PhysicalNode } from "@/lib/physicalGraph";
import { type RegionalStandard } from "@/lib/topologyValidation";
import {
  getConservativeCableTable,
  standardToRegionCode,
  type CableSpec,
} from "@/pages/cable-checker/regions";

export interface EdgeValidationResult {
  edgeId: string;
  status: "ok" | "marginal" | "fail";
  issues: EdgeIssue[];
}

export interface EdgeIssue {
  type: "fuse_oversized" | "fuse_undersized" | "cable_undersized" | "voltage_drop" | "shared_negative" | "busbar_aggregate";
  message: string;
  severity: "error" | "warn" | "info";
  fix?: string;
}

// ── Cable ampacity lookup (region-derived) ──────────────────────────────────

function getCableAmpacity(mm2: number, table: CableSpec[]): number {
  const spec = table.find((c) => c.mm2 >= mm2);
  return spec?.ampacity ?? 0;
}

function getCableResistance(mm2: number, table: CableSpec[]): number {
  const spec = table.find((c) => c.mm2 >= mm2);
  return (spec?.milliOhmPerM ?? 0) / 1000;
}

// ── Voltage drop calculation ───────────────────────────────────────────────

function calcVoltageDropV(
  currentA: number,
  lengthM: number,
  mm2: number,
  table: CableSpec[],
): number {
  const rPerM = getCableResistance(mm2, table);
  // Total drop = 2 × length × resistance × current (positive + negative)
  return 2 * lengthM * rPerM * currentA;
}

// ── Standard fuse sizes ───────────────────────────────────────────────────

const STANDARD_FUSES = [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100, 125, 150, 175, 200, 250, 300, 400, 500];

function nearestFuse(amps: number): number {
  for (const f of STANDARD_FUSES) {
    if (f >= amps) return f;
  }
  return 500;
}

// ── Per-edge validation ────────────────────────────────────────────────────

export function validatePhysicalEdge(
  edge: PhysicalEdge,
  fromNode: PhysicalNode,
  toNode: PhysicalNode,
  systemVoltage: number,
  standard: RegionalStandard = "AS_NZS",
  cableTable?: CableSpec[],
): EdgeValidationResult {
  const table = cableTable ?? getConservativeCableTable(standardToRegionCode(standard));
  const issues: EdgeIssue[] = [];
  const maxCurrentA = Math.max(1, fromNode.maxCurrentA);
  const cableAmpacity = getCableAmpacity(edge.cableMm2, table);

  // 1. Fuse vs cable ampacity
  const maxFuseForCable = Math.floor(cableAmpacity * 1.25);
  if (edge.fuseA > maxFuseForCable) {
    const upgradeCable = table.find((c) => c.ampacity >= edge.fuseA / 1.25);
    issues.push({
      type: "fuse_oversized",
      message: `${edge.fuseA}A fuse exceeds cable capacity (${edge.cableMm2}mm² = ${cableAmpacity}A × 1.25 = ${maxFuseForCable}A max)`,
      severity: "error",
      fix: `Reduce fuse to ${nearestFuse(maxFuseForCable)}A or upgrade cable to ${upgradeCable?.mm2 ?? 120}mm²`,
    });
  }

  // 2. Fuse vs device max current
  const maxFuseForDevice = Math.floor(maxCurrentA * 1.25);
  if (edge.fuseA > maxFuseForDevice) {
    issues.push({
      type: "fuse_oversized",
      message: `${edge.fuseA}A fuse exceeds device max current (${maxCurrentA}A × 1.25 = ${maxFuseForDevice}A max)`,
      severity: "error",
      fix: `Reduce fuse to ${nearestFuse(maxFuseForDevice)}A`,
    });
  }

  // 3. Fuse undersized (nuisance tripping)
  if (edge.fuseA < maxCurrentA * 1.1) {
    issues.push({
      type: "fuse_undersized",
      message: `${edge.fuseA}A fuse may nuisance trip at normal load (${maxCurrentA}A × 1.1 = ${Math.ceil(maxCurrentA * 1.1)}A minimum)`,
      severity: "warn",
      fix: `Increase fuse to ${nearestFuse(Math.ceil(maxCurrentA * 1.1))}A`,
    });
  }

  // 4. Cable undersized for current
  const requiredCableAmpacity = Math.ceil(maxCurrentA * 1.25);
  if (cableAmpacity < requiredCableAmpacity) {
    const recommended = table.find((c) => c.ampacity >= requiredCableAmpacity);
    issues.push({
      type: "cable_undersized",
      message: `${edge.cableMm2}mm² cable rated ${cableAmpacity}A but load is ${maxCurrentA}A (need ${requiredCableAmpacity}A)`,
      severity: "error",
      fix: `Upgrade to ${recommended?.mm2 ?? 120}mm² (${recommended?.awg ?? "custom"})`,
    });
  }

  // 5. Voltage drop
  const dropV = calcVoltageDropV(maxCurrentA, edge.lengthM, edge.cableMm2, table);
  const dropPct = (dropV / systemVoltage) * 100;
  const maxDrop = 3; // 3% for main runs
  if (dropPct > maxDrop) {
    const recommended = table.find((c) => {
      const r = (c.milliOhmPerM / 1000);
      const d = 2 * edge.lengthM * r * maxCurrentA;
      return (d / systemVoltage) * 100 <= maxDrop;
    });
    issues.push({
      type: "voltage_drop",
      message: `Voltage drop ${dropV.toFixed(2)}V (${dropPct.toFixed(1)}%) exceeds ${maxDrop}% for ${edge.lengthM}m run at ${maxCurrentA}A`,
      severity: "warn",
      fix: `Upgrade to ${recommended?.mm2 ?? 120}mm² or reduce run length`,
    });
  }

  // 6. Shared negative check
  if (edge.sharedNegative) {
    const sharedNegFuse = edge.fuseA;
    if (sharedNegFuse < maxCurrentA * 1.25) {
      issues.push({
        type: "shared_negative",
        message: `Common negative fuse ${sharedNegFuse}A must protect all sources landing on this terminal (need ${Math.ceil(maxCurrentA * 1.25)}A)`,
        severity: "error",
        fix: `Increase common negative fuse to ${nearestFuse(Math.ceil(maxCurrentA * 1.25))}A`,
      });
    }
  }

  // Determine overall status
  let status: "ok" | "marginal" | "fail" = "ok";
  if (issues.some((i) => i.severity === "error")) {
    status = "fail";
  } else if (issues.some((i) => i.severity === "warn")) {
    status = "marginal";
  }

  return { edgeId: edge.id, status, issues };
}

// ── Busbar aggregate validation ────────────────────────────────────────────

export interface BusbarValidationResult {
  busbarId: string;
  status: "ok" | "marginal" | "fail";
  issues: EdgeIssue[];
}

export function validateBusbar(
  busbarId: string,
  edgesIntoBusbar: PhysicalEdge[],
  edgesOutOfBusbar: PhysicalEdge[],
  table: CableSpec[],
): BusbarValidationResult {
  const issues: EdgeIssue[] = [];

  const totalSourceFuseA = edgesIntoBusbar.reduce((sum, e) => sum + e.fuseA, 0);
  const totalOutputFuseA = edgesOutOfBusbar.reduce((sum, e) => sum + e.fuseA, 0);

  const busbarFuse = edgesOutOfBusbar.find((e) => e.sharedNegative)?.fuseA ?? totalOutputFuseA;

  if (busbarFuse < totalSourceFuseA * 1.1) {
    issues.push({
      type: "busbar_aggregate",
      message: `Busbar aggregate fuse ${busbarFuse}A < sum of source fuses ${totalSourceFuseA}A — busbar underprotected`,
      severity: "error",
      fix: `Increase busbar fuse to ${nearestFuse(Math.ceil(totalSourceFuseA * 1.1))}A or reduce individual source fuses`,
    });
  }

  const maxOutputAmpacity = edgesOutOfBusbar.reduce((sum, e) => sum + getCableAmpacity(e.cableMm2, table), 0);
  if (maxOutputAmpacity < totalSourceFuseA * 1.25) {
    issues.push({
      type: "busbar_aggregate",
      message: `Busbar output cables total ${maxOutputAmpacity}A < source fuses ${totalSourceFuseA}A — output cables undersized`,
      severity: "error",
      fix: `Upgrade output cables or add more output paths`,
    });
  }

  let status: "ok" | "marginal" | "fail" = "ok";
  if (issues.some((i) => i.severity === "error")) {
    status = "fail";
  }

  return { busbarId, status, issues };
}

// ── Full system validation ─────────────────────────────────────────────────

export interface SystemValidationResult {
  edgeResults: EdgeValidationResult[];
  busbarResults: BusbarValidationResult[];
  overallStatus: "ok" | "marginal" | "fail";
  totalIssues: number;
  errorCount: number;
  warnCount: number;
}

export function validatePhysicalSystem(
  edges: PhysicalEdge[],
  nodes: PhysicalNode[],
  systemVoltage: number,
  standard: RegionalStandard = "AS_NZS",
  cableTable?: CableSpec[],
): SystemValidationResult {
  const table = cableTable ?? getConservativeCableTable(standardToRegionCode(standard));
  const edgeResults: EdgeValidationResult[] = [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const edge of edges) {
    const fromNode = nodeMap.get(edge.fromNodeId);
    const toNode = nodeMap.get(edge.toNodeId);
    if (!fromNode || !toNode) continue;

    const result = validatePhysicalEdge(edge, fromNode, toNode, systemVoltage, standard, table);
    edgeResults.push(result);
  }

  // Busbar validation
  const busbarResults: BusbarValidationResult[] = [];
  const busbarIds = nodes.filter((n) => n.type === "busbar").map((n) => n.id);

  for (const busbarId of busbarIds) {
    const into = edges.filter((e) => e.toNodeId === busbarId);
    const outOf = edges.filter((e) => e.fromNodeId === busbarId);
    if (into.length > 0 || outOf.length > 0) {
      busbarResults.push(validateBusbar(busbarId, into, outOf, table));
    }
  }

  const errorCount = edgeResults.reduce((sum, r) => sum + r.issues.filter((i) => i.severity === "error").length, 0)
    + busbarResults.reduce((sum, r) => sum + r.issues.filter((i) => i.severity === "error").length, 0);
  const warnCount = edgeResults.reduce((sum, r) => sum + r.issues.filter((i) => i.severity === "warn").length, 0)
    + busbarResults.reduce((sum, r) => sum + r.issues.filter((i) => i.severity === "warn").length, 0);

  let overallStatus: "ok" | "marginal" | "fail" = "ok";
  if (errorCount > 0) overallStatus = "fail";
  else if (warnCount > 0) overallStatus = "marginal";

  return {
    edgeResults,
    busbarResults,
    overallStatus,
    totalIssues: errorCount + warnCount,
    errorCount,
    warnCount,
  };
}