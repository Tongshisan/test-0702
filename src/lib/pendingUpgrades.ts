// ── Pending Upgrades — types and CRUD helpers ─────────────────────────────────
//
// A PendingUpgrade represents a planned component replacement triggered by a
// health alert. It lives in the `pending_upgrades` Supabase table (separate
// from saved_systems so it can be queried independently).
//
// Status lifecycle: planned → ordered → installed
// On install: health_score_before / health_score_after are captured and a
// build journal entry is created automatically.

import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

export type UpgradeComponentType =
  | "battery"
  | "inverter"
  | "panels"
  | "mppt"
  | "dcdc";

export type UpgradeStatus = "planned" | "ordered" | "installed";

export interface TargetSpec {
  brand?: string;
  model?: string;
  // Component-specific fields — stored loosely as a JSONB object
  ah?: number;          // battery
  chemistry?: string;   // battery
  qty?: number;         // battery / panels
  watts?: number;       // panels / inverter
  maxChargeA?: number;  // mppt
  outputA?: number;     // dcdc
  [key: string]: unknown;
}

export interface PendingUpgrade {
  id: string;
  userId: string;
  systemId: string;
  systemName: string | null;
  componentType: UpgradeComponentType;
  reason: string;
  targetSpec: TargetSpec | null;
  status: UpgradeStatus;
  notes: string | null;
  healthScoreBefore: number | null;
  healthScoreAfter: number | null;
  installedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── DB row → domain type ──────────────────────────────────────────────────────

function fromRow(row: Record<string, unknown>): PendingUpgrade {
  return {
    id:                 row.id as string,
    userId:             row.user_id as string,
    systemId:           row.system_id as string,
    systemName:         (row.system_name as string | null) ?? null,
    componentType:      row.component_type as UpgradeComponentType,
    reason:             row.reason as string,
    targetSpec:         (row.target_spec as TargetSpec | null) ?? null,
    status:             row.status as UpgradeStatus,
    notes:              (row.notes as string | null) ?? null,
    healthScoreBefore:  (row.health_score_before as number | null) ?? null,
    healthScoreAfter:   (row.health_score_after as number | null) ?? null,
    installedAt:        (row.installed_at as string | null) ?? null,
    createdAt:          row.created_at as string,
    updatedAt:          row.updated_at as string,
  };
}

// ── Get current user ID ───────────────────────────────────────────────────────
import { DEV_FORCE_LOGIN, DEV_USER_ID } from "@/lib/devAuth";

async function getCurrentUserId(): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

// ── CRUD helpers ──────────────────────────────────────────────────────────────

/** Load all pending upgrades for a given system, ordered newest first. */
export async function loadPendingUpgradesForSystem(systemId: string): Promise<PendingUpgrade[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from("pending_upgrades")
    .select("*")
    .eq("user_id", userId)
    .eq("system_id", systemId)
    .order("sort_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[pendingUpgrades] load error:", error.message);
    return [];
  }
  return (data ?? []).map((r) => fromRow(r as Record<string, unknown>));
}

/** Create a new pending upgrade. Returns the created record or null on failure. */
export async function createPendingUpgrade(params: {
  systemId: string;
  systemName: string;
  componentType: UpgradeComponentType;
  reason: string;
  targetSpec?: TargetSpec | null;
  notes?: string | null;
  healthScoreBefore?: number | null;
}): Promise<PendingUpgrade | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("pending_upgrades")
    .insert({
      user_id:            userId,
      system_id:          params.systemId,
      system_name:        params.systemName,
      component_type:     params.componentType,
      reason:             params.reason,
      target_spec:        params.targetSpec ?? null,
      status:             "planned",
      notes:              params.notes ?? null,
      health_score_before: params.healthScoreBefore ?? null,
      health_score_after:  null,
      installed_at:       null,
      updated_at:         now,
    })
    .select()
    .maybeSingle();

  if (error) {
    console.error("[pendingUpgrades] create error:", error.message);
    return null;
  }
  return data ? fromRow(data as Record<string, unknown>) : null;
}

