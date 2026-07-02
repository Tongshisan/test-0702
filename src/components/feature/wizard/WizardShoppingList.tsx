/**
 * WizardShoppingList — Persistent sidebar / panel showing what the user
 * still needs to buy based on the recommendation engine.
 *
 * Appears as a collapsible panel below the recommendation cards.
 * Each item shows:
 *   - Category icon + label
 *   - Recommended size
 *   - Status: "Needed" / "Found" (green)
 *   - If found: the actual product they added
 *   - If needed: a "Browse" button that opens the picker
 *
 * Also shows a "Copy list" button that puts a plain-text shopping list
 * on the clipboard.
 */

import { useState, useCallback } from "react";
import {
  type AtomicInventory,
  batteryTotalAh,
  batteryBankVoltage,
  inventoryTotalSolarW,
  inventoryPeakInverterW,
} from "@/lib/atomicComponents";
import { type NeedCategory } from "./WizardRecommendationPanel";

export interface ShoppingItem {
  category: NeedCategory;
  capability: string;
  icon: string;
  color: string;
  label: string;
  recommendedSize: string;
  recommendedSizeValue: number;
  unit: string;
  isRequired: boolean;
}

interface WizardShoppingListProps {
  items: ShoppingItem[];
  inventory: AtomicInventory;
  hasAcLoads: boolean;
  hasAlternator: boolean;
  onBrowse: (category: NeedCategory, capability: string) => void;
}

function isSatisfied(
  category: NeedCategory,
  inventory: AtomicInventory,
  hasAcLoads: boolean,
  hasAlternator: boolean,
  capability?: string,
): boolean {
  // Distinguish DC-DC from MPPT even though both are "charging" category
  if (category === "charging" && capability === "dc_dc_charging") {
    return inventory.dcdcChargers.length > 0;
  }
  switch (category) {
    case "battery": return inventory.batteries.length > 0;
    case "solar": return inventory.solarArrays.length > 0;
    case "charging":
      // For MPPT specifically, only count chargeControllers (not dcdcChargers)
      if (capability === "mppt_charging") return inventory.chargeControllers.length > 0;
      return inventory.chargeControllers.length > 0 || inventory.dcdcChargers.length > 0;
    case "inverting": return !hasAcLoads || inventory.inverters.length > 0;
    case "monitoring": return (inventory.monitoringDevices ?? []).length > 0;
    default: return false;
  }
}

function getFoundLabel(category: NeedCategory, inventory: AtomicInventory, capability?: string): string | null {
  // DC-DC charger has its own found label separate from MPPT
  if (category === "charging" && capability === "dc_dc_charging") {
    if (inventory.dcdcChargers.length === 0) return null;
    return inventory.dcdcChargers.map((d) => `${d.brand} ${d.model} · ${d.outputA}A DC-DC`).join(", ");
  }
  switch (category) {
    case "battery": {
      if (inventory.batteries.length === 0) return null;
      const b = inventory.batteries[0];
      return `${b.brand} ${b.model} · ${batteryBankVoltage(b)}V ${batteryTotalAh(b)}Ah`;
    }
    case "solar": {
      if (inventory.solarArrays.length === 0) return null;
      return `${inventory.solarArrays.map((a) => `${a.brand} ${a.model}`).join(", ")} · ${inventoryTotalSolarW(inventory)}W`;
    }
    case "charging": {
      // Only show MPPT controllers here, not DC-DC
      const mppts = inventory.chargeControllers;
      if (mppts.length === 0) return null;
      return `${mppts.map((c) => `${c.brand} ${c.model}`).join(", ")}`;
    }
    case "inverting": {
      if (inventory.inverters.length === 0) return null;
      return `${inventory.inverters.map((i) => `${i.brand} ${i.model}`).join(", ")} · ${inventoryPeakInverterW(inventory)}W`;
    }
    case "monitoring": {
      if ((inventory.monitoringDevices ?? []).length === 0) return null;
      return (inventory.monitoringDevices ?? []).map((d) => `${d.brand} ${d.model}`).join(", ");
    }
    default: return null;
  }
}

