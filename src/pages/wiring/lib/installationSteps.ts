/**
 * installationSteps.ts — Rig-aware installation step generator.
 *
 * Takes the rig's actual inventory and generates customised installation
 * phases with component-specific descriptions, chemistry-aware battery steps,
 * mounting-aware solar steps, and component-referenced charging/distribution steps.
 */

import type { AtomicInventory, AtomicBattery, AtomicSolarArray, AtomicChargeController, AtomicInverter } from "@/lib/atomicComponents";
import type { OffGridSystem } from "@/lib/systemData";
import type { TopologyClass } from "@/lib/topologyModel";

// ── Types ────────────────────────────────────────────────────────────────
export interface WireStep {
  id: string;
  phase: string;
  label: string;
  description: string;
  details: string[];
  safetyNotes: string[];
  tools: string[];
  checks: string[];
  accentColor: string;
  estimatedTime: string;
  difficulty: "easy" | "medium" | "hard";
  requiresComponent?: string;
}

export interface WirePhase {
  id: string;
  label: string;
  icon: string;
  color: string;
  requiresInventory?: string;
  steps: WireStep[];
}

// ── Component naming helpers ─────────────────────────────────────────────
function batteryNames(batteries: AtomicBattery[]): string {
  if (batteries.length === 0) return "your battery";
  return batteries.map((b) => `${b.brand} ${b.model}`).join(" + ");
}

function batteryChemistryLabel(batteries: AtomicBattery[]): string {
  if (batteries.length === 0) return "lithium";
  const chem = batteries[0].chemistry?.toLowerCase() ?? "";
  if (chem.includes("lifepo4") || chem.includes("lithium")) return "LiFePO4 (lithium iron phosphate)";
  if (chem.includes("agm")) return "AGM";
  if (chem.includes("gel")) return "Gel";
  if (chem.includes("lead")) return "flooded lead-acid";
  return chem || "lithium";
}

function isLithium(batteries: AtomicBattery[]): boolean {
  if (batteries.length === 0) return true; // assume lithium as default
  const chem = (batteries[0].chemistry ?? "").toLowerCase();
  return chem.includes("lifepo4") || chem.includes("lithium") || chem.includes("li-ion");
}

function batteryConfig(batteries: AtomicBattery[]): string {
  if (batteries.length === 0) return "";
  const b = batteries[0];
  if (b.seriesCount > 1 && b.parallelCount > 1) return `${b.seriesCount}S${b.parallelCount}P`;
  if (b.seriesCount > 1) return `${b.seriesCount}S`;
  if (b.parallelCount > 1) return `${b.parallelCount}P`;
  return "single battery";
}

function batteryTotalAhStr(batteries: AtomicBattery[]): string {
  if (batteries.length === 0) return "";
  const totalAh = batteries.reduce((sum, b) => sum + b.nominalAh * (b.parallelCount ?? 1), 0);
  return `${totalAh}Ah`;
}

function batteryChargeLimitStr(batteries: AtomicBattery[]): string {
  if (batteries.length === 0) return "check your battery BMS specs";
  const b = batteries[0];
  if (b.maxChargeA) return `${b.maxChargeA * (b.parallelCount ?? 1)}A`;
  const rate = isLithium(batteries) ? 0.5 : 0.2;
  return `~${Math.round(b.nominalAh * (b.parallelCount ?? 1) * rate)}A`;
}

function solarArrayNames(arrays: AtomicSolarArray[]): string {
  if (arrays.length === 0) return "your solar panels";
  return arrays.map((a) => `${a.brand} ${a.model}`).join(" + ");
}

function solarMountingType(arrays: AtomicSolarArray[]): string {
  if (arrays.length === 0) return "roof-mounted";
  const mountTypes = arrays.map((a) => a.mounting);
  if (mountTypes.every((m) => m === "roof_fixed" || m === "tilt")) return "roof-mounted";
  if (mountTypes.every((m) => m === "portable" || m === "ground")) return "portable/ground-deployed";
  return "configured";
}

function solarTotalW(arrays: AtomicSolarArray[]): number {
  return arrays.reduce((sum, a) => sum + a.wattsPerPanel * a.qty, 0);
}

function solarConfigDesc(arrays: AtomicSolarArray[]): string {
  if (arrays.length === 0) return "";
  return arrays.map((a) => {
    const total = a.seriesCount * a.parallelCount;
    const config = a.seriesCount > 1 && a.parallelCount > 1
      ? `${a.seriesCount}S${a.parallelCount}P`
      : a.seriesCount > 1 ? `${a.seriesCount}S` : `${a.parallelCount}P`;
    return `${a.qty}× ${a.wattsPerPanel}W ${a.brand} ${a.model} (${config}, ${a.qty * a.wattsPerPanel}W total)`;
  }).join("; ");
}

function controllerNames(controllers: AtomicChargeController[]): string {
  if (controllers.length === 0) return "your charge controller";
  return controllers.map((c) => `${c.brand} ${c.model}`).join(" + ");
}

function dcdcChargerNames(inv: AtomicInventory): string {
  const dcdcs = inv.dcdcChargers ?? [];
  if (dcdcs.length > 0) return dcdcs.map((d) => `${d.brand} ${d.model}`).join(" + ");
  // Fallback: check chargeControllers with alternator source
  const altCtrls = inv.chargeControllers.filter((c) => c.sourceAlternator);
  if (altCtrls.length > 0) return altCtrls.map((c) => `${c.brand} ${c.model}`).join(" + ");
  return "your DC-DC charger";
}

function inverterNames(inverters: AtomicInverter[]): string {
  if (inverters.length === 0) return "your inverter";
  return inverters.map((i) => `${i.brand} ${i.model}`).join(" + ");
}

function inverterPeakW(inverters: AtomicInverter[]): number {
  if (inverters.length === 0) return 0;
  return Math.max(...inverters.map((i) => i.continuousW));
}

function hasDcdc(inv: AtomicInventory): boolean {
  return (inv.dcdcChargers?.length ?? 0) > 0 || inv.chargeControllers.some((c) => c.sourceAlternator);
}

function hasShorePower(inv: AtomicInventory): boolean {
  return inv.shorePower !== null && inv.shorePower !== undefined && inv.shorePower.hasInlet;
}

function hasInverter(inv: AtomicInventory): boolean {
  return (inv.inverters?.length ?? 0) > 0;
}

function hasSolar(inv: AtomicInventory): boolean {
  return (inv.solarArrays?.length ?? 0) > 0;
}

