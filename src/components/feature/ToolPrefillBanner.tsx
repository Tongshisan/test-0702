import { useState } from "react";
import { Link } from "react-router-dom";
import { useToolPrefill } from "@/hooks/useToolPrefill";

interface PrefillAction {
  label: string;
  value: string | number;
  field: string;
  onApply: () => void;
}

export default function ToolPrefillBanner({
  onApplyVoltage,
  onApplyBattery,
  onApplyPanels,
  onApplyMppt,
  onApplyInverter,
  onApplyLoads,
  appliedFields = [],
}: {
  onApplyVoltage?: (v: number) => void;
  onApplyBattery?: (ah: number, chemistry: string | null) => void;
  onApplyPanels?: (watts: number, qty: number) => void;
  onApplyMppt?: (maxA: number) => void;
  onApplyInverter?: (watts: number) => void;
  onApplyLoads?: (dcWh: number, acWh: number, peakAcW: number) => void;
  appliedFields?: string[];
}) {
  const prefill = useToolPrefill();
  const [dismissed, setDismissed] = useState(false);

  if (!prefill || dismissed) return null;

  const actions: PrefillAction[] = [];

  if (prefill.voltage && onApplyVoltage && !appliedFields.includes("voltage")) {
    actions.push({
      label: "Voltage",
      value: `${prefill.voltage}V`,
      field: "voltage",
      onApply: () => onApplyVoltage(prefill.voltage),
    });
  }

  if (prefill.batteryAh && onApplyBattery && !appliedFields.includes("battery")) {
    actions.push({
      label: "Battery",
      value: `${prefill.batteryAh}Ah ${prefill.batteryChemistry ?? ""}`,
      field: "battery",
      onApply: () => onApplyBattery(prefill.batteryAh!, prefill.batteryChemistry),
    });
  }

  if (prefill.panelWatts && onApplyPanels && !appliedFields.includes("panels")) {
    actions.push({
      label: "Panels",
      value: `${prefill.panelWatts}W (${prefill.panelQty ?? 1})`,
      field: "panels",
      onApply: () => onApplyPanels(prefill.panelWatts!, prefill.panelQty ?? 1),
    });
  }

  if (prefill.mpptMaxA && onApplyMppt && !appliedFields.includes("mppt")) {
    actions.push({
      label: "MPPT",
      value: `${prefill.mpptMaxA}A`,
      field: "mppt",
      onApply: () => onApplyMppt(prefill.mpptMaxA!),
    });
  }

  if (prefill.inverterWatts && onApplyInverter && !appliedFields.includes("inverter")) {
    actions.push({
      label: "Inverter",
      value: `${prefill.inverterWatts}W`,
      field: "inverter",
      onApply: () => onApplyInverter(prefill.inverterWatts!),
    });
  }

  if (prefill.totalDcWh + prefill.totalAcWh > 0 && onApplyLoads && !appliedFields.includes("loads")) {
    actions.push({
      label: "Loads",
      value: `${Math.round(prefill.totalDcWh + prefill.totalAcWh)}Wh/day`,
      field: "loads",
      onApply: () => onApplyLoads(prefill.totalDcWh, prefill.totalAcWh, prefill.peakAcW),
    });
  }

  if (actions.length === 0) return null;

  return (
    <div
      className="rounded-xl border p-3 mb-4"
      style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <i className="ri-tools-line text-sm" style={{ color: "var(--color-learn)" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>
            Pre-fill from your rig
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              actions.forEach((a) => a.onApply());
            }}
            className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)", color: "#fff" }}
          >
            Apply All
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
            style={{ color: "#a0a89e" }}
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {actions.map((action) => (
          <button
            key={action.field}
            onClick={action.onApply}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 10%, transparent)",
              color: "var(--color-learn)",
              border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)",
            }}
          >
            <span className="font-bold">{action.label}:</span> {action.value}
            <i className="ri-arrow-right-line text-[8px]" />
          </button>
        ))}
        {!prefill.batteryAh && (
          <Link
            to="/rigs"
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-semibold cursor-pointer whitespace-nowrap"
            style={{ background: "#f0ece4", color: "#a0a89e" }}
          >
            <i className="ri-add-line text-[8px]" />Log components in My Rig
          </Link>
        )}
      </div>
    </div>
  );
}