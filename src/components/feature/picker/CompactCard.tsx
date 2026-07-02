/**
 * CompactCard — 3-layer simplified product card
 *
 * Layer 1: Identity row (icon + model name + brand + status dot)
 * Layer 2: Context row (sizing badge OR compat summary — mode-aware)
 * Layer 3: Action hint (chevron or "Added" checkmark)
 *
 * Everything else (specs, warnings, community proof, capability badges)
 * moves to a hover/tap detail panel to reduce cognitive load.
 *
 * Color rules: NO hardcoded hex. All colors use CSS custom properties.
 * Status dot: success (compatible), muted (added), danger (mismatch only).
 * Category identity: icon shape, not color.
 */
import { useState, memo, useCallback } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { getPrimaryCapability, CAPABILITY_LABELS } from "@/lib/productCapabilities";
import { isVoltageCompatible } from "@/lib/voltageFilter";
import { getConnectivityPills } from "@/lib/connectivityHelpers";
import CommunityProductPhotoModal from "../CommunityProductPhotoModal";

// ── Detail panel — all the extra info ─────────────────────────────────────
function DetailPanel({
  item,
  onClose,
}: {
  item: ComponentResult;
  onClose: () => void;
}) {
  const specs = item.specs ?? [];
  const keySpecs = specs.slice(0, 8);

  return (
    <div
      className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border p-4 space-y-3 animate-fade-up"
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-surface-border)",
        boxShadow: "var(--shadow-lg)",
      }}
    >
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Full specs
        </p>
        <button
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      {/* Capabilities */}
      {item.capabilities && item.capabilities.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {item.capabilities.map((cap) => {
            const meta = CAPABILITY_LABELS[cap];
            if (!meta) return null;
            return (
              <span
                key={cap}
                className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md"
                style={{
                  background: "var(--color-surface-muted)",
                  color: "var(--color-ink-muted)",
                }}
              >
                <i className={`${meta.icon} text-[8px]`} />
                {meta.label}
              </span>
            );
          })}
        </div>
      )}

      {/* Key specs */}
      {keySpecs.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5">
          {keySpecs.map((spec) => (
            <div key={spec.spec_key} className="rounded-lg px-2.5 py-2" style={{ background: "var(--color-surface-alt)" }}>
              <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                {spec.spec_key.replace(/_/g, " ")}
              </p>
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                {spec.spec_value != null ? `${spec.spec_value}${spec.unit ?? ""}` : spec.spec_text ?? "—"}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Ecosystem warnings */}
      {item.ecosystemWarnings && item.ecosystemWarnings.length > 0 && (
        <div
          className="rounded-lg px-3 py-2.5"
          style={{
            background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-danger) 18%, var(--color-border))",
          }}
        >
          <p className="text-[10px] font-semibold" style={{ color: "var(--color-danger)" }}>
            <i className="ri-error-warning-line mr-1" />
            {item.ecosystemWarnings[0].message}
          </p>
        </div>
      )}

      {/* Community confidence */}
      {item.tier !== "verified" && (
        <div className="flex items-center gap-1.5">
          <div className="flex -space-x-1">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-4 h-4 rounded-full border-2"
                style={{
                  background: "var(--color-surface-muted)",
                  borderColor: "var(--color-card)",
                  animationDelay: `${i * 0.1}s`,
                }}
              />
            ))}
          </div>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
            Community data — not yet verified by spec team
          </p>
        </div>
      )}
    </div>
  );
}

