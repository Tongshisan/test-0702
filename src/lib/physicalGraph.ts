/**
 * physicalGraph.ts
 *
 * Derives the physical wiring graph (cables, fuses, ports) from the logical topology graph.
 * Auto-generates physical edges for every logical edge with default cable and fuse values.
 */

import type { TopologyModel, TopologyNode, TopologyEdge } from "@/lib/topologyModel";
import type { AtomicInventory, AtomicChargeController, AtomicInverter, AtomicBattery } from "@/lib/atomicComponents";
import { getControllerCapabilities } from "@/lib/atomicComponents";
import { getChargeControllerPortSchema, getInverterPortSchema, getBatteryPortSchema } from "@/lib/portSchema";
import type { PortSchema } from "@/lib/atomicComponents";

// ── Types ───────────────────────────────────────────────────────────────────

export interface PhysicalEdge {
  id: string;
  logicalEdgeId: string;
  fromNodeId: string;
  fromPort: string;
  toNodeId: string;
  toPort: string;
  cableMm2: number;
  lengthM: number;
  fuseA: number;
  fuseType: string;
  fuseLocation: string;
  color: "red" | "black";
  sharedNegative: boolean;
  inferred: boolean;
  status: "ok" | "marginal" | "fail";
}

export interface PhysicalNode {
  id: string;
  label: string;
  type: string;
  portSchema: PortSchema;
  maxCurrentA: number;
  /** Grid position from layout engine */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhysicalGraph {
  nodes: PhysicalNode[];
  edges: PhysicalEdge[];
  rigId: string;
}

// ── Cable sizing constants ─────────────────────────────────────────────────

/** Ampacity table for stranded copper cable (AS/NZS 3008 / typical) at 30°C ambient */
const CABLE_AMPACITY: Record<number, number> = {
  1.5: 20,
  2.5: 27,
  4: 36,
  6: 46,
  10: 63,
  16: 85,
  25: 112,
  35: 138,
  50: 165,
  70: 207,
  95: 250,
  120: 292,
};

/** Standard cable sizes in mm² */
const CABLE_SIZES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120];

/** Default cable length for each run type (m) */
const DEFAULT_LENGTHS: Record<string, number> = {
  solar: 5,
  alternator: 3,
  shore: 2,
  battery: 1,
  inverter: 1.5,
  dc_load: 3,
  ac_load: 5,
  busbar: 0.5,
  combiner: 1,
};

// ── Auto-calculation helpers ───────────────────────────────────────────────

/**
 * Auto-calculate cable size based on max current.
 * Returns the smallest standard cable that can safely carry the current.
 */
export function autoCalculateCableSize(maxCurrentA: number): number {
  for (const size of CABLE_SIZES) {
    const ampacity = CABLE_AMPACITY[size] ?? 0;
    if (ampacity >= maxCurrentA * 1.25) {
      return size;
    }
  }
  return 120; // max
}

/**
 * Auto-calculate fuse rating based on device max current.
 * Fuse rating = 1.25 × max current, rounded to nearest standard fuse size.
 * Blade fuses are intentionally excluded — they are never appropriate for power component runs.
 */
export function autoCalculateFuseRating(maxCurrentA: number): number {
  const rawFuse = maxCurrentA * 1.25;
  // No blade fuses here — smallest is MIDI (30A)
  const standardFuses = [30, 40, 50, 60, 80, 100, 125, 150, 175, 200, 250, 300, 400, 500];
  for (const fuse of standardFuses) {
    if (fuse >= rawFuse) return fuse;
  }
  return 500;
}

/**
 * Get the default cable color based on the edge type.
 */
function getCableColor(fromType: string, toType: string, isNegative: boolean): "red" | "black" {
  if (isNegative) return "black";
  return "red";
}

/**
 * Determine if a port is the negative/common side.
 */
function isNegativePort(portId: string): boolean {
  return portId.includes("neg") || portId.includes("common_neg") || portId.includes("neutral");
}

/**
 * Get the default length for a run based on the node types.
 */
function getDefaultLength(fromType: string, toType: string): number {
  const key = fromType.includes("solar") ? "solar"
    : fromType.includes("alternator") ? "alternator"
    : fromType.includes("shore") ? "shore"
    : fromType.includes("battery") ? "battery"
    : fromType.includes("inverter") ? "inverter"
    : fromType.includes("busbar") ? "busbar"
    : fromType.includes("combiner") ? "combiner"
    : "dc_load";
  return DEFAULT_LENGTHS[key] ?? 3;
}

// ── Port resolution ─────────────────────────────────────────────────────────

/**
 * Find the appropriate port on a node for connecting to another node.
 * Returns the port ID that should be used for the given edge direction.
 */
