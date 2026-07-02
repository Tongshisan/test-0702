import React, { useCallback, useMemo, useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { UnifiedPowerModel } from "@/lib/powerModel";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import type { LiveReading, DeviceMetric } from "@/hooks/useLiveMonitoring";
import {
  buildTopologyModel,
  toggleTopologyNode,
  type TopologyNode,
  type TopologyEdge,
} from "@/lib/topologyModel";
import { saveTopologyLayout, loadTopologyLayout } from "@/lib/topologyPersistence";
import TopologyNodeCard from "./topology/TopologyNodeCard";
import BatteryNodeCard from "./topology/BatteryNodeCard";
import TopologyWireLayer from "./topology/TopologyWireLayer";
import {
  buildWireRoutes,
  findWireCrossings,
  snapToConnectionPoint,
  routeOrthogonal,
} from "./topology/router";
import type { Point, DragState, WireDragState, WireConnectionOverride } from "./topology/types";
import {
  PILL_WIDTH,
  PILL_HEIGHT,
  BATTERY_WIDTH,
  BATTERY_HEIGHT,
  ROW_HEIGHT,
  NODE_GAP,
  canConnect,
  SNAP_DISTANCE,
  GRID_SPACING,
} from "./topology/constants";

interface Props {
  briefing: RigBriefingState;
  liveReading: LiveReading | null;
  powerModel: UnifiedPowerModel;
  deviceMetrics?: DeviceMetric[];
  lastSyncAt?: string | null;
  refresh?: () => Promise<void>;
  standbyActive?: boolean;
  standbyLoadNames?: string[];
  standbyDailyWh?: number;
  standbyInverterOff?: boolean;
  onToggleStandby?: () => void;
  onConfigureStandby?: () => void;
}

/* ═══════════════════════════════════════════════════════════════
   TOPOLOGY POWER DIAGRAM — Interactive Canvas
   ═══════════════════════════════════════════════════════════════ */

export default function TopologyPowerDiagram({
  briefing,
  liveReading: _liveReading,
  powerModel,
  deviceMetrics = [],
  lastSyncAt,
  refresh,
  standbyActive,
  standbyLoadNames,
  standbyDailyWh,
  standbyInverterOff,
  onToggleStandby,
  onConfigureStandby,
}: Props) {
  const { rig } = briefing;
  const navigate = useNavigate();
  const originalInventory = (rig as Record<string, unknown> | null)?.atomicInventory as AtomicInventory | null | undefined;
  const isVan = (rig as Record<string, unknown> | null)?.rigType === "van" || (rig as Record<string, unknown> | null)?.type === "van";

  const [localInventory, setLocalInventory] = useState<AtomicInventory | null | undefined>(null);
  const effectiveInventory = localInventory ?? originalInventory;

  const [simulated, setSimulated] = useState({ alt: false, shore: false, generator: false });

  // Node positions (user overrides)
  const [positions, setPositions] = useState<Map<string, Point>>(new Map());
  const dragRef = useRef<DragState | null>(null);

  // Wire drag state
  const [wireDrag, setWireDrag] = useState<WireDragState>(null);
  const [hoveredWireTarget, setHoveredWireTarget] = useState<string | null>(null);

  // Track whether any node is being dragged (for gridlines overlay)
  const [anyDragging, setAnyDragging] = useState(false);

  // Wire selection state (click wire → click endpoint → click target)
  const [selectedWireIndex, setSelectedWireIndex] = useState<number | null>(null);
  const [selectedEndpoint, setSelectedEndpoint] = useState<{ wireIndex: number; end: "from" | "to" } | null>(null);

  // Wire connection point overrides (user-dragged endpoints)
  const [wireOverrides, setWireOverrides] = useState<Map<string, WireConnectionOverride>>(new Map());

  // Canvas ref for mouse offset calculations during wire drag
  const canvasRef = useRef<HTMLDivElement>(null);

  // ── Load persisted layout ──────────────────────────────────────────
  const rigId = (rig as Record<string, unknown> | null)?.id as string | undefined;

  useEffect(() => {
    if (!rigId) return;
    let cancelled = false;
    loadTopologyLayout(rigId).then((saved) => {
      if (cancelled || !saved) return;
      if (saved.positions.size > 0) {
        setPositions((prev) => {
          const merged = new Map(prev);
          for (const [k, v] of saved.positions) merged.set(k, v);
          return merged;
        });
      }
      if (saved.wireOverrides.size > 0) {
        setWireOverrides((prev) => {
          const merged = new Map(prev);
          for (const [k, v] of saved.wireOverrides) merged.set(k, v);
          return merged;
        });
      }
    });
    return () => { cancelled = true; };
  }, [rigId]);

  // ── Persist layout changes ─────────────────────────────────────────
  const persistTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedulePersist = useCallback(() => {
    if (!rigId) return;
    if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current);
    persistTimeoutRef.current = setTimeout(() => {
      saveTopologyLayout(rigId, positions, wireOverrides);
    }, 300);
  }, [rigId, positions, wireOverrides]);

  useEffect(() => {
    schedulePersist();
    return () => {
      if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current);
    };
  }, [schedulePersist]);

  const handleNodeDragStart = useCallback((nodeId: string, e: React.MouseEvent) => {
    e.preventDefault();
    setAnyDragging(true);
    const current = positions.get(nodeId) ?? defaultPositions.get(nodeId) ?? { x: 0, y: 0 };

    dragRef.current = {
      nodeId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: current.x,
      offsetY: current.y,
      groupIds: [nodeId],
    };
  }, [positions]);



  // Compute battery capacity Ah
  const batteryCapacityAh = useMemo(() => {
    if (!rig) return null;
    const ai = (rig as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
    if (ai?.batteries && ai.batteries.length > 0) {
      const totalAh = ai.batteries.reduce((sum, b) => sum + (b.ah ?? 0) * (b.qty ?? 1), 0);
      if (totalAh > 0) return totalAh;
    }
    const ec = rig.existingComponents;
    if (ec?.battery) {
      const ah = (ec.battery as { ah?: number; qty?: number }).ah ?? 0;
      const qty = (ec.battery as { ah?: number; qty?: number }).qty ?? 1;
      return ah * qty > 0 ? ah * qty : null;
    }
    if (briefing.batteryAh && briefing.batteryAh > 0) return briefing.batteryAh;
    return null;
  }, [rig, briefing.batteryAh]);

  const effectiveBatteryCurrent = useMemo(() => {
    if (_liveReading?.battery_current != null) return _liveReading.battery_current;
    const v = rig?.voltage ?? 12;
    return powerModel.netBalanceW / v;
  }, [_liveReading, powerModel, rig?.voltage]);

  const model = useMemo(() => {
    const inv = effectiveInventory ?? {
      solarArrays: [],
      chargeControllers: [],
      inverters: [],
      dcdcChargers: [],
      generators: [],
      shorePower: null,
      integratedSystems: [],
      batteries: [],
    };
    return buildTopologyModel({
      inventory: inv,
      powerModel,
      voltage: rig?.voltage ?? 12,
      simulatedAlt: simulated.alt,
      simulatedShore: simulated.shore,
      simulatedGenerator: simulated.generator,
      isVan,
      liveReading: _liveReading ? {
        pv_power_w: _liveReading.pv_power_w,
        pv_current: _liveReading.pv_current,
        battery_current: _liveReading.battery_current,
        battery_power_w: _liveReading.battery_power_w,
        aux_charge_w: _liveReading.aux_charge_w,
        aux_charge_amps: _liveReading.aux_charge_amps,
        ac_load_w: _liveReading.ac_load_w,
        dc_load_w: _liveReading.dc_load_w,
        is_live: _liveReading.is_live,
      } : null,
      deviceMetrics,
    });
  }, [effectiveInventory, powerModel, rig?.voltage, simulated, isVan, _liveReading, deviceMetrics]);

  const handleToggle = useCallback(
    (node: TopologyNode, active: boolean) => {
      const sourceInv = effectiveInventory ?? {
        solarArrays: [],
        chargeControllers: [],
        inverters: [],
        dcdcChargers: [],
        generators: [],
        shorePower: null,
        integratedSystems: [],
        batteries: [],
      };
      const result = toggleTopologyNode(sourceInv, node.id, node.type, active, simulated);
      setLocalInventory(result.inventory);
      setSimulated((prev) => ({
        alt: result.simulatedChanges.alt !== undefined ? result.simulatedChanges.alt : prev.alt,
        shore: result.simulatedChanges.shore !== undefined ? result.simulatedChanges.shore : prev.shore,
        generator: result.simulatedChanges.generator !== undefined ? result.simulatedChanges.generator : prev.generator,
      }));
    },
    [effectiveInventory, simulated]
  );

  const isPreview = !rig;
  const isLiveConnected = briefing.isMonitoringConnected;
  const disabled = isPreview || isLiveConnected;

  const edgeMap = useMemo(() => {
    const m: Record<string, TopologyEdge> = {};
    for (const e of model.edges) {
      m[`${e.from}→${e.to}`] = e;
    }
    return m;
  }, [model.edges]);

  function getEdge(from: string, to: string): TopologyEdge | undefined {
    return edgeMap[`${from}→${to}`];
  }

  // ── Default position computation ─────────────────────────────────────
  const {
    sourceNodes,
    converterNodes,
    inverterNodes,
    batteryNode,
    acLoadNode,
    dcLoadNode,
    centerInverterNodes,
    layers,
  } = model;

  const busbarNodes = useMemo(() => layers.flatMap((l) => l.nodes).filter((n) => n.type === "busbar"), [layers]);
  const combinerNodes = useMemo(() => layers.flatMap((l) => l.nodes).filter((n) => n.type === "combiner_box"), [layers]);

  const leftRows = useMemo(() => {
    const rows: Array<{
      source: TopologyNode | null;
      converter: TopologyNode | null;
      sourceToConverter: TopologyEdge | undefined;
      converterToBattery: TopologyEdge | undefined;
    }> = [];
    const usedConverterIds = new Set<string>();

    for (const src of sourceNodes) {
      if (src.feedsConverterId) {
        let conv = converterNodes.find((c) => c.id === src.feedsConverterId);
        if (!conv && model.monitoringDeviceToNodeId.has(src.feedsConverterId)) {
          const mappedId = model.monitoringDeviceToNodeId.get(src.feedsConverterId)!;
          conv = converterNodes.find((c) => c.id === mappedId);
        }
        if (conv) {
          const existingRow = rows.find((r) => r.converter?.id === conv.id);
          if (existingRow && conv.type === "converter_dual") {
            rows.push({
              source: src,
              converter: null,
              sourceToConverter: getEdge(src.id, conv.id),
              converterToBattery: undefined,
            });
          } else {
            rows.push({
              source: src,
              converter: conv,
              sourceToConverter: getEdge(src.id, conv.id),
              converterToBattery: getEdge(conv.id, "battery"),
            });
            usedConverterIds.add(conv.id);
          }
        }
      }
    }

    for (const src of sourceNodes) {
      if (!src.feedsConverterId) {
        rows.push({
          source: src,
          converter: null,
          sourceToConverter: undefined,
          converterToBattery: getEdge(src.id, "battery"),
        });
      }
    }

    for (const conv of converterNodes) {
      if (!usedConverterIds.has(conv.id)) {
        rows.push({
          source: null,
          converter: conv,
          sourceToConverter: undefined,
          converterToBattery: getEdge(conv.id, "battery"),
        });
      }
    }

    const typeOrder: Record<string, number> = {
      source_solar: 0,
      source_alternator: 1,
      source_generator: 2,
      source_shore: 3,
    };
    rows.sort((a, b) => {
      const aType = a.source?.type ?? a.converter?.type ?? "";
      const bType = b.source?.type ?? b.converter?.type ?? "";
      return (typeOrder[aType] ?? 99) - (typeOrder[bType] ?? 99);
    });

    return rows;
  }, [sourceNodes, converterNodes, edgeMap]);

  const defaultPositions = useMemo(() => {
    const map = new Map<string, Point>();
    const COL_GAP = 80;
    const LEFT_X = 20;
    const SOURCE_X = LEFT_X;
    const CONVERTER_X = LEFT_X + PILL_WIDTH + 60;
    const CENTER_X = CONVERTER_X + PILL_WIDTH + COL_GAP;
    const RIGHT_X = CENTER_X + BATTERY_WIDTH + COL_GAP;

    const totalRows = Math.max(leftRows.length, 1);
    const batteryHeight = Math.max(totalRows * ROW_HEIGHT, 260);
    const centerHeight = batteryHeight + 24 + (centerInverterNodes.length > 0 ? PILL_HEIGHT : 0);

    // Left column
    leftRows.forEach((row, i) => {
      if (row.source) map.set(row.source.id, { x: SOURCE_X, y: i * ROW_HEIGHT + 20 });
      if (row.converter) {
        const isDual = row.converter.type === "converter_dual";
        const dualSpanRows = isDual ? (row.converter.rowSpan ?? 1) : 1;
        const dualHeight = dualSpanRows * ROW_HEIGHT - NODE_GAP;
        const dualCenterY = i * ROW_HEIGHT + 20 + (dualHeight - PILL_HEIGHT) / 2;
        map.set(row.converter.id, { x: CONVERTER_X, y: isDual ? dualCenterY : i * ROW_HEIGHT + 20 });
      }
    });

    // Combiner boxes above left column
    combinerNodes.forEach((node, i) => {
      map.set(node.id, { x: SOURCE_X, y: -60 + i * (PILL_HEIGHT + NODE_GAP) });
    });

    // Center: battery
    if (batteryNode) {
      map.set("battery", { x: CENTER_X, y: 20 + (batteryHeight - BATTERY_HEIGHT) / 2 });
    }

    // Center: inverter/charger
    let firstInverterY = 0;
    centerInverterNodes.forEach((inv, i) => {
      const y = 20 + batteryHeight + 36 + i * ROW_HEIGHT;
      if (i === 0) firstInverterY = y;
      map.set(inv.id, { x: CENTER_X + (BATTERY_WIDTH - PILL_WIDTH) / 2, y });
    });

    // Busbar nodes (between converter and center)
    busbarNodes.forEach((node, i) => {
      map.set(node.id, { x: CONVERTER_X + PILL_WIDTH + 20, y: 20 + i * ROW_HEIGHT });
    });

    // Right: DC loads
    if (dcLoadNode) {
      const dcY = 20 + (batteryHeight - PILL_HEIGHT) / 2;
      map.set("dc-loads", { x: RIGHT_X, y: dcY });
    }

    // Right: AC loads — align vertically with the first inverter so wire is perfectly straight
    if (acLoadNode) {
      const acY = centerInverterNodes.length > 0
        ? firstInverterY
        : 20 + (batteryHeight - PILL_HEIGHT) / 2;
      map.set("ac-loads", { x: RIGHT_X, y: acY });
    }

    // Pure inverters (if no center inverter/charger)
    inverterNodes.forEach((inv, i) => {
      if (!centerInverterNodes.find((c) => c.id === inv.id)) {
        map.set(inv.id, { x: CENTER_X + BATTERY_WIDTH + 20, y: 20 + batteryHeight + 24 + i * ROW_HEIGHT });
      }
    });

    return map;
  }, [leftRows, combinerNodes, busbarNodes, batteryNode, centerInverterNodes, dcLoadNode, acLoadNode, inverterNodes]);

  const getNodePosition = useCallback(
    (nodeId: string): Point => {
      return positions.get(nodeId) ?? defaultPositions.get(nodeId) ?? { x: 0, y: 0 };
    },
    [positions, defaultPositions]
  );

  // Compute all node sizes
  const nodeSizes = useMemo(() => {
    const map = new Map<string, { width: number; height: number }>();
    const allNodes = [
      ...sourceNodes,
      ...converterNodes,
      ...inverterNodes,
      ...centerInverterNodes,
      ...busbarNodes,
      ...combinerNodes,
      batteryNode,
      acLoadNode,
      dcLoadNode,
    ].filter(Boolean) as TopologyNode[];

    for (const node of allNodes) {
      if (node.type === "battery") {
        map.set(node.id, { width: BATTERY_WIDTH, height: BATTERY_HEIGHT });
      } else {
        map.set(node.id, { width: PILL_WIDTH, height: PILL_HEIGHT });
      }
    }
    return map;
  }, [sourceNodes, converterNodes, inverterNodes, centerInverterNodes, busbarNodes, combinerNodes, batteryNode, acLoadNode, dcLoadNode]);

  // Merged positions: user overrides take priority, defaults for the rest
  const mergedPositions = useMemo(() => {
    const merged = new Map(defaultPositions);
    for (const [id, pos] of positions) {
      merged.set(id, pos);
    }
    return merged;
  }, [defaultPositions, positions]);

  // Wire routes track card movements via merged positions
  const wireRouteConnectionPoints = useCallback(
    (nodeId: string): import("./topology/types").ConnectionPoint[] => {
      const pos = mergedPositions.get(nodeId) ?? { x: 0, y: 0 };
      const size = nodeSizes.get(nodeId);
      if (!size) return [];

      const pts: import("./topology/types").ConnectionPoint[] = [];
      for (const cp of [
        { id: "tl", side: "top" as const, position: 0 },
        { id: "tc", side: "top" as const, position: 0.5 },
        { id: "tr", side: "top" as const, position: 1 },
        { id: "rc", side: "right" as const, position: 0.5 },
        { id: "br", side: "bottom" as const, position: 1 },
        { id: "bc", side: "bottom" as const, position: 0.5 },
        { id: "bl", side: "bottom" as const, position: 0 },
        { id: "lc", side: "left" as const, position: 0.5 },
      ]) {
        let x = pos.x;
        let y = pos.y;
        if (cp.side === "top") { x += cp.position * size.width; }
        else if (cp.side === "bottom") { x += cp.position * size.width; y += size.height; }
        else if (cp.side === "left") { y += cp.position * size.height; }
        else if (cp.side === "right") { x += size.width; y += cp.position * size.height; }
        pts.push({ id: cp.id, side: cp.side, x, y, nodeId });
      }
      return pts;
    },
    [mergedPositions, nodeSizes]
  );

  const wireRoutes = useMemo(() => {
    const routes = buildWireRoutes(model.edges, mergedPositions, nodeSizes, wireRouteConnectionPoints);
    // Apply user wire-overrides: re-route edges where user picked specific connection points
    if (wireOverrides.size === 0) return routes;
    return routes.map((route) => {
      const edgeKey = `${route.edge.from}|${route.edge.to}`;
      const override = wireOverrides.get(edgeKey);
      if (!override) return route;
      
      const fromPts = wireRouteConnectionPoints(route.edge.from);
      const toPts = wireRouteConnectionPoints(route.edge.to);
      const overrideFrom = override.fromPointId ? fromPts.find((p) => p.id === override.fromPointId) : route.fromPoint;
      const overrideTo = override.toPointId ? toPts.find((p) => p.id === override.toPointId) : route.toPoint;
      
      if (overrideFrom && overrideTo && (overrideFrom.id !== route.fromPoint.id || overrideTo.id !== route.toPoint.id)) {
        // Re-route with overridden connection points
        const obstacles: import("./topology/types").Rect[] = [];
        for (const [nid, p] of mergedPositions) {
          const sz = nodeSizes.get(nid);
          if (!sz) continue;
          obstacles.push({ x: p.x - 4, y: p.y - 4, width: sz.width + 8, height: sz.height + 8 });
        }
        const relevantObstacles = obstacles.filter(
          (obs) =>
            !(overrideFrom.x >= obs.x && overrideFrom.x <= obs.x + obs.width && overrideFrom.y >= obs.y && overrideFrom.y <= obs.y + obs.height) &&
            !(overrideTo.x >= obs.x && overrideTo.x <= obs.x + obs.width && overrideTo.y >= obs.y && overrideTo.y <= obs.y + obs.height),
        );
        const points = routeOrthogonal(overrideFrom, overrideTo, relevantObstacles);
        return { ...route, points, fromPoint: overrideFrom, toPoint: overrideTo };
      }
      return route;
    });
  }, [model.edges, mergedPositions, nodeSizes, wireRouteConnectionPoints, wireOverrides]);

  const wireCrossings = useMemo(() => findWireCrossings(wireRoutes), [wireRoutes]);

  const snapTargetConfig = useMemo(() => {
    if (!selectedEndpoint) return null;
    const route = wireRoutes[selectedEndpoint.wireIndex];
    if (!route) return null;
    const otherEnd = selectedEndpoint.end === "from" ? route.toPoint : route.fromPoint;
    const otherNode = findNodeById(otherEnd.nodeId);
    if (!otherNode) return null;
    return {
      otherNodeType: otherNode.type,
      end: selectedEndpoint.end,
    };
  }, [selectedEndpoint, wireRoutes]);

  // During endpoint drag, highlight valid drop targets on cards
  const endpointDragTargetConfig = useMemo(() => {
    if (wireDrag?.type !== "existing") return null;
    const route = wireRoutes[wireDrag.wireIndex];
    if (!route) return null;
    const otherEnd = wireDrag.end === "from" ? route.toPoint : route.fromPoint;
    const otherNode = findNodeById(otherEnd.nodeId);
    if (!otherNode) return null;
    return {
      otherNodeType: otherNode.type,
      end: wireDrag.end,
    };
  }, [wireDrag, wireRoutes]);

  const effectiveSnapConfig = snapTargetConfig ?? endpointDragTargetConfig;

  // Canvas dimensions
  const canvasSize = useMemo(() => {
    let maxX = 0;
    let maxY = 0;
    for (const [id, pos] of defaultPositions) {
      const size = nodeSizes.get(id);
      if (!size) continue;
      maxX = Math.max(maxX, pos.x + size.width);
      maxY = Math.max(maxY, pos.y + size.height);
    }
    // Account for user-dragged positions
    for (const [id, pos] of positions) {
      const size = nodeSizes.get(id);
      if (!size) continue;
      maxX = Math.max(maxX, pos.x + size.width);
      maxY = Math.max(maxY, pos.y + size.height);
    }
    const pad = GRID_SPACING / 2;
    return { width: maxX + pad, height: maxY + pad };
  }, [defaultPositions, positions, nodeSizes]);

  // Clean uniform alignment grid — one standard size only
  const gridLines = useMemo(() => {
    let maxX = 0;
    let maxY = 0;
    for (const [id, pos] of defaultPositions) {
      const size = nodeSizes.get(id);
      if (!size) continue;
      maxX = Math.max(maxX, pos.x + size.width);
      maxY = Math.max(maxY, pos.y + size.height);
    }
    // Account for user-dragged positions
    for (const [id, pos] of positions) {
      const size = nodeSizes.get(id);
      if (!size) continue;
      maxX = Math.max(maxX, pos.x + size.width);
      maxY = Math.max(maxY, pos.y + size.height);
    }
    const xs = new Set<number>();
    const ys = new Set<number>();

    const pad = GRID_SPACING / 2;
    for (let x = 0; x <= maxX + pad; x += GRID_SPACING) xs.add(x);
    for (let y = 0; y <= maxY + pad; y += GRID_SPACING) ys.add(y);

    return {
      xs: Array.from(xs).sort((a, b) => a - b),
      ys: Array.from(ys).sort((a, b) => a - b),
    };
  }, [defaultPositions, positions, nodeSizes]);

  // ── Drag handling (must be after defaultPositions, nodeSizes, gridLines) ──
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const { nodeId, startX, startY, offsetX, offsetY, groupIds } = dragRef.current;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      setPositions((prev) => {
        const next = new Map(prev);
        for (const id of groupIds) {
          const base = defaultPositions.get(id) ?? { x: 0, y: 0 };
          const existing = prev.get(id);
          const baseX = existing?.x ?? base.x;
          const baseY = existing?.y ?? base.y;
          if (id === nodeId) {
            next.set(id, { x: offsetX + dx, y: offsetY + dy });
          } else {
            const myBase = defaultPositions.get(id) ?? { x: 0, y: 0 };
            const leaderBase = defaultPositions.get(nodeId) ?? { x: 0, y: 0 };
            const relX = myBase.x - leaderBase.x;
            const relY = myBase.y - leaderBase.y;
            next.set(id, { x: offsetX + dx + relX, y: offsetY + dy + relY });
          }
        }
        return next;
      });
    };
    const onUp = () => {
      if (!dragRef.current) return;
      const { nodeId, groupIds } = dragRef.current;

      setPositions((prev) => {
        const next = new Map(prev);
        const SNAP_THRESHOLD = 24;

        for (const id of groupIds) {
          const pos = prev.get(id) ?? defaultPositions.get(id) ?? { x: 0, y: 0 };
          const size = nodeSizes.get(id);
          if (!size) continue;

          const cx = pos.x + size.width / 2;
          const cy = pos.y + size.height / 2;
          const right = pos.x + size.width;
          const bottom = pos.y + size.height;

          let snapX: number | null = null;
          let snapY: number | null = null;
          let bestDx = SNAP_THRESHOLD;
          let bestDy = SNAP_THRESHOLD;

          for (const gx of gridLines.xs) {
            const dLeft = Math.abs(pos.x - gx);
            const dRight = Math.abs(right - gx);
            const dCenter = Math.abs(cx - gx);
            if (dLeft < bestDx) { bestDx = dLeft; snapX = gx; }
            if (dRight < bestDx) { bestDx = dRight; snapX = gx - size.width; }
            if (dCenter < bestDx) { bestDx = dCenter; snapX = gx - size.width / 2; }
          }

          for (const gy of gridLines.ys) {
            const dTop = Math.abs(pos.y - gy);
            const dBottom = Math.abs(bottom - gy);
            const dCenter = Math.abs(cy - gy);
            if (dTop < bestDy) { bestDy = dTop; snapY = gy; }
            if (dBottom < bestDy) { bestDy = dBottom; snapY = gy - size.height; }
            if (dCenter < bestDy) { bestDy = dCenter; snapY = gy - size.height / 2; }
          }

          const newX = snapX !== null ? Math.round(snapX) : pos.x;
          const newY = snapY !== null ? Math.round(snapY) : pos.y;

          if (id !== nodeId && groupIds.length > 1) {
            const leaderPos = next.get(nodeId) ?? prev.get(nodeId) ?? defaultPositions.get(nodeId) ?? { x: 0, y: 0 };
            const leaderBase = defaultPositions.get(nodeId) ?? { x: 0, y: 0 };
            const myBase = defaultPositions.get(id) ?? { x: 0, y: 0 };
            const relX = myBase.x - leaderBase.x;
            const relY = myBase.y - leaderBase.y;
            next.set(id, { x: leaderPos.x + relX, y: leaderPos.y + relY });
          } else {
            next.set(id, { x: newX, y: newY });
          }
        }
        return next;
      });

      dragRef.current = null;
      setAnyDragging(false);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [defaultPositions, nodeSizes, gridLines]);

  // ── Live data overlay ──────────────────────────────────────────────
  const liveOverlay = useMemo(() => {
    const lr = _liveReading;
    if (!lr) return null;

    const deviceMetricMap = new Map<string, Record<string, unknown>>();
    for (const dm of deviceMetrics) {
      deviceMetricMap.set(dm.deviceId, dm.metrics);
      const mappedNodeId = model.monitoringDeviceToNodeId.get(dm.deviceId);
      if (mappedNodeId && mappedNodeId !== dm.deviceId) {
        const existing = deviceMetricMap.get(mappedNodeId) ?? {};
        deviceMetricMap.set(mappedNodeId, { ...existing, ...dm.metrics });
      }
    }

    return {
      getValue: (node: TopologyNode): string | null => {
        if (deviceMetricMap.has(node.id)) {
          const dm = deviceMetricMap.get(node.id)!;
          if (node.type === "converter_mppt" || node.type === "converter_all_in_one" || node.type === "converter_dual") {
            const solarA = dm.solarChargingAmps ?? dm.solarCurrent ?? dm.pvCurrent ?? dm.solarAmps ?? null;
            if (solarA != null) {
              let a = parseFloat(String(solarA));
              if (a > 1000) a = a / 1000;
              else if (a > 100) a = a / 100;
              if (a > 0) return `${a.toFixed(2)}A`;
            }
            const rawAuxAmps = dm.auxiliaryBatteryChargingAmps != null ? parseFloat(String(dm.auxiliaryBatteryChargingAmps)) : null;
            if (rawAuxAmps != null) {
              const amps = rawAuxAmps > 100 ? rawAuxAmps / 100 : rawAuxAmps;
              if (amps > 0) return `${amps.toFixed(2)}A`;
            }
            return null;
          }
          if (node.type === "converter_dcdc") {
            const rawAuxAmps = dm.auxiliaryBatteryChargingAmps != null ? parseFloat(String(dm.auxiliaryBatteryChargingAmps)) : null;
            if (rawAuxAmps != null) {
              const amps = rawAuxAmps > 100 ? rawAuxAmps / 100 : rawAuxAmps;
              if (amps > 0) return `${amps.toFixed(2)}A`;
            }
            return null;
          }
          if (node.type === "inverter" || node.type === "inverter_charger") {
            const invDevice = deviceMetrics.find((d) => {
              const mappedId = model.monitoringDeviceToNodeId.get(d.deviceId);
              return mappedId === node.id || d.deviceId === node.id;
            }) ?? deviceMetrics.find((d) => (d.category ?? "").toLowerCase().includes("inverter"));
            if (invDevice) return invDevice.online ? "Online" : "Offline";
            return node.active ? "Online" : "Offline";
          }
        }

        if (node.type === "inverter" || node.type === "inverter_charger") {
          const invDevice = deviceMetrics.find((d) => {
            const mappedId = model.monitoringDeviceToNodeId.get(d.deviceId);
            return mappedId === node.id || d.deviceId === node.id;
          }) ?? deviceMetrics.find((d) => (d.category ?? "").toLowerCase().includes("inverter"));
          if (invDevice) return invDevice.online ? "Online" : "Offline";
          return node.active ? "Online" : "Offline";
        }

        if (node.type === "source_solar") {
          if (node.value && node.value.endsWith("W") && node.active && node.producing) return node.value;
          if (lr.solar_charge_w != null && lr.solar_charge_w > 0 && !node.feedsConverterId) {
            return `${Math.round(lr.solar_charge_w)}W`;
          }
          return null;
        }

        if (node.type === "battery" && lr.battery_power_w != null) {
          return `${Math.round(lr.battery_power_w)}W`;
        }
        if (node.type === "dc_loads") {
          let totalChargerAmps = 0;
          for (const dm of deviceMetrics) {
            const cat = (dm.category ?? "").toLowerCase();
            const m = dm.metrics ?? {};
            if (cat.includes("controller") || cat.includes("mppt")) {
              let rawAmps = Number(m.solarAmps ?? m.solarChargingAmps ?? m.chargeAmps ?? 0);
              if (rawAmps > 1000) rawAmps = rawAmps / 1000;
              if (rawAmps > 0) totalChargerAmps += rawAmps;
            } else if (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc") || cat.includes("charger")) {
              let rawAmps = Number(m.auxiliaryBatteryChargingAmps ?? m.auxChargeAmps ?? m.dcDcChargeAmps ?? 0);
              if (rawAmps > 100) rawAmps = rawAmps / 1000;
              if (rawAmps > 0) totalChargerAmps += rawAmps;
            }
          }
          const batteryCurrent = lr.battery_current ?? 0;
          const dcLoadAmps = totalChargerAmps - batteryCurrent;
          if (dcLoadAmps > 0.05) return `${dcLoadAmps.toFixed(1)}A`;
          return "0A";
        }
        if (node.type === "ac_loads") {
          const invDevice = deviceMetrics.find((d) => (d.category ?? "").toLowerCase().includes("inverter"));
          if (invDevice && invDevice.online) {
            const invLoadW = invDevice.metrics?.loadWatts ?? invDevice.metrics?.loadwatts ?? invDevice.metrics?.loadPower ?? null;
            const acW = lr.ac_load_w ?? 0;
            const displayW = invLoadW != null ? Math.round(parseFloat(String(invLoadW))) : Math.round(acW);
            return displayW > 0 ? `${displayW}W` : "Online";
          }
          return lr.ac_load_w != null && lr.ac_load_w > 0 ? `${Math.round(lr.ac_load_w)}W` : null;
        }
        if (node.type === "converter_dcdc" && lr.aux_charge_w != null && lr.aux_charge_w > 0) {
          return `${Math.round(lr.aux_charge_w)}W`;
        }
        if (node.type === "converter_mppt" && lr.solar_charge_amps != null && lr.solar_charge_amps > 0) {
          return `${lr.solar_charge_amps.toFixed(1)}A`;
        }
        if (node.type === "converter_dual") {
          const totalBatteryA = (lr.solar_charge_amps ?? 0) + (lr.aux_charge_amps ?? 0);
          if (totalBatteryA > 0) return `${totalBatteryA.toFixed(1)}A`;
          const dualMetrics = deviceMetricMap.get(node.id);
          if (dualMetrics) {
            const rawAuxAmps = dualMetrics.auxiliaryBatteryChargingAmps != null ? parseFloat(String(dualMetrics.auxiliaryBatteryChargingAmps)) : null;
            if (rawAuxAmps != null && rawAuxAmps > 0) {
              const amps = rawAuxAmps > 100 ? rawAuxAmps / 100 : rawAuxAmps;
              return `${amps.toFixed(2)}A`;
            }
          }
          return null;
        }
        if (node.type === "source_alternator") {
          const dcdcDevice = deviceMetrics.find((d) => {
            const cat = (d.category ?? "").toLowerCase();
            const name = (d.name ?? "").toLowerCase();
            return cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc") ||
              cat.includes("charger") ||
              name.includes("dcc50") || name.includes("dc-dc") || name.includes("rbc50");
          });
          if (dcdcDevice) {
            let rawAmps = Number(dcdcDevice.metrics?.starterBatteryAmps ?? dcdcDevice.metrics?.starterAmps ?? dcdcDevice.metrics?.startBatteryAmps ?? 0);
            if (rawAmps > 1000) rawAmps = rawAmps / 1000;
            return `${rawAmps.toFixed(1)}A`;
          }
          return null;
        }
        return null;
      },
      getSublabel: (node: TopologyNode): string | null => {
        if (node.type === "battery") {
          if (lr.battery_current != null && lr.battery_current !== 0) {
            const dir = lr.battery_current > 0 ? "Charging" : "Draining";
            return `${dir} · ${Math.abs(lr.battery_current).toFixed(1)}A`;
          }
          return null;
        }
        if (node.type === "dc_loads") {
          const batteryCurrent = lr.battery_current ?? 0;
          let totalChargerAmps = 0;
          for (const dm of deviceMetrics) {
            const cat = (dm.category ?? "").toLowerCase();
            const m = dm.metrics ?? {};
            if (cat.includes("controller") || cat.includes("mppt")) {
              let rawAmps = Number(m.solarAmps ?? m.solarChargingAmps ?? m.chargeAmps ?? 0);
              if (rawAmps > 1000) rawAmps = rawAmps / 1000;
              if (rawAmps > 0) totalChargerAmps += rawAmps;
            } else if (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc") || cat.includes("charger")) {
              let rawAmps = Number(m.auxiliaryBatteryChargingAmps ?? m.auxChargeAmps ?? m.dcDcChargeAmps ?? 0);
              if (rawAmps > 100) rawAmps = rawAmps / 1000;
              if (rawAmps > 0) totalChargerAmps += rawAmps;
            }
          }
          const dcLoadAmps = totalChargerAmps - batteryCurrent;
          if (dcLoadAmps > 0.05) return `live · ${dcLoadAmps.toFixed(1)}A`;
          return null;
        }
        if (node.type === "ac_loads") {
          const invDevice = deviceMetrics.find((d) => (d.category ?? "").toLowerCase().includes("inverter"));
          if (invDevice && invDevice.online) {
            const invLoadW = invDevice.metrics?.loadWatts ?? invDevice.metrics?.loadwatts ?? invDevice.metrics?.loadPower ?? null;
            const acW = lr.ac_load_w ?? 0;
            const displayW = invLoadW != null ? Math.round(parseFloat(String(invLoadW))) : Math.round(acW);
            return displayW > 0 ? "live via inverter" : "Connected · live";
          }
          if (lr.ac_load_w != null && lr.ac_load_w > 0) return "live via inverter";
          return null;
        }
        if (node.type === "source_solar" || node.type === "converter_mppt" || node.type === "converter_dual" || node.type === "converter_all_in_one" || node.type === "converter_dcdc") {
          return null;
        }
        if (node.type === "source_alternator") {
          const dcdcDevice = deviceMetrics.find((d) => {
            const cat = (d.category ?? "").toLowerCase();
            const name = (d.name ?? "").toLowerCase();
            return cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("dc dc") ||
              cat.includes("charger") ||
              name.includes("dcc50") || name.includes("dc-dc") || name.includes("rbc50");
          });
          if (dcdcDevice) {
            const rawAmps = Number(dcdcDevice.metrics?.starterBatteryAmps ?? dcdcDevice.metrics?.starterAmps ?? dcdcDevice.metrics?.startBatteryAmps ?? 0);
            if (rawAmps > 0) return "charging · live";
            return "engine off · live";
          }
          return null;
        }
        if (node.type === "inverter" || node.type === "inverter_charger") {
          const invDevice = deviceMetrics.find((d) => {
            const mappedId = model.monitoringDeviceToNodeId.get(d.deviceId);
            return mappedId === node.id || d.deviceId === node.id;
          }) ?? deviceMetrics.find((d) => (d.category ?? "").toLowerCase().includes("inverter"));
          if (invDevice && !invDevice.online) return "Not running";
          if (node.mode === "charger") return "AC → DC charging";
          if (node.mode === "inverter") return "DC → AC inverting";
          if (node.mode === "passthrough") return "AC passthrough";
          if (node.mode === "standby") return "Standby";
          return "Connected";
        }
        return null;
      },
    };
  }, [_liveReading, model.monitoringDeviceToNodeId, deviceMetrics]);

  function liveProps(n: TopologyNode) {
    return {
      liveValue: liveOverlay?.getValue(n) ?? undefined,
      liveSublabel: liveOverlay?.getSublabel(n) ?? undefined,
    };
  }

  // ── Wire drag handlers ──
  const handleWireDragStart = useCallback((nodeId: string, pointId: string, e: React.MouseEvent) => {
    // Don't start a new wire if we're in endpoint drag or snap mode
    if (wireDrag || effectiveSnapConfig) return;
    e.preventDefault();
    e.stopPropagation();
    setWireDrag({
      type: "new",
      fromNodeId: nodeId,
      fromPointId: pointId,
      mouseX: e.clientX,
      mouseY: e.clientY,
    });
  }, [wireDrag, effectiveSnapConfig]);

  // Wire body click → select wire
  const handleWireSelect = useCallback((wireIndex: number) => {
    setSelectedWireIndex((prev) => (prev === wireIndex ? null : wireIndex));
    setSelectedEndpoint(null);
  }, []);

  // Wire endpoint click → select endpoint for snap targeting
  const handleEndpointSelect = useCallback((wireIndex: number, end: "from" | "to") => {
    setSelectedEndpoint((prev) => {
      if (prev?.wireIndex === wireIndex && prev.end === end) return null;
      return { wireIndex, end };
    });
  }, []);

  // Connection point click on card while an endpoint is selected → snap
  const handleConnectionPointClick = useCallback((nodeId: string, pointId: string) => {
    if (!selectedEndpoint) return;
    const route = wireRoutes[selectedEndpoint.wireIndex];
    if (!route) return;

    const allPts = wireRouteConnectionPoints(nodeId);
    const clickedPt = allPts.find((p) => p.id === pointId);
    if (!clickedPt) return;

    const otherEnd = selectedEndpoint.end === "from" ? route.toPoint : route.fromPoint;
    const otherNode = findNodeById(otherEnd.nodeId);
    const snappedNode = findNodeById(nodeId);
    if (!snappedNode || !otherNode) return;

    const valid = selectedEndpoint.end === "from"
      ? canConnect(snappedNode.type, otherNode.type)
      : canConnect(otherNode.type, snappedNode.type);

    if (!valid) return;

    const edgeKey = `${route.edge.from}|${route.edge.to}`;
    setWireOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(edgeKey) ?? { edgeKey };
      if (selectedEndpoint.end === "from") {
        existing.fromPointId = pointId;
      } else {
        existing.toPointId = pointId;
      }
      next.set(edgeKey, { ...existing });
      return next;
    });

    setSelectedEndpoint(null);
    setSelectedWireIndex(null);
  }, [selectedEndpoint, wireRoutes, wireRouteConnectionPoints]);

  // Wire endpoint drag start (from existing wire routes in the wire layer)
  const handleWireEndpointDragStart = useCallback((wireIndex: number, edgeKey: string, end: "from" | "to", e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setWireDrag({
      type: "existing",
      wireIndex,
      edgeKey,
      end,
      mouseX: e.clientX,
      mouseY: e.clientY,
    });
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!wireDrag) return;
      setWireDrag((prev) =>
        prev
          ? { ...prev, mouseX: e.clientX, mouseY: e.clientY }
          : null
      );
    };
    const onUp = () => {
      if (!wireDrag) return;

      if (wireDrag.type === "existing") {
        // Snap wire endpoint to nearest connection point on the canvas
        const canvas = canvasRef.current;
        let canvasScrollLeft = 0;
        let canvasScrollTop = 0;
        let canvasRectLeft = 0;
        let canvasRectTop = 0;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          canvasRectLeft = rect.left;
          canvasRectTop = rect.top;
          canvasScrollLeft = canvas.scrollLeft;
          canvasScrollTop = canvas.scrollTop;
        }
        const mouseCanvasX = wireDrag.mouseX - canvasRectLeft + canvasScrollLeft;
        const mouseCanvasY = wireDrag.mouseY - canvasRectTop + canvasScrollTop;

        // Collect all connection points from all nodes using current positions
        const allPoints: import("./topology/types").ConnectionPoint[] = [];
        for (const [id] of mergedPositions) {
          allPoints.push(...wireRouteConnectionPoints(id));
        }

        const snapped = snapToConnectionPoint(mouseCanvasX, mouseCanvasY, allPoints, SNAP_DISTANCE * 2);
        if (snapped) {
          const route = wireRoutes[wireDrag.wireIndex];
          if (route) {
            // Validate connection: can't connect incompatible types
            const otherEnd = wireDrag.end === "from" ? route.toPoint : route.fromPoint;
            const otherNode = findNodeById(otherEnd.nodeId);
            const snappedNode = findNodeById(snapped.nodeId);
            if (snappedNode && otherNode) {
              const valid = wireDrag.end === "from"
                ? canConnect(snappedNode.type, otherNode.type)
                : canConnect(otherNode.type, snappedNode.type);
              if (valid) {
                setWireOverrides((prev) => {
                  const next = new Map(prev);
                  const existing = next.get(wireDrag.edgeKey) ?? { edgeKey: wireDrag.edgeKey };
                  if (wireDrag.end === "from") {
                    existing.fromPointId = snapped.id;
                  } else {
                    existing.toPointId = snapped.id;
                  }
                  next.set(wireDrag.edgeKey, { ...existing });
                  return next;
                });
              }
            }
          }
        }
      }

      setWireDrag(null);
      setHoveredWireTarget(null);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [wireDrag, mergedPositions, wireRouteConnectionPoints, wireRoutes]);

  const wireDragSourceType = wireDrag?.type === "new"
    ? (findNodeById(wireDrag.fromNodeId)?.type ?? null)
    : null;

  function findNodeById(id: string): TopologyNode | undefined {
    const allNodes = [
      ...sourceNodes,
      ...converterNodes,
      ...inverterNodes,
      ...centerInverterNodes,
      ...busbarNodes,
      ...combinerNodes,
      batteryNode,
      acLoadNode,
      dcLoadNode,
    ].filter(Boolean) as TopologyNode[];
    return allNodes.find((n) => n.id === id);
  }

  // Collect all nodes to render
  const allRenderNodes = useMemo(() => {
    const list: TopologyNode[] = [];
    const seen = new Set<string>();
    const add = (n: TopologyNode | null) => {
      if (!n || seen.has(n.id)) return;
      seen.add(n.id);
      list.push(n);
    };
    for (const row of leftRows) {
      add(row.source);
      add(row.converter);
    }
    for (const n of combinerNodes) add(n);
    for (const n of busbarNodes) add(n);
    add(batteryNode);
    for (const n of centerInverterNodes) add(n);
    for (const n of inverterNodes) {
      if (!centerInverterNodes.find((c) => c.id === n.id)) add(n);
    }
    add(dcLoadNode);
    add(acLoadNode);
    return list;
  }, [leftRows, combinerNodes, busbarNodes, batteryNode, centerInverterNodes, inverterNodes, dcLoadNode, acLoadNode]);

  return (
    <div className="relative overflow-hidden mb-5">
      <style>{`
        @keyframes flowDash {
          to { stroke-dashoffset: -24; }
        }
        .flow-wire {
          stroke-dasharray: 0.1 24;
          stroke-dashoffset: 0;
          animation: flowDash 1.6s linear infinite;
        }
        .flow-wire-fast {
          stroke-dasharray: 0.1 24;
          stroke-dashoffset: 0;
          animation: flowDash 0.7s linear infinite;
        }
      `}</style>
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
      >
        {/* Header */}
        <div
          className="px-5 py-3 border-b flex items-center justify-between"
          style={{ borderColor: "var(--color-border-light)" }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg"
              style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
            >
              <i className="ri-share-circle-line text-sm" style={{ color: "var(--color-build)" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--dash-text)" }}>Energy Flow</p>
              <p className="text-[10px]" style={{ color: "var(--dash-muted)" }}>
                {model.statusLabel}
                {model.dataSource === "live_monitoring" && (
                  <span
                    className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}
                  >
                    <span className="w-1 h-1 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                    Live
                  </span>
                )}
                {isVan && (
                  <span className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                    <i className="ri-car-line text-[8px]" />
                    Van
                  </span>
                )}
              </p>
            </div>
          </div>

          {onToggleStandby && (
            <div className="flex-1 flex items-center justify-center">
              {standbyActive ? (
                <div className="flex items-center gap-2">
                  <i className="ri-pause-circle-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                  <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: "var(--color-warning)" }}>Standby ON</span>
                  <span className="text-[9px] whitespace-nowrap" style={{ color: "var(--color-warning)", opacity: 0.7 }}>
                    {standbyLoadNames && standbyLoadNames.length > 0
                      ? `${standbyLoadNames.slice(0, 2).join(" + ")}${standbyLoadNames.length > 2 ? ` +${standbyLoadNames.length - 2}` : ""} · ${(standbyDailyWh ?? 0).toLocaleString()}Wh/day`
                      : `${(standbyDailyWh ?? 0).toLocaleString()}Wh/day`}
                    {standbyInverterOff && " · inv off"}
                  </span>
                  {onConfigureStandby && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onConfigureStandby(); }}
                      className="px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
                    >
                      Configure
                    </button>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggleStandby(); }}
                    className="px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border-light)" }}
                  >
                    Exit
                  </button>
                </div>
              ) : (
                <button
                  onClick={(e) => { e.stopPropagation(); onToggleStandby(); }}
                  className="flex items-center gap-1 px-3 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border-light)" }}
                >
                  <i className="ri-pause-circle-line" />
                  Standby OFF
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            {refresh && (
              <button
                onClick={(e) => { e.stopPropagation(); refresh(); }}
                className="flex items-center gap-1 px-2 py-1 rounded text-[9px] font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}
                title="Refresh monitoring data"
              >
                <i className="ri-refresh-line text-[9px]" />
                Refresh
              </button>
            )}
          </div>
        </div>

        {/* Diagram body */}
        <div className="px-4 md:px-6 py-3">
          {isPreview ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <i className="ri-share-circle-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>System preview</p>
                <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>Build your rig to see the energy flow</p>
              </div>
            </div>
          ) : (
            <>
              {/* Desktop: Interactive canvas */}
              <div className="hidden md:block relative overflow-auto" style={{ minHeight: 300 }}>
                <div
                  ref={canvasRef}
                  className="relative"
                  onClick={() => { setSelectedWireIndex(null); setSelectedEndpoint(null); }}
                  style={{ width: canvasSize.width, height: canvasSize.height }}
                >
                  {/* Wire layer */}
                  <TopologyWireLayer
                    routes={wireRoutes}
                    crossings={wireCrossings}
                    canvasWidth={canvasSize.width}
                    canvasHeight={canvasSize.height}
                    selectedWireIndex={selectedWireIndex}
                    onWireSelect={handleWireSelect}
                    batteryCurrent={effectiveBatteryCurrent}
                  />

                  {/* Alignment gridlines — visible only while dragging */}
                  {anyDragging && (
                    <svg
                      className="absolute inset-0 pointer-events-none"
                      style={{ zIndex: 2, width: canvasSize.width, height: canvasSize.height }}
                    >
                      {gridLines.xs.map((x) => (
                        <line
                          key={`gx-${x}`}
                          x1={x}
                          y1={0}
                          x2={x}
                          y2={canvasSize.height}
                          stroke="var(--color-ink-muted)"
                          strokeWidth={1}
                          strokeDasharray="6,6"
                          opacity={0.5}
                        />
                      ))}
                      {gridLines.ys.map((y) => (
                        <line
                          key={`gy-${y}`}
                          x1={0}
                          y1={y}
                          x2={canvasSize.width}
                          y2={y}
                          stroke="var(--color-ink-muted)"
                          strokeWidth={1}
                          strokeDasharray="6,6"
                          opacity={0.5}
                        />
                      ))}
                    </svg>
                  )}

                  {/* Nodes */}
                  {allRenderNodes.map((node) => {
                    const pos = getNodePosition(node.id);
                    const isDragging = dragRef.current?.nodeId === node.id;
                    const isGroupDragging = false;

                    if (node.type === "battery" && batteryNode) {
                      return (
                        <BatteryNodeCard
                          key={node.id}
                          node={batteryNode}
                          position={pos}
                          onToggle={handleToggle}
                          disabled={disabled}
                          {...liveProps(batteryNode)}
                          deviceMetrics={deviceMetrics}
                          batteryCapacityAh={batteryCapacityAh}
                          batteryVoltage={_liveReading?.battery_voltage ?? null}
                          batteryCurrent={effectiveBatteryCurrent}
                          onDragStart={handleNodeDragStart}
                          isDragging={isDragging}
                          isGroupDragging={isGroupDragging}
                          wireDragSourceType={wireDragSourceType}
                          onWireDragStart={handleWireDragStart}
                          onWireHoverPoint={(nId) => setHoveredWireTarget(nId)}
                          hoveredWireTarget={hoveredWireTarget}
                          snapTargetConfig={effectiveSnapConfig}
                          onConnectionPointClick={handleConnectionPointClick}
                        />
                      );
                    }

                    return (
                      <TopologyNodeCard
                        key={node.id}
                        node={node}
                        position={pos}
                        onToggle={handleToggle}
                        disabled={disabled}
                        {...liveProps(node)}
                        onDragStart={handleNodeDragStart}
                        isDragging={isDragging}
                        isGroupDragging={isGroupDragging}
                        wireDragSourceType={wireDragSourceType}
                        onWireDragStart={handleWireDragStart}
                        onWireHoverPoint={(nId) => setHoveredWireTarget(nId)}
                        hoveredWireTarget={hoveredWireTarget}
                        snapTargetConfig={effectiveSnapConfig}
                        onConnectionPointClick={handleConnectionPointClick}
                      />
                    );
                  })}

                  {/* Endpoint drag overlay — sits above all node cards */}
                  {selectedWireIndex != null && (
                    <svg
                      className="absolute inset-0"
                      style={{ zIndex: 60, pointerEvents: "none", width: canvasSize.width, height: canvasSize.height }}
                    >
                      {wireRoutes.map((route, idx) => {
                        if (selectedWireIndex !== idx) return null;
                        const isDraggingExisting = wireDrag?.type === "existing" && wireDrag.wireIndex === idx;
                        const dragEnd = isDraggingExisting ? (wireDrag as { end: "from" | "to" }).end : null;
                        const fromPt = route.fromPoint;
                        const toPt = route.toPoint;

                        let mouseCanvasX = 0;
                        let mouseCanvasY = 0;
                        if (isDraggingExisting && canvasRef.current) {
                          const rect = canvasRef.current.getBoundingClientRect();
                          mouseCanvasX = wireDrag!.mouseX - rect.left + canvasRef.current.scrollLeft;
                          mouseCanvasY = wireDrag!.mouseY - rect.top + canvasRef.current.scrollTop;
                        }

                        return (
                          <g key={`endpoint-overlay-${idx}`}>
                            {dragEnd !== "from" && (
                              <>
                                <circle
                                  cx={fromPt.x}
                                  cy={fromPt.y}
                                  r={14}
                                  fill="transparent"
                                  style={{ cursor: "grab", pointerEvents: "auto" }}
                                  onMouseDown={(e) => handleWireEndpointDragStart(idx, `${route.edge.from}|${route.edge.to}`, "from", e as unknown as React.MouseEvent)}
                                  onClick={(e) => { e.stopPropagation(); handleEndpointSelect(idx, "from"); }}
                                />
                                <circle cx={fromPt.x} cy={fromPt.y} r={6} fill={route.edge.color} opacity={0.95} style={{ pointerEvents: "none" }} />
                                <circle cx={fromPt.x} cy={fromPt.y} r={11} fill="none" stroke={route.edge.color} strokeWidth={2} opacity={0.5} style={{ pointerEvents: "none" }}>
                                  <animate attributeName="r" values="9;14;9" dur="1.2s" repeatCount="indefinite" />
                                </circle>
                              </>
                            )}
                            {dragEnd !== "to" && (
                              <>
                                <circle
                                  cx={toPt.x}
                                  cy={toPt.y}
                                  r={14}
                                  fill="transparent"
                                  style={{ cursor: "grab", pointerEvents: "auto" }}
                                  onMouseDown={(e) => handleWireEndpointDragStart(idx, `${route.edge.from}|${route.edge.to}`, "to", e as unknown as React.MouseEvent)}
                                  onClick={(e) => { e.stopPropagation(); handleEndpointSelect(idx, "to"); }}
                                />
                                <circle cx={toPt.x} cy={toPt.y} r={6} fill={route.edge.color} opacity={0.95} style={{ pointerEvents: "none" }} />
                                <circle cx={toPt.x} cy={toPt.y} r={11} fill="none" stroke={route.edge.color} strokeWidth={2} opacity={0.5} style={{ pointerEvents: "none" }}>
                                  <animate attributeName="r" values="9;14;9" dur="1.2s" repeatCount="indefinite" />
                                </circle>
                              </>
                            )}
                            {isDraggingExisting && (
                              <line
                                x1={dragEnd === "from" ? toPt.x : fromPt.x}
                                y1={dragEnd === "from" ? toPt.y : fromPt.y}
                                x2={mouseCanvasX}
                                y2={mouseCanvasY}
                                stroke={route.edge.color}
                                strokeWidth={2.5}
                                strokeDasharray="6,4"
                                opacity={0.6}
                                style={{ pointerEvents: "none" }}
                              />
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>

              {/* Mobile: Simplified vertical stack with battery */}
              <div className="flex md:hidden flex-col items-center gap-4 overflow-x-auto pb-2">
                {/* Battery gauge - in a relative container for absolute positioning */}
                {batteryNode && (
                  <div className="relative" style={{ width: 230, height: BATTERY_HEIGHT }}>
                    <BatteryNodeCard
                      node={batteryNode}
                      position={{ x: 0, y: 0 }}
                      onToggle={handleToggle}
                      disabled={disabled}
                      {...liveProps(batteryNode)}
                      deviceMetrics={deviceMetrics}
                      batteryCapacityAh={batteryCapacityAh}
                      batteryVoltage={_liveReading?.battery_voltage ?? null}
                      batteryCurrent={effectiveBatteryCurrent}
                    />
                  </div>
                )}

                {/* Source nodes */}
                <div className="flex flex-wrap justify-center gap-3">
                  {sourceNodes.map((node) => (
                    <div key={node.id} className="flex-shrink-0">
                      <div
                        className="px-3 py-2 rounded-lg border text-center"
                        style={{
                          background: "var(--color-card)",
                          borderColor: node.active ? "color-mix(in srgb, var(--color-warning) 30%, transparent)" : "var(--color-border-light)",
                          minWidth: 100,
                        }}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <i className={`${node.icon} text-[10px]`} style={{ color: node.active ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{node.label}</span>
                        </div>
                        <div className="text-sm font-extrabold mt-1" style={{ color: node.active && node.producing ? "var(--color-warning)" : "var(--color-ink-faint)" }}>
                          {liveOverlay?.getValue(node) ?? node.value}
                        </div>
                      </div>
                    </div>
                  ))}
                  {sourceNodes.length === 0 && (
                    <div className="text-[10px] py-2" style={{ color: "var(--color-ink-faint)" }}>No power sources configured</div>
                  )}
                </div>

                {/* Converter nodes */}
                <div className="flex flex-wrap justify-center gap-3">
                  {converterNodes.map((node) => (
                    <div key={node.id} className="flex-shrink-0">
                      <div
                        className="px-3 py-2 rounded-lg border text-center"
                        style={{
                          background: "var(--color-card)",
                          borderColor: node.active ? "color-mix(in srgb, var(--color-success) 30%, transparent)" : "var(--color-border-light)",
                          minWidth: 100,
                        }}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <i className={`${node.icon} text-[10px]`} style={{ color: node.active ? "var(--color-success)" : "var(--color-ink-faint)" }} />
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{node.label}</span>
                        </div>
                        <div className="text-sm font-extrabold mt-1" style={{ color: node.active && node.producing ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                          {liveOverlay?.getValue(node) ?? node.value}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Inverter + Loads */}
                <div className="flex flex-wrap justify-center gap-3">
                  {centerInverterNodes.map((node) => (
                    <div key={node.id} className="flex-shrink-0">
                      <div
                        className="px-3 py-2 rounded-lg border text-center"
                        style={{
                          background: "var(--color-card)",
                          borderColor: "color-mix(in srgb, var(--color-accent) 30%, transparent)",
                          minWidth: 100,
                        }}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <i className={`${node.icon} text-[10px]`} style={{ color: "var(--color-accent)" }} />
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{node.label}</span>
                        </div>
                        <div className="text-sm font-extrabold mt-1" style={{ color: "var(--color-accent)" }}>
                          {liveOverlay?.getValue(node) ?? node.value}
                        </div>
                      </div>
                    </div>
                  ))}
                  {acLoadNode && (
                    <div className="flex-shrink-0">
                      <div
                        className="px-3 py-2 rounded-lg border text-center"
                        style={{ background: "var(--color-card)", borderColor: "color-mix(in srgb, var(--color-secondary) 30%, transparent)", minWidth: 100 }}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <i className={`${acLoadNode.icon} text-[10px]`} style={{ color: "var(--color-secondary)" }} />
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{acLoadNode.label}</span>
                        </div>
                        <div className="text-sm font-extrabold mt-1" style={{ color: "var(--color-secondary)" }}>
                          {liveOverlay?.getValue(acLoadNode) ?? acLoadNode.value}
                        </div>
                      </div>
                    </div>
                  )}
                  {dcLoadNode && (
                    <div className="flex-shrink-0">
                      <div
                        className="px-3 py-2 rounded-lg border text-center"
                        style={{ background: "var(--color-card)", borderColor: "color-mix(in srgb, var(--color-cool) 30%, transparent)", minWidth: 100 }}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <i className={`${dcLoadNode.icon} text-[10px]`} style={{ color: "var(--color-cool)" }} />
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{dcLoadNode.label}</span>
                        </div>
                        <div className="text-sm font-extrabold mt-1" style={{ color: "var(--color-cool)" }}>
                          {liveOverlay?.getValue(dcLoadNode) ?? dcLoadNode.value}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {leftRows.length === 0 && sourceNodes.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      Desktop view has full interactive diagram
                    </p>
                  </div>
                )}
              </div>

              {/* Orphaned nodes warning */}
              {model.orphanedNodes.length > 0 && (
                <div className="mt-4 flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                      {model.orphanedNodes.length === 1
                        ? `${model.orphanedNodes[0].label} panel has no MPPT controller linked`
                        : `${model.orphanedNodes.length} panels have no MPPT controllers linked`}
                    </p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Energy flow diagram may be incomplete</p>
                  </div>
                  <button
                    onClick={() => navigate(`/rigs/${rig?.id ?? ""}?tab=components`)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                    style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 30%, transparent)" }}
                  >
                    <i className="ri-link text-[9px]" />
                    Fix in Components
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}