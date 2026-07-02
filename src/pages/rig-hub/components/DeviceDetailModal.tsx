import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

interface DeviceMetric {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  metrics: Record<string, unknown>;
  relays?: Array<{
    channelId: string;
    label: string;
    state: "on" | "off" | "unknown";
    rawValue: unknown;
  }>;
}

interface Props {
  device: DeviceMetric;
  onClose: () => void;
}

function getDisplayName(name: string): string {
  return (name ?? "").trim() || "Unknown Device";
}

function getDeviceIcon(category: string): string {
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor") || cat.includes("shunt")) return "ri-battery-2-charge-line";
  if (cat.includes("controller") || cat.includes("mppt")) return "ri-sun-line";
  if (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("charger")) return "ri-flashlight-line";
  if (cat.includes("inverter") && cat.includes("charge")) return "ri-exchange-line";
  if (cat.includes("inverter")) return "ri-plug-line";
  if (cat.includes("distribution") || cat.includes("smart")) return "ri-node-tree";
  return "ri-cpu-line";
}

function getDeviceColor(category: string): string {
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor") || cat.includes("shunt")) return "var(--color-success)";
  if (cat.includes("controller") || cat.includes("mppt")) return "var(--color-accent)";
  if (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("charger")) return "var(--color-primary)";
  if (cat.includes("inverter") && cat.includes("charge")) return "var(--color-secondary)";
  if (cat.includes("inverter")) return "var(--color-warning)";
  if (cat.includes("distribution") || cat.includes("smart")) return "var(--color-cool)";
  return "var(--color-build)";
}