function resolvePort(
  node: PhysicalNode,
  targetNode: PhysicalNode,
  isSource: boolean,
  isNegative: boolean,
): string {
  const ports = isNegative ? node.portSchema.negative : node.portSchema.positive;
  if (!ports || ports.length === 0) return "unknown";

  // For source node, find an output/bidirectional port matching target type
  if (isSource) {
    const targetGroup = targetNode.type.includes("battery") ? "batt"
      : targetNode.type.includes("inverter") ? "ac_out"
      : targetNode.type.includes("busbar") ? "dist"
      : "batt";

    const port = ports.find((p) => p.group === targetGroup && (p.direction === "output" || p.direction === "bidirectional"));
    if (port) return port.id;

    // Fallback: first output or bidirectional port
    const fallback = ports.find((p) => p.direction === "output" || p.direction === "bidirectional");
    if (fallback) return fallback.id;

    return ports[0].id;
  }

  // For target node, find an input/bidirectional port
  const sourceGroup = node.type.includes("solar") ? "pv"
    : node.type.includes("alternator") ? "alt"
    : node.type.includes("shore") ? "ac_in"
    : node.type.includes("busbar") ? "dist"
    : "batt";

  const port = ports.find((p) => p.group === sourceGroup && (p.direction === "input" || p.direction === "bidirectional"));
  if (port) return port.id;

  const fallback = ports.find((p) => p.direction === "input" || p.direction === "bidirectional");
  if (fallback) return fallback.id;

  return ports[0].id;
}

// ── Build Physical Graph ────────────────────────────────────────────────────

/**
 * Build a physical graph from a topology model and inventory.
 * Generates cable runs, fuses, and port assignments for every logical edge.
 */
export function buildPhysicalGraph(
  topology: TopologyModel,
  inventory: AtomicInventory,
  rigId: string,
): PhysicalGraph {
  const nodes: PhysicalNode[] = [];
  const edges: PhysicalEdge[] = [];
  let edgeIdCounter = 0;

  // Build physical nodes from topology layers
  for (const layer of topology.layers) {
    for (const node of layer.nodes) {
      const portSchema = resolveNodePortSchema(node, inventory);
      const maxCurrentA = resolveNodeMaxCurrent(node, inventory);

      nodes.push({
        id: node.id,
        label: node.label,
        type: node.type,
        portSchema,
        maxCurrentA,
        x: 0,
        y: 0,
        width: 120,
        height: 60,
      });
    }
  }

  // Generate physical edges for each logical edge
  for (const logicalEdge of topology.edges) {
    const fromNode = nodes.find((n) => n.id === logicalEdge.from);
    const toNode = nodes.find((n) => n.id === logicalEdge.to);
    if (!fromNode || !toNode) continue;

    const maxCurrentA = Math.max(1, Math.round(logicalEdge.flowW / Math.max(topology.systemVoltage, 12)));
    const cableMm2 = autoCalculateCableSize(maxCurrentA);
    const fuseA = autoCalculateFuseRating(maxCurrentA);
    const lengthM = getDefaultLength(fromNode.type, toNode.type);
    const sharedNegative = fromNode.portSchema.sharedNegative || toNode.portSchema.sharedNegative;

    // Select fuse type based on current — no blade fuses on power components
    const derivedFuseType = fuseA >= 200 ? "class_t" : fuseA >= 80 ? "anl" : "midi";

    // Generate positive wire
    const positiveEdge: PhysicalEdge = {
      id: `pe-${edgeIdCounter++}`,
      logicalEdgeId: `${logicalEdge.from}-${logicalEdge.to}`,
      fromNodeId: logicalEdge.from,
      fromPort: resolvePort(fromNode, toNode, true, false),
      toNodeId: logicalEdge.to,
      toPort: resolvePort(toNode, fromNode, false, false),
      cableMm2,
      lengthM,
      fuseA,
      fuseType: derivedFuseType,
      fuseLocation: "near source",
      color: getCableColor(fromNode.type, toNode.type, false),
      sharedNegative: false,
      inferred: true,
      status: "ok",
    };
    edges.push(positiveEdge);

    // Generate negative wire (skip if shared negative at destination)
    const negativeToPort = resolvePort(toNode, fromNode, false, true);
    const isSharedNeg = toNode.portSchema.sharedNegative && isNegativePort(negativeToPort);

    if (!isSharedNeg) {
      const negativeEdge: PhysicalEdge = {
        id: `pe-${edgeIdCounter++}`,
        logicalEdgeId: `${logicalEdge.from}-${logicalEdge.to}-neg`,
        fromNodeId: logicalEdge.from,
        fromPort: resolvePort(fromNode, toNode, true, true),
        toNodeId: logicalEdge.to,
        toPort: negativeToPort,
        cableMm2,
        lengthM,
        fuseA,
        fuseType: derivedFuseType,
        fuseLocation: "near source",
        color: "black",
        sharedNegative: false,
        inferred: true,
        status: "ok",
      };
      edges.push(negativeEdge);
    } else {
      // Shared negative: add a single shared negative wire
      const sharedNegEdge: PhysicalEdge = {
        id: `pe-${edgeIdCounter++}`,
        logicalEdgeId: `${logicalEdge.from}-${logicalEdge.to}-shared-neg`,
        fromNodeId: logicalEdge.from,
        fromPort: resolvePort(fromNode, toNode, true, true),
        toNodeId: logicalEdge.to,
        toPort: negativeToPort,
        cableMm2,
        lengthM,
        fuseA,
        fuseType: derivedFuseType,
        fuseLocation: "near battery",
        color: "black",
        sharedNegative: true,
        inferred: true,
        status: "ok",
      };
      edges.push(sharedNegEdge);
    }
  }

  return { nodes, edges, rigId };
}

