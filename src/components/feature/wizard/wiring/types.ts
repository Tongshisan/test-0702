/**
 * wiring/types.ts
 * Shared types for the wizard wiring diagram.
 */

import type { ValidationIssue, AtomicBattery, AtomicSolarArray } from "@/lib/atomicComponents";

export type ComponentType = "solar" | "battery" | "mppt" | "inverter" | "dcdc" | "shore" | "integrated" | "ac_charger" | "monitoring";

export type DiagramNodeType =
  | ComponentType
  | "dc_loads"
  | "ac_loads"
  | "busbar_pos"
  | "busbar_neg"
  | "fuse"
  | "breaker"
  | "ground"
  | "disconnect"
  | "combiner";

export interface Terminal {
  id: string;
  /** X offset from node.x */
  x: number;
  /** Y offset from node.y */
  y: number;
  side: "N" | "S" | "E" | "W";
  /** Optional label shown next to the terminal dot */
  label?: string;
}

export interface DiagramNode {
  id: string;
  type: DiagramNodeType;
  label: string;
  sublabel: string;
  icon: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isNew?: boolean;
  imageUrl?: string | null;
  warnings: ValidationIssue[];
  batteryTopology?: { seriesCount: number; parallelCount: number; qty: number };
  solarTopology?: { seriesCount: number; parallelCount: number; qty: number; voc: number | null; isc: number | null };
  /** Which move group this node belongs to */
  groupId?: string;
  /** Connection terminals on each edge of the node */
  terminals?: Terminal[];
}

export interface WireSegment {
  id: string;
  x1: number; y1: number; x2: number; y2: number;
  color: string;
  label?: string;
  dashed?: boolean;
  hasFuse?: boolean;
  fuseLabel?: string;
  fuseRating?: number;
  wireGauge?: string;
  ampacity?: number;
  /** Orthogonal waypoints between (x1,y1) and (x2,y2) */
  waypoints?: Array<{ x: number; y: number }>;
  /** Where along the wire (0–1) the inline fuse sits. Default 0.5. */
  fuseOffset?: number;
}

export interface HoverInfo {
  x: number;
  y: number;
  title: string;
  lines: string[];
}

export interface ProductSuggestion {
  result: import("@/hooks/useComponentSearch").ComponentResult;
  type: ComponentType;
}

export const TYPE_META: Record<ComponentType, { icon: string; color: string; label: string; bg: string }> = {
  solar:      { icon: "ri-sun-line",              color: "var(--color-warning)", label: "Solar",     bg: "var(--color-surface)" },
  battery:    { icon: "ri-battery-2-charge-line", color: "var(--color-success)", label: "Battery",   bg: "var(--color-surface)" },
  mppt:       { icon: "ri-cpu-line",              color: "var(--color-build)",   label: "MPPT",      bg: "var(--color-surface)" },
  inverter:   { icon: "ri-flashlight-line",       color: "var(--color-warning)", label: "Inverter",  bg: "var(--color-surface)" },
  dcdc:       { icon: "ri-charging-pile-line",    color: "var(--color-ink-muted)", label: "DC-DC",     bg: "var(--color-surface)" },
  shore:      { icon: "ri-plug-2-line",           color: "var(--color-ink-faint)", label: "Shore",     bg: "var(--color-surface)" },
  integrated: { icon: "ri-function-line",         color: "var(--color-build)",   label: "All-in-one",bg: "var(--color-surface)" },
  ac_charger: { icon: "ri-plug-line",             color: "var(--color-learn)",   label: "AC Charger",bg: "var(--color-surface)" },
  monitoring: { icon: "ri-dashboard-line",        color: "var(--color-learn)",   label: "Monitoring",bg: "var(--color-surface)" },
};