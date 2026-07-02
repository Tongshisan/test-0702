// gtdItems.ts — Unified Cloud + LocalStorage (v2 — status model)
import { supabase } from "@/lib/supabase";
import { safeJsonParse } from "@/lib/storageSchemas";
import { GTDInboxLocalSchema, NextActionsSchema } from "@/lib/storageSchemas";

export type CaptureType = "task" | "idea" | "question" | "part" | "note" | "decision";
export type ProcessDest = "project" | "journal" | "watt" | "shopping" | "community" | "maintenance" | "waiting" | "someday" | "dismiss";
export type GTDStatus = "inbox" | "waiting" | "someday" | "completed" | "discarded";

export interface GTDAttachment {
  type: "journal" | "project" | "maintenance" | "shopping" | "community" | "watt";
  id: string;
  label: string;
  rigId?: string;
  url?: string;
}

export interface GTDItem {
  id: string;
  item_type: "inbox" | "next_action" | "waiting" | "someday";
  text: string;
  capture_type?: CaptureType;
  /** @deprecated — use status instead. Kept for backward compat. */
  processed?: boolean;
  /** @deprecated — use status instead. Kept for backward compat. */
  dest?: ProcessDest;
  /** New status model: inbox | waiting | someday | completed | discarded */
  status: GTDStatus;
  system_id?: string;
  linked_to?: GTDAttachment;
  defer_until?: string;
  due_date?: string;
  context?: string;
  project_id?: string;
  created_at: string;
  updated_at?: string;
}

const INBOX_LOCAL_KEY = "offgrid_gtd_inbox";
const NEXT_ACTIONS_LOCAL_KEY = "offgrid_next_actions";

