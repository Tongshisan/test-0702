/**
 * safetyItems.ts — Rig-aware safety checklist item generator.
 *
 * Reads the rig's actual inventory and generates customised safety checklist
 * items. Items that don't apply to the current configuration are tagged as
 * "not_applicable" with a reason, so the UI can grey them out and exclude
 * them from the critical-count gate.
 */

import type { AtomicInventory, AtomicBattery } from "@/lib/atomicComponents";

// ── Types ────────────────────────────────────────────────────────────────
export type SafetySeverity = "critical" | "important" | "recommended";
export type ChecklistMode = "pre-energisation" | "ongoing";

export interface SafetyItem {
  id: string;
  category: string;
  label: string;
  severity: SafetySeverity;
  ruleRef?: string;
  mode: ChecklistMode;
  /** When false, the item is greyed out and excluded from critical counting. */
  applicable: boolean;
  naReason?: string;
}

// ── Inventory helpers ────────────────────────────────────────────────────
function isLithium(batteries: AtomicBattery[]): boolean {
  if (batteries.length === 0) return false;
  const chem = (batteries[0].chemistry ?? "").toLowerCase();
  return chem.includes("lifepo4") || chem.includes("lithium") || chem.includes("li-ion");
}

function isAgm(batteries: AtomicBattery[]): boolean {
  if (batteries.length === 0) return false;
  const chem = (batteries[0].chemistry ?? "").toLowerCase();
  return chem.includes("agm");
}

function hasSolar(inv: AtomicInventory): boolean {
  return (inv.solarArrays?.length ?? 0) > 0;
}

function hasInverter(inv: AtomicInventory): boolean {
  return (inv.inverters?.length ?? 0) > 0;
}

function hasInverterCharger(inv: AtomicInventory): boolean {
  return (inv.inverters ?? []).some((i) => (i as any).isInverterCharger || (i.type === "inverter-charger"));
}

function hasDcdc(inv: AtomicInventory): boolean {
  return (inv.dcdcChargers?.length ?? 0) > 0
    || inv.chargeControllers.some((c) => (c as any).sourceAlternator);
}

function hasShorePower(inv: AtomicInventory): boolean {
  return inv.shorePower !== null && inv.shorePower !== undefined && inv.shorePower.hasInlet;
}

function hasBatteryMonitor(inv: AtomicInventory): boolean {
  return (inv.monitoringDevices?.length ?? 0) > 0
    || (inv.batteries ?? []).some((b) => (b as any).hasBms);
}

function isSmartAlternator(inv: AtomicInventory): boolean {
  // If the rig has a DC-DC charger with ignition-sense, assume smart alternator
  return (inv.dcdcChargers ?? []).some((d) => (d as any).ignitionSense);
}

function hasParallelBatteries(batteries: AtomicBattery[]): boolean {
  return batteries.length > 0 && batteries.some((b) => (b.parallelCount ?? 1) > 1 || batteries.length > 1);
}

function hasSeriesBatteries(batteries: AtomicBattery[]): boolean {
  return batteries.length > 0 && batteries.some((b) => (b.seriesCount ?? 1) > 1);
}

function isHighVoltage(inv: AtomicInventory): boolean {
  // 48V or series config that results in 48V+
  return (inv.batteries ?? []).some((b) => {
    const v = b.nominalVoltage * (b.seriesCount ?? 1);
    return v >= 48;
  });
}

