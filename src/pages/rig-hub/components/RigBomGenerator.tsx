/**
 * RigBomGenerator — Generates a Bill of Materials from the rig's topology
 *
 * Uses the topology classification and inventory to suggest:
 *  - Busbars (count, rating)
 *  - Main fuse rating and type
 *  - Branch fuse count and ratings
 *  - Cable lengths and gauges per run
 *  - Disconnect switches
 *  - Lug/terminal count
 */

import { useMemo, useState } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { classifySystemTopology, type TopologyClassification } from "@/lib/topologyModel";
import { inventoryTotalSolarW } from "@/lib/atomicComponents";

interface BomItem {
  id: string;
  category: "busbar" | "fuse" | "cable" | "disconnect" | "terminal" | "other";
  label: string;
  qty: number;
  spec: string;
  notes: string;
  essential: boolean;
}

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  classification: TopologyClassification;
}

function generateBom(inventory: AtomicInventory, voltage: number, classChar: string): BomItem[] {
  const items: BomItem[] = [];
  const arrays = inventory.solarArrays ?? [];
  const controllers = inventory.chargeControllers ?? [];
  const inverters = inventory.inverters ?? [];
  const dcdcChargers = inventory.dcdcChargers ?? [];
  const batteries = inventory.batteries ?? [];
  const busbars = inventory.busbars ?? [];

  const totalAh = batteries.reduce((s, b) => s + b.nominalAh * b.qty, 0);
  const totalSolarW = inventoryTotalSolarW(inventory);
  const totalInverterW = inverters.reduce((s, i) => s + i.continuousW, 0);
  const maxControllerA = Math.max(0, ...controllers.map((c) => c.maxChargeA), ...dcdcChargers.map((d) => d.outputA));
  const maxSourceA = Math.max(maxControllerA, totalInverterW / voltage);
  const mainFuseA = Math.ceil(maxSourceA * 1.25 / 50) * 50;
  const hasInverterCharger = inverters.some((i) => i.hasCharger);

  let id = 0;
  const nextId = () => `bom-${id++}`;

  // ── Busbars ──
  if (["T2", "T3"].includes(classChar)) {
    const busbarCount = classChar === "T3" ? 2 : 1;
    const busbarRating = Math.max(250, Math.ceil(Math.max(mainFuseA, totalInverterW / voltage * 1.5) / 50) * 50);

    if (busbars.length === 0) {
      items.push({
        id: nextId(), category: "busbar",
        label: `${busbarCount}× Busbar${busbarCount > 1 ? "s" : ""}`,
        qty: busbarCount,
        spec: `${busbarRating}A rated`,
        notes: `${busbarCount > 1 ? "Positive & negative pair" : "Single positive + negative"} — mount centrally between battery and loads`,
        essential: true,
      });
    }

    items.push({
      id: nextId(), category: "busbar",
      label: "Busbar mounting hardware",
      qty: busbars.length > 0 ? 0 : 1,
      spec: "Stainless steel bolts, washers, nuts",
      notes: busbars.length > 0 ? "Already configured" : "M8 or M10 hardware recommended",
      essential: true,
    });
  }

  // ── Main Fuse ──
  if (mainFuseA > 0) {
    const fuseType = voltage >= 24 ? "Class T" : mainFuseA >= 200 ? "Class T" : "ANL";
    items.push({
      id: nextId(), category: "fuse",
      label: "Main battery fuse",
      qty: 1,
      spec: `${mainFuseA}A ${fuseType}`,
      notes: `Between battery positive and main busbar. ${fuseType} for high AIC rating with ${batteries[0]?.chemistry ?? "lithium"} batteries.`,
      essential: true,
    });

    items.push({
      id: nextId(), category: "fuse",
      label: `${fuseType} fuse holder`,
      qty: 1,
      spec: `${mainFuseA}A compatible`,
      notes: "Panel-mount or inline depending on installation",
      essential: true,
    });
  }

  // ── Branch fuses ──
  const branchFuses: { label: string; spec: string; notes: string }[] = [];

  for (const ctrl of controllers) {
    const fuseA = Math.ceil(ctrl.maxChargeA * 1.25 / 5) * 5;
    branchFuses.push({
      label: `${ctrl.model || "MPPT"} fuse`,
      spec: `${fuseA}A MIDI/MEGA`,
      notes: `Between charge controller and busbar`,
    });
  }

  for (const dcdc of dcdcChargers) {
    const fuseA = Math.ceil(dcdc.outputA * 1.25 / 5) * 5;
    branchFuses.push({
      label: `${dcdc.model || "DC-DC"} fuse`,
      spec: `${fuseA}A MIDI/MEGA`,
      notes: `Between DC-DC charger and busbar`,
    });
  }

  for (const inv of inverters) {
    const invA = Math.ceil(inv.continuousW / voltage * 1.25 / 5) * 5;
    branchFuses.push({
      label: `${inv.model || "Inverter"} fuse`,
      spec: `${invA}A ANL/MEGA`,
      notes: inv.hasCharger ? "Also handles charging current when on shore power" : "DC input protection",
    });
  }

  // DC distribution fuse
  branchFuses.push({
    label: "DC distribution fuse",
    spec: "40A MIDI",
    notes: "Feeding DC fuse block for lights, fans, fridge, USB",
  });

  for (const bf of branchFuses) {
    items.push({
      id: nextId(), category: "fuse",
      label: bf.label,
      qty: 1,
      spec: bf.spec,
      notes: bf.notes,
      essential: false,
    });
  }

  // ── Cables ──
  const mainCableGaugeA = mainFuseA > 0 ? (mainFuseA > 200 ? "2/0 AWG" : mainFuseA > 100 ? "1/0 AWG" : mainFuseA > 50 ? "4 AWG" : "8 AWG") : "4 AWG";

  items.push({
    id: nextId(), category: "cable",
    label: "Main battery cables",
    qty: 2,
    spec: `${mainCableGaugeA} welding/fine-strand`,
    notes: "Positive & negative — keep as short as possible (<1m ideal). Use fine-strand for flexibility.",
    essential: true,
  });

  if (totalInverterW > 0) {
    const invCable = totalInverterW / voltage > 100 ? "1/0 AWG" : totalInverterW / voltage > 50 ? "4 AWG" : "8 AWG";
    items.push({
      id: nextId(), category: "cable",
      label: "Inverter cables",
      qty: 2,
      spec: `${invCable} welding/fine-strand`,
      notes: "Positive & negative — follow inverter manual for minimum gauge. Use <2m if possible.",
      essential: true,
    });
  }

  for (const arr of arrays) {
    const arrW = arr.wattsPerPanel * arr.qty;
    const arrA = Math.ceil(arrW / voltage);
    const pvCable = arrA > 30 ? "8 AWG" : "10 AWG";
    items.push({
      id: nextId(), category: "cable",
      label: `PV cable for ${arr.name || arr.model || "Array"}`,
      qty: 2,
      spec: `${pvCable} solar PV wire (UV-rated)`,
      notes: "Positive & negative from panels to MPPT — use UV-rated cable for roof runs",
      essential: true,
    });
  }

  // ── Disconnects ──
  if (totalSolarW > 0) {
    items.push({
      id: nextId(), category: "disconnect",
      label: "Solar isolator / DC breaker",
      qty: arrays.length,
      spec: "2-pole DC breaker or rotary isolator",
      notes: "Between solar panels and MPPT — required for safe maintenance. Rate for Isc × 1.56.",
      essential: true,
    });
  }

  items.push({
    id: nextId(), category: "disconnect",
    label: "Battery disconnect switch",
    qty: 1,
    spec: `${mainFuseA > 0 ? mainFuseA : 100}A rated`,
    notes: "Master battery disconnect for emergency and maintenance. Mount near battery.",
    essential: true,
  });

  // ── Terminals & accessories ──
  const terminalCount = 4 + (controllers.length * 2) + (dcdcChargers.length * 2) + (inverters.length * 2);
  items.push({
    id: nextId(), category: "terminal",
    label: "Copper ring terminals",
    qty: terminalCount,
    spec: "Assorted (M6, M8, M10)",
    notes: "Heavy-duty tinned copper — match stud size on busbar, fuse holder, and devices",
    essential: true,
  });

  items.push({
    id: nextId(), category: "terminal",
    label: "Heat shrink tubing",
    qty: 1,
    spec: "Assorted sizes + adhesive-lined",
    notes: "Red for positive, black for negative. Adhesive-lined for outdoor use.",
    essential: false,
  });

  items.push({
    id: nextId(), category: "other",
    label: "Cable ties & P-clips",
    qty: 1,
    spec: "UV-rated, assorted sizes",
    notes: "Secure cables every 30cm. Use rubber-lined P-clips for vibration protection.",
    essential: false,
  });

  if (voltage >= 24 || totalAh > 200) {
    items.push({
      id: nextId(), category: "other",
      label: "Pre-charge resistor",
      qty: 1,
      spec: "25-50 ohm, 25W",
      notes: "Prevents inrush current spark when connecting inverter to battery. Essential for >200Ah lithium banks.",
      essential: true,
    });
  }

  return items;
}

