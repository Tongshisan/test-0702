import type { TopologyNode, TopologyEdge } from "@/lib/topologyModel";

export type Direction = "up" | "down" | "left" | "right";

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConnectionPointDef {
  id: string;
  side: "top" | "right" | "bottom" | "left";
  /** Normalized position along the edge (0-1) */
  position: number;
}

export interface ConnectionPoint {
  id: string;
  side: "top" | "right" | "bottom" | "left";
  x: number;
  y: number;
  nodeId: string;
}

export interface WireRoute {
  edge: TopologyEdge;
  points: Point[];
  fromPoint: ConnectionPoint;
  toPoint: ConnectionPoint;
}

export interface WireCrossing {
  x: number;
  y: number;
  wireA: number;
  wireB: number;
  priority: number;
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface DragState {
  nodeId: string;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  groupIds: string[];
}

export type WireDragState =
  | {
      type: "new";
      fromNodeId: string;
      fromPointId: string;
      mouseX: number;
      mouseY: number;
    }
  | {
      type: "existing";
      wireIndex: number;
      edgeKey: string;
      end: "from" | "to";
      mouseX: number;
      mouseY: number;
    }
  | null;

export interface WireConnectionOverride {
  edgeKey: string; // "fromId|toId"
  fromPointId?: string;
  toPointId?: string;
}