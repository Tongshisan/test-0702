/**
 * diagramLayout.ts — Auto-generate diagram nodes and wires from inventory
 *
 * Builds a complete set of DiagramNodes from the rig's AtomicInventory,
 * then connects them with WireSpecs based on electrical topology.
 * Visibility and positions are managed externally (persisted to Supabase).
 */

import type { DiagramNode, DiagramNodeType, WirePolarity } from "./diagramTypes";
import type { AtomicInventory } from "@/lib/atomicComponents";

export const CANVAS_W = 1400;
export const CANVAS_H = 900;

// Node size by type (width x height in px)
const NODE_SIZES: Record<DiagramNodeType, { w: number; h: number }> = {
  solar_panel:  { w: 155, h: 190 },
  mppt:         { w: 165, h: 120 },
  dcdc:         { w: 140, h: 90 },
  inverter:     { w: 195, h: 110 },
  battery:      { w: 185, h: 120 },
  busbar_pos:   { w: 200, h: 40 },
  busbar_neg:   { w: 200, h: 40 },
  dc_fuse_box:  { w: 125, h: 90 },
  fuse:         { w: 50, h: 28 },
  dc_loads:     { w: 125, h: 90 },
  ac_loads:     { w: 125, h: 90 },
  alternator:   { w: 135, h: 90 },
  shore:        { w: 135, h: 75 },
};

export function getNodeSize(type: DiagramNodeType): { w: number; h: number } {
  return NODE_SIZES[type] ?? { w: 140, h: 90 };
}

// ── Node type helpers ───────────────────────────────────────────────────────

export function nodeTypeLabel(type: DiagramNode["type"]): string {
  const m: Record<string, string> = {
    solar_panel: "Solar Panel", mppt: "MPPT", dcdc: "DC-DC", inverter: "Inverter",
    battery: "Battery", busbar_pos: "Pos Busbar", busbar_neg: "Neg Busbar",
    dc_fuse_box: "DC Fuse Box", dc_loads: "DC Loads", ac_loads: "AC Loads",
    alternator: "Alternator", shore: "Shore Power", fuse: "Fuse",
  };
  return m[type] ?? type;
}

export function nodeAccent(type: DiagramNode["type"]): string {
  const m: Record<string, string> = {
    solar_panel: "#b8860b", mppt: "#0d6b4e", dcdc: "#0d6b4e",
    inverter: "#c2410c", battery: "#1d4ed8", busbar_pos: "#b91c1c",
    busbar_neg: "#1e293b", dc_fuse_box: "#5b21b6", dc_loads: "#475569",
    ac_loads: "#9a3412", alternator: "#b45309", shore: "#0e7490", fuse: "#eab308",
  };
  return m[type] ?? "#4a5568";
}

export function nodeIcon(type: DiagramNode["type"]): string {
  const m: Record<string, string> = {
    solar_panel: "ri-sun-line", mppt: "ri-flashlight-line", dcdc: "ri-swap-line",
    inverter: "ri-pulse-line", battery: "ri-battery-2-charge-line",
    busbar_pos: "ri-add-line", busbar_neg: "ri-subtract-line",
    dc_fuse_box: "ri-shield-flash-line", dc_loads: "ri-lightbulb-line",
    ac_loads: "ri-home-4-line", alternator: "ri-car-line", shore: "ri-plug-line",
    fuse: "ri-shield-flash-line",
  };
  return m[type] ?? "ri-cpu-line";
}

// ── Build all possible nodes from inventory ─────────────────────────────────

/**
 * Build the complete set of diagram nodes from inventory.
 * These are ALL possible components — visibility is controlled externally.
 * Initial positions use a smart grid layout; persisted positions override these.
 *
 * @param productImageMap — optional SKU → image_url map for displaying real product photos
 */
