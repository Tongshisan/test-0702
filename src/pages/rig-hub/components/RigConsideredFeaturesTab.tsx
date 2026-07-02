/**
 * RigConsideredFeaturesTab — "What you've considered or should consider adding"
 *
 * This tab is the gap-analysis / recommendation / upgrade-thinking space.
 * Not your current inventory, not your trip readiness — it's the "what's missing" conversation.
 *
 * Content:
 *  - SolarGapAnalysis (from Components)
 *  - Solar Performance vs Rating card (from Components)
 *  - Undersized solar warning (from Components)
 *  - SolarRealityCard
 *  - SmartFixPanel
 *  - PendingUpgradesPanel
 *  - WhatIfUpgradePanel
 */

import { useState } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import RigTabShell from "./RigTabShell";
import AskWattTabSection from "./AskWattTabSection";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { inventoryTotalSolarW, batteryUsableWh, batteryBankMaxDischargeA, safeInventory } from "@/lib/atomicComponents";
import SolarGapAnalysis from "./SolarGapAnalysis";
import SolarRealityCard from "./dashboard/SolarRealityCard";
import SmartFixPanel from "./SmartFixPanel";
import PendingUpgradesPanel from "./PendingUpgradesPanel";
import { calculateRealWorldSolarW } from "@/lib/solarCapacity";
import type { SystemType } from "@/lib/systemData";
import type { ReadinessGap } from "@/hooks/useRigReadiness";
import { getDisplayName } from "@/lib/systemData";
import type { Season, SeasonalData } from "@/hooks/useSeasonalProfile";

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  dailyWh: number;
  sunHours: number;
  dcWh: number;
  acWh: number;
  loadsCount: number;
  totalAh: number;
  totalSolarW: number;
  readinessGaps: ReadinessGap[];
  onSystemChanged: () => void;
  onLogDevice: (categoryId: string) => void;
  onTabChange: (tab: string) => void;
  onAskWatt: (prefill: string) => void;
  activeSeason: Season;
  allSeasonsData: Record<Season, SeasonalData> | null;
  onNavigateToArray?: (arrayId: string) => void;
}

