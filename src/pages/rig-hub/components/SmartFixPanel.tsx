/**
 * SmartFixPanel — Context-aware gap resolution panel
 *
 * When user clicks "Fix" on any gap, this panel opens and shows:
 * 1. What we already know about their rig (green checks)
 * 2. What's still missing to resolve this gap (red X + direct action)
 * 3. What to add next (intelligent cascading suggestions)
 * 4. Fallback: Ask Watt button
 *
 * The goal: never dump the user on a blank form. Always show context.
 */

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  OffGridSystem, LocationProfile, getDisplayName,
} from "@/lib/systemData";
import { type ReadinessGap } from "@/hooks/useRigReadiness";
import { systemHasDcdc } from "@/lib/componentsBridge";
import type { AtomicInventory, AtomicSolarArray } from "@/lib/atomicComponents";

interface Props {
  gap: ReadinessGap;
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  dcWh: number;
  acWh: number;
  loadsCount: number;
  remainingGaps: ReadinessGap[];
  onClose: () => void;
  onLogDevice: (categoryId: string) => void;
  onSwitchTab: (tab: string) => void;
  onAcknowledge: (gapId: string) => void;
  onAskWatt: (prefill: string) => void;
}

const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aLight: "color-mix(in srgb, var(--color-build) 10%, transparent)",
  aText: "var(--color-build)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
};

/* ═══════════════════════════════════════════════════════════════
   CHECKLIST ITEM
   ═══════════════════════════════════════════════════════════════ */
interface CheckItem {
  label: string;
  status: "known" | "missing" | "partial";
  value?: string;
  action?: {
    label: string;
    onClick: () => void;
    type: "tab" | "drawer" | "link" | "watt";
    path?: string;
  };
}

/* ═══════════════════════════════════════════════════════════════
   BUILD CHECKLIST FOR ANY GAP
   ═══════════════════════════════════════════════════════════════ */
