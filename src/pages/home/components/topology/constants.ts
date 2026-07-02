import type { ConnectionPointDef } from "./types";

export const PILL_WIDTH = 140;
export const PILL_HEIGHT = 80;
export const BATTERY_WIDTH = 220;
export const BATTERY_HEIGHT = 230;
export const NODE_GAP = 16;
export const ROW_HEIGHT = PILL_HEIGHT + NODE_GAP;
export const GRID_SPACING = 40;
export const WIRE_STROKE = 6;
export const WIRE_MARGIN = 20;
export const CHANNEL_SPACING = 12;
export const SNAP_DISTANCE = 16;
export const CORNER_RADIUS = 4;
export const DOT_RADIUS = 1.5;
export const DOT_HIGHLIGHT_RADIUS = 3;
export const DOT_HIT_RADIUS = 12;
export const WIRE_DOT_VISIBLE_RADIUS = 5;
export const WIRE_DOT_HIT_RADIUS = 14;
export const MIN_SEGMENT_LENGTH = 10;

export const CONNECTION_POINTS: ConnectionPointDef[] = [
  { id: "tl", side: "top", position: 0 },
  { id: "tc", side: "top", position: 0.5 },
  { id: "tr", side: "top", position: 1 },
  { id: "rc", side: "right", position: 0.5 },
  { id: "br", side: "bottom", position: 1 },
  { id: "bc", side: "bottom", position: 0.5 },
  { id: "bl", side: "bottom", position: 0 },
  { id: "lc", side: "left", position: 0.5 },
];

export const VALID_CONNECTIONS: Record<string, string[]> = {
  source_solar: ["converter_mppt", "converter_dual", "converter_all_in_one", "power_hub"],
  source_alternator: ["converter_dcdc", "converter_dual", "converter_all_in_one"],
  source_generator: ["battery"],
  source_shore: ["inverter_charger"],
  converter_mppt: ["battery"],
  converter_dual: ["battery"],
  converter_dcdc: ["battery"],
  converter_all_in_one: ["battery"],
  power_hub: ["battery"],
  battery: ["inverter", "inverter_charger", "dc_loads"],
  inverter: ["ac_loads"],
  inverter_charger: ["battery", "ac_loads"],
  dc_loads: [],
  ac_loads: [],
};

export function canConnect(fromType: string, toType: string): boolean {
  const valid = VALID_CONNECTIONS[fromType];
  if (!valid) return false;
  return valid.includes(toType);
}

export function getDefaultNodeSize(nodeType: string): { width: number; height: number } {
  if (nodeType === "battery") return { width: BATTERY_WIDTH, height: BATTERY_HEIGHT };
  return { width: PILL_WIDTH, height: PILL_HEIGHT };
}