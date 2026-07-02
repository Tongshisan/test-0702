/**
 * DeviceDetailPanel — Full-width expandable panel showing per-device history
 * and detailed metrics when a device pill is clicked in the Live Data tab.
 */

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import RichSparkline from "@/components/base/RichSparkline";
import type { DeviceMetric } from "@/hooks/useLiveMonitoring";

interface Props {
  device: DeviceMetric;
  systemId: string;
  onClose: () => void;
}

interface HistoricalSlice {
  recorded_at: string;
  soc_percent: number | null;
  battery_voltage: number | null;
  battery_current: number | null;
  pv_power_w: number | null;
  battery_power_w: number | null;
  ac_load_w: number | null;
  battery_temp_c: number | null;
}

function getDeviceCharts(
  category: string,
  history: HistoricalSlice[],
): Array<{
  label: string;
  data: number[];
  timestamps: number[];
  color: string;
  unit: string;
  yMin?: number;
  yMax?: number;
  thresholdValue?: number;
  thresholdLabel?: string;
  thresholdColor?: string;
}> {
  const cat = category.toLowerCase();
  const charts = [];

  if (cat.includes("battery") || cat.includes("monitor")) {
    const socRows = history.filter(r => r.soc_percent != null);
    if (socRows.length > 1) charts.push({
      label: "State of Charge",
      data: socRows.map(r => r.soc_percent!),
      timestamps: socRows.map(r => new Date(r.recorded_at).getTime()),
      color: "var(--color-success)",
      unit: "%",
      yMin: 0,
      yMax: 100,
      thresholdValue: 20,
      thresholdLabel: "Low battery",
      thresholdColor: "var(--color-danger)",
    });
    const voltRows = history.filter(r => r.battery_voltage != null);
    if (voltRows.length > 1) charts.push({
      label: "Battery Voltage",
      data: voltRows.map(r => r.battery_voltage!),
      timestamps: voltRows.map(r => new Date(r.recorded_at).getTime()),
      color: "var(--color-warning)",
      unit: "V",
      yMin: 11,
      yMax: 15,
      thresholdValue: 12.0,
      thresholdLabel: "Critical low",
      thresholdColor: "var(--color-danger)",
    });
    const tempRows = history.filter(r => r.battery_temp_c != null);
    if (tempRows.length > 1) charts.push({
      label: "Battery Temperature",
      data: tempRows.map(r => r.battery_temp_c!),
      timestamps: tempRows.map(r => new Date(r.recorded_at).getTime()),
      color: "var(--color-danger)",
      unit: "°C",
      yMin: -10,
      yMax: 60,
      thresholdValue: 45,
      thresholdLabel: "Thermal limit",
      thresholdColor: "var(--color-danger)",
    });
  } else if (cat.includes("roof") || cat.includes("panel") || cat.includes("controller") || cat.includes("mppt")) {
    const pvRows = history.filter(r => r.pv_power_w != null);
    if (pvRows.length > 1) charts.push({
      label: "Solar Power",
      data: pvRows.map(r => r.pv_power_w!),
      timestamps: pvRows.map(r => new Date(r.recorded_at).getTime()),
      color: "var(--color-warning)",
      unit: "W",
      yMin: 0,
    });
  } else if (cat.includes("240v") || cat.includes("inverter") || cat.includes("power")) {
    const acRows = history.filter(r => r.ac_load_w != null);
    if (acRows.length > 1) charts.push({
      label: "AC Load",
      data: acRows.map(r => r.ac_load_w!),
      timestamps: acRows.map(r => new Date(r.recorded_at).getTime()),
      color: "var(--color-secondary)",
      unit: "W",
      yMin: 0,
    });
  } else if (cat.includes("engine") || cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("alternator")) {
    const battRows = history.filter(r => r.battery_power_w != null);
    if (battRows.length > 1) charts.push({
      label: "Charge Power",
      data: battRows.map(r => r.battery_power_w!),
      timestamps: battRows.map(r => new Date(r.recorded_at).getTime()),
      color: "var(--color-build)",
      unit: "W",
    });
  }

  return charts;
}

function getDeviceIcon(category: string): string {
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor")) return "ri-battery-2-charge-line";
  if (cat.includes("roof") || cat.includes("panel") || cat.includes("controller") || cat.includes("mppt")) return "ri-sun-line";
  if (cat.includes("engine") || cat.includes("portable") || cat.includes("dc-dc") || cat.includes("dcdc")) return "ri-car-line";
  if (cat.includes("240v") || cat.includes("inverter") || cat.includes("power")) return "ri-plug-2-line";
  if (cat.includes("smart") || cat.includes("relay") || cat.includes("distrib")) return "ri-router-line";
  return "ri-cpu-line";
}

