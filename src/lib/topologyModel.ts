import type { AtomicInventory, AtomicSolarArray, AtomicChargeController, AtomicDcDcCharger, AtomicInverter, AtomicGenerator, AtomicShorePower, AtomicIntegratedSystem } from "@/lib/atomicComponents";
import { getControllerCapabilities, safeInventory } from "@/lib/atomicComponents";
import type { UnifiedPowerModel } from "@/lib/powerModel";

export type TopologyNodeType =
  | "source_solar"
  | "source_alternator"
  | "source_generator"
  | "source_shore"
  | "converter_mppt"
  | "converter_dual"
  | "converter_dcdc"
  | "converter_all_in_one"
  | "converter_power_hub"
  | "battery"
  | "inverter"
  | "inverter_charger"
  | "ac_loads"
  | "dc_loads"
  | "integrated_system"
  | "all_in_one"
  | "power_hub"
  | "busbar"
  | "combiner_box";

export interface TopologyNode {
  id: string;
  type: TopologyNodeType;
  label: string;
  sublabel: string;
  value: string;
  icon: string;
  color: string;
  active: boolean;
  producing: boolean;
  toggleable: boolean;
  feedsConverterId?: string;
  sourceIds?: string[];
  component?: AtomicNodeComponent;
  mode?: "inverter" | "charger" | "passthrough" | "standby";
  flowW: number;
  linkedInverterId?: string;
  /** How many rows this node spans in the diagram (for dual chargers) */
  rowSpan?: number;
  /** IDs of all input sources this node receives from */
  allInputIds?: string[];
  /** Hardware monitoring device ID that maps to this node (for live data overlay) */
  monitoringDeviceId?: string;
  /** Whether this edge/node connection was auto-inferred by the system */
  isAutoConnected?: boolean;
  /** Human-readable hint for orphaned nodes */
  connectionHint?: string;
}

export type AtomicNodeComponent =
  | { kind: "array"; data: AtomicSolarArray }
  | { kind: "controller"; data: AtomicChargeController }
  | { kind: "dcdc"; data: AtomicDcDcCharger }
  | { kind: "inverter"; data: AtomicInverter }
  | { kind: "generator"; data: AtomicGenerator }
  | { kind: "shore"; data: AtomicShorePower }
  | { kind: "integrated"; data: AtomicIntegratedSystem }
  | { kind: "busbar"; data: import("@/lib/atomicComponents").AtomicBusbar }
  | { kind: "combiner"; data: import("@/lib/atomicComponents").AtomicCombinerBox };

export interface TopologyEdge {
  from: string;
  to: string;
  active: boolean;
  producing: boolean;
  color: string;
  flowW: number;
  label?: string;
  isGeneratorDirect?: boolean;
  /** Direction hint for L-wire rendering */
  direction?: "right-down" | "right-up" | "left-down" | "left-up";
  /** Whether this edge was auto-inferred (not explicitly configured by user) */
  isAuto?: boolean;
  /** Whether this edge is based on stale data */
  isStale?: boolean;
}

export interface TopologyLayer {
  id: string;
  label: string;
  nodes: TopologyNode[];
}

export interface TopologyModel {
  layout: "columns" | "rows";
  complexityScore: number;
  layers: TopologyLayer[];
  edges: TopologyEdge[];
  batteryNode: TopologyNode | null;
  allInOneNode: TopologyNode | null;
  systemVoltage: number;
  hasActiveSources: boolean;
  hasActiveLoads: boolean;
  flowColor: string;
  statusLabel: string;
  dataSource: "live_monitoring" | "forecast_only" | "estimated" | "none";
  // Grid layout helpers
  sourceNodes: TopologyNode[];
  converterNodes: TopologyNode[];
  inverterNodes: TopologyNode[];
  acLoadNode: TopologyNode | null;
  dcLoadNode: TopologyNode | null;
  /** Inverter/charger nodes that live in the center column under the battery */
  centerInverterNodes: TopologyNode[];
  /** Map of monitoring device IDs to topology node IDs */
  monitoringDeviceToNodeId: Map<string, string>;
  /** Nodes that have no configured connection (need user attention) */
  orphanedNodes: TopologyNode[];
}

const COL = {
  source: "var(--color-warning)",
  converter: "var(--color-success)",
  battery: "var(--color-learn)",
  inverter: "var(--color-accent)",
  acLoad: "var(--color-secondary)",
  dcLoad: "var(--color-cool)",
  generator: "var(--color-danger)",
  shore: "var(--color-accent)",
};

function isActive(item: { isActive?: boolean }): boolean {
  return item.isActive !== false;
}

function arrayTotalW(arr: AtomicSolarArray): number {
  return arr.wattsPerPanel * arr.qty;
}

/** Fuzzy match a monitoring device name to an inventory controller */
function matchMonitoringDeviceToController(
  dm: { name: string; deviceId: string; category: string },
  controllers: AtomicChargeController[],
): AtomicChargeController | null {
  const dmName = dm.name.toLowerCase();
  const dmCat = dm.category.toLowerCase();

  // Direct name match
  for (const ctrl of controllers) {
    const model = (ctrl.model || "").toLowerCase();
    const brand = (ctrl.brand || "").toLowerCase();
    if (model && dmName.includes(model)) return ctrl;
    if (brand && dmName.includes(brand)) return ctrl;
    if (model && model.includes(dmName.split(" ")[0])) return ctrl;
  }

  // Category-based fallback: if device is MPPT and only one MPPT controller exists
  if ((dmCat.includes("mppt") || dmCat.includes("controller")) && controllers.length === 1) {
    return controllers[0];
  }

  return null;
}

/** Fuzzy match a monitoring device to an inverter */
function matchMonitoringDeviceToInverter(
  dm: { name: string; deviceId: string; category: string },
  inverters: AtomicInverter[],
): AtomicInverter | null {
  const dmName = dm.name.toLowerCase();
  const dmCat = dm.category.toLowerCase();

  for (const inv of inverters) {
    const model = (inv.model || "").toLowerCase();
    const brand = (inv.brand || "").toLowerCase();
    if (model && dmName.includes(model)) return inv;
    if (brand && dmName.includes(brand)) return inv;
  }

  if (dmCat.includes("inverter") && inverters.length === 1) {
    return inverters[0];
  }

  return null;
}

export interface TopologyModelOptions {
  inventory: AtomicInventory | null;
  powerModel: UnifiedPowerModel;
  voltage: number;
  simulatedAlt: boolean;
  simulatedShore: boolean;
  simulatedGenerator: boolean;
  isVan?: boolean;
  liveReading?: {
    pv_power_w: number | null;
    pv_current: number | null;
    battery_current: number | null;
    battery_power_w: number | null;
    aux_charge_w: number | null;
    aux_charge_amps: number | null;
    ac_load_w: number | null;
    dc_load_w: number | null;
    is_live: boolean;
  } | null;
  deviceMetrics?: Array<{
    deviceId: string;
    name: string;
    category: string;
    online: boolean;
    metrics: Record<string, unknown>;
  }>;
}

