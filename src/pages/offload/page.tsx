import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { usePageHelp } from "@/contexts/PageHelpContext";
import { HelpButton } from "@/components/feature/PageHelpDrawer";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";
import {
  loadInbox,
  saveInbox,
  deleteGTDItemFromCloud,
  bulkUpdateStatus,
  bulkDelete,
  type GTDItem,
  type CaptureType,
  type ProcessDest,
  type GTDStatus,
  type GTDAttachment,
} from "@/lib/gtdItems";
import { broadcastOffloadCountUpdate } from "@/hooks/useOffloadCount";

type PageView = "inbox" | "tasks" | "waiting" | "someday" | "completed";
type SortKey = "newest" | "oldest" | "type" | "rig" | "alpha" | "due";

const TYPE_META: Record<CaptureType, { icon: string; color: string; label: string }> = {
  task:     { icon: "ri-checkbox-circle-line", color: "var(--color-success)",  label: "Task" },
  idea:     { icon: "ri-lightbulb-line",       color: "var(--color-warning)",  label: "Idea" },
  question: { icon: "ri-question-line",         color: "#0891b2",  label: "Question" },
  part:     { icon: "ri-shopping-cart-line",    color: "#8b5cf6",  label: "Part to buy" },
  note:     { icon: "ri-sticky-note-line",      color: "#e8a020",  label: "Note" },
  decision: { icon: "ri-scales-3-line",         color: "var(--color-danger)",  label: "Decision" },
};

const DEST_META: Record<ProcessDest, { icon: string; label: string; color: string }> = {
  project:     { icon: "ri-kanban-view-2",        label: "Add to Project",       color: "var(--color-success)" },
  journal:     { icon: "ri-book-open-line",        label: "Save to Journal",      color: "#8b5cf6" },
  watt:        { icon: "ri-robot-line",            label: "Ask Watt",             color: "#1a5c3a" },
  shopping:    { icon: "ri-shopping-cart-line",    label: "Shopping List",        color: "var(--color-warning)" },
  community:   { icon: "ri-group-line",            label: "Post to Community",    color: "#0891b2" },
  maintenance: { icon: "ri-tools-line",            label: "Log to Maintenance",   color: "#6366f1" },
  waiting:     { icon: "ri-time-line",             label: "Waiting For",          color: "#e8a020" },
  someday:     { icon: "ri-archive-line",          label: "Someday/Maybe",          color: "#a0a89e" },
  dismiss:     { icon: "ri-delete-bin-line",       label: "Discard",              color: "#c0c8be" },
};

const LINK_META: Record<string, { icon: string; color: string }> = {
  journal:     { icon: "ri-book-open-line",  color: "#8b5cf6" },
  project:     { icon: "ri-kanban-view-2",  color: "var(--color-success)" },
  maintenance: { icon: "ri-tools-line",     color: "#6366f1" },
  shopping:    { icon: "ri-shopping-cart-line", color: "var(--color-warning)" },
  community:   { icon: "ri-group-line",     color: "#0891b2" },
  watt:        { icon: "ri-robot-line",     color: "#1a5c3a" },
};

function getAgeDays(createdAt: string): number {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000);
}

function isOverdue(dueDate?: string): boolean {
  if (!dueDate) return false;
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

function daysUntilDue(dueDate?: string): number | null {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.ceil((due.getTime() - today.getTime()) / 86400000);
  return diff;
}

async function createMaintenanceReminder(
  userId: string,
  item: GTDItem,
  systemId?: string
): Promise<string | null> {
  try {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);

    const { data, error } = await supabase.from("maintenance_reminders").insert({
      user_id: userId,
      system_id: systemId ?? item.system_id ?? null,
      component_type: "general",
      component_label: item.text.slice(0, 80),
      reminder_type: "custom",
      due_date: dueDate.toISOString().split("T")[0],
      status: "pending",
      priority: "medium",
      message: item.text,
      action_path: systemId ? `/rigs/${systemId}?tab=maintenance` : "/rigs",
      action_label: "View in maintenance",
      created_at: new Date().toISOString(),
    }).select("id").single();

    if (error || !data) return null;
    return data.id as string;
  } catch {
    return null;
  }
}

