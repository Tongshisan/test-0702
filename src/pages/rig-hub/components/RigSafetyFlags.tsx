/**
 * RigSafetyFlags — Basic fault analysis and safety warnings
 *
 * Detects common safety issues from inventory + topology:
 *  - Missing main fuse
 *  - Missing disconnect
 *  - Undersized busbars
 *  - High fault current potential
 *  - Missing solar isolator
 *  - Inverter without pre-charge for large banks
 */

import { useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { inventoryTotalSolarW, batteryUsableWh } from "@/lib/atomicComponents";
import type { TopologyClassification } from "@/lib/topologyModel";

interface SafetyFlag {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  recommendation: string;
  icon: string;
}

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  classification: TopologyClassification;
}

function analyseSafety(inventory: AtomicInventory, voltage: number, classification: TopologyClassification): SafetyFlag[] {
  const flags: SafetyFlag[] = [];
  const arrays = inventory.solarArrays ?? [];
  const controllers = inventory.chargeControllers ?? [];
  const inverters = inventory.inverters ?? [];
  const batteries = inventory.batteries ?? [];
  const busbars = inventory.busbars ?? [];

  const totalAh = batteries.reduce((s, b) => s + b.nominalAh * b.qty, 0);
  const totalSolarW = inventoryTotalSolarW(inventory);
  const totalInverterW = inverters.reduce((s, i) => s + i.continuousW, 0);
  const maxInvA = totalInverterW / voltage;
  const maxSourceA = Math.max(
    ...controllers.map((c) => c.maxChargeA),
    ...inventory.dcdcChargers?.map((d) => d.outputA) ?? [],
    maxInvA,
  );
  const mainFuseEstimate = Math.ceil(maxSourceA * 1.25);

  // 1. Missing main fuse (critical)
  if (totalAh > 50 && mainFuseEstimate > 0) {
    flags.push({
      id: "no-main-fuse",
      severity: "critical",
      title: "Main battery fuse required",
      description: `${totalAh}Ah of battery without a main fuse can deliver thousands of amps into a short circuit. Without a fuse at the battery positive terminal, the entire system is unprotected.`,
      recommendation: `Install a ${mainFuseEstimate > 200 ? "Class T" : "ANL"} fuse rated at ${Math.ceil(mainFuseEstimate / 50) * 50}A as close to the battery positive terminal as possible.`,
      icon: "ri-shield-flash-line",
    });
  }

  // 2. Missing battery disconnect (warning)
  if (totalAh > 100) {
    flags.push({
      id: "no-disconnect",
      severity: "warning",
      title: "Battery disconnect switch recommended",
      description: "No master disconnect makes emergency shutdown and maintenance dangerous. Required by ABYC and AS/NZS 3001 for systems over 100Ah.",
      recommendation: `Install a battery disconnect switch rated for at least ${Math.max(250, Math.ceil(mainFuseEstimate / 50) * 50)}A.`,
      icon: "ri-toggle-line",
    });
  }

  // 3. Solar without isolator (warning)
  if (totalSolarW > 100) {
    flags.push({
      id: "no-solar-isolator",
      severity: "warning",
      title: "Solar isolator required",
      description: `${totalSolarW}W of solar feeding ${controllers.length} controller${controllers.length !== 1 ? "s" : ""} without an isolation switch. You cannot safely disconnect panels for maintenance.`,
      recommendation: "Install a 2-pole DC breaker or rotary isolator between solar panels and each MPPT controller.",
      icon: "ri-sun-line",
    });
  }

  // 4. Large lithium bank without pre-charge (info → warning for big banks)
  if (totalAh > 200 && totalInverterW > 500) {
    const isLithium = batteries.some((b) => (b.chemistry ?? "").toLowerCase().includes("lifepo4") || (b.chemistry ?? "").toLowerCase().includes("lithium"));
    if (isLithium) {
      flags.push({
        id: "no-precharge",
        severity: totalAh > 400 ? "warning" : "info",
        title: "Pre-charge resistor recommended",
        description: `Large ${totalAh}Ah lithium bank with ${totalInverterW}W inverter — the inrush current when connecting the inverter will arc and can damage connectors and inverter capacitors.`,
        recommendation: "Use a 25-50 ohm, 25W resistor to pre-charge the inverter capacitors before connecting. Many quality busbars include a pre-charge circuit.",
        icon: "ri-flashlight-line",
      });
    }
  }

  // 5. Undersized busbar for topology class
  if (["T3"].includes(classification.class) && busbars.length === 0) {
    flags.push({
      id: "no-busbar-t3",
      severity: "warning",
      title: "Busbar needed for this topology",
      description: `Your ${classification.label} topology has multiple sources and loads. Without busbars, you'll have stacked ring terminals on battery posts — a common source of high-resistance connections.`,
      recommendation: `Install at least 2 busbars (positive + negative) for clean distribution.`,
      icon: "ri-node-tree",
    });
  }

  // 6. Multiple batteries without fusing per-string (critical)
  if (batteries.length > 1) {
    flags.push({
      id: "no-battery-per-string-fuse",
      severity: "critical",
      title: "Fuse each battery string individually",
      description: `${batteries.length} battery banks in parallel — a short in one battery will draw current from all others. Without per-string fusing, a single cell failure can cascade.`,
      recommendation: `Install a ${Math.ceil(mainFuseEstimate / batteries.length / 10) * 10}A fuse or DC breaker on each battery string before they combine at the busbar.`,
      icon: "ri-battery-2-charge-line",
    });
  }

  // 7. Combined inverter+charger without transfer switch clarity
  const hasInverterCharger = inverters.some((i) => i.hasCharger);
  if (hasInverterCharger && classification.class === "T1") {
    flags.push({
      id: "inverter-charger-direct-wire",
      severity: "info",
      title: "Consider topology upgrade with inverter/charger",
      description: "Your inverter/charger is wired direct (T1). Shore power, solar, and alternator charging combine at the battery — a busbar simplifies this and adds safety.",
      recommendation: "Upgrade to T2 star busbar topology for cleaner cable management and easier troubleshooting.",
      icon: "ri-organization-chart",
    });
  }

  // 8. High total Ah with small busbar
  if (totalAh > 300 && busbars.length > 0) {
    const busbarRating = Math.max(...busbars.map((b) => b.totalAmps));
    const requiredRating = Math.ceil(Math.max(mainFuseEstimate, maxInvA * 1.5));
    if (busbarRating < requiredRating * 0.8) {
      flags.push({
        id: "undersized-busbar",
        severity: "warning",
        title: "Busbar may be undersized",
        description: `Your ${totalAh}Ah bank can deliver ~${Math.round(totalAh / 10)}A peak. Busbar rated at ${busbarRating}A — consider upgrading.`,
        recommendation: `Install a busbar rated for at least ${Math.ceil(requiredRating / 50) * 50}A.`,
        icon: "ri-node-tree",
      });
    }
  }

  return flags;
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: "var(--color-danger)",
  warning: "var(--color-warning)",
  info: "var(--color-info)",
};