// ── Main generator ───────────────────────────────────────────────────────
export function generateSafetyItems(
  inventory: AtomicInventory | null,
  voltage: number,
): SafetyItem[] {
  if (!inventory) return DEFAULT_ITEMS;

  const batteries = inventory.batteries ?? [];
  const lithium = isLithium(batteries);
  const agm = isAgm(batteries);
  const sol = hasSolar(inventory);
  const inv = hasInverter(inventory);
  const invChg = hasInverterCharger(inventory);
  const dcdc = hasDcdc(inventory);
  const shore = hasShorePower(inventory);
  const hasMonitor = hasBatteryMonitor(inventory);
  const smartAlt = isSmartAlternator(inventory);
  const hasParallel = hasParallelBatteries(batteries);
  const hasSeries = hasSeriesBatteries(batteries);
  const highV = isHighVoltage(inventory);

  const items: SafetyItem[] = [];

  // ═══ ALWAYS APPLICABLE ════════════════════════════════════════════════
  items.push(
    { id: "s-1", category: "Fuses", label: "All fuses installed and correctly rated for cable size", severity: "critical", ruleRef: "EC-002", mode: "pre-energisation", applicable: true },
    { id: "s-2", category: "Fuses", label: "No bypassed or bridged fuses anywhere in the system", severity: "critical", mode: "pre-energisation", applicable: true },
    { id: "s-3", category: "Terminals", label: "All terminals torqued to manufacturer spec — verify with calibrated torque wrench", severity: "critical", mode: "pre-energisation", applicable: true },
    { id: "s-4", category: "Terminals", label: "All positive terminals covered with insulated boots", severity: "critical", mode: "pre-energisation", applicable: true },
    { id: "s-5", category: "Polarity", label: "Battery polarity verified with multimeter before connecting", severity: "critical", mode: "pre-energisation", applicable: true },
    { id: "s-8", category: "Fire Safety", label: "Fire extinguisher accessible and rated for electrical fires (CO2 or dry powder)", severity: "critical", mode: "pre-energisation", applicable: true },
    { id: "s-9", category: "Grounding", label: "Single-point chassis bond at battery negative only", severity: "critical", ruleRef: "EC-005", mode: "pre-energisation", applicable: true },
    { id: "s-11", category: "Cables", label: "Cable sizes verified against voltage drop calculations for every run", severity: "important", ruleRef: "CP-001", mode: "pre-energisation", applicable: true },
    { id: "s-12", category: "Cables", label: "No damaged insulation on any cable runs — full visual inspection required", severity: "important", mode: "pre-energisation", applicable: true },
    { id: "s-13", category: "Cables", label: "Strain relief at all cable entry points — no tension on terminals", severity: "important", mode: "pre-energisation", applicable: true },
    { id: "s-21", category: "Documentation", label: "Photos taken of all connections before closing panels and compartments", severity: "recommended", mode: "pre-energisation", applicable: true },
    { id: "s-22", category: "Documentation", label: "Serial numbers, model numbers, and purchase dates of all components recorded", severity: "recommended", mode: "pre-energisation", applicable: true },
  );

  // ═══ BATTERY-DEPENDENT ════════════════════════════════════════════════
  // s-10: LiFePO4 BMS low-temp cutoff — only for lithium
  items.push({
    id: "s-10",
    category: lithium ? batteries[0]?.brand || "LiFePO4" : "LiFePO4",
    label: lithium
      ? `BMS low-temp charging cutoff verified active on ${batteries[0]?.brand || "your"} ${batteries[0]?.model || "battery"} (< 0°C)`
      : "If lithium: verify BMS low-temp cutoff is active (< 0°C)",
    severity: "critical",
    ruleRef: "BR-001",
    mode: "pre-energisation",
    applicable: lithium,
    naReason: lithium ? undefined : `No lithium battery configured — ${agm ? "AGM/lead-acid" : "chemistry does not require BMS low-temp cutoff"}`,
  });

  // s-19: Temperature sensor — Critical for LiFePO4, Recommended for AGM
  items.push({
    id: "s-19",
    category: "Temperature",
    label: lithium
      ? `Temperature sensor placed directly on ${batteries[0]?.brand || ""} ${batteries[0]?.model || "battery"} casing — not just nearby`
      : `Temperature sensor placed on battery (not just near it)`,
    severity: lithium ? "critical" : "recommended",
    ruleRef: "BR-004",
    mode: "pre-energisation",
    applicable: true,
  });

  // s-15: Combined charge current — only if multiple charge sources
  const chargeSourceCount = (sol ? 1 : 0) + (dcdc ? 1 : 0) + (shore ? 1 : 0);
  const needsCombinedCheck = chargeSourceCount >= 2;
  items.push({
    id: "s-15",
    category: "Charging",
    label: `Combined charge current from all sources (${[sol ? "solar" : "", dcdc ? "alternator" : "", shore ? "shore" : ""].filter(Boolean).join(" + ")}) ≤ battery BMS max charge rate`,
    severity: "important",
    ruleRef: "CA-001",
    mode: "pre-energisation",
    applicable: needsCombinedCheck,
    naReason: needsCombinedCheck ? undefined : `Only ${chargeSourceCount} charge source${chargeSourceCount !== 1 ? "s" : ""} configured — no combined current concern`,
  });

  // ── Battery config checks ──────────────────────────────────────────────
  // Series voltage balance
  items.push({
    id: "s-30",
    category: "Battery Config",
    label: `Individual battery voltages matched before series connection — difference < 0.1V per unit in ${hasSeries ? (batteries.find((b) => (b.seriesCount ?? 1) > 1)?.brand || "") + " " + (batteries.find((b) => (b.seriesCount ?? 1) > 1)?.model || "") + " " + (batteries.find((b) => (b.seriesCount ?? 1) > 1)?.seriesCount || "") + "S" : "series string"} configuration`,
    severity: "important",
    mode: "pre-energisation",
    applicable: hasSeries,
    naReason: hasSeries ? undefined : "No series battery configuration — skip balance check",
  });

  // Parallel cable length matching
  items.push({
    id: "s-31",
    category: "Battery Config",
    label: "All parallel battery cables must be IDENTICAL length — current sharing depends on equal resistance",
    severity: "important",
    mode: "pre-energisation",
    applicable: hasParallel,
    naReason: hasParallel ? undefined : "Single battery or series-only configuration — no parallel current sharing concern",
  });

  // ═══ SOLAR-DEPENDENT ══════════════════════════════════════════════════
  items.push({
    id: "s-6",
    category: "Solar",
    label: "Solar panels covered or disconnected before wiring to MPPT",
    severity: "critical",
    mode: "pre-energisation",
    applicable: sol,
    naReason: sol ? undefined : "No solar panels configured",
  });

  items.push({
    id: "s-14",
    category: "MPPT",
    label: `Cold Voc calculated and confirmed under MPPT max input voltage — check at -5°C correction factor (×1.12-1.20)`,
    severity: "important",
    ruleRef: "SS-001",
    mode: "pre-energisation",
    applicable: sol,
    naReason: sol ? undefined : "No solar panels configured — no MPPT voltage concern",
  });

  items.push({
    id: "s-20",
    category: "Lightning",
    label: "SPD (Surge Protection Device) installed on PV input lines",
    severity: "recommended",
    ruleRef: "EC-004",
    mode: "pre-energisation",
    applicable: sol,
    naReason: sol ? undefined : "No solar panels — SPD not needed",
  });

  // ═══ INVERTER-DEPENDENT ═══════════════════════════════════════════════
  items.push({
    id: "s-7",
    category: "Inverter",
    label: "Inverter turned OFF before battery connection — inrush current can weld BMS contactors",
    severity: "critical",
    mode: "pre-energisation",
    applicable: inv,
    naReason: inv ? undefined : "No inverter configured",
  });

  items.push({
    id: "s-16",
    category: "AC Safety",
    label: "RCD test button functional — trips within 30ms (mandatory for hardwired 240V AC circuits)",
    severity: "important",
    ruleRef: "RO-002",
    mode: "pre-energisation",
    applicable: inv,
    naReason: inv ? undefined : "No inverter — no AC circuits",
  });

  items.push({
    id: "s-17",
    category: "AC Safety",
    label: "Inverter neutral-earth bond relay functioning — bonds when inverting, releases on shore power",
    severity: "important",
    ruleRef: "EC-005",
    mode: "pre-energisation",
    applicable: invChg,
    naReason: invChg ? undefined : inv ? "Inverter only (not inverter-charger) — neutral-earth bond is simpler but still verify" : "No inverter configured",
  });

  // Ventilation clearance (NEW)
  items.push({
    id: "s-32",
    category: "Inverter",
    label: inv
      ? `Inverter ventilation clearance ≥ 150mm on all sides — ${(inventory.inverters ?? [])[0]?.brand || ""} ${(inventory.inverters ?? [])[0]?.model || ""} at ${(inventory.inverters ?? [])[0]?.continuousW || 0}W needs airflow`
      : "Inverter ventilation clearance ≥ 150mm on all sides for adequate airflow",
    severity: "critical",
    mode: "pre-energisation",
    applicable: inv,
    naReason: inv ? undefined : "No inverter — skip ventilation checks",
  });

  // Inverter cable size verification (NEW)
  items.push({
    id: "s-33",
    category: "Inverter",
    label: inv
      ? `Inverter DC cable gauge verified — ≤ 3% voltage drop at ${(inventory.inverters ?? [])[0]?.continuousW || 0}W peak load (${voltage}V system)`
      : "Inverter DC cable gauge verified — ≤ 3% voltage drop at peak load",
    severity: "critical",
    mode: "pre-energisation",
    applicable: inv,
    naReason: inv ? undefined : "No inverter — no high-current DC cable",
  });

  // ═══ DC-DC CHARGER DEPENDENT (NEW) ════════════════════════════════════
  items.push({
    id: "s-40",
    category: "DC-DC Charger",
    label: "DC-DC input fuse installed at starter battery — within 150mm of positive terminal",
    severity: "critical",
    mode: "pre-energisation",
    applicable: dcdc,
    naReason: dcdc ? undefined : "No DC-DC charger configured",
  });

  items.push({
    id: "s-41",
    category: "DC-DC Charger",
    label: smartAlt
      ? "Ignition sense (D+) verified — smart alternator requires ignition-triggered DC-DC to prevent starter battery drain"
      : "DC-DC charger activation verified — ignition sense or voltage sense working correctly",
    severity: "critical",
    mode: "pre-energisation",
    applicable: dcdc,
    naReason: dcdc ? undefined : "No DC-DC charger configured",
  });

  items.push({
    id: "s-42",
    category: "DC-DC Charger",
    label: "DC-DC charger ground connected to engine block or chassis near alternator — short, clean ground path",
    severity: "important",
    mode: "pre-energisation",
    applicable: dcdc,
    naReason: dcdc ? undefined : "No DC-DC charger configured",
  });

  // ═══ SHORE POWER DEPENDENT (NEW) ══════════════════════════════════════
  items.push({
    id: "s-50",
    category: "Shore Power",
    label: "Shore power inlet waterproofed — IP67 rated inlet box with sealing gasket",
    severity: "critical",
    mode: "pre-energisation",
    applicable: shore,
    naReason: shore ? undefined : "No shore power inlet configured",
  });

  items.push({
    id: "s-51",
    category: "Shore Power",
    label: "Shore power inlet fuse or breaker installed — rated for inlet current + 25%",
    severity: "critical",
    mode: "pre-energisation",
    applicable: shore,
    naReason: shore ? undefined : "No shore power inlet configured",
  });

  items.push({
    id: "s-52",
    category: "Shore Power",
    label: "Shore cable polarity verified with outlet tester — live, neutral, earth all correct",
    severity: "important",
    mode: "pre-energisation",
    applicable: shore,
    naReason: shore ? undefined : "No shore power configured",
  });

  // ═══ HIGH VOLTAGE / ARC FLASH (NEW) ══════════════════════════════════
  items.push({
    id: "s-60",
    category: "Arc Safety",
    label: "DC arc flash awareness — sustained arcs possible above 30V DC. Use insulated tools and arc-rated gloves for connections.",
    severity: "critical",
    mode: "pre-energisation",
    applicable: highV,
    naReason: highV ? undefined : `System voltage < 30V DC — arc flash risk is minimal`,
  });

  // ═══ MONITORING ═══════════════════════════════════════════════════════
  items.push({
    id: "s-18",
    category: "Monitoring",
    label: "Shunt placed on main negative busbar — NOT just the battery terminal (all current paths must pass through)",
    severity: "recommended",
    ruleRef: "BR-007",
    mode: "pre-energisation",
    applicable: hasMonitor,
    naReason: hasMonitor ? undefined : "No battery monitor or shunt configured",
  });

  // ═══ ONGOING INSPECTION ═══════════════════════════════════════════════
  items.push(
    {
      id: "go-1", category: "Torque", label: "Re-torque all battery and busbar terminals — copper settles under pressure over time", severity: "important", mode: "ongoing", applicable: true,
    },
    {
      id: "go-2", category: "Corrosion", label: "Inspect all terminals for corrosion — clean with wire brush and apply dielectric grease if needed", severity: "important", mode: "ongoing", applicable: true,
    },
    {
      id: "go-3", category: "Cables", label: "Visual inspection of all accessible cable runs — look for chafing, heat damage, or rodent activity", severity: "important", mode: "ongoing", applicable: true,
    },
    {
      id: "go-4", category: "BMS", label: lithium ? "Verify BMS settings unchanged — charge/discharge limits, low-temp cutoff, cell balance status" : "Verify battery voltages equal across parallel strings", severity: "critical", mode: "ongoing", applicable: true,
    },
    {
      id: "go-5", category: "RCD", label: "Test RCD trip button — must trip within 30ms (do this monthly)", severity: "critical", mode: "ongoing", applicable: inv,
      naReason: inv ? undefined : "No inverter — no RCD to test",
    },
    {
      id: "go-6", category: "Connections", label: "Check inverter and MPPT display for error codes or warnings", severity: "recommended", mode: "ongoing", applicable: inv || sol,
      naReason: (inv || sol) ? undefined : "No inverter or MPPT configured",
    },
    {
      id: "go-7", category: "Ventilation", label: "Verify ventilation paths clear — no debris, dust buildup, or blocked airflow around electronics", severity: "important", mode: "ongoing", applicable: true,
    },
    {
      id: "go-8", category: "Solar", label: "Clean solar panels — remove dust, bird droppings, and debris (5-15% output loss when dirty)", severity: "recommended", mode: "ongoing", applicable: sol,
      naReason: sol ? undefined : "No solar panels configured",
    },
  );

  return items;
}

