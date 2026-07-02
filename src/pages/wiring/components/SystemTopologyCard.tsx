/**
 * SystemTopologyCard — Shows T1/T2/T3 system topology classification.
 * Extracted from RigCableSizingPanel so it can be used in the Topologies umbrella.
 */

import { useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { classifySystemTopology, type TopologyClass } from "@/lib/topologyModel";

const TOPOLOGY_OPTIONS: { class: TopologyClass; label: string; description: string; features: string[] }[] = [
  {
    class: "T1",
    label: "Direct Wired",
    description: "Everything connects straight to the battery terminals. Simplest layout, best for small setups with 1-2 devices.",
    features: ["No busbars needed", "Minimal wiring", "Easy to troubleshoot"],
  },
  {
    class: "T2",
    label: "Busbar",
    description: "Single positive and negative busbar with everything branching from them — like a roundabout for current. The most common off-grid topology.",
    features: ["1 busbar pair", "Everything branches from centre", "Easy to expand"],
  },
  {
    class: "T3",
    label: "Dual Busbar",
    description: "Separate charge bus and load bus with fusing between them. Ideal when charge sources and loads have different requirements. Includes fused distribution blocks like Lynx Distributor.",
    features: ["Charge bus + load bus", "Isolated fault paths", "Multiple charge sources"],
  },
];

const TOPOLOGY_META: Record<string, { icon: string; color: string; complexityLabel: string }> = {
  T1: { icon: "ri-plug-line", color: "var(--color-success)", complexityLabel: "Simple" },
  T2: { icon: "ri-node-tree", color: "var(--color-warning)", complexityLabel: "Standard" },
  T3: { icon: "ri-git-branch-line", color: "var(--color-accent)", complexityLabel: "Advanced" },
};

function TopologyDiagram({ topoClass, active }: { topoClass: TopologyClass; active: boolean }) {
  const vertLine = "absolute w-px";
  const baseLine = "absolute h-px";
  const dot = "absolute w-2 h-2 rounded-full";
  const activeColor = active ? "var(--color-build)" : "var(--color-ink-faint)";
  const lineColor = active ? "var(--color-build)" : "var(--color-surface-border)";

  if (topoClass === "T1") {
    return (
      <div className="relative w-full h-20">
        <div className={`${vertLine} left-1/2 top-2 bottom-2 -translate-x-1/2`} style={{ background: lineColor }} />
        <div className={`${dot} left-1/2 top-2 -translate-x-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-1/2 bottom-2 -translate-x-1/2`} style={{ background: activeColor }} />
        <span className="absolute left-1/2 top-0 -translate-x-1/2 text-[7px] font-bold" style={{ color: activeColor }}>Battery</span>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 text-[7px] font-bold mt-1" style={{ color: activeColor }}>Device</span>
      </div>
    );
  }

  if (topoClass === "T2") {
    return (
      <div className="relative w-full h-20">
        <div className={`${vertLine} left-1/2 top-4 bottom-4 -translate-x-1/2`} style={{ background: lineColor }} />
        <div className={`${baseLine} left-4 right-4 top-1/2`} style={{ background: lineColor }} />
        <div className={`${dot} left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-4 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} right-4 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-1/2 top-4 -translate-x-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-1/2 bottom-4 -translate-x-1/2`} style={{ background: activeColor }} />
        <span className="absolute left-1/2 top-0 -translate-x-1/2 text-[7px] font-bold" style={{ color: activeColor }}>Bus</span>
      </div>
    );
  }

  if (topoClass === "T3") {
    return (
      <div className="relative w-full h-20">
        <div className={`${vertLine} left-1/3 top-4 bottom-4`} style={{ background: lineColor }} />
        <div className={`${vertLine} left-2/3 top-4 bottom-4`} style={{ background: lineColor }} />
        <div className={`${baseLine} left-4 right-4 top-1/2`} style={{ background: lineColor }} />
        <div className={`${dot} left-1/3 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-2/3 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} left-4 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <div className={`${dot} right-4 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
        <span className="absolute left-1/4 top-0 -translate-x-1/2 text-[7px] font-bold" style={{ color: activeColor }}>Charge</span>
        <span className="absolute left-3/4 top-0 -translate-x-1/2 text-[7px] font-bold" style={{ color: activeColor }}>Load</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-20">
      <div className={`${vertLine} left-1/3 top-4 bottom-4`} style={{ background: lineColor }} />
      <div className={`${vertLine} left-2/3 top-4 bottom-4`} style={{ background: lineColor }} />
      <div className={`${baseLine} left-4 right-4 top-1/2`} style={{ background: lineColor }} />
      <div className={`${dot} left-1/3 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
      <div className={`${dot} left-2/3 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
      <div className={`${dot} left-4 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
      <div className={`${dot} right-4 top-1/2 -translate-y-1/2`} style={{ background: activeColor }} />
      <span className="absolute left-1/4 top-0 -translate-x-1/2 text-[7px] font-bold" style={{ color: activeColor }}>Charge</span>
      <span className="absolute left-3/4 top-0 -translate-x-1/2 text-[7px] font-bold" style={{ color: activeColor }}>Load</span>
    </div>
  );
}

export function TopologySelectorModal({
  open,
  currentClass,
  onSelect,
  onClose,
}: {
  open: boolean;
  currentClass: TopologyClass;
  onSelect: (t: TopologyClass) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, black 40%, transparent)" }} onClick={onClose}>
      <div
        className="rounded-2xl border p-5 w-full max-w-lg space-y-4"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Select System Topology</h4>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-subtle)" }}>
            <i className="ri-close-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          Choose the topology that matches how your system is wired. This affects cable routing assumptions and compliance checks.
        </p>
        <div className="space-y-2">
          {TOPOLOGY_OPTIONS.map((opt) => {
            const meta = TOPOLOGY_META[opt.class];
            const isActive = currentClass === opt.class;
            return (
              <button
                key={opt.class}
                onClick={() => onSelect(opt.class)}
                className="w-full rounded-xl border p-3 text-left cursor-pointer transition-all hover:opacity-80"
                style={{
                  background: isActive ? `color-mix(in srgb, ${meta.color} 6%, transparent)` : "var(--color-card)",
                  borderColor: isActive ? `color-mix(in srgb, ${meta.color} 30%, transparent)` : "var(--color-surface-border)",
                }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-24 flex-shrink-0">
                    <TopologyDiagram topoClass={opt.class} active={isActive} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-extrabold" style={{ color: isActive ? meta.color : "var(--color-ink)" }}>{opt.label}</span>
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${meta.color} 12%, transparent)`, color: meta.color }}>
                        {meta.complexityLabel}
                      </span>
                    </div>
                    <p className="text-[9px] leading-relaxed mb-1.5" style={{ color: "var(--color-ink-muted)" }}>{opt.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {opt.features.map((f) => (
                        <span key={f} className="text-[7px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}>{f}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SystemTopologyCard({
  inventory,
  selectedClass,
  onChange,
}: {
  inventory: AtomicInventory;
  selectedClass?: TopologyClass;
  onChange?: () => void;
}) {
  const autoTopo = useMemo(() => classifySystemTopology(inventory), [inventory]);
  const topo = selectedClass
    ? { ...autoTopo, class: selectedClass, label: TOPOLOGY_OPTIONS.find((o) => o.class === selectedClass)?.label ?? autoTopo.label }
    : autoTopo;
  const meta = TOPOLOGY_META[topo.class] ?? TOPOLOGY_META.T1;

  return (
    <div
      className="rounded-xl border p-4"
      style={{
        background: "var(--color-card)",
        borderColor: `color-mix(in srgb, ${meta.color} 20%, transparent)`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${meta.color} 12%, transparent)` }}
        >
          <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h4 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              {topo.label}
            </h4>
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: `color-mix(in srgb, ${meta.color} 12%, transparent)`, color: meta.color }}
            >
              {meta.complexityLabel}
            </span>
            {topo.inferred && !selectedClass && (
              <span
                className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}
              >
                <i className="ri-magic-line text-[8px] mr-0.5" />
                Suggested topology
              </span>
            )}
            {selectedClass && (
              <span
                className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}
              >
                <i className="ri-check-line text-[8px] mr-0.5" />
                User selected
              </span>
            )}
          </div>
          <p className="text-[10px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            {topo.description}
          </p>
          {topo.features.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {topo.features.map((f) => (
                <span
                  key={f}
                  className="text-[8px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>
        </div>
        {onChange && (
          <button
            onClick={onChange}
            className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80 flex-shrink-0"
            style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-pencil-line text-[7px]" />
            Change
          </button>
        )}
      </div>
    </div>
  );
}