function legacyToGTDItem(raw: Record<string, unknown>, itemType: GTDItem["item_type"]): GTDItem {
  const processed = !!(raw.processed as boolean);
  const dest = raw.dest as ProcessDest | undefined;
  const status = (raw.status as GTDStatus) || mapLegacyStatus(processed, dest);

  return {
    id: (raw.id as string) || `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    item_type: itemType,
    text: (raw.text as string) || "",
    capture_type: (raw.type as CaptureType) || (raw.capture_type as CaptureType) || "task",
    processed,
    dest,
    status,
    system_id: (raw.system_id as string) || (raw.systemId as string) || undefined,
    linked_to: (raw.linked_to as GTDAttachment) || (raw.linkedTo as GTDAttachment) || undefined,
    defer_until: (raw.deferUntil as string) || (raw.defer_until as string) || undefined,
    due_date: (raw.dueDate as string) || (raw.due_date as string) || undefined,
    context: (raw.context as string) || undefined,
    project_id: (raw.projectId as string) || (raw.project_id as string) || undefined,
    created_at: (raw.created_at as string) || new Date().toISOString(),
  };
}

function mapLegacyStatus(processed: boolean, dest?: ProcessDest): GTDStatus {
  if (processed) {
    if (dest === "dismiss") return "discarded";
    return "completed";
  }
  if (dest === "waiting") return "waiting";
  if (dest === "someday") return "someday";
  return "inbox";
}

export async function loadInboxFromCloud(userId: string): Promise<GTDItem[]> {
  try {
    const { data, error } = await supabase
      .from("gtd_items")
      .select("*")
      .eq("user_id", userId)
      .eq("item_type", "inbox")
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((r) => ({
      id: r.id as string,
      item_type: r.item_type as GTDItem["item_type"],
      text: r.text as string,
      capture_type: r.capture_type as CaptureType,
      processed: r.processed as boolean,
      dest: r.dest as ProcessDest,
      status: (r.status as GTDStatus) || mapLegacyStatus(r.processed as boolean, r.dest as ProcessDest | undefined),
      system_id: r.system_id as string | undefined,
      linked_to: (r.linked_to as GTDAttachment | undefined) ?? undefined,
      defer_until: r.defer_until ? new Date(r.defer_until as string).toISOString() : undefined,
      due_date: r.due_date ? new Date(r.due_date as string).toISOString().split("T")[0] : undefined,
      context: r.context as string,
      project_id: r.project_id as string,
      created_at: r.created_at as string,
      updated_at: r.updated_at as string,
    }));
  } catch { return []; }
}

export async function loadNextActionsFromCloud(userId: string): Promise<Record<string, string>> {
  try {
    const { data, error } = await supabase
      .from("gtd_items")
      .select("project_id, text")
      .eq("user_id", userId)
      .eq("item_type", "next_action")
      .neq("status", "discarded");
    if (error || !data) return {};
    const map: Record<string, string> = {};
    data.forEach((r) => {
      const pid = r.project_id as string;
      if (pid) map[pid] = r.text as string;
    });
    return map;
  } catch { return {}; }
}

export async function saveGTDItemToCloud(userId: string, item: GTDItem): Promise<void> {
  try {
    await supabase.from("gtd_items").upsert({
      id: item.id.startsWith("local_") ? undefined : item.id,
      user_id: userId,
      item_type: item.item_type,
      text: item.text,
      capture_type: item.capture_type,
      processed: item.processed ?? false,
      dest: item.dest ?? null,
      status: item.status,
      system_id: item.system_id ?? null,
      linked_to: item.linked_to ?? null,
      defer_until: item.defer_until ?? null,
      due_date: item.due_date ?? null,
      context: item.context ?? null,
      project_id: item.project_id ?? null,
    }, { onConflict: "id" });
  } catch { /* ignore */ }
}

export async function deleteGTDItemFromCloud(userId: string, id: string): Promise<void> {
  try {
    await supabase.from("gtd_items").delete().eq("id", id).eq("user_id", userId);
  } catch { /* ignore */ }
}

export async function loadInbox(userId: string | null): Promise<GTDItem[]> {
  let cloudItems: GTDItem[] = [];
  if (userId) {
    cloudItems = await loadInboxFromCloud(userId);
  }
  const local = safeJsonParse(localStorage.getItem(INBOX_LOCAL_KEY), GTDInboxLocalSchema, []);
  const localItems = local.map((r) => legacyToGTDItem(r, "inbox"));
  const cloudIds = new Set(cloudItems.map((c) => c.id));
  const merged = [...cloudItems, ...localItems.filter((l) => !cloudIds.has(l.id))];
  return merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function saveInbox(userId: string | null, items: GTDItem[]): Promise<void> {
  try { localStorage.setItem(INBOX_LOCAL_KEY, JSON.stringify(items)); } catch { /* ignore */ }
  if (userId) {
    await Promise.allSettled(items.map((item) => saveGTDItemToCloud(userId, item)));
  }
}

export async function loadNextActions(userId: string | null): Promise<Record<string, string>> {
  let cloudMap: Record<string, string> = {};
  if (userId) {
    cloudMap = await loadNextActionsFromCloud(userId);
  }
  const local = safeJsonParse(localStorage.getItem(NEXT_ACTIONS_LOCAL_KEY), NextActionsSchema, {});
  return { ...local, ...cloudMap };
}

export async function saveNextActions(userId: string | null, map: Record<string, string>): Promise<void> {
  try { localStorage.setItem(NEXT_ACTIONS_LOCAL_KEY, JSON.stringify(map)); } catch { /* ignore */ }
  if (userId) {
    for (const [projectId, text] of Object.entries(map)) {
      if (!text.trim()) {
        const { data } = await supabase
          .from("gtd_items")
          .select("id")
          .eq("user_id", userId)
          .eq("item_type", "next_action")
          .eq("project_id", projectId)
          .maybeSingle();
        if (data?.id) {
          await deleteGTDItemFromCloud(userId, data.id as string);
        }
        continue;
      }
      const item: GTDItem = {
        id: `na_${userId.slice(0, 8)}_${projectId}`,
        item_type: "next_action",
        text,
        status: "inbox",
        project_id: projectId,
        created_at: new Date().toISOString(),
      };
      await saveGTDItemToCloud(userId, item);
    }
  }
}

/** Load items linked to a specific rig's maintenance */
export async function loadMaintenanceTasks(userId: string, systemId: string): Promise<GTDItem[]> {
  try {
    const { data, error } = await supabase
      .from("gtd_items")
      .select("*")
      .eq("user_id", userId)
      .eq("item_type", "inbox")
      .eq("system_id", systemId)
      .eq("dest", "maintenance")
      .neq("status", "discarded")
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((r) => ({
      id: r.id as string,
      item_type: r.item_type as GTDItem["item_type"],
      text: r.text as string,
      capture_type: r.capture_type as CaptureType,
      processed: r.processed as boolean,
      dest: r.dest as ProcessDest,
      status: (r.status as GTDStatus) || mapLegacyStatus(r.processed as boolean, r.dest as ProcessDest | undefined),
      system_id: r.system_id as string | undefined,
      linked_to: (r.linked_to as GTDAttachment | undefined) ?? undefined,
      created_at: r.created_at as string,
    }));
  } catch { return []; }
}

/** Load shopping list items for a rig */
export async function loadShoppingItems(userId: string, systemId?: string): Promise<GTDItem[]> {
  try {
    let query = supabase
      .from("gtd_items")
      .select("*")
      .eq("user_id", userId)
      .eq("item_type", "inbox")
      .eq("dest", "shopping")
      .neq("status", "discarded")
      .order("created_at", { ascending: false });

    if (systemId) {
      query = query.eq("system_id", systemId);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map((r) => ({
      id: r.id as string,
      item_type: r.item_type as GTDItem["item_type"],
      text: r.text as string,
      capture_type: r.capture_type as CaptureType,
      processed: r.processed as boolean,
      dest: r.dest as ProcessDest,
      status: (r.status as GTDStatus) || mapLegacyStatus(r.processed as boolean, r.dest as ProcessDest | undefined),
      system_id: r.system_id as string | undefined,
      linked_to: (r.linked_to as GTDAttachment | undefined) ?? undefined,
      created_at: r.created_at as string,
    }));
  } catch { return []; }
}

export async function mergeLocalGTDToCloud(userId: string): Promise<void> {
  const inbox = await loadInbox(null);
  for (const item of inbox) {
    await saveGTDItemToCloud(userId, item);
  }
  const nextActions = await loadNextActions(null);
  await saveNextActions(userId, nextActions);
}

/** Bulk update status for multiple items */
export async function bulkUpdateStatus(userId: string | null, itemIds: string[], status: GTDStatus): Promise<void> {
  if (userId) {
    await Promise.allSettled(
      itemIds.map((id) =>
        supabase.from("gtd_items").update({ status, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId)
      )
    );
  }
}

/** Bulk delete items */
export async function bulkDelete(userId: string | null, itemIds: string[]): Promise<void> {
  if (userId) {
    await Promise.allSettled(
      itemIds.map((id) =>
        supabase.from("gtd_items").delete().eq("id", id).eq("user_id", userId)
      )
    );
  }
}