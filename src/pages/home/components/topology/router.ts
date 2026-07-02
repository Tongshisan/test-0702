import type { Point, Rect, WireRoute, WireCrossing, ConnectionPoint } from "./types";
import {
  WIRE_MARGIN,
  MIN_SEGMENT_LENGTH,
} from "./constants";

function moveInDirection(p: Point, dir: string, dist: number): Point {
  switch (dir) {
    case "up": return { x: p.x, y: p.y - dist };
    case "down": return { x: p.x, y: p.y + dist };
    case "left": return { x: p.x - dist, y: p.y };
    case "right": return { x: p.x + dist, y: p.y };
    default: return { ...p };
  }
}

function opposite(dir: string): string {
  switch (dir) {
    case "up": return "down";
    case "down": return "up";
    case "left": return "right";
    case "right": return "left";
    default: return dir;
  }
}

function sideToDirection(side: string): string {
  switch (side) {
    case "top": return "up";
    case "bottom": return "down";
    case "left": return "left";
    case "right": return "right";
    default: return "down";
  }
}

/* ── Route quality: detect backtracking double-bends ─────────── */

/** True when two parallel outer segments go in OPPOSITE directions (backtrack) */
function hasDoubleBend(points: Point[]): boolean {
  if (points.length < 4) return false;

  const segs: Array<{ dx: number; dy: number; axis: "h" | "v"; len: number }> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.abs(dx) + Math.abs(dy);
    if (len < 0.5) continue;
    const axis = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
    segs.push({ dx, dy, axis, len });
  }

  const merged: typeof segs = [];
  for (const seg of segs) {
    const last = merged[merged.length - 1];
    if (last && last.axis === seg.axis) {
      last.dx += seg.dx;
      last.dy += seg.dy;
      last.len += seg.len;
    } else {
      merged.push({ ...seg });
    }
  }

  for (let i = 0; i < merged.length - 2; i++) {
    const a = merged[i];
    const b = merged[i + 1];
    const c = merged[i + 2];
    if (a.axis === c.axis && a.axis !== b.axis) {
      // Only flag when outer parallel segments go in opposite directions
      const aDir = a.axis === "h" ? Math.sign(a.dx) : Math.sign(a.dy);
      const cDir = c.axis === "h" ? Math.sign(c.dx) : Math.sign(c.dy);
      if (aDir !== 0 && cDir !== 0 && aDir !== cDir) {
        const tiny = WIRE_MARGIN * 1.5;
        if (a.len < tiny && c.len >= tiny) continue;
        if (c.len < tiny && a.len >= tiny) continue;
        return true;
      }
    }
  }

  return false;
}

/** Score a route: lower = better. Penalises length and backtracking. */
function scoreRoute(points: Point[]): number {
  let length = 0;
  let tinyPenalty = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const seg = Math.abs(points[i].x - points[i + 1].x) + Math.abs(points[i].y - points[i + 1].y);
    length += seg;
    if (points.length > 2 && seg > 0 && seg < MIN_SEGMENT_LENGTH) {
      tinyPenalty += 1000;
    }
  }
  if (hasDoubleBend(points)) return length + 5000 + tinyPenalty;
  return length + tinyPenalty;
}

/** True when two connection points face each other (right↔left or top↔bottom) */
function isFacing(fromSide: string, toSide: string): boolean {
  return (fromSide === "right" && toSide === "left") ||
         (fromSide === "left" && toSide === "right") ||
         (fromSide === "top" && toSide === "bottom") ||
         (fromSide === "bottom" && toSide === "top");
}

/** Clamp a stub point so it never overshoots the midpoint */
function clampStub(
  point: Point,
  side: string,
  midX: number,
  midY: number,
): Point {
  let { x, y } = point;
  if (side === "right" && x > midX) x = midX;
  if (side === "left" && x < midX) x = midX;
  if (side === "top" && y < midY) y = midY;
  if (side === "bottom" && y > midY) y = midY;
  return { x, y };
}

