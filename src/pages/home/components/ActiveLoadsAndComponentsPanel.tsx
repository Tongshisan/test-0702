/**
 * ActiveLoadsAndComponentsPanel
 *
 * Two-tab panel shown below the Energy Flow diagram:
 * Tab 1: Active Loads — 6-hour rolling load planner
 * Tab 2: Active Components — toggle arrays/controllers on/off
 *
 * Deactivating a controller also deactivates its linked panels.
 * Inactive items appear greyed out in the flow.
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { AtomicInventory, AtomicSolarArray, AtomicChargeController } from "@/lib/atomicComponents";
import { arrayTotalW } from "@/lib/atomicComponents";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import SixHourLoadPlanner from "./SixHourLoadPlanner";

// ── Types ────────────────────────────────────────────────────────────────────

interface Props {
  briefing: RigBriefingState;
}

// ── Component activation helpers ─────────────────────────────────────────────

function mountingIcon(mounting: AtomicSolarArray["mounting"]): string {
  switch (mounting) {
    case "roof_fixed": return "ri-home-4-line";
    case "tilt": return "ri-sun-line";
    case "portable": return "ri-suitcase-line";
    case "ground": return "ri-landscape-line";
    default: return "ri-flashlight-line";
  }
}

function controllerTypeLabel(type: AtomicChargeController["controllerType"]): string {
  switch (type) {
    case "mppt": return "MPPT";
    case "pwm": return "PWM";
    case "dual_mppt": return "Dual MPPT";
    case "mppt_dcdc": return "MPPT + DC-DC";
    case "mppt_dcdc_ac": return "MPPT + DC-DC + AC";
    case "mppt_ac": return "MPPT + AC";
    case "mppt_ac_inv": return "MPPT + AC + Inverter";
    case "dcdc": return "DC-DC";
    case "dcdc_ac": return "DC-DC + AC";
    case "ac_charger": return "AC Charger";
    case "power_hub": return "Power Hub";
    default: return "Controller";
  }
}

interface ToggleRowProps {
  icon: string; label: string; sublabel: string; value: string;
  active: boolean; isPortable?: boolean; dimmed?: boolean;
  onChange: (v: boolean) => void; disabled?: boolean;
}

function ToggleRow({ icon, label, sublabel, value, active, isPortable, dimmed, onChange, disabled }: ToggleRowProps) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 transition-all rounded-xl"
      style={{
        background: dimmed ? "var(--color-surface-muted)" : active ? "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface-muted))" : "var(--color-surface-muted)",
        border: `1px solid ${dimmed ? "var(--color-border-light)" : active ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border-light))" : "var(--color-border-light)"}`,
        opacity: disabled ? 0.5 : 1,
      }}>
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: dimmed ? "var(--color-surface)" : active ? "color-mix(in srgb, var(--color-warning) 15%, transparent)" : "var(--color-surface)" }}>
        <i className={`${icon} text-sm`} style={{ color: dimmed ? "var(--color-ink-faint)" : active ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-xs font-bold truncate" style={{ color: dimmed ? "var(--color-ink-faint)" : "var(--color-ink)" }}>{label}</p>
          {isPortable && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-cool) 12%, transparent)", color: "var(--color-cool)" }}>PORTABLE</span>
          )}
        </div>
        <p className="text-[10px] mt-0.5 truncate" style={{ color: "var(--color-ink-faint)" }}>{sublabel}</p>
      </div>
      <span className="text-xs font-black tabular-nums flex-shrink-0" style={{ color: active ? "var(--color-warning)" : "var(--color-ink-faint)" }}>{value}</span>
      <button onClick={() => !disabled && onChange(!active)} disabled={disabled}
        className="relative flex-shrink-0 cursor-pointer" style={{ width: "36px", height: "20px" }}
        aria-label={active ? "Mark as inactive" : "Mark as active"}>
        <span className="absolute inset-0 rounded-full" style={{ background: active ? "var(--color-warning)" : "var(--color-border)", transition: "background 0.2s ease" }} />
        <span className="absolute top-0.5 rounded-full" style={{ width: "16px", height: "16px", background: "white", left: "2px", transform: active ? "translateX(16px)" : "translateX(0)", transition: "transform 0.2s ease" }} />
      </button>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function ActiveLoadsAndComponentsPanel({ briefing }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"loads" | "components">("loads");
  const [saving, setSaving] = useState(false);

  const { rig, loadProfile, loadsCount } = briefing;

  const inventory: AtomicInventory | null = (rig as Record<string, unknown> | null)?.atomicInventory as AtomicInventory | null ?? null;
  const arrays = inventory?.solarArrays ?? [];
  const controllers = inventory?.chargeControllers ?? [];

  const hasComponents = arrays.length > 0 || controllers.length > 0;
  const hasLoads = loadsCount > 0 && !!loadProfile;

  // ── Activation toggle logic ─────────────────────────────────────────────────

  const persistInventory = useCallback(async (updated: AtomicInventory) => {
    window.dispatchEvent(new CustomEvent("offgrid:activation-changed", { detail: { inventory: updated } }));
    window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));

    if (!user || !rig?.id) return;
    setSaving(true);
    try {
      await supabase.from("saved_systems").update({ atomic_inventory: updated }).eq("id", rig.id).eq("user_id", user.id);
    } catch { /* silent */ }
    finally { setSaving(false); }
  }, [rig?.id, user]);

  const toggleArray = useCallback((arrayId: string, active: boolean) => {
    if (!inventory) return;
    const updated: AtomicInventory = { ...inventory, solarArrays: inventory.solarArrays.map((a) => a.id === arrayId ? { ...a, isActive: active } : a) };
    persistInventory(updated);
  }, [inventory, persistInventory]);

  const toggleController = useCallback((ctrlId: string, active: boolean) => {
    if (!inventory) return;
    const ctrl = inventory.chargeControllers.find((c) => c.id === ctrlId);
    const linkedArrayIds = ctrl?.sourceSolarArrayIds ?? [];
    const updated: AtomicInventory = {
      ...inventory,
      chargeControllers: inventory.chargeControllers.map((c) => c.id === ctrlId ? { ...c, isActive: active } : c),
      solarArrays: !active
        ? inventory.solarArrays.map((a) => linkedArrayIds.includes(a.id) ? { ...a, isActive: false } : a)
        : inventory.solarArrays,
    };
    persistInventory(updated);
  }, [inventory, persistInventory]);

  const totalActiveW = arrays.filter((a) => a.isActive !== false).reduce((s, a) => s + arrayTotalW(a), 0);
  const totalW = arrays.reduce((s, a) => s + arrayTotalW(a), 0);

  // Don't render if nothing to show
  if (!hasLoads && !hasComponents) return null;

  const showBothTabs = hasLoads && hasComponents;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
      {/* Tab header */}
      {showBothTabs ? (
        <div className="flex border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <button
            onClick={() => setActiveTab("loads")}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 transition-all cursor-pointer"
            style={{
              background: activeTab === "loads" ? "var(--color-card)" : "var(--color-surface-muted)",
              color: activeTab === "loads" ? "var(--color-secondary)" : "var(--color-ink-faint)",
              borderBottom: activeTab === "loads" ? "2px solid var(--color-secondary)" : "2px solid transparent",
            }}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: activeTab === "loads" ? "color-mix(in srgb, var(--color-secondary) 10%, transparent)" : "transparent" }}>
              <i className="ri-time-line text-xs" />
            </div>
            <span className="text-xs font-bold">Next 6 Hours</span>
            {loadsCount > 0 && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-secondary) 12%, transparent)", color: "var(--color-secondary)" }}>
                {loadsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("components")}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 transition-all cursor-pointer"
            style={{
              background: activeTab === "components" ? "var(--color-card)" : "var(--color-surface-muted)",
              color: activeTab === "components" ? "var(--color-warning)" : "var(--color-ink-faint)",
              borderBottom: activeTab === "components" ? "2px solid var(--color-warning)" : "2px solid transparent",
            }}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: activeTab === "components" ? "color-mix(in srgb, var(--color-warning) 10%, transparent)" : "transparent" }}>
              <i className="ri-toggle-line text-xs" />
            </div>
            <span className="text-xs font-bold">Active Components</span>
            {saving && <i className="ri-loader-4-line text-xs animate-spin" />}
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: totalActiveW > 0 ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "var(--color-surface-muted)", color: totalActiveW > 0 ? "var(--color-success)" : "var(--color-ink-faint)" }}>
              {totalActiveW}W
            </span>
          </button>
        </div>
      ) : (
        /* Single tab header */
        <div className="px-5 py-3.5 flex items-center justify-between border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: hasLoads ? "color-mix(in srgb, var(--color-secondary) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className={hasLoads ? "ri-time-line text-sm" : "ri-toggle-line text-sm"} style={{ color: hasLoads ? "var(--color-secondary)" : "var(--color-warning)" }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{hasLoads ? "Next 6 Hours" : "Active Components"}</p>
          </div>
          {hasLoads && (
            <button onClick={() => navigate("/rigs")} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-secondary)" }}>
              Manage →
            </button>
          )}
        </div>
      )}

      {/* ── LOADS TAB — 6-hour load planner ──────────────────────────────── */}
      {(activeTab === "loads" || (!showBothTabs && hasLoads)) && hasLoads && (
        <SixHourLoadPlanner briefing={briefing} />
      )}

      {/* ── COMPONENTS TAB ────────────────────────────────────────────────── */}
      {(activeTab === "components" || (!showBothTabs && hasComponents)) && hasComponents && (
        <div className="p-4 flex flex-col gap-3">
          {/* Active summary */}
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Toggle what&apos;s currently deployed &amp; producing</p>
            <span className="text-[10px] font-bold px-2 py-1 rounded-full"
              style={{ background: totalActiveW > 0 ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "var(--color-surface-muted)", color: totalActiveW > 0 ? "var(--color-success)" : "var(--color-ink-faint)" }}>
              {totalActiveW}W / {totalW}W active
            </span>
          </div>

          {/* Arrays */}
          {arrays.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2 px-1" style={{ color: "var(--color-ink-faint)" }}>Solar Arrays</p>
              <div className="flex flex-col gap-2">
                {arrays.map((arr) => {
                  const linkedCtrl = controllers.find((c) => c.sourceSolarArrayIds.includes(arr.id));
                  const ctrlInactive = linkedCtrl && linkedCtrl.isActive === false;
                  const isActive = arr.isActive !== false && !ctrlInactive;
                  return (
                    <ToggleRow
                      key={arr.id}
                      icon={mountingIcon(arr.mounting)}
                      label={arr.name || `${arr.qty}× ${arr.wattsPerPanel}W`}
                      sublabel={`${arrayTotalW(arr)}W total${linkedCtrl ? ` · via ${linkedCtrl.model}` : " · No controller linked"}${ctrlInactive ? " ⚠ Controller inactive" : ""}`}
                      value={`${arrayTotalW(arr)}W`}
                      active={isActive}
                      isPortable={arr.mounting === "portable" || arr.mounting === "ground"}
                      dimmed={ctrlInactive ?? false}
                      onChange={(active) => toggleArray(arr.id, active)}
                      disabled={ctrlInactive ?? false}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Controllers */}
          {controllers.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2 px-1" style={{ color: "var(--color-ink-faint)" }}>Charge Controllers</p>
              <div className="flex flex-col gap-2">
                {controllers.map((ctrl) => {
                  const linkedArrays = arrays.filter((a) => ctrl.sourceSolarArrayIds.includes(a.id));
                  const totalLinkedW = linkedArrays.reduce((s, a) => s + arrayTotalW(a), 0);
                  return (
                    <ToggleRow
                      key={ctrl.id}
                      icon={ctrl.sourceAlternator ? "ri-car-line" : "ri-cpu-line"}
                      label={`${ctrl.brand} ${ctrl.model}`}
                      sublabel={`${controllerTypeLabel(ctrl.controllerType)} · ${ctrl.maxChargeA}A max${linkedArrays.length > 0 ? ` · ${linkedArrays.length} array${linkedArrays.length !== 1 ? "s" : ""} (${totalLinkedW}W)` : ""}${ctrl.sourceAlternator ? " + alternator" : ""}${ctrl.isActive === false ? " — deactivating also disables linked arrays" : ""}`}
                      value={`${ctrl.maxChargeA}A`}
                      active={ctrl.isActive !== false}
                      onChange={(active) => toggleController(ctrl.id, active)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Info note */}
          <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl mt-1" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
            <i className="ri-information-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Toggle off arrays that are packed away. The energy flow diagram and solar forecast update instantly. Deactivating a controller also deactivates its linked panels.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}