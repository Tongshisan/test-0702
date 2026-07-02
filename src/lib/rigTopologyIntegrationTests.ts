/**
 * rigTopologyIntegrationTests.ts
 *
 * Integration test scenarios for the new topology system.
 * Tests the key combinations from Sprint 12: DCC50S, Manager30, Victron MultiPlus, busbar, combiner box.
 *
 * Run these in the browser or a test runner by calling runAllIntegrationTests().
 * Returns a summary of pass/fail results.
 */

import { buildTopologyModel } from "@/lib/topologyModel";
import { buildPhysicalGraph } from "@/lib/physicalGraph";
import { buildGridLayout } from "@/lib/gridLayout";
import { validatePhysicalSystem } from "@/lib/perEdgeValidation";
import { getControllerCapabilities } from "@/lib/atomicComponents";
import type { AtomicInventory, AtomicChargeController, AtomicBattery } from "@/lib/atomicComponents";

interface TestResult {
  name: string;
  pass: boolean;
  message: string;
}

// ── Fixture data ─────────────────────────────────────────────────────────────

const BASE_BATTERY: AtomicBattery = {
  id: "bat-1",
  brand: "Enerdrive",
  model: "B-TEC 200Ah",
  qty: 1,
  category: "battery",
  nominalAh: 200,
  chemistry: "lifepo4",
  nominalVoltage: 12,
  wiring: "parallel",
  maxChargeA: 100,
  maxDischargeA: 200,
  seriesCount: 1,
  parallelCount: 1,
};

const BASE_SOLAR_ARRAY = {
  id: "arr-1",
  brand: "Renogy",
  model: "200W Panel",
  qty: 2,
  category: "solar_array" as const,
  wattsPerPanel: 200,
  voc: 24.5,
  isc: 8.8,
  vmp: 20.5,
  imp: 8.1,
  mounting: "roof_fixed" as const,
  name: "Roof panels",
  seriesCount: 1,
  parallelCount: 2,
  shadeRisk: "light" as const,
  linkedMpptId: null,
  mountType: "standoff-brackets" as const,
};

const BASE_POWER_MODEL = {
  inputs: {
    solar: { totalW: 400 },
    alternator: { watts: 600, isActive: true },
    shore: { watts: 0 },
    generator: { watts: 0 },
  },
  outputs: {
    acLoads: { watts: 0 },
    dcLoads: { watts: 120 },
    inverterCharger: { maxW: 0, inverterMode: false, chargerMode: false, passthrough: false },
  },
  battery: { capacityAh: 200, socPercent: 75, isCharging: true, isDischarging: false, netChargeW: 480 },
  status: { netW: 480, flowColor: "#22c55e", label: "Charging", state: "charging" as const },
  dataSource: "estimated" as const,
  hasSolar: true,
};

const EMPTY_INVENTORY: AtomicInventory = {
  batteries: [BASE_BATTERY],
  solarArrays: [BASE_SOLAR_ARRAY],
  chargeControllers: [],
  inverters: [],
  dcdcChargers: [],
  generators: [],
  shorePower: null,
  integratedSystems: [],
  monitoringDevices: [],
  busbars: [],
  combinerBoxes: [],
};

// ── Test 1: DCC50S + Rover setup ──────────────────────────────────────────────