// ── Node resolution helpers ─────────────────────────────────────────────────

function resolveNodePortSchema(node: TopologyNode, inventory: AtomicInventory): PortSchema {
  switch (node.type) {
    case "source_solar": {
      const arr = inventory.solarArrays.find((a) => a.id === node.id);
      return arr?.portSchema ?? {
        positive: [{ id: "pv_pos", label: "PV+", group: "pv", direction: "output" }],
        negative: [{ id: "pv_neg", label: "PV-", group: "pv", direction: "output" }],
      };
    }
    case "converter_mppt":
    case "converter_dual":
    case "converter_dcdc":
    case "converter_all_in_one":
    case "power_hub": {
      const ctrl = inventory.chargeControllers.find((c) => c.id === node.id);
      return ctrl?.portSchema ?? getChargeControllerPortSchema(ctrl?.controllerType ?? "mppt");
    }
    case "battery": {
      const bat = inventory.batteries[0];
      return bat?.portSchema ?? getBatteryPortSchema();
    }
    case "inverter":
    case "inverter_charger": {
      const inv = inventory.inverters.find((i) => i.id === node.id);
      return inv?.portSchema ?? getInverterPortSchema(inv?.inverterType ?? "inverter");
    }
    case "busbar": {
      return {
        positive: [
          { id: "batt_pos", label: "From Battery", group: "battery", direction: "input" },
          { id: "dist_1", label: "Dist 1", group: "dist", direction: "output" },
          { id: "dist_2", label: "Dist 2", group: "dist", direction: "output" },
          { id: "dist_3", label: "Dist 3", group: "dist", direction: "output" },
        ],
        negative: [
          { id: "batt_neg", label: "From Battery", group: "battery", direction: "input" },
          { id: "dist_1", label: "Dist 1", group: "dist", direction: "output" },
          { id: "dist_2", label: "Dist 2", group: "dist", direction: "output" },
          { id: "dist_3", label: "Dist 3", group: "dist", direction: "output" },
        ],
      };
    }
    case "combiner_box": {
      return {
        positive: [
          { id: "string_1_pos", label: "String 1+", group: "in", direction: "input" },
          { id: "string_2_pos", label: "String 2+", group: "in", direction: "input" },
          { id: "string_3_pos", label: "String 3+", group: "in", direction: "input" },
          { id: "combined_pos", label: "Combined+", group: "out", direction: "output" },
        ],
        negative: [
          { id: "common_neg", label: "NEG", group: "batt", direction: "output" },
        ],
        sharedNegative: true,
      };
    }
    default:
      return { positive: [], negative: [] };
  }
}

function resolveNodeMaxCurrent(node: TopologyNode, inventory: AtomicInventory): number {
  switch (node.type) {
    case "source_solar": {
      const arr = inventory.solarArrays.find((a) => a.id === node.id);
      return arr ? arr.wattsPerPanel * arr.qty / 12 : 0;
    }
    case "converter_mppt":
    case "converter_dual":
    case "converter_dcdc":
    case "converter_all_in_one":
    case "power_hub": {
      const ctrl = inventory.chargeControllers.find((c) => c.id === node.id);
      return ctrl?.maxChargeA ?? 0;
    }
    case "battery": {
      const bat = inventory.batteries[0];
      return bat ? bat.maxDischargeA ?? bat.nominalAh : 0;
    }
    case "inverter":
    case "inverter_charger": {
      const inv = inventory.inverters.find((i) => i.id === node.id);
      return inv ? Math.round(inv.continuousW / 12) : 0;
    }
    default:
      return 0;
  }
}