// ── Main generator ───────────────────────────────────────────────────────
export function generateInstallationPhases(
  inventory: AtomicInventory | null,
  system: OffGridSystem | null,
  topologyClass?: TopologyClass,
): WirePhase[] {
  if (!inventory || !system) return DEFAULT_PHASES;

  const voltage = system.voltage ?? 12;
  const batteries = inventory.batteries ?? [];
  const arrays = inventory.solarArrays ?? [];
  const controllers = inventory.chargeControllers ?? [];
  const inverters = inventory.inverters ?? [];
  const lithium = isLithium(batteries);
  const batNames = batteryNames(batteries);
  const batChem = batteryChemistryLabel(batteries);
  const batConfig = batteryConfig(batteries);
  const batAh = batteryTotalAhStr(batteries);
  const batChargeLimit = batteryChargeLimitStr(batteries);
  const solarNames = solarArrayNames(arrays);
  const mounting = solarMountingType(arrays);
  const solarW = solarTotalW(arrays);
  const solarConfig = solarConfigDesc(arrays);
  const ctrlNames = controllerNames(controllers);
  const invNames = inverterNames(inverters);
  const invPeakW = inverterPeakW(inverters);
  const hasDCDC = hasDcdc(inventory);
  const dcdcNames = dcdcChargerNames(inventory);
  const hasShore = hasShorePower(inventory);
  const hasInv = hasInverter(inventory);
  const hasSol = hasSolar(inventory);

  // ── Preparation Phase ──────────────────────────────────────────────────
  const prepPhase: WirePhase = {
    id: "prep",
    label: "Preparation",
    icon: "ri-clipboard-line",
    color: "#6b7c6e",
    steps: [
      {
        id: "w-prep-1",
        label: `Verify all components — ${batNames}, ${ctrlNames}`,
        description: `Check each component's specs match your ${voltage}V system plan. Look for shipping damage. Verify model numbers before starting any installation.`,
        details: [
          `Unbox and inspect: ${batNames} (${batAh} ${batChem})`,
          `Verify ${ctrlNames} — controller type and max charge current`,
          hasInv ? `Confirm ${invNames} wattage (${invPeakW}W) matches your peak AC load` : "No inverter configured — skip inverter checks",
          `Check MPPT max input voltage against your panel cold Voc calculation`,
          hasDCDC ? "Verify DC-DC charger supports your alternator type (smart vs standard)" : "No DC-DC charger — alternator charging not part of this build",
          lithium
            ? `Confirm ${batNames} BMS charge/discharge limits, low-temp cutoff active, and self-heating status`
            : `Check ${batNames} terminal condition — no corrosion, electrolyte levels (if serviceable)`,
        ],
        safetyNotes: [
          "Do not install damaged components — return for replacement immediately",
          lithium ? "LiFePO4 must have working BMS with low-temp cutoff before any connections" : "Lead-acid/AGM batteries must be in ventilated area — hydrogen gas is explosive",
        ],
        tools: ["Component list printout", "Multimeter", "Torque screwdriver"],
        checks: [
          `All model numbers match the plan`,
          "No visible damage to any component",
          `System voltage confirmed: ${voltage}V`,
          lithium ? "BMS low-temp cutoff verified active" : "Battery terminal voltage confirmed per unit",
        ],
        accentColor: "#6b7c6e",
        estimatedTime: "20 min",
        difficulty: "easy",
      },
      {
        id: "w-prep-2",
        label: "Plan your cable runs and measure lengths",
        description: `Map every cable route for your ${voltage}V system. Add 20% extra for curves and strain relief. Record actual lengths — never guess.`,
        details: [
          `Measure from battery positive busbar to each load/device in your ${voltage}V system`,
          "Account for cable routing through cabinets, conduits, and walls",
          "Keep DC positive and negative cables paired (same route) to minimise loop area",
          "Separate AC cables from DC cables by 150mm minimum where they run parallel",
          hasInv ? `Plan inverter cable route: ${invNames} — highest current cable, keep as short as possible` : "No inverter — DC distribution only",
        ],
        safetyNotes: [
          "Never guess cable lengths — measure twice, cut once",
          `For ${voltage}V systems, voltage drop is magnified — every 0.1V matters`,
        ],
        tools: ["Measuring tape", "Cable routing plan", "Marker pen", "Notepad"],
        checks: [
          "All routes measured and recorded",
          "AC/DC separation planned (150mm min)",
          hasInv ? `Inverter cable route is shortest practical path` : "No inverter cable run needed",
        ],
        accentColor: "#6b7c6e",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
      {
        id: "w-prep-3",
        label: "Calculate cable sizes for every run",
        description: `Use the Cable Run Calculator in the Cable Sizing tab. Vdrop must be < 3% for ${voltage}V. Upsize if marginal — cable is cheap, failure is not.`,
        details: [
          `Enter each cable run: name, length, current, ${voltage}V system voltage`,
          `Target voltage drop: 3% max for ${voltage}V (${(voltage * 0.03).toFixed(1)}V at full load)`,
          "If result is 'marginal', upsize to next standard cable size — do not accept borderline",
          "If result is 'FAIL', significantly upsize or relocate the component closer to the battery",
          "Record recommended sizes in your build journal for future reference",
        ],
        safetyNotes: [
          "Voltage drop is invisible until your inverter cuts out at the worst moment — calculate it now",
        ],
        tools: ["Cable Run Calculator (Cable Sizing tab)", "Wire sizing chart"],
        checks: [
          "All runs calculated",
          "No FAIL results remain",
          "Marginal runs upsized",
        ],
        accentColor: "#6b7c6e",
        estimatedTime: "25 min",
        difficulty: "medium",
      },
    ],
  };

  // ── Battery Phase ──────────────────────────────────────────────────────
  const batterySteps: WireStep[] = [
    {
      id: "w-batt-1",
      label: `Install ${batNames} (${batAh} ${batChem}) — battery compartment`,
      description: `Secure your ${batNames} ${batConfig} configuration in a ventilated, accessible location. ${lithium ? "LiFePO4 needs airflow but does NOT produce hydrogen gas." : "This chemistry requires external venting for hydrogen gas."}`,
      details: [
        `Install ${batNames} in a location with temperature stability`,
        lithium
          ? "LiFePO4 cells are sealed — no external venting required, but ensure airflow for cooling"
          : "Install vent tube from battery box to outside — hydrogen gas is lighter than air and must escape",
        "Install battery tray/box with hold-downs that prevent movement in all directions (braking, cornering, off-road)",
        "Leave 50mm clearance around battery for heat dissipation",
        lithium
          ? `Critical: ${batNames} must NOT be charged below 0°C — verify BMS low-temp cutoff is active. If battery has self-heating, confirm it works.`
          : `${batChem} batteries can be charged at lower temperatures but efficiency drops significantly below 0°C`,
        batteries.length > 0 && batteries[0].installLocation
          ? `Install location is "${batteries[0].installLocation}" — ${batteries[0].installLocation === "engine-bay" ? "use high-temp rated cable and ensure battery is rated for engine bay temps" : batteries[0].installLocation === "insulation" ? "ensure battery is accessible and not completely sealed in" : "ensure adequate ventilation for this location"}`
          : "Choose install location: free-air (best cooling), bundled, conduit, or engine-bay (hottest)",
      ],
      safetyNotes: [
        lithium
          ? "LiFePO4 below 0°C must not charge — BMS low-temp cutoff is your last line of defence"
          : "Lead-acid/AGM produces hydrogen gas while charging — NO sparks or smoking near battery compartment",
        lithium
          ? "Never install lithium batteries in an uninsulated bay if camping in alpine regions"
          : "Always install a hydrogen vent if the battery is in a sealed compartment",
      ],
      tools: ["Battery tray/box", "Hold-down straps or brackets", lithium ? "Temperature sensor" : "Ventilation ducting"],
      checks: [
        "Battery cannot move in any direction — 0 play",
        "Ventilation adequate for chemistry",
        lithium ? "BMS temperature sensor placed directly on battery casing" : "Vent tube runs to outside with no low points",
        "50mm+ clearance maintained on all sides",
      ],
      accentColor: "var(--color-success)",
      estimatedTime: "45 min",
      difficulty: "medium",
    },
    {
      id: "w-batt-2",
      label: `Wire ${batNames} in ${batConfig} configuration`,
      description: `Your ${batNames} bank is configured as ${batConfig}. ${batteries.length > 0 && batteries[0].seriesCount > 1 ? "Series adds voltage." : ""} ${batteries.length > 0 && batteries[0].parallelCount > 1 ? "Parallel adds capacity." : ""} Follow the exact wiring plan for your configuration.`,
      details: [
        batteries.length > 0 && batteries[0].seriesCount > 1
          ? `Series (${batteries[0].seriesCount}S): Connect positive of battery 1 to negative of battery 2. Continue the chain. Total voltage = ${voltage}V.`
          : `Single battery or parallel only: voltage stays at ${voltage}V per unit.`,
        batteries.length > 0 && batteries[0].parallelCount > 1
          ? `Parallel (${batteries[0].parallelCount}P): Connect all positives together, all negatives together. Use equal-length cables for current sharing between strings.`
          : null,
        batteries.length > 0 && batteries[0].seriesCount > 1 && batteries[0].parallelCount > 1
          ? "Series-Parallel: Each series string must be identical in voltage and capacity. Fuse EACH parallel string before the busbar."
          : "Fuse each string before combining at the busbar (if applicable).",
        `Your battery: ${batChem}, ${batAh} total bank capacity`,
        "Install a fuse on EACH parallel string at the battery positive before connecting to the main busbar",
        "Label every cable with voltage and polarity immediately — confusion kills",
      ].filter(Boolean) as string[],
      safetyNotes: [
        batteries.length > 0 && batteries[0].parallelCount > 1
          ? "Parallel batteries must be same chemistry, age, and capacity — within 10%. Your configuration meets this requirement."
          : null,
        `Never connect ${batChem} in parallel with a different chemistry`,
        batteries.length > 0 && batteries[0].seriesCount > 1 && batteries[0].parallelCount > 1
          ? "SP requires BMS coordination — verify your BMS supports series-parallel before wiring"
          : null,
        "Polarity reversal at any connection will destroy equipment instantly",
      ].filter(Boolean) as string[],
      tools: ["Cable lugs", "Crimping tool", "Heat shrink", "Cable labels", "Per-string fuses"],
      checks: [
        `All batteries are same chemistry (${batChem}) and age`,
        "Polarity verified at every single connection point",
        batteries.length > 0 && batteries[0].parallelCount > 1
          ? "Fuses installed on every parallel string before busbar"
          : "Main battery fuse installed",
        `Bank voltage confirmed: ${voltage}V at busbar`,
      ],
      accentColor: "var(--color-success)",
      estimatedTime: batteries.length > 0 && batteries[0].parallelCount > 1 ? "75 min" : "40 min",
      difficulty: batteries.length > 0 && batteries[0].seriesCount > 1 && batteries[0].parallelCount > 1 ? "hard" : "medium",
    },
    {
      id: "w-batt-3",
      label: "Install main battery fuse and shunt",
      description: `Main battery fuse protects your entire ${voltage}V system. Shunt must be on the main negative busbar — NOT just the battery terminal, or your SoC readings will drift.`,
      details: [
        `Main battery fuse: rated for max system current + 25% headroom. For your ${batAh} ${batChem} bank, max charge is ${batChargeLimit}.`,
        "Place main fuse within 150mm of battery positive terminal — shorter = safer",
        "Install shunt on main NEGATIVE busbar — this ensures it sees ALL current paths (loads, charging, inverter)",
        "Shunt on battery terminal only misses alternator/DC-DC charging — SoC will drift significantly",
        `Connect BMS sense wires to shunt terminals if using a battery monitor`,
        hasInv ? `Inverter draw from ${invNames}: up to ${Math.round(invPeakW / voltage)}A — ensure main fuse handles this` : null,
      ].filter(Boolean) as string[],
      safetyNotes: [
        "If shunt is only on battery terminal, alternator charging bypasses it — SoC will drift and you'll wonder why your battery is always 'full'",
        "Main fuse is your last line of defence against a dead short — size it correctly, never oversize",
      ],
      tools: ["Fuse holder", "ANL fuse or Class T fuse", "Shunt (Victron SmartShunt or equivalent)", "Cable lugs"],
      checks: [
        `Main fuse rated for system with ${hasInv ? invPeakW + "W inverter" : "no inverter"}`,
        "Shunt on main negative busbar — all current paths pass through it",
        "BMS sense wires connected to shunt measurement terminals",
        "Fuse within 150mm of battery positive terminal",
      ],
      accentColor: "var(--color-success)",
      estimatedTime: "30 min",
      difficulty: "medium",
    },
  ];

  // ── Solar Phase ────────────────────────────────────────────────────────
  const solarPhase: WirePhase | null = hasSol ? {
    id: "solar",
    label: "Solar Array",
    icon: "ri-sun-line",
    color: "#f59e0b",
    requiresInventory: "solarArrays",
    steps: [
      {
        id: "w-solar-1",
        label: `${mounting === "portable" || mounting === "portable/ground-deployed" ? "Deploy" : "Mount"} ${solarNames} — ${mounting} installation`,
        description: `Your ${solarW}W array uses ${arrays.length} array${arrays.length > 1 ? "s" : ""}: ${solarConfig}. ${mounting === "portable" || mounting === "portable/ground-deployed" ? "Portable/blanket panels — no roof mounting needed. Deploy and connect." : `Mounting type: ${mounting}. Follow the specific instructions for your panel configuration.`}`,
        details: [
          mounting === "roof-mounted" || mounting === "roof_fixed"
            ? `Use stainless steel brackets rated for your panel size. ${solarW}W total — check vehicle roof load capacity (panels + brackets + wind load).`
            : null,
          mounting === "portable" || mounting === "portable/ground-deployed"
            ? "Portable/blanket panels: deploy on level ground facing the sun. Use supplied kickstands for optimal tilt. Secure against wind with pegs or sandbags. NO roof penetrations required — this is plug-and-play."
            : `Mount panels according to your configuration using appropriate hardware.`,
          arrays.map((a) => {
            if (a.mountType) {
              const mountLabels: Record<string, string> = {
                "flush-bonded": `${a.name}: Bonded flush — no air gap. Expect highest heat rise (~50°C above ambient). Ensure panel temp rating is adequate.`,
                "flush-minimal-gap": `${a.name}: Flush with minimal gap — ~40°C heat rise. Acceptable for most panels.`,
                "standoff-brackets": `${a.name}: Standoff brackets with ~30mm gap — ~30°C heat rise. Good cooling.`,
                "tilt-rack": `${a.name}: Tilt rack with ~75mm gap — ~20°C heat rise. Best cooling for fixed panels.`,
                "portable-ground": `${a.name}: Rigid portable on ground — ~10°C heat rise. Excellent cooling.`,
                "blanket-ground": `${a.name}: Solar blanket flat on ground — ~35°C heat rise. Prop up if possible.`,
                "blanket-propped": `${a.name}: Solar blanket propped — ~45°C heat rise. Hot! Limit sun exposure to peak hours.`,
                "elevated-bimini": `${a.name}: Elevated/bimini — ~25°C heat rise. Good airflow.`,
              };
              return mountLabels[a.mountType] || `${a.name}: ${a.mountType} mounting`;
            }
            return `${a.name}: ${a.qty}× ${a.wattsPerPanel}W panels, ${a.seriesCount}S${a.parallelCount}P`;
          }).join("\n"),
          mounting === "portable" || mounting === "portable/ground-deployed"
            ? "Route extension cables from panels to MPPT input. Use outdoor-rated MC4 extension cables. Avoid trip hazards in walkways."
            : "Seal ALL roof penetrations with Sikaflex or marine-grade sealant — a leaking roof destroys interiors",
          mounting !== "portable" && mounting !== "portable/ground-deployed"
            ? "Allow 25mm gap under panels for airflow and cooling — improves output by reducing heat"
            : null,
          mounting === "portable" || mounting === "portable/ground-deployed"
            ? null
            : "Route cables through waterproof cable glands (not drilled holes with silicone)",
          arrays.some((a) => a.mounting === "roof_fixed" || a.mounting === "tilt")
            ? "For vehicles: check roof load capacity — total panel weight + brackets must not exceed roof rating"
            : null,
        ].filter(Boolean) as string[],
        safetyNotes: [
          mounting === "portable" || mounting === "portable/ground-deployed"
            ? "Portable panels can blow away in wind — always peg down or use sandbags. Never deploy in storms."
            : "A leaking roof penetration will destroy your interior — use Sikaflex 221 generously, on EVERY penetration",
          mounting === "roof-mounted" || mounting === "roof_fixed"
            ? "Do not drill into structural roof members — use mounting rails where possible"
            : null,
        ].filter(Boolean) as string[],
        tools: mounting === "portable" || mounting === "portable/ground-deployed"
          ? ["Panel kickstands", "Ground pegs or sandbags", "MC4 extension cables", "Multimeter"]
          : ["Drill", "Sikaflex 221 sealant", "Roof brackets", "Stainless screws", "Cable glands or entry box"],
        checks: [
          mounting === "portable" || mounting === "portable/ground-deployed" ? "Panels secured against wind — pegs or sandbags" : "All roof penetrations sealed with Sikaflex",
          "Panels cannot move — physically grab and shake each one",
          mounting !== "portable" && mounting !== "portable/ground-deployed" ? "Cable entry points are waterproof" : "MC4 connections dry and secure",
          mounting !== "portable" && mounting !== "portable/ground-deployed" ? "Air gap maintained under panels" : "Panels angled for optimal sun exposure",
        ],
        accentColor: "#f59e0b",
        estimatedTime: mounting === "portable" || mounting === "portable/ground-deployed" ? "15 min" : "90 min",
        difficulty: mounting === "portable" || mounting === "portable/ground-deployed" ? "easy" : "hard",
      },
      {
        id: "w-solar-2",
        label: `Wire ${solarNames} to combiner / MPPT (${ctrlNames})`,
        description: `${solarW}W total. Series = higher voltage, lower current. Parallel = same voltage, higher current. Fuse every parallel string before the MPPT.`,
        details: [
          arrays.map((a) => `${a.name}: ${a.seriesCount}S${a.parallelCount}P — ${a.seriesCount > 1 ? `series string voltage = panel Voc × ${a.seriesCount}` : "parallel only — voltage equals single panel Voc"}`).join("\n"),
          `Target MPPT: ${ctrlNames}`,
          "For series strings: connect positive of panel 1 to negative of panel 2. Continue the chain. Final open ends go to combiner/MPPT.",
          "For parallel strings: all positives to combiner positive bus, all negatives to combiner negative bus. Fuse EACH string.",
          "Use MC4 connectors for panel-to-panel connections — tool-crimped, never soldered",
          `Install per-string fuses rated for your configuration — check panel max series fuse rating`,
        ],
        safetyNotes: [
          "NEVER connect panels with significantly mismatched Vmp to the same MPPT — output will clip to the lowest",
          "Always fuse each parallel string — a shorted panel becomes a load for the others, causing fire",
          "MC4 connectors can arc if disconnected under load — cover panels first",
        ],
        tools: ["MC4 connectors", "MC4 crimping tool", "Solar cable (4mm² minimum)", "Combiner box or Y-connectors", "Per-string fuses"],
        checks: [
          "Vmp matched across all panels on same MPPT (max 5% difference)",
          "Per-string fuses installed and correctly rated",
          "All MC4 crimps pass pull test",
          `Cold Voc does not exceed MPPT max input voltage`,
        ],
        accentColor: "#f59e0b",
        estimatedTime: "60 min",
        difficulty: "medium",
      },
      {
        id: "w-solar-3",
        label: `Connect solar to ${ctrlNames} — final hookup`,
        description: `Run solar cable from combiner to MPPT input on ${ctrlNames}. Cover panels before making final connections — live DC can arc and cause serious injury.`,
        details: [
          "Cover ALL panels with blankets or cardboard before making final MPPT connections",
          `Verify open-circuit voltage at combiner output with multimeter — must be below ${ctrlNames} max PV input`,
          "Connect positive to MPPT PV+ and negative to MPPT PV-",
          "DOUBLE-CHECK polarity — reversed polarity destroys MPPT instantly",
          "Secure all cables with strain relief — no tension on MPPT terminals",
        ],
        safetyNotes: [
          "Cover panels before connecting — live DC at 40V+ can sustain an arc",
          "Reversed polarity = instant MPPT destruction — this is not a warranty item",
        ],
        tools: ["Multimeter", "Solar cable", "Cable lugs", "Heat shrink", "Panel covers/blankets"],
        checks: [
          "Panels covered before final connection",
          `Voc measured and confirmed safe for ${ctrlNames}`,
          "Polarity verified at MPPT input — twice",
          "Cables secured with strain relief",
        ],
        accentColor: "#f59e0b",
        estimatedTime: "20 min",
        difficulty: "easy",
      },
    ],
  } : null;

  // ── Charging Phase ─────────────────────────────────────────────────────
  const chargingSteps: WireStep[] = [];

  if (hasDCDC) {
    chargingSteps.push({
      id: "w-chg-1",
      label: `Install ${dcdcNames} — alternator to ${batNames}`,
      description: `Connect your ${dcdcNames} to charge ${batNames} (${batChem}) from the vehicle alternator. Smart alternators require ignition-sense. Standard alternators can use voltage-sense.`,
      details: [
        `Charge target: ${batNames} (${batAh} ${batChem} bank)`,
        `Charger: ${dcdcNames}`,
        "For smart alternators (modern Euro/Japanese vehicles): use ignition-sense (D+) input",
        "For standard alternators: voltage-sense DC-DC also works but ignition-sense is more reliable",
        `Run ${voltage < 24 ? "6mm²" : "4mm²"} or larger cable from starter battery positive to ${dcdcNames} input — install a ${voltage < 24 ? "40A" : "25A"} MIDI fuse within 150mm of starter battery`,
        `Ground ${dcdcNames} to engine block or chassis near alternator — keep ground path short`,
        `Output from ${dcdcNames}: install a ${voltage < 24 ? "40A" : "25A"} MIDI fuse on the output cable to ${batNames}`,
        `${batChem} charge profile: ${lithium ? "14.2-14.6V absorption, 13.5-13.8V float" : "14.4-14.8V absorption, 13.5-13.8V float"}`,
        "Verify cable size from the Cable/Fuse Sizing tab — DC-DC input must account for ~85% efficiency (input draws more than output)",
      ],
      safetyNotes: [
        "Smart alternators will destroy VSRs over time — use ignition-sense DC-DC charger only",
        "DC-DC must have overvoltage protection to prevent backfeed into solar MPPT",
        lithium ? `Verify ${dcdcNames} charge voltage does NOT exceed BMS max — overvoltage = BMS shutdown` : "Ensure DC-DC charge voltage matches chemistry — wrong voltage kills batteries",
        `Install input fuse near starter battery AND output fuse near ${batNames} — fuse BOTH sides of the DC-DC charger`,
      ],
      tools: [`${dcdcNames}`, "Ignition sense wire (if smart alternator)", "Cable lugs", "2× MIDI fuse holders", "Crimping tool", "Multimeter"],
      checks: [
        "Ignition sense connected (if smart alternator)",
        "Input fuse installed within 150mm of starter battery",
        `Output fuse installed near ${batNames}`,
        "Ground connection solid to engine block or chassis",
        `Charge voltage matches ${batChem} profile`,
        "Cable size verified against Cable/Fuse Sizing tab recommendations",
      ],
      accentColor: "#0891b2",
      estimatedTime: "45 min",
      difficulty: "medium",
      requiresComponent: "dcdcCharger",
    });
  }

  if (hasShore) {
    chargingSteps.push({
      id: "w-chg-2",
      label: `Install shore power / AC charger for ${batNames}`,
      description: `Connect your AC charger or inverter-charger to charge ${batNames} (${batChem}) from shore power. Profile must match your battery chemistry.`,
      details: [
        `Charging target: ${batNames} (${batAh} ${batChem})`,
        hasInv
          ? `Inverter-charger (${invNames}): wire shore power input to AC-in terminal`
          : "Standalone charger: ensure charging profile matches battery chemistry exactly",
        lithium
          ? "For LiFePO4: charger must NOT have equalisation stage — it can overcharge and damage cells"
          : `For ${batChem}: ensure charger supports correct absorption and float voltages`,
        `Install RCD on AC input if hardwired — ${voltage >= 200 ? "mandatory for 240V in Australia/NZ" : "required by code"}`,
        "Earth-neutral bond must be relay-switched (not permanent bond) — test with multimeter",
      ],
      safetyNotes: [
        lithium
          ? "Dumb lead-acid charger + LiFePO4 = fire risk — verify profile has NO equalisation before first charge"
          : `Charger must match ${batChem} profile — wrong voltage causes permanent damage`,
      ],
      tools: ["Inverter-charger or standalone charger", "AC cable", "RCD breaker", "Earth bonding wire", "Multimeter"],
      checks: [
        `Charger profile matches ${batChem} charging requirements`,
        "RCD installed and test button works",
        "Earth-neutral bond relay functioning (not permanently bonded)",
      ],
      accentColor: "#0891b2",
      estimatedTime: "60 min",
      difficulty: "hard",
      requiresComponent: "shorePower",
    });
  }

  if (hasDCDC || hasShore) {
    chargingSteps.push({
      id: "w-chg-3",
      label: `Validate combined charge current ≤ ${batNames} BMS limit`,
      description: `Add ALL charge sources. Total must not exceed ${batNames} maximum safe charge current (${batChargeLimit}). Overcharging lithium is dangerous.`,
      details: [
        hasSol ? `Solar max: ${solarW}W ÷ ${voltage}V ≈ ${Math.round(solarW / voltage)}A` : "Solar: none configured",
        hasDCDC ? `DC-DC charger: check datasheet for max output current` : "DC-DC: none configured",
        hasShore ? `Shore charger: check datasheet for max output current` : "Shore: none configured",
        `Sum of ALL three sources must be ≤ ${batChargeLimit} (your ${batChem} bank limit)`,
        lithium
          ? `Your ${batNames} BMS will cut off if charge exceeds ${batChargeLimit} — configure chargers to stay below this`
          : `Your ${batChem} batteries should stay below ${batChargeLimit} to prevent overheating`,
        "If total exceeds limit: configure each charger to lower its output in its settings",
      ],
      safetyNotes: [
        lithium
          ? "Overcharging lithium can cause permanent damage or thermal runaway — never exceed BMS charge limit"
          : "Overcharging any battery generates heat and gas — stay within limits",
        `Your bank limit is ${batChargeLimit} — write this on the battery box`,
      ],
      tools: ["Charger datasheets", "Calculator", "Clamp meter (to verify actual charge current)"],
      checks: [
        `Combined charge current ≤ ${batChargeLimit}`,
        "Each charger output verified or configured",
        "Clamp meter confirms actual charge current matches expectations",
      ],
      accentColor: "#0891b2",
      estimatedTime: "15 min",
      difficulty: "easy",
    });
  }

  const chargingPhase: WirePhase | null = chargingSteps.length > 0 ? {
    id: "charging",
    label: "Charging Sources",
    icon: "ri-flashlight-line",
    color: "#0891b2",
    steps: chargingSteps,
  } : null;

  // ── Distribution Phase ─────────────────────────────────────────────────
  const distSteps: WireStep[] = [];

  // Busbar step — topology-aware: T1 skips, T2 = single pair, T3 = dual
  const topologyLabel = topologyClass === "T1" ? "direct-wired (no busbar)" : topologyClass === "T3" ? "dual busbar (separate charge/load)" : "single busbar pair";

  if (topologyClass !== "T1") {
    distSteps.push({
      id: "w-dist-1",
      label: `Install ${topologyClass === "T3" ? "charging and load busbars" : "positive and negative busbars"} — ${topologyLabel}`,
      description: `Busbars are the distribution backbone for your ${voltage}V system. ${topologyClass === "T3" ? "T3 topology splits charging sources onto a separate busbar from loads — cleaner, safer, easier to troubleshoot." : "All charge sources and loads converge at a single busbar pair."} Size for 2× current capacity. Keep DC and AC busbars physically separate.`,
      details: [
        topologyClass === "T3"
          ? "Charging busbar: solar MPPT and DC-DC outputs converge here → connects to battery through a fused link"
          : "Positive busbar: all load and charge positives converge here — this is your power hub",
        topologyClass === "T3"
          ? "Load busbar: all DC loads and inverter input connect here — isolated from charging path"
          : "Negative busbar: all load and charge negatives converge here — single-point grounding",
        `Size busbar for 2× your expected peak current — ${hasInv ? `inverter alone draws ~${Math.round(invPeakW / voltage)}A` : "calculate from your total DC loads"}`,
        "Mount busbars in accessible location with cover — accidental shorting with tools is a real risk",
        "Label EVERY terminal with circuit name and fuse rating — a year from now you won't remember",
      ],
      safetyNotes: [
        "Busbar is the backbone — undersizing creates a resistance bottleneck and potential fire hazard",
        "COVER busbars — accidental shorting with a dropped tool is one of the most common causes of electrical fires in builds",
      ],
      tools: ["Copper busbars (rated for 2× peak current)", "Mounting hardware", "Terminal covers", "Cable labels", "Label maker"],
      checks: [
        `Busbar rated for at least 2× expected peak current`,
        "Every terminal labeled with circuit name and fuse rating",
        "Covers installed securely",
        "DC and AC busbars physically separated (>150mm)",
      ],
      accentColor: "var(--color-warning)",
      estimatedTime: topologyClass === "T3" ? "45 min" : "30 min",
      difficulty: "medium",
    });
  } else {
    distSteps.push({
      id: "w-dist-1",
      label: "Direct wiring — no busbar needed (T1 topology)",
      description: `Your T1 topology connects components directly without a central busbar. This is simpler but less flexible — all connections are point-to-point.`,
      details: [
        "T1 topology: battery connects directly to each load and charge source",
        "Ensure each direct connection has its own appropriately sized fuse at the battery end",
        "Label every direct cable run — with no central busbar, tracing faults is harder",
        "Consider upgrading to T2 or T3 if you add more than 2-3 components in future",
      ],
      safetyNotes: [
        "Without a busbar, every circuit must be individually fused at the battery — there's no single disconnect point",
        "Point-to-point wiring is harder to troubleshoot than busbar-based systems",
      ],
      tools: ["Cable lugs", "Crimping tool", "Heat shrink", "Cable labels"],
      checks: [
        "Every direct connection individually fused",
        "All cables labeled at both ends",
        "No exposed terminals",
      ],
      accentColor: "var(--color-warning)",
      estimatedTime: "20 min",
      difficulty: "easy",
    });
  }

  // Fuse discrimination step should NOT be conditional on inverter - make it always present
  distSteps.push({
    id: "w-dist-2",
    label: "Install fuse discrimination hierarchy",
    description: `Downstream fuse must ALWAYS trip before upstream. Rule: downstream × 1.6 < upstream. If the battery fuse blows first, you lose EVERYTHING.`,
    details: [
      `Main battery fuse (upstream): sized for total system — ${batChargeLimit} max charge + headroom`,
      hasInv ? `${invNames} breaker: ~${Math.round(invPeakW / voltage * 1.25)}A — must trip before battery fuse` : null,
      hasDCDC ? `DC-DC breaker: sized for DC-DC output — must trip before battery fuse` : null,
      "Per-load fuses: sized for each circuit's cable ampacity — fuse protects the CABLE, not the device",
      "Verify discrimination rule: each downstream fuse rating × 1.6 < upstream fuse rating",
    ].filter(Boolean) as string[],
    safetyNotes: [
      "If the battery fuse blows first, you lose ALL power — cascading failure, lights out, no comms",
      "Cable ampacity MUST exceed breaker rating, or the cable becomes the fuse — and cables catch fire",
      "A 100A breaker on 50A cable does NOT protect the cable — the breaker will never trip while the cable melts",
    ],
    tools: ["Fuse holders", "DC breakers", "Fuse rating chart", "Cable ampacity reference", "Label maker"],
    checks: [
      "Discrimination rule verified for all circuit branches",
      "Every cable's ampacity exceeds its breaker/fuse rating",
      "No bypassed or bridged fuses anywhere in the system",
      `Battery fuse is the absolute last line of defence — everything else must trip first`,
    ],
    accentColor: "var(--color-warning)",
    estimatedTime: "45 min",
    difficulty: "hard",
  });

  // Re-add inverter-specific steps back under the correct guard
  if (hasInv) {
    distSteps.push({
      id: "w-dist-3",
      label: `Install ${invNames} (${invPeakW}W) — cable and breaker sizing`,
      description: `${invNames} draws the highest current in your ${voltage}V system. Cable must handle peak inverter load with minimal voltage drop.`,
      details: [
        `Inverter peak DC current: ${invPeakW}W ÷ ${voltage}V ÷ 0.9 efficiency ≈ ${Math.round(invPeakW / voltage / 0.9)}A`,
        `Cable from battery to ${invNames}: size for ${Math.round(invPeakW / voltage / 0.9)}A + voltage drop < 3%`,
        `Breaker between battery and inverter: 1.25× continuous current = ${Math.round(invPeakW / voltage * 1.25)}A, must be < cable ampacity`,
        `For ${invPeakW}W at ${voltage}V, recommended cable: ${voltage === 12 ? (invPeakW > 2000 ? "50mm² minimum" : invPeakW > 1000 ? "35mm²" : "25mm²") : invPeakW > 3000 ? "35mm²" : "16mm²"}`,
        `Mount ${invNames} in dry, ventilated location near battery — shorter cable = less voltage drop`,
      ],
      safetyNotes: [
        "Inverter cable is the highest-stress cable in your system — never undersize, go one size up for safety",
        "Modified sine inverters cannot run induction cooktops, microwaves with turntables, or variable-speed motors",
        `At ${voltage}V, a 2000W inverter pulls ${Math.round(2000 / voltage)}A — this is more than most starter motor cables`,
      ],
      tools: ["Inverter", `Heavy cable (check sizing above)`, "DC breaker", "Cable lugs", "Torque wrench"],
      checks: [
        `Cable sized for ${Math.round(invPeakW / voltage / 0.9)}A peak + voltage drop`,
        "Breaker correctly rated < cable ampacity",
        "Inverter mounted in dry, ventilated location",
        `All terminals torqued to manufacturer spec — loose connections get HOT`,
      ],
      accentColor: "var(--color-warning)",
      estimatedTime: "45 min",
      difficulty: "hard",
      requiresComponent: "inverter",
    });

    distSteps.push({
      id: "w-dist-4",
      label: "Run AC circuits from inverter output",
      description: `AC outlets and hardwired appliances from ${invNames}. All must have RCD protection if hardwired. Label every circuit at the distribution board.`,
      details: [
        `From ${invNames} AC output, run AC cable to distribution board or outlets`,
        "Install RCD on all hardwired circuits — this is NOT optional",
        "Label every AC circuit at the distribution board — 'GPO kitchen', 'Water heater', etc.",
        "Test RCD trip button — must cut power within 30ms",
        "For inverter-chargers: verify automatic neutral-earth bond relay engages on inverter mode and releases on shore power",
        `Microwave rated '900W' actually draws ~1400W from ${invNames} — plan for this`,
      ],
      safetyNotes: [
        "A missing RCD can kill someone — it is NEVER optional for hardwired AC circuits",
        "Permanent neutral-earth bond on an inverter-charger creates a shock hazard on shore power — relay MUST switch",
      ],
      tools: ["AC cable", "AC outlets", "RCD breaker", "Distribution board", "Multimeter"],
      checks: [
        "RCD test button trips and resets correctly",
        "All AC circuits labeled at distribution board",
        "Neutral-earth bond relay tested (if inverter-charger)",
        `No AC cable runs parallel to DC cables within 150mm`,
      ],
      accentColor: "var(--color-warning)",
      estimatedTime: "60 min",
      difficulty: "hard",
      requiresComponent: "inverter",
    });
  }

  const distPhase: WirePhase = {
    id: "distribution",
    label: "Distribution & Inverter",
    icon: "ri-node-tree",
    color: "var(--color-warning)",
    steps: distSteps,
  };

  // ── Test Phase ─────────────────────────────────────────────────────────
  const testPhase: WirePhase = {
    id: "test",
    label: "Testing & Commission",
    icon: "ri-test-tube-line",
    color: "#16a34a",
    steps: [
      {
        id: "w-test-1",
        label: `Continuity and polarity checks — ${voltage}V system`,
        description: "Before applying ANY power, verify every connection is correct and there are absolutely no shorts. This step catches 80% of installation errors.",
        details: [
          "DISCONNECT battery before ALL continuity testing — testing live can damage your multimeter",
          "Check continuity from battery positive to every load positive — should beep at each destination",
          "Check NO continuity between positive and negative anywhere — must be completely open circuit",
          `Verify polarity at every major component: ${hasSol ? `${ctrlNames} (MPPT)` : "no solar"}, ${hasInv ? `${invNames} (inverter)` : "no inverter"}, ${hasDCDC ? `${dcdcNames}` : "no DC-DC"}`,
          "Check resistance from negative busbar to chassis: must be < 0.1 ohm for proper grounding",
        ],
        safetyNotes: [
          "Never test continuity with battery connected — you will damage your multimeter at minimum",
          "A missed short now becomes an electrical fire later — be methodical and thorough",
        ],
        tools: ["Multimeter", "Continuity tester"],
        checks: [
          "All positives continuous from battery to destination",
          "ZERO shorts anywhere — no continuity between + and -",
          "Polarity correct at every device terminal",
          "Negative busbar to chassis < 0.1Ω",
        ],
        accentColor: "#16a34a",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
      {
        id: "w-test-2",
        label: "Load test and voltage drop verification",
        description: `Apply known loads to your ${batNames} system. Measure voltage at battery AND at the load. The difference is your actual voltage drop — it must match your calculations from the Cable/Fuse Sizing tab.`,
        details: [
          hasInv ? `Apply a known load (e.g., kettle or heater ~1000W) through ${invNames}. Measure ${batNames} voltage under load.` : "Apply DC loads and measure battery voltage.",
          "Measure voltage at the inverter/load terminals under the same load — use a second multimeter or quick swap",
          "Difference = actual voltage drop. Compare to your calculated value from the Cable/Fuse Sizing tab.",
          "If actual drop > calculated: check ALL connections — a loose terminal adds significant resistance",
          `Monitor ${batNames} temperature during load test — ${lithium ? "BMS should not engage thermal protection" : "battery should not get hot to touch"}`,
        ],
        safetyNotes: [
          "Start with SMALL loads and build up — don't hit your max load immediately",
          "Feel every connection with the back of your hand during load test — if any spot is warm, you have a resistance problem",
          "A warm connection under load WILL fail eventually — fix it now, not on the road",
        ],
        tools: ["Multimeter (2 if possible)", "Clamp meter", "Known loads (kettle, heater, etc.)"],
        checks: [
          "Voltage drop matches calculation within 0.2V",
          "No warm connections detected during load test",
          `${batNames} temperature stable under load`,
          "All devices function correctly under combined load",
        ],
        accentColor: "#16a34a",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
    ],
  };

  // ── Assemble ───────────────────────────────────────────────────────────
  const phases: WirePhase[] = [prepPhase, { id: "battery", label: "Battery Bank", icon: "ri-battery-2-charge-line", color: "var(--color-success)", steps: batterySteps }];

  if (solarPhase) phases.push(solarPhase);
  if (chargingPhase) phases.push(chargingPhase);
  phases.push(distPhase);
  phases.push(testPhase);

  return phases;
}

// ── Default (no rig) phases ──────────────────────────────────────────────
const DEFAULT_PHASES: WirePhase[] = [
  {
    id: "prep",
    label: "Preparation",
    icon: "ri-clipboard-line",
    color: "#6b7c6e",
    steps: [
      {
        id: "w-prep-1",
        label: "Verify all components against your plan",
        description: "Check each component's specs match what you sized. Look for shipping damage. Verify model numbers.",
        details: ["Unbox each component and check for physical damage", "Verify model numbers match your Component Wizard plan", "Check MPPT max input voltage against your panel cold Voc", "Confirm inverter wattage matches your peak AC load + 20% headroom", "Verify battery BMS charge/discharge limits"],
        safetyNotes: ["Do not install damaged components — return for replacement"],
        tools: ["Component list printout", "Multimeter"],
        checks: ["All model numbers match", "No visible damage", "MPPT voltage window confirmed"],
        accentColor: "#6b7c6e",
        estimatedTime: "20 min",
        difficulty: "easy",
      },
      {
        id: "w-prep-2",
        label: "Plan your cable runs and measure lengths",
        description: "Map every cable route. Add 20% extra for curves and strain relief. Record actual lengths.",
        details: ["Measure from battery positive busbar to each load/device", "Account for cable routing through cabinets and walls", "Keep DC positive and negative cables paired (same route)", "Separate AC cables from DC cables by 150mm minimum", "Plan for future expansion — leave conduit capacity"],
        safetyNotes: ["Never guess cable lengths — measure twice", "Budget 20% extra for routing curves"],
        tools: ["Measuring tape", "Cable routing plan", "Marker pen"],
        checks: ["All routes measured", "AC/DC separation planned", "Future expansion space allowed"],
        accentColor: "#6b7c6e",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
      {
        id: "w-prep-3",
        label: "Calculate cable sizes for every run",
        description: "Use the Cable Run Calculator below. Vdrop must be < 3% for 12V, < 2% for 24V. Upsize if marginal.",
        details: ["Enter each cable run: name, length, current, system voltage", "Target voltage drop: 3% max for 12V, 2% for 24V, 1.5% for 48V", "If result is 'marginal', upsize to next standard cable size", "If result is 'FAIL', significantly upsize or relocate the component", "Record recommended sizes in your build journal"],
        safetyNotes: ["Voltage drop is invisible until your inverter cuts out — calculate it now", "12V systems are most sensitive to drop"],
        tools: ["Cable Run Calculator (below)", "Wire sizing chart"],
        checks: ["All runs calculated", "No FAIL results", "Marginal runs upsized"],
        accentColor: "#6b7c6e",
        estimatedTime: "25 min",
        difficulty: "medium",
      },
    ],
  },
  {
    id: "battery",
    label: "Battery Bank",
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    steps: [
      {
        id: "w-batt-1",
        label: "Install battery compartment with ventilation",
        description: "Secure battery in ventilated, accessible location. LiFePO4 needs airflow but not external venting.",
        details: ["Choose location with temperature stability (avoid engine bay for lithium)", "Install battery tray/box with hold-downs that prevent movement in all directions", "For lead-acid: ensure external venting (hydrogen gas)", "For LiFePO4: ensure airflow but sealed cells don't need external venting", "Leave 50mm clearance around battery for heat dissipation"],
        safetyNotes: ["LiFePO4 below 0C must not charge — install temperature sensor", "Never install lithium in uninsulated bay if camping in alpine regions"],
        tools: ["Battery tray/box", "Hold-down straps", "Ventilation ducting (lead-acid)"],
        checks: ["Battery cannot move in any direction", "Ventilation adequate", "Temperature sensor placed on battery"],
        accentColor: "var(--color-success)",
        estimatedTime: "45 min",
        difficulty: "medium",
      },
      {
        id: "w-batt-2",
        label: "Wire batteries in S, P, or SP configuration",
        description: "Follow your battery bank plan. Series adds voltage, parallel adds capacity. SP requires per-string BMS.",
        details: ["For series: connect positive of battery 1 to negative of battery 2. Total voltage = sum of individual voltages.", "For parallel: connect all positives together, all negatives together. Use equal-length cables for balance.", "For SP: each series string must have its own BMS or coordinated BMS system", "Install fuse on EACH parallel string before the busbar", "Label every cable with voltage and polarity immediately"],
        safetyNotes: ["Parallel batteries must be same chemistry, age, capacity — within 10%", "Never connect AGM and LiFePO4 in parallel", "SP requires BMS coordination — verify before wiring"],
        tools: ["Cable lugs", "Crimping tool", "Heat shrink", "Cable labels", "Fuses"],
        checks: ["All batteries same chemistry and age", "Polarity verified at every connection", "Fuses on every parallel string"],
        accentColor: "var(--color-success)",
        estimatedTime: "60 min",
        difficulty: "hard",
      },
      {
        id: "w-batt-3",
        label: "Install main battery fuse and shunt",
        description: "Main battery fuse protects the entire system. Shunt must be on the main negative busbar.",
        details: ["Main battery fuse: rated for max system current + 25% headroom", "Place main fuse within 150mm of battery positive terminal", "Install shunt on main negative busbar (not just battery terminal)", "Shunt must see ALL current paths: loads, charging, inverter", "Connect BMS sense wires to shunt terminals"],
        safetyNotes: ["Shunt on battery terminal only misses DC-DC charging — SoC will drift", "Main fuse is your last line of defense — size it correctly"],
        tools: ["Fuse holder", "ANL fuse or Class T fuse", "Shunt (Victron SmartShunt or similar)", "Cable lugs"],
        checks: ["Main fuse rated correctly", "Shunt on main negative busbar", "BMS sense wires connected"],
        accentColor: "var(--color-success)",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
    ],
  },
  {
    id: "solar",
    label: "Solar Array",
    icon: "ri-sun-line",
    color: "#f59e0b",
    requiresInventory: "solarArrays",
    steps: [
      {
        id: "w-solar-1",
        label: "Mount solar panels with waterproof penetrations",
        description: "Secure panels with appropriate brackets. Seal ALL roof penetrations. Check structural integrity.",
        details: ["Use stainless steel brackets rated for your panel size and wind load", "Seal all roof penetrations with Sikaflex or marine-grade sealant", "Allow 25mm gap under panels for airflow and cooling", "Route cables through waterproof cable glands (not zip-tie holes)", "For vans: check roof load capacity — panels + brackets + wind load"],
        safetyNotes: ["A leaking roof penetration will destroy your van's interior — seal generously", "Use Sikaflex 221 or equivalent — not silicone"],
        tools: ["Drill", "Sikaflex sealant", "Roof brackets", "Stainless screws", "Cable glands"],
        checks: ["All penetrations sealed", "Panels secure — cannot move in wind", "Cable glands waterproof"],
        accentColor: "#f59e0b",
        estimatedTime: "90 min",
        difficulty: "hard",
      },
      {
        id: "w-solar-2",
        label: "Wire panel strings to combiner box / MPPT",
        description: "Series = higher voltage, lower current. Parallel = same voltage, higher current. SP = mixed. Fuse every string.",
        details: ["Series wiring: positive of panel 1 to negative of panel 2. Continue chain. Final open ends go to MPPT.", "Parallel wiring: all positives to combiner positive bus. All negatives to combiner negative bus. Fuse EACH string.", "Mixed SP: wire each series string first, then parallel the strings at the combiner", "Use MC4 connectors for panel-to-panel connections (tool-crimped, not soldered)", "Install per-string fuses in combiner box before MPPT input"],
        safetyNotes: ["NEVER connect panels with mismatched Vmp to same MPPT — output will clip", "Always fuse each string — a shorted panel becomes a load for the others"],
        tools: ["MC4 connectors", "MC4 crimping tool", "Solar cable (4mm2 minimum)", "Combiner box with fuses"],
        checks: ["Vmp mismatch < 5% for panels on same MPPT", "Per-string fuses installed", "MC4 crimps tested with pull test"],
        accentColor: "#f59e0b",
        estimatedTime: "60 min",
        difficulty: "medium",
      },
      {
        id: "w-solar-3",
        label: "Connect solar cables to MPPT input",
        description: "Run solar cable from combiner to MPPT. Observe polarity. Cover panels before connecting.",
        details: ["Cover ALL panels with blankets or cardboard before making final connections", "Verify open-circuit voltage at combiner output with multimeter before connecting", "Confirm Voc < MPPT max input voltage (use cold Voc calculation)", "Connect positive to MPPT PV+ and negative to MPPT PV-", "Double-check polarity — reversed polarity can destroy MPPT"],
        safetyNotes: ["Cover panels before connecting — live DC at 40V+ can arc", "Reversed polarity = instant MPPT destruction"],
        tools: ["Multimeter", "Solar cable", "Cable lugs", "Heat shrink"],
        checks: ["Panels covered before connection", "Voc measured and confirmed safe", "Polarity verified twice"],
        accentColor: "#f59e0b",
        estimatedTime: "20 min",
        difficulty: "easy",
      },
    ],
  },
  {
    id: "charging",
    label: "Charging Sources",
    icon: "ri-flashlight-line",
    color: "#0891b2",
    steps: [
      {
        id: "w-chg-1",
        label: "Install DC-DC charger from alternator",
        description: "Smart alternators require ignition-sense DC-DC. Standard alternators can use VSR or DC-DC.",
        requiresComponent: "dcdcCharger",
        details: ["For smart alternators: use ignition-sense (D+) input on DC-DC", "For standard alternators: VSR or voltage-sense DC-DC both work", "Run 6mm2 or larger cable from starter battery positive to DC-DC input", "Ground DC-DC to engine block or chassis near alternator", "Install fuse near starter battery: 1.25x DC-DC max input current"],
        safetyNotes: ["Smart alternators will destroy VSRs — use ignition-sense DC-DC only", "DC-DC must have overvoltage protection to prevent backfeed into solar"],
        tools: ["DC-DC charger", "Ignition sense wire", "Cable lugs", "Fuse holder"],
        checks: ["Ignition sense connected (smart alternator)", "Input fuse sized correctly", "Ground connection solid"],
        accentColor: "#0891b2",
        estimatedTime: "45 min",
        difficulty: "medium",
      },
      {
        id: "w-chg-2",
        label: "Install shore power / AC charger (if applicable)",
        description: "If you have an inverter-charger, this handles shore power. If standalone charger, ensure lithium-compatible profile.",
        requiresComponent: "shorePower",
        details: ["Inverter-charger (e.g., MultiPlus): wire shore power input to inverter AC-in", "Standalone charger: ensure charging profile matches battery chemistry", "For LiFePO4: charger must NOT have equalization stage", "Install RCD on AC input if hardwired (Australia mandatory)", "Earth-neutral bond must be relay-switched (not permanent)"],
        safetyNotes: ["Dumb lead-acid charger + lithium = fire risk — verify profile before first charge", "RCD is mandatory for 240V hardwired in Australia"],
        tools: ["Inverter-charger or standalone charger", "AC cable", "RCD breaker", "Earth bonding wire"],
        checks: ["Charger profile matches battery chemistry", "RCD installed and tested", "Earth-neutral bond relay working"],
        accentColor: "#0891b2",
        estimatedTime: "60 min",
        difficulty: "hard",
      },
      {
        id: "w-chg-3",
        label: "Validate combined charge current ≤ battery max",
        description: "Add all charge sources: solar + alternator + shore. Total must not exceed battery BMS charge limit.",
        details: ["Solar max output: read from MPPT datasheet", "DC-DC max output: read from DC-DC datasheet", "Shore charger max output: read from charger datasheet", "Sum all three: total charge current", "Compare to battery BMS max charge current (typically 0.3-0.5C for LiFePO4)"],
        safetyNotes: ["Overcharging lithium can cause thermal runaway — never exceed BMS limit", "If total > BMS limit, configure chargers to lower output"],
        tools: ["Datasheets for all chargers", "Calculator"],
        checks: ["Combined charge current ≤ battery max", "Each charger output configured if needed"],
        accentColor: "#0891b2",
        estimatedTime: "10 min",
        difficulty: "easy",
      },
    ],
  },
  {
    id: "distribution",
    label: "Distribution & Inverter",
    icon: "ri-node-tree",
    color: "var(--color-warning)",
    steps: [
      {
        id: "w-dist-1",
        label: "Install positive and negative busbars",
        description: "Busbars are the distribution backbone. Size for 2x current capacity. Keep DC and AC busbars separate.",
        details: ["Positive busbar: all load and charge positives converge here", "Negative busbar: all load and charge negatives converge here", "Size busbar for 2x your expected peak current (future-proofing)", "Mount busbars in accessible location with cover", "Label every terminal with circuit name and fuse rating"],
        safetyNotes: ["Busbar is the backbone — undersizing it creates a bottleneck and fire risk", "Cover busbars — accidental shorting with tools is common"],
        tools: ["Busbars (copper, rated)", "Mounting screws", "Terminal covers", "Cable labels"],
        checks: ["Busbar rated for 2x expected current", "All terminals labeled", "Covers installed"],
        accentColor: "var(--color-warning)",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
      {
        id: "w-dist-2",
        label: "Install fuse discrimination hierarchy",
        description: "Downstream fuse must trip before upstream fuse. Rule: downstream * 1.6 < upstream.",
        details: ["Battery fuse (upstream): 150A for most 12V systems", "Inverter breaker: 80A (should trip before battery fuse)", "DC-DC breaker: 40A (should trip before battery fuse)", "Per-load fuses: sized for each circuit's cable", "Verify: each downstream rating * 1.6 < upstream rating"],
        safetyNotes: ["If battery fuse blows first, you lose ALL power — cascading failure", "Cable ampacity must exceed breaker rating, or cable becomes the fuse"],
        tools: ["Fuse holders", "Breakers", "Fuse rating chart"],
        checks: ["Discrimination rule verified for all branches", "Cable ampacity > breaker for every circuit", "No bypassed fuses"],
        accentColor: "var(--color-warning)",
        estimatedTime: "45 min",
        difficulty: "hard",
      },
      {
        id: "w-dist-3",
        label: "Install inverter with correct cable and breaker",
        description: "Inverter draws the highest current in your system. Cable and breaker must be sized for peak inverter load.",
        requiresComponent: "inverter",
        details: ["Calculate inverter peak DC current: inverter watts / system voltage / inverter efficiency", "Example: 2000W inverter at 12V, 90% efficiency = 185A peak", "Cable from battery to inverter: size for 185A + voltage drop < 3%", "Breaker between battery and inverter: 1.25x continuous current, < cable ampacity", "Mount inverter in dry, ventilated location near battery"],
        safetyNotes: ["Inverter cable is the highest-stress cable in your system — never undersize", "Modified sine inverters cannot run induction cooktops or microwaves reliably"],
        tools: ["Inverter", "Heavy cable (35mm2+ for 2000W/12V)", "DC breaker", "Cable lugs", "Torque wrench"],
        checks: ["Cable sized for peak current + Vdrop", "Breaker < cable ampacity", "Inverter in dry ventilated location"],
        accentColor: "var(--color-warning)",
        estimatedTime: "45 min",
        difficulty: "hard",
      },
      {
        id: "w-dist-4",
        label: "Run AC circuits from inverter output",
        description: "AC outlets, hardwired appliances. All must have RCD if hardwired. Label every circuit.",
        requiresComponent: "inverter",
        details: ["From inverter AC output, run AC cable to distribution board or outlets", "Install RCD on hardwired circuits (Australia mandatory for 240V)", "Label every AC circuit at the distribution board", "Test RCD trip button — must cut power within 30ms", "For inverter-chargers: verify automatic neutral-earth bond relay"],
        safetyNotes: ["A missing RCD can kill someone — it's not optional in Australia", "Microwave '900W' rating is output — it draws 1400W from inverter"],
        tools: ["AC cable", "AC outlets", "RCD breaker", "Distribution board"],
        checks: ["RCD test button works", "All circuits labeled", "Neutral-earth bond relay tested (inverter-charger)"],
        accentColor: "var(--color-warning)",
        estimatedTime: "60 min",
        difficulty: "hard",
      },
    ],
  },
  {
    id: "test",
    label: "Testing & Commission",
    icon: "ri-test-tube-line",
    color: "#16a34a",
    steps: [
      {
        id: "w-test-1",
        label: "Continuity and polarity checks with multimeter",
        description: "Before applying power, verify every connection is correct and there are no shorts.",
        details: ["Disconnect battery before continuity testing", "Check continuity from battery positive to every load positive (should beep)", "Check NO continuity between positive and negative (must be open circuit)", "Verify polarity at every major component: MPPT, inverter, DC-DC", "Check resistance to chassis: negative busbar to chassis < 0.1 ohm"],
        safetyNotes: ["Never test continuity with battery connected — you can damage your multimeter", "A short you miss now becomes a fire later"],
        tools: ["Multimeter", "Continuity tester"],
        checks: ["All positives continuous from battery", "No shorts anywhere", "Polarity correct at every device"],
        accentColor: "#16a34a",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
      {
        id: "w-test-2",
        label: "Power up in correct sequence: battery → solar → alternator → loads",
        description: "Commissioning order matters. Battery first gives reference voltage. Solar second avoids MPPT fault. Loads last prevents inrush damage.",
        details: ["Step 1: Connect battery. Verify voltage at busbars.", "Step 2: Connect solar (panels covered). Uncover and verify MPPT boots.", "Step 3: Start engine, verify DC-DC activates and charges.", "Step 4: Turn on inverter. Verify AC output with multimeter.", "Step 5: Apply loads progressively: small first, then large."],
        safetyNotes: ["Connecting solar before battery can fault the MPPT", "Connecting inverter before battery can weld BMS contactors"],
        tools: ["Multimeter", "Clamp meter"],
        checks: ["Battery voltage at busbars", "MPPT shows charging", "DC-DC shows charging", "AC output voltage correct"],
        accentColor: "#16a34a",
        estimatedTime: "40 min",
        difficulty: "medium",
      },
      {
        id: "w-test-3",
        label: "Load test and voltage drop verification",
        description: "Apply known loads. Measure voltage at battery and at load. Verify drop is within calculated limits.",
        details: ["Apply a known load (e.g., 1000W kettle). Measure battery voltage under load.", "Measure voltage at the inverter terminals under same load.", "Difference = actual voltage drop. Compare to calculated value.", "If actual drop > calculated: check connections (loose terminal = extra resistance)", "Monitor battery temperature during load test"],
        safetyNotes: ["Start with small loads and build up — don't hit full load immediately", "Monitor for unusual heat at any connection"],
        tools: ["Multimeter", "Clamp meter", "Known loads"],
        checks: ["Voltage drop matches calculation", "No unusual heat at connections", "Battery temperature stable"],
        accentColor: "#16a34a",
        estimatedTime: "30 min",
        difficulty: "medium",
      },
    ],
  },
];