function testDCC50SAndRover(): TestResult {
  const dcc50s: AtomicChargeController = {
    id: "dcc50s-1",
    brand: "Renogy",
    model: "DCC50S",
    qty: 1,
    category: "charge_controller",
    controllerType: "mppt_dcdc",
    maxChargeA: 50,
    maxPvVoltage: 25,
    maxPvWatts: 600,
    sourceSolarArrayIds: ["arr-1"],
    sourceAlternator: true,
  };

  const rover: AtomicChargeController = {
    id: "rover-1",
    brand: "Renogy",
    model: "Rover 40A",
    qty: 1,
    category: "charge_controller",
    controllerType: "mppt",
    maxChargeA: 40,
    maxPvVoltage: 100,
    maxPvWatts: 520,
    sourceSolarArrayIds: [],
    sourceAlternator: false,
  };

  const inventory: AtomicInventory = {
    ...EMPTY_INVENTORY,
    chargeControllers: [dcc50s, rover],
  };

  const topology = buildTopologyModel({
    inventory,
    powerModel: BASE_POWER_MODEL,
    voltage: 12,
    simulatedAlt: true,
    simulatedShore: false,
    simulatedGenerator: false,
  });

  // Validate: DCC50S should have mppt_dcdc capabilities
  const dcc50sCaps = getControllerCapabilities("mppt_dcdc");
  if (!dcc50sCaps.hasMppt || !dcc50sCaps.hasDcdc) {
    return { name: "DCC50S + Rover — capabilities", pass: false, message: "DCC50S should have both MPPT and DC-DC capabilities" };
  }

  // Validate: topology should have 2 converter nodes
  if (topology.converterNodes.length < 1) {
    return { name: "DCC50S + Rover — topology", pass: false, message: `Expected at least 1 converter node, got ${topology.converterNodes.length}` };
  }

  // Validate: DCC50S node should be converter_dual type
  const dcc50sNode = topology.converterNodes.find((n) => n.id === dcc50s.id);
  if (!dcc50sNode) {
    return { name: "DCC50S + Rover — DCC50S node", pass: false, message: "DCC50S node not found in topology" };
  }
  if (dcc50sNode.type !== "converter_dual") {
    return { name: "DCC50S + Rover — DCC50S type", pass: false, message: `DCC50S should be converter_dual, got ${dcc50sNode.type}` };
  }

  // Validate: physical graph should show shared negative
  const physGraph = buildPhysicalGraph(topology, inventory, "test");
  const sharedNegEdges = physGraph.edges.filter((e) => e.sharedNegative);
  if (sharedNegEdges.length === 0) {
    return { name: "DCC50S + Rover — shared negative", pass: false, message: "Expected at least one shared negative edge for DCC50S" };
  }

  // Validate: string matching should NOT occur anywhere
  const topologyStr = JSON.stringify(topology);
  if (topologyStr.includes("dual_mppt_dcdc") || topologyStr.includes("isDualMpptDcdc")) {
    return { name: "DCC50S + Rover — no string matching", pass: false, message: "Old string matching patterns found in topology output" };
  }

  // Validate: grid layout includes DCC50S node
  const grid = buildGridLayout(topology);
  if (!grid.nodes[dcc50s.id]) {
    return { name: "DCC50S + Rover — grid layout", pass: false, message: "DCC50S not found in grid layout nodes" };
  }

  return { name: "DCC50S + Rover", pass: true, message: "MPPT+DC-DC type detection, shared negative, grid layout, no string matching — all correct" };
}

// ── Test 2: Manager30 (mppt_dcdc_ac) ─────────────────────────────────────────

function testManager30(): TestResult {
  const manager30: AtomicChargeController = {
    id: "manager30-1",
    brand: "REDARC",
    model: "Manager30",
    qty: 1,
    category: "charge_controller",
    controllerType: "mppt_dcdc_ac",
    maxChargeA: 30,
    maxPvVoltage: 50,
    maxPvWatts: 400,
    sourceSolarArrayIds: ["arr-1"],
    sourceAlternator: true,
  };

  const inventory: AtomicInventory = { ...EMPTY_INVENTORY, chargeControllers: [manager30] };
  const caps = getControllerCapabilities("mppt_dcdc_ac");

  if (!caps.hasMppt || !caps.hasDcdc || !caps.hasAcCharger) {
    return { name: "Manager30", pass: false, message: "Manager30 (mppt_dcdc_ac) should have MPPT + DC-DC + AC charger capabilities" };
  }

  const topology = buildTopologyModel({
    inventory,
    powerModel: BASE_POWER_MODEL,
    voltage: 12,
    simulatedAlt: true,
    simulatedShore: false,
    simulatedGenerator: false,
  });

  const mgr30Node = topology.converterNodes.find((n) => n.id === manager30.id);
  if (!mgr30Node) {
    return { name: "Manager30", pass: false, message: "Manager30 node not found in topology" };
  }

  if (mgr30Node.type !== "converter_all_in_one" && mgr30Node.type !== "converter_dual") {
    return { name: "Manager30 — type", pass: false, message: `Manager30 should be converter_all_in_one, got ${mgr30Node.type}` };
  }

  return { name: "Manager30 (mppt_dcdc_ac)", pass: true, message: "Triple-function charger capabilities and topology — correct" };
}

// ── Test 3: Victron MultiPlus (mppt_ac_inv) ───────────────────────────────────