/** Update status (planned → ordered → installed) and optional fields. */
export async function updatePendingUpgradeStatus(
  id: string,
  status: UpgradeStatus,
  extra?: {
    targetSpec?: TargetSpec | null;
    notes?: string | null;
    healthScoreAfter?: number | null;
    installedAt?: string | null;
  }
): Promise<boolean> {
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("pending_upgrades")
    .update({
      status,
      updated_at: now,
      ...(extra?.targetSpec !== undefined ? { target_spec: extra.targetSpec } : {}),
      ...(extra?.notes !== undefined ? { notes: extra.notes } : {}),
      ...(extra?.healthScoreAfter !== undefined ? { health_score_after: extra.healthScoreAfter } : {}),
      ...(extra?.installedAt !== undefined ? { installed_at: extra.installedAt } : {}),
    })
    .eq("id", id);

  if (error) {
    console.error("[pendingUpgrades] update error:", error.message);
    return false;
  }
  return true;
}

/** Update target spec and notes on a planned/ordered upgrade. */
export async function updatePendingUpgradeSpec(
  id: string,
  targetSpec: TargetSpec | null,
  notes: string | null,
): Promise<boolean> {
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("pending_upgrades")
    .update({ target_spec: targetSpec, notes, updated_at: now })
    .eq("id", id);

  if (error) {
    console.error("[pendingUpgrades] spec update error:", error.message);
    return false;
  }
  return true;
}

/** Update only the reason text on a planned/ordered upgrade. */
export async function updatePendingUpgradeReason(id: string, reason: string): Promise<boolean> {
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("pending_upgrades")
    .update({ reason, updated_at: now })
    .eq("id", id);

  if (error) {
    console.error("[pendingUpgrades] reason update error:", error.message);
    return false;
  }
  return true;
}

/** Reorder upgrades by updating their sort_order field in bulk. */
export async function reorderPendingUpgrades(
  orderedIds: string[],
): Promise<boolean> {
  const now = new Date().toISOString();
  const updates = orderedIds.map((id, index) =>
    supabase
      .from("pending_upgrades")
      .update({ sort_order: index, updated_at: now })
      .eq("id", id)
  );
  const results = await Promise.all(updates);
  const failed = results.some((r) => r.error);
  if (failed) {
    console.error("[pendingUpgrades] reorder error");
    return false;
  }
  return true;
}

/** Delete a pending upgrade by id. */
export async function deletePendingUpgrade(id: string): Promise<boolean> {
  const { error } = await supabase
    .from("pending_upgrades")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[pendingUpgrades] delete error:", error.message);
    return false;
  }
  return true;
}

// ── Display helpers ───────────────────────────────────────────────────────────

export const COMPONENT_TYPE_META: Record<UpgradeComponentType, { label: string; icon: string }> = {
  battery:  { label: "Battery",       icon: "ri-battery-2-charge-line" },
  inverter: { label: "Inverter",      icon: "ri-flashlight-line" },
  panels:   { label: "Solar Panels",  icon: "ri-sun-line" },
  mppt:     { label: "MPPT",          icon: "ri-settings-3-line" },
  dcdc:     { label: "DC-DC Charger", icon: "ri-refresh-line" },
};

export const STATUS_META: Record<UpgradeStatus, { label: string; color: string; bg: string; border: string }> = {
  planned:   { label: "Planned",   color: "#f97316", bg: "rgba(249,115,22,0.1)",  border: "rgba(249,115,22,0.25)" },
  ordered:   { label: "Ordered",   color: "#38bdf8", bg: "rgba(56,189,248,0.1)",  border: "rgba(56,189,248,0.25)" },
  installed: { label: "Installed", color: "#22c55e", bg: "rgba(34,197,94,0.1)",   border: "rgba(34,197,94,0.25)" },
};