export function buildTopologyModel(opts: TopologyModelOptions): TopologyModel {
  const { inventory, powerModel, voltage, simulatedAlt, simulatedShore, simulatedGenerator, isVan, liveReading, deviceMetrics } = opts;

  // Defensive: if powerModel is missing, return a safe empty model
  if (!powerModel) {
    return {
      layout: "columns",
      complexityScore: 0,
      layers: [],
      edges: [],
      batteryNode: null,
      allInOneNode: null,
      systemVoltage: voltage ?? 12,
      hasActiveSources: false,
      hasActiveLoads: false,
      flowColor: "var(--color-ink-faint)",
      statusLabel: "No data",
      dataSource: "none",
      sourceNodes: [],
      converterNodes: [],
      inverterNodes: [],
      acLoadNode: null,
      dcLoadNode: null,
      centerInverterNodes: [],
      monitoringDeviceToNodeId: new Map(),
      orphanedNodes: [],
    };
  }

  const safePowerModel = powerModel as UnifiedPowerModel;
  const safeInputs = safePowerModel.inputs ?? {
    solar: { totalW: 0, arrays: [] },
    alternator: { watts: 0, isActive: false, label: "" },
    shore: { watts: 0, isActive: false, label: "" },
    dcdc: { watts: 0, isActive: false, label: "" },
  };
  const safeOutputs = safePowerModel.outputs ?? {
    acLoads: { watts: 0, label: "", dcEquivalentW: 0 },
    dcLoads: { watts: 0, label: "" },
    totalLoadW: 0,
    totalDcEquivalentW: 0,
    inverterCharger: { hasInverterCharger: false, maxW: 0, inverterMode: false, chargerMode: false, inverterEfficiency: 0.9, acOutputW: 0, dcDrawW: 0, shoreInputW: 0, label: "" },
  };
  const safeBattery = safePowerModel.battery ?? {
    socPercent: null, voltage: null, netChargeW: 0, capacityWh: 0, usableWh: 0,
    chemistry: null, isCharging: false, isDischarging: false, chargeEfficiency: 0.92,
    label: "", bankCount: 0, ahRemaining: null, capacityAh: 0,
  };
  const safeStatus = safePowerModel.status ?? { status: "no_data", flowColor: "var(--color-ink-faint)", label: "No data" };

  // Use safeInventory to ensure no null/undefined entries in any array
  const safeInv = inventory ? safeInventory(inventory) : null;
  const allArrays = safeInv?.solarArrays ?? [];
  const allControllers = safeInv?.chargeControllers ?? [];
  const allInverters = safeInv?.inverters ?? [];
  const allDcdc = safeInv?.dcdcChargers ?? [];
  const allGenerators = safeInv?.generators ?? [];
  const shorePower = safeInv?.shorePower ?? null;
  const integratedSystems = safeInv?.integratedSystems ?? [];

  const totalComponents =
    allArrays.length + allControllers.length + allInverters.length + allDcdc.length + allGenerators.length + (shorePower ? 1 : 0) + integratedSystems.length;

  const layout: TopologyModel["layout"] = totalComponents > 6 ? "rows" : "columns";
  const complexityScore = totalComponents;

  // ── Identify dual controllers and their matching DC-DC chargers ─────────
  // DEPRECATED: coveredDcdc logic removed — if a DC-DC is in both arrays, it's a data bug
  const dualControllerIds = new Set<string>();
  for (const ctrl of allControllers) {
    const caps = getControllerCapabilities(ctrl.controllerType);
    if (caps.hasDcdc) {
      dualControllerIds.add(ctrl.id);
    }
  }

  // ── Pre-build mergedDeviceMetrics early so source nodes can use per-controller watts ──
  // This map must be populated before the source node loop runs.
  const mergedDeviceMetricsEarly = new Map<string, Record<string, unknown>>();
  for (const dm of (deviceMetrics ?? [])) {
    // Priority 1: Direct ID match
    const directCtrl = allControllers.find((c) => c.monitoringDeviceId === dm.deviceId);
    if (directCtrl) {
      const existing = mergedDeviceMetricsEarly.get(directCtrl.id) ?? {};
      mergedDeviceMetricsEarly.set(directCtrl.id, { ...existing, ...dm.metrics });
      continue;
    }
    const directInv = allInverters.find((i) => i.monitoringDeviceId === dm.deviceId);
    if (directInv) {
      const existing = mergedDeviceMetricsEarly.get(directInv.id) ?? {};
      mergedDeviceMetricsEarly.set(directInv.id, { ...existing, ...dm.metrics });
      continue;
    }
    // Priority 2: Fuzzy name matching
    const matchedCtrl = matchMonitoringDeviceToController(dm, allControllers);
    if (matchedCtrl) {
      const existing = mergedDeviceMetricsEarly.get(matchedCtrl.id) ?? {};
      mergedDeviceMetricsEarly.set(matchedCtrl.id, { ...existing, ...dm.metrics });
    }
    const matchedInv = matchMonitoringDeviceToInverter(dm, allInverters);
    if (matchedInv) {
      const existing = mergedDeviceMetricsEarly.get(matchedInv.id) ?? {};
      mergedDeviceMetricsEarly.set(matchedInv.id, { ...existing, ...dm.metrics });
    }
  }

  // ── Source nodes ───────────────────────────────────────────────────────
  // Declare hasMonitoringSolarSource before the source node loop so the
  // solar-generic fallback section (which runs before the monitoring loop)
  // can reference it. The actual flag is set in the monitoring loop below.
  let hasMonitoringSolarSource = false;
  const sourceNodes: TopologyNode[] = [];

  const isLiveActive = liveReading?.is_live ?? false;
  const liveSolarW = liveReading?.pv_power_w ?? 0;
  const liveSolarA = liveReading?.pv_current ?? 0;
  const liveBatteryCurrent = liveReading?.battery_current ?? 0;
  const liveBatteryPowerW = liveReading?.battery_power_w ?? 0;
  const liveAuxW = liveReading?.aux_charge_w ?? 0;
  const liveAuxA = liveReading?.aux_charge_amps ?? 0;

  for (const arr of allArrays) {
    const arrActive = isActive(arr);
    const arrW = arrayTotalW(arr);
    const linkedCtrl = allControllers.find((c) => c.sourceSolarArrayIds.includes(arr.id));
    const ctrlOff = linkedCtrl && !isActive(linkedCtrl);
    const isArrActive = arrActive && !ctrlOff;

    const activeArrW = allArrays.filter(isActive).reduce((s, a) => s + arrayTotalW(a), 0);
    const proportion = arrW / Math.max(activeArrW, 1);
    const estimatedW = safeInputs.solar.totalW > 0
      ? Math.round(safeInputs.solar.totalW * proportion)
      : 0;

    // Per-controller live watts: look up this array's controller in mergedDeviceMetricsEarly
    // This ensures each panel shows only the watts from its own controller, not total solar
    let perCtrlLiveSolarW: number | null = null;
    if (linkedCtrl && isLiveActive) {
      const ctrlMetrics = mergedDeviceMetricsEarly.get(linkedCtrl.id);
      if (ctrlMetrics) {
        const sw = ctrlMetrics.solarWatts ?? ctrlMetrics.solarwatts ?? ctrlMetrics.pvPower ?? ctrlMetrics.solarPower ?? null;
        if (sw != null && parseFloat(String(sw)) >= 0) {
          perCtrlLiveSolarW = parseFloat(String(sw));
        } else {
          const sa = ctrlMetrics.solarChargingAmps ?? ctrlMetrics.solarCurrent ?? ctrlMetrics.pvCurrent ?? null;
          if (sa != null && parseFloat(String(sa)) > 0) {
            // Convert amps to watts using system voltage
            perCtrlLiveSolarW = parseFloat(String(sa)) * voltage;
          }
        }
      }
    }

    // If live data is fresh, use actual solar power to determine producing state
    // Per-controller data takes precedence; otherwise trust system-level live data only
    const isProducing = perCtrlLiveSolarW !== null
      ? perCtrlLiveSolarW > 0
      : (isLiveActive ? liveSolarW > 0 : (isArrActive && estimatedW > 0));

    // Fallback: if no per-controller data, estimate proportionally from total solar
    const sourceLiveW = perCtrlLiveSolarW !== null
      ? perCtrlLiveSolarW
      : (isLiveActive && liveSolarW > 0 ? estimatedW : 0);

    const isPortable = arr.mounting === "portable" || arr.mounting === "ground";
    sourceNodes.push({
      id: arr.id,
      type: "source_solar",
      label: `${arr.qty}×${arr.wattsPerPanel}W`,
      sublabel: isArrActive ? (isProducing ? "producing" : "not producing") : (ctrlOff ? "controller off" : "packed"),
      value: isArrActive ? (isProducing ? `${Math.round(perCtrlLiveSolarW ?? estimatedW)}W` : `${arrW}W`) : `${arrW}W`,
      icon: isPortable ? "ri-suitcase-line" : "ri-sun-line",
      color: COL.source,
      active: isArrActive,
      producing: isProducing,
      toggleable: true,
      feedsConverterId: linkedCtrl?.id,
      component: { kind: "array", data: arr },
      flowW: isProducing ? sourceLiveW : 0,
      isAutoConnected: !linkedCtrl,
      connectionHint: !linkedCtrl ? "Connect this array to an MPPT controller" : undefined,
    });
  }

  // If no solar arrays in inventory but live data shows solar production, create a generic node
  // Only fall back to generic if no monitoring device already created a specific solar source
  if (allArrays.length === 0 && isLiveActive && liveSolarW > 0 && !hasMonitoringSolarSource) {
    sourceNodes.push({
      id: "solar-generic",
      type: "source_solar",
      label: "Solar",
      sublabel: "producing",
      value: `${Math.round(liveSolarW)}W`,
      icon: "ri-sun-line",
      color: COL.source,
      active: true,
      producing: true,
      toggleable: false,
      flowW: liveSolarW,
    });
  } else if (allArrays.length === 0 && safePowerModel.hasSolar && !hasMonitoringSolarSource) {
    sourceNodes.push({
      id: "solar-generic",
      type: "source_solar",
      label: "Solar",
      sublabel: safeInputs.solar.totalW > 0 ? "producing" : "no output",
      value: `${safeInputs.solar.totalW}W`,
      icon: "ri-sun-line",
      color: COL.source,
      active: true,
      producing: safeInputs.solar.totalW > 0,
      toggleable: false,
      flowW: safeInputs.solar.totalW,
    });
  }

  // Alternator: show if controller has alt input, OR if dual controller exists, OR powerModel says it's active, OR it's a van
  // Also show if legacy standalone DC-DC chargers exist (e.g. DCC50S stored in old dcdcChargers array)
  const hasAlternator = isVan || allControllers.some((c) => c.sourceAlternator) || dualControllerIds.size > 0 || safeInputs.alternator.isActive || allDcdc.length > 0;
  if (hasAlternator) {
    const altW = safeInputs.alternator.watts;

    // ── Live alternator amps from DCC50S / DC-DC charger monitoring ──
    // Search deviceMetrics for a DC-DC charger to read starterBatteryAmps
    // This gives us the real alternator contribution, not the combined aux_charge_amps
    let altLiveAmps: number | null = null;
    let altLiveAmpsSource: "monitoring" | "none" = "none";
    if (isLiveActive && deviceMetrics) {
      const dcdcMetric = deviceMetrics.find((dm) => {
        const cat = (dm.category ?? "").toLowerCase();
        const name = (dm.name ?? "").toLowerCase();
        return cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc") ||
               cat.includes("charger") ||
               name.includes("dcc50") || name.includes("dc-dc") || name.includes("rbc50");
      });
      if (dcdcMetric) {
        const raw = Number(dcdcMetric.metrics?.starterBatteryAmps ?? dcdcMetric.metrics?.starterAmps ?? dcdcMetric.metrics?.startBatteryAmps ?? null);
        if (raw !== null && !Number.isNaN(raw)) {
          altLiveAmps = raw > 1000 ? raw / 1000 : raw;
          altLiveAmpsSource = "monitoring";
        }
      }
    }

    const isLiveAltCharging = altLiveAmps != null && altLiveAmps > 0;
    // When monitoring data is available, trust it for "active" display even at 0A
    const hasAltMonitoring = altLiveAmpsSource === "monitoring";
    const isActiveAlt = hasAltMonitoring || isLiveAltCharging || (isLiveActive && liveAuxW > 0) || altW > 0 || simulatedAlt;

    // Find alternator target: prefer explicitly-flagged controller, then fall back to any DC-DC capable controller
    const altCtrl = allControllers.find((c) => c.sourceAlternator)
      ?? allControllers.find((c) => getControllerCapabilities(c.controllerType).hasDcdc);
    // Also check legacy standalone DC-DC chargers (e.g. DCC50S stored in dcdcChargers instead of chargeControllers)
    const altDcdc = allDcdc.length > 0 ? allDcdc[0] : null;
    // Fallback 5: Search deviceMetrics for a DC-DC charger when all inventory lookups fail
    // This handles the case where the DCC50S appears in live monitoring but isn't in the rig's inventory
    const dcdcFromMonitoring = deviceMetrics?.find((dm) => {
      const cat = (dm.category ?? "").toLowerCase();
      const name = (dm.name ?? "").toLowerCase();
      return cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc") ||
             cat.includes("charger") ||
             name.includes("dcc50") || name.includes("dc-dc") || name.includes("rbc50");
    });
    // For dual controller, alternator feeds the same unit
    const targetId = altCtrl?.id ?? altDcdc?.id ?? Array.from(dualControllerIds)[0] ?? dcdcFromMonitoring?.deviceId;
    // Alternator flowW from live monitoring when available
    const altFlowW = isLiveAltCharging ? altLiveAmps! * voltage : (hasAltMonitoring ? 0 : (isLiveActive && liveAuxW > 0 ? liveAuxW : altW));

    sourceNodes.push({
      id: "alternator",
      type: "source_alternator",
      label: "Alternator",
      sublabel: hasAltMonitoring
        ? (isLiveAltCharging ? "charging · live" : "engine off · live")
        : altW > 0 ? "charging" : simulatedAlt ? "simulated" : "engine off",
      value: hasAltMonitoring ? `${altLiveAmps!.toFixed(1)}A` : "~25A",
      icon: "ri-car-line",
      color: COL.source,
      active: isActiveAlt,
      producing: isLiveAltCharging || (!hasAltMonitoring && ((isLiveActive && liveAuxW > 0) || altW > 0 || simulatedAlt)),
      toggleable: true,
      feedsConverterId: targetId,
      flowW: altFlowW,
      isAutoConnected: true,
    });
  }

  for (const gen of allGenerators) {
    const genActive = isActive(gen) && simulatedGenerator;
    sourceNodes.push({
      id: gen.id,
      type: "source_generator",
      label: gen.model || `${gen.outputW}W Generator`,
      sublabel: genActive ? "running" : "off",
      value: `${gen.outputW}W`,
      icon: "ri-gas-station-line",
      color: COL.generator,
      active: genActive,
      producing: genActive,
      toggleable: true,
      flowW: genActive ? gen.outputW : 0,
    });
  }

  // Shore: always show if shorePower exists or any inverter/charger exists
  const hasInverterCharger = allInverters.some((i) => i.hasCharger);
  if (shorePower || hasInverterCharger) {
    const shoreW = safeInputs.shore.watts;
    const isActiveShore = (shoreW > 0 || simulatedShore) && hasInverterCharger;
    const ic = safeOutputs.inverterCharger;
    // Shore power feeds the inverter/charger (not a separate charger node)
    const targetInv = allInverters.find((i) => i.hasCharger);
    sourceNodes.push({
      id: "shore",
      type: "source_shore",
      label: "Shore Power",
      sublabel: isActiveShore ? (ic.chargerMode ? "charging" : "plugged") : simulatedShore && !hasInverterCharger ? "no charger" : "unplugged",
      value: isActiveShore ? `${Math.round(shoreW)}W` : `${shorePower?.inletAmps ?? 15}A`,
      icon: "ri-plug-line",
      color: COL.shore,
      active: isActiveShore,
      producing: isActiveShore,
      toggleable: true,
      feedsConverterId: targetInv?.id, // shore feeds the inverter/charger directly
      component: shorePower ? { kind: "shore", data: shorePower } : undefined,
      flowW: shoreW,
      isAutoConnected: true,
    });
  }

  // ── Converter nodes ────────────────────────────────────────────────────
  const converterNodes: TopologyNode[] = [];
  const monitoringDeviceToNodeId = new Map<string, string>();

  // Build a map of monitoring device IDs for quick lookup
  const monitoringDeviceMap = new Map(deviceMetrics?.map((d) => [d.deviceId, d]) ?? []);

  // Pre-process device metrics: merge into inventory controllers instead of creating duplicates
  const mergedDeviceMetrics = new Map<string, Record<string, unknown>>();
  const consumedDeviceIds = new Set<string>();

  for (const dm of (deviceMetrics ?? [])) {
    // ── Priority 1: Direct ID match via stored monitoringDeviceId on inventory items ──
    const directCtrl = allControllers.find((c) => c.monitoringDeviceId === dm.deviceId);
    if (directCtrl) {
      monitoringDeviceToNodeId.set(dm.deviceId, directCtrl.id);
      consumedDeviceIds.add(dm.deviceId);
      const existing = mergedDeviceMetrics.get(directCtrl.id) ?? {};
      mergedDeviceMetrics.set(directCtrl.id, { ...existing, ...dm.metrics });
      continue;
    }
    const directInv = allInverters.find((i) => i.monitoringDeviceId === dm.deviceId);
    if (directInv) {
      monitoringDeviceToNodeId.set(dm.deviceId, directInv.id);
      consumedDeviceIds.add(dm.deviceId);
      const existing = mergedDeviceMetrics.get(directInv.id) ?? {};
      mergedDeviceMetrics.set(directInv.id, { ...existing, ...dm.metrics });
      continue;
    }
    // ── Priority 2: Fuzzy name matching — fallback for legacy items without stored IDs ──
    const matchedCtrl = matchMonitoringDeviceToController(dm, allControllers);
    if (matchedCtrl) {
      monitoringDeviceToNodeId.set(dm.deviceId, matchedCtrl.id);
      consumedDeviceIds.add(dm.deviceId);
      // Merge metrics
      const existing = mergedDeviceMetrics.get(matchedCtrl.id) ?? {};
      mergedDeviceMetrics.set(matchedCtrl.id, { ...existing, ...dm.metrics });
    }
    const matchedInv = matchMonitoringDeviceToInverter(dm, allInverters);
    if (matchedInv) {
      monitoringDeviceToNodeId.set(dm.deviceId, matchedInv.id);
      consumedDeviceIds.add(dm.deviceId);
      const existing = mergedDeviceMetrics.get(matchedInv.id) ?? {};
      mergedDeviceMetrics.set(matchedInv.id, { ...existing, ...dm.metrics });
    }
  }

  for (const ctrl of allControllers) {
    const ctrlActive = isActive(ctrl);
    // Use union of both link fields to heal any drift between sourceSolarArrayIds and linkedMpptId
    const linkedArrays = allArrays.filter((a) =>
      ctrl.sourceSolarArrayIds.includes(a.id) || a.linkedMpptId === ctrl.id
    );
    const linkedActiveArrays = linkedArrays.filter(isActive);
    const linkedW = linkedActiveArrays.reduce((s, a) => s + arrayTotalW(a), 0);
    const caps = getControllerCapabilities(ctrl.controllerType);
    // Auto-heal: if this controller has DC-DC capability but sourceAlternator is false,
    // treat it as having alternator input (data drift from before auto-set was added)
    const hasAlt = ctrl.sourceAlternator || caps.hasDcdc;
    const altProducing = hasAlt && ((isLiveActive && liveAuxW > 0) || safeInputs.alternator.watts > 0 || simulatedAlt);
    const solarProducing = isLiveActive ? liveSolarW > 0 : linkedW > 0;
    const anyInputProducing = solarProducing || altProducing;

    const isMultiFunction = caps.hasMppt && (caps.hasDcdc || caps.hasAcCharger || caps.hasInverter);
    const isPowerHub = caps.hasInverter;
    const isDualPath = caps.hasMppt && caps.hasDcdc && !caps.hasAcCharger && !caps.hasInverter;
    const isTriplePath = caps.hasMppt && caps.hasDcdc && caps.hasAcCharger && !caps.hasInverter;

    const ctrlTypeLabel = isPowerHub
      ? "Power Hub"
      : isTriplePath
        ? "MPPT+DC-DC+AC"
        : isDualPath
          ? "MPPT+DC-DC"
          : caps.hasMppt
            ? "MPPT"
            : caps.hasPwm
              ? "PWM"
              : caps.hasDcdc
                ? "DC-DC"
                : caps.hasAcCharger
                  ? "AC Charger"
                  : "Controller";

    const nodeType: TopologyNodeType = isPowerHub
      ? "power_hub"
      : isTriplePath
        ? "converter_all_in_one"
        : isDualPath
          ? "converter_dual"
          : caps.hasMppt
            ? "converter_mppt"
            : caps.hasDcdc
              ? "converter_dcdc"
              : "converter_mppt";

    const inputIds = [...ctrl.sourceSolarArrayIds, ...(hasAlt ? ["alternator"] : [])];

    // Build sublabel with linked array names
    let sublabel = ctrlActive ? (anyInputProducing ? (isLiveActive ? "charging · live" : "charging") : "no input") : "offline";
    if (linkedArrays.length === 1 && linkedArrays[0]) {
      const arrName = linkedArrays[0].name || `${linkedArrays[0].qty}×${linkedArrays[0].wattsPerPanel}W`;
      sublabel = ctrlActive ? (anyInputProducing ? `from ${arrName}` : "no input") : "offline";
    } else if (linkedArrays.length > 1) {
      sublabel = ctrlActive ? (anyInputProducing ? `from ${linkedArrays.length} arrays` : "no input") : "offline";
    }

    // Merge monitoring metrics if available
    const mergedMetrics = mergedDeviceMetrics.get(ctrl.id);
    let displayValue = isLiveActive && liveSolarA > 0 ? `${liveSolarA.toFixed(1)}A` : `${ctrl.maxChargeA}A`;
    let displayFlowW = ctrlActive && anyInputProducing ? (isLiveActive ? liveSolarW : Math.round(safeInputs.solar.totalW / Math.max(allControllers.filter(isActive).length, 1))) : 0;

    if (mergedMetrics) {
      const solarW = mergedMetrics.solarWatts ?? mergedMetrics.solarwatts ?? mergedMetrics.pvPower ?? mergedMetrics.solarPower ?? null;
      const solarA = mergedMetrics.solarChargingAmps ?? mergedMetrics.solarCurrent ?? mergedMetrics.pvCurrent ?? null;
      const auxW = mergedMetrics.auxiliaryBatteryChargingWatts ?? mergedMetrics.auxChargeWatts ?? null;
      let rawAuxA = mergedMetrics.auxiliaryBatteryChargingAmps ?? mergedMetrics.auxChargeAmps ?? null;
      // Scale aux amps if they look like milliamps (Renogy encoding)
      if (rawAuxA != null) {
        const parsed = parseFloat(String(rawAuxA));
        rawAuxA = parsed > 100 ? parsed / 100 : parsed;
      }
      const auxA = rawAuxA;
      const hasSolar = solarW != null && parseFloat(String(solarW)) > 0;
      const hasAlt = auxW != null && parseFloat(String(auxW)) > 0;

      // Amps-only display: never show watts on charger/controller nodes
      if (solarA != null && parseFloat(String(solarA)) > 0) {
        let scaled = parseFloat(String(solarA));
        if (scaled > 1000) scaled = scaled / 1000;
        else if (scaled > 100) scaled = scaled / 100;
        displayValue = `${scaled.toFixed(2)}A`;
      } else if (auxA != null && auxA > 0) {
        displayValue = `${auxA.toFixed(2)}A`;
      } else {
        // No amps available — show dashes instead of watts
        displayValue = `--`;
      }

      if (hasSolar) displayFlowW = parseFloat(String(solarW));
      else if (hasAlt) displayFlowW = parseFloat(String(auxW));
    }

    converterNodes.push({
      id: ctrl.id,
      type: nodeType,
      label: ctrl.model || `${ctrl.maxChargeA}A ${ctrlTypeLabel}`,
      sublabel,
      value: displayValue,
      icon: hasAlt ? "ri-git-merge-line" : "ri-cpu-line",
      color: COL.converter,
      active: ctrlActive,
      producing: ctrlActive && anyInputProducing,
      toggleable: true,
      sourceIds: inputIds,
      allInputIds: inputIds,
      component: { kind: "controller", data: ctrl },
      flowW: displayFlowW,
      monitoringDeviceId: monitoringDeviceToNodeId.get(ctrl.id),
      isAutoConnected: false,
    });
  }

  // Standalone DC-DC chargers (legacy — these should be migrated to charge_controller with "dcdc" type)
  for (const dcdc of allDcdc) {
    const altProducing = (isLiveActive && liveAuxW > 0) || safeInputs.alternator.watts > 0 || simulatedAlt;
    converterNodes.push({
      id: dcdc.id,
      type: "converter_dcdc",
      label: dcdc.model || `${dcdc.outputA}A DC-DC`,
      sublabel: isLiveActive && liveAuxW > 0 ? `engine running · ${liveAuxA?.toFixed(1)}A` : altProducing ? "engine running" : "engine off",
      value: isLiveActive && liveAuxA > 0 ? `${liveAuxA.toFixed(1)}A` : `${dcdc.outputA}A`,
      icon: "ri-arrow-left-right-line",
      color: COL.converter,
      active: true,
      producing: altProducing,
      toggleable: false,
      sourceIds: ["alternator"],
      component: { kind: "dcdc", data: dcdc },
      flowW: altProducing ? (isLiveActive ? liveAuxW : Math.round(dcdc.outputA * voltage)) : 0,
      isAutoConnected: true,
    });
  }

  // Create nodes for unmatched monitoring devices (genuine extra devices not in inventory)
  // Note: hasMonitoringSolarSource is declared earlier (before sourceNodes) so the
  // solar-generic fallback block can reference it correctly
  const extraInverterNodes: TopologyNode[] = [];
  for (const dm of (deviceMetrics ?? [])) {
    if (consumedDeviceIds.has(dm.deviceId)) continue;
    const cat = dm.category.toLowerCase();
    // Skip hubs and non-controller devices
    if (cat.includes("hub") || cat.includes("gateway") || cat.includes("core")) continue;

    const dmMetrics = dm.metrics as Record<string, number | string>;
    const dmSolarW = dmMetrics.solarWatts ?? dmMetrics.solarwatts ?? dmMetrics.pvPower ?? dmMetrics.solarPower ?? null;
    const dmSolarA = dmMetrics.solarChargingAmps ?? dmMetrics.solarCurrent ?? dmMetrics.pvCurrent ?? null;
    const dmLoadW = dmMetrics.loadWatts ?? dmMetrics.loadwatts ?? dmMetrics.loadPower ?? null;
    const dmAuxW = dmMetrics.auxiliaryBatteryChargingWatts ?? dmMetrics.auxChargeWatts ?? null;
    const dmAuxA = dmMetrics.auxiliaryBatteryChargingAmps ?? dmMetrics.auxChargeAmps ?? null;

    const hasSolar = dmSolarW != null && parseFloat(String(dmSolarW)) > 0;
    const hasAlt = dmAuxW != null && parseFloat(String(dmAuxW)) > 0;
    const hasLoad = dmLoadW != null && parseFloat(String(dmLoadW)) > 0;

    if (hasSolar || hasAlt || hasLoad) {
      const isMppt = cat.includes("mppt") || cat.includes("controller") || cat.includes("solar charge");
      const isDcdc = cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc");
      const isInverter = cat.includes("inverter") || cat.includes("inverter charger");

      if (isMppt || isDcdc) {
        const nodeType: TopologyNodeType = isDcdc && isMppt ? "converter_dual" : isMppt ? "converter_mppt" : "converter_dcdc";
        const anyProducing = hasSolar || hasAlt;
        const flowW = hasSolar ? parseFloat(String(dmSolarW)) : hasAlt ? parseFloat(String(dmAuxW)) : 0;
        let flowA = 0;
        if (hasSolar && dmSolarA != null) {
          let a = parseFloat(String(dmSolarA));
          if (a > 1000) a = a / 1000;
          else if (a > 100) a = a / 100;
          flowA = a;
        } else if (hasAlt && dmAuxA != null) {
          let a = parseFloat(String(dmAuxA));
          if (a > 100) a = a / 100;
          flowA = a;
        }

        monitoringDeviceToNodeId.set(dm.deviceId, dm.deviceId);
        converterNodes.push({
          id: dm.deviceId,
          type: nodeType,
          label: dm.name || `${dm.deviceId}`,
          sublabel: anyProducing ? "charging · live" : "no input",
          // Amps-only: never fall back to watts
          value: flowA > 0 ? `${flowA.toFixed(2)}A` : "--",
          icon: hasAlt ? "ri-git-merge-line" : "ri-cpu-line",
          color: COL.converter,
          active: dm.online,
          producing: anyProducing,
          toggleable: false,
          flowW: flowW,
          monitoringDeviceId: dm.deviceId,
        });

        // Also create a source node for this monitored device if it has solar
        if (hasSolar) {
          hasMonitoringSolarSource = true;
          sourceNodes.push({
            id: `${dm.deviceId}-solar`,
            type: "source_solar",
            label: dm.name || "Solar",
            sublabel: "producing",
            value: `${Math.round(parseFloat(String(dmSolarW)))}W`,
            icon: "ri-sun-line",
            color: COL.source,
            active: true,
            producing: true,
            toggleable: false,
            feedsConverterId: dm.deviceId,
            flowW: parseFloat(String(dmSolarW)),
          });
        }
      } else if (isInverter) {
        // Inverter from monitoring — add to extra inverter nodes
        monitoringDeviceToNodeId.set(dm.deviceId, dm.deviceId);
        extraInverterNodes.push({
          id: dm.deviceId,
          type: "inverter",
          label: dm.name || "Inverter",
          sublabel: hasLoad ? "inverting" : "standby",
          value: hasLoad ? `${Math.round(parseFloat(String(dmLoadW)))}W` : "—",
          icon: "ri-plug-line",
          color: COL.inverter,
          active: dm.online,
          producing: hasLoad,
          toggleable: false,
          flowW: hasLoad ? parseFloat(String(dmLoadW)) : 0,
          monitoringDeviceId: dm.deviceId,
        });
      }
    }
  }

  // ── Busbar nodes ───────────────────────────────────────────────────────
  const busbarNodes: TopologyNode[] = [];
  for (const busbar of (inventory?.busbars ?? [])) {
    busbarNodes.push({
      id: busbar.id,
      type: "busbar",
      label: busbar.model || "Busbar",
      sublabel: `${busbar.positivePorts}P / ${busbar.negativePorts}N`,
      value: `${busbar.totalAmps}A`,
      icon: "ri-node-tree",
      color: COL.converter,
      active: true,
      producing: false,
      toggleable: false,
      component: { kind: "busbar", data: busbar },
      flowW: 0,
      isAutoConnected: true,
    });
  }

  // ── Combiner box nodes ─────────────────────────────────────────────────
  const combinerNodes: TopologyNode[] = [];
  for (const combiner of (inventory?.combinerBoxes ?? [])) {
    combinerNodes.push({
      id: combiner.id,
      type: "combiner_box",
      label: combiner.model || "Combiner",
      sublabel: `${combiner.stringInputs} strings`,
      value: `${combiner.maxAmpsPerString}A`,
      icon: "ri-stack-line",
      color: COL.source,
      active: true,
      producing: false,
      toggleable: false,
      component: { kind: "combiner", data: combiner },
      flowW: 0,
    });
  }

  // ── Battery ────────────────────────────────────────────────────────────
  const soc = safeBattery.socPercent;
  const batteryColor = soc != null ? (soc >= 70 ? "var(--color-success)" : soc >= 40 ? "var(--color-warning)" : "var(--color-danger)") : "var(--color-ink-faint)";

  const liveBatteryDir = isLiveActive && liveBatteryCurrent !== 0
    ? (liveBatteryCurrent > 0 ? "Charging" : "Draining")
    : null;
  const liveBatterySub = liveBatteryDir
    ? `${liveBatteryDir} · ${Math.abs(liveBatteryCurrent).toFixed(1)}A`
    : (safeBattery.isCharging ? "Charging" : safeBattery.isDischarging ? "Draining" : "Idle");

  const batteryNode: TopologyNode = {
    id: "battery",
    type: "battery",
    label: safeBattery.capacityAh > 0 ? `${safeBattery.capacityAh}Ah` : "Battery",
    sublabel: liveBatterySub,
    value: soc != null ? `${soc.toFixed(2)}%` : "—",
    icon: "ri-battery-2-charge-line",
    color: batteryColor,
    active: safeBattery.capacityAh > 0,
    producing: safeBattery.isDischarging || (isLiveActive && liveBatteryCurrent < 0),
    toggleable: false,
    flowW: isLiveActive ? Math.abs(liveBatteryPowerW) : Math.abs(safeBattery.netChargeW),
  };

  // ── Inverter nodes ───────────────────────────────────────────────────
  const inverterNodes: TopologyNode[] = [...extraInverterNodes];
  const centerInverterNodes: TopologyNode[] = [];

  for (const inv of allInverters) {
    const invActive = isActive(inv);
    const ic = safeOutputs.inverterCharger;

    if (inv.hasCharger) {
      // Inverter/charger: lives in the center column under the battery
      const shoreActive = (safeInputs.shore.watts > 0 || simulatedShore);
      const chargerMode = invActive && shoreActive && hasInverterCharger;
      const inverterMode = invActive && ic.inverterMode;
      const passthrough = invActive && ic.passthrough;

      const mode = chargerMode ? "charger" : inverterMode ? "inverter" : passthrough ? "passthrough" : "standby";
      let producing = invActive && (chargerMode || inverterMode || passthrough);

      // OVERRIDE from live monitoring: if inverter device is online and AC loads are drawing,
      // the model-mode may say "standby" but reality says "inverter" — trust the live data.
      let liveOverrideMode: typeof mode | null = null;
      if (!isLiveActive && !chargerMode && !inverterMode && !passthrough) {
        // Check if ANY inverter device is live-online from monitoring
        const invLiveDevice = deviceMetrics?.find((d) => {
          const dmCat = (d.category ?? "").toLowerCase();
          if (!dmCat.includes("inverter")) return false;
          if (!d.online) return false;
          // Check if this device maps to this inverter
          const mapped = monitoringDeviceToNodeId.get(d.deviceId);
          if (mapped === inv.id) return true;
          // Fuzzy match
          const dmName = d.name.toLowerCase();
          const invModel = (inv.model || "").toLowerCase();
          return invModel && dmName.includes(invModel);
        });
        if (invLiveDevice) {
          const liveAcW = liveReading?.ac_load_w ?? 0;
          if (liveAcW > 0) {
            liveOverrideMode = "inverter";
            producing = true;
          }
        }
      }

      const effectiveMode = liveOverrideMode ?? mode;

      const node: TopologyNode = {
        id: inv.id,
        type: "inverter_charger",
        label: inv.model ? inv.model : "Inverter/Charger",
        sublabel: invActive
          ? (chargerMode ? "AC → DC charging" : inverterMode ? "DC → AC inverting" : passthrough ? "AC passthrough" : "standby")
          : "off",
        value: ic.maxW > 0 ? `${ic.maxW}W` : `${inv.continuousW}W`,
        icon: "ri-plug-line",
        color: COL.inverter,
        active: invActive,
        producing,
        toggleable: true,
        component: { kind: "inverter", data: inv },
        mode: effectiveMode,
        flowW: inverterMode ? safeOutputs.acLoads.watts : chargerMode ? Math.round((inv.chargerMaxA ?? 30) * voltage) : 0,
        sourceIds: ["shore"],
        allInputIds: inv.hasMppt ? ["shore", ...inv.sourceIds ?? []] : ["shore"],
        monitoringDeviceId: monitoringDeviceToNodeId.get(inv.id),
        isAutoConnected: false,
      };
      centerInverterNodes.push(node);
    } else {
      // Pure inverter: lives on the right side
      inverterNodes.push({
        id: inv.id,
        type: "inverter",
        label: inv.model ? inv.model : "Inverter",
        sublabel: invActive ? (ic.inverterMode ? "Inverting" : "standby") : "off",
        value: ic.maxW > 0 ? `${ic.maxW}W` : `${inv.continuousW}W`,
        icon: "ri-plug-line",
        color: COL.inverter,
        active: invActive,
        producing: ic.inverterMode && invActive,
        toggleable: true,
        component: { kind: "inverter", data: inv },
        mode: ic.inverterMode ? "inverter" : "standby",
        flowW: ic.inverterMode ? safeOutputs.acLoads.watts : 0,
        monitoringDeviceId: monitoringDeviceToNodeId.get(inv.id),
        isAutoConnected: false,
      });
    }
  }

  if (allInverters.length === 0 && safeOutputs.acLoads.watts > 0) {
    inverterNodes.push({
      id: "inverter-generic",
      type: "inverter",
      label: "Inverter",
      sublabel: "inverting",
      value: `${safeOutputs.acLoads.watts}W`,
      icon: "ri-plug-line",
      color: COL.inverter,
      active: true,
      producing: true,
      toggleable: false,
      flowW: safeOutputs.acLoads.watts,
      isAutoConnected: true,
    });
  }

  /* ── Live DC load calculation ─────────────────────────────────────────── */
  let liveDcLoadW = 0;
  let liveDcLoadSource: "api" | "calculated" | "model" = "model";
  if (isLiveActive && liveReading) {
    const apiDcLoad = liveReading.dc_load_w ?? null;
    if (apiDcLoad != null && apiDcLoad >= 0) {
      liveDcLoadW = apiDcLoad;
      liveDcLoadSource = "api";
    } else {
      // Calculate from power balance at DC bus:
      // dc_loads = solar + dc2dc + battery_discharge - inverter
      const solarIn = liveSolarW;
      const dc2dcIn = liveAuxW;
      const inverterOut = liveReading.ac_load_w ?? 0;
      const batteryPower = liveBatteryPowerW; // positive = charging, negative = discharging
      const batVoltage = liveReading.battery_voltage ?? voltage;
      const batteryCurrent = liveBatteryCurrent;

      // battery_power_w may not always be present — derive from current × voltage
      let batteryNetW = batteryPower ?? 0;
      if (batteryNetW === 0 && batteryCurrent !== 0 && batVoltage > 0) {
        batteryNetW = batteryCurrent * batVoltage;
      }

      if (batteryCurrent < -0.1 || batteryNetW < -1) {
        // Battery discharging: battery supplies power to bus
        liveDcLoadW = Math.abs(batteryNetW) + solarIn + dc2dcIn - inverterOut;
      } else {
        // Battery charging or idle: excess from sources after covering loads charges battery
        liveDcLoadW = solarIn + dc2dcIn - Math.abs(batteryNetW) - inverterOut;
      }
      liveDcLoadW = Math.max(0, liveDcLoadW);
      liveDcLoadSource = "calculated";
    }
  }
  // Fallback to power-model estimate when no live data
  if (liveDcLoadW <= 0 && !isLiveActive) {
    liveDcLoadW = safeOutputs.dcLoads.watts;
  }

  const dcW = liveDcLoadW > 0 ? liveDcLoadW : safeOutputs.dcLoads.watts;

  // ── Load nodes ─────────────────────────────────────────────────────────
  const acW = safeOutputs.acLoads.watts;
  // dcW is computed above from live data when available (see liveDcLoadW)

  // Check if ANY inverter device is live-online (from monitoring)  
  const anyInverterLiveOnline = deviceMetrics?.some((d) => {
    const cat = (d.category ?? "").toLowerCase();
    if (!cat.includes("inverter")) return false;
    return d.online;
  }) ?? false;

  // Live AC load watts from monitoring
  const liveAcW = liveReading?.ac_load_w ?? 0;

  const firstInvActive = allInverters.length > 0
    ? (isActive(allInverters[0]) || anyInverterLiveOnline)
    : anyInverterLiveOnline;

  // When inverter is live-online, AC loads should reflect actual wattage from monitoring
  const acLoadW = (isLiveActive && liveAcW > 0)
    ? liveAcW
    : acW;

  // AC loads are active when inverter is live-online, even with 0W draw (inverter is on but no load)
  const invertOnlineActive = anyInverterLiveOnline;
  const acLoadsActive = invertOnlineActive || (isLiveActive && liveAcW > 0) || (acW > 0 && firstInvActive);

  const acLoadNode: TopologyNode = {
    id: "ac-loads",
    type: "ac_loads",
    label: "AC Loads",
    sublabel: invertOnlineActive
      ? (liveAcW > 0 ? "live via inverter" : "Connected · no load")
      : acLoadsActive ? "via inverter" : (firstInvActive ? "no AC loads" : "inverter off"),
    value: invertOnlineActive
      ? (liveAcW > 0 ? `${Math.round(liveAcW)}W` : "Online")
      : acLoadsActive ? `${Math.round(acLoadW)}W` : "—",
    icon: "ri-plug-2-line",
    color: COL.acLoad,
    active: acLoadsActive,
    producing: acLoadsActive,
    toggleable: false,
    flowW: acLoadW,
    isAutoConnected: true,
  };

  const dcLoadNode: TopologyNode = {
    id: "dc-loads",
    type: "dc_loads",
    label: "DC Loads",
    sublabel: dcW > 0
      ? (liveDcLoadSource === "api" ? "live · via battery bus" : liveDcLoadSource === "calculated" ? "calculated · via battery bus" : "via battery bus")
      : "no DC loads",
    value: dcW > 0 ? `${Math.round(dcW)}W` : "—",
    icon: "ri-flashlight-line",
    color: COL.dcLoad,
    active: dcW > 0,
    producing: dcW > 0,
    toggleable: false,
    flowW: dcW,
    isAutoConnected: true,
  };

  // ── Integrated systems ─────────────────────────────────────────────────
  const allInOneNodes: TopologyNode[] = [];
  for (const sys of integratedSystems) {
    allInOneNodes.push({
      id: sys.id,
      type: "integrated_system",
      label: sys.model || "All-in-One",
      sublabel: "self-contained",
      value: `${sys.internalBatteryWh}Wh`,
      icon: "ri-box-3-line",
      color: "var(--color-ink-muted)",
      active: true,
      producing: false,
      toggleable: false,
      component: { kind: "integrated", data: sys },
      flowW: 0,
    });
  }

  // ── Edges ───────────────────────────────────────────────────────────────
  const edges: TopologyEdge[] = [];

  // Source → Converter (per source, explicit)
  // Always draw the edge if the source is active, even if not producing (stale data)
  for (const src of sourceNodes) {
    if (src.feedsConverterId && src.active) {
      const target = converterNodes.find((c) => c.id === src.feedsConverterId);
      if (target && target.active) {
        edges.push({
          from: src.id,
          to: target.id,
          active: src.producing,
          producing: src.producing,
          color: src.color,
          flowW: src.flowW,
          label: src.flowW > 0 ? `${src.flowW}W` : undefined,
          isAuto: src.isAutoConnected,
          isStale: !src.producing,
        });
      }
    }
  }

  // Generator → Battery (direct)
  for (const gen of sourceNodes.filter((s) => s.type === "source_generator")) {
    if (gen.active && gen.producing) {
      edges.push({
        from: gen.id,
        to: "battery",
        active: true,
        producing: true,
        color: COL.generator,
        flowW: gen.flowW,
        label: `${gen.flowW}W`,
        isGeneratorDirect: true,
      });
    }
  }

  // Converter → Battery
  for (const conv of converterNodes) {
    if (conv.active) {
      edges.push({
        from: conv.id,
        to: "battery",
        active: conv.producing,
        producing: conv.producing,
        color: COL.converter,
        flowW: conv.flowW,
        label: conv.flowW > 0 ? `${conv.flowW}W` : undefined,
        isAuto: conv.isAutoConnected,
        isStale: !conv.producing,
      });
    }
  }

  // Busbar connections: Converters → Busbar → Battery
  if (busbarNodes.length > 0) {
    const mainBusbar = busbarNodes[0];
    // Connect all converters to the main busbar
    for (const conv of converterNodes) {
      if (conv.active && conv.producing) {
        edges.push({
          from: conv.id,
          to: mainBusbar.id,
          active: true,
          producing: true,
          color: COL.converter,
          flowW: conv.flowW,
          label: conv.flowW > 0 ? `${conv.flowW}W` : undefined,
          isAuto: true,
        });
      }
    }
    // Connect busbar to battery
    edges.push({
      from: mainBusbar.id,
      to: "battery",
      active: true,
      producing: true,
      color: COL.converter,
      flowW: converterNodes.reduce((sum, c) => sum + (c.active && c.producing ? c.flowW : 0), 0),
      isAuto: true,
    });
  }

  // Shore Power → Inverter/Charger (new)
  for (const invNode of centerInverterNodes) {
    const shoreNode = sourceNodes.find((s) => s.type === "source_shore");
    if (shoreNode && shoreNode.active && shoreNode.producing && invNode.active) {
      edges.push({
        from: "shore",
        to: invNode.id,
        active: true,
        producing: true,
        color: COL.shore,
        flowW: shoreNode.flowW,
        label: shoreNode.flowW > 0 ? `${shoreNode.flowW}W` : undefined,
        isAuto: true,
      });
    }
  }

  // Inverter/Charger → Battery (charging path — always show, same physical wire)
  for (const invNode of centerInverterNodes) {
    const isCharging = invNode.active && invNode.mode === "charger";
    edges.push({
      from: invNode.id,
      to: "battery",
      active: isCharging,
      producing: isCharging,
      color: isCharging ? COL.inverter : "var(--color-ink-faint)",
      flowW: isCharging ? invNode.flowW : 0,
      label: isCharging && invNode.flowW > 0 ? `${invNode.flowW}W` : undefined,
      isAuto: true,
      isStale: !isCharging,
    });
  }

  // Battery → Inverter/Charger (always show the physical connection)
  // The wire exists regardless of mode — power can flow either direction
  for (const invNode of centerInverterNodes) {
    const invLiveOnline = deviceMetrics?.some((d) => {
      const dmCat = (d.category ?? "").toLowerCase();
      if (!dmCat.includes("inverter")) return false;
      if (!d.online) return false;
      const mapped = monitoringDeviceToNodeId.get(d.deviceId);
      if (mapped === invNode.id) return true;
      // Fuzzy name match
      const dmName = d.name.toLowerCase();
      const invLabel = invNode.label.toLowerCase();
      return invLabel && dmName.includes(invLabel);
    }) ?? false;
    // Always draw the battery↔inverter wire — it's a physical connection
    const isInverting = invNode.mode === "inverter" || (invLiveOnline && (liveReading?.ac_load_w ?? 0) > 0);
    edges.push({
      from: "battery",
      to: invNode.id,
      active: isInverting || invLiveOnline,
      producing: isInverting || invLiveOnline,
      color: isInverting || invLiveOnline ? batteryColor : "var(--color-ink-faint)",
      flowW: isInverting ? (invLiveOnline ? (liveReading?.ac_load_w ?? invNode.flowW) : invNode.flowW) : 0,
      label: isInverting ? `${Math.round(invLiveOnline ? (liveReading?.ac_load_w ?? invNode.flowW) : invNode.flowW)}W` : undefined,
      isAuto: true,
      isStale: !isInverting && !invLiveOnline,
    });
  }

  // Battery → Inverter (pure inverters on the right side)
  for (const inv of inverterNodes) {
    if (inv.active && inv.producing) {
      edges.push({
        from: "battery",
        to: inv.id,
        active: true,
        producing: true,
        color: batteryColor,
        flowW: inv.flowW,
        label: inv.flowW > 0 ? `${inv.flowW}W` : undefined,
        isAuto: true,
      });
    }
  }

  // Inverter/Charger → AC Loads (center column)
  // Always draw the wire — physical connection exists even when inverter is off
  for (const invNode of centerInverterNodes) {
    const invLiveOnline = anyInverterLiveOnline || (() => {
      const mappedDevice = deviceMetrics?.find((d) => {
        const mappedId = monitoringDeviceToNodeId.get(d.deviceId);
        return mappedId === invNode.id || d.deviceId === invNode.id;
      });
      return mappedDevice?.online ?? false;
    })();
    const hasAcConnection = acLoadNode.active || (isLiveActive && liveAcW > 0);
    const isActive = (invNode.active || invLiveOnline) && hasAcConnection;
    edges.push({
      from: invNode.id,
      to: "ac-loads",
      active: isActive,
      producing: isActive,
      color: isActive ? COL.acLoad : "var(--color-ink-faint)",
      flowW: isActive ? Math.min(invNode.flowW, acLoadNode.flowW) : 0,
      label: isActive ? `${acLoadNode.flowW}W` : undefined,
      isAuto: true,
      isStale: !isActive,
    });
  }

  // Pure Inverter → AC Loads (right side)
  for (const inv of inverterNodes) {
    const hasAcConnection = acLoadNode.active || (isLiveActive && liveAcW > 0);
    const isActive = (inv.active || anyInverterLiveOnline) && hasAcConnection;
    edges.push({
      from: inv.id,
      to: "ac-loads",
      active: isActive,
      producing: isActive,
      color: isActive ? COL.acLoad : "var(--color-ink-faint)",
      flowW: isActive ? Math.min(inv.flowW, acLoadNode.flowW) : 0,
      label: isActive ? `${acLoadNode.flowW}W` : undefined,
      isAuto: true,
      isStale: !isActive,
    });
  }

  // Battery → DC Loads
  if (dcLoadNode.active) {
    edges.push({
      from: "battery",
      to: "dc-loads",
      active: true,
      producing: true,
      color: COL.dcLoad,
      flowW: dcLoadNode.flowW,
      label: `${dcLoadNode.flowW}W`,
      isAuto: true,
    });
  }

  // ── Layers ─────────────────────────────────────────────────────────────
  const layers: TopologyLayer[] = [
    { id: "sources", label: "Power Sources", nodes: [...sourceNodes, ...combinerNodes] },
    { id: "converters", label: "Converters", nodes: converterNodes },
    { id: "battery", label: "Battery", nodes: [batteryNode, ...busbarNodes] },
    { id: "inverters", label: "Inverters", nodes: [...inverterNodes, ...centerInverterNodes] },
    { id: "loads", label: "Loads", nodes: [acLoadNode, dcLoadNode] },
  ];

  if (allInOneNodes.length > 0) {
    layers.push({ id: "all-in-one", label: "All-in-One", nodes: allInOneNodes });
  }

  const hasActiveSources = sourceNodes.some((s) => s.producing);
  const hasActiveLoads = acLoadNode.active || dcLoadNode.active;

  // Collect orphaned nodes (sources with no converter link)
  const orphanedNodes = sourceNodes.filter((s) => s.type === "source_solar" && !s.feedsConverterId && s.active);

  return {
    layout,
    complexityScore,
    layers,
    edges,
    batteryNode,
    allInOneNode: allInOneNodes[0] ?? null,
    systemVoltage: voltage,
    hasActiveSources,
    hasActiveLoads,
    flowColor: safeStatus.flowColor,
    statusLabel: safeStatus.label,
    dataSource: safePowerModel.dataSource ?? "none",
    sourceNodes,
    converterNodes,
    inverterNodes,
    acLoadNode,
    dcLoadNode,
    centerInverterNodes,
    monitoringDeviceToNodeId,
    orphanedNodes,
  };
}

