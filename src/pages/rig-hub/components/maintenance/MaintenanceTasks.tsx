/**
 * MaintenanceTasks — Rig-specific todo list linked to the offload system
 *
 * Shows offload items processed as "maintenance" for this rig,
 * plus allows adding/editing/deleting maintenance-specific todos.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import { loadMaintenanceTasks, saveGTDItemToCloud, deleteGTDItemFromCloud, bulkUpdateStatus, type GTDItem } from "@/lib/gtdItems";

interface Props {
  systemId: string;
  systemName: string;
}

export default function MaintenanceTasks({ systemId, systemName }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<GTDItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTaskText, setNewTaskText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const loadTasks = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const items = await loadMaintenanceTasks(user.id, systemId);
      // Also load any items from localStorage
      const raw = localStorage.getItem("offgrid_gtd_inbox");
      if (raw) {
        const localItems: GTDItem[] = JSON.parse(raw);
        const localMaintenance = localItems.filter(
          (i) => i.dest === "maintenance" && i.system_id === systemId && i.status !== "discarded"
        );
        const cloudIds = new Set(items.map((i) => i.id));
        const merged = [...items, ...localMaintenance.filter((l) => !cloudIds.has(l.id))];
        setTasks(merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      } else {
        setTasks(items);
      }
    } catch { /* */ } finally {
      setLoading(false);
    }
  }, [user, systemId]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleAddTask = async () => {
    if (!newTaskText.trim() || !user) return;
    const item: GTDItem = {
      id: `mt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      item_type: "inbox",
      text: newTaskText.trim(),
      capture_type: "task",
      dest: "maintenance",
      status: "inbox",
      system_id: systemId,
      linked_to: { type: "maintenance", id: systemId, label: systemName || "Maintenance", rigId: systemId },
      created_at: new Date().toISOString(),
    };
    const updated = [item, ...tasks];
    setTasks(updated);
    setNewTaskText("");

    // Save to cloud + localStorage
    await saveGTDItemToCloud(user.id, item);
    try {
      const raw = localStorage.getItem("offgrid_gtd_inbox") ?? "[]";
      const inbox = JSON.parse(raw);
      localStorage.setItem("offgrid_gtd_inbox", JSON.stringify([item, ...inbox]));
    } catch { /* */ }
    showToast("Task added", "success");
  };

  const handleToggleComplete = async (item: GTDItem) => {
    const newStatus = item.status === "completed" ? "inbox" : "completed";
    const updated = tasks.map((t) =>
      t.id === item.id ? { ...t, status: newStatus, updated_at: new Date().toISOString() } : t
    );
    setTasks(updated);
    if (user) await bulkUpdateStatus(user.id, [item.id], newStatus);

    // Update localStorage
    try {
      const raw = localStorage.getItem("offgrid_gtd_inbox") ?? "[]";
      const inbox: GTDItem[] = JSON.parse(raw);
      const idx = inbox.findIndex((i) => i.id === item.id);
      if (idx >= 0) {
        inbox[idx] = { ...inbox[idx], status: newStatus };
        localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(inbox));
      }
    } catch { /* */ }
  };

  const handleDelete = async (id: string) => {
    const updated = tasks.filter((t) => t.id !== id);
    setTasks(updated);
    if (user) await deleteGTDItemFromCloud(user.id, id).catch(() => {});
    // Update localStorage
    try {
      const raw = localStorage.getItem("offgrid_gtd_inbox") ?? "[]";
      const inbox: GTDItem[] = JSON.parse(raw);
      localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(inbox.filter((i) => i.id !== id)));
    } catch { /* */ }
  };

  const handleStartEdit = (item: GTDItem) => {
    setEditingId(item.id);
    setEditingText(item.text);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editingText.trim() || !user) return;
    const updated = tasks.map((t) =>
      t.id === editingId ? { ...t, text: editingText.trim(), updated_at: new Date().toISOString() } : t
    );
    setTasks(updated);
    setEditingId(null);
    setEditingText("");

    const editedItem = updated.find((t) => t.id === editingId);
    if (editedItem) await saveGTDItemToCloud(user.id, editedItem);
    showToast("Task updated", "success");
  };

  const pendingTasks = tasks.filter((t) => t.status !== "completed");
  const completedTasks = tasks.filter((t) => t.status === "completed");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-extrabold mb-0.5" style={{ color: "var(--color-ink)" }}>Maintenance Tasks</p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Todo items for {systemName || "this rig"} — synced with your Offload inbox.
        </p>
      </div>

      {/* Add task bar */}
      <div className="flex gap-2">
        <input
          type="text"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleAddTask(); }}
          placeholder="Add a maintenance task..."
          maxLength={200}
          className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
        />
        <button
          onClick={handleAddTask}
          disabled={!newTaskText.trim()}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-add-line mr-1" />Add
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      ) : pendingTasks.length === 0 && completedTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-3" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)" }}>
            <i className="ri-tools-line text-xl" style={{ color: "var(--color-learn)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No maintenance tasks yet</p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Capture tasks from the Offload page and process them as "Log to Maintenance" — or add them directly here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Pending */}
          {pendingTasks.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
                To Do ({pendingTasks.length})
              </p>
              <div className="flex flex-col gap-2">
                {pendingTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 p-3 rounded-xl border transition-all"
                    style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                  >
                    <button
                      onClick={() => handleToggleComplete(task)}
                      className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 border-2 cursor-pointer transition-all"
                      style={{ borderColor: "var(--color-surface-border)", background: "transparent" }}
                    >
                      {/* Empty checkbox */}
                    </button>
                    <div className="flex-1 min-w-0">
                      {editingId === task.id ? (
                        <div className="flex gap-2">
                          <input
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") handleSaveEdit(); if (e.key === "Escape") setEditingId(null); }}
                            className="flex-1 px-2 py-1 rounded-lg text-xs border outline-none"
                            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                            autoFocus
                          />
                          <button onClick={handleSaveEdit} className="text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-learn)" }}>Save</button>
                          <button onClick={() => setEditingId(null)} className="text-[10px] cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Cancel</button>
                        </div>
                      ) : (
                        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{task.text}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                          {new Date(task.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                        </span>
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)" }}>
                          from offload
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleStartEdit(task)}
                        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        <i className="ri-pencil-line text-xs" />
                      </button>
                      <button
                        onClick={() => handleDelete(task.id)}
                        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        <i className="ri-delete-bin-line text-xs" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Completed */}
          {completedTasks.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-success)" }}>
                Done ({completedTasks.length})
              </p>
              <div className="flex flex-col gap-2">
                {completedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 p-3 rounded-xl border"
                    style={{ background: "color-mix(in srgb, var(--color-success) 3%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 12%, transparent)", opacity: 0.65 }}
                  >
                    <button
                      onClick={() => handleToggleComplete(task)}
                      className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 border-2 cursor-pointer transition-all"
                      style={{ borderColor: "var(--color-success)", background: "var(--color-success)" }}
                    >
                      <i className="ri-check-line text-[10px] text-white" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: "var(--color-ink)", textDecoration: "line-through" }}>{task.text}</p>
                      <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                        {new Date(task.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(task.id)}
                      className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
                      style={{ color: "var(--color-ink-faint)" }}
                    >
                      <i className="ri-delete-bin-line text-xs" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}