// ── Default (no inventory) items ─────────────────────────────────────────
const DEFAULT_ITEMS: SafetyItem[] = [
  { id: "s-1", category: "Fuses", label: "All fuses installed and correctly rated for cable size", severity: "critical", ruleRef: "EC-002", mode: "pre-energisation", applicable: true },
  { id: "s-2", category: "Fuses", label: "No bypassed or bridged fuses anywhere in the system", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-3", category: "Terminals", label: "All terminals torqued to manufacturer spec", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-4", category: "Terminals", label: "All positive terminals covered with insulated boots", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-5", category: "Polarity", label: "Battery polarity verified with multimeter before connecting", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-6", category: "Solar", label: "Solar panels covered or disconnected before wiring", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-7", category: "Inverter", label: "Inverter turned OFF before battery connection", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-8", category: "Fire Safety", label: "Fire extinguisher accessible and rated for electrical fires", severity: "critical", mode: "pre-energisation", applicable: true },
  { id: "s-9", category: "Grounding", label: "Single-point chassis bond at battery negative only", severity: "critical", ruleRef: "EC-005", mode: "pre-energisation", applicable: true },
  { id: "s-10", category: "LiFePO4", label: "If lithium: verify BMS low-temp cutoff is active (< 0°C)", severity: "critical", ruleRef: "BR-001", mode: "pre-energisation", applicable: true },
  { id: "s-11", category: "Cables", label: "Cable sizes verified against voltage drop calculations", severity: "important", ruleRef: "CP-001", mode: "pre-energisation", applicable: true },
  { id: "s-12", category: "Cables", label: "No damaged insulation on any cable runs", severity: "important", mode: "pre-energisation", applicable: true },
  { id: "s-13", category: "Cables", label: "Strain relief at all cable entry points", severity: "important", mode: "pre-energisation", applicable: true },
  { id: "s-14", category: "MPPT", label: "Cold Voc calculated and confirmed under MPPT max input voltage", severity: "important", ruleRef: "SS-001", mode: "pre-energisation", applicable: true },
  { id: "s-15", category: "Charging", label: "Combined charge current (all sources) ≤ battery max charge rate", severity: "important", ruleRef: "CA-001", mode: "pre-energisation", applicable: true },
  { id: "s-16", category: "AC Safety", label: "RCD test button functional (if hardwired 240V output)", severity: "important", ruleRef: "RO-002", mode: "pre-energisation", applicable: true },
  { id: "s-17", category: "AC Safety", label: "Inverter neutral-earth bond relay working (if inverter-charger)", severity: "important", ruleRef: "EC-005", mode: "pre-energisation", applicable: true },
  { id: "s-18", category: "Monitoring", label: "Shunt placed on main negative busbar (not just battery terminal)", severity: "recommended", ruleRef: "BR-007", mode: "pre-energisation", applicable: true },
  { id: "s-19", category: "Temperature", label: "Temperature sensor placed on battery (not just near it)", severity: "recommended", ruleRef: "BR-004", mode: "pre-energisation", applicable: true },
  { id: "s-20", category: "Lightning", label: "SPD installed on PV input (if >30 thunderstorm days/year)", severity: "recommended", ruleRef: "EC-004", mode: "pre-energisation", applicable: true },
  { id: "s-21", category: "Documentation", label: "Photos taken of all connections before closing panels", severity: "recommended", mode: "pre-energisation", applicable: true },
  { id: "s-22", category: "Documentation", label: "Serial numbers of all components recorded", severity: "recommended", mode: "pre-energisation", applicable: true },
];