// ── Context row — mode-aware ───────────────────────────────────────────────
function ContextRow({
  item,
  mode,
  inventorySummary,
  systemVoltage,
}: {
  item: ComponentResult;
  mode: "sizing" | "verification";
  inventorySummary?: {
    batteryTargetAh?: number;
    targetBatteryAh?: number;
    solarTargetW?: number;
    targetSolarW?: number;
    peakLoadW?: number;
  };
  systemVoltage?: number;
}) {
  const caps = item.capabilities ?? [];

  if (mode === "sizing" && inventorySummary) {
    // Sizing mode: show how this product fills the gap
    if (caps.includes("battery_storage") && item.capacity_ah) {
      const target = inventorySummary.batteryTargetAh ?? inventorySummary.targetBatteryAh ?? 0;
      if (target > 0) {
        const ratio = item.capacity_ah / target;
        const label = Math.abs(ratio - 1) < 0.15
          ? `${item.capacity_ah}Ah — hits your ${target}Ah target`
          : ratio < 1
          ? `${item.capacity_ah}Ah — ${Math.round(ratio * 100)}% of target`
          : `${item.capacity_ah}Ah — ${Math.round((ratio - 1) * 100)}% over target`;
        return (
          <p className="text-[9px] font-semibold" style={{ color: "var(--color-primary)" }}>
            <i className="ri-crosshair-2-line mr-0.5" />
            {label}
          </p>
        );
      }
    }
    if (caps.includes("solar_generation") && (item.continuous_watts ?? item.watt_peak_wp)) {
      const w = item.continuous_watts ?? item.watt_peak_wp ?? 0;
      const target = inventorySummary.solarTargetW ?? inventorySummary.targetSolarW ?? 0;
      if (target > 0 && w > 0) {
        return (
          <p className="text-[9px] font-semibold" style={{ color: "var(--color-primary)" }}>
            <i className="ri-sun-line mr-0.5" />
            {w}W — {Math.round((w / target) * 100)}% of your {target}W target
          </p>
        );
      }
    }
    if (caps.includes("ac_inversion") && item.continuous_watts && inventorySummary.peakLoadW) {
      const covers = item.continuous_watts >= inventorySummary.peakLoadW;
      return (
        <p className="text-[9px] font-semibold" style={{ color: covers ? "var(--color-success)" : "var(--color-ink-faint)" }}>
          <i className={`${covers ? "ri-check-line" : "ri-close-line"} mr-0.5`} />
          {item.continuous_watts}W — {covers ? "covers" : "below"} your {inventorySummary.peakLoadW}W peak
        </p>
      );
    }
  }

  if (mode === "verification" && systemVoltage) {
    // Verification mode: show voltage match + chain fit
    const voltageOk = isVoltageCompatible(item, systemVoltage);
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
          style={{
            background: voltageOk
              ? "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))"
              : "color-mix(in srgb, var(--color-danger) 10%, var(--color-surface))",
            color: voltageOk ? "var(--color-success)" : "var(--color-danger)",
          }}
        >
          {systemVoltage}V {voltageOk ? "✓" : "✗"}
        </span>
        {item.voltage_v && (
          <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
            Rated {item.voltage_v}V
          </span>
        )}
      </div>
    );
  }

  // Fallback: show key spec pill
  const pill = (() => {
    if (item.capacity_ah) return `${item.capacity_ah}Ah`;
    if (item.continuous_watts) return `${item.continuous_watts}W`;
    if (item.mppt_charge_current_a) return `${item.mppt_charge_current_a}A`;
    if (item.watt_peak_wp) return `${item.watt_peak_wp}Wp`;
    return null;
  })();

  if (!pill) return null;
  return (
    <p className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
      {pill}
    </p>
  );
}

// ── Status dot ────────────────────────────────────────────────────────────
function StatusDot({
  item,
  existingProductIds,
  systemVoltage,
}: {
  item: ComponentResult;
  existingProductIds: string[];
  systemVoltage?: number;
}) {
  const isAdded = existingProductIds.includes(item.id);
  const hasMismatch = item.ecosystemWarnings && item.ecosystemWarnings.length > 0;
  const isVoltageOk = !systemVoltage || isVoltageCompatible(item, systemVoltage);

  if (isAdded) {
    return (
      <div
        className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
        style={{ background: "color-mix(in srgb, var(--color-ink-muted) 15%, var(--color-surface))" }}
        title="Already added"
      >
        <i className="ri-check-line text-[8px]" style={{ color: "var(--color-ink-muted)" }} />
      </div>
    );
  }
  if (hasMismatch || !isVoltageOk) {
    return (
      <div
        className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
        style={{ background: "color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))" }}
        title="Compatibility issue"
      >
        <i className="ri-error-warning-line text-[8px]" style={{ color: "var(--color-danger)" }} />
      </div>
    );
  }
  return (
    <div
      className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
      style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}
      title="Compatible"
    >
      <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-success)" }} />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────
interface Props {
  item: ComponentResult;
  isFocused?: boolean;
  onClick: () => void;
  systemVoltage?: number;
  existingProductIds?: string[];
  mode?: "sizing" | "verification";
  inventorySummary?: {
    batteryTargetAh?: number;
    targetBatteryAh?: number;
    solarTargetW?: number;
    targetSolarW?: number;
    peakLoadW?: number;
  };
}

