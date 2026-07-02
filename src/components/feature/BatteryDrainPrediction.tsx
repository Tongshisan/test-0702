import { useState, useEffect, useMemo } from "react";

interface Props {
  currentSoc: number;
  batteryAh: number;
  systemVoltage: number;
  dcLoadW: number;
  acLoadW: number;
  solarW: number | null;
}

function formatTimeUntil(targetSoc: number, currentSoc: number, batteryAh: number, voltage: number, netDrawW: number): string {
  if (netDrawW <= 0) return "Never — net positive";
  const usableWh = (batteryAh * voltage) * (currentSoc / 100 - targetSoc / 100);
  const hours = usableWh / netDrawW;
  if (hours < 0) return "Already below target";
  if (hours < 1) return `${Math.round(hours * 60)} minutes`;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m}m`;
}

function getTimeString(hoursFromNow: number): string {
  const d = new Date(Date.now() + hoursFromNow * 3600000);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function BatteryDrainPrediction({ currentSoc, batteryAh, systemVoltage, dcLoadW, acLoadW, solarW }: Props) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const totalLoadW = dcLoadW + acLoadW;
  const netDrawW = totalLoadW - (solarW ?? 0);
  const batteryWh = batteryAh * systemVoltage;

  const predictions = useMemo(() => {
    const targets = [50, 30, 20, 10];
    return targets.map((target) => ({
      target,
      timeUntil: formatTimeUntil(target, currentSoc, batteryAh, systemVoltage, netDrawW),
      atTime: getTimeString((batteryWh * (currentSoc - target) / 100) / Math.max(netDrawW, 1)),
      isCritical: target <= 20,
    }));
  }, [currentSoc, batteryAh, systemVoltage, netDrawW, batteryWh]);

  const isCharging = netDrawW < 0;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: isCharging ? "rgba(34,197,94,0.1)" : "rgba(249,115,22,0.1)" }}>
            <i className={`${isCharging ? "ri-battery-charge-line" : "ri-battery-low-line"} text-sm`} style={{ color: isCharging ? "var(--color-success)" : "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Battery Drain Prediction</p>
            <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
              {isCharging
                ? `Net +${Math.abs(Math.round(netDrawW))}W (solar exceeds load)`
                : `Net -${Math.round(netDrawW)}W (load exceeds solar)`}
            </p>
          </div>
        </div>
        <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: isCharging ? "rgba(34,197,94,0.1)" : "rgba(249,115,22,0.1)", color: isCharging ? "var(--color-success)" : "var(--color-warning)" }}>
          {isCharging ? "Charging" : "Draining"}
        </span>
      </div>

      <div className="p-4 flex flex-col gap-2">
        {predictions.map((p) => (
          <div key={p.target} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: p.isCritical ? "rgba(239,68,68,0.04)" : "#faf8f4", border: p.isCritical ? "1px solid rgba(239,68,68,0.15)" : "1px solid #f0ece4" }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: p.isCritical ? "rgba(239,68,68,0.1)" : "rgba(249,115,22,0.1)" }}>
              <span className="text-xs font-black" style={{ color: p.isCritical ? "var(--color-danger)" : "var(--color-warning)" }}>{p.target}%</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                {p.timeUntil === "Never — net positive" ? "Won't reach this level" : `${p.timeUntil} remaining`}
              </p>
              {p.timeUntil !== "Never — net positive" && p.timeUntil !== "Already below target" && (
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>Estimated at ~{p.atTime}</p>
              )}
            </div>
            {p.isCritical && (
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-4 py-2.5 border-t" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <p className="text-[9px]" style={{ color: "#a0a89e" }}>
          Based on current load of {Math.round(totalLoadW)}W and {solarW ? `${Math.round(solarW)}W solar` : "no solar data"}. Assumes constant conditions.
        </p>
      </div>
    </div>
  );
}