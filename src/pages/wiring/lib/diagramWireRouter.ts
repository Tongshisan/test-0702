/**
 * diagramWireRouter.ts — 90-degree orthogonal wire routing
 *
 * Adapted from the TopologyPowerDiagram router (routeMidpoint).
 * Every wire uses clean orthogonal bends — no bezier curves.
 * Parallel pos/neg pairs are offset side-by-side so they never overlap.
 */

import type { DiagramNode, EdgeSide, Point } from "./diagramTypes";

const STUB_LEN = 28;       // px — exit stub before first bend
const PAIR_GAP = 14;       // px — gap between parallel pos/neg wires
const STRAIGHT_SNAP = 16;  // px — snap nearly-aligned wires to straight
const INSET = 4;           // px — wires start inside the node so they emerge from within, not outside

// ── Geometry helpers ──────────────────────────────────────────────────────

function getConnectionPoint(
  node: DiagramNode,
  side: EdgeSide,
  offsetFraction: number,
  perpOffset: number,
): Point {
  const base = (() => {
    switch (side) {
      // Inset so wires appear to emerge FROM the box, not from outside it
      case "top":    return { x: node.x + node.width * offsetFraction, y: node.y + INSET };
      case "bottom": return { x: node.x + node.width * offsetFraction, y: node.y + node.height - INSET };
      case "left":   return { x: node.x + INSET, y: node.y + node.height * offsetFraction };
      case "right":  return { x: node.x + node.width - INSET, y: node.y + node.height * offsetFraction };
    }
  })();

  // Apply perpendicular offset for parallel wires
  switch (side) {
    case "top":
    case "bottom":
      return { x: base.x + perpOffset, y: base.y };
    case "left":
    case "right":
      return { x: base.x, y: base.y + perpOffset };
  }
}

function directionVector(side: EdgeSide): Point {
  switch (side) {
    case "top":    return { x: 0, y: -1 };
    case "bottom": return { x: 0, y: 1 };
    case "left":   return { x: -1, y: 0 };
    case "right":  return { x: 1, y: 0 };
  }
}

// ── 90-degree orthogonal routing (mirrors routeMidpoint from topology) ─────

function isFacing(a: EdgeSide, b: EdgeSide): boolean {
  return (a === "right" && b === "left") ||
         (a === "left" && b === "right") ||
         (a === "top" && b === "bottom") ||
         (a === "bottom" && b === "top");
}

function isValidFirstSegment(from: Point, fromSide: EdgeSide, next: Point): boolean {
  switch (fromSide) {
    case "top":    return next.y <= from.y;
    case "bottom": return next.y >= from.y;
    case "left":   return next.x <= from.x;
    case "right":  return next.x >= from.x;
    default: return true;
  }
}

function isValidLastSegment(prev: Point, toSide: EdgeSide, to: Point): boolean {
  switch (toSide) {
    case "top":    return prev.y <= to.y;
    case "bottom": return prev.y >= to.y;
    case "left":   return prev.x <= to.x;
    case "right":  return prev.x >= to.x;
    default: return true;
  }
}

function routeScore(points: Point[]): number {
  let len = 0;
  for (let i = 0; i < points.length - 1; i++) {
    len += Math.abs(points[i].x - points[i + 1].x) + Math.abs(points[i].y - points[i + 1].y);
  }
  return len;
}

/**
 * Route a 90-degree orthogonal path between two connection points.
 * Returns an array of corner points (including start and end).
 */