function CompactCard({
  item,
  isFocused,
  onClick,
  systemVoltage,
  existingProductIds = [],
  mode = "sizing",
  inventorySummary,
}: Props) {
  const [showDetail, setShowDetail] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [holdTimer, setHoldTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const primaryCap = getPrimaryCapability(item.capabilities);
  const capMeta = primaryCap ? CAPABILITY_LABELS[primaryCap] : null;

  // Long-press to show detail panel
  const handlePointerDown = useCallback(() => {
    const t = setTimeout(() => setShowDetail(true), 500);
    setHoldTimer(t);
  }, []);
  const handlePointerUp = useCallback(() => {
    if (holdTimer) clearTimeout(holdTimer);
    setHoldTimer(null);
  }, [holdTimer]);

  return (
    <>
      <div className="relative">
        <button
          onClick={onClick}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
          style={{
            background: "var(--color-card)",
            borderColor: isFocused
              ? "color-mix(in srgb, var(--color-primary) 50%, var(--color-surface-border))"
              : "var(--color-surface-border)",
            outline: isFocused
              ? "2px solid color-mix(in srgb, var(--color-primary) 30%, transparent)"
              : "none",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor =
              "color-mix(in srgb, var(--color-primary) 30%, var(--color-surface-border))";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = isFocused
              ? "color-mix(in srgb, var(--color-primary) 50%, var(--color-surface-border))"
              : "var(--color-surface-border)";
          }}
        >
          {/* Layer 1 — Icon */}
          <div
            className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg relative overflow-hidden"
            style={{ background: "var(--color-surface-alt)" }}
          >
            {item.image_url ? (
              <img src={item.image_url} alt="" className="w-7 h-7 object-contain rounded" loading="lazy" />
            ) : capMeta ? (
              <i className={`${capMeta.icon} text-sm`} style={{ color: "var(--color-ink-muted)" }} />
            ) : (
              <i className="ri-cpu-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            )}
            {/* Suggest photo — hover only */}
            <button
              onClick={(e) => { e.stopPropagation(); setShowPhotoModal(true); }}
              className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
              style={{ background: "color-mix(in srgb, var(--color-ink) 40%, transparent)" }}
              title="Suggest photo"
            >
              <i className="ri-camera-line text-[10px]" style={{ color: "white" }} />
            </button>
          </div>

          {/* Layer 1 — Identity text */}
          <div className="flex-1 min-w-0 space-y-0.5">
            {/* Brand on its own row — always visible */}
            <p className="text-[9px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
              {item.brand}
            </p>
            {/* Model number on its own row with title for overflow */}
            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }} title={item.model_name}>
              {item.model_name}
            </p>
            {item.sku && (
              <p className="text-[8px] font-mono truncate" style={{ color: "var(--color-ink-faint)", letterSpacing: "0.02em" }}>
                {item.sku}
              </p>
            )}
            {/* Connectivity pills */}
            {(() => {
              const cp = getConnectivityPills(item.monitoringConnectivity ?? item.monitoring_connectivity);
              if (cp.length === 0) return null;
              return (
                <div className="flex items-center gap-1 flex-wrap">
                  {cp.map((p) => (
                    <span
                      key={p.label}
                      className="text-[8px] font-bold px-1 py-0.5 rounded-md flex items-center gap-0.5"
                      style={{ background: `${p.color}14`, color: p.color }}
                    >
                      <i className={`${p.icon} text-[7px]`} />
                      {p.label}
                    </span>
                  ))}
                </div>
              );
            })()}
            {/* Layer 2 — Context row */}
            <ContextRow
              item={item}
              mode={mode}
              inventorySummary={inventorySummary}
              systemVoltage={systemVoltage}
            />
          </div>

          {/* Layer 1 — Status dot */}
          <StatusDot
            item={item}
            existingProductIds={existingProductIds}
            systemVoltage={systemVoltage}
          />

          {/* Layer 3 — Action hint */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); setShowDetail((v) => !v); }}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer opacity-0 group-hover:opacity-100 transition-all"
              style={{
                background: "var(--color-surface-alt)",
                color: "var(--color-ink-faint)",
              }}
              title="View full specs"
            >
              <i className="ri-information-line text-[10px]" />
            </button>
            <i className="ri-arrow-right-s-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
          </div>
        </button>

        {/* Detail panel */}
        {showDetail && (
          <DetailPanel item={item} onClose={() => setShowDetail(false)} />
        )}
      </div>

      <CommunityProductPhotoModal
        product={{
          id: item.id,
          brand: item.brand,
          model_name: item.model_name,
          currentImageUrl: item.image_url,
        }}
        isOpen={showPhotoModal}
        onClose={() => setShowPhotoModal(false)}
      />
    </>
  );
}

export default memo(CompactCard);