/**
 * gridLayout.ts
 *
 * Coordinate grid layout engine for topology and wiring diagrams.
 * Replaces flex-based nested layouts with explicit x,y positions.
 *
 * Grid columns:
 *   0: Sources
 *   1: Combiner Boxes (if present)
 *   2: Converters / Controllers
 *   3: Busbars (if present)
 *   4: Battery
 *   5: Inverter/Charger (center column)
 *   6: Inverters (pure)
 *   7: AC Loads
 *   8: DC Loads
 *
 * Grid rows: one per source entity. Multi-input controllers span rows.
 */

import type { TopologyModel, TopologyNode, TopologyEdge } from "@/lib/topologyModel";

export interface GridPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  col: number;
  row: number;
  rowSpan: number;
}

export interface GridLayout {
  nodes: Record<string, GridPosition>;
  edges: Array<{
    from: string;
    to: string;
    fromPos: GridPosition;
    toPos: GridPosition;
    edge: TopologyEdge;
    path: Array<{ x: number; y: number }>;
  }>;
  columns: number;
  rows: number;
  width: number;
  height: number;
}

// ── Layout constants ───────────────────────────────────────────────────────

const COL_WIDTH = 140;
const COL_GAP = 48;
const ROW_HEIGHT = 88;
const ROW_GAP = 16;
const NODE_WIDTH = 112;
const NODE_HEIGHT = 72;
const BATTERY_NODE_SIZE = 140;
const HEADER_HEIGHT = 24;

// ── Column assignment ────────────────────────────────────────────────────

function getNodeColumn(node: TopologyNode): number {
  switch (node.type) {
    case "source_solar":
    case "source_alternator":
    case "source_generator":
    case "source_shore":
      return 0;
    case "combiner_box":
      return 1;
    case "converter_mppt":
    case "converter_dual":
    case "converter_dcdc":
    case "converter_all_in_one":
    case "power_hub":
      return 2;
    case "busbar":
      return 3;
    case "battery":
      return 4;
    case "inverter_charger":
      return 5;
    case "inverter":
      return 6;
    case "ac_loads":
      return 7;
    case "dc_loads":
      return 8;
    default:
      return 2;
  }
}

// ── Row assignment ───────────────────────────────────────────────────────

function assignRows(model: TopologyModel): Map<string, number> {
  const rowMap = new Map<string, number>();
  let currentRow = 0;

  // Assign sources to rows in order
  const sourceOrder = [
    ...model.sourceNodes.filter((s) => s.type === "source_solar"),
    ...model.sourceNodes.filter((s) => s.type === "source_alternator"),
    ...model.sourceNodes.filter((s) => s.type === "source_generator"),
    ...model.sourceNodes.filter((s) => s.type === "source_shore"),
  ];

  for (const src of sourceOrder) {
    rowMap.set(src.id, currentRow);
    currentRow++;
  }

  // If no sources, at least one row
  if (currentRow === 0) currentRow = 1;

  // Assign converters to rows based on their source
  for (const conv of model.converterNodes) {
    if (conv.sourceIds && conv.sourceIds.length > 0) {
      // Find the row of the first source
      const firstSourceRow = rowMap.get(conv.sourceIds[0]) ?? 0;
      rowMap.set(conv.id, firstSourceRow);
    } else {
      rowMap.set(conv.id, 0);
    }
  }

  // Assign battery to middle row (spans all)
  const totalRows = Math.max(currentRow, 1);
  const batteryRow = Math.floor(totalRows / 2);
  rowMap.set("battery", batteryRow);

  // Assign inverter/charger to battery row
  for (const inv of model.centerInverterNodes) {
    rowMap.set(inv.id, batteryRow);
  }

  // Assign pure inverters to battery row
  for (const inv of model.inverterNodes) {
    rowMap.set(inv.id, batteryRow);
  }

  // Assign loads
  if (model.acLoadNode) {
    rowMap.set(model.acLoadNode.id, batteryRow);
  }
  if (model.dcLoadNode) {
    rowMap.set(model.dcLoadNode.id, batteryRow);
  }

  // Assign busbars to span all rows
  for (const layer of model.layers) {
    for (const node of layer.nodes) {
      if (node.type === "busbar") {
        rowMap.set(node.id, 0); // busbars span all, anchored at row 0
      }
      if (node.type === "combiner_box") {
        // combiner boxes sit between source and converter
        const linkedSource = model.sourceNodes.find((s) => s.feedsConverterId && model.converterNodes.find((c) => c.id === s.feedsConverterId));
        rowMap.set(node.id, linkedSource ? (rowMap.get(linkedSource.id) ?? 0) : 0);
      }
    }
  }

  return rowMap;
}

// ── Grid layout builder ──────────────────────────────────────────────────

