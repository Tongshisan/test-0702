import { useState } from "react";

interface WhatIfUpgradePanelProps {
  currentPanelWatts: number;
  currentBatteryAh: number;
  currentBatteryWh: number;
  currentVoltage: number;
  dailyLoadWh: number;
  avgSunHours: number;
  currentCoveragePercent: number;
  hasDCDC: boolean;
}

export default function WhatIfUpgradePanel({
  currentPanelWatts,
  currentBatteryAh,
  currentBatteryWh,
  currentVoltage,
  dailyLoadWh,
  avgSunHours,
  currentCoveragePercent,
  hasDCDC,
}: WhatIfUpgradePanelProps) {
  const [extraPanels, setExtraPanels] = useState(0);
  const [extraBattery, setExtraBattery] = useState(0);
  const [addDCDC, setAddDCDC] = useState(false);

  const newPanelWatts = currentPanelWatts + extraPanels;
  const newBatteryWh = currentBatteryWh + extraBattery * currentVoltage * 0.9;
  const newDailyYield = newPanelWatts * avgSunHours * 0.80 + (addDCDC && !hasDCDC ? 300 : 0);
  const newCoverage = dailyLoadWh > 0 ? Math.round((newDailyYield / dailyLoadWh) * 100) : 0;
  const newAutonomy = dailyLoadWh > 0 ? Math.round((newBatteryWh / dailyLoadWh) * 10) / 10 : 0;

  const coverageDelta = newCoverage - currentCoveragePercent;

  function coverageColor(pct: number): string {
    if (pct >= 100) return "var(--color-success)";
    if (pct >= 80) return "var(--color-warning)";
    if (pct >= 60) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  const upgrades = [
    {
      id: "panels-100",
      label: "+100W panels",
      icon: "ri-sun-line",
      desc: "One extra 100W panel",
      on: () => setExtraPanels(100),
      off: () => setExtraPanels(0),
      active: extraPanels === 100,
      cost: "$120-180",
    },
    {
      id: "panels-200",
      label: "+200W panels",
      icon: "ri-sun-line",
      desc: "Two extra 100W panels",
      on: () => setExtraPanels(200),
      off: () => setExtraPanels(0),
      active: extraPanels === 200,
      cost: "$240-360",
    },
    {
      id: "battery-100",
      label: "+100Ah battery",
      icon: "ri-battery-2-charge-line",
      desc: "Extra 100Ah LiFePO4",
      on: () => setExtraBattery(100),
      off: () => setExtraBattery(0),
      active: extraBattery === 100,
      cost: "$400-600",
    },
    {
      id: "battery-200",
      label: "+200Ah battery",
      icon: "ri-battery-2-charge-line",
      desc: "Extra 200Ah LiFePO4",
      on: () => setExtraBattery(200),
      off: () => setExtraBattery(0),
      active: extraBattery === 200,
      cost: "$800-1200",
    },
    ...(hasDCDC
      ? []
      : [{
          id: "dcdc",
          label: "Add DC-DC charger",
          icon: "ri-car-line",
          desc: "Charge from alternator while driving",
          on: () => setAddDCDC(true),
          off: () => setAddDCDC(false),
          active: addDCDC,
          cost: "$200-400",
        }]),
  ];

  const anyActive = extraPanels > 0 || extraBattery > 0 || addDCDC;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(167,139,250,0.1)", border: "1px solid rgba(167,139,250,0.2)" }}>
          <i className="ri-lightbulb-flash-line text-sm" style={{ color: "#a78bfa" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>What If I Upgrade?</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>See how upgrades change your trip coverage</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Upgrade toggles */}
        <div className="grid grid-cols-2 gap-2">
          {upgrades.map((u) => (
            <button
              key={u.id}
              onClick={() => u.active ? u.off() : u.on()}
              className="flex flex-col gap-1 p-3 rounded-xl text-left cursor-pointer transition-all"
              style={{
                background: u.active ? `${coverageColor(newCoverage)}08` : "#f8f6f1",
                border: `1px solid ${u.active ? coverageColor(newCoverage) + "40" : "#e8e3da"}`,
              }}
            >
              <div className="flex items-center gap-2">
                <i className={`${u.icon} text-xs`} style={{ color: u.active ? coverageColor(newCoverage) : "#a0b0a4" }} />
                <span className="text-xs font-bold" style={{ color: u.active ? "#1c2b1e" : "#6b7c6e" }}>{u.label}</span>
              </div>
              <span className="text-[9px]" style={{ color: "#a0b0a4" }}>{u.desc}</span>
              <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>{u.cost}</span>
            </button>
          ))}
        </div>

        {/* Result */}
        {anyActive && (
          <div
            className="rounded-xl p-4"
            style={{ background: `${coverageColor(newCoverage)}06`, border: `1px solid ${coverageColor(newCoverage)}20` }}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Upgraded Result</p>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px]" style={{ color: "#a0b0a4" }}>Current: {currentCoveragePercent}%</span>
                <i className="ri-arrow-right-line text-[10px]" style={{ color: "#a0b0a4" }} />
                <span className="text-sm font-black" style={{ color: coverageColor(newCoverage) }}>{newCoverage}%</span>
              </div>
            </div>

            <div className="w-full rounded-full h-2 mb-3" style={{ background: "#f0ece4" }}>
              <div className="h-2 rounded-full transition-all" style={{ width: `${Math.min(newCoverage, 100)}%`, background: coverageColor(newCoverage) }} />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Daily Yield", value: `${Math.round(newDailyYield)}Wh`, color: "var(--color-success)" },
                { label: "Coverage", value: `${newCoverage}%`, color: coverageColor(newCoverage) },
                { label: "Autonomy", value: `${newAutonomy}d`, color: "#38bdf8" },
              ].map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{s.label}</p>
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
          </div>
        )}

        {!anyActive && (
          <p className="text-xs text-center" style={{ color: "#a0b0a4" }}>
            Toggle upgrades above to see the impact on your trip
          </p>
        )}
      </div>
    </div>
  );
}
