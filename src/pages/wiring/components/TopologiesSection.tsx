/**
 * TopologiesSection — Umbrella containing system, battery, and solar topology cards.
 * Now lives inside the Cable Sizing tab.
 */

import { useState, useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { SystemTopologyCard, TopologySelectorModal } from "@/pages/wiring/components/SystemTopologyCard";
import BatteryTopologyCard, { BatteryParallelSelectorModal } from "@/pages/wiring/components/BatteryTopologyCard";
import SolarTopologyCard, { SolarConnectionSelectorModal } from "@/pages/wiring/components/SolarTopologyCard";
import type { TopologyClass } from "@/lib/topologyModel";

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  batteryParallelMethod: "busbar" | "daisy_chain";
  onBatteryParallelMethodChange: (val: "busbar" | "daisy_chain") => void;
  perArrayConnectionMethod?: Record<string, "y_connectors" | "mc4_inline_fuse" | "combiner_box">;
  onPerArrayConnectionMethodChange?: (arrayId: string, method: "y_connectors" | "mc4_inline_fuse" | "combiner_box") => void;
  selectedTopologyClass?: TopologyClass;
  onTopologyClassChange?: (t: TopologyClass) => void;
}

export default function TopologiesSection({
  inventory,
  systemVoltage,
  batteryParallelMethod,
  onBatteryParallelMethodChange,
  perArrayConnectionMethod,
  onPerArrayConnectionMethodChange,
  selectedTopologyClass,
  onTopologyClassChange,
}: Props) {
  const [showTopologyModal, setShowTopologyModal] = useState(false);
  const [localTopologyClass, setLocalTopologyClass] = useState<TopologyClass | undefined>(undefined);
  const [showBatteryModal, setShowBatteryModal] = useState(false);
  const [showSolarModal, setShowSolarModal] = useState(false);

  const effectiveTopology = selectedTopologyClass ?? localTopologyClass;

  // Determine if each card has a configurable choice to show the Change button
  const batteryHasParallel = useMemo(() => {
    const batteries = inventory.batteries ?? [];
    if (batteries.length === 0) return false;
    const b = batteries[0];
    return (b.parallelCount ?? 1) > 1;
  }, [inventory.batteries]);

  const solarHasCombinable = useMemo(() => {
    return (inventory.solarArrays ?? []).some((a) => (a.parallelCount ?? 1) > 1);
  }, [inventory.solarArrays]);

  const combinableArrays = useMemo(() => {
    return (inventory.solarArrays ?? [])
      .filter((a) => (a.parallelCount ?? 1) > 1)
      .map((a) => ({ id: a.id, name: a.name || `${a.brand} ${a.model}`, parallelCount: a.parallelCount ?? 1 }));
  }, [inventory.solarArrays]);

  return (
    <div className="space-y-4">
      {/* Section header */}
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
          <i className="ri-node-tree text-xs" style={{ color: "var(--color-build)" }} />
        </div>
        <div>
          <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Topologies</h3>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            How your system is connected — from high-level layout down to individual component wiring. Each layer affects your cable sizing decisions.
          </p>
        </div>
      </div>

      {/* Three cards in a responsive grid — System + Battery Bank + Solar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* System topology */}
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>System</p>
          <SystemTopologyCard
            inventory={inventory}
            selectedClass={effectiveTopology}
            onChange={() => setShowTopologyModal(true)}
          />
        </div>

        {/* Battery topology */}
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Battery Bank</p>
          <BatteryTopologyCard
            inventory={inventory}
            systemVoltage={systemVoltage}
            parallelConnectionMethod={batteryParallelMethod}
            onParallelConnectionMethodChange={onBatteryParallelMethodChange}
            onChange={batteryHasParallel ? () => setShowBatteryModal(true) : undefined}
          />
        </div>

        {/* Solar topology */}
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Solar</p>
          <SolarTopologyCard
            inventory={inventory}
            perArrayConnectionMethod={perArrayConnectionMethod}
            onPerArrayConnectionMethodChange={onPerArrayConnectionMethodChange}
            onChange={solarHasCombinable ? () => setShowSolarModal(true) : undefined}
          />
        </div>
      </div>

      {/* Topology selector modal */}
      <TopologySelectorModal
        open={showTopologyModal}
        currentClass={effectiveTopology ?? "T2"}
        onSelect={(t) => { setLocalTopologyClass(t); onTopologyClassChange?.(t); setShowTopologyModal(false); }}
        onClose={() => setShowTopologyModal(false)}
      />

      {/* Battery parallel connection modal */}
      <BatteryParallelSelectorModal
        open={showBatteryModal}
        currentMethod={batteryParallelMethod}
        onSelect={onBatteryParallelMethodChange}
        onClose={() => setShowBatteryModal(false)}
      />

      {/* Solar connection method modal */}
      <SolarConnectionSelectorModal
        open={showSolarModal}
        arrays={combinableArrays}
        perArrayConnectionMethod={perArrayConnectionMethod}
        onSelect={(id, method) => onPerArrayConnectionMethodChange?.(id, method)}
        onClose={() => setShowSolarModal(false)}
      />
    </div>
  );
}