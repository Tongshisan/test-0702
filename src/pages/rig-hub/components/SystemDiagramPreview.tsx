// ── System Diagram Preview — Auto-generated block diagram at top of Rig Hub ──

import { useMemo } from "react";
import type { BuildHubData } from "@/mocks/buildHub";

interface Props {
  build: BuildHubData;
  onOpenFull: () => void;
}

export default function SystemDiagramPreview({ build, onOpenFull }: Props) {
  const mappedPercent = useMemo(() => {
    if (build.diagramTotal === 0) return 0;
    return Math.round((build.diagramMapped / build.diagramTotal) * 100);
  }, [build.diagramMapped, build.diagramTotal]);

  const hasDevices = build.categories.some((c) => c.devices.length > 0);

  // Simple block nodes based on captured devices
  const nodes = useMemo(() => {
    const result: { id: string; label: string; icon: string; color: string; connected: boolean }[] = [];

    // Power generation
    const gen = build.categories.find((c) => c.id === "power_generation");
    if (gen?.devices.length) {
      gen.devices.forEach((d) => {
        result.push({
          id: d.id,
          label: d.qty > 1 ? `${d.brand} ${d.model} (${d.qty}x)` : `${d.brand} ${d.model}`,
          icon: d.type === "solar_panel" ? "ri-sun-line" : d.type === "alternator" ? "ri-car-line" : "ri-flashlight-line",
          color: "#eab308",
          connected: true,
        });
      });
    }

    // Solar charging (MPPTs)
    const solar = build.categories.find((c) => c.id === "solar_charging");
    if (solar?.devices.length) {
      solar.devices.forEach((d) => {
        result.push({
          id: d.id,
          label: `${d.brand} ${d.model}`,
          icon: "ri-settings-3-line",
          color: "#f59e0b",
          connected: true,
        });
      });
    }

    // Power conversion (inverters)
    const conv = build.categories.find((c) => c.id === "power_conversion");
    if (conv?.devices.length) {
      conv.devices.forEach((d) => {
        result.push({
          id: d.id,
          label: `${d.brand} ${d.model}`,
          icon: "ri-flashlight-line",
          color: "#f97316",
          connected: true,
        });
      });
    }

    // Power storage (batteries)
    const storage = build.categories.find((c) => c.id === "power_storage");
    if (storage?.devices.length) {
      storage.devices.forEach((d) => {
        result.push({
          id: d.id,
          label: d.qty > 1 ? `${d.brand} ${d.model} (${d.qty}x)` : `${d.brand} ${d.model}`,
          icon: "ri-battery-2-charge-line",
          color: "#22c55e",
          connected: true,
        });
      });
    }

    // Distribution
    const dist = build.categories.find((c) => c.id === "power_distribution");
    if (dist?.devices.length) {
      dist.devices.forEach((d) => {
        result.push({
          id: d.id,
          label: `${d.brand} ${d.model}`,
          icon: "ri-node-tree",
          color: "#6b7280",
          connected: true,
        });
      });
    }

    return result;
  }, [build.categories]);

  if (!hasDevices) {
    return (
      <div className="rounded-2xl border p-6 text-center" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "#f5f2ec" }}>
          <i className="ri-node-tree text-lg" style={{ color: "#a0a89e" }} />
        </div>
        <h3 className="text-sm font-bold mb-1" style={{ color: "#1c1c1c" }}>System Diagram</h3>
        <p className="text-[11px] mb-3" style={{ color: "#7a8a7c" }}>
          Add components to see your system mapped visually
        </p>
        <button
          onClick={onOpenFull}
          className="text-[11px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-learn)" }}
        >
          Open diagram editor →
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f5f2ec" }}>
            <i className="ri-node-tree text-sm" style={{ color: "#6b7c6e" }} />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: "#1c1c1c" }}>System Diagram</h3>
            <p className="text-[10px]" style={{ color: "#a0a89e" }}>
              {build.diagramMapped} of {build.diagramTotal} connections mapped
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Progress ring */}
          <div className="relative w-8 h-8">
            <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32">
              <circle cx="16" cy="16" r="12" fill="none" stroke="#e8e3da" strokeWidth="3" />
              <circle
                cx="16" cy="16" r="12" fill="none"
                stroke={mappedPercent >= 80 ? "#22c55e" : mappedPercent >= 50 ? "#eab308" : "#f97316"}
                strokeWidth="3"
                strokeDasharray={`${(mappedPercent / 100) * 75.4} 75.4`}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold" style={{ color: "#1c1c1c" }}>
              {mappedPercent}%
            </span>
          </div>
          <button
            onClick={onOpenFull}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#faf8f4" }}
          >
            <i className="ri-arrow-right-up-line text-[10px]" />
            Full editor
          </button>
        </div>
      </div>

      {/* Simplified flow diagram */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {nodes.map((node, i) => (
          <div key={node.id} className="flex items-center gap-2 flex-shrink-0">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
              style={{ background: `${node.color}08`, borderColor: `${node.color}25` }}
            >
              <i className={`${node.icon} text-[10px]`} style={{ color: node.color }} />
              <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: "#1c1c1c" }}>
                {node.label.length > 20 ? node.label.slice(0, 18) + "…" : node.label}
              </span>
            </div>
            {i < nodes.length - 1 && (
              <i className="ri-arrow-right-line text-[10px] flex-shrink-0" style={{ color: "#d8d3c8" }} />
            )}
          </div>
        ))}
      </div>

      {/* Missing connections hint */}
      {build.diagramMapped < build.diagramTotal && (
        <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "#fef3c7", border: "1px solid #fde68a" }}>
          <i className="ri-error-warning-line text-[10px]" style={{ color: "#d97706" }} />
          <p className="text-[10px]" style={{ color: "#92400e" }}>
            {build.diagramTotal - build.diagramMapped} connection{build.diagramTotal - build.diagramMapped !== 1 ? "s" : ""} not yet mapped — open the full editor to complete
          </p>
        </div>
      )}
    </div>
  );
}