export default function RigSafetyFlags({ inventory, systemVoltage, classification }: Props) {
  const flags = useMemo(() => analyseSafety(inventory, systemVoltage, classification), [inventory, systemVoltage, classification]);

  if (flags.length === 0) {
    return (
      <div
        className="rounded-2xl border p-4 text-center"
        style={{ background: "color-mix(in srgb, var(--color-success) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 15%, transparent)" }}
      >
        <div className="flex items-center justify-center gap-2 mb-1">
          <i className="ri-checkbox-circle-line text-sm" style={{ color: "var(--color-success)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-success)" }}>No safety flags detected</span>
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Your system topology looks sound from a safety perspective</p>
      </div>
    );
  }

  const criticalCount = flags.filter((f) => f.severity === "critical").length;
  const warningCount = flags.filter((f) => f.severity === "warning").length;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="px-5 py-4 flex items-center gap-3" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: criticalCount > 0 ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}
        >
          <i className="ri-shield-check-line text-lg" style={{ color: criticalCount > 0 ? "var(--color-danger)" : "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Safety Analysis</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {flags.length} issue{flags.length !== 1 ? "s" : ""} · {criticalCount} critical · {warningCount} warning
          </p>
        </div>
      </div>

      <div className="px-5 py-3 space-y-2">
        {flags.map((flag) => (
          <div
            key={flag.id}
            className="flex items-start gap-3 px-3 py-2.5 rounded-lg"
            style={{
              background: `color-mix(in srgb, ${SEVERITY_COLORS[flag.severity]} 4%, var(--color-surface-subtle))`,
              border: `1px solid color-mix(in srgb, ${SEVERITY_COLORS[flag.severity]} 15%, var(--color-border))`,
            }}
          >
            <i className={`${flag.icon} text-xs flex-shrink-0 mt-0.5`} style={{ color: SEVERITY_COLORS[flag.severity] }} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{flag.title}</p>
                <span className="text-[8px] font-bold px-1 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${SEVERITY_COLORS[flag.severity]} 12%, transparent)`, color: SEVERITY_COLORS[flag.severity] }}>
                  {flag.severity}
                </span>
              </div>
              <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{flag.description}</p>
              <p className="text-[9px] font-semibold leading-relaxed mt-1" style={{ color: SEVERITY_COLORS[flag.severity] }}>
                <i className="ri-lightbulb-line text-[8px] mr-0.5" />
                {flag.recommendation}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}