function getDeviceColor(category: string): string {
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor")) return "var(--color-success)";
  if (cat.includes("roof") || cat.includes("panel") || cat.includes("mppt")) return "var(--color-warning)";
  if (cat.includes("engine") || cat.includes("dc-dc")) return "var(--color-build)";
  if (cat.includes("240v") || cat.includes("inverter")) return "var(--color-secondary)";
  return "var(--color-ink-muted)";
}

export default function DeviceDetailPanel({ device, systemId, onClose }: Props) {
  const { user } = useAuth();
  const [history, setHistory] = useState<HistoricalSlice[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"24h" | "7d" | "30d">("24h");

  useEffect(() => {
    if (!user || !systemId) return;
    setLoading(true);
    const hours = timeRange === "24h" ? 24 : timeRange === "7d" ? 168 : 720;
    const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    supabase
      .from("monitoring_readings")
      .select("recorded_at, soc_percent, battery_voltage, battery_current, pv_power_w, battery_power_w, ac_load_w, battery_temp_c")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: true })
      .then(({ data }) => {
        if (data) setHistory(data as HistoricalSlice[]);
        setLoading(false);
      });
  }, [user, systemId, timeRange]);

  const charts = useMemo(() => getDeviceCharts(device.category, history), [device.category, history]);
  const icon = getDeviceIcon(device.category);
  const color = getDeviceColor(device.category);

  // Format current metric values from device.metrics
  const metricEntries = Object.entries(device.metrics)
    .filter(([, v]) => v != null && typeof v !== "object")
    .slice(0, 12);

  return (
    <div
      className="rounded-2xl border p-5 mt-2"
      style={{ background: "var(--color-card)", borderColor: `color-mix(in srgb, ${color} 25%, var(--color-surface-border))` }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
          >
            <i className={`${icon} text-base`} style={{ color }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{device.name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  background: device.online
                    ? "color-mix(in srgb, var(--color-success) 10%, transparent)"
                    : "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                  color: device.online ? "var(--color-success)" : "var(--color-danger)",
                }}
              >
                {device.online ? "ONLINE" : "OFFLINE"}
              </span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{device.category}</span>
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
          style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Current metrics grid */}
      {metricEntries.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 mb-4">
          {metricEntries.map(([key, val]) => {
            const numVal = parseFloat(String(val));
            const displayVal = !isNaN(numVal)
              ? (Math.abs(numVal) > 1000 ? (numVal / 1000).toFixed(1) + "k" : numVal % 1 === 0 ? String(Math.round(numVal)) : numVal.toFixed(1))
              : String(val);
            return (
              <div
                key={key}
                className="flex flex-col gap-1 p-2 rounded-lg"
                style={{ background: "var(--color-surface-muted)" }}
              >
                <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  {key.replace(/([A-Z])/g, " $1").trim()}
                </p>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{displayVal}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Time range selector */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl mb-4"
        style={{ background: "color-mix(in srgb, #000 3%, transparent)" }}
      >
        {(["24h", "7d", "30d"] as const).map((r) => (
          <button
            key={r}
            onClick={() => setTimeRange(r)}
            className="flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={timeRange === r
              ? { background: "var(--color-card)", color: "var(--color-build)" }
              : { background: "transparent", color: "var(--color-ink-muted)" }
            }
          >
            {r === "24h" ? "Last 24h" : r === "7d" ? "Last 7d" : "Last 30d"}
          </button>
        ))}
      </div>

      {/* History charts */}
      {loading ? (
        <div className="flex items-center justify-center py-6">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      ) : charts.length === 0 ? (
        <div className="text-center py-6">
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
            {history.length === 0 ? "No historical data for this time range" : "No chart data for this device category"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {charts.map((chart) => (
            <div key={chart.label}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{chart.label}</p>
                {chart.data.length > 0 && (
                  <span className="text-sm font-bold" style={{ color: chart.color }}>
                    {chart.data[chart.data.length - 1].toFixed(chart.unit === "V" ? 2 : 0)}{chart.unit}
                  </span>
                )}
              </div>
              <RichSparkline
                data={chart.data}
                timestamps={chart.timestamps}
                width={520}
                height={90}
                color={chart.color}
                unit={chart.unit}
                yMin={chart.yMin}
                yMax={chart.yMax}
                gridLines={3}
                thresholdValue={chart.thresholdValue}
                thresholdLabel={chart.thresholdLabel}
                thresholdColor={chart.thresholdColor}
                precision={chart.unit === "V" ? 2 : 0}
                fill
                className="w-full"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}