/**
 * VehicleDimensionBanner — Shows vehicle dimensions in trip planner
 * and warns about potential route hazards based on rig size.
 */

import { Link } from "react-router-dom";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem | null;
}

export default function VehicleDimensionBanner({ system }: Props) {
  if (!system) return null;

  const hasDimensions =
    system.vehicleLengthM != null ||
    system.vehicleHeightM != null ||
    system.vehicleWidthM != null ||
    system.vehicleWeightKg != null;

  if (!hasDimensions) return null;

  const dims: string[] = [];
  if (system.vehicleLengthM) dims.push(`${system.vehicleLengthM}m long`);
  if (system.vehicleHeightM) dims.push(`${system.vehicleHeightM}m high`);
  if (system.vehicleWidthM) dims.push(`${system.vehicleWidthM}m wide`);
  if (system.vehicleWeightKg) dims.push(`${(system.vehicleWeightKg / 1000).toFixed(1)}t`);

  const isLarge =
    (system.vehicleHeightM ?? 0) > 2.7 ||
    (system.vehicleLengthM ?? 0) > 6.0 ||
    (system.vehicleWeightKg ?? 0) > 3500;

  return (
    <div
      className="flex items-start gap-3 px-4 py-3 rounded-xl"
      style={{
        background: isLarge ? "rgba(249,115,22,0.06)" : "rgba(56,189,248,0.06)",
        border: isLarge ? "1px solid rgba(249,115,22,0.2)" : "1px solid rgba(56,189,248,0.2)",
      }}
    >
      <div
        className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: isLarge ? "rgba(249,115,22,0.12)" : "rgba(56,189,248,0.12)" }}
      >
        <i
          className={isLarge ? "ri-alert-line text-sm" : "ri-truck-line text-sm"}
          style={{ color: isLarge ? "var(--color-warning)" : "#0ea5e9" }}
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
          {system.vehicleMake ?? ""} {system.vehicleModel ?? ""} · {dims.join(" · ")}
        </p>
        {isLarge && (
          <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Your rig is large — always check bridge clearances, weight limits, and road suitability before each leg.
          </p>
        )}
        {!isLarge && (
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            Vehicle dimensions saved for route safety
          </p>
        )}
      </div>
      {isLarge && (
        <Link
          to="/rv-safe-routing"
          className="flex-shrink-0 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
          style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}
        >
          Check Route
        </Link>
      )}
    </div>
  );
}