export default function WizardShoppingList({
  items,
  inventory,
  hasAcLoads,
  hasAlternator,
  onBrowse,
}: WizardShoppingListProps) {
  const [expanded, setExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  const neededItems = items.filter(
    (item) => !isSatisfied(item.category, inventory, hasAcLoads, hasAlternator, item.capability),
  );
  const foundItems = items.filter(
    (item) => isSatisfied(item.category, inventory, hasAcLoads, hasAlternator, item.capability),
  );

  const handleCopyList = useCallback(() => {
    const lines: string[] = ["My Off-Grid Shopping List", "=".repeat(30), ""];
    for (const item of neededItems) {
      lines.push(`[ ] ${item.label}: ${item.recommendedSize}`);
    }
    if (foundItems.length > 0) {
      lines.push("", "Already have:");
      for (const item of foundItems) {
        const found = getFoundLabel(item.category, inventory, item.capability);
        lines.push(`[x] ${item.label}: ${found ?? "Added"}`);
      }
    }
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [neededItems, foundItems, inventory]);

  const requiredNeeded = neededItems.filter((i) => i.isRequired).length;
  const totalRequired = items.filter((i) => i.isRequired).length;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-border)",
      }}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-all hover:opacity-80"
        style={{
          background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))",
          borderBottom: expanded ? "1px solid var(--color-border)" : "none",
        }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
          }}
        >
          <i className="ri-shopping-cart-2-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 text-left">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Shopping list
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {requiredNeeded > 0
              ? `${requiredNeeded} required item${requiredNeeded !== 1 ? "s" : ""} still needed`
              : "All required items found"}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Progress pill */}
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={{
              background:
                requiredNeeded === 0
                  ? "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))"
                  : "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))",
              color:
                requiredNeeded === 0
                  ? "var(--color-success)"
                  : "var(--color-warning)",
            }}
          >
            {totalRequired - requiredNeeded}/{totalRequired}
          </span>
          <i
            className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </div>
      </button>

      {/* Body */}
      {expanded && (
        <div className="p-3 space-y-2">
          {/* Needed items */}
          {neededItems.map((item) => (
            <div
              key={`${item.category}-${item.capability}`}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl border"
              style={{
                background: "var(--color-surface-alt)",
                borderColor: "var(--color-border)",
              }}
            >
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{
                  background: `color-mix(in srgb, ${item.color} 10%, var(--color-surface))`,
                }}
              >
                <i
                  className={`${item.icon} text-[11px]`}
                  style={{ color: item.color }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>
                    {item.label}
                  </p>
                  {item.isRequired && (
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        background: "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))",
                        color: "var(--color-danger)",
                      }}
                    >
                      Required
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-bold" style={{ color: item.color }}>
                  {item.recommendedSize}
                </p>
              </div>
              <button
                onClick={() => onBrowse(item.category, item.capability)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{
                  background: `color-mix(in srgb, ${item.color} 10%, var(--color-surface))`,
                  color: item.color,
                }}
              >
                <i className="ri-search-line text-[9px]" />
                Browse
              </button>
            </div>
          ))}

          {/* Found items */}
          {foundItems.map((item) => {
            const foundLabel = getFoundLabel(item.category, inventory, item.capability);
            return (
              <div
                key={`${item.category}-${item.capability}`}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl border"
                style={{
                  background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))",
                  borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-border))",
                }}
              >
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{
                    background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))",
                  }}
                >
                  <i className="ri-check-line text-[11px]" style={{ color: "var(--color-success)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>
                    {item.label}
                  </p>
                  <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>
                    {foundLabel ?? "Added"}
                  </p>
                </div>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                  style={{
                    background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))",
                    color: "var(--color-success)",
                  }}
                >
                  <i className="ri-check-line mr-0.5" />
                  Found
                </span>
              </div>
            );
          })}

          {/* Copy list button */}
          {neededItems.length > 0 && (
            <button
              onClick={handleCopyList}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-[11px] font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80 mt-1"
              style={{
                borderColor: "var(--color-border)",
                color: "var(--color-ink-muted)",
              }}
            >
              <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
              {copied ? "Copied to clipboard!" : "Copy shopping list"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}