export function routeOrthogonal(
  from: Point,
  fromSide: EdgeSide,
  to: Point,
  toSide: EdgeSide,
): Point[] {
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  // ── Facing sides: straight through with shared midpoint ──
  if (isFacing(fromSide, toSide)) {
    const fromVert = fromSide === "left" || fromSide === "right";
    if (fromVert) {
      if (Math.abs(from.y - to.y) <= STRAIGHT_SNAP) {
        return [from, to];
      }
      return [from, { x: midX, y: from.y }, { x: midX, y: to.y }, to];
    } else {
      if (Math.abs(from.x - to.x) <= STRAIGHT_SNAP) {
        return [from, to];
      }
      return [from, { x: from.x, y: midY }, { x: to.x, y: midY }, to];
    }
  }

  // ── Mixed sides: try several candidates, pick shortest valid ──
  const candidates: Point[][] = [];

  // Straight if nearly aligned
  if (Math.abs(from.y - to.y) <= STRAIGHT_SNAP) {
    const s: Point[] = [from, to];
    if (isValidFirstSegment(from, fromSide, to) && isValidLastSegment(from, toSide, to)) candidates.push(s);
  }
  if (Math.abs(from.x - to.x) <= STRAIGHT_SNAP) {
    const s: Point[] = [from, to];
    if (isValidFirstSegment(from, fromSide, to) && isValidLastSegment(from, toSide, to)) candidates.push(s);
  }

  // Route A: shared vertical at midX
  const rA: Point[] = [from, { x: midX, y: from.y }, { x: midX, y: to.y }, to];
  if (isValidFirstSegment(from, fromSide, rA[1]) && isValidLastSegment(rA[2], toSide, to)) candidates.push(rA);

  // Route B: shared horizontal at midY
  const rB: Point[] = [from, { x: from.x, y: midY }, { x: to.x, y: midY }, to];
  if (isValidFirstSegment(from, fromSide, rB[1]) && isValidLastSegment(rB[2], toSide, to)) candidates.push(rB);

  // Route C: single-bend L (corner at (to.x, from.y))
  const rC: Point[] = [from, { x: to.x, y: from.y }, to];
  if (isValidFirstSegment(from, fromSide, rC[1]) && isValidLastSegment(rC[1], toSide, to)) candidates.push(rC);

  // Route D: single-bend L (corner at (from.x, to.y))
  const rD: Point[] = [from, { x: from.x, y: to.y }, to];
  if (isValidFirstSegment(from, fromSide, rD[1]) && isValidLastSegment(rD[1], toSide, to)) candidates.push(rD);

  if (candidates.length === 0) {
    // Fallback: minimal stub + corner
    const dir = directionVector(fromSide);
    const stub: Point = { x: from.x + dir.x * STUB_LEN, y: from.y + dir.y * STUB_LEN };
    const corner: Point = { x: to.x, y: stub.y };
    return [from, stub, corner, to];
  }

  let best = candidates[0];
  let bestScore = routeScore(best);
  for (const c of candidates.slice(1)) {
    const s = routeScore(c);
    if (s < bestScore) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

/**
 * Route a wire between two nodes with optional parallel pair offset.
 * Returns the array of corner points for the SVG polyline.
 */
export function routeWire(
  fromNode: DiagramNode,
  fromSide: EdgeSide,
  toNode: DiagramNode,
  toSide: EdgeSide,
  pairIndex: number,
  pairCount: number,
): Point[] {
  // Distribution of parallel wires along the edge
  const totalSpread = (pairCount - 1) * PAIR_GAP;
  const perpOffset = pairCount > 1
    ? -totalSpread / 2 + pairIndex * PAIR_GAP
    : 0;

  const from = getConnectionPoint(fromNode, fromSide, 0.5, perpOffset);
  const to = getConnectionPoint(toNode, toSide, 0.5, perpOffset);

  return routeOrthogonal(from, fromSide, to, toSide);
}

/**
 * Get the approximate midpoint of a routed wire path.
 * Uses the halfway point by segment length for inline fuse placement.
 */
export function getWireMidpoint(points: Point[]): Point {
  if (points.length < 2) return points[0] ?? { x: 0, y: 0 };

  // Compute total path length
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = Math.abs(points[i + 1].x - points[i].x);
    const dy = Math.abs(points[i + 1].y - points[i].y);
    segLengths.push(dx + dy);
    totalLen += dx + dy;
  }

  // Find the segment at half total length
  let acc = 0;
  const half = totalLen / 2;
  for (let i = 0; i < segLengths.length; i++) {
    if (acc + segLengths[i] >= half) {
      const t = (half - acc) / segLengths[i];
      return {
        x: Math.round(points[i].x + (points[i + 1].x - points[i].x) * t),
        y: Math.round(points[i].y + (points[i + 1].y - points[i].y) * t),
      };
    }
    acc += segLengths[i];
  }

  // Fallback: last point
  const last = points[points.length - 1];
  return { x: Math.round(last.x), y: Math.round(last.y) };
}

/** Convert routed points to SVG polyline points attribute */
export function pointsToSvg(points: Point[]): string {
  return points.map((p) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`).join(" ");
}