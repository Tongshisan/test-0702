/**
 * BatteryTopologyCard — Shows how batteries are wired (series/parallel).
 * Reads seriesCount, parallelCount, wiring from the first battery in inventory.
 */

import { useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { batteryBankMaxDischargeA, batteryBankMaxChargeA, getEffectiveNominalVoltage } from "@/lib/atomicComponents";

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  onChange?: () => void;
  /** How parallel batteries are connected (only relevant when parallelCount > 1) */
  parallelConnectionMethod?: "busbar" | "daisy_chain";
  onParallelConnectionMethodChange?: (method: "busbar" | "daisy_chain") => void;
}

export default function BatteryTopologyCard({ inventory, systemVoltage, onChange, parallelConnectionMethod, onParallelConnectionMethodChange }: Props) {
  const batteries = inventory.batteries ?? [];

  const config = useMemo(() => {
    if (batteries.length === 0) return null;

    const b = batteries[0];
    const seriesCount = b.seriesCount ?? 1;
    const parallelCount = b.parallelCount ?? 1;

    let wiring: "parallel" | "series" | "series-parallel" = b.wiring;
    if (!wiring) {
      if (seriesCount > 1 && parallelCount > 1) wiring = "series-parallel";
      else if (seriesCount > 1) wiring = "series";
      else wiring = "parallel";
    }

    const bankVoltage = b.nominalVoltage * seriesCount;
    const bankAh = b.nominalAh * parallelCount;
    const bankWh = bankVoltage * bankAh;
    const bankDischargeA = batteryBankMaxDischargeA(b);
    const bankChargeA = batteryBankMaxChargeA(b);
    const physicalCount = seriesCount * parallelCount;

    // Build wiring implications — topology-aware, reacts to busbar vs daisy chain
    const implications: string[] = [];
    if (wiring === "parallel" && parallelCount > 1) {
      if (parallelConnectionMethod === "daisy_chain") {
        implications.push(`${parallelCount} batteries daisy-chained — single master cable to distribution`);
        implications.push("One master fuse protects the entire bank");
        implications.push("Inter-battery jumpers carry cumulative current — size accordingly");
      } else {
        implications.push(`${parallelCount} parallel strings — each needs its own fused cable to the busbar`);
        implications.push("All cables must be equal length for balanced current sharing");
        implications.push("Each string individually fused");
      }
    } else if (wiring === "series" && seriesCount > 1) {
      implications.push(`${seriesCount - 1} series interlink cable${seriesCount > 2 ? "s" : ""} needed`);
      implications.push("2 master cables (positive from Batt #1, negative from last)");
      implications.push("No parallel balancing required");
    } else if (wiring === "series-parallel") {
      implications.push(`${parallelCount} strings of ${seriesCount} batteries each`);
      implications.push("Per-string series links + parallel busbar connections");
      implications.push("All parallel connections must be equal length");
    } else {
      implications.push("Single battery — direct connection to busbar or fuse block");
    }

    return {
      wiring,
      seriesCount,
      parallelCount,
      bankVoltage,
      bankAh,
      bankWh,
      bankDischargeA,
      bankChargeA,
      physicalCount,
      implications,
      chemistry: b.chemistry ?? "Unknown",
      brand: b.brand ?? "",
      model: b.model ?? "",
      modelCount: batteries.length,
    };
  }, [batteries, parallelConnectionMethod]);

  if (!config) {
    return (
      <div
        className="rounded-xl border p-4"
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
            <i className="ri-battery-2-charge-line text-base" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>No battery configured</h4>
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Add a battery in the Components tab to see your battery bank topology.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Drop "1" — 1S3P → 3P, 2S1P → 2S, 1S1P → nothing special
  const topoLabel = (() => {
    if (config.seriesCount > 1 && config.parallelCount > 1) return `${config.seriesCount}S${config.parallelCount}P`;
    if (config.seriesCount > 1) return `${config.seriesCount}S`;
    if (config.parallelCount > 1) return `${config.parallelCount}P`;
    return "";
  })();

  const topoDescription =
    config.wiring === "series-parallel" ? "Series-parallel bank" :
    config.wiring === "series" ? "Series bank" :
    config.parallelCount > 1 ? "Parallel bank" : "Single battery";

  return (
    <div
      className="rounded-xl border p-4"
      style={{
        background: "var(--color-card)",
        borderColor: "color-mix(in srgb, var(--color-learn) 20%, transparent)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
          <i className="ri-battery-2-charge-line text-base" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h4 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              {topoLabel ? `${topoLabel} Battery Bank` : "Battery Bank"}
            </h4>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)", color: "var(--color-learn)" }}>
              {topoDescription}
            </span>
          </div>

          {/* Key stats */}
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 mb-2">
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>{config.bankVoltage}V</strong> nominal
            </span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>{config.bankAh}Ah</strong> · {config.bankWh}Wh
            </span>
            {config.physicalCount > 1 && (
              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                <strong style={{ color: "var(--color-ink)" }}>{config.physicalCount}</strong> physical batteries
              </span>
            )}
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {config.bankDischargeA}A discharge · {config.bankChargeA}A charge
            </span>
          </div>

          {/* Wiring implications */}
          <div className="flex flex-wrap gap-1.5">
            {config.implications.map((imp, i) => (
              <span
                key={i}
                className="text-[8px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}
              >
                {imp}
              </span>
            ))}
          </div>

          {/* Multi-model warning */}
          {config.modelCount > 1 && (
            <div className="mt-2 flex items-center gap-1.5 text-[9px]" style={{ color: "var(--color-warning)" }}>
              <i className="ri-alert-line text-[9px]" />
              {config.modelCount} battery models in inventory — using first ({config.brand} {config.model}) for topology
            </div>
          )}

          {/* Daisy chain + lithium warning on the card itself */}
          {parallelConnectionMethod === "daisy_chain" && config.chemistry.toLowerCase().replace(/[^a-z0-9]/g, "") === "lifepo4" && (
            <div
              className="mt-2 flex items-start gap-2 rounded-lg p-2.5"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 8%, transparent)",
                border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
              }}
            >
              <i className="ri-alert-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
              <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
                Daisy chain with lithium batteries can cause severe cell imbalance due to ultra-low
                internal resistance. Verify your BMS supports this topology or prefer busbar.
              </p>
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

export function BatteryParallelSelectorModal({
  open,
  currentMethod,
  onSelect,
  onClose,
}: {
  open: boolean;
  currentMethod: "busbar" | "daisy_chain";
  onSelect: (method: "busbar" | "daisy_chain") => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const options = [
    {
      method: "busbar" as const,
      label: "Busbar",
      description:
        "Each parallel string connects to a shared busbar with equal-length cables. Best current sharing, individual fusing per string.",
      icon: "ri-node-tree",
      features: ["Balanced current sharing", "Per-string fusing", "Easy to expand"],
    },
    {
      method: "daisy_chain" as const,
      label: "Daisy chain",
      description:
        "Batteries linked in a chain with one master cable to distribution. Fewer external cables, but carries full bank current on jumpers.",
      icon: "ri-link",
      features: ["One master cable", "Fewer connections", "Cumulative current on jumpers"],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "color-mix(in srgb, black 40%, transparent)" }}
      onClick={onClose}
    >
      <div
        className="rounded-2xl border p-5 w-full max-w-lg space-y-4"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            Select Parallel Connection Method
          </h4>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "var(--color-surface-subtle)" }}
          >
            <i className="ri-close-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          Choose how your parallel battery strings connect to the distribution system. This
          affects cable sizing and protection requirements.
        </p>
        <div className="space-y-2">
          {options.map((opt) => {
            const isActive =
              currentMethod === opt.method || (opt.method === "busbar" && !currentMethod);
            return (
              <button
                key={opt.method}
                onClick={() => {
                  onSelect(opt.method);
                  onClose();
                }}
                className="w-full rounded-xl border p-3 text-left cursor-pointer transition-all hover:opacity-80"
                style={{
                  background: isActive
                    ? "color-mix(in srgb, var(--color-build) 6%, transparent)"
                    : "var(--color-card)",
                  borderColor: isActive
                    ? "color-mix(in srgb, var(--color-build) 30%, transparent)"
                    : "var(--color-surface-border)",
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{
                      background: isActive
                        ? "color-mix(in srgb, var(--color-build) 12%, transparent)"
                        : "var(--color-surface-subtle)",
                    }}
                  >
                    <i
                      className={`${opt.icon} text-base`}
                      style={{ color: isActive ? "var(--color-build)" : "var(--color-ink-faint)" }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="text-xs font-extrabold"
                        style={{ color: isActive ? "var(--color-build)" : "var(--color-ink)" }}
                      >
                        {opt.label}
                      </span>
                      {isActive && (
                        <span
                          className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            background: "color-mix(in srgb, var(--color-build) 12%, transparent)",
                            color: "var(--color-build)",
                          }}
                        >
                          <i className="ri-check-line text-[7px] mr-0.5" />
                          Selected
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[9px] leading-relaxed mb-1.5"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      {opt.description}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {opt.features.map((f) => (
                        <span
                          key={f}
                          className="text-[7px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            background: "var(--color-surface-subtle)",
                            color: "var(--color-ink-faint)",
                          }}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        {currentMethod === "daisy_chain" && (
          <div
            className="flex items-start gap-2 rounded-lg p-2.5"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 8%, transparent)",
              border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
            }}
          >
            <i className="ri-alert-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
              Daisy chain with lithium batteries can cause severe cell imbalance due to ultra-low
              internal resistance. Verify your BMS supports this topology or prefer busbar.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}