export default function OffloadPage() {
  const { user } = useAuth();
  const { openWatt } = useWatt();
  const { allRigs } = useActiveRig();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { openDrawer } = usePageHelp();

  const initialView = (searchParams.get("view") as PageView) || "inbox";
  const isValidView = (v: string): v is PageView => ["inbox", "tasks", "waiting", "someday", "completed"].includes(v);
  const [view, setView] = useState<PageView>(isValidView(initialView) ? initialView : "inbox");
  const [items, setItems] = useState<GTDItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [activeTypeFilter, setActiveTypeFilter] = useState<CaptureType | null>(null);
  const [activeRigFilter, setActiveRigFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [showSortMenu, setShowSortMenu] = useState(false);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [wattProcessing, setWattProcessing] = useState(false);
  const [showDiscarded, setShowDiscarded] = useState(false);
  const [selectedDiscarded, setSelectedDiscarded] = useState<Set<string>>(new Set());

  // Due date editing
  const [editingDueDate, setEditingDueDate] = useState<string | null>(null);
  const [dueDateValue, setDueDateValue] = useState("");

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadInbox(user?.id ?? null);
      setItems(result);
    } catch { /* */ } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { loadItems(); }, [loadItems]);

  // Reload when capture modal files something
  useEffect(() => {
    const onCaptured = () => loadItems();
    window.addEventListener("offgrid:offload-count-updated", onCaptured);
    return () => window.removeEventListener("offgrid:offload-count-updated", onCaptured);
  }, [loadItems]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "offgrid_gtd_inbox") loadItems();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [loadItems]);

  const persistItems = useCallback(async (next: GTDItem[]) => {
    setItems(next);
    await saveInbox(user?.id ?? null, next);
    broadcastOffloadCountUpdate();
  }, [user?.id]);

  // Extract unique rigs from items
  const rigsInItems = useMemo(() => {
    const ids = new Set<string>();
    items.forEach((i) => { if (i.system_id) ids.add(i.system_id); });
    return allRigs.filter((r) => ids.has(r.id));
  }, [items, allRigs]);

  const handleProcess = useCallback(async (item: GTDItem, dest: ProcessDest) => {
    setSaving(item.id);
    try {
      let linkedTo: GTDAttachment | undefined;
      let newStatus: GTDStatus = item.status;
      let newDueDate: string | undefined = item.due_date;

      if (dest === "journal" && user) {
        const { data } = await supabase.from("build_journal_entries").insert({
          user_id: user.id,
          title: item.text.slice(0, 60),
          body: item.text,
          entry_type: item.capture_type || "note",
          system_id: item.system_id || null,
          created_at: new Date().toISOString(),
        }).select("id").maybeSingle();
        linkedTo = { type: "journal", id: data?.id || "", label: "Journal entry", url: "/journal" };
      } else if (dest === "watt") {
        openWatt({ prefill: item.text, autoSend: true });
        linkedTo = { type: "watt", id: "", label: "Asked Watt" };
      } else if (dest === "project") {
        linkedTo = { type: "project", id: "", label: "Added to project", url: "/project-hub" };
        navigate("/project-hub");
      } else if (dest === "community") {
        linkedTo = { type: "community", id: "", label: "Shared to community", url: "/community-hub?tab=qa" };
        navigate("/community-hub?tab=qa");
      } else if (dest === "shopping") {
        linkedTo = { type: "shopping", id: "", label: "Shopping list", rigId: item.system_id };
      } else if (dest === "maintenance" && user) {
        const reminderId = await createMaintenanceReminder(user.id, item, item.system_id);
        linkedTo = {
          type: "maintenance",
          id: reminderId ?? "",
          label: "Logged to maintenance",
          rigId: item.system_id,
          url: item.system_id ? `/rigs/${item.system_id}?tab=maintenance` : "/rigs",
        };
      } else if (dest === "waiting") {
        newStatus = "waiting";
      } else if (dest === "someday") {
        newStatus = "someday";
      } else if (dest === "dismiss") {
        newStatus = "discarded";
      }

      const updated = items.map((i) =>
        i.id === item.id
          ? { ...i, dest, status: newStatus, linked_to: linkedTo || i.linked_to, due_date: newDueDate, updated_at: new Date().toISOString() }
          : i
      );
      await persistItems(updated);
      setExpandedId(null);
    } catch { /* */ } finally {
      setSaving(null);
    }
  }, [items, user, openWatt, navigate, persistItems]);

  const handleToggleComplete = useCallback(async (item: GTDItem) => {
    const newStatus: GTDStatus = item.status === "completed" ? "inbox" : "completed";
    const updated = items.map((i) =>
      i.id === item.id ? { ...i, status: newStatus, updated_at: new Date().toISOString() } : i
    );
    await persistItems(updated);
    if (user?.id) await bulkUpdateStatus(user.id, [item.id], newStatus);
  }, [items, user?.id, persistItems]);

  const handleDelete = useCallback(async (id: string) => {
    const updated = items.filter((i) => i.id !== id);
    await persistItems(updated);
    if (user?.id) await deleteGTDItemFromCloud(user.id, id).catch(() => {});
  }, [items, user?.id, persistItems]);

  const handleSetDueDate = useCallback(async (item: GTDItem, date: string) => {
    const updated = items.map((i) =>
      i.id === item.id ? { ...i, due_date: date, updated_at: new Date().toISOString() } : i
    );
    await persistItems(updated);
    if (user?.id) {
      await supabase.from("gtd_items").update({ due_date: date, updated_at: new Date().toISOString() }).eq("id", item.id).eq("user_id", user.id);
    }
    setEditingDueDate(null);
    setDueDateValue("");
  }, [items, user?.id, persistItems]);

  const handleClearDueDate = useCallback(async (item: GTDItem) => {
    const updated = items.map((i) =>
      i.id === item.id ? { ...i, due_date: undefined, updated_at: new Date().toISOString() } : i
    );
    await persistItems(updated);
    if (user?.id) {
      await supabase.from("gtd_items").update({ due_date: null, updated_at: new Date().toISOString() }).eq("id", item.id).eq("user_id", user.id);
    }
  }, [items, user?.id, persistItems]);

  const toggleSelectDiscarded = (id: string) => {
    setSelectedDiscarded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleRestoreDiscarded = async () => {
    const ids = [...selectedDiscarded];
    if (ids.length === 0) return;
    const updated = items.map((i) =>
      ids.includes(i.id)
        ? { ...i, status: "inbox" as GTDStatus, updated_at: new Date().toISOString() }
        : i
    );
    await persistItems(updated);
    if (user?.id) await bulkUpdateStatus(user.id, ids, "inbox");
    setSelectedDiscarded(new Set());
  };

  const handleClearDiscarded = async () => {
    const ids = [...selectedDiscarded];
    if (ids.length === 0) return;
    const updated = items.filter((i) => !ids.includes(i.id));
    await persistItems(updated);
    if (user?.id) await bulkDelete(user.id, ids);
    setSelectedDiscarded(new Set());
  };

  const handleClearAllDiscarded = async () => {
    const discardedIds = items.filter((i) => i.status === "discarded").map((i) => i.id);
    if (discardedIds.length === 0) return;
    const updated = items.filter((i) => i.status !== "discarded");
    await persistItems(updated);
    if (user?.id) await bulkDelete(user.id, discardedIds);
  };

  const handleProcessWithWatt = useCallback(() => {
    const pendingItems = items.filter((i) => i.status === "inbox" && !i.due_date);
    if (pendingItems.length === 0) return;
    setWattProcessing(true);
    const itemList = pendingItems
      .slice(0, 10)
      .map((i, idx) => `${idx + 1}. "${i.text}" (${i.capture_type || "task"})`)
      .join("\n");
    const prefill = `I have ${pendingItems.length} item${pendingItems.length !== 1 ? "s" : ""} in my Offload inbox that need processing. Can you walk me through each one and help me decide where they go?\n\nMy inbox:\n${itemList}\n\nLet's start with the first one.`;
    openWatt({ prefill, page: "offload", autoSend: true });
    setTimeout(() => setWattProcessing(false), 500);
  }, [items, openWatt]);

  // ── Sort helper ──────────────────────────────────────────────────────────────
  const sortItems = useCallback((list: GTDItem[]): GTDItem[] => {
    const copy = [...list];
    switch (sortKey) {
      case "newest": return copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      case "oldest": return copy.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      case "type": return copy.sort((a, b) => (a.capture_type ?? "task").localeCompare(b.capture_type ?? "task"));
      case "rig": return copy.sort((a, b) => (a.system_id ?? "").localeCompare(b.system_id ?? ""));
      case "alpha": return copy.sort((a, b) => a.text.localeCompare(b.text));
      case "due": return copy.sort((a, b) => {
        const aDue = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const bDue = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return aDue - bDue;
      });
      default: return copy;
    }
  }, [sortKey]);

  // ── Filtering & view ─────────────────────────────────────────────────────────
  const visibleItems = items.filter((i) => i.status !== "discarded" && i.item_type === "inbox");
  const inboxItems = visibleItems.filter((i) => i.status === "inbox" && !i.due_date);
  const taskItems = visibleItems.filter((i) => i.due_date && i.status !== "completed");
  const waitingItems = visibleItems.filter((i) => i.status === "waiting" && !i.due_date);
  const somedayItems = visibleItems.filter((i) => i.status === "someday");
  const completedItems = visibleItems.filter((i) => i.status === "completed");
  const discardedItems = items.filter((i) => i.status === "discarded");

  const applyFilters = useCallback((list: GTDItem[]): GTDItem[] => {
    let filtered = list;
    if (activeTypeFilter) filtered = filtered.filter((i) => (i.capture_type || "task") === activeTypeFilter);
    if (activeRigFilter) filtered = filtered.filter((i) => i.system_id === activeRigFilter);
    return sortItems(filtered);
  }, [activeTypeFilter, activeRigFilter, sortItems]);

  let displayedItems: GTDItem[] = [];
  if (view === "inbox") displayedItems = applyFilters(inboxItems);
  else if (view === "tasks") displayedItems = applyFilters(taskItems);
  else if (view === "waiting") displayedItems = applyFilters(waitingItems);
  else if (view === "someday") displayedItems = applyFilters(somedayItems);
  else displayedItems = applyFilters(completedItems);

  const pageColor = "var(--color-learn)";

  const SORT_LABELS: Record<SortKey, string> = {
    newest: "Newest first",
    oldest: "Oldest first",
    type: "By type",
    rig: "By rig",
    alpha: "A–Z",
    due: "Due soonest",
  };

  const renderItem = (item: GTDItem, showCheckbox = true) => {
    const meta = TYPE_META[item.capture_type || "task"];
    const isExpanded = expandedId === item.id;
    const age = getAgeDays(item.created_at);
    const isCompleted = item.status === "completed";
    const isDiscarded = item.status === "discarded";
    const rig = item.system_id ? allRigs.find((r) => r.id === item.system_id) : null;
    const linkMeta = item.linked_to ? LINK_META[item.linked_to.type] : null;
    const isSavingThis = saving === item.id;
    const overdue = isOverdue(item.due_date);
    const dueIn = daysUntilDue(item.due_date);

    return (
      <div
        key={item.id}
        className="rounded-2xl border overflow-hidden transition-all"
        style={{
          borderColor: isExpanded ? `${meta.color}40` : "var(--color-border)",
          background: isDiscarded ? "var(--color-surface-alt)" : "var(--color-card)",
          opacity: isDiscarded ? 0.55 : 1,
        }}
      >
        <div className="flex items-start gap-3 p-3.5">
          {/* Checkbox */}
          {showCheckbox && !isDiscarded && (
            <button
              onClick={() => handleToggleComplete(item)}
              className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 border-2 cursor-pointer transition-all"
              style={{
                borderColor: isCompleted ? "var(--color-success)" : "var(--color-border)",
                background: isCompleted ? "var(--color-success)" : "transparent",
              }}
            >
              {isCompleted && <i className="ri-check-line text-[10px] text-white" />}
            </button>
          )}

          {isDiscarded && (
            <button
              onClick={() => toggleSelectDiscarded(item.id)}
              className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 border-2 cursor-pointer transition-all"
              style={{
                borderColor: selectedDiscarded.has(item.id) ? "var(--color-learn)" : "var(--color-border)",
                background: selectedDiscarded.has(item.id) ? "var(--color-learn)" : "transparent",
              }}
            >
              {selectedDiscarded.has(item.id) && <i className="ri-check-line text-[10px] text-white" />}
            </button>
          )}

          <button
            onClick={() => setExpandedId(isExpanded ? null : item.id)}
            className="flex-1 min-w-0 text-left cursor-pointer flex items-start gap-3"
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${meta.color}12` }}>
              <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-sm font-semibold leading-snug"
                style={{ color: "var(--color-ink)", textDecoration: isCompleted ? "line-through" : "none" }}
              >
                {item.text}
              </p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {/* Type badge */}
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color }}>
                  {meta.label}
                </span>
                {/* Due date / overdue badge */}
                {item.due_date && !isCompleted && (
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1"
                    style={{
                      background: overdue ? "var(--color-danger)" : "var(--color-warning)",
                      color: "#fff",
                    }}
                  >
                    <i className={`${overdue ? "ri-alarm-warning-line" : "ri-calendar-line"} text-[8px]`} />
                    {overdue ? `Overdue ${Math.abs(dueIn ?? 0)}d` : dueIn === 0 ? "Due today" : dueIn === 1 ? "Due tomorrow" : `Due in ${dueIn}d`}
                  </span>
                )}
                {/* Age warning */}
                {age >= 3 && !item.due_date && (
                  <span className="text-[9px] font-bold" style={{ color: age >= 7 ? "var(--color-danger)" : "var(--color-warning)" }}>{age}d</span>
                )}
                {/* Destination badge */}
                {item.dest && !isDiscarded && item.status !== "completed" && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${DEST_META[item.dest].color}10`, color: DEST_META[item.dest].color }}>
                    {DEST_META[item.dest].label}
                  </span>
                )}
                {/* Linked badge */}
                {item.linked_to && linkMeta && (
                  <a
                    href={item.linked_to.url || "#"}
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1 cursor-pointer no-underline"
                    style={{ background: `${linkMeta.color}10`, color: linkMeta.color }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <i className={`${linkMeta.icon} text-[8px]`} />
                    {item.linked_to.label}
                  </a>
                )}
                {/* Rig chip */}
                {rig && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveRigFilter(activeRigFilter === rig.id ? null : rig.id);
                    }}
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1 cursor-pointer transition-all whitespace-nowrap"
                    style={{
                      background: activeRigFilter === rig.id ? "var(--color-build)" : "var(--color-surface-alt)",
                      color: activeRigFilter === rig.id ? "#fff" : "var(--color-ink-muted)",
                      border: `1px solid ${activeRigFilter === rig.id ? "var(--color-build)" : "var(--color-border)"}`,
                    }}
                    title={`Filter by ${rig.name}`}
                  >
                    <i className="ri-truck-line text-[8px]" />
                    {rig.name?.slice(0, 15)}
                  </button>
                )}
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {new Date(item.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                </span>
              </div>
            </div>
            <i
              className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0 mt-1`}
              style={{ color: "var(--color-ink-faint)" }}
            />
          </button>

          {isDiscarded && (
            <button
              onClick={() => handleDelete(item.id)}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0 mt-0.5"
              style={{ color: "var(--color-ink-faint)" }}
              title="Delete permanently"
            >
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>

        {/* Expanded actions */}
        {isExpanded && !isDiscarded && (
          <div className="px-3.5 pb-3.5 border-t" style={{ borderColor: "var(--color-border)" }}>
            {/* Due date row */}
            <div className="flex items-center gap-2 mt-3 mb-2">
              {editingDueDate === item.id ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="date"
                    value={dueDateValue}
                    onChange={(e) => setDueDateValue(e.target.value)}
                    className="px-2 py-1 rounded-lg text-[11px] border focus:outline-none"
                    style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                  />
                  <button
                    onClick={() => dueDateValue && handleSetDueDate(item, dueDateValue)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-success)", color: "#fff" }}
                  >
                    Save
                  </button>
                  <button
                    onClick={() => { setEditingDueDate(null); setDueDateValue(""); }}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-1">
                  {item.due_date ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold flex items-center gap-1" style={{ color: overdue ? "var(--color-danger)" : "var(--color-ink-muted)" }}>
                        <i className="ri-calendar-line text-[10px]" />
                        Due {new Date(item.due_date).toLocaleDateString("en", { day: "numeric", month: "short" })}
                      </span>
                      <button
                        onClick={() => { setEditingDueDate(item.id); setDueDateValue(item.due_date || ""); }}
                        className="text-[9px] font-bold cursor-pointer"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        Change
                      </button>
                      <button
                        onClick={() => handleClearDueDate(item)}
                        className="text-[9px] font-bold cursor-pointer"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        Clear
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setEditingDueDate(item.id); setDueDateValue(""); }}
                      className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ color: pageColor }}
                    >
                      <i className="ri-calendar-todo-line text-[10px]" />
                      Make it a task — set due date
                    </button>
                  )}
                </div>
              )}

              <button
                onClick={() => {
                  openWatt({ prefill: `Help me decide what to do with this: "${item.text}"`, page: "offload", autoSend: true });
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: `color-mix(in srgb, ${pageColor} 8%, transparent)`,
                  color: pageColor,
                  border: `1px solid color-mix(in srgb, ${pageColor} 20%, transparent)`,
                }}
              >
                <i className="ri-robot-line text-[9px]" />
                Ask Watt
              </button>
            </div>

            {/* Destination grid */}
            <p className="text-[10px] font-black uppercase tracking-widest mb-2 mt-3" style={{ color: "var(--color-ink-faint)" }}>
              Where does this go?
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {(Object.entries(DEST_META) as [ProcessDest, typeof DEST_META[ProcessDest]][]).map(([dest, dm]) => (
                <button
                  key={dest}
                  onClick={() => handleProcess(item, dest)}
                  disabled={isSavingThis}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap disabled:opacity-50"
                  style={{ background: `${dm.color}08`, color: dm.color, border: `1px solid ${dm.color}20` }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = `${dm.color}18`; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = `${dm.color}08`; }}
                >
                  {isSavingThis ? (
                    <div className="w-3 h-3 border border-current/30 border-t-current rounded-full animate-spin" />
                  ) : (
                    <i className={`${dm.icon} text-[10px]`} />
                  )}
                  {dm.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => handleDelete(item.id)}
              className="mt-2 text-[10px] font-bold cursor-pointer"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-delete-bin-line mr-1" />Remove
            </button>
          </div>
        )}
      </div>
    );
  };

  const tabRows = [
    { id: "inbox" as PageView, label: "Inbox", icon: "ri-inbox-line", count: applyFilters(inboxItems).length },
    { id: "tasks" as PageView, label: "Tasks", icon: "ri-task-line", count: applyFilters(taskItems).length },
    { id: "waiting" as PageView, label: "Waiting", icon: "ri-time-line", count: applyFilters(waitingItems).length },
    { id: "someday" as PageView, label: "Someday", icon: "ri-archive-line", count: applyFilters(somedayItems).length },
    { id: "completed" as PageView, label: "Done", icon: "ri-check-double-line", count: applyFilters(completedItems).length },
  ];

  const hasActiveFilters = !!(activeTypeFilter || activeRigFilter);

  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface)" }}>
      {/* Page Header */}
      <div className="border-b" style={{ borderColor: "var(--color-border)" }}>
        <div className="max-w-4xl mx-auto px-4 md:px-6 py-5">
          <div className="flex items-start justify-between gap-4 flex-wrap md:flex-nowrap">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-1"
                style={{ background: `color-mix(in srgb, ${pageColor} 12%, transparent)` }}
              >
                <i className="ri-brain-line text-lg" style={{ color: pageColor }} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>Offload</h1>
                  {inboxItems.length > 0 && (
                    <span
                      className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
                      style={{ background: `color-mix(in srgb, ${pageColor} 12%, transparent)`, color: pageColor }}
                    >
                      {inboxItems.length} in inbox
                    </span>
                  )}
                  {taskItems.filter((i) => isOverdue(i.due_date)).length > 0 && (
                    <span
                      className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
                      style={{ background: "var(--color-danger)", color: "#fff" }}
                    >
                      {taskItems.filter((i) => isOverdue(i.due_date)).length} overdue
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                  Your review hub — capture, process, and complete without losing track.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 mt-1">
              {inboxItems.length > 0 && (
                <button
                  onClick={handleProcessWithWatt}
                  disabled={wattProcessing}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
                  style={{
                    background: `color-mix(in srgb, ${pageColor} 8%, transparent)`,
                    color: pageColor,
                    border: `1px solid color-mix(in srgb, ${pageColor} 20%, transparent)`,
                  }}
                >
                  <i className="ri-robot-line text-xs" />
                  Process with Watt
                </button>
              )}
              <button
                onClick={() => window.dispatchEvent(new CustomEvent("offgrid:open-offload-inbox"))}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ background: pageColor, color: "#fff" }}
              >
                <i className="ri-add-line text-xs" />
                Capture
              </button>
              <HelpButton onClick={openDrawer} color={pageColor} />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-6 space-y-4">

        {/* Filter + Sort bar */}
        <div className="space-y-3">
          {/* Type filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
            <button
              onClick={() => setActiveTypeFilter(null)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all border flex-shrink-0"
              style={!activeTypeFilter
                ? { background: "var(--color-card)", borderColor: `${pageColor}40`, color: pageColor }
                : { background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }
              }
            >
              All types
            </button>
            {(Object.entries(TYPE_META) as [CaptureType, typeof TYPE_META[CaptureType]][]).map(([key, meta]) => {
              const count = visibleItems.filter((i) => (i.capture_type || "task") === key).length;
              if (count === 0) return null;
              return (
                <button
                  key={key}
                  onClick={() => setActiveTypeFilter(activeTypeFilter === key ? null : key)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all border flex-shrink-0"
                  style={activeTypeFilter === key
                    ? { background: `${meta.color}15`, borderColor: `${meta.color}40`, color: meta.color }
                    : { background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }
                  }
                >
                  <i className={`${meta.icon} text-[9px]`} />
                  {meta.label}
                  <span className="text-[9px] opacity-70">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Rig filter chips + Sort */}
          <div className="flex items-center gap-2 justify-between flex-wrap">
            {rigsInItems.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
                <span className="text-[10px] font-black uppercase tracking-widest flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Rig:</span>
                <button
                  onClick={() => setActiveRigFilter(null)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all border flex-shrink-0"
                  style={!activeRigFilter
                    ? { background: "var(--color-build)", borderColor: "var(--color-build)", color: "#fff" }
                    : { background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }
                  }
                >
                  All
                </button>
                {rigsInItems.map((rig) => (
                  <button
                    key={rig.id}
                    onClick={() => setActiveRigFilter(activeRigFilter === rig.id ? null : rig.id)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all border flex-shrink-0"
                    style={activeRigFilter === rig.id
                      ? { background: "var(--color-build)", borderColor: "var(--color-build)", color: "#fff" }
                      : { background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }
                    }
                  >
                    <i className="ri-truck-line text-[8px]" />
                    {rig.name?.slice(0, 20)}
                  </button>
                ))}
              </div>
            )}
            <div className="relative flex-shrink-0 ml-auto">
              <button
                onClick={() => setShowSortMenu((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all border"
                style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-sort-asc text-xs" />
                {SORT_LABELS[sortKey]}
                <i className="ri-arrow-down-s-line text-xs" />
              </button>
              {showSortMenu && (
                <div
                  className="absolute right-0 top-full mt-1 rounded-xl overflow-hidden z-30 w-40"
                  style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
                >
                  {(Object.entries(SORT_LABELS) as [SortKey, string][]).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => { setSortKey(key); setShowSortMenu(false); }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-left cursor-pointer transition-all text-[11px] font-bold whitespace-nowrap"
                      style={{
                        background: sortKey === key ? `color-mix(in srgb, ${pageColor} 8%, transparent)` : "transparent",
                        color: sortKey === key ? pageColor : "var(--color-ink-muted)",
                      }}
                    >
                      {sortKey === key && <i className="ri-check-line text-xs" style={{ color: pageColor }} />}
                      {sortKey !== key && <span className="w-4 h-4" />}
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Active filter summary */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2">
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Filtering by:</span>
              {activeTypeFilter && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                  style={{ background: `${TYPE_META[activeTypeFilter].color}12`, color: TYPE_META[activeTypeFilter].color }}
                >
                  {TYPE_META[activeTypeFilter].label}
                  <button onClick={() => setActiveTypeFilter(null)} className="cursor-pointer">
                    <i className="ri-close-line text-[8px]" />
                  </button>
                </span>
              )}
              {activeRigFilter && allRigs.find((r) => r.id === activeRigFilter) && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                  style={{ background: "var(--color-build)", color: "#fff" }}
                >
                  <i className="ri-truck-line text-[8px]" />
                  {allRigs.find((r) => r.id === activeRigFilter)?.name}
                  <button onClick={() => setActiveRigFilter(null)} className="cursor-pointer">
                    <i className="ri-close-line text-[8px]" />
                  </button>
                </span>
              )}
              <button
                onClick={() => { setActiveTypeFilter(null); setActiveRigFilter(null); }}
                className="text-[10px] font-bold cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 rounded-xl p-0.5" style={{ background: "var(--color-surface-alt)" }}>
          {tabRows.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setView(tab.id); setExpandedId(null); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap flex-1 justify-center"
              style={view === tab.id
                ? { background: "var(--color-card)", color: pageColor, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }
                : { background: "transparent", color: "var(--color-ink-muted)" }
              }
            >
              <i className={`${tab.icon} text-xs`} />
              {tab.label}
              <span
                className="w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black"
                style={{
                  background: tab.count > 0 ? `${pageColor}15` : "transparent",
                  color: tab.count > 0 ? pageColor : "var(--color-ink-faint)",
                }}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Item List */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${pageColor}20`, borderTopColor: pageColor }} />
          </div>
        ) : displayedItems.length === 0 ? (
          <FadeIn duration={200}>
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-alt)" }}>
                <i
                  className={`${view === "inbox" ? "ri-inbox-line" : view === "tasks" ? "ri-task-line" : view === "waiting" ? "ri-time-line" : view === "someday" ? "ri-archive-line" : "ri-check-double-line"} text-2xl`}
                  style={{ color: "var(--color-ink-faint)" }}
                />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                {hasActiveFilters ? "Nothing matches your filters"
                  : view === "inbox" ? "Inbox zero"
                  : view === "tasks" ? "No tasks"
                  : view === "waiting" ? "Nothing waiting"
                  : view === "someday" ? "Nothing here yet"
                  : "Nothing completed yet"}
              </p>
              <p className="text-xs max-w-xs" style={{ color: "var(--color-ink-muted)" }}>
                {hasActiveFilters ? "Try removing some filters"
                  : view === "inbox" ? "Press C or tap Capture to get something out of your head. Then process it here — do it, make it a task, or delete it."
                  : view === "tasks" ? "Set a due date on an inbox item to turn it into a task."
                  : view === "waiting" ? "Process an inbox item as 'Waiting For' to see it here."
                  : view === "someday" ? "Process an inbox item as 'Someday/Maybe' to park it here."
                  : "Check off items to see them here."}
              </p>
              {view === "inbox" && !hasActiveFilters && (
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent("offgrid:open-offload-inbox"))}
                  className="mt-3 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{
                    background: `color-mix(in srgb, ${pageColor} 10%, transparent)`,
                    color: pageColor,
                    border: `1px solid color-mix(in srgb, ${pageColor} 20%, transparent)`,
                  }}
                >
                  <i className="ri-add-line mr-1" />Capture something
                </button>
              )}
            </div>
          </FadeIn>
        ) : (
          <div className="flex flex-col gap-2">
            {displayedItems.map((item) => renderItem(item, true))}
          </div>
        )}

        {/* Discarded Section */}
        {discardedItems.length > 0 && (
          <div className="mt-6 pt-4 border-t" style={{ borderColor: "var(--color-border)" }}>
            <button
              onClick={() => { setShowDiscarded(!showDiscarded); setSelectedDiscarded(new Set()); }}
              className="flex items-center justify-between w-full text-left cursor-pointer mb-2"
            >
              <div className="flex items-center gap-2">
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
                  Discarded ({discardedItems.length})
                </p>
                <i className={`${showDiscarded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
              </div>
            </button>

            {showDiscarded && (
              <div className="space-y-2">
                {selectedDiscarded.size > 0 && (
                  <div className="flex items-center gap-2 p-2 rounded-xl" style={{ background: "var(--color-surface-alt)" }}>
                    <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{selectedDiscarded.size} selected</span>
                    <button
                      onClick={handleRestoreDiscarded}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}
                    >
                      <i className="ri-arrow-go-back-line mr-1" />Restore
                    </button>
                    <button
                      onClick={handleClearDiscarded}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}
                    >
                      <i className="ri-delete-bin-line mr-1" />Clear selected
                    </button>
                    <button onClick={handleClearAllDiscarded} className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                      Clear all
                    </button>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  {discardedItems.slice(0, 50).map((item) => renderItem(item, false))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Close sort menu on outside click */}
      {showSortMenu && (
        <div className="fixed inset-0 z-20" onClick={() => setShowSortMenu(false)} />
      )}
    </div>
  );
}