function formatMetricValue(key: string, value: unknown): string {
  if (value == null) return "--";
  if (typeof value === "number") {
    if (key.toLowerCase().includes("volt")) return `${value.toFixed(2)}V`;
    if (key.toLowerCase().includes("amp")) {
      let num = value;
      if (num > 500) num = num / 1000;
      return `${num > 0 ? "+" : ""}${num.toFixed(1)}A`;
    }
    if (key.toLowerCase().includes("watt")) return `${Math.round(value)}W`;
    if (key.toLowerCase().includes("temp")) return `${value.toFixed(1)}°C`;
    if (key.toLowerCase().includes("soc") || key.toLowerCase().includes("percent")) return `${Math.round(value)}%`;
    if (value % 1 !== 0) return value.toFixed(2);
    return String(value);
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function getMetricLabel(key: string): string {
  const labels: Record<string, string> = {
    batteryVoltage: "Battery Voltage",
    batteryCurrent: "Battery Current",
    chargePower: "Charge Power",
    chargeAmps: "Charge Current",
    chargingAmps: "Charging Current",
    solarWatts: "Solar Power",
    loadWatts: "Load Power",
    acOutputWatts: "AC Output",
    loadPower: "Load Power",
    loadAmps: "Load Current",
    currentDraw: "Current Draw",
    powerDraw: "Power Draw",
    auxiliaryBatteryChargingWatts: "Aux Charge Power",
    auxiliaryBatteryChargingAmps: "Aux Charge Current",
    inverterEfficiency: "Inverter Efficiency",
    batteryTemp: "Battery Temp",
    controllerTemp: "Controller Temp",
    warning: "Warning",
    primaryValue: "Primary Value",
  };
  return labels[key] || key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
}

export default function DeviceDetailModal({ device, onClose }: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const friendlyName = getDisplayName(device.name);
  const icon = getDeviceIcon(device.category);
  const color = getDeviceColor(device.category);
  const metrics = device.metrics ?? {};

  const warning = metrics.warning as string | undefined;
  const relayChannels = device.relays ?? [];

  // ─── Smart Distribution Detail ─────────────────────────────────────

  const isDistribution = device.category.toLowerCase().includes("distribution") || device.category.toLowerCase().includes("smart") || device.category.toLowerCase().includes("relay");

  const smartDistMetrics = isDistribution
    ? Object.entries(metrics).filter(([k, v]) => v != null && k !== "warning")
    : [];

  // ─── Raw Data ───────────────────────────────────────────────────────

  const errorMsg = metrics._error as string | undefined;

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Lock body scroll
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = original; };
  }, []);

  const metricEntries = Object.entries(metrics).filter(([k]) => k !== "warning");

  return createPortal(
    <div
      className="fixed inset-0 z-[300] overflow-y-auto"
      style={{ background: "color-mix(in srgb, var(--color-ink) 35%, transparent)" }}
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          ref={modalRef}
          className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-surface-border bg-surface shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center gap-3 p-4 border-b border-surface-border sticky top-0 bg-surface z-10">
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
            >
              <i className={`${icon} text-lg`} style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-ink truncate">{friendlyName}</h3>
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${device.online ? "bg-success" : "bg-danger"}`} />
              </div>
              <span className="text-[10px] text-ink-faint">{device.category}</span>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer hover:bg-surface-subtle transition-colors flex-shrink-0"
            >
              <i className="ri-close-line text-sm text-ink-muted" />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-4">
            {/* Online status banner */}
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-bold"
              style={{
                background: device.online
                  ? "color-mix(in srgb, var(--color-success) 10%, transparent)"
                  : "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                color: device.online ? "var(--color-success)" : "var(--color-danger)",
              }}
            >
              <i className={device.online ? "ri-wifi-line" : "ri-wifi-off-line"} />
              {device.online ? "Device Online" : "Device Offline"}
            </div>

            {/* Warning */}
            {warning && (
              <div
                className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-[11px] font-semibold"
                style={{
                  background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
                  color: "var(--color-warning)",
                }}
              >
                <i className="ri-error-warning-line mt-0.5 flex-shrink-0" />
                <span>{warning}</span>
              </div>
            )}

            {/* Fetch error */}
            {errorMsg && (
              <div
                className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-[11px] font-semibold"
                style={{
                  background: "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                  color: "var(--color-danger)",
                }}
              >
                <i className="ri-close-circle-line mt-0.5 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* General Metrics grid */}
            {!isDistribution && metricEntries.length > 0 && (
              <div>
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint mb-2 block">Metrics</span>
                <div className="grid grid-cols-2 gap-2">
                  {metricEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="rounded-xl p-3 bg-surface-subtle border border-surface-border"
                    >
                      <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-ink-faint block">
                        {getMetricLabel(key)}
                      </span>
                      <span className="text-base font-black text-ink mt-1 block tabular-nums">
                        {formatMetricValue(key, value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Smart Distribution Detail */}
            {isDistribution && smartDistMetrics.length > 0 && (
              <div>
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint mb-2 block">Smart Distribution Data</span>
                <div className="grid grid-cols-2 gap-2">
                  {smartDistMetrics.map(([key, value]) => (
                    <div
                      key={key}
                      className="rounded-xl p-3 bg-surface-subtle border border-surface-border"
                    >
                      <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-ink-faint block">
                        {getMetricLabel(key)}
                      </span>
                      <span className="text-base font-black text-ink mt-1 block tabular-nums">
                        {formatMetricValue(key, value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Relay channels — only for distribution/smart relay devices */}
            {isDistribution && relayChannels.length > 0 && (
              <div>
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint mb-2 block">Relay Channels</span>
                <div className="space-y-1.5">
                  {relayChannels.map((relay) => (
                    <div
                      key={relay.channelId}
                      className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-surface-subtle border border-surface-border"
                    >
                      <div className="flex items-center gap-2">
                        <i className={`text-xs ${relay.state === "on" ? "ri-lightbulb-flash-line text-primary" : "ri-lightbulb-line text-ink-faint"}`} />
                        <span className="text-[11px] font-bold text-ink">{relay.label}</span>
                      </div>
                      <span
                        className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: relay.state === "on"
                            ? "color-mix(in srgb, var(--color-primary) 15%, transparent)"
                            : "var(--color-surface-muted)",
                          color: relay.state === "on" ? "var(--color-primary)" : "var(--color-ink-faint)",
                        }}
                      >
                        {relay.state === "on" ? "ON" : relay.state === "off" ? "OFF" : "Unknown"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}



            {/* Raw device info */}
            <div>
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint mb-2 block">Device Info</span>
              <div className="rounded-xl p-3 bg-surface-subtle border border-surface-border space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-ink-faint">ID</span>
                  <span className="font-mono text-ink">{device.deviceId}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-ink-faint">Name</span>
                  <span className="text-ink">{device.name}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-ink-faint">Category</span>
                  <span className="text-ink">{device.category}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}