import { useState, memo } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import CommunityProductPhotoModal from "../CommunityProductPhotoModal";

export function getSpecPills(item: ComponentResult): Array<{ label: string; color: string }> {
  const color = "var(--color-sage)";
  const pills: Array<{ label: string; color: string }> = [];
  if (item.voltage_v != null) pills.push({ label: `${item.voltage_v}V`, color });
  if (item.capacity_ah != null) pills.push({ label: `${item.capacity_ah}Ah`, color });
  if (item.max_discharge_current_a != null) pills.push({ label: `${item.max_discharge_current_a}A max discharge`, color });
  if (item.continuous_watts != null) pills.push({ label: `${item.continuous_watts}W`, color });
  if (item.mppt_charge_current_a != null) pills.push({ label: `${item.mppt_charge_current_a}A MPPT`, color });
  if (item.output_current_a != null) pills.push({ label: `${item.output_current_a}A out`, color });
  if (item.peak_watts != null) pills.push({ label: `${item.peak_watts}W peak`, color });
  if (item.max_pv_voltage_v != null) pills.push({ label: `${item.max_pv_voltage_v}V max PV`, color });
  if (item.warranty_years != null) pills.push({ label: `${item.warranty_years}yr warranty`, color });
  if (item.smart_alternator_compatible === true) pills.push({ label: "Smart alt", color: "var(--color-success)" });
  return pills.slice(0, 3);
}

// ── Capability badge helpers ──────────────────────────────────────────────────

interface CapBadge { label: string; icon: string; color: string }

/** Derive capability badges from a ComponentResult's capabilities array (source of truth).
 *  No longer reads controller_type — that column is polluted with bogus 'mppt' values. */
function getCapabilityBadges(item: ComponentResult): CapBadge[] {
  const badges: CapBadge[] = [];
  const caps = item.capabilities ?? [];

  if (caps.length === 0) return badges;

  // ── Priority-ordered badge detection ──

  // 3-in-1 All-in-One (Inverter + Charger + MPPT)
  if (caps.includes("ac_inversion") && caps.includes("ac_charging") && caps.includes("mppt_charging")) {
    badges.push({ label: "3-in-1 All-in-One", icon: "ri-sparkling-2-line", color: "var(--color-learn)" });
  }
  // Inverter + AC Charger (inverter-charger, no MPPT)
  else if (caps.includes("ac_inversion") && caps.includes("ac_charging")) {
    badges.push({ label: "Inverter + Charger", icon: "ri-plug-2-line", color: "var(--color-build)" });
  }
  // Dual DC-DC + MPPT (e.g. DCC50S)
  else if (caps.includes("mppt_charging") && caps.includes("dc_dc_charging")) {
    badges.push({ label: "MPPT + DC-DC", icon: "ri-charging-pile-2-line", color: "var(--color-success)" });
  }
  // Pure MPPT
  else if (caps.includes("mppt_charging")) {
    badges.push({ label: "MPPT Solar", icon: "ri-sun-line", color: "var(--color-warning)" });
  }
  // Pure DC-DC
  else if (caps.includes("dc_dc_charging")) {
    badges.push({ label: "DC-DC (Vehicle)", icon: "ri-car-line", color: "var(--color-ink-muted)" });
  }

  // AC Inverter (only if not already caught by inverter-charger combo above)
  const alreadyHasInverterBadge = badges.some((b) =>
    b.label.includes("Inverter") || b.label.includes("All-in-One"),
  );
  if (caps.includes("ac_inversion") && !alreadyHasInverterBadge) {
    badges.push({ label: "AC Inverter", icon: "ri-flashlight-line", color: "var(--color-warning)" });
  }

  // AC Charging (standalone, not part of inverter-charger)
  const alreadyHasChargerBadge = badges.some((b) =>
    b.label.includes("Charger") || b.label.includes("All-in-One"),
  );
  if (caps.includes("ac_charging") && !alreadyHasChargerBadge) {
    badges.push({ label: "AC Charger", icon: "ri-plug-2-line", color: "var(--color-success)" });
  }

  // Solar generation
  if (caps.includes("solar_generation")) {
    badges.push({ label: "Solar Panel", icon: "ri-sun-line", color: "var(--color-warning)" });
  }

  // Battery storage
  if (caps.includes("battery_storage")) {
    badges.push({ label: "Battery", icon: "ri-battery-2-charge-line", color: "var(--color-success)" });
  }

  // Monitoring / shunt
  if (caps.includes("monitoring") || caps.includes("shunt") || caps.includes("monitoring_hub")) {
    badges.push({ label: "Monitoring", icon: "ri-dashboard-line", color: "var(--color-learn)" });
  }

  // Accessory
  if (caps.includes("accessory")) {
    badges.push({ label: "Accessory", icon: "ri-puzzle-line", color: "var(--color-ink-muted)" });
  }

  // Shared negative note
  if (item.shared_negative || item.sharedNegative) {
    badges.push({ label: "Common -", icon: "ri-node-tree", color: "var(--color-ink-muted)" });
  }

  return badges;
}

