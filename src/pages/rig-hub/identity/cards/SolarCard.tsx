/**
 * SolarCard — Panel geometry config (tilt, direction, mount, shade).
 * Panels themselves come from the Components tab (existingComponents.panels).
 */

import { OffGridSystem } from "@/lib/systemData";
import { P } from "../constants";
import type { IdentityCardProps } from "../types";
import TiltSelector from "../primitives/TiltSelector";
import DirectionPicker from "../primitives/DirectionPicker";
import PillSelector from "../primitives/PillSelector";
import type { AtomicInventory, AtomicSolarArray } from "@/lib/atomicComponents";

function getFirstArray(system: OffGridSystem): AtomicSolarArray | null {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  return ai?.solarArrays?.[0] ?? null;
}

export function getSolarCompletion(system: OffGridSystem): number {
  const ec = system.existingComponents ?? {};
  const arr = getFirstArray(system);
  let filled = 0;
  const total = 5;
  if (ec.panels) filled++;
  // Mount type: check atomic array first, then legacy field
  if (arr?.mountType ?? arr?.mounting ?? system.panelMountType) filled++;
  // Shade: check atomic array first, then legacy field
  if (arr?.shadeLevel ?? system.shadeRisk) filled++;
  // Tilt: check atomic array first
  if (arr?.tiltAngle != null || ec.panels?.tilt != null || system.panelTilt != null) filled++;
  // Azimuth/direction: check atomic array first
  if (arr?.azimuth != null || ec.panels?.orientation != null || system.roofDirection != null) filled++;
  return Math.round((filled / total) * 100);
}

export function getSolarSummary(system: OffGridSystem): { text: string; color?: string } {
  const ec = system.existingComponents ?? {};
  const arr = getFirstArray(system);
  const panelW = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
  const mountDisplay = arr?.mountType ?? arr?.mounting ?? system.panelMountType;
  if (panelW > 0 && mountDisplay) {
    return { text: `${panelW}W · ${String(mountDisplay).replace("_", " ")}` };
  }
  if (panelW > 0) return { text: `${panelW}W roof solar` };
  return { text: "" };
}

const mountTypeOpts = [
  { value: "roof_fixed" as const, label: "Fixed roof" },
  { value: "roof_tilting" as const, label: "Tilting roof" },
  { value: "ground_deploy" as const, label: "Ground deploy" },
  { value: "portable" as const, label: "Portable" },
];

const shadeOpts = [
  { value: "low" as const, label: "Mostly open" },
  { value: "medium" as const, label: "Some shade" },
  { value: "high" as const, label: "Heavy shade" },
];

export default function SolarCard({
  system,
  onQueue,
}: IdentityCardProps) {
  const ec = system.existingComponents ?? {};
  const hasPanels = !!ec.panels;
  const panelTilt = ec.panels?.tilt ?? system.panelTilt ?? null;
  const panelDir = ec.panels?.orientation ?? system.roofDirection ?? null;

  return (
    <div className="space-y-4 pt-1">
      {/* Panel summary — read-only, sourced from Components tab */}
      <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
            <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: P.ink }}>Solar panels</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>Managed in the Components tab</p>
          </div>
          {hasPanels && (
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}
            >
              {(ec.panels!.watts ?? 0) * (ec.panels!.qty ?? 1)}W
            </span>
          )}
        </div>
        {hasPanels ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold" style={{ color: P.ink }}>
              {ec.panels!.qty ?? 1}× {ec.panels!.watts ?? 0}W
            </span>
            <span className="text-[11px]" style={{ color: P.inkMuted }}>
              {ec.panels!.brand} {ec.panels!.model}
            </span>
          </div>
        ) : (
          <p className="text-[11px]" style={{ color: P.inkMuted }}>
            No panels added yet — go to the <strong>Components</strong> tab to add your solar panels.
          </p>
        )}
      </div>

      {/* Tilt + Direction */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TiltSelector
          value={panelTilt}
          onChange={(deg) => {
            const current = ec.panels;
            if (current) {
              onQueue("existingComponents", { ...ec, panels: { ...current, tilt: deg } });
            } else {
              onQueue("panelTilt", deg);
            }
          }}
        />
        <DirectionPicker
          value={panelDir}
          onChange={(deg) => {
            const current = ec.panels;
            if (current) {
              onQueue("existingComponents", { ...ec, panels: { ...current, orientation: deg } });
            } else {
              onQueue("roofDirection", deg);
            }
          }}
        />
      </div>

      {/* Mount type */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: P.inkFaint }}>Mount type</p>
        <PillSelector
          value={system.panelMountType as typeof mountTypeOpts[number]["value"] | null}
          options={mountTypeOpts}
          onChange={(v) => onQueue("panelMountType", v)}
        />
      </div>

      {/* Shade */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: P.inkFaint }}>Shade risk</p>
        <PillSelector
          value={system.shadeRisk}
          options={shadeOpts}
          onChange={(v) => onQueue("shadeRisk", v)}
        />
      </div>
    </div>
  );
}