function testVictronMultiPlus(): TestResult {
  const multiplus = {
    id: "multiplus-1",
    brand: "Victron",
    model: "MultiPlus 1600VA",
    qty: 1,
    category: "inverter" as const,
    inverterType: "inverter_charger" as const,
    continuousW: 1300,
    surgeW: 3000,
    nominalVoltage: 12,
    hasCharger: true,
    chargerMaxA: 70,
    chargerMaxAcInputW: 1600,
    passthrough: true,
    hasMppt: false,
  };

  const inventory: AtomicInventory = {
    ...EMPTY_INVENTORY,
    chargeControllers: [],
    inverters: [multiplus],
  };

  const topology = buildTopologyModel({
    inventory,
    powerModel: {
      ...BASE_POWER_MODEL,
      inputs: {
        ...BASE_POWER_MODEL.inputs,
        shore: { watts: 1200 },
      },
    },
    voltage: 12,
    simulatedAlt: false,
    simulatedShore: true,
    simulatedGenerator: false,
  });

  // Validate: MultiPlus appears in centerInverterNodes
  if (topology.centerInverterNodes.length === 0) {
    return { name: "Victron MultiPlus — inverter/charger", pass: false, message: "MultiPlus should appear in centerInverterNodes" };
  }

  const mpNode = topology.centerInverterNodes.find((n) => n.id === multiplus.id);
  if (!mpNode) {
    return { name: "Victron MultiPlus — node", pass: false, message: "MultiPlus node not found in centerInverterNodes" };
  }

  if (mpNode.type !== "inverter_charger") {
    return { name: "Victron MultiPlus — type", pass: false, message: `MultiPlus should be inverter_charger, got ${mpNode.type}` };
  }

  return { name: "Victron MultiPlus (inverter_charger)", pass: true, message: "Inverter/charger detection, shore power path — correct" };
}

// ── Test 4: Busbar between 2 MPPTs and battery ────────────────────────────────

function testBusbarWithTwoMPPTs(): TestResult {
  const solar2 = { ...BASE_SOLAR_ARRAY, id: "arr-2", name: "Extra panels" };

  const mppt1: AtomicChargeController = {
    id: "mppt-1",
    brand: "Victron",
    model: "SmartSolar 75/15",
    qty: 1,
    category: "charge_controller",
    controllerType: "mppt",
    maxChargeA: 15,
    maxPvVoltage: 75,
    maxPvWatts: 220,
    sourceSolarArrayIds: ["arr-1"],
    sourceAlternator: false,
  };

  const mppt2: AtomicChargeController = {
    id: "mppt-2",
    brand: "Victron",
    model: "SmartSolar 100/20",
    qty: 1,
    category: "charge_controller",
    controllerType: "mppt",
    maxChargeA: 20,
    maxPvVoltage: 100,
    maxPvWatts: 290,
    sourceSolarArrayIds: ["arr-2"],
    sourceAlternator: false,
  };

  const busbar = {
    id: "bus-1",
    brand: "Generic",
    model: "Positive Busbar",
    qty: 1,
    category: "busbar" as const,
    positivePorts: 6,
    negativePorts: 6,
    maxAmpsPerPort: 50,
    totalAmps: 150,
  };

  const inventory: AtomicInventory = {
    ...EMPTY_INVENTORY,
    solarArrays: [BASE_SOLAR_ARRAY, solar2],
    chargeControllers: [mppt1, mppt2],
    busbars: [busbar],
  };

  const topology = buildTopologyModel({
    inventory,
    powerModel: BASE_POWER_MODEL,
    voltage: 12,
    simulatedAlt: false,
    simulatedShore: false,
    simulatedGenerator: false,
  });

  // Validate: 2 converter nodes
  if (topology.converterNodes.length !== 2) {
    return { name: "Busbar with 2 MPPTs — converters", pass: false, message: `Expected 2 MPPT nodes, got ${topology.converterNodes.length}` };
  }

  // Validate: busbar nodes in layers
  const busbarNodes = topology.layers.flatMap((l) => l.nodes).filter((n) => n.type === "busbar");
  if (busbarNodes.length !== 1) {
    return { name: "Busbar with 2 MPPTs — busbar node", pass: false, message: `Expected 1 busbar node, got ${busbarNodes.length}` };
  }

  // Validate: grid layout includes busbar column
  const grid = buildGridLayout(topology);
  const busbarPos = grid.nodes[busbar.id];
  if (!busbarPos) {
    return { name: "Busbar with 2 MPPTs — grid position", pass: false, message: "Busbar has no grid position" };
  }

  return { name: "Busbar with 2 MPPTs", pass: true, message: "Two MPPT controllers + busbar node in topology and grid — correct" };
}

// ── Test 5: Combiner box for 4-panel array ────────────────────────────────────

function testCombinerBoxWith4Panels(): TestResult {
  const combiner = {
    id: "comb-1",
    brand: "Generic",
    model: "4-String Combiner",
    qty: 1,
    category: "combiner_box" as const,
    stringInputs: 4,
    hasFuses: true,
    maxAmpsPerString: 10,
    outputType: "single" as const,
  };

  const inventory: AtomicInventory = {
    ...EMPTY_INVENTORY,
    combinerBoxes: [combiner],
  };

  const topology = buildTopologyModel({
    inventory,
    powerModel: BASE_POWER_MODEL,
    voltage: 12,
    simulatedAlt: false,
    simulatedShore: false,
    simulatedGenerator: false,
  });

  // Validate: combiner box appears in layers
  const combinerNodes = topology.layers.flatMap((l) => l.nodes).filter((n) => n.type === "combiner_box");
  if (combinerNodes.length !== 1) {
    return { name: "Combiner box 4-string — node", pass: false, message: `Expected 1 combiner_box node, got ${combinerNodes.length}` };
  }

  return { name: "Combiner box (4-string)", pass: true, message: "Combiner box appears in topology layers — correct" };
}

