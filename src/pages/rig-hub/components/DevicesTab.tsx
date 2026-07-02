import { useState, useMemo } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import DeviceDetailModal from "./DeviceDetailModal";

// ─── Types ───────────────────────────────────────────────────────────

interface TankInfo {
  type: string;
  label: string;
  percent: number | null;
  status: "ok" | "warning" | "critical" | "unknown";
}

interface TempInfo {
  zone: string;
  label: string;
  value: number;
  status: "ok" | "warning" | "critical";
}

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

interface DeviceStatusInfo {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  primaryValue?: string;
}

interface Props {
  deviceStatuses?: DeviceStatusInfo[];
  deviceMetrics?: DeviceMetric[];
  tankLevels: TankInfo[];
  tempReadings: TempInfo[];
  batteryVoltage: number | null;
  batteryCurrent: number | null;
  socPercent: number | null;
  acLoadW: number | null;
}

// ─── Friendly device name mapping — USE ACTUAL API NAMES ONLY ───────

function getDisplayName(name: string): string {
  return (name ?? "").trim() || "Unknown Device";
}

// ─── Device category detection ───────────────────────────────────────

function getDeviceCategoryType(category: string): "battery" | "charger" | "inverter" | "inverter_charger" | "distribution" | "other" {
  const cat = category.toLowerCase();
  if (cat.includes("battery") || cat.includes("monitor") || cat.includes("shunt")) return "battery";
  if (cat.includes("controller") || cat.includes("mppt") || cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("charger")) return "charger";
  if (cat.includes("inverter") && cat.includes("charge")) return "inverter_charger";
  if (cat.includes("inverter")) return "inverter";
  if (cat.includes("distribution") || cat.includes("smart")) return "distribution";
  return "other";
}

// ─── Device icon based on category ──────────────────────────────────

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

// ─── Device color based on category ─────────────────────────────────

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

// ─── Detect Zigbee/relay-only devices that should not appear in the power grid ──
function isZigbeeRelayOnlyDevice(dm: DeviceMetric): boolean {
  const name = (dm.name ?? "").toLowerCase();
  const cat = (dm.category ?? "").toLowerCase();
  // Explicitly named zigbee devices
  if (name.includes("zigbee") || cat.includes("zigbee")) return true;
  // Devices with relay channels but no meaningful power metrics
  const hasRelays = (dm.relays ?? []).length > 0;
  const m = dm.metrics ?? {};
  const hasPower = Number(m.solarWatts ?? m.loadWatts ?? m.chargePower ?? m.auxiliaryBatteryChargingWatts ?? m.acOutputWatts ?? 0) > 0;
  if (hasRelays && !hasPower) return true;
  // Named like a relay/switch device
  const relayNames = ["hot water", "water heater", "pump", "fridge", "light", "fan", "switch", "outlet", "plug"];
  if (relayNames.some((n) => name.includes(n)) && hasRelays && !hasPower) return true;
  return false;
}

// ─── Extract key metrics for a device ────────────────────────────────

interface KeyMetrics {
  label1: string;
  value1: string;
  color1: string;
  label2: string;
  value2: string;
  color2: string;
  warning?: string;
}

// ─── Standby load estimates ──────────────────────────────────────────
// REMOVED — no made-up shunt data. Only real device_metrics values are shown. If a shunt doesn't report dc_load_w, there is no DC load data.

