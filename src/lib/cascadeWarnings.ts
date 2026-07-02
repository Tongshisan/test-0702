// ── Cascade Warning Detection ─────────────────────────────────────────────────
//
// When a user changes their system setup (voltage, power mode, alternator,
// system type), we detect which recorded components are now conflicted or
// orphaned and surface smart warnings BEFORE saving.
//
// Rules:
// - Only warn about ACTIVE components (bypassed/decommissioned are already handled)
// - Never block the save — always give the user a choice
// - Voltage changes get a full impact summary (can't auto-resolve)

import type { OffGridSystem, ExistingComponents, ComponentStatus } from "@/lib/systemData";
import { defaultMeta } from "@/lib/systemData";

export type CascadeActionId = "decommission" | "bypass" | "keep" | "acknowledge";

export interface CascadeAction {
  id: CascadeActionId;
  label: string;
  desc: string;
  icon: string;
  color: string;
}

export interface CascadeConflict {
  id: string;
  severity: "critical" | "warning" | "info";
  icon: string;
  title: string;
  detail: string;
  affectedComponent: keyof ExistingComponents | null;
  actions: CascadeAction[];
  // For voltage changes — just informational, no component action
  isInfoOnly?: boolean;
}

export interface CascadeResolution {
  conflictId: string;
  actionId: CascadeActionId;
  affectedComponent: keyof ExistingComponents | null;
}

