// ── Cable Run data model ──────────────────────────────────────────────────────
// Saved cable calc results attached to a build.
// Stored in the existing `saved_wire_calcs` table (inputs + result as JSONB).
//
// Table schema:
//   id (text), user_id (uuid), name (text), region_id (text),
//   inputs (jsonb), result (jsonb), saved_at (bigint), created_at (timestamp)

import { supabase } from "@/lib/supabase";

export type CableRunComponent =
  | "battery_to_inverter"
  | "battery_to_mppt"
  | "mppt_to_battery"
  | "battery_to_dcfuse"
  | "battery_to_dcdc"
  | "panels_to_mppt"
  | "shore_to_charger"
  | "dcfuse_to_load"
  | "unassigned"
  | "custom";

// Regional standard for this rig's cable sizing
// Determines which manufacturer tables and voltage drop limits are used:
// - AS_NZS: Tycab V90 tinned copper, AS/NZS 3001.2, max 3% Vdrop (2% for inverter runs)
// - ABYC:   Ancor Marine Grade, ABYC E-11, max 3% critical / 10% non-critical
// - IEC:    Nexans/Prysmian H07V-K, IEC 60364-7-721, max 3% recommended
// - NEC:    AWG sizing, NEC 310, max 3% branch circuit
// - BS7671: BASEC cable, BS 7671 Table 4Ab, max 3% from private source
export type CableRunStandard = "AS_NZS" | "ABYC" | "IEC" | "NEC" | "BS7671";

export interface CableRun {
  id: string;
  systemId: string;
  systemName: string;
  label: string;
  runType: CableRunComponent;
  customLabel: string | null;
  // Regional standard — drives manufacturer reference and voltage drop limits
  standard?: CableRunStandard;
  // Calc inputs
  amps: number;
  roundTripMeters: number;
  systemVoltage: number;
  isLithium: boolean;
  // Calc results
  cableMm2: number;
  cableLabel: string;
  fuseSize: number;
  fuseType: string;
  voltDrop: number;
  voltDropPct: number;
  adequate: boolean;
  // Mismatch flag
  hasMismatchWarning: boolean;
  mismatchNote: string | null;
  // Tie back to the auto-suggested run this was configured from
  suggestedRunId?: string;
  // Manual override: user entered their own cable/fuse instead of using the engine
  manualOverride?: boolean;
  // Install location (bundled, free-air, conduit, engine-bay, insulation)
  installLocation?: string;
  // Meta
  savedAt: number;
  createdAt: string;
}

// ── Run type display config ───────────────────────────────────────────────────
export const RUN_TYPE_CONFIG: Record<CableRunComponent, { label: string; icon: string; color: string }> = {
  battery_to_inverter: { label: "Battery → Inverter",     icon: "ri-flashlight-line",        color: "var(--color-warning)" },
  battery_to_mppt:     { label: "Battery → MPPT",         icon: "ri-settings-3-line",        color: "var(--color-success)" },
  mppt_to_battery:     { label: "MPPT → Battery",         icon: "ri-battery-2-charge-line",  color: "var(--color-success)" },
  battery_to_dcfuse:   { label: "Battery → DC Fuse Box",  icon: "ri-git-branch-line",        color: "var(--color-build)" },
  battery_to_dcdc:     { label: "Battery → DC-DC",        icon: "ri-refresh-line",           color: "var(--color-travel)" },
  panels_to_mppt:      { label: "Panels → MPPT",          icon: "ri-sun-line",               color: "var(--color-build)" },
  shore_to_charger:    { label: "Shore Power → Charger",  icon: "ri-plug-2-line",            color: "var(--color-learn)" },
  dcfuse_to_load:      { label: "DC Fuse → Load",         icon: "ri-plug-line",              color: "var(--color-warning)" },
  unassigned:          { label: "Unassigned Run",         icon: "ri-question-line",          color: "var(--color-ink-muted)" },
  custom:              { label: "Custom Run",             icon: "ri-pencil-line",            color: "var(--color-warning)" },
};

// ── Dev user ID (mirrors systemData.ts) ──────────────────────────────────────
const DEV_FORCE_LOGIN = true;
const DEV_USER_ID = "f79668cd-8ddd-456d-ac68-4b33804a707b";

async function getCurrentUserId(): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

// ── Row mappers ───────────────────────────────────────────────────────────────
function rowToCableRun(row: Record<string, unknown>): CableRun {
  const inputs = (row.inputs ?? {}) as Record<string, unknown>;
  const result = (row.result ?? {}) as Record<string, unknown>;
  return {
    id: row.id as string,
    systemId: (inputs.systemId ?? "") as string,
    systemName: (inputs.systemName ?? "") as string,
    label: row.name as string,
    runType: (inputs.runType ?? "unassigned") as CableRunComponent,
    customLabel: (inputs.customLabel ?? null) as string | null,
    standard: (inputs.standard ?? "AS_NZS") as CableRunStandard,
    amps: (inputs.amps ?? 0) as number,
    roundTripMeters: (inputs.roundTripMeters ?? 0) as number,
    systemVoltage: (inputs.systemVoltage ?? 12) as number,
    isLithium: (inputs.isLithium ?? true) as boolean,
    cableMm2: (result.cableMm2 ?? 0) as number,
    cableLabel: (result.cableLabel ?? "") as string,
    fuseSize: (result.fuseSize ?? 0) as number,
    fuseType: (result.fuseType ?? "") as string,
    voltDrop: (result.voltDrop ?? 0) as number,
    voltDropPct: (result.voltDropPct ?? 0) as number,
    adequate: (result.adequate ?? true) as boolean,
    hasMismatchWarning: (inputs.hasMismatchWarning ?? false) as boolean,
    mismatchNote: (inputs.mismatchNote ?? null) as string | null,
    suggestedRunId: (inputs.suggestedRunId ?? undefined) as string | undefined,
    manualOverride: (inputs.manualOverride ?? false) as boolean,
    installLocation: (inputs.installLocation ?? undefined) as string | undefined,
    savedAt: (row.saved_at ?? Date.now()) as number,
    createdAt: (row.created_at ?? new Date().toISOString()) as string,
  };
}