function getKeyMetrics(
  dm: DeviceMetric,
  batteryVoltage: number | null,
  batteryCurrent: number | null,
  socPercent: number | null,
  acLoadW: number | null,
): KeyMetrics {
  const cat = getDeviceCategoryType(dm.category);
  const m = dm.metrics ?? {};
  const catLower = dm.category.toLowerCase();

  // When device is offline show Offline (except inverter handled separately)
  if (!dm.online && cat !== "inverter" && cat !== "inverter_charger") {
    // For MPPT charger: check if this might be an alternator device
    const isAlternator = catLower.includes("alternator") || catLower.includes("altern");
    if (isAlternator) {
      return {
        label1: "Status",
        value1: "Offline",
        color1: "var(--color-danger)",
        label2: "",
        value2: "",
        color2: "var(--color-ink-muted)",
        warning: m.warning as string | undefined,
      };
    }
    return {
      label1: "Status",
      value1: "Offline",
      color1: "var(--color-danger)",
      label2: "",
      value2: "",
      color2: "var(--color-ink-muted)",
      warning: m.warning as string | undefined,
    };
  }

  switch (cat) {
    case "battery": {
      const rawSoc = m.soc != null ? Number(m.soc) : (socPercent != null ? socPercent : null);
      const rawCurrent = Number(m.current ?? 0);
      const isPositive = rawCurrent > 0;
      const isNegative = rawCurrent < 0;
      return {
        label1: "SOC",
        value1: rawSoc != null ? `${Math.round(rawSoc)}%` : "--",
        color1: "var(--color-success)",
        label2: "Current",
        value2: rawCurrent !== 0 ? `${rawCurrent > 0 ? "+" : ""}${rawCurrent.toFixed(1)}A` : "0A",
        color2: isPositive ? "var(--color-success)" : isNegative ? "var(--color-danger)" : "var(--color-ink-muted)",
        warning: m.warning as string | undefined,
      };
    }
    case "charger": {
      const isSolar = catLower.includes("controller") || catLower.includes("mppt");
      const isAlternator = catLower.includes("alternator") || catLower.includes("altern");
      const isDcDc = !isSolar && !isAlternator;

      if (isAlternator) {
        let rawAmps = Number(m.startBatteryAmps ?? m.alternatorAmps ?? m.starterAmps ?? 0);
        if (rawAmps > 1000) rawAmps = rawAmps / 1000;
        if (rawAmps <= 0) {
          return {
            label1: "Status",
            value1: "Offline",
            color1: "var(--color-danger)",
            label2: "",
            value2: "",
            color2: "var(--color-ink-muted)",
            warning: m.warning as string | undefined,
          };
        }
        return {
          label1: "Current",
          value1: `${rawAmps.toFixed(1)}A`,
          color1: "var(--color-success)",
          label2: "",
          value2: "",
          color2: "var(--color-ink-muted)",
          warning: m.warning as string | undefined,
        };
      }

      if (isSolar) {
        let rawAmps = Number(m.solarAmps ?? m.solarChargingAmps ?? m.chargeAmps ?? 0);
        // Renogy sometimes returns amps in unscaled units (e.g. 13000 instead of 13.0)
        if (rawAmps > 1000) rawAmps = rawAmps / 1000;
        else if (rawAmps > 100) rawAmps = rawAmps / 100;
        return {
          label1: "Current",
          value1: rawAmps > 0 ? `${rawAmps.toFixed(2)}A` : "--",
          color1: rawAmps > 0 ? "var(--color-success)" : "var(--color-ink-muted)",
          label2: "",
          value2: "",
          color2: "var(--color-ink-muted)",
          warning: m.warning as string | undefined,
        };
      }

      // DC-DC: show aux amps only
      let rawAmps = Number(m.auxiliaryBatteryChargingAmps ?? m.auxChargeAmps ?? m.chargeAmps ?? 0);
      if (rawAmps > 100) rawAmps = rawAmps / 100;
      return {
        label1: "Current",
        value1: rawAmps > 0 ? `${rawAmps.toFixed(2)}A` : "--",
        color1: rawAmps > 0 ? "var(--color-success)" : "var(--color-ink-muted)",
        label2: "",
        value2: "",
        color2: "var(--color-ink-muted)",
        warning: m.warning as string | undefined,
      };
    }
    case "inverter":
    case "inverter_charger": {
      // If inverter is offline, show Offline
      if (!dm.online) {
        return {
          label1: "Status",
          value1: "Offline",
          color1: "var(--color-danger)",
          label2: "",
          value2: "",
          color2: "var(--color-ink-muted)",
          warning: m.warning as string | undefined,
        };
      }
      const loadW = Number(m.loadWatts ?? m.acOutputWatts ?? m.loadPower ?? acLoadW ?? 0);
      const chgA = cat === "inverter_charger" ? Number(m.chargeAmps ?? m.chargingAmps ?? 0) : 0;
      return {
        label1: "Output",
        value1: loadW > 0 ? `${Math.round(loadW)}W` : "0W",
        color1: loadW > 0 ? "var(--color-warning)" : "var(--color-ink-muted)",
        label2: cat === "inverter_charger" && chgA > 0 ? "Charge" : "Battery",
        value2: cat === "inverter_charger" && chgA > 0 ? `${chgA.toFixed(1)}A` : batteryVoltage != null ? `${batteryVoltage.toFixed(1)}V` : "--",
        color2: cat === "inverter_charger" && chgA > 0 ? "var(--color-success)" : "var(--color-ink-muted)",
        warning: m.warning as string | undefined,
      };
    }
    case "distribution": {
      // Only show real device_metrics data — no made-up standby estimates
      const distW = Number(m.loadWatts ?? m.powerDraw ?? m.totalLoadWatts ?? m.outputPower ?? 0);
      const distA = Number(m.loadAmps ?? m.currentDraw ?? m.totalLoadAmps ?? m.outputCurrent ?? 0);
      const hasData = distW > 0 || distA > 0;
      return {
        label1: hasData ? "DC Load" : "DC Load",
        value1: hasData ? `${Math.round(distW)}W` : "--",
        color1: hasData ? "var(--color-warning)" : "var(--color-ink-muted)",
        label2: hasData ? "Current" : "",
        value2: hasData ? `${distA.toFixed(1)}A` : "",
        color2: hasData ? "var(--color-warning)" : "var(--color-ink-muted)",
        warning: (!hasData && dm.deviceId === "__dc_load__") ? undefined : (m.warning as string | undefined),
      };
    }
    default:
      return {
        label1: "Status",
        value1: dm.online ? "Online" : "Offline",
        color1: dm.online ? "var(--color-success)" : "var(--color-danger)",
        label2: "",
        value2: "",
        color2: "var(--color-ink-muted)",
        warning: m.warning as string | undefined,
      };
  }
}