export function buildAllNodes(
  inventory: AtomicInventory,
  systemVoltage: number,
  productImageMap?: Record<string, string>,
): DiagramNode[] {
  const nodes: DiagramNode[] = [];

  // ── Solar panels — top-left area ────────────────────────────────────
  const arrays = inventory.solarArrays ?? [];
  let panelX = 32;
  const panelY = 30;
  const panelGap = 20;

  arrays.forEach((arr, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const { w, h } = getNodeSize("solar_panel");
    nodes.push({
      id: `diagram-solar-${arr.id}`,
      type: "solar_panel",
      label: arr.name || `${arr.qty}×${arr.wattsPerPanel}W`,
      sublabel: `${arr.qty}p · ${arr.wattsPerPanel}W`,
      imageUrl: productImageMap?.[arr.sku ?? ""] ?? null,
      x: panelX + col * (w + panelGap),
      y: panelY + row * (h + 18),
      width: w,
      height: h,
      visible: true,
    });
  });

  // ── MPPT / Controllers ──────────────────────────────────────────────
  const controllers = inventory.chargeControllers ?? [];
  const mpptStartX = panelX + 2 * (getNodeSize("solar_panel").w + panelGap) + 40;

  controllers.forEach((ctrl, idx) => {
    const { w, h } = getNodeSize("mppt");
    nodes.push({
      id: `diagram-ctrl-${ctrl.id}`,
      type: "mppt",
      label: ctrl.model ? `${ctrl.brand ?? ""} ${ctrl.model}` : `${ctrl.maxChargeA}A MPPT`,
      sublabel: ctrl.controllerType?.includes("dcdc") ? `${ctrl.maxChargeA}A MPPT+DCDC` : `Max ${ctrl.maxChargeA}A`,
      imageUrl: productImageMap?.[ctrl.sku ?? ""] ?? null,
      x: mpptStartX,
      y: 40 + idx * (h + 24),
      width: w,
      height: h,
      visible: true,
    });
  });

  // ── DC-DC charger — below MPPT ──────────────────────────────────────
  const hasSepDcdc = controllers.some((c) =>
    c.controllerType === "mppt_dcdc" || c.controllerType === "dcdc" || c.controllerType === "mppt_dcdc_ac",
  );
  if (hasSepDcdc && controllers.length > 0) {
    const lastCtrl = nodes.filter((n) => n.type === "mppt").pop();
    if (lastCtrl) {
      const { w, h } = getNodeSize("dcdc");
      nodes.push({
        id: "diagram-dcdc",
        type: "dcdc",
        label: "DC-DC Charger",
        sublabel: "Alternator charging",
        imageUrl: null,
        x: mpptStartX,
        y: lastCtrl.y + lastCtrl.height + 20,
        width: w,
        height: h,
        visible: true,
      });
    }
  }

  // ── Battery — bottom area, title on top ───────────────────────────
  const batteries = inventory.batteries ?? [];
  const batAreaX = 44;
  const batAreaY = 680;

  if (batteries.length > 0) {
    const bat = batteries[0];
    const totalAh = batteries.reduce((s, b) => s + b.nominalAh * (b.parallelCount ?? 1), 0);
    const { w, h } = getNodeSize("battery");
    nodes.push({
      id: "diagram-battery",
      type: "battery",
      label: bat.model ? `${bat.brand ?? ""} ${bat.model}` : `${totalAh}Ah`,
      sublabel: `${totalAh}Ah · ${systemVoltage}V · ${(bat.chemistry ?? "LiFePO4").toUpperCase()}`,
      imageUrl: productImageMap?.[bat.sku ?? ""] ?? null,
      x: batAreaX,
      y: batAreaY,
      width: w,
      height: h,
      visible: true,
      titlePosition: "top",
    });
  } else {
    const { w, h } = getNodeSize("battery");
    nodes.push({
      id: "diagram-battery",
      type: "battery",
      label: "Battery Bank",
      sublabel: `${systemVoltage}V`,
      imageUrl: null,
      x: batAreaX,
      y: batAreaY,
      width: w,
      height: h,
      visible: true,
      titlePosition: "top",
    });
  }

  // ── Inverter — center area ──────────────────────────────────────────
  const inverters = inventory.inverters ?? [];
  const invAreaX = 340;
  const invAreaY = 280;

  inverters.forEach((inv, idx) => {
    const { w, h } = getNodeSize("inverter");
    nodes.push({
      id: `diagram-inv-${inv.id}`,
      type: "inverter",
      label: inv.model ? `${inv.brand ?? ""} ${inv.model}` : `${inv.continuousW}W`,
      sublabel: `${inv.continuousW}W · ${inv.peakW ?? inv.continuousW}W surge`,
      imageUrl: productImageMap?.[inv.sku ?? ""] ?? null,
      x: invAreaX + idx * (w + 24),
      y: invAreaY,
      width: w,
      height: h,
      visible: true,
    });
  });

  // ── Busbars — above battery ─────────────────────────────────────────
  const busbarX = 280;
  const busbarY = 560;

  const { w: barW, h: barH } = getNodeSize("busbar_pos");
  nodes.push({
    id: "diagram-busbar-pos",
    type: "busbar_pos",
    label: "Positive Busbar",
    sublabel: "+ Distribution",
    imageUrl: null,
    x: busbarX,
    y: busbarY,
    width: barW,
    height: barH,
    visible: true,
  });
  nodes.push({
    id: "diagram-busbar-neg",
    type: "busbar_neg",
    label: "Negative Busbar",
    sublabel: "− Common",
    imageUrl: null,
    x: busbarX,
    y: busbarY + barH + 16,
    width: barW,
    height: barH,
    visible: true,
  });

  // ── DC Fuse Box ─────────────────────────────────────────────────────
  const fuseX = 650;
  const fuseY = 350;
  const { w: fuseW, h: fuseH } = getNodeSize("dc_fuse_box");
  nodes.push({
    id: "diagram-dc-fuse",
    type: "dc_fuse_box",
    label: "DC Fuse Box",
    sublabel: "Distribution panel",
    imageUrl: null,
    x: fuseX,
    y: fuseY,
    width: fuseW,
    height: fuseH,
    visible: true,
  });

  // ── DC Loads ─────────────────────────────────────────────────────────
  const dcLoadX = 830;
  const dcLoadY = 350;
  const { w: dcW, h: dcH } = getNodeSize("dc_loads");
  nodes.push({
    id: "diagram-dc-loads",
    type: "dc_loads",
    label: "DC Loads",
    sublabel: "Lights, fridge, fans",
    imageUrl: null,
    x: dcLoadX,
    y: dcLoadY,
    width: dcW,
    height: dcH,
    visible: true,
  });

  // ── AC Loads — near inverter ────────────────────────────────────────
  if (inverters.length > 0) {
    const acLoadX = 590;
    const acLoadY = 270;
    const { w: acW, h: acH } = getNodeSize("ac_loads");
    nodes.push({
      id: "diagram-ac-loads",
      type: "ac_loads",
      label: "AC Loads",
      sublabel: "120V / 240V appliances",
      imageUrl: null,
      x: acLoadX,
      y: acLoadY,
      width: acW,
      height: acH,
      visible: true,
    });
  }

  // ── Shore Power ─────────────────────────────────────────────────────
  if (inventory.shorePower || inverters.some((i) => i.hasCharger)) {
    const shoreX = 160;
    const shoreY = 280;
    const { w: shW, h: shH } = getNodeSize("shore");
    nodes.push({
      id: "diagram-shore",
      type: "shore",
      label: "Shore Power",
      sublabel: "AC inlet · 15A/30A",
      imageUrl: null,
      x: shoreX,
      y: shoreY,
      width: shW,
      height: shH,
      visible: true,
    });
  }

  return nodes;
}

