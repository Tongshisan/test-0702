import { useState } from "react";

interface PowerBudgetPanelProps {
  dailyYieldWh: number;
  dailyLoadWh: number;
  batteryUsableWh: number;
  avgSunHours: number;
  panelWatts: number;
}

export default function PowerBudgetPanel({
  dailyYieldWh,
  dailyLoadWh,
  batteryUsableWh,
  avgSunHours,
  panelWatts,
}: PowerBudgetPanelProps) {
  const [cloudDays, setCloudDays] = useState(0);
  const [extraLoadPct, setExtraLoadPct] = useState(0);
  const [tripDays, setTripDays] = useState(7);

  // Simulate cloudy days impact
  const cloudFactor = 1 - cloudDays * 0.15; // each cloudy day reduces yield by 15%
  const adjustedYield = Math.round(dailyYieldWh * Math.max(0.1, cloudFactor));
  const adjustedLoad = Math.round(dailyLoadWh * (1 + extraLoadPct / 100));

  const dailyDeficit = adjustedLoad - adjustedYield;
  const autonomyDays = batteryUsableWh > 0 && dailyDeficit > 0
    ? Math.round((batteryUsableWh / dailyDeficit) * 10) / 10
    : dailyDeficit <= 0 ? Infinity : 0;

  const tripTotalYield = adjustedYield * tripDays;
  const tripTotalLoad = adjustedLoad * tripDays;
  const tripBalance = tripTotalYield - tripTotalLoad;
  const tripCoveragePercent = adjustedLoad > 0 ? Math.round((adjustedYield / adjustedLoad) * 100) : 0;

  function coverageColor(pct: number): string {
    if (pct >= 100) return "var(--color-success)";
    if (pct >= 80) return "var(--color-warning)";
    if (pct >= 60) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  const color = coverageColor(tripCoveragePercent);

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "#fff", border: "1px solid #e0dbd0" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex items-center gap-2.5"
        style={{ borderColor: "#f0ece4", background: "#faf8f4" }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#38bdf812", border: "1px solid #38bdf825" }}>
          <i className="ri-calculator-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Power Budget Simulator</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Adjust conditions to see the impact</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5">
        {/* Sliders */}
        <div className="flex flex-col gap-4">
          {/* Cloudy days */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                <i className="ri-cloud-line mr-1.5" style={{ color: "#94a3b8" }} />
                Cloudy days per week
              </label>
              <span
                className="text-xs font-black px-2 py-0.5 rounded-full"
                style={{
                  background: cloudDays === 0 ? "color-mix(in srgb, var(--color-success) 7%, transparent)" : cloudDays <= 2 ? "color-mix(in srgb, var(--color-warning) 7%, transparent)" : "color-mix(in srgb, var(--color-danger) 7%, transparent)",
                  color: cloudDays === 0 ? "var(--color-success)" : cloudDays <= 2 ? "var(--color-warning)" : "var(--color-danger)",
                }}
              >
                {cloudDays} day{cloudDays !== 1 ? "s" : ""}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={7}
              value={cloudDays}
              onChange={(e) => setCloudDays(Number(e.target.value))}
              className="w-full"
              style={{ accentColor: "#38bdf8" }}
            />
            <div className="flex justify-between text-[9px] mt-1" style={{ color: "#a0b0a4" }}>
              <span>Clear skies</span>
              <span>Full week overcast</span>
            </div>
          </div>

          {/* Extra load */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                <i className="ri-plug-2-line mr-1.5" style={{ color: "var(--color-warning)" }} />
                Extra load (AC, heating, etc.)
              </label>
              <span
                className="text-xs font-black px-2 py-0.5 rounded-full"
                style={{
                  background: extraLoadPct === 0 ? "color-mix(in srgb, var(--color-success) 7%, transparent)" : extraLoadPct <= 30 ? "color-mix(in srgb, var(--color-warning) 7%, transparent)" : "color-mix(in srgb, var(--color-danger) 7%, transparent)",
                  color: extraLoadPct === 0 ? "var(--color-success)" : extraLoadPct <= 30 ? "var(--color-warning)" : "var(--color-danger)",
                }}
              >
                +{extraLoadPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={extraLoadPct}
              onChange={(e) => setExtraLoadPct(Number(e.target.value))}
              className="w-full"
              style={{ accentColor: "var(--color-warning)" }}
            />
            <div className="flex justify-between text-[9px] mt-1" style={{ color: "#a0b0a4" }}>
              <span>Base loads only</span>
              <span>+100% (AC, heater, etc.)</span>
            </div>
          </div>

          {/* Trip length */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                <i className="ri-calendar-line mr-1.5" style={{ color: "#a78bfa" }} />
                Trip length
              </label>
              <span
                className="text-xs font-black px-2 py-0.5 rounded-full"
                style={{ background: "#a78bfa12", color: "#a78bfa" }}
              >
                {tripDays} days
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={30}
              value={tripDays}
              onChange={(e) => setTripDays(Number(e.target.value))}
              className="w-full"
              style={{ accentColor: "#a78bfa" }}
            />
            <div className="flex justify-between text-[9px] mt-1" style={{ color: "#a0b0a4" }}>
              <span>1 day</span>
              <span>30 days</span>
            </div>
          </div>
        </div>

        {/* Results */}
        <div
          className="rounded-xl p-4"
          style={{ background: `${color}06`, border: `1px solid ${color}20` }}
        >
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Simulated Result</p>
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
              style={{ background: `${color}12`, border: `1px solid ${color}25` }}
            >
              <span className="text-[10px] font-bold" style={{ color }}>
                {tripCoveragePercent}% coverage
              </span>
            </div>
          </div>

          {/* Coverage bar */}
          <div className="w-full rounded-full h-2 mb-3" style={{ background: "#f0ece4" }}>
            <div
              className="h-2 rounded-full transition-all"
              style={{ width: `${Math.min(tripCoveragePercent, 100)}%`, background: color }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              {
                label: "Daily Yield",
                value: `${adjustedYield}Wh`,
                sub: cloudDays > 0 ? `↓ from ${dailyYieldWh}Wh` : "No cloud impact",
                color: "var(--color-success)",
              },
              {
                label: "Daily Load",
                value: `${adjustedLoad}Wh`,
                sub: extraLoadPct > 0 ? `↑ from ${dailyLoadWh}Wh` : "Base loads",
                color: "var(--color-warning)",
              },
              {
                label: "Trip Balance",
                value: tripBalance >= 0 ? `+${Math.round(tripBalance / 1000 * 10) / 10}kWh` : `${Math.round(tripBalance / 1000 * 10) / 10}kWh`,
                sub: `over ${tripDays} days`,
                color: tripBalance >= 0 ? "var(--color-success)" : "var(--color-danger)",
              },
              {
                label: "Battery Backup",
                value: autonomyDays === Infinity ? "∞" : `${autonomyDays}d`,
                sub: dailyDeficit <= 0 ? "Surplus — no drain" : "Without solar",
                color: "#38bdf8",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg p-2.5"
                style={{ background: "rgba(255,255,255,0.7)" }}
              >
                <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0b0a4" }}>
                  {stat.label}
                </p>
                <p className="text-sm font-black" style={{ color: stat.color }}>{stat.value}</p>
                <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{stat.sub}</p>
              </div>
            ))}
          </div>

          {/* Warning if bad */}
          {tripCoveragePercent < 60 && (
            <div
              className="mt-3 flex items-start gap-2 p-2.5 rounded-lg"
              style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.15)" }}
            >
              <i className="ri-alert-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                {cloudDays > 3
                  ? "Too many cloudy days — consider shore power or driving to charge on overcast days."
                  : extraLoadPct > 50
                  ? "High extra loads are draining your system — reduce AC/heating use or add more panels."
                  : "Your system may struggle on this trip — consider upgrading panels or battery capacity."}
              </p>
            </div>
          )}
        </div>

        {/* System specs used */}
        <div className="flex items-center gap-3 text-[10px]" style={{ color: "#a0b0a4" }}>
          <i className="ri-information-line" />
          <span>
            Based on {panelWatts}W panels · {avgSunHours.toFixed(1)}h avg sun · {Math.round(batteryUsableWh / 1000 * 10) / 10}kWh usable battery
          </span>
        </div>
      </div>
    </div>
  );
}