export interface TopologyToggleResult {
  inventory: AtomicInventory;
  simulatedChanges: {
    alt?: boolean;
    shore?: boolean;
    generator?: boolean;
  };
}

export function toggleTopologyNode(
  inventory: AtomicInventory,
  nodeId: string,
  nodeType: TopologyNodeType,
  active: boolean,
  simulated: { alt: boolean; shore: boolean; generator: boolean },
): TopologyToggleResult {
  const result: TopologyToggleResult = {
    inventory: {
      ...inventory,
      solarArrays: [...inventory.solarArrays],
      chargeControllers: [...inventory.chargeControllers],
      inverters: [...inventory.inverters],
      dcdcChargers: [...inventory.dcdcChargers],
      generators: [...(inventory.generators ?? [])],
      shorePower: inventory.shorePower,
      batteries: [...(inventory.batteries ?? [])],
      integratedSystems: [...(inventory.integratedSystems ?? [])],
    },
    simulatedChanges: {},
  };

  switch (nodeType) {
    case "source_solar": {
      const arr = inventory.solarArrays.find((a) => a.id === nodeId);
      if (arr) {
        result.inventory.solarArrays = inventory.solarArrays.map((a) =>
          a.id === nodeId ? { ...a, isActive: active } : a
        );
      }
      break;
    }
    case "source_alternator":
      result.simulatedChanges.alt = active;
      break;
    case "source_generator": {
      const gen = (inventory.generators ?? []).find((g) => g.id === nodeId);
      if (gen) {
        result.inventory.generators = (inventory.generators ?? []).map((g) =>
          g.id === nodeId ? { ...g, isActive: active } : g
        );
      }
      result.simulatedChanges.generator = active;
      break;
    }
    case "source_shore":
      result.simulatedChanges.shore = active;
      break;
    case "converter_mppt":
    case "converter_dual":
    case "converter_all_in_one":
    case "power_hub": {
      const ctrl = inventory.chargeControllers.find((c) => c.id === nodeId);
      if (ctrl) {
        const linkedIds = ctrl.sourceSolarArrayIds;
        result.inventory.chargeControllers = inventory.chargeControllers.map((c) =>
          c.id === nodeId ? { ...c, isActive: active } : c
        );
        // In the new model, dual units (DCC50S) are single charge_controller entries
        // with mppt_dcdc type — no separate dcdc_charger to toggle.
        if (!active) {
          result.inventory.solarArrays = inventory.solarArrays.map((a) =>
            linkedIds.includes(a.id) ? { ...a, isActive: false } : a
          );
        }
      }
      break;
    }
    case "converter_dcdc": {
      // DC-DC isn't toggleable but we handle it for completeness
      break;
    }
    case "inverter_charger":
    case "inverter": {
      result.inventory.inverters = inventory.inverters.map((i) =>
        i.id === nodeId ? { ...i, isActive: active } : i
      );
      // For inverter/charger with built-in MPPT (mppt_ac_inv / power_hub), also toggle
      // the linked charge controller if it exists. Use capability-based match first,
      // model name fallback only as last resort.
      if (nodeType === "inverter_charger") {
        const inv = inventory.inverters.find((i) => i.id === nodeId);
        if (inv?.hasMppt) {
          const linkedCtrl = inventory.chargeControllers.find((c) =>
            c.controllerType === "mppt_ac_inv" || c.controllerType === "power_hub"
          );
          if (linkedCtrl) {
            result.inventory.chargeControllers = result.inventory.chargeControllers.map((c) =>
              c.id === linkedCtrl.id ? { ...c, isActive: active } : c
            );
          }
        }
      }
      break;
    }
    default:
      break;
  }
  return result;
}