/** True when first segment from side goes away from the card (not into it) */
function isValidFirstSegment(from: ConnectionPoint, next: Point): boolean {
  switch (from.side) {
    case "top": return next.y <= from.y;
    case "bottom": return next.y >= from.y;
    case "left": return next.x <= from.x;
    case "right": return next.x >= from.x;
    default: return true;
  }
}

/** True when last segment approaches the target from the correct side direction */
function isValidLastSegment(prev: Point, to: ConnectionPoint): boolean {
  switch (to.side) {
    case "top": return prev.y <= to.y;
    case "bottom": return prev.y >= to.y;
    case "left": return prev.x <= to.x;
    case "right": return prev.x >= to.x;
    default: return true;
  }
}

const STRAIGHT_SNAP = 20; // px — nearly-aligned wires snap to straight

/**
 * Midpoint elbow routing.
 * Every route uses a shared segment at ~50% between cards.
 * Facing sides: 3 segments (2 bends) with shared midpoint segment.
 * Mixed sides: 3-segment midpoint options only — no exit stubs creating staircases.
 * Nearly-straight pairs snap to a clean straight line.
 */
export function routeMidpoint(
  fromPoint: ConnectionPoint,
  toPoint: ConnectionPoint,
): Point[] {
  const midX = (fromPoint.x + toPoint.x) / 2;
  const midY = (fromPoint.y + toPoint.y) / 2;

  const fromVertical = fromPoint.side === "left" || fromPoint.side === "right";
  const toVertical = toPoint.side === "left" || toPoint.side === "right";
  const fromHorizontal = fromPoint.side === "top" || fromPoint.side === "bottom";
  const toHorizontal = toPoint.side === "top" || toPoint.side === "bottom";

  // ── Facing sides: straight through with shared segment at midpoint ──
  if (isFacing(fromPoint.side, toPoint.side)) {
    if (fromVertical && toVertical) {
      // Snap to straight horizontal when nearly aligned
      if (Math.abs(fromPoint.y - toPoint.y) <= STRAIGHT_SNAP) {
        return [fromPoint, toPoint];
      }
      return [
        fromPoint,
        { x: midX, y: fromPoint.y },
        { x: midX, y: toPoint.y },
        toPoint,
      ];
    }
    if (fromHorizontal && toHorizontal) {
      // Snap to straight vertical when nearly aligned
      if (Math.abs(fromPoint.x - toPoint.x) <= STRAIGHT_SNAP) {
        return [fromPoint, toPoint];
      }
      return [
        fromPoint,
        { x: fromPoint.x, y: midY },
        { x: toPoint.x, y: midY },
        toPoint,
      ];
    }
  }

  // ── Mixed sides: generate clean 3-segment midpoint candidates ──
  const candidates: Point[][] = [];

  // Straight-line candidates when nearly aligned on one axis
  if (Math.abs(fromPoint.y - toPoint.y) <= STRAIGHT_SNAP) {
    const straight = [fromPoint, toPoint];
    if (isValidFirstSegment(fromPoint, toPoint) && isValidLastSegment(fromPoint, toPoint)) {
      candidates.push(straight);
    }
  }
  if (Math.abs(fromPoint.x - toPoint.x) <= STRAIGHT_SNAP) {
    const straight = [fromPoint, toPoint];
    if (isValidFirstSegment(fromPoint, toPoint) && isValidLastSegment(fromPoint, toPoint)) {
      candidates.push(straight);
    }
  }

  // Route A: shared vertical at midX — snap to straight if the vertical run is tiny
  const dy = Math.abs(fromPoint.y - toPoint.y);
  if (dy <= STRAIGHT_SNAP) {
    const avgY = (fromPoint.y + toPoint.y) / 2;
    const routeASnap: Point[] = [fromPoint, { x: midX, y: avgY }, toPoint];
    if (isValidFirstSegment(fromPoint, routeASnap[1]) && isValidLastSegment(routeASnap[1], toPoint)) {
      candidates.push(routeASnap);
    }
  } else {
    const routeA: Point[] = [
      fromPoint,
      { x: midX, y: fromPoint.y },
      { x: midX, y: toPoint.y },
      toPoint,
    ];
    if (isValidFirstSegment(fromPoint, routeA[1]) && isValidLastSegment(routeA[2], toPoint)) {
      candidates.push(routeA);
    }
  }

  // Route B: shared horizontal at midY — snap to straight if the horizontal run is tiny
  const dx = Math.abs(fromPoint.x - toPoint.x);
  if (dx <= STRAIGHT_SNAP) {
    const avgX = (fromPoint.x + toPoint.x) / 2;
    const routeBSnap: Point[] = [fromPoint, { x: avgX, y: midY }, toPoint];
    if (isValidFirstSegment(fromPoint, routeBSnap[1]) && isValidLastSegment(routeBSnap[1], toPoint)) {
      candidates.push(routeBSnap);
    }
  } else {
    const routeB: Point[] = [
      fromPoint,
      { x: fromPoint.x, y: midY },
      { x: toPoint.x, y: midY },
      toPoint,
    ];
    if (isValidFirstSegment(fromPoint, routeB[1]) && isValidLastSegment(routeB[2], toPoint)) {
      candidates.push(routeB);
    }
  }

  // Route C: single-bend L-shape (midpoint-leaning corner)
  const routeC: Point[] = [
    fromPoint,
    { x: toPoint.x, y: fromPoint.y },
    toPoint,
  ];
  if (isValidFirstSegment(fromPoint, routeC[1]) && isValidLastSegment(routeC[1], toPoint)) {
    candidates.push(routeC);
  }

  const routeD: Point[] = [
    fromPoint,
    { x: fromPoint.x, y: toPoint.y },
    toPoint,
  ];
  if (isValidFirstSegment(fromPoint, routeD[1]) && isValidLastSegment(routeD[1], toPoint)) {
    candidates.push(routeD);
  }

  // ── Fallback: minimal stub + direct corner ──
  if (candidates.length === 0) {
    const startDir = sideToDirection(fromPoint.side);
    const stub = moveInDirection(fromPoint, startDir, WIRE_MARGIN);
    const corner = { x: toPoint.x, y: stub.y };
    return [fromPoint, stub, corner, toPoint];
  }

  let best = candidates[0];
  let bestScore = scoreRoute(best);
  for (const c of candidates.slice(1)) {
    const s = scoreRoute(c);
    if (s < bestScore) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

/** Kept for backward compat with override re-routing in TopologyPowerDiagram */
export function routeOrthogonal(
  fromPoint: ConnectionPoint,
  toPoint: ConnectionPoint,
  _obstacles: Rect[],
): Point[] {
  return routeMidpoint(fromPoint, toPoint);
}

export function buildWireRoutes(
  edges: import("@/lib/topologyModel").TopologyEdge[],
  nodePositions: Map<string, import("./types").NodePosition>,
  nodeSizes: Map<string, { width: number; height: number }>,
  getConnectionPoints: (nodeId: string) => ConnectionPoint[],
): WireRoute[] {
  const routes: WireRoute[] = [];

  for (const edge of edges) {
    const fromPoints = getConnectionPoints(edge.from);
    const toPoints = getConnectionPoints(edge.to);
    if (fromPoints.length === 0 || toPoints.length === 0) continue;

    // Find best connection point pair using route quality (not just distance)
    let bestPair: { from: ConnectionPoint; to: ConnectionPoint; score: number } | null = null;

    for (const fp of fromPoints) {
      for (const tp of toPoints) {
        const dx = tp.x - fp.x;
        const dy = tp.y - fp.y;
        let blocked = false;

        // Prefer points that face toward each other
        if (fp.side === "right" && dx < 0) blocked = true;
        if (fp.side === "left" && dx > 0) blocked = true;
        if (fp.side === "bottom" && dy < 0) blocked = true;
        if (fp.side === "top" && dy > 0) blocked = true;
        if (tp.side === "right" && dx > 0) blocked = true;
        if (tp.side === "left" && dx < 0) blocked = true;
        if (tp.side === "bottom" && dy > 0) blocked = true;
        if (tp.side === "top" && dy < 0) blocked = true;

        if (blocked) continue;

        const points = routeMidpoint(fp, tp);
        const score = scoreRoute(points);

        if (!bestPair || score < bestPair.score) {
          bestPair = { from: fp, to: tp, score };
        }
      }
    }

    // Fallback: closest pair regardless of direction (still score by quality)
    if (!bestPair) {
      for (const fp of fromPoints) {
        for (const tp of toPoints) {
          const points = routeMidpoint(fp, tp);
          const score = scoreRoute(points);
          if (!bestPair || score < bestPair.score) {
            bestPair = { from: fp, to: tp, score };
          }
        }
      }
    }

    if (!bestPair) continue;

    const points = routeMidpoint(bestPair.from, bestPair.to);

    routes.push({
      edge,
      points,
      fromPoint: bestPair.from,
      toPoint: bestPair.to,
    });
  }

  return routes;
}

function isPointInRect(p: Point, r: Rect): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

export function findWireCrossings(routes: WireRoute[]): WireCrossing[] {
  const crossings: WireCrossing[] = [];

  interface Segment {
    wireIndex: number;
    p1: Point;
    p2: Point;
    isHorizontal: boolean;
  }

  const segments: Segment[] = [];

  for (let i = 0; i < routes.length; i++) {
    const pts = routes[i].points;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      if (Math.abs(a.x - b.x) < 0.5) {
        segments.push({ wireIndex: i, p1: a, p2: b, isHorizontal: false });
      } else if (Math.abs(a.y - b.y) < 0.5) {
        segments.push({ wireIndex: i, p1: a, p2: b, isHorizontal: true });
      }
    }
  }

  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const s1 = segments[i];
      const s2 = segments[j];
      if (s1.wireIndex === s2.wireIndex) continue;
      if (s1.isHorizontal === s2.isHorizontal) continue;

      const h = s1.isHorizontal ? s1 : s2;
      const v = s1.isHorizontal ? s2 : s1;

      const hy = h.p1.y;
      const vx = v.p1.x;
      const hMinX = Math.min(h.p1.x, h.p2.x);
      const hMaxX = Math.max(h.p1.x, h.p2.x);
      const vMinY = Math.min(v.p1.y, v.p2.y);
      const vMaxY = Math.max(v.p1.y, v.p2.y);

      if (vx > hMinX && vx < hMaxX && hy > vMinY && hy < vMaxY) {
        // Skip crossings near endpoints
        const nearEndpoint = (p: Point) => {
          for (const route of routes) {
            for (const pt of [route.fromPoint, route.toPoint]) {
              if (Math.abs(pt.x - p.x) < 2 && Math.abs(pt.y - p.y) < 2) return true;
            }
          }
          return false;
        };

        if (nearEndpoint({ x: vx, y: hy })) continue;

        crossings.push({
          x: vx,
          y: hy,
          wireA: Math.min(s1.wireIndex, s2.wireIndex),
          wireB: Math.max(s1.wireIndex, s2.wireIndex),
          priority: s1.isHorizontal ? 0 : 1,
        });
      }
    }
  }

  return crossings;
}

export function snapToConnectionPoint(
  x: number,
  y: number,
  allPoints: ConnectionPoint[],
  threshold: number,
): ConnectionPoint | null {
  let best: ConnectionPoint | null = null;
  let bestDist = threshold;

  for (const pt of allPoints) {
    const dist = Math.sqrt((pt.x - x) ** 2 + (pt.y - y) ** 2);
    if (dist < bestDist) {
      bestDist = dist;
      best = pt;
    }
  }

  return best;
}