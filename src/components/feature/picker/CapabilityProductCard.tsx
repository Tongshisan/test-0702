/**
 * CapabilityProductCard — Shows a product with capability badges
 * Phase 1-4 additions: compatibility badges, quick specs expand,
 * goal-aware sizing badges, community proof skeleton, memoization.
 */
import { useState, memo } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { getCapabilityBadges, getPrimaryCapability } from "@/lib/productCapabilities";
import CommunityProductPhotoModal from "../CommunityProductPhotoModal";
import CompatibilityBadge from "./CompatibilityBadge";
import QuickSpecStrip from "./QuickSpecStrip";
import SizeBadge from "./SizeBadge";
import CommunityProofSkeleton from "./CommunityProofSkeleton";

interface Props {
  item: ComponentResult;
  isFocused?: boolean;
  onClick: () => void;
  systemVoltage?: number;
  existingProductIds?: string[];
  inventorySummary?: {
    batteryTargetAh?: number;
    targetBatteryAh?: number;
    solarTargetW?: number;
    targetSolarW?: number;
    peakLoadW?: number;
  };
}

/**
 * Returns a dual-role pill config when a device performs more than one primary role.
 * Returns null for single-role devices.
 */
function getDualRolePill(item: ComponentResult): { label: string; icon: string; color: string } | null {
  const caps = item.capabilities ?? [];
  const cat = item.category ?? "";

  // 3-in-1: Inverter + AC Charger + MPPT (e.g. Renogy RIV2400 All-in-One)
  if (
    caps.includes("ac_inversion") &&
    caps.includes("ac_charging") &&
    caps.includes("mppt_charging")
  ) {
    return { label: "3-in-1 · Inverter + Charger + MPPT", icon: "ri-sparkling-2-line", color: "var(--color-learn)" };
  }

  // Inverter-Charger: inverter that also charges from shore power
  if (
    (cat === "inverter" || cat === "inverter_charger") &&
    caps.includes("ac_inversion") &&
    caps.includes("ac_charging")
  ) {
    return { label: "Inverter + AC Charger", icon: "ri-plug-2-line", color: "var(--color-build)" };
  }

  // DC-DC + MPPT dual-input charger (e.g. DCC50S, BCDC1250D, Enerdrive DC2DC with solar)
  if (
    cat === "dc_dc_charger" &&
    caps.includes("dc_dc_charging") &&
    caps.includes("mppt_charging")
  ) {
    return { label: "DC-DC + MPPT", icon: "ri-exchange-funds-line", color: "var(--color-success)" };
  }

  return null;
}

function CapabilityProductCard({
  item,
  isFocused,
  onClick,
  systemVoltage,
  existingProductIds = [],
  inventorySummary,
}: Props) {
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const badges = getCapabilityBadges(item.capabilities, item.specs);
  const primaryCap = getPrimaryCapability(item.capabilities);
  const capColor = primaryCap
    ? badges.find((b) => b.cap === primaryCap)?.color ?? "var(--color-ink-muted)"
    : "var(--color-ink-muted)";
  const dualRolePill = getDualRolePill(item);
  // Suppress capability badges that duplicate the dual-role pill (e.g. "Dual MPPT + DC-DC")
  const visibleBadges = dualRolePill
    ? badges.filter((b) => b.label !== "Dual MPPT + DC-DC")
    : badges;

  return (
    <>
      <button
        onClick={onClick}
        className="group flex flex-col gap-2 p-3 rounded-xl border text-left cursor-pointer transition-all w-full"
        style={{
          background: "var(--color-card)",
          borderColor: isFocused ? `${capColor}60` : "var(--color-surface-border)",
          outline: isFocused ? `2px solid ${capColor}40` : "none",
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${capColor}40`; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = isFocused ? `${capColor}60` : "var(--color-surface-border)"; }}
      >
        <div className="flex items-start gap-2.5">
          <div
            className="w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-md relative overflow-hidden"
            style={{ background: `${capColor}12` }}
          >
            {item.image_url ? (
              <img src={item.image_url} alt="" className="w-5 h-5 object-contain rounded" loading="lazy" />
            ) : primaryCap ? (
              <i className={`${badges.find((b) => b.cap === primaryCap)?.icon ?? "ri-cpu-line"} text-[10px]`} style={{ color: capColor }} />
            ) : (
              <i className="ri-cpu-line text-[10px]" style={{ color: capColor }} />
            )}
            {/* Suggest photo button */}
            <button
              onClick={(e) => { e.stopPropagation(); setShowPhotoModal(true); }}
              className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
              title="Suggest a better photo"
            >
              <div className="w-5 h-5 flex items-center justify-center rounded-full bg-white/90">
                <i className="ri-camera-line text-[10px]" style={{ color: "var(--color-forest)" }} />
              </div>
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {item.model_name}
              </p>
              <CompatibilityBadge
                item={item}
                systemVoltage={systemVoltage}
                existingProductIds={existingProductIds}
                compact
              />
            </div>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.brand}</p>
            {item.sku && (
              <p className="text-[9px] font-mono mt-0.5" style={{ color: "var(--color-ink-faint)", letterSpacing: "0.02em" }}>
                {item.sku}
              </p>
            )}
          </div>
        </div>

        {/* Dual-role pill */}
        {dualRolePill && (
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg w-full"
            style={{
              background: `color-mix(in srgb, ${dualRolePill.color} 8%, var(--color-surface))`,
              border: `1px solid color-mix(in srgb, ${dualRolePill.color} 22%, var(--color-border))`,
            }}
          >
            <i className={`${dualRolePill.icon} text-[10px] flex-shrink-0`} style={{ color: dualRolePill.color }} />
            <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: dualRolePill.color }}>
              {dualRolePill.label}
            </span>
          </div>
        )}

        {/* Goal-aware sizing badges */}
        <SizeBadge item={item} inventorySummary={inventorySummary} capColor={capColor} />

        {/* Quick spec expand strip */}
        <QuickSpecStrip item={item} capColor={capColor} />

        {/* Capability badges — trimmed */}
        {visibleBadges.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {visibleBadges.slice(0, 3).map((badge) => (
              <span
                key={badge.cap}
                className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap"
                style={{ background: `${badge.color}12`, color: badge.color }}
              >
                <i className={`${badge.icon} text-[8px]`} />
                {badge.detail ? `${badge.label} ${badge.detail}` : badge.label}
              </span>
            ))}
            {visibleBadges.length > 3 && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                +{visibleBadges.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Community proof skeleton */}
        <CommunityProofSkeleton show={item.tier !== "verified"} />

        {/* Ecosystem warnings */}
        {item.ecosystemWarnings && item.ecosystemWarnings.length > 0 && (
          <div className="flex items-start gap-1.5 rounded-lg px-2 py-1.5" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))" }}>
            <i className="ri-error-warning-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
            <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-danger)" }}>
              {item.ecosystemWarnings[0].message}
            </p>
          </div>
        )}

        {/* Key specs fallback */}
        {visibleBadges.length === 0 && item.voltage_v && (
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
              {item.voltage_v}V
            </span>
            {item.capacity_ah && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                {item.capacity_ah}Ah
              </span>
            )}
          </div>
        )}
      </button>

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

export default memo(CapabilityProductCard);