function cableRunToRow(run: CableRun, userId: string): Record<string, unknown> {
  return {
    id: run.id,
    user_id: userId,
    name: run.label,
    region_id: run.systemId,
    inputs: {
      systemId: run.systemId,
      systemName: run.systemName,
      runType: run.runType,
      customLabel: run.customLabel,
      standard: run.standard ?? "AS_NZS",
      amps: run.amps,
      roundTripMeters: run.roundTripMeters,
      systemVoltage: run.systemVoltage,
      isLithium: run.isLithium,
      hasMismatchWarning: run.hasMismatchWarning,
      mismatchNote: run.mismatchNote,
      suggestedRunId: run.suggestedRunId,
      manualOverride: run.manualOverride ?? false,
      installLocation: run.installLocation ?? "bundled",
    },
    result: {
      cableMm2: run.cableMm2,
      cableLabel: run.cableLabel,
      fuseSize: run.fuseSize,
      fuseType: run.fuseType,
      voltDrop: run.voltDrop,
      voltDropPct: run.voltDropPct,
      adequate: run.adequate,
    },
    saved_at: run.savedAt,
  };
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function loadCableRunsForSystem(systemId: string): Promise<CableRun[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];
  const { data, error } = await supabase
    .from("saved_wire_calcs")
    .select("*")
    .eq("user_id", userId)
    .eq("region_id", systemId)
    .order("saved_at", { ascending: false });
  if (error || !data) return [];
  return data.map((r) => rowToCableRun(r as Record<string, unknown>));
}

export async function loadAllCableRuns(): Promise<CableRun[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];
  const { data, error } = await supabase
    .from("saved_wire_calcs")
    .select("*")
    .eq("user_id", userId)
    .order("saved_at", { ascending: false });
  if (error || !data) return [];
  return data.map((r) => rowToCableRun(r as Record<string, unknown>));
}

export async function saveCableRun(run: CableRun): Promise<void> {
  const userId = await getCurrentUserId();
  if (!userId) throw new Error("Not authenticated");
  const { error } = await supabase
    .from("saved_wire_calcs")
    .upsert(cableRunToRow(run, userId), { onConflict: "id" });
  if (error) throw error;
}

export async function deleteCableRun(id: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!userId) return;
  await supabase.from("saved_wire_calcs").delete().eq("id", id).eq("user_id", userId);
}

export async function updateCableRunType(id: string, runType: CableRunComponent, customLabel: string | null): Promise<void> {
  const userId = await getCurrentUserId();
  if (!userId) return;
  // Fetch existing row, update inputs
  const { data } = await supabase
    .from("saved_wire_calcs")
    .select("inputs")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return;
  const inputs = { ...(data as Record<string, unknown>).inputs as Record<string, unknown>, runType, customLabel };
  await supabase.from("saved_wire_calcs").update({ inputs }).eq("id", id).eq("user_id", userId);
}

export function generateCableRunId(): string {
  return `cr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ── Mismatch detection ────────────────────────────────────────────────────────
// Cross-references calc amps against the component the run is attached to.
// Returns a warning string if undersized, null if OK.

export interface ComponentCurrentLimits {
  inverterMaxA: number | null;
  mpptMaxA: number | null;
  dcdcMaxA: number | null;
  batteryMaxA: number | null;
}

export function detectMismatch(
  runType: CableRunComponent,
  calcAmps: number,
  limits: ComponentCurrentLimits
): string | null {
  switch (runType) {
    case "battery_to_inverter": {
      if (limits.inverterMaxA && calcAmps < limits.inverterMaxA * 0.8) {
        return `Your inverter draws up to ${Math.round(limits.inverterMaxA)}A. This ${calcAmps}A cable may be undersized for this run.`;
      }
      break;
    }
    case "mppt_to_battery":
    case "battery_to_mppt": {
      if (limits.mpptMaxA && calcAmps < limits.mpptMaxA * 0.8) {
        return `Your MPPT outputs up to ${Math.round(limits.mpptMaxA)}A. This ${calcAmps}A cable may be undersized for this run.`;
      }
      break;
    }
    case "battery_to_dcdc": {
      if (limits.dcdcMaxA && calcAmps < limits.dcdcMaxA * 0.8) {
        return `Your DC-DC charger draws up to ${Math.round(limits.dcdcMaxA)}A. This ${calcAmps}A cable may be undersized for this run.`;
      }
      break;
    }
    default:
      break;
  }
  return null;
}
