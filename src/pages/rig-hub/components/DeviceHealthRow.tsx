/**
 * DeviceHealthRow — Compact clickable device pills.
 * Clicking a pill opens DeviceDetailPanel with full history.
 */

import { useState } from "react";
import type { DeviceMetric } from "@/hooks/useLiveMonitoring";
import DeviceDetailPanel from "./DeviceDetailPanel";

interface Props {
  metrics: DeviceMetric[];
  systemId: string;
  latestReading?: {
    battery_voltage: number | null;
    battery_current: number | null;
    ac_load_w: number | null;
    pv_power_w: number | null;
    battery_temp_c: number | null;
    daily_yield_wh: number | null;
  } | null;
}

function safeNum(v: unknown): number | null {
  if (v == null) return null;
  const n = parseFloat(String(v));
  return isNaN(n) ? null : n;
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

function getDeviceColor(category: string, online: boolean): string {
  if (!online) return "var(--color-ink-faint)";
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor")) return "var(--color-success)";
  if (cat.includes("roof") || cat.includes("panel") || cat.includes("mppt")) return "var(--color-warning)";
  if (cat.includes("engine") || cat.includes("dc-dc")) return "var(--color-build)";
  if (cat.includes("240v") || cat.includes("inverter")) return "var(--color-secondary)";
  return "var(--color-ink-muted)";
}

/** Pick the single most important metric for each device type */
function getPrimaryMetric(category: string, m: Record<string, unknown>): { value: string; label: string } | null {
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor")) {
    const soc = safeNum(m.soc);
    if (soc != null) return { value: `${Math.round(soc)}%`, label: "SOC" };
    const v = safeNum(m.batteryVolts);
    if (v != null) return { value: `${v.toFixed(1)}V`, label: "VOLTS" };
  }
  if (cat.includes("roof") || cat.includes("panel") || cat.includes("mppt")) {
    const sw = safeNum(m.solarWatts);
    if (sw != null) return { value: `${Math.round(sw)}W`, label: "SOLAR" };
  }
  if (cat.includes("engine") || cat.includes("dc-dc")) {
    const auxW = safeNum(m.auxiliaryBatteryChargingWatts);
    if (auxW != null) return { value: `${Math.round(auxW)}W`, label: "CHARGE" };
    const sw = safeNum(m.solarWatts);
    if (sw != null) return { value: `${Math.round(sw)}W`, label: "SOLAR" };
  }
  if (cat.includes("240v") || cat.includes("inverter")) {
    const lw = safeNum(m.loadWatts);
    if (lw != null) return { value: `${Math.round(lw)}W`, label: "LOAD" };
  }
  // Generic: first numeric field
  for (const [, v] of Object.entries(m)) {
    const n = safeNum(v);
    if (n != null) return { value: n % 1 === 0 ? String(Math.round(n)) : n.toFixed(1), label: "" };
  }
  return null;
}

export default function DeviceHealthRow({ metrics, systemId, latestReading: _r }: Props) {
  const [expandedDevice, setExpandedDevice] = useState<string | null>(null);

  if (!metrics || metrics.length === 0) return null;

  const expandedMetric = metrics.find(d => d.deviceId === expandedDevice) ?? null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-1">
        <i className="ri-cpu-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
        <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Devices · click for history
        </span>
      </div>

      {/* Device pills */}
      <div className="flex flex-wrap gap-2">
        {metrics.map((d) => {
          const color = getDeviceColor(d.category, d.online);
          const icon = getDeviceIcon(d.category);
          const primary = getPrimaryMetric(d.category, d.metrics);
          const isExpanded = expandedDevice === d.deviceId;

          return (
            <button
              key={d.deviceId}
              onClick={() => setExpandedDevice(isExpanded ? null : d.deviceId)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: isExpanded
                  ? `color-mix(in srgb, ${color} 12%, var(--color-card))`
                  : `color-mix(in srgb, ${color} 5%, var(--color-card))`,
                borderColor: isExpanded
                  ? color
                  : `color-mix(in srgb, ${color} 25%, var(--color-surface-border))`,
              }}
            >
              {/* Status dot */}
              <div
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{
                  background: d.online ? "var(--color-success)" : "var(--color-danger)",
                  boxShadow: d.online ? "0 0 6px var(--color-success)" : "none",
                }}
              />

              {/* Icon */}
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <i className={`${icon} text-[11px]`} style={{ color }} />
              </div>

              {/* Name */}
              <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                {d.name}
              </span>

              {/* Primary metric */}
              {primary && d.online && (
                <span
                  className="text-[11px] font-extrabold ml-1"
                  style={{ color }}
                >
                  {primary.value}
                </span>
              )}

              {!d.online && (
                <span
                  className="text-[9px] font-black px-1.5 rounded-full"
                  style={{
                    background: "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                    color: "var(--color-danger)",
                  }}
                >
                  OFFLINE
                </span>
              )}

              {/* Expand chevron */}
              {isExpanded
                ? <i className="ri-arrow-up-s-line text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }} />
                : <i className="ri-arrow-down-s-line text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }} />
              }
            </button>
          );
        })}
      </div>

      {/* Expanded device detail panel */}
      {expandedMetric && (
        <DeviceDetailPanel
          device={expandedMetric}
          systemId={systemId}
          onClose={() => setExpandedDevice(null)}
        />
      )}
    </div>
  );
}