interface ProductCardProps {
  item: ComponentResult;
  isFocused: boolean;
  onClick: () => void;
  categoryColor: string;
  categoryIcon: string;
}

function ProductCard({
  item,
  isFocused,
  onClick,
  categoryColor,
  categoryIcon,
}: ProductCardProps) {
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const pills = getSpecPills(item);
  const capBadges = getCapabilityBadges(item);

  return (
    <>
      <button
        onClick={onClick}
        className="group flex items-center gap-3 p-2.5 rounded-xl border text-left cursor-pointer transition-all w-full"
        style={{
          background: isFocused ? `${categoryColor}08` : "var(--color-card)",
          borderColor: isFocused ? `${categoryColor}50` : "var(--color-surface-border)",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = `${categoryColor}40`;
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = isFocused
            ? `${categoryColor}50`
            : "var(--color-surface-border)";
        }}
      >
        <div
          className="w-14 h-14 flex-shrink-0 flex items-center justify-center rounded-lg relative overflow-hidden"
          style={{ background: `${categoryColor}12` }}
        >
          {item.image_url ? (
            <img src={item.image_url} alt="" className="w-12 h-12 object-contain rounded-md" loading="lazy" />
          ) : (
            <i className={`${categoryIcon} text-sm`} style={{ color: categoryColor }} />
          )}
          {/* Suggest photo button */}
          <button
            onClick={(e) => { e.stopPropagation(); setShowPhotoModal(true); }}
            className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
            title="Suggest a better photo"
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-full bg-white/90">
              <i className="ri-camera-line text-xs" style={{ color: "var(--color-forest)" }} />
            </div>
          </button>
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
            {item.model_name}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[10px] font-medium" style={{ color: "var(--color-ink-muted)" }}>
              {item.brand}
            </span>
            {item.sku && (
              <span className="text-[9px] font-mono" style={{ color: "var(--color-ink-faint)", letterSpacing: "0.02em" }}>
                {item.sku}
              </span>
            )}
            {/* Controller type badge for PWM products */}
            {item.controller_type === "pwm" && (
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>
                <i className="ri-pulse-line text-[8px]" />
                PWM
              </span>
            )}
            {/* Capability badges (new) */}
            {capBadges.map((badge) => (
              <span
                key={badge.label}
                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
                style={{ background: `${badge.color}12`, color: badge.color }}
              >
                <i className={`${badge.icon} text-[8px]`} />
                {badge.label}
              </span>
            ))}
            {/* Spec pills */}
            {capBadges.length === 0 && pills.map((pill) => (
              <span
                key={pill.label}
                className="text-[9px] font-semibold px-1 py-0.5 rounded-md"
                style={{ background: `${pill.color}12`, color: pill.color }}
              >
                {pill.label}
              </span>
            ))}
            {/* @ts-expect-error spec fields may exist on ComponentResult */}
            {item.spec_verified_at && (
              <span
                className="text-[8px] font-bold px-1 py-0.5 rounded-full flex items-center gap-0.5"
                style={{
                  background: item.spec_physics_check_passed ? "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" : "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))",
                  color: item.spec_physics_check_passed ? "var(--color-success)" : "var(--color-build)",
                }}
              >
                <i className={`${item.spec_physics_check_passed ? "ri-checkbox-circle-line" : "ri-time-line"} text-[8px]`} />
                {item.spec_physics_check_passed ? "Verified" : (item.spec_source || "Unverified")}
              </span>
            )}
          </div>

          {/* Shared negative info note */}
          {(item.shared_negative || item.sharedNegative) && (
            <p className="text-[9px] mt-0.5 flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
              <i className="ri-information-line text-[9px]" />
              Common negative terminal — PV and ALT share NEG
            </p>
          )}
        </div>

        <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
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

export default memo(ProductCard);