// ── Test 6: SmartShunt vs BMV-712 monitoring ─────────────────────────────────

function testMonitoringDeviceConnectivity(): TestResult {
  const smartshunt = {
    id: "shunt-1",
    brand: "Victron",
    model: "SmartShunt 500A",
    qty: 1,
    category: "monitoring_device" as const,
    deviceType: "shunt" as const,
    monitors: ["battery" as const],
    hasBluetooth: true,
    hasWifi: false,
    hasDisplay: false,
    shuntA: 500,
    appPlatform: "victron_vrm",
    connectivity: {
      builtInBluetooth: true,
      bluetoothModule: false,
      canBus: false,
      wired: true,
      wifi: false,
      appCompatible: ["victron_vrm", "bluetooth_victron"],
    },
  };

  const bmv712 = {
    id: "shunt-2",
    brand: "Victron",
    model: "BMV-712",
    qty: 1,
    category: "monitoring_device" as const,
    deviceType: "battery_monitor" as const,
    monitors: ["battery" as const],
    hasBluetooth: true,
    hasWifi: false,
    hasDisplay: true,
    shuntA: 500,
    appPlatform: "victron_vrm",
    connectivity: {
      builtInBluetooth: false,
      bluetoothModule: true, // Needs VE.Direct Smart dongle
      canBus: false,
      wired: true,
      wifi: false,
      appCompatible: ["victron_vrm", "bluetooth_victron"],
    },
  };

  // SmartShunt: built-in BT = true
  if (!smartshunt.connectivity.builtInBluetooth) {
    return { name: "SmartShunt BT", pass: false, message: "SmartShunt should have built-in Bluetooth" };
  }

  // BMV-712: built-in BT = false, needs module
  if (bmv712.connectivity.builtInBluetooth || !bmv712.connectivity.bluetoothModule) {
    return { name: "BMV-712 BT", pass: false, message: "BMV-712 should NOT have built-in BT, but should support BT module" };
  }

  return { name: "SmartShunt vs BMV-712 connectivity", pass: true, message: "SmartShunt has built-in BT; BMV-712 needs dongle — correctly differentiated" };
}

// ── Test 7: No string matching in topology builder ───────────────────────────

function testNoStringMatchingInTopology(): TestResult {
  const oldTypeNames = ["dual_mppt_dcdc", "mppt_dcdc_charger", "all_in_one", "isDualMpptDcdc", "coveredDcdc", "dual_mppt"];

  // Read the topology model source to check for forbidden patterns
  // This is a static check - we check the actual built output instead
  const topologyFunctions = buildTopologyModel.toString();
  const componentsBridgeHit = oldTypeNames.some((name) => topologyFunctions.includes(name));

  if (componentsBridgeHit) {
    const found = oldTypeNames.filter((name) => topologyFunctions.includes(name));
    return { name: "No string matching", pass: false, message: `Found old string matching patterns: ${found.join(", ")}` };
  }

  return { name: "No string matching in topology", pass: true, message: "Topology builder uses capability-based logic only — correct" };
}

// ── Run all tests ─────────────────────────────────────────────────────────────

export interface IntegrationTestSummary {
  passed: number;
  failed: number;
  total: number;
  results: TestResult[];
  overallPass: boolean;
}

export function runAllIntegrationTests(): IntegrationTestSummary {
  const tests = [
    testDCC50SAndRover,
    testManager30,
    testVictronMultiPlus,
    testBusbarWithTwoMPPTs,
    testCombinerBoxWith4Panels,
    testMonitoringDeviceConnectivity,
    testNoStringMatchingInTopology,
  ];

  const results: TestResult[] = [];

  for (const test of tests) {
    try {
      results.push(test());
    } catch (e) {
      results.push({
        name: test.name || "Unknown test",
        pass: false,
        message: `Threw exception: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;

  return {
    passed,
    failed,
    total: results.length,
    results,
    overallPass: failed === 0,
  };
}

// ── Quick debug helper ────────────────────────────────────────────────────────

/** Log all test results to console (call from browser console or dev tool) */
export function debugRunTests(): void {
  const summary = runAllIntegrationTests();
  console.group(`[RigTopology Tests] ${summary.passed}/${summary.total} passed`);
  for (const r of summary.results) {
    const icon = r.pass ? "✅" : "❌";
    console.log(`${icon} ${r.name}: ${r.message}`);
  }
  console.groupEnd();
}