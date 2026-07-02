/**
 * RigUpgradeTab — Staged upgrade roadmap inside Rig Hub
 * Ported from /upgrade-planner — scoped to the current rig
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import {
  type OffGridSystem,
  type LocationProfile,
  type ExistingComponents,
  checkCompatibility,
  deriveExistingComponents,
  checkMpptPerController,
  type PerControllerMpptResult,
} from "@/lib/systemData";
import {
  type AtomicInventory,
  controllerAcceptsSolar,
  controllerAcceptsAlternator,
  arrayTotalW,
  batteryTotalAh,
  getControllerCapabilities,
} from "@/lib/atomicComponents";
import {
  loadAllLoadProfilesAsync,
  type SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import CompatBadge from "@/components/feature/CompatBadge";

// ── Brand detection ───────────────────────────────────────────────────────
function detectPreferredBrand(ai: AtomicInventory | undefined, ec: ExistingComponents): string | null {
  const allBrands: string[] = [];
  if (ai) {
    (ai.batteries ?? []).forEach((b) => { if (b.brand) allBrands.push(b.brand); });
    (ai.solarArrays ?? []).forEach((a) => { if (a.brand) allBrands.push(a.brand); });
    (ai.chargeControllers ?? []).forEach((c) => { if (c.brand) allBrands.push(c.brand); });
    (ai.inverters ?? []).forEach((i) => { if (i.brand) allBrands.push(i.brand); });
  }
  if (ec.battery?.brand) allBrands.push(ec.battery.brand);
  if (ec.panels?.brand) allBrands.push(ec.panels.brand);
  if (ec.mppt?.brand) allBrands.push(ec.mppt.brand);

  const lower = allBrands.map((b) => b.toLowerCase());
  if (lower.some((b) => b.includes("renogy"))) return "renogy";
  if (lower.some((b) => b.includes("victron"))) return "victron";
  if (lower.some((b) => b.includes("redarc"))) return "redarc";
  return null;
}

// ── Upgrade stage generation ──────────────────────────────────────────────
interface UpgradeStage {
  stage: number;
  title: string;
  description: string;
  items: { name: string; estimatedCost: number; priority: "essential" | "recommended" | "optional" }[];
  totalCost: number;
  benefit: string;
  color: string;
}

function generateUpgradePath(system: OffGridSystem, plannedWh: number): UpgradeStage[] {
  const ec = deriveExistingComponents(system);
  const voltage = system.voltage;
  const stages: UpgradeStage[] = [];

  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  const brand = detectPreferredBrand(ai, ec);

  // Check if user already has monitoring devices
  // Also catch "monitor" which was the old incorrect deviceType value
  const hasBatteryMonitor = (ai?.monitoringDevices ?? []).some((d) =>
    d.deviceType === "battery_monitor" || d.deviceType === "shunt" || d.deviceType === "bms" ||
    (d.deviceType as string) === "monitor"
  );
  const hasSystemMonitor = (ai?.monitoringDevices ?? []).some((d) =>
    d.deviceType === "system_monitor" || d.deviceType === "mppt_monitor" ||
    (d.brand?.toLowerCase().includes("renogy") && d.model?.toLowerCase().includes("core")) ||
    (d.brand?.toLowerCase().includes("victron") && (d.model?.toLowerCase().includes("cerbo") || d.model?.toLowerCase().includes("gx")))
  );

  // Brand-aware product labels
  const isRenogy = brand === "renogy";
  const mpptLabel = (amps: number) => isRenogy ? `Renogy Rover ${amps}A MPPT` : `Victron SmartSolar MPPT ${amps >= 30 ? "100/30" : "75/15"}`;
  const mpptCost = (amps: number) => isRenogy
    ? (amps <= 20 ? 120 : amps <= 40 ? 180 : 280)
    : (amps >= 30 ? 280 : 180);
  const monitorLabel = isRenogy ? "Renogy Battery Monitor with Shunt" : "Victron BMV-712 Battery Monitor";
  const monitorCost = isRenogy ? 99 : 220;
  const remoteLabel = isRenogy ? "Renogy ONE Core (remote monitoring)" : "Cerbo GX + Touch 50 (remote monitoring)";
  const remoteCost = isRenogy ? 199 : 680;
  const dcdcLabel = isRenogy ? "Renogy DC-DC 30A Charger" : "Redarc BCDC1225D DC-DC Charger";
  const dcdcCost = isRenogy ? 249 : 549;

  const stage1Items: UpgradeStage["items"] = [];
  if (!ec.battery) {
    const recAh = Math.max(100, Math.ceil((plannedWh * 2) / (voltage * 0.9)));
    stage1Items.push({ name: `${recAh}Ah LiFePO4 ${voltage}V Battery`, estimatedCost: recAh * (voltage === 12 ? 8 : 6), priority: "essential" });
  }
  if (!ec.mppt && !ec.panels) {
    stage1Items.push({ name: "200W Solar Panel Kit", estimatedCost: 450, priority: "essential" });
    stage1Items.push({ name: mpptLabel(15), estimatedCost: mpptCost(15), priority: "essential" });
  }
  if (stage1Items.length > 0) {
    stages.push({
      stage: 1, title: "Foundation", description: "Get power storage and basic solar charging working",
      items: stage1Items, totalCost: stage1Items.reduce((s, i) => s + i.estimatedCost, 0),
      benefit: "Basic off-grid capability — run lights, phone charging, small fridge", color: "var(--color-build)",
    });
  }

  const stage2Items: UpgradeStage["items"] = [];
  const currentPanelW = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
  const targetPanelW = Math.max(400, Math.ceil(plannedWh / 4));
  if (currentPanelW < targetPanelW) {
    const addW = targetPanelW - currentPanelW;
    stage2Items.push({ name: `Additional ${addW}W Solar Panels`, estimatedCost: Math.ceil(addW / 200) * 250, priority: "recommended" });
    // Only recommend MPPT upgrade if existing MPPT can't handle the new panel wattage
    const existingMpptA = ec.mppt?.maxChargeA ?? 0;
    const neededA = Math.ceil(((currentPanelW + addW) * 0.7) / voltage);
    if (!ec.mppt || existingMpptA < neededA) {
      const recAmps = Math.max(30, Math.ceil(neededA / 10) * 10);
      stage2Items.push({ name: mpptLabel(recAmps), estimatedCost: mpptCost(recAmps), priority: "recommended" });
    }
  }
  if (!ec.inverter && plannedWh > 500) {
    stage2Items.push({ name: `${voltage === 12 ? "2000W" : "3000W"} Pure Sine Inverter`, estimatedCost: voltage === 12 ? 650 : 900, priority: "recommended" });
  }
  // Only recommend battery monitor if user doesn't already have one
  if (!hasBatteryMonitor) {
    stage2Items.push({ name: monitorLabel, estimatedCost: monitorCost, priority: "recommended" });
  }
  if (stage2Items.length > 0) {
    stages.push({
      stage: 2, title: "Expand & Monitor", description: "More solar, AC capability, and proper monitoring",
      items: stage2Items, totalCost: stage2Items.reduce((s, i) => s + i.estimatedCost, 0),
      benefit: "Run AC appliances, full visibility of system state, handle cloudy days", color: "var(--color-success)",
    });
  }

  const stage3Items: UpgradeStage["items"] = [];
  if (!ec.dcdc && system.alternator?.hasAlternator) {
    stage3Items.push({ name: dcdcLabel, estimatedCost: dcdcCost, priority: "recommended" });
  }
  // Only suggest 24V upgrade if user has NO existing hardware to replace — it's too disruptive otherwise
  const hasExistingHardware = (ai?.batteries?.length ?? 0) > 0 || (ai?.chargeControllers?.length ?? 0) > 0 || (ai?.inverters?.length ?? 0) > 0;
  if (voltage === 12 && plannedWh > 2000 && !hasExistingHardware) {
    stage3Items.push({ name: "Upgrade to 24V system (rewire + new components)", estimatedCost: 1200, priority: "optional" });
  }
  const currentAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;
  const targetAh = Math.ceil((plannedWh * 3) / (voltage * 0.9));
  if (currentAh < targetAh) {
    stage3Items.push({ name: `Expand battery to ${targetAh}Ah total`, estimatedCost: (targetAh - currentAh) * (voltage === 12 ? 8 : 6), priority: "optional" });
  }
  // Only recommend remote monitoring if user doesn't already have a system monitor
  if (!hasSystemMonitor) {
    stage3Items.push({ name: remoteLabel, estimatedCost: remoteCost, priority: "optional" });
  }
  if (stage3Items.length > 0) {
    stages.push({
      stage: 3, title: "Optimise & Future-Proof", description: "Maximum efficiency, redundancy, and remote monitoring",
      items: stage3Items, totalCost: stage3Items.reduce((s, i) => s + i.estimatedCost, 0),
      benefit: "Full autonomy, remote monitoring, alternator charging, voltage upgrade path", color: "var(--color-info)",
    });
  }

  return stages;
}

const priorityConfig = {
  essential: { color: "var(--color-danger)", label: "Essential" },
  recommended: { color: "var(--color-build)", label: "Recommended" },
  optional: { color: "var(--color-ink-faint)", label: "Optional" },
};

// ── Display card type ─────────────────────────────────────────────────────
interface EqCard {
  key: string;
  label: string;
  icon: string;
  value: string;
  subLabel?: string;
}

// ── Main component ────────────────────────────────────────────────────────
interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
}

export default function RigUpgradeTab({ system, locationProfile }: Props) {
  const { user } = useAuth();
  const access = useFeatureAccess("upgrade_planner");
  const isLoggedIn = !!user;
  const [expandedStage, setExpandedStage] = useState<number | null>(1);

  const [loadProfile, setLoadProfile] = useState<import("@/pages/rig-hub/loads/data").SavedLoadProfile | null>(null);

  // Load profile from Supabase (or localStorage) — async so we get the real data
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profiles = await loadAllLoadProfilesAsync(system.id);
        if (cancelled) return;
        const active = profiles.find((p) => p.setupId === system.id) ?? profiles[0] ?? null;
        setLoadProfile(active);
      } catch {
        setLoadProfile(null);
      }
    })();
    return () => { cancelled = true; };
  }, [system.id]);

  // Derive plannedWh from loaded profile (or 0 if none)
  const plannedWh = useMemo(() => {
    if (!loadProfile) return 0;
    const dcWh = loadProfile.dcLoads
      .filter((l) => l.enabled)
      .reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
    const acWh = loadProfile.acLoads
      .filter((l) => l.enabled)
      .reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
    return dcWh + acWh;
  }, [loadProfile]);

  const hasLoads = plannedWh > 0;
  const dcWh = useMemo(() => {
    if (!loadProfile) return 0;
    return loadProfile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
  }, [loadProfile]);
  const acWh = useMemo(() => {
    if (!loadProfile) return 0;
    return loadProfile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
  }, [loadProfile]);
  const peakAcW = useMemo(() => {
    if (!loadProfile) return 0;
    return loadProfile.acLoads.filter((l) => l.enabled).reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0);
  }, [loadProfile]);

  const stages = useMemo(() => generateUpgradePath(system, plannedWh), [system, plannedWh]);
  const totalAllStages = stages.reduce((s, st) => s + st.totalCost, 0);

  const compat = useMemo(() => checkCompatibility(system, locationProfile, dcWh, acWh, peakAcW), [system, locationProfile, dcWh, acWh, peakAcW]);

  // Per-controller MPPT compatibility (uses atomic inventory for per-controller checks)
  const mpptPerController = checkMpptPerController(system, system.voltage);

  const compatEntries = [
    { key: "battery" as const, label: "Battery", icon: "ri-battery-2-charge-line" },
    { key: "panels" as const, label: "Panels", icon: "ri-sun-line" },
    { key: "inverter" as const, label: "Inverter", icon: "ri-flashlight-line" },
    { key: "dcdc" as const, label: "DC-DC", icon: "ri-refresh-line" },
  ];

  if (!access.canAccess) {
    return (
      <UpgradePrompt
        variant="inline"
        feature="upgrade_planner"
        title="Upgrade Planner is a Builder feature"
        description="Get a personalised, staged upgrade roadmap based on your actual equipment and planned loads. Know exactly what to buy, in what order, and why."
        ctaLabel={isLoggedIn ? "Upgrade to Builder" : "Sign Up Free"}
        onClose={() => {}}
      />
    );
  }

  // ── Build current equipment cards from atomic inventory ─────────────
  const ec = deriveExistingComponents(system);
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;

  const eqCards: EqCard[] = [];

  // Batteries
  if (ai?.batteries?.length) {
    ai.batteries.forEach((b) => {
      eqCards.push({
        key: `bat-${b.id}`,
        label: "Battery",
        icon: "ri-battery-2-charge-line",
        value: `${batteryTotalAh(b)}Ah`,
        subLabel: b.model || `${b.nominalAh}Ah × ${b.qty}`,
      });
    });
  } else if (ec.battery) {
    eqCards.push({ key: "bat-legacy", label: "Battery", icon: "ri-battery-2-charge-line", value: `${ec.battery.ah * ec.battery.qty}Ah` });
  }

  // Solar arrays
  if (ai?.solarArrays?.length) {
    ai.solarArrays.forEach((a) => {
      eqCards.push({
        key: `panel-${a.id}`,
        label: "Panels",
        icon: "ri-sun-line",
        value: `${arrayTotalW(a)}W`,
        subLabel: a.name || `${a.wattsPerPanel}W × ${a.qty}`,
      });
    });
  } else if (ec.panels) {
    eqCards.push({ key: "panel-legacy", label: "Panels", icon: "ri-sun-line", value: `${ec.panels.watts * ec.panels.qty}W` });
  }

  // MPPTs — solar-capable controllers
  if (ai?.chargeControllers?.length) {
    const mpptControllers = ai.chargeControllers.filter((c) => controllerAcceptsSolar(c.controllerType));
    mpptControllers.forEach((c) => {
      const mpptA = c.mpptOnlyChargeA ?? c.maxChargeA;
      eqCards.push({
        key: `mppt-${c.id}`,
        label: "MPPT",
        icon: "ri-settings-3-line",
        value: `${mpptA}A`,
        subLabel: c.model || `${c.brand ?? ""} ${mpptA}A`.trim(),
      });
    });
    if (mpptControllers.length === 0 && ec.mppt) {
      eqCards.push({ key: "mppt-legacy", label: "MPPT", icon: "ri-settings-3-line", value: `${ec.mppt.maxChargeA}A` });
    }
  } else if (ec.mppt) {
    eqCards.push({ key: "mppt-legacy", label: "MPPT", icon: "ri-settings-3-line", value: `${ec.mppt.maxChargeA}A` });
  }

  // Inverters
  if (ai?.inverters?.length) {
    ai.inverters.forEach((inv) => {
      eqCards.push({
        key: `inv-${inv.id}`,
        label: "Inverter",
        icon: "ri-flashlight-line",
        value: `${inv.continuousW}W`,
        subLabel: inv.model || `${inv.brand ?? ""} ${inv.continuousW}W`.trim(),
      });
    });
  } else if (ec.inverter) {
    eqCards.push({ key: "inv-legacy", label: "Inverter", icon: "ri-flashlight-line", value: `${ec.inverter.watts}W` });
  }

  // DC-DC — alternator-capable controllers AND standalone dcdc chargers
  const seenDcdc = new Set<string>();
  if (ai?.chargeControllers?.length) {
    ai.chargeControllers.filter((c) => controllerAcceptsAlternator(c.controllerType)).forEach((c) => {
      const caps = getControllerCapabilities(c.controllerType);
      const dcdcA = caps.hasMppt ? Math.max(0, (c.maxChargeA ?? 0) - (c.mpptOnlyChargeA ?? 0)) : (c.maxChargeA ?? 0);
      if (dcdcA <= 0) return;
      eqCards.push({
        key: `dcdc-ctrl-${c.id}`,
        label: "DC-DC",
        icon: "ri-refresh-line",
        value: `${dcdcA}A`,
        subLabel: c.model || `${c.brand ?? ""} DC-DC`.trim(),
      });
      seenDcdc.add(c.id);
    });
  }
  if (ai?.dcdcChargers?.length) {
    ai.dcdcChargers.forEach((d) => {
      eqCards.push({
        key: `dcdc-${d.id}`,
        label: "DC-DC",
        icon: "ri-refresh-line",
        value: `${d.outputA}A`,
        subLabel: d.model || `${d.brand ?? ""} ${d.outputA}A`.trim(),
      });
    });
  }
  if (eqCards.filter((c) => c.label === "DC-DC").length === 0 && ec.dcdc) {
    eqCards.push({ key: "dcdc-legacy", label: "DC-DC", icon: "ri-refresh-line", value: `${ec.dcdc.outputA}A` });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-black mb-1" style={{ color: "var(--color-ink)" }}>Upgrade Roadmap</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          A staged upgrade path based on your current equipment and planned loads. Know what to buy, in what order, and why.
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { label: "Upgrade Stages", value: String(stages.length), icon: "ri-stack-line" },
          { label: "Est. Total Cost", value: `$${totalAllStages.toLocaleString()}`, icon: "ri-money-dollar-circle-line" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4 flex items-center gap-3" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-alt)" }}>
              <i className={`${s.icon} text-sm`} style={{ color: "var(--color-ink-muted)" }} />
            </div>
            <div>
              <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
              <p className="text-[10px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Current equipment — per-item from atomic inventory */}
      <div className="rounded-xl p-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        <p className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Current Equipment</p>
        {eqCards.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>No equipment entered yet — head to Components to add your gear.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {eqCards.map((item) => (
              <div key={item.key} className="flex flex-col items-center gap-1 p-3 rounded-xl min-w-[90px] flex-1" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                <i className={`${item.icon} text-base`} style={{ color: "var(--color-build)" }} />
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.value}</p>
                {item.subLabel && (
                  <p className="text-[9px] text-center leading-tight" style={{ color: "var(--color-ink-faint)" }}>{item.subLabel}</p>
                )}
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{item.label}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compatibility analysis */}
      {compat && (
        <div className="rounded-xl p-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <p className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>System Compatibility</p>
          
          {/* No-loads banner */}
          {!hasLoads && (
            <div className="flex items-start gap-3 px-3 py-3 rounded-xl mb-3" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-ink-faint)15" }}>
                <i className="ri-information-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  No loads entered
                </p>
                <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  Battery and panel sizing checks need your daily energy use (Wh) from the{" "}
                  <Link to={`/rigs/${system.id}?tab=loads`} className="font-semibold underline" style={{ color: "var(--color-build)" }}>Loads page</Link>.
                  Without loads, these checks show &quot;No loads entered yet&quot; because the math needs a real number.
                </p>
              </div>
            </div>
          )}
          
          <div className="grid grid-cols-1 gap-2">
            {compatEntries.map(({ key, label, icon }) => {
              const c = compat[key];
              return (
                <div key={key} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-alt)" }}>
                  <i className={`${icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-xs w-16 flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>{label}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{c.message}</p>
                  </div>
                  <CompatBadge status={c.status} message={c.message} compact />
                </div>
              );
            })}

            {/* Per-controller MPPT rows */}
            {mpptPerController.map((r) => (
              <div key={r.controllerId} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-alt)" }}>
                <i className="ri-settings-3-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                <span className="text-xs w-16 flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>MPPT</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{r.message}</p>
                </div>
                <CompatBadge status={r.status} message={r.message} compact />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stages */}
      {stages.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center rounded-2xl" style={{ border: "2px dashed var(--color-border)" }}>
          <i className="ri-checkbox-circle-fill text-4xl mb-3" style={{ color: "var(--color-success)" }} />
          <p className="font-bold text-lg mb-1" style={{ color: "var(--color-ink)" }}>Your system looks complete!</p>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>All major components are entered. Head to Components to fine-tune your sizing.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {stages.map((stage) => (
            <div key={stage.stage} className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
              <button
                onClick={() => setExpandedStage(expandedStage === stage.stage ? null : stage.stage)}
                className="w-full flex items-center gap-4 p-5 transition-colors cursor-pointer text-left"
                style={{ background: "var(--color-card)" }}
              >
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 font-black text-lg" style={{ background: `${stage.color}20`, color: stage.color }}>
                  {stage.stage}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{stage.title}</p>
                  <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{stage.description}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>${stage.totalCost.toLocaleString()}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>est. cost</p>
                </div>
                <i className={`${expandedStage === stage.stage ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
              </button>

              {expandedStage === stage.stage && (
                <div className="p-5" style={{ borderTop: "1px solid var(--color-border)", background: "var(--color-surface-alt)" }}>
                  <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-xl" style={{ background: `${stage.color}10`, border: `1px solid ${stage.color}25` }}>
                    <i className="ri-flashlight-line flex-shrink-0 mt-0.5" style={{ color: stage.color }} />
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink)" }}>{stage.benefit}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    {stage.items.map((item, i) => {
                      const pc = priorityConfig[item.priority];
                      return (
                        <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>{item.name}</p>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${pc.color}15`, color: pc.color }}>{pc.label}</span>
                          </div>
                          <p className="text-sm font-black flex-shrink-0" style={{ color: "var(--color-ink)" }}>~${item.estimatedCost.toLocaleString()}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex items-center gap-4 flex-wrap">
                    <Link to="?tab=components" className="flex items-center gap-2 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: stage.color }}>
                      <i className="ri-cpu-line" />Size components for this stage →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}