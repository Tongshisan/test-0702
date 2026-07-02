/**
 * diagramTypes.ts — Wiring diagram data model
 *
 * Each DiagramNode represents a physical component on the canvas.
 * Nodes can be dragged, visibility toggled, and positions persisted.
 */

export type DiagramNodeType =
  | "solar_panel"
  | "mppt"
  | "dcdc"
  | "inverter"
  | "battery"
  | "busbar_pos"
  | "busbar_neg"
  | "dc_fuse_box"
  | "fuse"
  | "dc_loads"
  | "ac_loads"
  | "alternator"
  | "shore";

export interface DiagramNode {
  id: string;
  type: DiagramNodeType;
  label: string;
  sublabel: string;
  imageUrl: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Whether this component is visible on the diagram */
  visible: boolean;
  /** Title bar position: top or bottom of the card */
  titlePosition?: "top" | "bottom";
}

export type WirePolarity = "pos" | "neg" | "ground";

export type EdgeSide = "top" | "bottom" | "left" | "right";

export interface Point {
  x: number;
  y: number;
}

/** Persisted diagram state per rig */
export interface DiagramPersistedState {
  nodeKey: string;
  x: number;
  y: number;
  visible: boolean;
}