export function buildGridLayout(model: TopologyModel): GridLayout {
  const rowMap = assignRows(model);
  const positions: Record<string, GridPosition> = {};

  // Collect all nodes from layers
  const allNodes: TopologyNode[] = [];
  for (const layer of model.layers) {
    allNodes.push(...layer.nodes);
  }

  // Determine total rows
  const maxRow = Math.max(...Array.from(rowMap.values()), 0);
  const totalRows = maxRow + 1;

  // Determine active columns
  const activeCols = new Set<number>();
  for (const node of allNodes) {
    activeCols.add(getNodeColumn(node));
  }
  // Always include battery column
  activeCols.add(4);

  // Sort columns and create a mapping from logical column to visible column index
  const sortedCols = Array.from(activeCols).sort((a, b) => a - b);
  const colIndexMap = new Map<number, number>();
  sortedCols.forEach((col, idx) => colIndexMap.set(col, idx));

  const visibleColumns = sortedCols.length;

  // Calculate positions
  for (const node of allNodes) {
    const col = getNodeColumn(node);
    const visibleCol = colIndexMap.get(col) ?? 0;
    const row = rowMap.get(node.id) ?? 0;
    const rowSpan = node.rowSpan ?? 1;

    const x = HEADER_HEIGHT + visibleCol * (COL_WIDTH + COL_GAP);
    const y = HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP);

    const width = node.type === "battery" ? BATTERY_NODE_SIZE : NODE_WIDTH;
    const height = node.type === "battery"
      ? BATTERY_NODE_SIZE
      : rowSpan > 1
        ? rowSpan * ROW_HEIGHT + (rowSpan - 1) * ROW_GAP
        : NODE_HEIGHT;

    positions[node.id] = {
      x,
      y,
      width,
      height,
      col: visibleCol,
      row,
      rowSpan,
    };
  }

  // Also position battery node if not in layers
  if (model.batteryNode && !positions[model.batteryNode.id]) {
    const visibleCol = colIndexMap.get(4) ?? 2;
    const row = rowMap.get("battery") ?? 0;
    positions[model.batteryNode.id] = {
      x: HEADER_HEIGHT + visibleCol * (COL_WIDTH + COL_GAP),
      y: HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP),
      width: BATTERY_NODE_SIZE,
      height: BATTERY_NODE_SIZE,
      col: visibleCol,
      row,
      rowSpan: totalRows,
    };
  }

  // Position AC/DC load nodes if not in layers
  if (model.acLoadNode && !positions[model.acLoadNode.id]) {
    const visibleCol = colIndexMap.get(7) ?? (visibleColumns - 1);
    const row = rowMap.get(model.acLoadNode.id) ?? 0;
    positions[model.acLoadNode.id] = {
      x: HEADER_HEIGHT + visibleCol * (COL_WIDTH + COL_GAP),
      y: HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP),
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      col: visibleCol,
      row,
      rowSpan: 1,
    };
  }

  if (model.dcLoadNode && !positions[model.dcLoadNode.id]) {
    const visibleCol = colIndexMap.get(8) ?? (visibleColumns - 1);
    const row = rowMap.get(model.dcLoadNode.id) ?? 0;
    positions[model.dcLoadNode.id] = {
      x: HEADER_HEIGHT + visibleCol * (COL_WIDTH + COL_GAP),
      y: HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP),
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      col: visibleCol,
      row,
      rowSpan: 1,
    };
  }

  // Build edge paths
  const layoutEdges = model.edges.map((edge) => {
    const fromPos = positions[edge.from];
    const toPos = positions[edge.to];
    if (!fromPos || !toPos) return null;

    // Simple path: from right edge of source to left edge of target
    const path: Array<{ x: number; y: number }> = [];

    const fromX = fromPos.x + fromPos.width;
    const fromY = fromPos.y + fromPos.height / 2;
    const toX = toPos.x;
    const toY = toPos.y + toPos.height / 2;

    const midX = (fromX + toX) / 2;

    if (Math.abs(fromY - toY) < 4) {
      // Straight horizontal line
      path.push({ x: fromX, y: fromY });
      path.push({ x: toX, y: toY });
    } else {
      // L-shaped: horizontal → vertical → horizontal
      path.push({ x: fromX, y: fromY });
      path.push({ x: midX, y: fromY });
      path.push({ x: midX, y: toY });
      path.push({ x: toX, y: toY });
    }

    return {
      from: edge.from,
      to: edge.to,
      fromPos,
      toPos,
      edge,
      path,
    };
  }).filter(Boolean) as GridLayout["edges"];

  const totalWidth = visibleColumns * (COL_WIDTH + COL_GAP) + HEADER_HEIGHT * 2;
  const totalHeight = totalRows * (ROW_HEIGHT + ROW_GAP) + HEADER_HEIGHT * 2;

  return {
    nodes: positions,
    edges: layoutEdges,
    columns: visibleColumns,
    rows: totalRows,
    width: totalWidth,
    height: totalHeight,
  };
}

// ── Grid layout for physical graph ───────────────────────────────────────

export function buildPhysicalGridLayout(
  physicalNodes: Array<{ id: string; type: string; x: number; y: number; width: number; height: number }>,
  physicalEdges: Array<{ fromNodeId: string; toNodeId: string; color: string }>,
): GridLayout {
  const positions: Record<string, GridPosition> = {};

  for (const node of physicalNodes) {
    positions[node.id] = {
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
      col: 0,
      row: 0,
      rowSpan: 1,
    };
  }

  const layoutEdges = physicalEdges.map((edge) => {
    const fromPos = positions[edge.fromNodeId];
    const toPos = positions[edge.toNodeId];
    if (!fromPos || !toPos) return null;

    const fromX = fromPos.x + fromPos.width;
    const fromY = fromPos.y + fromPos.height / 2;
    const toX = toPos.x;
    const toY = toPos.y + toPos.height / 2;

    const path: Array<{ x: number; y: number }> = [];
    const midX = (fromX + toX) / 2;

    if (Math.abs(fromY - toY) < 4) {
      path.push({ x: fromX, y: fromY });
      path.push({ x: toX, y: toY });
    } else {
      path.push({ x: fromX, y: fromY });
      path.push({ x: midX, y: fromY });
      path.push({ x: midX, y: toY });
      path.push({ x: toX, y: toY });
    }

    return {
      from: edge.fromNodeId,
      to: edge.toNodeId,
      fromPos,
      toPos,
      edge: { from: edge.fromNodeId, to: edge.toNodeId, active: true, color: edge.color, flowW: 0 },
      path,
    };
  }).filter(Boolean) as GridLayout["edges"];

  return {
    nodes: positions,
    edges: layoutEdges,
    columns: 0,
    rows: 0,
    width: 0,
    height: 0,
  };
}