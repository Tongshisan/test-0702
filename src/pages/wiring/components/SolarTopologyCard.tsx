/**
 * SolarTopologyCard — Shows per-array solar topology with combiner box detection.
 * Reads arrays, controllers, and combiner boxes from inventory.
 */

import { useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";

interface Props {
  inventory: AtomicInventory;
  onChange?: () => void;
  /** Per-array connection method override (Y connectors vs combiner box) */
  perArrayConnectionMethod?: Record<string, "y_connectors" | "mc4_inline_fuse" | "combiner_box">;
  onPerArrayConnectionMethodChange?: (arrayId: string, method: "y_connectors" | "mc4_inline_fuse" | "combiner_box") => void;
}

export default function SolarTopologyCard({ inventory, onChange, perArrayConnectionMethod, onPerArrayConnectionMethodChange }: Props) {
  const arrays = inventory.solarArrays ?? [];
  const controllers = inventory.chargeControllers ?? [];
  const combinerBoxes = inventory.combinerBoxes ?? [];

  const summary = useMemo(() => {
    if (arrays.length === 0) return null;

    const totalW = arrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);

    const arrayDetails = arrays.map((arr) => {
      const linkedCtrl = controllers.find((c) => c.sourceSolarArrayIds.includes(arr.id));

      // Detect combiner box: if a combiner box exists and this array has >1 parallel strings
      const hasCombiner = combinerBoxes.length > 0;
      const needsCombining = (arr.parallelCount ?? 1) > 1;

      // Apply user override if set, else detect from inventory
      const userMethod = perArrayConnectionMethod?.[arr.id];
      let connectionMethod: string;
      if (userMethod === "mc4_inline_fuse") {
        connectionMethod = "MC4 inline fuses";
      } else if (userMethod === "combiner_box") {
        connectionMethod = "Combiner box";
      } else if (userMethod === "y_connectors") {
        connectionMethod = "Y connectors";
      } else if (needsCombining && hasCombiner) {
        connectionMethod = "Combiner box";
      } else if (needsCombining) {
        connectionMethod = "Y connectors";
      } else {
        connectionMethod = "Direct";
      }

      // Combiner box inventory awareness — flag mismatches
      const hasCombinerInInventory = combinerBoxes.length > 0;
      const selectedCombinerButNoneInInventory = userMethod === "combiner_box" && !hasCombinerInInventory;
      const hasCombinerButSelectedY = userMethod === "y_connectors" && hasCombinerInInventory && needsCombining;
      const hasCombinerButSelectedMc4 = userMethod === "mc4_inline_fuse" && hasCombinerInInventory && needsCombining;

      return {
        id: arr.id,
        name: arr.name || `${arr.brand} ${arr.model}`,
        seriesCount: arr.seriesCount ?? 1,
        parallelCount: arr.parallelCount ?? 1,
        wattsPerPanel: arr.wattsPerPanel,
        qty: arr.qty,
        totalW: arr.wattsPerPanel * arr.qty,
        linkedController: linkedCtrl
          ? `${linkedCtrl.brand} ${linkedCtrl.model}`
          : "No MPPT linked",
        hasController: !!linkedCtrl,
        connectionMethod,
        needsCombining,
        isPortable: arr.mounting === "portable" || arr.mounting === "ground",
        selectedCombinerButNoneInInventory,
        hasCombinerButSelectedY,
        hasCombinerButSelectedMc4,
      };
    });

    const totalArrays = arrays.length;
    const linkedArrays = arrayDetails.filter((a) => a.hasController).length;
    const hasAnyCombiner = combinerBoxes.length > 0;

    return { totalW, arrayDetails, totalArrays, linkedArrays, hasAnyCombiner, combinerBoxCount: combinerBoxes.length };
  }, [arrays, controllers, combinerBoxes, perArrayConnectionMethod]);

  if (!summary || summary.arrayDetails.length === 0) {
    return (
      <div
        className="rounded-xl border p-4"
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, #c8860a 12%, transparent)" }}>
            <i className="ri-sun-line text-base" style={{ color: "#c8860a" }} />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>No solar arrays</h4>
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Add solar panels in the Components tab to see your solar topology.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border p-4"
      style={{
        background: "var(--color-card)",
        borderColor: "color-mix(in srgb, #c8860a 20%, transparent)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, #c8860a 12%, transparent)" }}>
          <i className="ri-sun-line text-base" style={{ color: "#c8860a" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h4 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              Solar Arrays
            </h4>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #c8860a 12%, transparent)", color: "#c8860a" }}>
              {summary.totalArrays} array{summary.totalArrays !== 1 ? "s" : ""} · {summary.totalW}W total
            </span>
            {summary.linkedArrays < summary.totalArrays && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                <i className="ri-link-unlink text-[8px] mr-0.5" />
                {summary.totalArrays - summary.linkedArrays} unlinked
              </span>
            )}
            {summary.hasAnyCombiner && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>
                <i className="ri-stack-line text-[8px] mr-0.5" />
                {summary.combinerBoxCount} combiner box{summary.combinerBoxCount !== 1 ? "es" : ""}
              </span>
            )}
          </div>

          {/* Per-array details */}
          <div className="space-y-1.5 mt-2">
            {summary.arrayDetails.map((arr) => (
              <div key={arr.id} className="flex items-center gap-2 flex-wrap text-[10px]">
                <span className="font-bold" style={{ color: "var(--color-ink)" }}>{arr.name}</span>
                <span style={{ color: "var(--color-ink-muted)" }}>
                  {arr.seriesCount > 1 || arr.parallelCount > 1 ? `${arr.seriesCount > 1 ? `${arr.seriesCount}S` : ""}${arr.parallelCount > 1 ? `${arr.parallelCount}P` : ""}` : ""}{arr.seriesCount > 1 || arr.parallelCount > 1 ? " · " : ""}{arr.totalW}W
                </span>
                {arr.isPortable && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-travel) 10%, transparent)", color: "var(--color-travel)" }}>
                    portable
                  </span>
                )}
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  → {arr.connectionMethod} → {arr.linkedController}
                </span>
                {!arr.hasController && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}>
                    Needs MPPT
                  </span>
                )}
                {arr.selectedCombinerButNoneInInventory && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" }}>
                    <i className="ri-shopping-cart-line text-[7px] mr-0.5" />
                    Add combiner box
                  </span>
                )}
                {arr.hasCombinerButSelectedY && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)" }}>
                    <i className="ri-stack-line text-[7px] mr-0.5" />
                    You have a combiner box — use it
                  </span>
                )}
                {arr.hasCombinerButSelectedMc4 && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)" }}>
                    <i className="ri-stack-line text-[7px] mr-0.5" />
                    Combiner box in inventory — consider using it
                  </span>
                )}
              </div>
            ))}
          </div>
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

