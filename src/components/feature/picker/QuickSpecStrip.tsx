import { useState } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import type { MonitoringConnectivity } from "@/lib/atomicComponents";

// ... existing code ...

/** Monitoring connectivity display strip */
function MonitoringConnectivityStrip({ connectivity }: { connectivity: MonitoringConnectivity | null | undefined }) {
  if (!connectivity) return null;
  const items: Array<{ label: string; icon: string; active: boolean; color: string }> = [
    { label: "Built-in BT", icon: "ri-bluetooth-line", active: connectivity.builtInBluetooth, color: "var(--color-primary)" },
    { label: "BT Module", icon: "ri-bluetooth-line", active: connectivity.bluetoothModule, color: "var(--color-primary)" },
    { label: "WiFi", icon: "ri-wifi-line", active: connectivity.wifi, color: "var(--color-primary)" },
    { label: "CANBus", icon: "ri-exchange-line", active: connectivity.canBus, color: "var(--color-build)" },
    { label: "Wired", icon: "ri-usb-line", active: connectivity.wired, color: "var(--color-ink-muted)" },
  ];

  const active = items.filter((i) => i.active);
  if (active.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {active.map((item) => (
        <span
          key={item.label}
          className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
          style={{ background: `${item.color}10`, color: item.color }}
        >
          <i className={`${item.icon} text-[8px]`} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

interface Props {
  item: ComponentResult;
  capColor?: string;
}

export default function QuickSpecStrip({ item, capColor = "var(--color-ink-muted)" }: Props) {
  const [expanded, setExpanded] = useState(false);

  const specs: Array<{ label: string; value: string }> = [];

  if (item.voltage_v != null) specs.push({ label: "Voltage", value: `${item.voltage_v}V` });
  if (item.capacity_ah != null) specs.push({ label: "Capacity", value: `${item.capacity_ah}Ah` });
  if (item.continuous_watts != null) specs.push({ label: "Continuous", value: `${item.continuous_watts}W` });
  if (item.peak_watts != null) specs.push({ label: "Peak", value: `${item.peak_watts}W` });
  if (item.mppt_charge_current_a != null) specs.push({ label: "MPPT Charge", value: `${item.mppt_charge_current_a}A` });
  if (item.output_current_a != null) specs.push({ label: "Output", value: `${item.output_current_a}A` });
  if (item.max_pv_voltage_v != null) specs.push({ label: "Max PV Voltage", value: `${item.max_pv_voltage_v}V` });
  if (item.voc_v != null) specs.push({ label: "Voc", value: `${item.voc_v}V` });
  if (item.isc_a != null) specs.push({ label: "Isc", value: `${item.isc_a}A` });
  if (item.vmp_v != null) specs.push({ label: "Vmp", value: `${item.vmp_v}V` });
  if (item.imp_a != null) specs.push({ label: "Imp", value: `${item.imp_a}A` });
  if (item.watt_peak_wp != null) specs.push({ label: "Watt Peak", value: `${item.watt_peak_wp}Wp` });
  if (item.chemistry != null) specs.push({ label: "Chemistry", value: item.chemistry });
  if (item.warranty_years != null) specs.push({ label: "Warranty", value: `${item.warranty_years}yr` });
  if (item.max_discharge_current_a != null) specs.push({ label: "Max Discharge", value: `${item.max_discharge_current_a}A` });
  if (item.max_charge_current_a != null) specs.push({ label: "Max Charge", value: `${item.max_charge_current_a}A` });

  // Use typed monitoring connectivity from ComponentResult
  const monConn = item.monitoring_connectivity ?? item.monitoringConnectivity;
  const sharedNeg = item.shared_negative ?? item.sharedNegative;

  if (specs.length === 0 && !monConn && !sharedNeg) return null;

  const visibleCount = expanded ? specs.length : Math.min(3, specs.length);
  const visible = specs.slice(0, visibleCount);

  return (
    <div className="space-y-1">
      {/* Specs */}
      {specs.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1">
            {visible.map((s) => (
              <span
                key={s.label}
                className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md"
                style={{ background: `${capColor}10`, color: capColor }}
              >
                {s.label}: {s.value}
              </span>
            ))}
          </div>
          {specs.length > 3 && (
            <button
              onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
              className="text-[9px] font-semibold cursor-pointer flex items-center gap-0.5"
              style={{ color: capColor }}
            >
              <i className={expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} />
              {expanded ? "Show less" : `+${specs.length - 3} specs`}
            </button>
          )}
        </>
      )}

      {/* Shared negative info */}
      {sharedNeg && (
        <div className="flex items-center gap-1 text-[9px] font-medium rounded-md px-1.5 py-0.5"
          style={{ background: "color-mix(in srgb, var(--color-ink-muted) 6%, var(--color-surface))", color: "var(--color-ink-muted)" }}>
          <i className="ri-node-tree text-[9px]" />
          Common negative — PV and ALT share one NEG terminal
        </div>
      )}

      {/* Monitoring connectivity */}
      <MonitoringConnectivityStrip connectivity={monConn} />
    </div>
  );
}