export function getCascadedState(
  node: TopologyNode,
  inventory: AtomicInventory,
  simulated: { alt: boolean; shore: boolean; generator: boolean },
): { active: boolean; producing: boolean } {
  switch (node.type) {
    case "source_solar": {
      const arr = inventory.solarArrays.find((a) => a.id === node.id);
      if (!arr) return { active: false, producing: false };
      const linkedCtrl = inventory.chargeControllers.find((c) => c.sourceSolarArrayIds.includes(arr.id));
      const ctrlOff = linkedCtrl && !isActive(linkedCtrl);
      const isActiveArr = isActive(arr) && !ctrlOff;
      return { active: isActiveArr, producing: isActiveArr && node.producing };
    }
    case "source_alternator":
      return { active: simulated.alt, producing: simulated.alt && node.producing };
    case "source_generator": {
      const gen = (inventory.generators ?? []).find((g) => g.id === node.id);
      const genActive = gen ? isActive(gen) && simulated.generator : false;
      return { active: genActive, producing: genActive };
    }
    case "source_shore": {
      const hasIC = inventory.inverters.some((i) => i.hasCharger);
      return { active: simulated.shore && hasIC, producing: simulated.shore && hasIC && node.producing };
    }
    case "converter_mppt":
    case "converter_dual":
    case "converter_all_in_one":
    case "power_hub": {
      const ctrl = inventory.chargeControllers.find((c) => c.id === node.id);
      return { active: ctrl ? isActive(ctrl) : false, producing: node.producing };
    }
    case "converter_dcdc": {
      return { active: true, producing: simulated.alt };
    }
    case "inverter_charger":
    case "inverter": {
      const inv = inventory.inverters.find((i) => i.id === node.id);
      return { active: inv ? isActive(inv) : false, producing: node.producing };
    }
    default:
      return { active: node.active, producing: node.producing };
  }
}

