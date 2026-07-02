/**
 * ProfileCard — Photo, dimensions, weight, rig code.
 */

import { OffGridSystem, getDisplayName } from "@/lib/systemData";
import { P } from "../constants";
import type { IdentityCardProps } from "../types";
import InlineInput from "../primitives/InlineInput";
import RigIdentityPhotoUploader from "../../components/RigIdentityPhotoUploader";
import RigCode from "@/components/feature/RigCode";

export function getProfileCompletion(system: OffGridSystem): number {
  let filled = 0;
  const total = 4;
  if (system.photoUrl) filled++;
  if (system.vehicleLengthM || system.vehicleWidthM || system.vehicleHeightM) filled++;
  if (system.vehicleWeightKg) filled++;
  if (system.rigCode) filled++;
  return Math.round((filled / total) * 100);
}

export function getProfileSummary(system: OffGridSystem): { text: string; color?: string } {
  const dims = system.vehicleLengthM && system.vehicleWidthM && system.vehicleHeightM;
  if (system.photoUrl && dims) return { text: "Photo + dimensions set" };
  if (system.photoUrl) return { text: "Photo uploaded" };
  if (dims) return { text: "Dimensions set" };
  return { text: "" };
}

export default function ProfileCard({
  system,
  onQueue,
  onSystemChanged,
}: IdentityCardProps) {
  const displayName = getDisplayName(system);

  return (
    <div className="space-y-4 pt-1">
      {/* Photo */}
      <RigIdentityPhotoUploader
        system={system}
        onPhotoChanged={(url) => onQueue("photoUrl", url)}
        onSystemChanged={onSystemChanged}
      />

      {/* Dimensions */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: P.inkFaint }}>Dimensions (meters)</p>
        <div className="grid grid-cols-3 gap-2">
          <InlineInput
            value={system.vehicleLengthM ? String(system.vehicleLengthM) : ""}
            onSave={(v) => onQueue("vehicleLengthM", v ? parseFloat(v) : null)}
            placeholder="Length"
            type="number"
            suffix="m"
          />
          <InlineInput
            value={system.vehicleWidthM ? String(system.vehicleWidthM) : ""}
            onSave={(v) => onQueue("vehicleWidthM", v ? parseFloat(v) : null)}
            placeholder="Width"
            type="number"
            suffix="m"
          />
          <InlineInput
            value={system.vehicleHeightM ? String(system.vehicleHeightM) : ""}
            onSave={(v) => onQueue("vehicleHeightM", v ? parseFloat(v) : null)}
            placeholder="Height"
            type="number"
            suffix="m"
          />
        </div>
      </div>

      {/* Weight */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: P.inkFaint }}>Tare weight</p>
        <InlineInput
          value={system.vehicleWeightKg ? String(system.vehicleWeightKg) : ""}
          onSave={(v) => onQueue("vehicleWeightKg", v ? parseFloat(v) : null)}
          placeholder="e.g. 2500"
          type="number"
          suffix="kg"
        />
      </div>

      {/* Rig code */}
      <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
        <p className="text-xs font-bold mb-2" style={{ color: P.ink }}>Share your rig</p>
        <RigCode
          rigId={system.id}
          rigName={displayName}
          rigType={system.type}
          existingCode={system.rigCode ?? null}
          onCodeGenerated={(code) => onQueue("rigCode", code)}
        />
      </div>
    </div>
  );
}