// ── Detect conflicts between old system and proposed new system ───────────────
export function detectCascadeConflicts(
  existing: OffGridSystem,
  proposed: { voltage: number; powerMode: string; alternator: { hasAlternator: boolean } | null; type: string }
): CascadeConflict[] {
  const conflicts: CascadeConflict[] = [];
  const ec = existing.existingComponents;

  const hadAlternator = existing.alternator?.hasAlternator === true;
  const willHaveAlternator = proposed.alternator?.hasAlternator === true;
  const hadAcDc = existing.powerMode === "ac-dc";
  const willBeAcDc = proposed.powerMode === "ac-dc";
  const oldVoltage = existing.voltage;
  const newVoltage = proposed.voltage;
  const voltageChanged = oldVoltage !== newVoltage;

  // ── 1. Alternator removed → DC-DC orphaned ───────────────────────────────
  if (hadAlternator && !willHaveAlternator) {
    const dcdc = ec.dcdc;
    const isActive = !dcdc?.meta || dcdc.meta.status === "active";
    if (dcdc && isActive) {
      const label = [dcdc.brand, dcdc.model].filter(Boolean).join(" ") || "DC-DC Charger";
      conflicts.push({
        id: "dcdc-orphaned",
        severity: "warning",
        icon: "ri-refresh-line",
        title: "DC-DC Charger no longer has a source",
        detail: `Your ${label} charges from the alternator — but you've removed alternator support. Without an alternator, this charger has no input source and won't function.`,
        affectedComponent: "dcdc",
        actions: [
          { id: "decommission", label: "Mark as Removed", desc: "Remove it from your system record", icon: "ri-close-circle-line", color: "#6b7280" },
          { id: "bypass",       label: "Mark as Bypassed", desc: "Keep it documented but exclude from health checks", icon: "ri-pause-circle-line", color: "#e8a020" },
          { id: "keep",         label: "Keep as Active", desc: "I'll sort this out manually", icon: "ri-checkbox-circle-line", color: "#22c55e" },
        ],
      });
    }
  }

  // ── 2. Switched to DC-only → Inverter orphaned ───────────────────────────
  if (hadAcDc && !willBeAcDc) {
    const inv = ec.inverter;
    const isActive = !inv?.meta || inv.meta.status === "active";
    if (inv && isActive) {
      const label = [inv.brand, inv.model].filter(Boolean).join(" ") || "Inverter";
      conflicts.push({
        id: "inverter-orphaned",
        severity: "warning",
        icon: "ri-flashlight-line",
        title: "Inverter not needed in DC-only mode",
        detail: `Your ${label} converts battery power to 240V — but you've switched to DC-only mode. If you've physically removed the inverter, mark it as decommissioned. If it's still installed but not in use, mark it as bypassed.`,
        affectedComponent: "inverter",
        actions: [
          { id: "decommission", label: "Mark as Removed", desc: "I've physically removed it", icon: "ri-close-circle-line", color: "#6b7280" },
          { id: "bypass",       label: "Mark as Bypassed", desc: "Still installed, just not in use", icon: "ri-pause-circle-line", color: "#e8a020" },
          { id: "keep",         label: "Keep as Active", desc: "I'll manage this myself", icon: "ri-checkbox-circle-line", color: "#22c55e" },
        ],
      });
    }
  }

  // ── 3. Voltage change → full impact summary ───────────────────────────────
  if (voltageChanged) {
    const impacts: string[] = [];

    if (ec.battery) {
      const batLabel = [ec.battery.brand, ec.battery.model].filter(Boolean).join(" ") || "Battery";
      impacts.push(`${batLabel} — battery voltage must match system voltage (${oldVoltage}V → ${newVoltage}V)`);
    }
    if (ec.mppt) {
      const mpptLabel = [ec.mppt.brand, ec.mppt.model].filter(Boolean).join(" ") || "MPPT";
      impacts.push(`${mpptLabel} — check max PV input voltage is still within range at ${newVoltage}V`);
    }
    if (ec.inverter) {
      const invLabel = [ec.inverter.brand, ec.inverter.model].filter(Boolean).join(" ") || "Inverter";
      impacts.push(`${invLabel} — verify input voltage range supports ${newVoltage}V`);
    }
    if (ec.dcdc) {
      const dcdcLabel = [ec.dcdc.brand, ec.dcdc.model].filter(Boolean).join(" ") || "DC-DC Charger";
      impacts.push(`${dcdcLabel} — DC-DC chargers are voltage-specific, check compatibility`);
    }

    if (impacts.length > 0) {
      conflicts.push({
        id: "voltage-change",
        severity: "critical",
        icon: "ri-flashlight-line",
        title: `Voltage change: ${oldVoltage}V → ${newVoltage}V affects your components`,
        detail: `Changing system voltage is a major change. Every component in your system must be compatible with ${newVoltage}V. Review each item below — you may need to update or replace them.`,
        affectedComponent: null,
        isInfoOnly: true,
        actions: [
          { id: "acknowledge", label: "I understand — save anyway", desc: `I'll update my components for ${newVoltage}V`, icon: "ri-check-line", color: "#22c55e" },
        ],
        // Embed the impact list in the detail
      });

      // Add individual component impact notes
      impacts.forEach((impact, i) => {
        conflicts.push({
          id: `voltage-impact-${i}`,
          severity: "info",
          icon: "ri-information-line",
          title: impact.split(" — ")[0],
          detail: impact.split(" — ")[1] ?? impact,
          affectedComponent: null,
          isInfoOnly: true,
          actions: [],
        });
      });
    }
  }

  // ── 4. System type changed to non-vehicle → DC-DC orphaned ───────────────
  const wasVehicle = ["van", "rv", "marine", "ute"].includes(existing.type);
  const willBeVehicle = ["van", "rv", "marine", "ute"].includes(proposed.type);
  if (wasVehicle && !willBeVehicle) {
    const dcdc = ec.dcdc;
    const isActive = !dcdc?.meta || dcdc.meta.status === "active";
    // Only fire if not already caught by alternator removal
    if (dcdc && isActive && !conflicts.find((c) => c.id === "dcdc-orphaned")) {
      const label = [dcdc.brand, dcdc.model].filter(Boolean).join(" ") || "DC-DC Charger";
      conflicts.push({
        id: "dcdc-type-change",
        severity: "warning",
        icon: "ri-refresh-line",
        title: "DC-DC Charger not applicable for this system type",
        detail: `Your ${label} is designed for vehicle alternator charging. ${proposed.type === "cabin" || proposed.type === "shed" ? "Cabins and sheds don't have alternators." : "This system type doesn't typically use DC-DC charging."} What would you like to do with it?`,
        affectedComponent: "dcdc",
        actions: [
          { id: "decommission", label: "Mark as Removed", desc: "Remove it from this system", icon: "ri-close-circle-line", color: "#6b7280" },
          { id: "bypass",       label: "Mark as Bypassed", desc: "Keep it documented but inactive", icon: "ri-pause-circle-line", color: "#e8a020" },
          { id: "keep",         label: "Keep as Active", desc: "I'll manage this myself", icon: "ri-checkbox-circle-line", color: "#22c55e" },
        ],
      });
    }
  }

  return conflicts;
}

// ── Apply resolutions to components ──────────────────────────────────────────
export function applyResolutions(
  components: ExistingComponents,
  resolutions: CascadeResolution[]
): ExistingComponents {
  let updated = { ...components };

  for (const resolution of resolutions) {
    if (!resolution.affectedComponent || resolution.actionId === "keep" || resolution.actionId === "acknowledge") continue;

    const comp = updated[resolution.affectedComponent];
    if (!comp) continue;

    const newStatus: ComponentStatus =
      resolution.actionId === "decommission" ? "decommissioned" :
      resolution.actionId === "bypass" ? "bypassed" : "active";

    const existingMeta = (comp as { meta?: ReturnType<typeof defaultMeta> }).meta ?? defaultMeta();
    updated = {
      ...updated,
      [resolution.affectedComponent]: {
        ...comp,
        meta: { ...existingMeta, status: newStatus },
      },
    };
  }

  return updated;
}

// ── Check if all actionable conflicts have been resolved ──────────────────────
export function allConflictsResolved(
  conflicts: CascadeConflict[],
  resolutions: CascadeResolution[]
): boolean {
  const actionableConflicts = conflicts.filter((c) => !c.isInfoOnly && c.actions.length > 0);
  return actionableConflicts.every((c) =>
    resolutions.some((r) => r.conflictId === c.id)
  );
}