function buildChecklist(
  gap: ReadinessGap,
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
  dcWh: number,
  acWh: number,
  loadsCount: number,
  onLogDevice: (categoryId: string) => void,
  onSwitchTab: (tab: string) => void,
  onAskWatt: (prefill: string) => void,
): CheckItem[] {
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
  const items: CheckItem[] = [];

  switch (gap.id) {
    /* ── Grouped Rig Identity ── */
    case "rig-identity-incomplete":
      items.push(
        { label: "Vehicle make", status: system.vehicleMake ? "known" : "missing", value: system.vehicleMake || undefined, action: !system.vehicleMake ? { label: "Add make", onClick: () => onSwitchTab("rig"), type: "tab" } : undefined },
        { label: "Vehicle model", status: system.vehicleModel ? "known" : "missing", value: system.vehicleModel || undefined, action: !system.vehicleModel ? { label: "Add model", onClick: () => onSwitchTab("rig"), type: "tab" } : undefined },
        { label: "Vehicle year", status: system.vehicleYear ? "known" : "partial", value: system.vehicleYear || undefined, action: !system.vehicleYear ? { label: "Add year", onClick: () => onSwitchTab("rig"), type: "tab" } : undefined },
      );
      break;

    /* ── Grouped Solar Mounting ── */
    case "solar-mounting-incomplete": {
      const aiRaw = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
      const arrays: AtomicSolarArray[] = aiRaw?.solarArrays ?? [];
      const firstArr = arrays.length > 0 ? arrays[0] : null;
      // Prefer atomic inventory for mounting data
      const hasMountType = !!(firstArr?.mountType ?? firstArr?.mounting ?? system.panelMountType);
      const hasTilt = firstArr?.tiltAngle != null || system.panelTilt != null;
      const hasAzimuth = firstArr?.azimuth != null || system.roofDirection != null;
      const hasShade = !!(firstArr?.shadeLevel ?? system.shadeRisk);
      const mountVal = firstArr?.mountType ?? firstArr?.mounting ?? system.panelMountType ?? undefined;
      const tiltVal = firstArr?.tiltAngle ?? system.panelTilt;
      const azimuthVal = firstArr?.azimuth ?? system.roofDirection;
      const shadeVal = firstArr?.shadeLevel ?? system.shadeRisk ?? undefined;
      items.push(
        { label: "Panel mount type", status: hasMountType ? "known" : "missing", value: mountVal !== undefined ? String(mountVal).replace("_", " ") : undefined, action: !hasMountType ? { label: "Set mount", onClick: () => onSwitchTab("setup"), type: "tab" } : undefined },
        { label: "Panel tilt angle", status: hasTilt ? "known" : "missing", value: tiltVal != null ? `${tiltVal}°` : undefined, action: !hasTilt ? { label: "Set tilt", onClick: () => onSwitchTab("setup"), type: "tab" } : undefined },
        { label: "Roof direction", status: hasAzimuth ? "known" : "missing", value: azimuthVal != null ? `${azimuthVal}°` : undefined, action: !hasAzimuth ? { label: "Set direction", onClick: () => onSwitchTab("setup"), type: "tab" } : undefined },
        { label: "Shade risk", status: hasShade ? "known" : "partial", value: shadeVal !== undefined ? String(shadeVal) : undefined, action: !hasShade ? { label: "Set shade", onClick: () => onSwitchTab("setup"), type: "tab" } : undefined },
      );
      break;
    }

    /* ── Battery gaps ── */
    case "no-battery":
      items.push(
        { label: "System voltage", status: "known", value: `${system.voltage}V` },
        { label: "Daily energy need", status: loadsCount > 0 ? "known" : "missing", value: loadsCount > 0 ? `${Math.round(dcWh + acWh)}Wh` : undefined, action: loadsCount === 0 ? { label: "Add loads first", onClick: () => onSwitchTab("loads"), type: "tab" } : undefined },
        { label: "Battery bank", status: "missing", action: { label: "Add battery", onClick: () => onLogDevice("power_storage"), type: "drawer" } },
      );
      break;

    /* ── Solar panel gaps ── */
    case "no-panels":
      items.push(
        { label: "System voltage", status: "known", value: `${system.voltage}V` },
        { label: "Battery capacity", status: ec.battery ? "known" : "missing", value: ec.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : undefined, action: !ec.battery ? { label: "Add battery first", onClick: () => onLogDevice("power_storage"), type: "drawer" } : undefined },
        { label: "Daily energy need", status: loadsCount > 0 ? "known" : "missing", value: loadsCount > 0 ? `${Math.round(dcWh + acWh)}Wh` : undefined },
        { label: "Camping location", status: locationProfile ? "known" : "missing", value: locationProfile?.locationName?.split(",")[0], action: !locationProfile ? { label: "Set location", onClick: () => onSwitchTab("location"), type: "tab" } : undefined },
        { label: "Solar panels", status: "missing", action: { label: "Add panels", onClick: () => onLogDevice("power_generation"), type: "drawer" } },
      );
      break;

    /* ── MPPT gaps ── */
    case "no-mppt":
      items.push(
        { label: "Solar array", status: "known", value: ec.panels ? `${ec.panels.watts * ec.panels.qty}W` : undefined },
        { label: "Panel V\u006fc (open circuit)", status: ec.panels?.voc ? "known" : "partial", value: ec.panels?.voc ? `${ec.panels.voc}V` : "Add panel specs", action: !ec.panels?.voc ? { label: "Edit panel specs", onClick: () => onLogDevice("power_generation"), type: "drawer" } : undefined },
        { label: "Panel I\u0073c (short circuit)", status: ec.panels?.isc ? "known" : "partial", value: ec.panels?.isc ? `${ec.panels.isc}A` : "Add panel specs" },
        { label: "Battery voltage", status: ec.battery ? "known" : "missing", value: ec.battery ? `${ec.battery.voltageV}V` : undefined, action: !ec.battery ? { label: "Add battery", onClick: () => onLogDevice("power_storage"), type: "drawer" } : undefined },
        { label: "MPPT charge controller", status: "missing", action: { label: "Add MPPT", onClick: () => onLogDevice("solar_charging"), type: "drawer" } },
      );
      break;

    /* ── Inverter gaps ── */
    case "no-inverter":
      items.push(
        { label: "Battery bank", status: ec.battery ? "known" : "missing", value: ec.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : undefined, action: !ec.battery ? { label: "Add battery first", onClick: () => onLogDevice("power_storage"), type: "drawer" } : undefined },
        { label: "AC loads", status: "known", value: `${acWh}Wh/day` },
        { label: "Peak AC draw", status: "partial", value: "Check loads tab" },
        { label: "Inverter", status: "missing", action: { label: "Add inverter", onClick: () => onLogDevice("power_conversion"), type: "drawer" } },
      );
      break;

    /* ── DC-DC gaps ── */
    case "no-dcdc": {
      const hasAlt = !!(system.alternator?.hasAlternator || systemHasDcdc(system));
      items.push(
        { label: "Alternator fitted", status: hasAlt ? "known" : "missing", value: hasAlt ? "Yes" : "Not set", action: !hasAlt ? { label: "Set alternator", onClick: () => onSwitchTab("components"), type: "tab" } : undefined },
        { label: "Battery bank", status: ec.battery ? "known" : "missing", value: ec.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : undefined },
        { label: "DC-DC charger", status: "missing", action: { label: "Add DC-DC", onClick: () => onLogDevice("dc_charging"), type: "drawer" } },
      );
      break;
    }

    /* ── Location gaps ── */
    case "no-location":
      items.push(
        { label: "System voltage", status: "known", value: `${system.voltage}V` },
        { label: "Battery capacity", status: ec.battery ? "known" : "partial", value: ec.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : "Add for full analysis" },
        { label: "Solar array", status: ec.panels ? "known" : "partial", value: ec.panels ? `${ec.panels.watts * ec.panels.qty}W` : "Add for coverage calc" },
        { label: "Daily loads", status: loadsCount > 0 ? "known" : "partial", value: loadsCount > 0 ? `${Math.round(dcWh + acWh)}Wh` : "Add for autonomy calc" },
        { label: "Camping location", status: "missing", action: { label: "Set location", onClick: () => onSwitchTab("location"), type: "tab" } },
      );
      break;

    /* ── Generic fallback ── */
    default:
      items.push(
        { label: "System voltage", status: "known", value: `${system.voltage}V` },
        { label: "Battery", status: ec.battery ? "known" : "missing", value: ec.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : undefined, action: !ec.battery ? { label: "Add battery", onClick: () => onLogDevice("power_storage"), type: "drawer" } : undefined },
        { label: "Solar panels", status: ec.panels ? "known" : "missing", value: ec.panels ? `${ec.panels.watts * ec.panels.qty}W` : undefined, action: !ec.panels ? { label: "Add panels", onClick: () => onLogDevice("power_generation"), type: "drawer" } : undefined },
        { label: "Loads", status: loadsCount > 0 ? "known" : "missing", value: loadsCount > 0 ? `${loadsCount} items` : undefined, action: loadsCount === 0 ? { label: "Add loads", onClick: () => onSwitchTab("loads"), type: "tab" } : undefined },
        { label: "Location", status: locationProfile ? "known" : "missing", value: locationProfile?.locationName?.split(",")[0], action: !locationProfile ? { label: "Set location", onClick: () => onSwitchTab("location"), type: "tab" } : undefined },
      );
  }

  return items;
}