export default function RigConsideredFeaturesTab({
  system,
  locationProfile,
  dailyWh,
  sunHours,
  dcWh,
  acWh,
  loadsCount,
  totalAh,
  totalSolarW,
  readinessGaps,
  onSystemChanged,
  onLogDevice,
  onTabChange,
  onAskWatt,
  activeSeason,
  allSeasonsData,
  onNavigateToArray,
}: Props) {
  const voltage = system.voltage ?? 12;
  const ai = safeInventory(system.atomicInventory);

  const [selectedGap, setSelectedGap] = useState<ReadinessGap | null>(null);

  // ── Solar performance metrics ──────────────────────────────────────────
  const totalNameplateW = inventoryTotalSolarW(ai);
  const regionId = system.locationHint ?? "au";
  const solarResult = totalNameplateW > 0 && locationProfile
    ? calculateRealWorldSolarW(totalNameplateW, totalNameplateW, system.type as SystemType, regionId, locationProfile)
    : totalNameplateW > 0
    ? calculateRealWorldSolarW(totalNameplateW, totalNameplateW, system.type as SystemType, regionId, null)
    : null;

  const installedNameplateW = solarResult?.nameplateW ?? 0;
  const installRecommendW = solarResult?.installRecommendW ?? 0;
  const gapW = Math.max(0, installRecommendW - installedNameplateW);
  const isUndersized = gapW > 20;

  // Location profile completeness check
  const missingTilt = !locationProfile || locationProfile.lat == null;
  const missingAzimuth = !locationProfile || locationProfile.roofDirection == null;
  const missingShade = !locationProfile || !locationProfile.shadeRisk;
  const locationProfileIncomplete = missingTilt || missingAzimuth || missingShade;

  // Effective voltage for battery calculations
  const effVoltage = (() => {
    if (ai.batteries.length > 0) {
      const chem = (ai.batteries[0].chemistry ?? "").toLowerCase();
      if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
    }
    return voltage;
  })();
  const batteryWh = totalAh * effVoltage;

  const hasAny = ai.batteries.length > 0 || ai.solarArrays.length > 0 || ai.chargeControllers.length > 0 || ai.inverters.length > 0;

  const displayName = getDisplayName(system);

  // ── WhatIf upgrade panel values ────────────────────────────────────────
  const effectiveDod = (() => {
    if (ai.batteries.length > 0) {
      const chem = (ai.batteries[0].chemistry ?? "lifepo4").toLowerCase();
      return chem === "lifepo4" ? 0.95 : chem === "agm" ? 0.50 : chem === "gel" ? 0.50 : 0.95;
    }
    return 0.95;
  })();
  const usableBatteryWh = Math.round(batteryWh * effectiveDod);
  const hasDCDC = ai.dcdcChargers.length > 0;
  const currentCoverage = dailyWh > 0 ? Math.round((totalSolarW * sunHours * 0.80 / dailyWh) * 100) : 0;
  const [whatIfExpanded, setWhatIfExpanded] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.considered;

  // ── WhatIf toggle state ───────────────────────────────────────────────
  const [extraPanels, setExtraPanels] = useState(0);
  const [extraBattery, setExtraBattery] = useState(0);
  const [addDCDC, setAddDCDC] = useState(false);

  const newPanelWatts = totalSolarW + extraPanels;
  const newBatteryWh = usableBatteryWh + extraBattery * effVoltage * 0.9;
  const newDailyYield = newPanelWatts * sunHours * 0.80 + (addDCDC && !hasDCDC ? 300 : 0);
  const newCoverage = dailyWh > 0 ? Math.round((newDailyYield / dailyWh) * 100) : 0;
  const newAutonomy = dailyWh > 0 ? Math.round((newBatteryWh / dailyWh) * 10) / 10 : 0;
  const coverageDelta = newCoverage - currentCoverage;

  function coverageColor(pct: number): string {
    if (pct >= 100) return "var(--color-success)";
    if (pct >= 80) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  const whatIfUpgrades = [
    { id: "panels-100", label: "+100W panels", icon: "ri-sun-line", desc: "One extra 100W panel", on: () => setExtraPanels(100), off: () => setExtraPanels(0), active: extraPanels === 100, cost: "$120-180" },
    { id: "panels-200", label: "+200W panels", icon: "ri-sun-line", desc: "Two extra 100W panels", on: () => setExtraPanels(200), off: () => setExtraPanels(0), active: extraPanels === 200, cost: "$240-360" },
    { id: "battery-100", label: "+100Ah battery", icon: "ri-battery-2-charge-line", desc: "Extra 100Ah LiFePO4", on: () => setExtraBattery(100), off: () => setExtraBattery(0), active: extraBattery === 100, cost: "$400-600" },
    { id: "battery-200", label: "+200Ah battery", icon: "ri-battery-2-charge-line", desc: "Extra 200Ah LiFePO4", on: () => setExtraBattery(200), off: () => setExtraBattery(0), active: extraBattery === 200, cost: "$800-1200" },
    ...(hasDCDC ? [] : [{ id: "dcdc", label: "Add DC-DC charger", icon: "ri-car-line", desc: "Charge from alternator while driving", on: () => setAddDCDC(true), off: () => setAddDCDC(false), active: addDCDC, cost: "$200-400" }]),
  ];

  const anyWhatIfActive = extraPanels > 0 || extraBattery > 0 || addDCDC;

  return (
    <>
      <RigTabShell
      icon="ri-lightbulb-flash-line"
      title="Features I'm considering for this rig"
      description="These are some of the things I was looking at to include in the build but have moved them for now — gap analysis, upgrade simulator, and smart fix suggestions."
      color="var(--color-build)"
      headerAction={<HelpButton onClick={() => setHelpOpen(true)} color="var(--color-build)" />}
    >

      {/* ── Solar Gap Analysis ── */}
      {(dailyWh ?? 0) > 0 && (sunHours ?? 0) > 0 && (
        <SolarGapAnalysis
          inventory={ai}
          systemVoltage={voltage}
          dailyWh={dailyWh}
          sunHours={sunHours}
          systemType={system.type}
        />
      )}

      {/* ── Solar Performance vs Rating ── */}
      {solarResult && totalNameplateW > 0 && (
        <>
          {/* Gap warning chip */}
          {isUndersized && (
            <div className="flex items-start gap-2.5 rounded-2xl border p-4" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-danger) 22%, var(--color-border))" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)" }}>
                <i className="ri-alert-line text-xs" style={{ color: "var(--color-danger)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Undersized by {gapW}W — consider adding portable solar</p>
                <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  You have {installedNameplateW}W nameplate but your losses mean real-world output is only ~{solarResult.realWorldW}W.
                  {" "}Install at least {installRecommendW}W to cover your loads after derating.
                </p>
              </div>
            </div>
          )}

          {/* Performance vs Rating card */}
          <div className="rounded-2xl border p-4" style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-build) 18%, var(--color-border))" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
                <i className="ri-sun-line text-xs" style={{ color: "var(--color-build)" }} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--color-build)" }}>Performance vs Rating</span>
              {solarResult.usedLocationProfile && (
                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>Using your location</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl p-3" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <p className="text-[8px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Nameplate</p>
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{solarResult.nameplateW}<span className="text-xs font-bold ml-0.5" style={{ color: "var(--color-ink-muted)" }}>W</span></p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Sticker value</p>
              </div>
              <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-build) 6%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-build) 22%, var(--color-border))" }}>
                <p className="text-[8px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-build)" }}>Real-world</p>
                <p className="text-lg font-black" style={{ color: solarResult.totalLossPct > 25 ? "var(--color-danger)" : "var(--color-build)" }}>{solarResult.realWorldW}<span className="text-xs font-bold ml-0.5">W</span></p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>-{solarResult.totalLossPct}% from losses</p>
              </div>
            </div>
            <p className="text-[9px] mt-2 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
              Heat, dust, tilt &amp; orientation combine for {solarResult.totalLossPct}% loss.
              {" "}{solarResult.usedLocationProfile ? "Based on your location profile settings." : "Based on regional estimates — sharpen this by setting tilt &amp; azimuth in your location profile."}
            </p>
          </div>

          {/* Location profile tilt/azimuth/shade nudge */}
          {locationProfileIncomplete && (
            <div className="flex items-start gap-3 rounded-2xl border p-4" style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-build) 22%, var(--color-border))" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
                <i className="ri-map-pin-line text-xs" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-build)" }}>Improve accuracy by 15–30%</p>
                <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  Set your panel tilt, direction, and shade risk in the <strong>Location tab</strong> — these three values alone improve real-world estimates by 15–30%. Right now we&apos;re using regional averages.
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {missingTilt && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>Missing tilt angle</span>}
                  {missingAzimuth && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>Missing panel direction</span>}
                  {missingShade && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>Missing shade risk</span>}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Solar Reality Card ── */}
      {locationProfile && (
        <SolarRealityCard
          system={system}
          locationProfile={locationProfile}
          activeSeason={activeSeason}
          allSeasonsData={allSeasonsData}
          onTabChange={onTabChange}
          onNavigateToArray={onNavigateToArray}
        />
      )}

      {/* ── What If Upgrade Simulator ── */}
      {hasAny && dailyWh > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <button
            onClick={() => setWhatIfExpanded(!whatIfExpanded)}
            className="w-full flex items-center justify-between px-5 py-4 cursor-pointer transition-all"
            style={{ background: whatIfExpanded ? "var(--color-surface-subtle)" : "transparent" }}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-bar-chart-grouped-line text-lg" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="text-left">
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>What If I Upgrade?</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Simulate adding panels, batteries, or DC-DC charging</p>
              </div>
            </div>
            <i className={`${whatIfExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
          </button>

          {whatIfExpanded && (
            <div className="px-5 pb-5 space-y-4">
              {/* Upgrade toggles */}
              <div className="grid grid-cols-2 gap-2">
                {whatIfUpgrades.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => u.active ? u.off() : u.on()}
                    className="flex flex-col gap-1 p-3 rounded-xl text-left cursor-pointer transition-all"
                    style={{
                      background: u.active ? `${coverageColor(newCoverage)}08` : "var(--color-surface-subtle)",
                      border: `1px solid ${u.active ? coverageColor(newCoverage) + "40" : "var(--color-surface-border)"}`,
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <i className={`${u.icon} text-xs`} style={{ color: u.active ? coverageColor(newCoverage) : "var(--color-ink-faint)" }} />
                      <span className="text-xs font-bold" style={{ color: u.active ? "var(--color-ink)" : "var(--color-ink-muted)" }}>{u.label}</span>
                    </div>
                    <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{u.desc}</span>
                    <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>{u.cost}</span>
                  </button>
                ))}
              </div>

              {/* Result */}
              {anyWhatIfActive && (
                <div className="rounded-xl p-4" style={{ background: `${coverageColor(newCoverage)}06`, border: `1px solid ${coverageColor(newCoverage)}20` }}>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>Upgraded Result</p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Current: {currentCoverage}%</span>
                      <i className="ri-arrow-right-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                      <span className="text-sm font-black" style={{ color: coverageColor(newCoverage) }}>{newCoverage}%</span>
                    </div>
                  </div>
                  <div className="w-full rounded-full h-2 mb-3" style={{ background: "var(--color-surface-muted)" }}>
                    <div className="h-2 rounded-full transition-all" style={{ width: `${Math.min(newCoverage, 100)}%`, background: coverageColor(newCoverage) }} />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Daily Yield", value: `${Math.round(newDailyYield)}Wh`, color: "var(--color-success)" },
                      { label: "Coverage", value: `${newCoverage}%`, color: coverageColor(newCoverage) },
                      { label: "Autonomy", value: `${newAutonomy}d`, color: "var(--color-learn)" },
                    ].map((s) => (
                      <div key={s.label} className="text-center">
                        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{s.label}</p>
                        <p className="text-sm font-black" style={{ color: s.color }}>{s.value}</p>
                      </div>
                    ))}
                  </div>
                  {coverageDelta > 0 && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <i className="ri-arrow-up-line text-xs" style={{ color: "var(--color-success)" }} />
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>+{coverageDelta}% coverage with these upgrades</span>
                    </div>
                  )}
                  <button
                    onClick={() => onAskWatt(`What would happen if I upgraded my solar panels and battery on my ${displayName}? ${currentCoverage}% coverage to ${newCoverage}%`)}
                    className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                    style={{ background: "var(--color-build)", color: "white" }}
                  >
                    <i className="ri-robot-line text-xs" />
                    Ask Watt about this upgrade
                  </button>
                </div>
              )}

              {!anyWhatIfActive && (
                <p className="text-xs text-center" style={{ color: "var(--color-ink-faint)" }}>
                  Toggle upgrades above to see the impact on your rig
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Pending Upgrades Panel ── */}
      {hasAny && (
        <PendingUpgradesPanel
          systemId={system.id}
          systemName={displayName}
          systemVoltage={voltage}
          batteryAh={totalAh > 0 ? totalAh : null}
          totalSolarW={totalSolarW > 0 ? totalSolarW : null}
          dailyWh={dailyWh > 0 ? dailyWh : null}
          readinessGaps={readinessGaps}
        />
      )}

      {/* ── Smart Fix Panel trigger ── */}
      {readinessGaps.length > 0 && (
        <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className="ri-tools-line text-xs" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Smart Fixes</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Guided resolution for each gap in your rig</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {readinessGaps.slice(0, 5).map((gap) => (
              <button
                key={gap.id}
                onClick={() => setSelectedGap(gap)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all text-left"
                style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-build) 30%, var(--color-border))"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; }}
              >
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: gap.severity === "critical" ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                  <i className={`${gap.severity === "critical" ? "ri-error-warning-line" : "ri-alert-line"} text-xs`} style={{ color: gap.severity === "critical" ? "var(--color-danger)" : "var(--color-warning)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{gap.title}</p>
                  <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>{gap.message}</p>
                </div>
                <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Smart Fix Panel Modal ── */}
      {selectedGap && (
        <SmartFixPanel
          gap={selectedGap}
          system={system}
          locationProfile={locationProfile}
          dcWh={dcWh}
          acWh={acWh}
          loadsCount={loadsCount}
          remainingGaps={readinessGaps.filter((g) => g.id !== selectedGap.id)}
          onClose={() => setSelectedGap(null)}
          onLogDevice={onLogDevice}
          onSwitchTab={onTabChange}
          onAcknowledge={() => {}}
          onAskWatt={onAskWatt}
        />
      )}

      {/* ── Empty state ── */}
      {!hasAny && (dailyWh ?? 0) === 0 && (
        <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "var(--color-surface-subtle)" }}>
            <i className="ri-lightbulb-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Nothing to consider yet</p>
          <p className="text-xs max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Add components and loads to your rig to see gap analysis, upgrade recommendations, and feature suggestions here.
          </p>
        </div>
      )}

      {/* ── Ask Watt — Considered-specific questions ── */}
      <div className="mt-5">
        <AskWattTabSection
          system={system}
          season={activeSeason}
          prompts={[
            { icon: "ri-lightbulb-flash-line", label: "Best upgrade for my rig?", question: "What's the single best upgrade for my {name} right now based on my current setup?" },
            { icon: "ri-sun-line", label: "More solar or more battery?", question: "Should I add more solar panels or more battery capacity to my {name} first?" },
            { icon: "ri-car-line", label: "Add DC-DC charging?", question: "Would adding a DC-DC charger to my {name} make a big difference for off-grid trips?" },
            { icon: "ri-bar-chart-grouped-line", label: "Upgrade impact?", question: "What would be the impact of upgrading my {name}'s solar from my current setup to 400W?" },
          ]}
        />
      </div>
      </RigTabShell>

      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}