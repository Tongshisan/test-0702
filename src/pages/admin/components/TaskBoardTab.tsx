import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

type TaskPriority = "critical" | "high" | "medium" | "low";
type TaskStatus   = "todo" | "in_progress" | "done" | "wont_do";
type TaskCategory = "improvement" | "content" | "bug" | "blocker" | "audit";

interface ProjectTask {
  id: string;
  created_at: string;
  updated_at: string;
  page_label: string;
  route: string | null;
  task: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
  completed_at: string | null;
  completed_by: "ai" | "human" | null;
  notes: string | null;
  sort_order: number;
}

// ── Config ────────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<TaskPriority, { label: string; color: string; bg: string; border: string; dot: string }> = {
  critical: { label: "Critical", color: "text-[var(--color-danger)]",    bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",    dot: "bg-[var(--color-danger)]" },
  high:     { label: "High",     color: "text-[#f97316]",  bg: "bg-[#f97316]/10",  border: "border-[#f97316]/25",  dot: "bg-[#f97316]" },
  medium:   { label: "Medium",   color: "text-[var(--color-warning)]",  bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",  dot: "bg-[var(--color-warning)]" },
  low:      { label: "Low",      color: "text-[var(--color-ink-faint)]",   bg: "bg-[var(--color-surface-alt)]",       border: "border-[var(--color-border)]",      dot: "bg-[var(--color-border)]" },
};

const STATUS_CONFIG: Record<TaskStatus, { label: string; icon: string; color: string; bg: string; border: string }> = {
  todo:        { label: "To Do",       icon: "ri-checkbox-blank-circle-line", color: "text-[var(--color-ink-faint)]",   bg: "bg-[var(--color-surface-alt)]",        border: "border-[var(--color-border)]" },
  in_progress: { label: "In Progress", icon: "ri-loader-3-line",              color: "text-[#f97316]",  bg: "bg-[#f97316]/10",   border: "border-[#f97316]/25" },
  done:        { label: "Done",        icon: "ri-checkbox-circle-fill",       color: "text-[var(--color-success)]",bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]" },
  wont_do:     { label: "Won't Do",    icon: "ri-close-circle-line",          color: "text-[var(--color-ink-faint)]",   bg: "bg-[var(--color-surface-muted)]",        border: "border-[var(--color-border)]" },
};

const CATEGORY_CONFIG: Record<TaskCategory, { label: string; icon: string; color: string }> = {
  improvement: { label: "Improvement", icon: "ri-arrow-up-circle-line", color: "text-[#f97316]" },
  content:     { label: "Content",     icon: "ri-file-text-line",       color: "text-[var(--color-success)]" },
  bug:         { label: "Bug",         icon: "ri-bug-line",             color: "text-[var(--color-danger)]" },
  blocker:     { label: "Blocker",     icon: "ri-alarm-warning-line",   color: "text-[var(--color-danger)]" },
  audit:       { label: "Audit",       icon: "ri-search-eye-line",      color: "text-[var(--color-warning)]" },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

// ── Completed This Week ───────────────────────────────────────────────────────

function CompletedThisWeek({ tasks }: { tasks: ProjectTask[] }) {
  const [expanded, setExpanded] = useState(false);
  const preview = tasks.slice(0, 3);
  const rest = tasks.slice(3);

  const byWho = {
    ai: tasks.filter((t) => t.completed_by === "ai").length,
    human: tasks.filter((t) => t.completed_by === "human").length,
  };

  return (
    <div className="bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[color-mix(in_srgb,var(--color-success)_10%,transparent)]">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] flex-shrink-0">
          <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-[var(--color-success)]">
            {tasks.length} task{tasks.length !== 1 ? "s" : ""} completed this week
          </p>
          <p className="text-[10px] text-white/30 mt-0.5">
            {byWho.ai > 0 && `${byWho.ai} by AI`}
            {byWho.ai > 0 && byWho.human > 0 && " · "}
            {byWho.human > 0 && `${byWho.human} by you`}
          </p>
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
        >
          {expanded ? "Hide" : "Show all"}
          <i className={`ri-arrow-down-s-line text-xs transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>

      {/* Task list */}
      <div className="divide-y divide-emerald-500/8">
        {(expanded ? tasks : preview).map((t) => {
          const priCfg = PRIORITY_CONFIG[t.priority];
          const catCfg = CATEGORY_CONFIG[t.category];
          return (
            <div key={t.id} className="flex items-start gap-3 px-4 py-2.5">
              <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-white/55 leading-snug line-through decoration-white/20">{t.task}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-[9px] text-white/30 font-medium">{t.page_label}</span>
                  <span className={`text-[9px] font-bold px-1 py-0.5 rounded border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>
                    {priCfg.label}
                  </span>
                  <span className="flex items-center gap-0.5 text-[9px] text-[var(--color-ink-faint)]">
                    <i className={`${catCfg.icon} ${catCfg.color} text-[9px]`} />
                    {catCfg.label}
                  </span>
                  <span className="text-[9px] text-[var(--color-success)]/50 ml-auto flex-shrink-0">
                    {t.completed_by === "ai" ? "AI" : "You"} · {timeAgo(t.completed_at!)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        {!expanded && rest.length > 0 && (
          <button
            onClick={() => setExpanded(true)}
            className="w-full px-4 py-2 text-[10px] text-white/25 hover:text-[var(--color-success)] transition-colors cursor-pointer text-left"
          >
            + {rest.length} more completed task{rest.length !== 1 ? "s" : ""}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Add / Edit Task Modal ─────────────────────────────────────────────────────

interface TaskModalProps {
  task?: ProjectTask;
  defaultPageLabel?: string;
  defaultRoute?: string;
  onClose: () => void;
  onSaved: () => void;
}

function TaskModal({ task, defaultPageLabel, defaultRoute, onClose, onSaved }: TaskModalProps) {
  const isEdit = !!task;
  const [form, setForm] = useState({
    page_label: task?.page_label ?? defaultPageLabel ?? "",
    route:      task?.route ?? defaultRoute ?? "",
    task:       task?.task ?? "",
    priority:   (task?.priority ?? "medium") as TaskPriority,
    status:     (task?.status ?? "todo") as TaskStatus,
    category:   (task?.category ?? "improvement") as TaskCategory,
    notes:      task?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!form.page_label.trim() || !form.task.trim()) {
      setError("Page and task description are required.");
      return;
    }
    setSaving(true);
    setError(null);

    const payload = {
      page_label: form.page_label.trim(),
      route:      form.route.trim() || null,
      task:       form.task.trim(),
      priority:   form.priority,
      status:     form.status,
      category:   form.category,
      notes:      form.notes.trim() || null,
      updated_at: new Date().toISOString(),
      completed_at: form.status === "done" ? (task?.completed_at ?? new Date().toISOString()) : null,
    };

    const { error: dbErr } = isEdit
      ? await supabase.from("project_tasks").update(payload).eq("id", task!.id)
      : await supabase.from("project_tasks").insert(payload);

    setSaving(false);
    if (dbErr) { setError(dbErr.message); return; }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <p className="text-sm font-extrabold text-white">{isEdit ? "Edit Task" : "Add Task"}</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer">
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Page + Route */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Page <span className="text-[var(--color-danger)]">*</span></label>
              <input type="text" value={form.page_label} onChange={(e) => setForm((f) => ({ ...f, page_label: e.target.value }))}
                placeholder="e.g. Electrical 101"
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Route</label>
              <input type="text" value={form.route} onChange={(e) => setForm((f) => ({ ...f, route: e.target.value }))}
                placeholder="e.g. /electrical-basics"
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]" />
            </div>
          </div>

          {/* Task description */}
          <div>
            <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Task <span className="text-[var(--color-danger)]">*</span></label>
            <textarea value={form.task} onChange={(e) => setForm((f) => ({ ...f, task: e.target.value }))}
              placeholder="What needs to be done — be specific enough to execute without ambiguity"
              rows={3} maxLength={500}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] resize-none leading-relaxed" />
            <p className="text-[10px] text-[var(--color-ink-faint)] mt-1 text-right">{form.task.length}/500</p>
          </div>

          {/* Priority + Status + Category */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Priority</label>
              <select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer">
                {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Status</label>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TaskStatus }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer">
                {(Object.keys(STATUS_CONFIG) as TaskStatus[]).map((s) => (
                  <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as TaskCategory }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer">
                {(Object.keys(CATEGORY_CONFIG) as TaskCategory[]).map((c) => (
                  <option key={c} value={c}>{CATEGORY_CONFIG[c].label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Notes <span className="text-[var(--color-ink-faint)]">(optional)</span></label>
            <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Context, links, or anything useful for whoever implements this"
              rows={2} maxLength={500}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] resize-none" />
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] rounded-lg px-3 py-2">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-xs" />
              <p className="text-xs text-[var(--color-danger)]">{error}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50">
            {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-save-line text-xs" />}
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Task"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Category classifier ───────────────────────────────────────────────────────

const CODE_CATEGORIES: TaskCategory[] = ["improvement", "bug", "blocker"];
const MANUAL_CATEGORIES: TaskCategory[] = ["audit", "content"];

function isCodeTask(category: TaskCategory): boolean {
  return CODE_CATEGORIES.includes(category);
}

// ── Single Task Row ───────────────────────────────────────────────────────────

function TaskRow({ task, onUpdated, onEdit, onAddToBrief }: {
  task: ProjectTask;
  onUpdated: () => void;
  onEdit: (t: ProjectTask) => void;
  onAddToBrief?: (t: ProjectTask) => void;
}) {
  const [toggling, setToggling] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const priCfg = PRIORITY_CONFIG[task.priority];
  const catCfg = CATEGORY_CONFIG[task.category];
  const isDone = task.status === "done";
  const needsCode = isCodeTask(task.category);

  const handleToggleDone = async () => {
    if (isDone) {
      // Undo — no confirm needed
      setToggling(true);
      await supabase.from("project_tasks").update({
        status: "todo",
        updated_at: new Date().toISOString(),
        completed_at: null,
        completed_by: null,
      }).eq("id", task.id);
      setToggling(false);
      onUpdated();
      return;
    }
    // First click — show inline confirm
    setConfirming(true);
  };

  const handleConfirmDone = async () => {
    setConfirming(false);
    setToggling(true);
    await supabase.from("project_tasks").update({
      status: "done",
      updated_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      completed_by: "human",
    }).eq("id", task.id);
    setToggling(false);
    onUpdated();
  };

  return (
    <div className={`flex items-start gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors group ${isDone ? "opacity-50" : ""}`}>

      {/* Left action — tick for manual, AI badge for code */}
      <div className="flex-shrink-0 mt-0.5">
        {needsCode && !isDone ? (
          <div className="w-5 h-5 flex items-center justify-center rounded-md bg-[#f97316]/15 border border-[#f97316]/30" title="Code task — use Brief Generator">
            <i className="ri-code-s-slash-line text-[#f97316] text-[9px]" />
          </div>
        ) : (
          <button
            onClick={handleToggleDone}
            disabled={toggling}
            className="cursor-pointer disabled:opacity-40"
            title={isDone ? "Mark as to-do" : "Mark as done — you completed this manually"}
          >
            {toggling
              ? <i className="ri-loader-4-line text-white/30 text-base animate-spin" />
              : isDone
                ? <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-base" />
                : <i className="ri-checkbox-blank-circle-line text-[var(--color-ink-faint)] hover:text-[var(--color-success)] text-base transition-colors" />
            }
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm leading-snug ${isDone ? "line-through text-white/35" : "text-white/75"}`}>{task.task}</p>

        {/* Inline confirm for manual tasks */}
        {confirming && (
          <div className="mt-2 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-lg px-3 py-2">
            <i className="ri-question-line text-[var(--color-success)] text-xs flex-shrink-0" />
            <p className="text-[10px] text-[var(--color-ink-muted)] flex-1">You completed this manually?</p>
            <button
              onClick={handleConfirmDone}
              className="text-[10px] font-bold text-[var(--color-success)] hover:opacity-80 transition-colors cursor-pointer whitespace-nowrap"
            >
              Yes, mark done
            </button>
            <span className="text-white/15">·</span>
            <button
              onClick={() => setConfirming(false)}
              className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {/* Priority */}
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>
            {priCfg.label}
          </span>
          {/* Category */}
          <span className="flex items-center gap-1 text-[9px] text-white/25">
            <i className={`${catCfg.icon} ${catCfg.color} text-[9px]`} />
            {catCfg.label}
          </span>
          {/* Code task nudge */}
          {needsCode && !isDone && (
            <span className="text-[9px] text-[#f97316]/60 flex items-center gap-1">
              <i className="ri-robot-line text-[9px]" />
              Needs a brief
            </span>
          )}
          {/* Completed info */}
          {isDone && task.completed_at && (
            <span className="text-[9px] text-[var(--color-success)]/60 flex items-center gap-1">
              <i className="ri-check-line text-[9px]" />
              {task.completed_by === "ai" ? "AI" : "You"} · {timeAgo(task.completed_at)}
            </span>
          )}
          {task.notes && (
            <span className="text-[9px] text-[var(--color-ink-faint)] flex items-center gap-1" title={task.notes}>
              <i className="ri-sticky-note-line text-[9px]" />
              Note
            </span>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all">
        {/* Add to Brief — only for code tasks that aren't done */}
        {needsCode && !isDone && onAddToBrief && (
          <button
            onClick={() => onAddToBrief(task)}
            title="Add to Brief Generator queue"
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f97316]/10 border border-[#f97316]/20 text-[#f97316] text-[9px] font-bold hover:bg-[#f97316]/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line text-[9px]" />
            Brief
          </button>
        )}
        <button
          onClick={() => onEdit(task)}
          className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/8 text-white/30 hover:text-[var(--color-ink-muted)] transition-all cursor-pointer"
        >
          <i className="ri-pencil-line text-xs" />
        </button>
      </div>
    </div>
  );
}

// ── Page Group ────────────────────────────────────────────────────────────────

function PageGroup({
  pageLabel,
  route,
  tasks,
  onUpdated,
  onEdit,
  onAddTask,
  onAddToBrief,
  defaultExpanded,
}: {
  pageLabel: string;
  route: string | null;
  tasks: ProjectTask[];
  onUpdated: () => void;
  onEdit: (t: ProjectTask) => void;
  onAddTask: (pageLabel: string, route: string | null) => void;
  onAddToBrief: (t: ProjectTask) => void;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const done = tasks.filter((t) => t.status === "done").length;
  const total = tasks.length;
  const allDone = done === total;
  const topPriority = tasks.filter((t) => t.status !== "done")
    .sort((a, b) => ["critical","high","medium","low"].indexOf(a.priority) - ["critical","high","medium","low"].indexOf(b.priority))[0]?.priority;
  const priCfg = topPriority ? PRIORITY_CONFIG[topPriority] : null;

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${allDone ? "border-[color-mix(in_srgb,var(--color-success)_15%,transparent)]" : "border-[var(--color-border)]"}`}>
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
      >
        {/* Progress ring substitute — simple dot */}
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${allDone ? "bg-[var(--color-success)]" : priCfg ? priCfg.dot : "bg-white/20"}`} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-white/80">{pageLabel}</span>
            {priCfg && !allDone && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>
                {priCfg.label}
              </span>
            )}
            {allDone && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)]">
                All done
              </span>
            )}
          </div>
        </div>

        {/* Progress fraction */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1">
            <div className="w-16 h-1.5 bg-white/8 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${allDone ? "bg-[var(--color-success)]" : "bg-[#f97316]"}`}
                style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
              />
            </div>
            <span className="text-[10px] text-white/30 whitespace-nowrap">{done}/{total}</span>
          </div>
          {route && (
            <Link
              to={route}
              target="_blank"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-[var(--color-ink-faint)] hover:text-[#f97316] transition-colors flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
            >
              <i className="ri-external-link-line text-[9px]" />
            </Link>
          )}
          <i className={`ri-arrow-down-s-line text-white/25 text-sm transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </div>
      </button>

      {/* Task list */}
      {expanded && (
        <div className="border-t border-white/5">
          <div className="divide-y divide-white/4">
            {tasks
              .sort((a, b) => {
                // todo/in_progress first, then done/wont_do
                const aActive = a.status === "todo" || a.status === "in_progress";
                const bActive = b.status === "todo" || b.status === "in_progress";
                if (aActive && !bActive) return -1;
                if (!aActive && bActive) return 1;
                return ["critical","high","medium","low"].indexOf(a.priority) - ["critical","high","medium","low"].indexOf(b.priority);
              })
              .map((t) => (
                <TaskRow key={t.id} task={t} onUpdated={onUpdated} onEdit={onEdit} onAddToBrief={onAddToBrief} />
              ))}
          </div>
          {/* Add task to this page */}
          <div className="px-4 py-2 border-t border-white/5">
            <button
              onClick={() => onAddTask(pageLabel, route)}
              className="flex items-center gap-1.5 text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer"
            >
              <i className="ri-add-line text-[10px]" />
              Add task to {pageLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Tab ──────────────────────────────────────────────────────────────────

export default function TaskBoardTab() {
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | "all">("todo");
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">("all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | undefined>();
  const [addingToPage, setAddingToPage] = useState<{ label: string; route: string | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [briefQueue, setBriefQueue] = useState<Set<string>>(new Set());
  const [briefToast, setBriefToast] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("project_tasks")
      .select("*")
      .order("sort_order")
      .order("priority");
    if (data) setTasks(data as ProjectTask[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const handleUpdated = useCallback(() => {
    fetchTasks();
    setToast("Task updated");
    setTimeout(() => setToast(null), 2000);
  }, [fetchTasks]);

  const handleEdit = useCallback((t: ProjectTask) => {
    setEditingTask(t);
    setShowModal(true);
  }, []);

  const handleAddToPage = useCallback((label: string, route: string | null) => {
    setAddingToPage({ label, route });
    setEditingTask(undefined);
    setShowModal(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setShowModal(false);
    setEditingTask(undefined);
    setAddingToPage(null);
  }, []);

  const handleModalSaved = useCallback(() => {
    fetchTasks();
    setToast("Task saved");
    setTimeout(() => setToast(null), 2000);
  }, [fetchTasks]);

  const handleAddToBrief = useCallback((t: ProjectTask) => {
    setBriefQueue((prev) => {
      const next = new Set(prev);
      if (next.has(t.id)) { next.delete(t.id); return next; }
      next.add(t.id);
      return next;
    });
    setBriefToast(true);
    setTimeout(() => setBriefToast(false), 2000);
  }, []);

  // Filter tasks
  const filtered = tasks.filter((t) => {
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    if (search) {
      const q = search.toLowerCase();
      return t.task.toLowerCase().includes(q) || t.page_label.toLowerCase().includes(q);
    }
    return true;
  });

  // Group by page
  const grouped = filtered.reduce<Record<string, { route: string | null; tasks: ProjectTask[] }>>((acc, t) => {
    if (!acc[t.page_label]) acc[t.page_label] = { route: t.route, tasks: [] };
    acc[t.page_label].tasks.push(t);
    return acc;
  }, {});

  // Sort pages by highest priority active task
  const priorityOrder = ["critical", "high", "medium", "low"];
  const sortedPages = Object.entries(grouped).sort(([, a], [, b]) => {
    const aTop = a.tasks.filter((t) => t.status !== "done" && t.status !== "wont_do")
      .sort((x, y) => priorityOrder.indexOf(x.priority) - priorityOrder.indexOf(y.priority))[0]?.priority ?? "low";
    const bTop = b.tasks.filter((t) => t.status !== "done" && t.status !== "wont_do")
      .sort((x, y) => priorityOrder.indexOf(x.priority) - priorityOrder.indexOf(y.priority))[0]?.priority ?? "low";
    return priorityOrder.indexOf(aTop) - priorityOrder.indexOf(bTop);
  });

  // Stats
  const totalTodo = tasks.filter((t) => t.status === "todo").length;
  const totalDone = tasks.filter((t) => t.status === "done").length;
  const totalInProgress = tasks.filter((t) => t.status === "in_progress").length;
  const totalCritical = tasks.filter((t) => t.priority === "critical" && t.status === "todo").length;

  // Completed this week
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const completedThisWeek = tasks.filter(
    (t) => t.status === "done" && t.completed_at && t.completed_at >= weekAgo
  ).sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime());

  return (
    <div className="flex flex-col gap-5">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold text-white">Task Board</h3>
          <p className="text-[11px] text-white/35 mt-0.5">
            Live task list — AI marks items done automatically. You can add, edit, or mark tasks yourself too.
          </p>
        </div>
        <button
          onClick={() => { setEditingTask(undefined); setAddingToPage(null); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-add-line text-xs" />
          Add Task
        </button>
      </div>

      {/* ── Completed This Week ── */}
      {completedThisWeek.length > 0 && (
        <CompletedThisWeek tasks={completedThisWeek} />
      )}

      {/* ── Task type legend ── */}
      <div className="flex items-center gap-4 px-1 flex-wrap">
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 flex items-center justify-center rounded-md bg-[#f97316]/15 border border-[#f97316]/30">
            <i className="ri-code-s-slash-line text-[#f97316] text-[8px]" />
          </div>
          <span className="text-[10px] text-white/35">Code task — use Brief Generator</span>
        </div>
        <div className="flex items-center gap-1.5">
          <i className="ri-checkbox-blank-circle-line text-white/30 text-sm" />
          <span className="text-[10px] text-white/35">Manual task — tick when you&apos;ve done it</span>
        </div>
        {briefQueue.size > 0 && (
          <button
            onClick={() => {
              // Switch to Brief Generator tab via parent — use URL hash as signal
              window.location.hash = "briefgenerator";
            }}
            className="ml-auto flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#f97316]/15 border border-[#f97316]/30 text-[#f97316] text-[10px] font-bold hover:bg-[#f97316]/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-code-s-slash-line text-[10px]" />
            {briefQueue.size} task{briefQueue.size !== 1 ? "s" : ""} ready for Brief Generator
            <i className="ri-arrow-right-line text-[10px]" />
          </button>
        )}
      </div>

      {/* ── Stats strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "To Do",       value: totalTodo,       icon: "ri-checkbox-blank-circle-line", color: "var(--color-warning)",  onClick: () => setFilterStatus("todo") },
          { label: "In Progress", value: totalInProgress, icon: "ri-loader-3-line",              color: "var(--color-info)",  onClick: () => setFilterStatus("in_progress") },
          { label: "Done",        value: totalDone,       icon: "ri-checkbox-circle-fill",       color: "var(--color-success)",  onClick: () => setFilterStatus("done") },
          { label: "Critical Open",value: totalCritical,  icon: "ri-alarm-warning-line",         color: "var(--color-danger)",  onClick: () => { setFilterStatus("todo"); setFilterPriority("critical"); } },
        ].map((s) => (
          <button
            key={s.label}
            onClick={s.onClick}
            className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-3 flex items-center gap-3 hover:border-[var(--color-border-light)] transition-all cursor-pointer text-left"
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${s.color}15` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-lg font-black text-white leading-none">{s.value}</p>
              <p className="text-[10px] text-white/30 mt-0.5">{s.label}</p>
            </div>
          </button>
        ))}
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-wrap gap-2 items-center">
        {/* Search */}
        <div className="flex items-center gap-2 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 flex-1 min-w-[180px]">
          <i className="ri-search-line text-white/25 text-xs" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or pages..."
            className="bg-transparent text-xs text-white placeholder-white/20 focus:outline-none flex-1" />
          {search && (
            <button onClick={() => setSearch("")} className="text-white/25 hover:text-[var(--color-ink-muted)] cursor-pointer">
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>

        {/* Status filter */}
        <div className="flex items-center gap-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg p-1">
          {(["all", "todo", "in_progress", "done"] as const).map((s) => (
            <button key={s} onClick={() => setFilterStatus(s)}
              className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === s ? "bg-[#f97316] text-white" : "text-white/35 hover:text-[var(--color-ink-muted)]"
              }`}>
              {s === "all" ? "All" : s === "todo" ? "To Do" : s === "in_progress" ? "In Progress" : "Done"}
            </button>
          ))}
        </div>

        {/* Priority filter */}
        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as TaskPriority | "all")}
          className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink-muted)] focus:outline-none cursor-pointer">
          <option value="all">All Priorities</option>
          {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>
          ))}
        </select>

        {(filterStatus !== "todo" || filterPriority !== "all" || search) && (
          <button onClick={() => { setFilterStatus("todo"); setFilterPriority("all"); setSearch(""); }}
            className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap">
            Reset
          </button>
        )}

        <span className="text-[10px] text-[var(--color-ink-faint)] ml-auto whitespace-nowrap">
          {filtered.length} task{filtered.length !== 1 ? "s" : ""} · {sortedPages.length} page{sortedPages.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* ── Task groups ── */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : sortedPages.length === 0 ? (
        <div className="text-center py-12 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl">
          <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-3xl mb-3 block" />
          <p className="text-white/50 text-sm font-semibold">All clear</p>
          <p className="text-white/25 text-xs mt-1">No tasks match your current filters</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sortedPages.map(([pageLabel, { route, tasks: pageTasks }]) => (
            <PageGroup
              key={pageLabel}
              pageLabel={pageLabel}
              route={route}
              tasks={pageTasks}
              onUpdated={handleUpdated}
              onEdit={handleEdit}
              onAddTask={handleAddToPage}
              onAddToBrief={handleAddToBrief}
              defaultExpanded={pageTasks.some((t) => t.priority === "critical" || t.priority === "high")}
            />
          ))}
        </div>
      )}

      {/* ── Modals ── */}
      {showModal && (
        <TaskModal
          task={editingTask}
          defaultPageLabel={addingToPage?.label}
          defaultRoute={addingToPage?.route ?? undefined}
          onClose={handleModalClose}
          onSaved={handleModalSaved}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl pointer-events-none">
          <i className="ri-check-line" />
          {toast}
        </div>
      )}
      {briefToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[#f97316]/15 border border-[#f97316]/30 text-[#f97316] text-xs font-bold px-4 py-2.5 rounded-xl pointer-events-none">
          <i className="ri-code-s-slash-line" />
          Added to Brief Generator queue
        </div>
      )}
    </div>
  );
}