export function SolarConnectionSelectorModal({
  open,
  arrays,
  perArrayConnectionMethod,
  onSelect,
  onClose,
}: {
  open: boolean;
  arrays: Array<{ id: string; name: string; parallelCount: number }>;
  perArrayConnectionMethod?: Record<string, "y_connectors" | "mc4_inline_fuse" | "combiner_box">;
  onSelect: (arrayId: string, method: "y_connectors" | "mc4_inline_fuse" | "combiner_box") => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const combinable = arrays.filter((a) => a.parallelCount > 1);

  const arrayOption = (
    arrId: string,
    method: "y_connectors" | "mc4_inline_fuse" | "combiner_box",
    label: string,
    description: string,
    icon: string,
    features: string[]
  ) => {
    const current = perArrayConnectionMethod?.[arrId] ?? "y_connectors";
    const isActive = current === method;
    return (
      <button
        onClick={() => onSelect(arrId, method)}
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
              className={`${icon} text-base`}
              style={{ color: isActive ? "var(--color-build)" : "var(--color-ink-faint)" }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span
                className="text-xs font-extrabold"
                style={{ color: isActive ? "var(--color-build)" : "var(--color-ink)" }}
              >
                {label}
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
            <p className="text-[9px] leading-relaxed mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
              {description}
            </p>
            <div className="flex flex-wrap gap-1">
              {features.map((f) => (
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
  };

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
            Select Solar Array Connection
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
          Choose how each array's parallel strings are combined before reaching the charge controller.
          This affects fusing and cable sizing.
        </p>
        <div className="space-y-4">
          {combinable.map((arr) => (
            <div key={arr.id} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold" style={{ color: "var(--color-ink)" }}>
                  {arr.name}
                </span>
                <span
                  className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: "var(--color-surface-subtle)",
                    color: "var(--color-ink-faint)",
                  }}
                >
                  {arr.parallelCount} parallel strings
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {arrayOption(
                  arr.id,
                  "y_connectors",
                  "Y connectors only",
                  "Waterproof Y-branch connectors with no per-string fusing. Safe for 2 strings (panels handle 2× Isc reverse current).",
                  "ri-split-cells-horizontal",
                  ["No extra hardware", "Plug-and-play", "2 strings only"]
                )}
                {arrayOption(
                  arr.id,
                  "mc4_inline_fuse",
                  "MC4 inline fuses",
                  "MC4 inline fuse holders on each string, then Y connectors combine. Best value for 2–3 strings — each string individually fused without a combiner box. Buy Staubli or Amphenol, not generic.",
                  "ri-shield-flash-line",
                  ["Per-string fusing", "No combiner box needed", "2–3 strings ideal"]
                )}
                {arrayOption(
                  arr.id,
                  "combiner_box",
                  "Combiner box",
                  "All strings routed to a fused combiner box with built-in overcurrent protection. Best for 3+ strings with proper DIN-mount DC fuses.",
                  "ri-stack-line",
                  ["Per-string fusing", "Weatherproof enclosure", "3+ strings ideal"]
                )}
              </div>
              {arr.parallelCount >= 3 &&
                (perArrayConnectionMethod?.[arr.id] ?? "y_connectors") === "y_connectors" && (
                  <div
                    className="flex items-start gap-2 rounded-lg p-2"
                    style={{
                      background: "color-mix(in srgb, var(--color-warning) 8%, transparent)",
                      border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
                    }}
                  >
                    <i
                      className="ri-error-warning-line text-xs mt-0.5 flex-shrink-0"
                      style={{ color: "var(--color-warning)" }}
                    />
                    <p
                      className="text-[9px] leading-relaxed"
                      style={{ color: "var(--color-warning)" }}
                    >
                      3+ parallel strings without fusing — fire risk. Use MC4 inline fuses
                      ($15 per string) or a combiner box.
                    </p>
                  </div>
                )}
            </div>
          ))}
          {combinable.length === 0 && (
            <p className="text-[10px] text-center py-4" style={{ color: "var(--color-ink-muted)" }}>
              No arrays with parallel strings need combining.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}