/* ═══════════════════════════════════════════════════════════════
   CASCADING NEXT SUGGESTION
   After fixing this gap, what should they tackle next?
   ═══════════════════════════════════════════════════════════════ */
function getCascadingSuggestion(
  gapId: string,
  system: OffGridSystem,
  remainingGaps: ReadinessGap[],
): { title: string; message: string; action: string; onClick: (() => void) | null } | null {
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };

  // If there are more gaps, suggest the next most important one
  const nextGap = remainingGaps.find((g) => g.id !== gapId);
  if (nextGap) {
    return {
      title: `Next: ${nextGap.title}`,
      message: nextGap.message,
      action: nextGap.fixLabel ?? "Fix next",
      onClick: null, // handled by parent re-opening with next gap
    };
  }

  // If this was the last gap, suggest what's still incomplete
  // For grouped rig identity gap, suggest solar mounting if incomplete
  if (gapId === "rig-identity-incomplete") {
    if (!system.panelMountType || system.panelTilt == null || system.roofDirection == null) {
      return { title: "Next: Configure solar mounting", message: "Now add how your panels are mounted for accurate solar yield.", action: "Configure mounting", onClick: null };
    }
  }
  // For grouped solar mounting gap, suggest components if incomplete
  if (gapId === "solar-mounting-incomplete") {
    if (!ec.battery) {
      return { title: "Next: Add battery", message: "Your solar setup needs a battery bank to store that energy.", action: "Add battery", onClick: null };
    }
  }
  if (gapId === "no-battery" && !ec.panels) {
    return { title: "Next: Add solar panels", message: "Once your battery is in, size your solar array to keep it charged.", action: "Add panels", onClick: null };
  }
  if (gapId === "no-panels" && !ec.mppt && ec.panels) {
    return { title: "Next: Add MPPT", message: "Your panels need a charge controller to safely feed the battery.", action: "Add MPPT", onClick: null };
  }
  if ((gapId === "no-panels" || gapId === "no-mppt") && !ec.inverter && ec.battery) {
    return { title: "Next: Add inverter", message: "If you run any AC appliances, you'll need an inverter.", action: "Add inverter", onClick: null };
  }

  return null;
}