// ── Wire spec ───────────────────────────────────────────────────────────────

export interface WireSpec {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  fromSide: "top" | "bottom" | "left" | "right";
  toSide: "top" | "bottom" | "left" | "right";
  polarity: WirePolarity;
  label?: string;
  hasFuse?: boolean;
  fuseA?: number | null;
  fuseType?: string | null;
  cableMm2?: number | null;
  amps?: number | null;
}

/**
 * Build wires between visible nodes based on inventory topology.
 * Only creates wires where BOTH nodes are visible.
 */
export function buildWires(
  nodes: DiagramNode[],
  inventory: AtomicInventory,
  cableRuns?: Array<{ category: string; amps: number; label: string; cableMm2?: number }>,
): WireSpec[] {
  const wires: WireSpec[] = [];
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  // Only consider visible nodes
  const visibleIds = new Set(nodes.filter((n) => n.visible).map((n) => n.id));
  let wireIdx = 0;

  const addWire = (
    fromId: string,
    toId: string,
    fromSide: WireSpec["fromSide"],
    toSide: WireSpec["toSide"],
    polarity: WireSpec["polarity"],
    opts?: Partial<WireSpec>,
  ) => {
    if (!visibleIds.has(fromId) || !visibleIds.has(toId)) return;
    wires.push({
      id: `w-${wireIdx++}`,
      fromNodeId: fromId,
      toNodeId: toId,
      fromSide,
      toSide,
      polarity,
      ...opts,
    });
  };

  const batId = "diagram-battery";
  const posBarId = "diagram-busbar-pos";
  const negBarId = "diagram-busbar-neg";
  const fuseBoxId = "diagram-dc-fuse";
  const dcLoadsId = "diagram-dc-loads";
  const acLoadsId = "diagram-ac-loads";

  const invRun = cableRuns?.find((r) => r.category === "inverter");
  const distRun = cableRuns?.find((r) => r.category === "distribution");

  // ── Battery → Busbars (cables exit from battery TOP) ───────────────
  addWire(batId, posBarId, "top", "left", "pos");
  addWire(batId, negBarId, "top", "left", "neg");

  // ── Solar panels → Controllers ────────────────────────────────────
  for (const arr of inventory.solarArrays ?? []) {
    const linkedCtrl = (inventory.chargeControllers ?? []).find((c) =>
      c.sourceSolarArrayIds?.includes(arr.id),
    );
    const solarNodeId = `diagram-solar-${arr.id}`;
    if (linkedCtrl) {
      const ctrlNodeId = `diagram-ctrl-${linkedCtrl.id}`;
      addWire(solarNodeId, ctrlNodeId, "right", "left", "pos", { hasFuse: true });
      addWire(solarNodeId, ctrlNodeId, "right", "left", "neg");
    }
  }

  // ── Controllers → Busbars ─────────────────────────────────────────
  for (const ctrl of inventory.chargeControllers ?? []) {
    const ctrlNodeId = `diagram-ctrl-${ctrl.id}`;
    addWire(ctrlNodeId, posBarId, "bottom", "top", "pos");
    addWire(ctrlNodeId, negBarId, "bottom", "bottom", "neg");
  }

  // ── Inverter → Busbars (with fuse) ────────────────────────────────
  for (const inv of inventory.inverters ?? []) {
    const invNodeId = `diagram-inv-${inv.id}`;
    addWire(posBarId, invNodeId, "right", "left", "pos", {
      hasFuse: true,
      fuseA: invRun?.amps ? Math.ceil(invRun.amps * 1.25) : null,
      amps: invRun?.amps ?? null,
      cableMm2: invRun?.cableMm2 ?? null,
      label: invRun?.label,
    });
    addWire(negBarId, invNodeId, "right", "left", "neg");

    // Inverter → AC loads
    if (visibleIds.has(acLoadsId)) {
      addWire(invNodeId, acLoadsId, "right", "left", "pos");
    }
  }

  // ── Busbars → DC Fuse Box ─────────────────────────────────────────
  addWire(posBarId, fuseBoxId, "right", "left", "pos", {
    hasFuse: true,
    fuseA: distRun?.amps ? Math.ceil(distRun.amps * 1.25) : null,
    amps: distRun?.amps ?? null,
    cableMm2: distRun?.cableMm2 ?? null,
  });
  addWire(negBarId, fuseBoxId, "right", "left", "neg");

  // ── DC Fuse Box → DC Loads ────────────────────────────────────────
  addWire(fuseBoxId, dcLoadsId, "right", "left", "pos");
  addWire(fuseBoxId, dcLoadsId, "right", "left", "neg");

  // ── Shore power → Inverter ─────────────────────────────────────────
  const shoreId = "diagram-shore";
  if (visibleIds.has(shoreId)) {
    const chargerInv = (inventory.inverters ?? []).find((i) => i.hasCharger);
    if (chargerInv) {
      addWire(shoreId, `diagram-inv-${chargerInv.id}`, "bottom", "top", "pos");
    }
  }

  return wires;
}