// ─── Sortable Device Pill ────────────────────────────────────────────

interface SortableDevicePillProps {
  device: DeviceMetric;
  batteryVoltage: number | null;
  batteryCurrent: number | null;
  socPercent: number | null;
  acLoadW: number | null;
  onClick?: (device: DeviceMetric) => void;
}

function SortableDevicePill({ device, batteryVoltage, batteryCurrent, socPercent, acLoadW, onClick }: SortableDevicePillProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: device.deviceId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
  };

  const friendlyName = getDisplayName(device.name);
  const icon = getDeviceIcon(device.category);
  const color = getDeviceColor(device.category);
  const metrics = getKeyMetrics(device, batteryVoltage, batteryCurrent, socPercent, acLoadW);
  const errorMsg = (device.metrics?._error as string | undefined);

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onClick?.(device)}
      className={`rounded-xl border p-3 bg-surface-subtle select-none cursor-pointer card-hover-lift ${isDragging ? "shadow-lg opacity-90 border-surface-border" : "border-surface-border"}`}
    >
      {/* Header row: drag handle + name + status dot + error/warning */}
      <div className="flex items-center gap-2 mb-2">
        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="w-6 h-6 flex items-center justify-center rounded cursor-grab active:cursor-grabbing flex-shrink-0 hover:bg-surface-muted transition-colors"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-drag-move-2-fill text-xs" />
        </button>
        <span className="text-[11px] font-bold truncate text-ink flex-1">{friendlyName}</span>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {errorMsg && (
            <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
              <i className="ri-close-circle-line text-[10px]" style={{ color: "var(--color-danger)" }} />
            </div>
          )}
          {metrics.warning && !errorMsg && (
            <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
              <i className="ri-error-warning-line text-[10px]" style={{ color: "var(--color-warning)" }} />
            </div>
          )}
          {!device.online && (
            <span
              className="text-[8px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)", color: "var(--color-danger)" }}
            >
              OFFLINE
            </span>
          )}
          <div
            className={`w-2 h-2 rounded-full ${device.online ? "bg-success" : "bg-danger"}`}
            title={device.online ? "Online" : "Offline"}
          />
        </div>
      </div>

      {/* Body: icon thumbnail + metrics */}
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
        >
          <i className={`${icon} text-base`} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            {metrics.value1 && (
              <div className="flex flex-col">
                <span className="text-[8px] font-bold uppercase tracking-wider text-ink-faint">{metrics.label1}</span>
                <span className="text-[13px] font-black tabular-nums" style={{ color: metrics.color1 }}>{metrics.value1}</span>
              </div>
            )}
            {metrics.value2 && (
              <div className="flex flex-col">
                <span className="text-[8px] font-bold uppercase tracking-wider text-ink-faint">{metrics.label2}</span>
                <span className="text-[13px] font-black tabular-nums" style={{ color: metrics.color2 }}>{metrics.value2}</span>
              </div>
            )}
          </div>
          {errorMsg && (
            <span className="text-[9px] font-semibold mt-1 block truncate" style={{ color: "var(--color-danger)" }}>
              <i className="ri-close-circle-line text-[8px] mr-0.5" />
              {errorMsg}
            </span>
          )}
          {metrics.warning && !errorMsg && (
            <span className="text-[9px] font-semibold mt-1 block truncate" style={{ color: "var(--color-warning)" }}>
              <i className="ri-error-warning-line text-[8px] mr-0.5" />
              {metrics.warning}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Tank Mini Card ─────────────────────────────────────────────────

function TankMiniCard({ tank }: { tank: TankInfo }) {
  const statusColor = tank.status === "critical"
    ? "var(--color-danger)"
    : tank.status === "warning"
    ? "var(--color-warning)"
    : tank.percent != null
    ? "var(--color-success)"
    : "var(--color-ink-faint)";

  return (
    <div className="rounded-xl border p-3 bg-surface-subtle border-surface-border">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-primary) 12%, transparent)" }}>
          <i className="ri-drop-line text-sm" style={{ color: "var(--color-primary)" }} />
        </div>
        <span className="text-[11px] font-bold truncate text-ink">{tank.label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-lg font-black tabular-nums" style={{ color: statusColor }}>
          {tank.percent != null ? `${Math.round(tank.percent)}%` : "--"}
        </span>
        <span className="text-[9px] font-semibold text-ink-faint">{tank.status === "ok" ? "OK" : tank.status === "warning" ? "Low" : tank.status === "critical" ? "Empty" : "Unknown"}</span>
      </div>
      {/* Mini bar */}
      <div className="w-full h-1.5 rounded-full bg-surface-muted mt-2 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${tank.percent ?? 0}%`,
            background: statusColor,
          }}
        />
      </div>
    </div>
  );
}