/* ═══════════════════════════════════════════════════════════════
   COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function SmartFixPanel({
  gap, system, locationProfile, dcWh, acWh, loadsCount, remainingGaps,
  onClose, onLogDevice, onSwitchTab, onAcknowledge, onAskWatt,
}: Props) {
  const [justAcknowledged, setJustAcknowledged] = useState(false);

  const checklist = useMemo(
    () => buildChecklist(gap, system, locationProfile, dcWh, acWh, loadsCount, onLogDevice, onSwitchTab, onAskWatt),
    [gap, system, locationProfile, dcWh, acWh, loadsCount, onLogDevice, onSwitchTab, onAskWatt]
  );

  const nextSuggestion = useMemo(
    () => getCascadingSuggestion(gap.id, system, remainingGaps),
    [gap.id, system, remainingGaps]
  );

  const isCritical = gap.severity === "critical";
  const severityColor = isCritical ? P.critical : gap.severity === "important" ? P.a : P.inkFaint;
  const severityBg = isCritical ? P.criticalBg : gap.severity === "important" ? P.aSoft : "transparent";
  const severityLabel = isCritical ? "Critical" : gap.severity === "important" ? "Important" : "Optimise";

  const knownCount = checklist.filter((i) => i.status === "known").length;
  const missingCount = checklist.filter((i) => i.status === "missing").length;

  // Determine if fixPath is a tab ID or a real route
  const TAB_IDS = new Set(["overview", "rig", "location", "loads", "components", "hardware", "tasks", "maintenance", "journal", "photos", "shopping", "monitoring", "setup"]);
  const isTabId = gap.fixPath ? TAB_IDS.has(gap.fixPath) : false;

  return (
    <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative w-full sm:max-w-lg max-h-[85vh] sm:rounded-2xl border overflow-hidden flex flex-col"
        style={{
          background: P.bg,
          borderColor: P.border,
          animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b flex-shrink-0" style={{ borderColor: P.border, background: severityBg }}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full" style={{ background: isCritical ? `${P.critical}15` : `${severityColor}15`, color: severityColor }}>
                  {severityLabel}
                </span>
                <span className="text-[9px]" style={{ color: P.inkFaint }}>
                  {knownCount} known · {missingCount} missing
                </span>
              </div>
              <h2 className="text-sm font-extrabold" style={{ color: P.ink }}>{gap.title}</h2>
              <p className="text-xs leading-relaxed mt-1" style={{ color: P.inkMuted }}>{gap.message}</p>
            </div>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer"
              style={{ background: P.surface }}
            >
              <i className="ri-close-line text-sm" style={{ color: P.inkMuted }} />
            </button>
          </div>
        </div>

        {/* Checklist */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: P.inkFaint }}>What we know · What we need</p>
          <div className="flex flex-col gap-2">
            {checklist.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 rounded-xl border"
                style={{
                  background: item.status === "missing" ? `${severityColor}06` : item.status === "partial" ? `${P.a}04` : P.surface,
                  borderColor: item.status === "missing" ? `${severityColor}15` : item.status === "partial" ? `${P.a}10` : P.border,
                }}
              >
                {/* Status icon */}
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5">
                  {item.status === "known" && <i className="ri-check-line text-xs" style={{ color: P.ok }} />}
                  {item.status === "missing" && <i className="ri-close-line text-xs" style={{ color: P.critical }} />}
                  {item.status === "partial" && <i className="ri-alert-line text-xs" style={{ color: P.a }} />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold" style={{ color: P.ink }}>{item.label}</p>
                    {item.value && (
                      <span className="text-[10px] font-bold flex-shrink-0" style={{ color: item.status === "known" ? P.ok : P.inkMuted }}>
                        {item.value}
                      </span>
                    )}
                  </div>
                  {item.action && (
                    <button
                      onClick={() => { onClose(); item.action!.onClick(); }}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
                      style={{
                        background: item.status === "missing" ? severityColor : P.a,
                        color: "#fff",
                      }}
                    >
                      {item.action.label} <i className="ri-arrow-right-line text-[9px]" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Cascading suggestion */}
          {nextSuggestion && (
            <div className="mt-4 p-3 rounded-xl border" style={{ background: P.aSoft, borderColor: `${P.a}30` }}>
              <div className="flex items-center gap-2 mb-1">
                <i className="ri-arrow-right-circle-line text-xs" style={{ color: P.aText }} />
                <p className="text-xs font-bold" style={{ color: P.aText }}>{nextSuggestion.title}</p>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: P.inkMuted }}>{nextSuggestion.message}</p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t flex-shrink-0" style={{ borderColor: P.border, background: P.surface }}>
          <div className="flex flex-col gap-2.5">
            {/* Primary: Ask Watt with context */}
            <button
              onClick={() => onAskWatt(`Help me fix "${gap.title}" on my ${getDisplayName(system)}. Here's what I know: ${checklist.filter((i) => i.status === "known").map((i) => i.label).join(", ")}.`)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: P.a }}
            >
              <i className="ri-robot-line" /> Ask Watt about this
            </button>

            {/* Secondary row */}
            <div className="flex items-center gap-2">
              {gap.fixPath && (
                <button
                  onClick={() => {
                    onClose();
                    if (isTabId) {
                      onSwitchTab(gap.fixPath!);
                    } else {
                      // Real route — navigate via window for external tools
                      window.open(gap.fixPath, "_self");
                    }
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  style={{ borderColor: P.border, color: P.inkMuted, background: P.bg }}
                >
                  <i className="ri-arrow-right-line text-[10px]" /> Go to {gap.fixLabel ?? "fix"}
                </button>
              )}

              {!justAcknowledged ? (
                <button
                  onClick={() => { setJustAcknowledged(true); onAcknowledge(gap.id); }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  style={{ borderColor: P.border, color: P.inkMuted, background: P.bg }}
                >
                  <i className="ri-check-line text-[10px]" /> I know what I'm doing
                </button>
              ) : (
                <span className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[11px] font-semibold" style={{ color: P.ok, background: P.okBg }}>
                  <i className="ri-check-double-line text-[10px]" /> Acknowledged
                </span>
              )}

              <button
                onClick={onClose}
                className="px-3 py-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                style={{ borderColor: P.border, color: P.inkFaint, background: P.bg }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}