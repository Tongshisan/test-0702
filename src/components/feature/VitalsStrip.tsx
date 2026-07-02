/**
 * VitalsStrip — Unified vehicle vitals: Battery + Tanks + Temperature
 * Shows on the home dashboard for users with monitoring or manual tank data
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTankLevels } from "@/hooks/useTankLevels";
import { useTemperatureReadings } from "@/hooks/useTemperatureReadings";

interface Props {
  systemId: string;
  socPercent?: number | null;
  batteryVoltage?: number | null;
  className?: string;
}

const TANK_COLORS: Record<string, string> = {
  fresh: "#0ea5e9",
  grey: "#78716c",
  black: "#7c3aed",
  lpg: "var(--color-warning)",
};

const TANK_ICONS: Record<string, string> = {
  fresh: "ri-drop-line",
  grey: "ri-water-flash-line",
  black: "ri-alert-line",
  lpg: "ri-fire-line",
};

const TANK_LABELS: Record<string, string> = {
  fresh: "Fresh",
  grey: "Grey",
  black: "Black",
  lpg: "LPG",
};

function getBarColor(pct: number, emptyIsBad: boolean): string {
  if (emptyIsBad) {
    if (pct <= 10) return "var(--color-danger)";
    if (pct <= 25) return "#d97706";
    return "#22c55e";
  } else {
    if (pct >= 90) return "#dc2626";
    if (pct >= 75) return "#d97706";
    return "#22c55e";
  }
}

function SocPill({ soc, voltage }: { soc: number | null | undefined; voltage: number | null | undefined }) {
  const navigate = useNavigate();
  const pct = soc ?? null;
  const color = pct == null ? "#a0b0a4" : pct >= 80 ? "#22c55e" : pct >= 50 ? "#f97316" : "#dc2626";

  return (
    <button
      onClick={() => navigate("/monitoring-connect")}
      className="flex flex-col items-center gap-1.5 p-3 rounded-xl border cursor-pointer transition-all hover:opacity-80 min-w-[72px]"
      style={{ background: "#fff", borderColor: "#e8e3da" }}
      title="Battery State of Charge"
    >
      <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
        <i className="ri-battery-2-charge-line text-sm" style={{ color }} />
      </div>
      <p className="text-base font-black leading-none" style={{ color }}>
        {pct != null ? `${pct}%` : "—"}
      </p>
      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Battery</p>
      {voltage != null && (
        <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{voltage.toFixed(1)}V</p>
      )}
    </button>
  );
}

export default function VitalsStrip({ systemId, socPercent, batteryVoltage, className = "" }: Props) {
  const navigate = useNavigate();
  const { tanks } = useTankLevels(systemId);
  const { readings: tempReadings } = useTemperatureReadings(systemId);
  const [expanded, setExpanded] = useState(false);

  const hasTanks = tanks.length > 0;
  const batteryTemp = tempReadings.find((r) => r.sub_type === "battery");
  const ambientTemp = tempReadings.find((r) => r.sub_type === "ambient");

  // Only show if there's something to display
  const hasData = socPercent != null || hasTanks || batteryTemp != null;
  if (!hasData) return null;

  // Aggregate alerts
  const alerts: string[] = [];
  tanks.forEach((t) => {
    if (t.status === "critical") {
      if (t.tank_type === "fresh" || t.tank_type === "lpg") alerts.push(`${TANK_LABELS[t.tank_type]} critically low`);
      else alerts.push(`${TANK_LABELS[t.tank_type]} tank almost full`);
    }
  });
  if (batteryTemp && batteryTemp.value < 0) alerts.push("Battery temp below 0°C — charging paused");
  if (batteryTemp && batteryTemp.value > 45) alerts.push("Battery overheating");

  return (
    <div className={`rounded-2xl border overflow-hidden ${className}`} style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 cursor-pointer"
        style={{ background: "#faf8f4", borderBottom: "1px solid #f0ece4" }}
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)" }}>
            <i className="ri-pulse-line text-xs" style={{ color: "var(--color-success)" }} />
          </div>
          <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Vehicle Vitals</p>
          {alerts.length > 0 && (
            <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-danger-10)", color: "var(--color-danger)" }}>
              <i className="ri-alarm-warning-line text-[9px]" />{alerts.length} alert{alerts.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); navigate(`/rigs/${systemId}?tab=water`); }}
            className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "#0ea5e9" }}
          >
            Manage
          </button>
          {expanded ? <i className="ri-arrow-up-s-line text-sm" style={{ color: "#a0b0a4" }} /> : <i className="ri-arrow-down-s-line text-sm" style={{ color: "#a0b0a4" }} />}
        </div>
      </button>

      {/* Vitals row — always visible */}
      <div className="px-4 py-3 flex items-start gap-3 overflow-x-auto">
        {/* Battery SoC */}
        <SocPill soc={socPercent} voltage={batteryVoltage} />

        {/* Tank pills */}
        {tanks.map((tank) => {
          const pct = tank.percent ?? 0;
          const emptyIsBad = tank.tank_type === "fresh" || tank.tank_type === "lpg";
          const barColor = getBarColor(pct, emptyIsBad);
          const icon = TANK_ICONS[tank.tank_type] ?? "ri-drop-line";
          const label = TANK_LABELS[tank.tank_type] ?? tank.tank_type;
          const color = TANK_COLORS[tank.tank_type] ?? "#a0b0a4";

          return (
            <button
              key={tank.id}
              onClick={() => navigate(`/rigs/${systemId}?tab=water`)}
              className="flex flex-col items-center gap-1.5 p-3 rounded-xl border cursor-pointer transition-all hover:opacity-80 min-w-[72px]"
              style={{ background: "#fff", borderColor: tank.status === "critical" ? "rgba(220,38,38,0.3)" : "#e8e3da" }}
              title={`${tank.label || label}: ${pct}%`}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
                <i className={`${icon} text-sm`} style={{ color }} />
              </div>
              {/* Mini bar */}
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 6%, transparent)" }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
              </div>
              <p className="text-base font-black leading-none" style={{ color: barColor }}>{pct}%</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{label}</p>
            </button>
          );
        })}

        {/* Temperature pill */}
        {batteryTemp && (
          <button
            onClick={() => navigate(`/rigs/${systemId}?tab=water`)}
            className="flex flex-col items-center gap-1.5 p-3 rounded-xl border cursor-pointer transition-all hover:opacity-80 min-w-[72px]"
            style={{ background: "#fff", borderColor: batteryTemp.value < 0 || batteryTemp.value > 45 ? "rgba(220,38,38,0.3)" : "#e8e3da" }}
            title={`Battery temp: ${batteryTemp.value}°C`}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(251,191,36,0.1)" }}>
              <i className="ri-temp-hot-line text-sm" style={{ color: "#fbbf24" }} />
            </div>
            <p className="text-base font-black leading-none" style={{ color: batteryTemp.value < 0 ? "var(--color-danger)" : batteryTemp.value > 45 ? "var(--color-danger)" : "var(--color-ink)" }}>
              {batteryTemp.value.toFixed(0)}°
            </p>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Batt Temp</p>
          </button>
        )}

        {/* Ambient temp */}
        {ambientTemp && (
          <button
            onClick={() => navigate(`/rigs/${systemId}?tab=water`)}
            className="flex flex-col items-center gap-1.5 p-3 rounded-xl border cursor-pointer transition-all hover:opacity-80 min-w-[72px]"
            style={{ background: "#fff", borderColor: "#e8e3da" }}
            title={`Ambient temp: ${ambientTemp.value}°C`}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(56,189,248,0.1)" }}>
              <i className="ri-sun-cloudy-line text-sm" style={{ color: "#38bdf8" }} />
            </div>
            <p className="text-base font-black leading-none" style={{ color: "#1c2b1e" }}>
              {ambientTemp.value.toFixed(0)}°
            </p>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Ambient</p>
          </button>
        )}

        {/* Add tanks CTA if none */}
        {!hasTanks && (
          <button
            onClick={() => navigate(`/rigs/${systemId}?tab=water`)}
            className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-dashed cursor-pointer transition-all hover:opacity-80 min-w-[72px]"
            style={{ borderColor: "#d0ccc4", background: "#faf8f4" }}
            title="Add tank monitoring"
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(14,165,233,0.08)" }}>
              <i className="ri-add-line text-sm" style={{ color: "#0ea5e9" }} />
            </div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-center" style={{ color: "#a0b0a4" }}>Add Tanks</p>
          </button>
        )}
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="px-4 pb-3 flex flex-col gap-1.5">
          {alerts.map((alert, i) => (
            <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.15)" }}>
              <i className="ri-alarm-warning-line text-xs flex-shrink-0" style={{ color: "var(--color-danger)" }} />
              <p className="text-[11px] font-semibold" style={{ color: "var(--color-danger)" }}>{alert}</p>
            </div>
          ))}
        </div>
      )}

      {/* Expanded: autonomy summary */}
      {expanded && hasTanks && (
        <div className="px-4 pb-4 border-t" style={{ borderColor: "#f0ece4" }}>
          <p className="text-[10px] font-black uppercase tracking-wider mt-3 mb-2" style={{ color: "#a0b0a4" }}>Estimated Autonomy</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {tanks.map((tank) => {
              const emptyIsBad = tank.tank_type === "fresh" || tank.tank_type === "lpg";
              const pct = tank.percent ?? 0;
              const color = TANK_COLORS[tank.tank_type] ?? "#a0b0a4";
              const label = TANK_LABELS[tank.tank_type] ?? tank.tank_type;
              // Rough autonomy estimate
              let days: number | null = null;
              if (tank.current_level_liters != null) {
                if (tank.tank_type === "fresh") days = Math.floor(tank.current_level_liters / 30);
                else if (tank.tank_type === "grey") days = Math.floor((tank.capacity_liters - tank.current_level_liters) / 25);
                else if (tank.tank_type === "black") days = Math.floor((tank.capacity_liters - tank.current_level_liters) / 5);
                else if (tank.tank_type === "lpg") days = Math.floor((pct / 100) * 30);
              }
              return (
                <div key={tank.id} className="flex flex-col items-center gap-1 p-2.5 rounded-xl" style={{ background: "#faf8f4", border: "1px solid #f0ece4" }}>
                  <i className={`${TANK_ICONS[tank.tank_type]} text-xs`} style={{ color }} />
                  <p className="text-sm font-black" style={{ color: days != null && days <= 1 ? "var(--color-danger)" : days != null && days <= 3 ? "var(--color-warning)" : "var(--color-ink)" }}>
                    {days != null ? `${days}d` : "—"}
                  </p>
                  <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{label}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}