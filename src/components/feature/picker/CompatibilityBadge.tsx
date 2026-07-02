import { type ComponentResult } from "@/hooks/useComponentSearch";
import { isVoltageCompatible } from "@/lib/voltageFilter";

interface Props {
  item: ComponentResult;
  systemVoltage?: number;
  existingProductIds?: string[];
  compact?: boolean;
}

export default function CompatibilityBadge({
  item,
  systemVoltage,
  existingProductIds = [],
  compact = false,
}: Props) {
  const existing = existingProductIds.includes(item.id);
  const voltageOk = systemVoltage ? isVoltageCompatible(item, systemVoltage) : true;

  if (existing) {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
        style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}
        title="Already added to your rig"
      >
        <i className="ri-check-double-line text-[8px]" />
        Added
      </span>
    );
  }

  if (!voltageOk && systemVoltage) {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
        style={{ background: "color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))", color: "var(--color-danger)" }}
        title={`Rated for ${item.voltage_v ?? "unknown"}V — your system is ${systemVoltage}V`}
      >
        <i className="ri-error-warning-line text-[8px]" />
        {compact ? "V" : "Voltage mismatch"}
      </span>
    );
  }

  if (item.tier === "verified") {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
        style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}
        title="Specs verified by community"
      >
        <i className="ri-shield-check-line text-[8px]" />
        {compact ? "V" : "Verified"}
      </span>
    );
  }

  return null;
}