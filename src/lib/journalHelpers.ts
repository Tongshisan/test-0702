// ── Shared Journal Entry Types ─────────────────────────────────────────────────
// Used across RigJournalTab, AddJournalEntryModal, and trip-planner.

export interface EquipmentSnapshotItem {
  icon: string;
  label: string;
  detail: string;
  color: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  system_id: string;
  system_name: string | null;
  title: string;
  body: string | null;
  entry_type: string;
  photo_urls: string[];
  component_tag: string | null;
  cost_aud: number | null;
  entry_date: string;
  created_at: string;
  equipment_snapshot: EquipmentSnapshotItem[] | null;
  trip_id?: string | null;
}

export const ENTRY_TYPES = [
  { value: "note",        label: "Note",          icon: "ri-sticky-note-line",    color: "var(--color-warning)" },
  { value: "purchase",    label: "Purchase",       icon: "ri-shopping-cart-line",  color: "var(--color-success)" },
  { value: "install",     label: "Installation",   icon: "ri-tools-line",          color: "#38bdf8" },
  { value: "milestone",   label: "Milestone",      icon: "ri-flag-line",           color: "#eab308" },
  { value: "issue",       label: "Issue / Fix",    icon: "ri-error-warning-line",  color: "#f43f5e" },
  { value: "trip",        label: "Trips",         icon: "ri-road-map-line",       color: "#a78bfa" },
  { value: "repair",      label: "Repair",         icon: "ri-hammer-line",         color: "#fb923c" },
  { value: "maintenance", label: "Maintenance",    icon: "ri-settings-4-line",     color: "#94a3b8" },
];

// ── Journal Entry Templates ──────────────────────────────────────────────────

export interface JournalTemplate {
  key: string;
  label: string;
  icon: string;
  entry_type: string;
  title: string;
  body: string;
}

export const JOURNAL_TEMPLATES: JournalTemplate[] = [
  {
    key: "purchase",
    label: "New Purchase",
    icon: "ri-shopping-cart-line",
    entry_type: "purchase",
    title: "Purchased [Component Name]",
    body: "Bought from [Store Name] for $[Amount].\n\nSpecs:\n- Brand: [Brand]\n- Model: [Model]\n\n\u2192 Add to component inventory\n\u2192 Update total build cost",
  },
  {
    key: "install",
    label: "Installation",
    icon: "ri-tools-line",
    entry_type: "install",
    title: "Installed [Component]",
    body: "Installed in [Location]. Took about [Duration].\n\nWiring details:\n- Cable size: [mm\u00B2]\n- Fuse: [A]\n\nObservations:\n- ",
  },
  {
    key: "trip",
    label: "Trip Report",
    icon: "ri-road-map-line",
    entry_type: "trip",
    title: "[Trip Name] — [Summary]",
    body: "Location: [Place]\nDuration: [Days] nights\n\nEnergy used: [Ah] per day avg\nSOC each morning: [%]\n\nHighlights:\n- \n\nLessons:\n- ",
  },
  {
    key: "maintenance",
    label: "Maintenance",
    icon: "ri-settings-4-line",
    entry_type: "maintenance",
    title: "Maintenance: [Component]",
    body: "Checked [Component] as part of [Schedule].\n\nCondition: [Good / Fair / Needs attention]\n\nActions taken:\n- \n\n\u2192 Next check due: [Date]",
  },
  {
    key: "issue",
    label: "Issue Report",
    icon: "ri-error-warning-line",
    entry_type: "issue",
    title: "Issue: [Symptom]",
    body: "Noticed on [Date] during [Activity].\n\nSymptoms:\n- \n\nTroubleshooting steps taken:\n- \n\nResolution: [Fixed / Ongoing / Needs help]",
  },
  {
    key: "milestone",
    label: "Milestone",
    icon: "ri-flag-line",
    entry_type: "milestone",
    title: "Milestone: [Achievement]",
    body: "Reached on [Date].\n\nWhat was completed:\n- \n\nWhat\u2019s next:\n- ",
  },
];

// ── Auto Journal Entry Helpers ────────────────────────────────────────────────
//
// Programmatic journal entry creation — used when system events should
// automatically log themselves (e.g. component sent for repair, installed, etc.)
// without requiring the user to open the Add Entry modal.
//
// Writes directly to Supabase build_journal_entries.
// Silently no-ops if the user is not logged in (no Supabase session).

import { supabase } from "@/lib/supabase";

export type AutoEntryType =
  | "repair"      // component sent for repair
  | "install"     // component installed / returned from repair
  | "note"        // general system note
  | "maintenance";// maintenance event

export interface AutoJournalEntryParams {
  systemId: string;
  systemName: string;
  title: string;
  body?: string;
  entryType: AutoEntryType;
  componentTag?: string;
  entryDate?: string; // ISO date string — defaults to today
}

// ── Get current user ID ───────────────────────────────────────────────────────
import { DEV_FORCE_LOGIN, DEV_USER_ID } from "@/lib/devAuth";

async function getCurrentUserId(): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

// ── Core helper ───────────────────────────────────────────────────────────────
export async function createAutoJournalEntry(params: AutoJournalEntryParams): Promise<void> {
  const userId = await getCurrentUserId();
  if (!userId) return; // not logged in — silently skip

  const today = new Date().toISOString().split("T")[0];

  await supabase.from("build_journal_entries").insert({
    user_id: userId,
    system_id: params.systemId,
    system_name: params.systemName,
    title: params.title,
    body: params.body ?? null,
    entry_type: params.entryType,
    component_tag: params.componentTag ?? null,
    cost_aud: null,
    entry_date: params.entryDate ?? today,
  });
  // Intentionally not throwing on error — auto entries are best-effort
}

// ── Specific event helpers ────────────────────────────────────────────────────

export async function journalComponentSentForRepair(
  systemId: string,
  systemName: string,
  componentLabel: string,
  brand: string | null,
  model: string | null,
  notes: string | null,
): Promise<void> {
  const compName = [brand, model].filter(Boolean).join(" ") || componentLabel;
  await createAutoJournalEntry({
    systemId,
    systemName,
    title: `${compName} sent for repair`,
    body: notes
      ? `Component marked as in for repair.\n\nNotes: ${notes}`
      : `${componentLabel} removed from system and sent for repair. Health score calculations paused for this component until it returns.`,
    entryType: "repair",
    componentTag: componentLabel,
  });
}

export async function journalComponentReturnedFromRepair(
  systemId: string,
  systemName: string,
  componentLabel: string,
  brand: string | null,
  model: string | null,
): Promise<void> {
  const compName = [brand, model].filter(Boolean).join(" ") || componentLabel;
  await createAutoJournalEntry({
    systemId,
    systemName,
    title: `${compName} returned from repair`,
    body: `${componentLabel} reinstalled and marked as active. Health score calculations resumed.`,
    entryType: "install",
    componentTag: componentLabel,
  });
}

export async function journalComponentDecommissioned(
  systemId: string,
  systemName: string,
  componentLabel: string,
  brand: string | null,
  model: string | null,
): Promise<void> {
  const compName = [brand, model].filter(Boolean).join(" ") || componentLabel;
  await createAutoJournalEntry({
    systemId,
    systemName,
    title: `${compName} decommissioned`,
    body: `${componentLabel} permanently removed from system and marked as decommissioned.`,
    entryType: "maintenance",
    componentTag: componentLabel,
  });
}