// ─── Battery Temp Mini Card ─────────────────────────────────────────

function BatteryTempCard({ temp }: { temp: TempInfo }) {
  const statusColor = temp.status === "critical"
    ? "var(--color-danger)"
    : temp.status === "warning"
    ? "var(--color-warning)"
    : "var(--color-success)";

  return (
    <div className="rounded-xl border p-3 bg-surface-subtle border-surface-border">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
          <i className="ri-temp-hot-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <span className="text-[11px] font-bold truncate text-ink">{temp.label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-lg font-black tabular-nums" style={{ color: statusColor }}>
          {temp.value.toFixed(1)}°C
        </span>
        <span className="text-[9px] font-semibold text-ink-faint">{temp.status === "ok" ? "Normal" : temp.status === "warning" ? "Warm" : "Hot"}</span>
      </div>
    </div>
  );
}

// ─── Main Devices Tab ──────────────────────────────────────────────

export default function DevicesTab({
  deviceStatuses,
  deviceMetrics,
  tankLevels,
  tempReadings,
  batteryVoltage,
  batteryCurrent,
  socPercent,
  acLoadW,
}: Props) {
  // Build merged list from deviceMetrics + deviceStatuses
  const mergedDevices = useMemo(() => {
    const merged = new Map<string, DeviceMetric>();

    // Start with deviceMetrics (has metrics data)
    for (const dm of (deviceMetrics ?? [])) {
      if (!isZigbeeRelayOnlyDevice(dm)) {
        merged.set(dm.deviceId, dm);
      }
    }

    // Add from deviceStatuses if not already in merged
    for (const ds of (deviceStatuses ?? [])) {
      if (!merged.has(ds.deviceId)) {
        // Also skip Zigbee relay-only from statuses
        const hasRelayOnlyMetrics = ds.primaryValue == null || ds.primaryValue === "";
        const nameLower = (ds.name ?? "").toLowerCase();
        const catLower = (ds.category ?? "").toLowerCase();
        const isZigbee = nameLower.includes("zigbee") || catLower.includes("zigbee");
        if (isZigbee || (hasRelayOnlyMetrics && nameLower.includes("hot water"))) continue;
        merged.set(ds.deviceId, {
          deviceId: ds.deviceId,
          name: ds.name,
          category: ds.category,
          online: ds.online,
          metrics: ds.primaryValue ? { primaryValue: ds.primaryValue } : {},
        });
      }
    }

    // Only show real devices from the API — no synthetic DC Load injection

    return Array.from(merged.values());
  }, [deviceMetrics, deviceStatuses]);

  const [orderedDevices, setOrderedDevices] = useState<DeviceMetric[]>(mergedDevices);

  // Keep orderedDevices in sync when mergedDevices changes, but preserve user order
  const deviceIds = useMemo(() => mergedDevices.map(d => d.deviceId), [mergedDevices]);
  const orderedIds = useMemo(() => orderedDevices.map(d => d.deviceId), [orderedDevices]);

  if (JSON.stringify(deviceIds.sort()) !== JSON.stringify(orderedIds.sort())) {
    // New devices arrived — merge them in while preserving existing order
    const existingOrder = new Map(orderedDevices.map((d, i) => [d.deviceId, i]));
    const newDevices = mergedDevices.filter(d => !existingOrder.has(d.deviceId));
    const next = [...orderedDevices, ...newDevices];
    if (JSON.stringify(next.map(d => d.deviceId)) !== JSON.stringify(orderedIds)) {
      setOrderedDevices(next);
    }
  }

  const [selectedDevice, setSelectedDevice] = useState<DeviceMetric | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setOrderedDevices((items) => {
        const oldIndex = items.findIndex((i) => i.deviceId === active.id);
        const newIndex = items.findIndex((i) => i.deviceId === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const hasAnyData = mergedDevices.length > 0 || tankLevels.length > 0 || tempReadings.length > 0;

  if (!hasAnyData) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center">
        <i className="ri-cpu-line text-3xl mb-3 text-ink-faint" />
        <span className="text-sm font-bold text-ink">No devices detected</span>
        <span className="text-[11px] mt-1 text-ink-faint">Connect a monitoring source to see your devices</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Device pills — draggable grid */}
      {orderedDevices.length > 0 && (
        <div>
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint mb-2 block">Devices</span>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={orderedDevices.map(d => d.deviceId)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                {orderedDevices.map((device) => (
                  <SortableDevicePill
                    key={device.deviceId}
                    device={device}
                    batteryVoltage={batteryVoltage}
                    batteryCurrent={batteryCurrent}
                    socPercent={socPercent}
                    acLoadW={acLoadW}
                    onClick={(d) => setSelectedDevice(d)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {/* Tanks & Battery Temp */}
      {(tankLevels.length > 0 || tempReadings.length > 0) && (
        <div>
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint mb-2 block">Tanks & Sensors</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2">
            {tankLevels.map((tank) => (
              <TankMiniCard key={tank.type} tank={tank} />
            ))}
            {tempReadings.map((temp) => (
              <BatteryTempCard key={temp.zone} temp={temp} />
            ))}
          </div>
        </div>
      )}

      {/* Device Detail Modal */}
      {selectedDevice && (
        <DeviceDetailModal
          device={selectedDevice}
          onClose={() => setSelectedDevice(null)}
        />
      )}
    </div>
  );
}