export type TopologyClass = "T1" | "T2" | "T3";

export interface TopologyClassification {
  class: TopologyClass;
  label: string;
  description: string;
  icon: string;
  color: string;
  /** 1-10 complexity score */
  complexity: number;
  /** Detected features that influenced the classification */
  features: string[];
  /** If true, the classification is a guess based on limited data */
  inferred: boolean;
}

/**
 * Classify the system topology based on AtomicInventory.
 *
 * T1 – Direct (complexity 1-2):   All components wired straight to battery terminals.
 *                                   No busbars. Typical of very simple setups.
 * T2 – Busbar (complexity 2-4):  Single positive + negative busbar.
 *                                   Everything branches from them. Most common.
 * T3 – Dual Busbar (complexity 5-7):    Separate charge bus and load bus with
 *                                   fusing/bus-tie between them. Multiple sources.
 */
export function classifySystemTopology(inventory: AtomicInventory | null): TopologyClassification {
  if (!inventory) {
    return {
      class: "T1",
      label: "Direct Wired",
      description: "No components configured yet. Defaulting to direct-wired topology — every device connects straight to the battery terminals.",
      icon: "ri-plug-line",
      color: "var(--color-ink-faint)",
      complexity: 1,
      features: ["No inventory"],
      inferred: true,
    };
  }

  const arrays = inventory.solarArrays ?? [];
  const controllers = inventory.chargeControllers ?? [];
  const inverters = inventory.inverters ?? [];
  const dcdcChargers = inventory.dcdcChargers ?? [];
  const busbars = inventory.busbars ?? [];
  const combinerBoxes = inventory.combinerBoxes ?? [];
  const batteries = inventory.batteries ?? [];
  const generators = inventory.generators ?? [];
  const shorePower = inventory.shorePower;

  const totalActiveComponents =
    arrays.length +
    controllers.length +
    inverters.length +
    dcdcChargers.length +
    (generators.length > 0 ? 1 : 0) +
    (shorePower ? 1 : 0);

  const hasBusbars = busbars.length > 0;
  const hasCombiners = combinerBoxes.length > 0;
  const hasMultipleBatteries = batteries.length > 1;
  const hasInverterCharger = inverters.some((i) => i.hasCharger);
  const hasGenerator = generators.length > 0;
  const hasShore = !!shorePower || hasInverterCharger;
  const hasDualSource = (hasGenerator && hasShore) || (controllers.length >= 2) || (hasShore && arrays.length > 0);

  // Count distinct power sources
  let sourceCount = 0;
  if (arrays.length > 0) sourceCount++;
  if (dcdcChargers.length > 0 || controllers.some((c) => c.sourceAlternator)) sourceCount++;
  if (hasShore) sourceCount++;
  if (hasGenerator) sourceCount++;

  const features: string[] = [];

  // ── T3: Dual Busbar ──
  // Only triggers with functional separation: 3+ busbars, or 2 busbars
  // with dual source and high component count (not just pos+neg pair).
  if ((busbars.length >= 3) || (busbars.length >= 2 && totalActiveComponents >= 4 && hasDualSource)) {
    features.push(`${busbars.length} busbars`);
    if (controllers.length > 0) features.push(`${controllers.length} charge controllers`);
    if (inverters.length > 0) features.push(`${inverters.length} inverters`);
    if (sourceCount >= 2) features.push(`${sourceCount} power sources`);

    const inferredDual = busbars.length < 3;

    return {
      class: "T3",
      label: "Dual Busbar",
      description: inferredDual
        ? "Multiple charge sources and high component count suggest a dual-bus layout with separate charge and load paths. Add a second busbar to confirm."
        : "Separate charge bus and load bus with fusing between them. Ideal when charge sources and loads have different voltage-drop requirements — includes fused distribution blocks like Lynx Distributor.",
      icon: "ri-git-branch-line",
      color: "var(--color-accent)",
      complexity: inferredDual ? 5 : Math.min(7, 4 + busbars.length),
      features,
      inferred: inferredDual,
    };
  }

  // ── T2: Busbar ──
  if (hasBusbars || totalActiveComponents >= 3) {
    features.push(hasBusbars ? `${busbars.length} busbar${busbars.length > 1 ? "s" : ""}` : "implicit busbar");
    if (arrays.length > 0) features.push(`${arrays.length} solar array${arrays.length > 1 ? "s" : ""}`);
    if (inverters.length > 0) features.push(`${inverters.length} inverter${inverters.length > 1 ? "s" : ""}`);
    if (dcdcChargers.length > 0) features.push(`${dcdcChargers.length} DC-DC charger${dcdcChargers.length > 1 ? "s" : ""}`);

    return {
      class: "T2",
      label: "Busbar",
      description: hasBusbars
        ? "Single positive and negative busbar with everything branching from them — like a roundabout for current. Clean, standard, easy to troubleshoot."
        : "Component count suggests a busbar-centered layout. Everything likely converges on a shared positive/negative point — the most common off-grid topology.",
      icon: "ri-node-tree",
      color: "var(--color-warning)",
      complexity: hasBusbars ? Math.min(4, 2 + busbars.length) : 3,
      features,
      inferred: !hasBusbars,
    };
  }

  // ── T1: Direct ──
  if (arrays.length > 0) features.push(`${arrays.length} solar array${arrays.length > 1 ? "s" : ""}`);
  if (controllers.length > 0) features.push(`${controllers.length} controller${controllers.length > 1 ? "s" : ""}`);
  if (batteries.length > 0) features.push(`${batteries.length} battery bank${batteries.length > 1 ? "s" : ""}`);

  return {
    class: "T1",
    label: "Direct Wired",
    description: totalActiveComponents === 0
      ? "No components configured yet. Every device will connect straight to the battery terminals — the simplest layout."
      : "Everything connects directly to the battery terminals. Simple and effective for small setups but can get messy as you add more gear.",
    icon: "ri-plug-line",
    color: "var(--color-success)",
    complexity: Math.min(2, totalActiveComponents),
    features: features.length > 0 ? features : ["minimal setup"],
    inferred: false,
  };
}