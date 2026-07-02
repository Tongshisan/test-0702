/**
 * PendingUpgradesPanel — Pending Upgrades + Watt Suggestions for Rig Overview
 *
 * Shows upgrade pipeline from pending_upgrades table and
 * AI-generated Watt suggestions for component improvements.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { loadPendingUpgradesForSystem, COMPONENT_TYPE_META, STATUS_META, type PendingUpgrade, type UpgradeComponentType } from "@/lib/pendingUpgrades";
import { useWatt } from "@/contexts/WattContext";
import FeatureTasteStrip from "@/components/feature/FeatureTasteStrip";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aText: "var(--color-build)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
  critical: "var(--color-danger)",
};

interface WattSuggestion {
  componentType: UpgradeComponentType;
  reason: string;
  targetSpec: string;
  priority: "high" | "medium" | "low";
}

interface Props {
  systemId: string;
  systemName: string;
  systemVoltage: number;
  batteryAh: number | null;
  totalSolarW: number | null;
  dailyWh: number | null;
  readinessGaps: Array<{ id: string; severity: string; title: string; message: string }>;
}

export default function PendingUpgradesPanel({
  systemId,
  systemName,
  systemVoltage,
  batteryAh,
  totalSolarW,
  dailyWh,
  readinessGaps,
}: Props) {
  const { user } = useAuth();
  const { openWatt } = useWatt();
  const [upgrades, setUpgrades] = useState<PendingUpgrade[]>([]);
  const [suggestions, setSuggestions] = useState<WattSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUpgrades = useCallback(async () => {
    if (!systemId) return;
    setLoading(true);
    const data = await loadPendingUpgradesForSystem(systemId);
    setUpgrades(data);

    // Generate Watt suggestions from readiness gaps
    const generated: WattSuggestion[] = [];
    readinessGaps.forEach((gap) => {
      if (gap.severity === "optimise") {
        // Map gap titles to component suggestions
        const lowerTitle = gap.title.toLowerCase();
        if (lowerTitle.includes("solar") || lowerTitle.includes("panel")) {
          generated.push({
            componentType: "panels",
            reason: gap.message,
            targetSpec: totalSolarW ? `Upgrade to ${Math.ceil(totalSolarW * 1.5 / 100) * 100}W array` : "Add panels",
            priority: "medium",
          });
        } else if (lowerTitle.includes("battery") || lowerTitle.includes("autonomy")) {
          generated.push({
            componentType: "battery",
            reason: gap.message,
            targetSpec: batteryAh ? `Upgrade to ${Math.ceil(batteryAh * 1.5 / 50) * 50}Ah bank` : "Add battery",
            priority: "high",
          });
        } else if (lowerTitle.includes("inverter")) {
          generated.push({
            componentType: "inverter",
            reason: gap.message,
            targetSpec: "Right-size inverter for peak AC load",
            priority: "medium",
          });
        } else if (lowerTitle.includes("mppt") || lowerTitle.includes("charge controller")) {
          generated.push({
            componentType: "mppt",
            reason: gap.message,
            targetSpec: "Match MPPT to panel Voc and battery voltage",
            priority: "high",
          });
        }
      }
    });

    // Add default suggestions if no gaps
    if (generated.length === 0 && batteryAh && totalSolarW && dailyWh) {
      const peakSunHours = 5;
      const solarWh = totalSolarW * peakSunHours * 0.8;
      if (solarWh < dailyWh * 0.8) {
        generated.push({
          componentType: "panels",
          reason: "Solar yield doesn't cover daily load needs",
          targetSpec: `Add ${Math.ceil((dailyWh - solarWh) / peakSunHours / 0.8 / 100) * 100}W more solar`,
          priority: "high",
        });
      }
      const usableWh = batteryAh * systemVoltage * 0.8;
      const autonomyDays = usableWh / dailyWh;
      if (autonomyDays < 2) {
        generated.push({
          componentType: "battery",
          reason: "Battery bank provides less than 2 days autonomy",
          targetSpec: `Increase to ${Math.ceil((dailyWh * 2) / systemVoltage / 0.8 / 50) * 50}Ah for 2-day backup`,
          priority: "medium",
        });
      }
    }

    setSuggestions(generated);
    setLoading(false);
  }, [systemId, readinessGaps, batteryAh, totalSolarW, dailyWh, systemVoltage]);

  useEffect(() => { loadUpgrades(); }, [loadUpgrades]);

  const handleCreateUpgrade = async (suggestion: WattSuggestion) => {
    if (!user || !systemId) return;
    const created = await loadPendingUpgradesForSystem(systemId);
    // Check if already exists
    const exists = created.some((u) => u.componentType === suggestion.componentType && u.status !== "installed");
    if (exists) return;

    // Create via the lib function
    const { createPendingUpgrade } = await import("@/lib/pendingUpgrades");
    await createPendingUpgrade({
      systemId,
      systemName,
      componentType: suggestion.componentType,
      reason: suggestion.reason,
      targetSpec: { note: suggestion.targetSpec },
      healthScoreBefore: null,
    });
    loadUpgrades();
  };

  const planned = upgrades.filter((u) => u.status === "planned");
  const ordered = upgrades.filter((u) => u.status === "ordered");
  const installed = upgrades.filter((u) => u.status === "installed");

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-arrow-up-circle-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Upgrades</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>{planned.length} planned · {ordered.length} ordered · {installed.length} done</p>
          </div>
        </div>
        <a href="/upgrade-planner" className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
          Planner <i className="ri-arrow-right-line text-[9px]" />
        </a>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-3">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      )}

      {/* Watt AI Suggestions */}
      {suggestions.length > 0 && (
        <div className="mb-3">
          <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Watt Suggests</p>
          <div className="flex flex-col gap-2">
            {suggestions.map((s, i) => {
              const meta = COMPONENT_TYPE_META[s.componentType];
              const isAdded = upgrades.some((u) => u.componentType === s.componentType && u.status !== "installed");
              return (
                <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl border" style={{ background: `${P.a}04`, borderColor: `${P.a}20` }}>
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: P.aSoft }}>
                    <i className={`${meta.icon} text-xs`} style={{ color: P.aText }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[11px] font-bold" style={{ color: P.ink }}>{meta.label} Upgrade</p>
                      <span className="text-[8px] font-black px-1 py-0.5 rounded uppercase" style={{ background: s.priority === "high" ? P.criticalBg : `${P.a}08`, color: s.priority === "high" ? P.critical : P.aText }}>
                        {s.priority}
                      </span>
                    </div>
                    <p className="text-[10px] mt-0.5" style={{ color: P.inkMuted }}>{s.reason}</p>
                    <p className="text-[9px] font-semibold mt-1" style={{ color: P.aText }}>{s.targetSpec}</p>
                  </div>
                  {isAdded ? (
                    <span className="text-[9px] font-bold flex-shrink-0" style={{ color: P.ok }}>
                      <i className="ri-check-line text-[8px] mr-0.5" />Added
                    </span>
                  ) : (
                    <button
                      onClick={() => handleCreateUpgrade(s)}
                      className="px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                      style={{ background: P.aSoft, color: P.aText }}
                    >
                      Add
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pipeline */}
      {upgrades.length > 0 && (
        <div className="flex flex-col gap-2">
          {/* Planned */}
          {planned.length > 0 && (
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: P.inkFaint }}>Planned</p>
              {planned.map((upgrade) => {
                const meta = COMPONENT_TYPE_META[upgrade.componentType];
                const status = STATUS_META[upgrade.status];
                return (
                  <div key={upgrade.id} className="flex items-start gap-2 p-2 rounded-lg mb-1" style={{ background: "color-mix(in srgb, #0000.02)" }}>
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: status.bg }}>
                      <i className={`${meta.icon} text-[10px]`} style={{ color: status.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold" style={{ color: P.ink }}>{meta.label}</span>
                        <span className="text-[8px] font-black px-1 py-0.5 rounded uppercase" style={{ background: status.bg, color: status.color }}>{status.label}</span>
                      </div>
                      <p className="text-[9px]" style={{ color: P.inkMuted }}>{upgrade.reason}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Ordered */}
          {ordered.length > 0 && (
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: P.inkFaint }}>Ordered</p>
              {ordered.map((upgrade) => {
                const meta = COMPONENT_TYPE_META[upgrade.componentType];
                const status = STATUS_META[upgrade.status];
                return (
                  <div key={upgrade.id} className="flex items-start gap-2 p-2 rounded-lg mb-1" style={{ background: "color-mix(in srgb, #0000.02)" }}>
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: status.bg }}>
                      <i className={`${meta.icon} text-[10px]`} style={{ color: status.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold" style={{ color: P.ink }}>{meta.label}</span>
                        <span className="text-[8px] font-black px-1 py-0.5 rounded uppercase" style={{ background: status.bg, color: status.color }}>{status.label}</span>
                      </div>
                      {upgrade.targetSpec && (
                        <p className="text-[9px]" style={{ color: P.inkMuted }}>
                          Target: {[upgrade.targetSpec.brand, upgrade.targetSpec.model].filter(Boolean).join(" ") || "Custom spec"}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Installed */}
          {installed.length > 0 && (
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: P.inkFaint }}>Installed</p>
              {installed.slice(0, 2).map((upgrade) => {
                const meta = COMPONENT_TYPE_META[upgrade.componentType];
                const status = STATUS_META[upgrade.status];
                return (
                  <div key={upgrade.id} className="flex items-start gap-2 p-2 rounded-lg mb-1" style={{ background: P.okBg }}>
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: status.bg }}>
                      <i className={`${meta.icon} text-[10px]`} style={{ color: status.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold" style={{ color: P.ink }}>{meta.label}</span>
                        <span className="text-[8px] font-black px-1 py-0.5 rounded uppercase" style={{ background: status.bg, color: status.color }}>{status.label}</span>
                      </div>
                      {upgrade.healthScoreBefore != null && upgrade.healthScoreAfter != null && (
                        <p className="text-[9px]" style={{ color: P.ok }}>
                          Health: {upgrade.healthScoreBefore} → {upgrade.healthScoreAfter}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
              {installed.length > 2 && (
                <p className="text-[9px] text-center" style={{ color: P.inkFaint }}>+{installed.length - 2} more installed</p>
              )}
            </div>
          )}
        </div>
      )}

      {upgrades.length === 0 && suggestions.length === 0 && !loading && (
        <div className="text-center py-3">
          <p className="text-[11px]" style={{ color: P.inkMuted }}>No pending upgrades.</p>
          <button
            onClick={() => openWatt({ prefill: `Should I upgrade anything on my ${systemName}?`, page: "rig-hub" })}
            className="text-[10px] font-bold mt-1 cursor-pointer"
            style={{ color: P.aText }}
          >
            Ask Watt for suggestions
          </button>
        </div>
      )}

      {/* Upgrade Planner taste — for locked users */}
      <FeatureTasteStrip feature="upgrade_planner" variant="teaser" className="mt-2" />
    </div>
  );
}