const CATEGORY_ICONS: Record<string, string> = {
  busbar: "ri-node-tree",
  fuse: "ri-shield-flash-line",
  cable: "ri-git-branch-line",
  disconnect: "ri-toggle-line",
  terminal: "ri-link",
  other: "ri-tools-line",
};

const CATEGORY_COLORS: Record<string, string> = {
  busbar: "var(--color-warning)",
  fuse: "var(--color-danger)",
  cable: "var(--color-build)",
  disconnect: "var(--color-accent)",
  terminal: "var(--color-success)",
  other: "var(--color-ink-faint)",
};

export default function RigBomGenerator({ inventory, systemVoltage, classification }: Props) {
  const [expanded, setExpanded] = useState(false);
  const bom = useMemo(() => generateBom(inventory, systemVoltage, classification.class), [inventory, systemVoltage, classification.class]);

  const essentialCount = bom.filter((i) => i.essential).length;
  const totalCost = useMemo(() => {
    // Rough cost estimates
    const estimates: Record<string, number> = {
      busbar: 45,
      fuse: 22,
      cable: 35,
      disconnect: 40,
      terminal: 5,
      other: 15,
    };
    return bom.reduce((sum, item) => sum + (estimates[item.category] ?? 10) * item.qty, 0);
  }, [bom]);

  if (bom.length === 0) {
    return (
      <div
        className="rounded-2xl border p-6 text-center"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
      >
        <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
          <i className="ri-file-list-3-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Add components to generate BOM</p>
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>The BOM updates automatically from your rig&apos;s topology</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 cursor-pointer transition-all"
        style={{ background: expanded ? "var(--color-surface-subtle)" : "transparent" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
          >
            <i className="ri-shopping-bag-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="text-left">
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              Bill of Materials
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {bom.length} items · ~${totalCost} estimated · {essentialCount} essential
            </p>
          </div>
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-1.5" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          {/* Category summary */}
          <div className="flex flex-wrap gap-1.5 pt-3 pb-2">
            {["busbar", "fuse", "cable", "disconnect", "terminal", "other"].map((cat) => {
              const count = bom.filter((i) => i.category === cat).length;
              if (count === 0) return null;
              return (
                <span
                  key={cat}
                  className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    background: `color-mix(in srgb, ${CATEGORY_COLORS[cat]} 8%, transparent)`,
                    color: CATEGORY_COLORS[cat],
                    border: `1px solid color-mix(in srgb, ${CATEGORY_COLORS[cat]} 18%, transparent)`,
                  }}
                >
                  {count}× {cat}
                </span>
              );
            })}
          </div>

          {/* Items */}
          {bom.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 px-3 py-2.5 rounded-lg"
              style={{ background: item.essential ? "color-mix(in srgb, var(--color-build) 4%, var(--color-surface-subtle))" : "var(--color-surface-subtle)", border: `1px solid ${item.essential ? "color-mix(in srgb, var(--color-build) 12%, var(--color-border))" : "var(--color-surface-border)"}` }}
            >
              <div
                className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5"
                style={{ background: `color-mix(in srgb, ${CATEGORY_COLORS[item.category]} 10%, transparent)` }}
              >
                <i className={`${CATEGORY_ICONS[item.category]} text-[10px]`} style={{ color: CATEGORY_COLORS[item.category] }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                  {item.essential && (
                    <span className="text-[8px] font-bold px-1 py-0.5 rounded-full" style={{ background: "var(--color-build)", color: "white" }}>
                      essential
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-semibold mt-0.5" style={{ color: CATEGORY_COLORS[item.category] }}>
                  {item.qty}× · {item.spec}
                </p>
                <p className="text-[9px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                  {item.notes}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}