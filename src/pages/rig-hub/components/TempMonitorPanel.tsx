/**
 * TempMonitorPanel — Temperature monitoring for battery, ambient, fridge, heater zones
 * Phase 3: Auto-populated from Renogy/Victron sensor data
 */
import { useTemperatureReadings, TempZone } from "@/hooks/useTemperatureReadings";
import Sparkline from "@/components/base/Sparkline";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  warn: "var(--color-warning)",
  warnBg: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
};

const ZONE_META: Record<TempZone, { icon: string; color: string; bg: string; safeRange: string }> = {
  battery: { icon: "ri-battery-2-charge-line", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", safeRange: "5°C – 40°C" },
  ambient: { icon: "ri-temp-hot-line", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", safeRange: "Any" },
  fridge: { icon: "ri-temp-cold-line", color: "#0ea5e9", bg: "rgba(14,165,233,0.08)", safeRange: "0°C – 5°C" },
  heater: { icon: "ri-fire-line", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", safeRange: "35°C – 55°C" },
};

const STATUS_COLORS = {
  ok: P.ok,
  warning: P.warn,
  critical: P.critical,
};

interface Props {
  systemId: string;
}

export default function TempMonitorPanel({ systemId }: Props) {
  const { readings, history, loading, reload } = useTemperatureReadings(systemId);

  const criticalReadings = readings.filter((r) => r.status === "critical");
  const warningReadings = readings.filter((r) => r.status === "warning");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "rgba(239,68,68,0.08)" }}>
            <i className="ri-temp-hot-line text-base" style={{ color: "#ef4444" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Temperature Monitoring</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              {readings.length > 0 ? `${readings.length} sensor${readings.length > 1 ? "s" : ""} active` : "No sensor data"}
            </p>
          </div>
        </div>
        <button
          onClick={reload}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold border cursor-pointer whitespace-nowrap"
          style={{ borderColor: P.border, color: P.inkMuted }}
        >
          <i className="ri-refresh-line text-xs" />Refresh
        </button>
      </div>

      {/* Critical alerts */}
      {criticalReadings.length > 0 && (
        <div className="rounded-xl border p-3 space-y-2" style={{ background: P.criticalBg, borderColor: "rgba(220,38,38,0.2)" }}>
          {criticalReadings.map((r) => (
            <div key={r.zone} className="flex items-center gap-2">
              <i className="ri-error-warning-fill text-sm flex-shrink-0" style={{ color: P.critical }} />
              <p className="text-xs font-semibold" style={{ color: P.critical }}>
                {r.label}: {r.value.toFixed(1)}°C
                {r.zone === "battery" && r.value < 0 && " — LiFePO4 charging below 0°C can damage cells"}
                {r.zone === "battery" && r.value > 45 && " — Battery overheating, reduce load"}
                {r.zone === "fridge" && r.value > 8 && " — Food safety risk"}
              </p>
            </div>
          ))}
        </div>
      )}

      {warningReadings.length > 0 && criticalReadings.length === 0 && (
        <div className="rounded-xl border p-3 space-y-2" style={{ background: P.warnBg, borderColor: "rgba(217,119,6,0.2)" }}>
          {warningReadings.map((r) => (
            <div key={r.zone} className="flex items-center gap-2">
              <i className="ri-alert-line text-sm flex-shrink-0" style={{ color: P.warn }} />
              <p className="text-xs font-semibold" style={{ color: P.warn }}>
                {r.label}: {r.value.toFixed(1)}°C
                {r.zone === "battery" && r.value < 5 && " — Cold charge warning for LiFePO4"}
                {r.zone === "battery" && r.value > 40 && " — Battery running warm"}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Temperature cards */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: P.inkFaint }} />
        </div>
      ) : readings.length === 0 ? (
        <div className="rounded-2xl border p-6 text-center" style={{ background: P.bg, borderColor: P.border }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(239,68,68,0.08)" }}>
            <i className="ri-temp-hot-line text-xl" style={{ color: "#ef4444" }} />
          </div>
          <p className="text-sm font-semibold mb-1" style={{ color: P.ink }}>No temperature data</p>
          <p className="text-xs" style={{ color: P.inkMuted }}>
            Temperature sensors are auto-detected from Renogy RBM, Victron Cerbo, or Simarine connections. Connect a monitoring device to see live temperature data.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {readings.map((r) => {
            const meta = ZONE_META[r.zone];
            const hist = history[r.zone];
            const statusColor = STATUS_COLORS[r.status] ?? P.inkMuted;

            return (
              <div key={r.zone} className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: meta.bg }}>
                      <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: P.ink }}>{r.label}</p>
                      <p className="text-[9px]" style={{ color: P.inkFaint }}>Safe: {meta.safeRange}</p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xl font-black leading-none" style={{ color: statusColor }}>
                      {r.value.toFixed(1)}°C
                    </p>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{
                      background: r.status === "ok" ? P.okBg : r.status === "warning" ? P.warnBg : P.criticalBg,
                      color: statusColor,
                    }}>
                      {r.status.toUpperCase()}
                    </span>
                  </div>
                </div>

                {hist.length > 2 && (
                  <div>
                    <p className="text-[9px] mb-1" style={{ color: P.inkFaint }}>24h trend</p>
                    <Sparkline data={hist} width={200} height={40} color={meta.color} />
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-[9px]" style={{ color: P.inkFaint }}>Min: {Math.min(...hist).toFixed(1)}°C</span>
                      <span className="text-[9px]" style={{ color: P.inkFaint }}>Max: {Math.max(...hist).toFixed(1)}°C</span>
                    </div>
                  </div>
                )}

                {r.sensor_id && (
                  <p className="text-[9px] mt-2" style={{ color: P.inkFaint }}>Sensor: {r.sensor_id}</p>
                )}
                <p className="text-[9px] mt-1" style={{ color: P.inkFaint }}>
                  {new Date(r.recorded_at).toLocaleString()}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Cold charge education */}
      {readings.some((r) => r.zone === "battery") && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl border" style={{ background: "rgba(21,128,61,0.04)", borderColor: "rgba(21,128,61,0.2)" }}>
          <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: P.ok }} />
          <p className="text-[11px] leading-relaxed" style={{ color: "#166534" }}>
            <strong>LiFePO4 tip:</strong> Charging below 0°C can permanently damage lithium cells. Most quality BMS units will block charging automatically, but a battery heating pad is recommended for cold climates.
          </p>
        </div>
      )}
    </div>
  );
}