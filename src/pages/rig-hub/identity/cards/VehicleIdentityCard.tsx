/**
 * VehicleIdentityCard — Make, model, year, build status, primary use.
 */

import { OffGridSystem } from "@/lib/systemData";
import { getModelsByMake } from "@/lib/vehicleDatabase";
import { P } from "../constants";
import type { IdentityCardProps } from "../types";
import InlineInput from "../primitives/InlineInput";
import PillSelector from "../primitives/PillSelector";

export function getVehicleCompletion(system: OffGridSystem): number {
  let filled = 0;
  const fields = [
    system.vehicleMake,
    system.vehicleModel,
    system.vehicleYear,
    system.buildStatus,
    system.primaryUse,
  ];
  fields.forEach((f) => { if (f) filled++; });
  return Math.round((filled / fields.length) * 100);
}

export function getVehicleSummary(system: OffGridSystem): { text: string; color?: string } {
  const parts: string[] = [];
  if (system.vehicleMake) parts.push(system.vehicleMake);
  if (system.vehicleModel) parts.push(system.vehicleModel);
  if (system.vehicleYear) parts.push(system.vehicleYear);
  if (parts.length >= 2) return { text: parts.join(" ") };
  if (system.buildStatus) return { text: `${system.buildStatus} build` };
  if (system.primaryUse) return { text: system.primaryUse };
  return { text: "" };
}

const buildStatusOpts = [
  { value: "planning" as const, label: "Planning" },
  { value: "building" as const, label: "Building" },
  { value: "built" as const, label: "Built" },
];

const primaryUseOpts = [
  { value: "weekend" as const, label: "Weekend warrior" },
  { value: "fulltime" as const, label: "Full time" },
  { value: "touring" as const, label: "Touring" },
  { value: "work" as const, label: "Work / trade" },
  { value: "emergency" as const, label: "Emergency backup" },
];

export default function VehicleIdentityCard({
  system,
  onQueue,
}: IdentityCardProps) {
  // Type-safe multi-field queue helper
  const queuePatch = (patch: Partial<OffGridSystem>) => {
    (Object.entries(patch) as [keyof OffGridSystem, OffGridSystem[keyof OffGridSystem]][]).forEach(
      ([key, val]) => onQueue(key, val as OffGridSystem[typeof key])
    );
  };
  return (
    <div className="space-y-3 pt-1">
      {/* ── Rig Name ── */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: P.inkFaint }}>Rig Name</p>
        <InlineInput
          value={system.name ?? ""}
          onSave={(v) => onQueue("name", v || "My Rig")}
          placeholder="e.g. The Desert Fox"
        />
        <p className="text-[9px] mt-0.5" style={{ color: P.inkFaint }}>This is how your rig appears everywhere on the platform</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: P.inkFaint }}>Make</p>
          <InlineInput
            value={system.vehicleMake ?? ""}
            onSave={(v) => {
              const patch: Partial<OffGridSystem> = { vehicleMake: v || null };
              if (v && v !== system.vehicleMake) {
                patch.vehicleModel = null;
                patch.vehicleYear = null;
                patch.vehicleTrim = null;
              }
              queuePatch(patch);
            }}
            placeholder="e.g. Toyota"
          />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: P.inkFaint }}>Model</p>
          <InlineInput
            value={system.vehicleModel ?? ""}
            onSave={(v) => {
              const patch: Partial<OffGridSystem> = { vehicleModel: v || null };
              if (v && v !== system.vehicleModel) {
                patch.vehicleYear = null;
                patch.vehicleTrim = null;
              }
              queuePatch(patch);
            }}
            placeholder={system.vehicleMake ? `e.g. ${getModelsByMake(system.vehicleMake)[0] ?? "HiLux"}` : "HiLux"}
          />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: P.inkFaint }}>Year</p>
          <InlineInput
            value={system.vehicleYear ?? ""}
            onSave={(v) => {
              const patch: Partial<OffGridSystem> = { vehicleYear: v || null };
              if (v && v !== system.vehicleYear) {
                patch.vehicleTrim = null;
              }
              queuePatch(patch);
            }}
            placeholder="e.g. 2021"
            type="number"
          />
        </div>
      </div>

      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: P.inkFaint }}>Build status</p>
        <PillSelector
          value={system.buildStatus}
          options={buildStatusOpts}
          onChange={(v) => onQueue("buildStatus", v)}
        />
      </div>

      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: P.inkFaint }}>Primary use</p>
        <PillSelector
          value={system.primaryUse}
          options={primaryUseOpts}
          onChange={(v) => onQueue("primaryUse", v)}
        />
      </div>
    </div>
  );
}