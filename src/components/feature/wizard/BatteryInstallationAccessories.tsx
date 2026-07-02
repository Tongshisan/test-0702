/**
 * BatteryInstallationAccessories
 *
 * Optional installation accessories for the battery section.
 * Shown as an expandable panel inside the Battery section card.
 * No cables/fuses — those are in the Wire Guide.
 */

import { useState } from "react";

export interface BatteryAccessory {
  id: string;
  label: string;
  description: string;
  icon: string;
  color: string;
  isSelected: boolean;
  isRecommended: boolean;
  recommendedFor?: string;
}

const DEFAULT_ACCESSORIES: Omit<BatteryAccessory, "isSelected">[] = [
  {
    id: "busbar_pos",
    label: "Positive busbar",
    description: "Copper busbar for connecting multiple battery positives and loads. Required for parallel banks.",
    icon: "ri-git-branch-line",
    color: "var(--color-warning)",
    isRecommended: true,
    recommendedFor: "parallel banks",
  },
  {
    id: "busbar_neg",
    label: "Negative busbar",
    description: "Copper busbar for negative connections. Keeps wiring clean and reduces resistance.",
    icon: "ri-git-branch-line",
    color: "var(--color-ink-muted)",
    isRecommended: true,
    recommendedFor: "parallel banks",
  },
  {
    id: "disconnect",
    label: "Battery disconnect switch",
    description: "Isolates the battery from all loads. Mandatory in most regions for safety and insurance.",
    icon: "ri-toggle-line",
    color: "var(--color-danger)",
    isRecommended: true,
    recommendedFor: "all builds",
  },
  {
    id: "temp_sensor",
    label: "Temperature sensor",
    description: "Monitors battery temperature for accurate charging. Required for LiFePO4 in cold climates.",
    icon: "ri-thermometer-line",
    color: "#f97316",
    isRecommended: false,
  },
  {
    id: "cell_balancer",
    label: "Cell balancer / equaliser",
    description: "Balances cells in parallel LiFePO4 strings. Recommended for 2P+ configurations.",
    icon: "ri-scales-line",
    color: "var(--color-learn)",
    isRecommended: false,
  },
  {
    id: "battery_box",
    label: "Battery box / enclosure",
    description: "Ventilated enclosure for containment and protection. Required for AGM/lead-acid in enclosed spaces.",
    icon: "ri-box-3-line",
    color: "var(--color-ink-muted)",
    isRecommended: false,
  },
];

interface BatteryInstallationAccessoriesProps {
  selectedAccessories: string[];
  parallelCount: number;
  chemistry: string;
  onToggle: (id: string) => void;
}

export default function BatteryInstallationAccessories({
  selectedAccessories,
  parallelCount,
  chemistry,
  onToggle,
}: BatteryInstallationAccessoriesProps) {
  const [expanded, setExpanded] = useState(false);

  const accessories = DEFAULT_ACCESSORIES.map((acc) => ({
    ...acc,
    isSelected: selectedAccessories.includes(acc.id),
    // Auto-recommend busbar for parallel banks
    isRecommended: acc.id === "busbar_pos" || acc.id === "busbar_neg"
      ? parallelCount > 1
      : acc.id === "temp_sensor"
        ? chemistry === "lifepo4"
        : acc.id === "cell_balancer"
          ? parallelCount >= 2 && chemistry === "lifepo4"
          : acc.id === "battery_box"
            ? chemistry === "agm" || chemistry === "lead-acid" || chemistry === "gel"
            : acc.isRecommended,
  }));

  const recommendedCount = accessories.filter((a) => a.isRecommended).length;
  const selectedCount = selectedAccessories.length;

  return (
    <div
      className="rounded-xl border overflow-hidden mt-3"
      style={{
        background: "color-mix(in srgb, var(--color-warning) 3%, var(--color-surface))",
        borderColor: "color-mix(in srgb, var(--color-warning) 18%, var(--color-border))",
      }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-2.5 cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}
          >
            <i className="ri-tools-line text-[10px]" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="text-left">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              Installation accessories
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {selectedCount > 0
                ? `${selectedCount} selected · ${recommendedCount} recommended`
                : `${recommendedCount} recommended for your setup`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {recommendedCount > 0 && selectedCount === 0 && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}
            >
              {recommendedCount} recommended
            </span>
          )}
          <i
            className={`ri-arrow-down-s-line text-sm transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </div>
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-2" style={{ borderTop: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" }}>
          <p className="text-[10px] pt-2.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-information-line mr-0.5" />
            These are installation items — not cables or fuses (those are sized in the Wire Guide after you confirm your components).
          </p>
          <div className="space-y-2">
            {accessories.map((acc) => (
              <button
                key={acc.id}
                onClick={() => onToggle(acc.id)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all text-left"
                style={{
                  background: acc.isSelected
                    ? `color-mix(in srgb, ${acc.color} 6%, var(--color-surface))`
                    : "var(--color-surface-alt)",
                  borderColor: acc.isSelected
                    ? `color-mix(in srgb, ${acc.color} 25%, var(--color-border))`
                    : "var(--color-surface-border)",
                }}
              >
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${acc.color} 12%, var(--color-surface))` }}
                >
                  <i className={`${acc.icon} text-[10px]`} style={{ color: acc.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{acc.label}</p>
                    {acc.isRecommended && (
                      <span
                        className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}
                      >
                        Recommended{acc.recommendedFor ? ` for ${acc.recommendedFor}` : ""}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{acc.description}</p>
                </div>
                <div
                  className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
                  style={{
                    background: acc.isSelected ? acc.color : "var(--color-surface-alt)",
                    border: acc.isSelected ? "none" : "1.5px solid var(--color-surface-border)",
                  }}
                >
                  {acc.isSelected && <i className="ri-check-line text-[9px] text-white" />}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}