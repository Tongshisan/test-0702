import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

type TaskPriority = "critical" | "high" | "medium" | "low";
type TaskStatus   = "todo" | "in_progress" | "done" | "wont_do";
type TaskCategory = "improvement" | "content" | "bug" | "blocker" | "audit";

interface ProjectTask {
  id: string;
  page_label: string;
  route: string | null;
  task: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
  notes: string | null;
}

// ── Config ────────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<TaskPriority, {
  label: string; color: string; bg: string; border: string; dot: string; order: number;
}> = {
  critical: { label: "Critical", color: "text-[var(--color-danger)]",   bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",   dot: "bg-[var(--color-danger)]",   order: 0 },
  high:     { label: "High",     color: "text-[#f97316]", bg: "bg-[#f97316]/10", border: "border-[#f97316]/25", dot: "bg-[#f97316]", order: 1 },
  medium:   { label: "Medium",   color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]", dot: "bg-[var(--color-warning)]",  order: 2 },
  low:      { label: "Low",      color: "text-[var(--color-ink-faint)]",  bg: "bg-[var(--color-surface-alt)]",      border: "border-[var(--color-border)]",     dot: "bg-[var(--color-border)]",  order: 3 },
};

const CATEGORY_CONFIG: Record<TaskCategory, { label: string; icon: string; color: string }> = {
  improvement: { label: "Improvement", icon: "ri-arrow-up-circle-line", color: "text-[#f97316]" },
  content:     { label: "Content",     icon: "ri-file-text-line",       color: "text-[var(--color-success)]" },
  bug:         { label: "Bug",         icon: "ri-bug-line",             color: "text-[var(--color-danger)]" },
  blocker:     { label: "Blocker",     icon: "ri-alarm-warning-line",   color: "text-[var(--color-danger)]" },
  audit:       { label: "Audit",       icon: "ri-search-eye-line",      color: "text-[var(--color-warning)]" },
};

// ── Brief builder ─────────────────────────────────────────────────────────────

function buildDevPrompt(tasks: ProjectTask[]): string {
  const grouped: Record<string, ProjectTask[]> = {};
  tasks.forEach((t) => {
    if (!grouped[t.page_label]) grouped[t.page_label] = [];
    grouped[t.page_label].push(t);
  });

  const priorityOrder: TaskPriority[] = ["critical", "high", "medium", "low"];
  const sortedPages = Object.entries(grouped).sort(([, a], [, b]) => {
    const pa = priorityOrder.indexOf(a[0].priority);
    const pb = priorityOrder.indexOf(b[0].priority);
    return pa - pb;
  });

  const lines: string[] = [
    "## Dev Session Brief — Task Queue",
    `Generated: ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`,
    `Tasks: ${tasks.length} item${tasks.length !== 1 ? "s" : ""} across ${Object.keys(grouped).length} page${Object.keys(grouped).length !== 1 ? "s" : ""}`,
    "",
    "Please implement the following changes to the project. Work through each page in order, completing all tasks for that page before moving to the next.",
    "",
  ];

  sortedPages.forEach(([page, pageTasks], idx) => {
    const route = pageTasks[0].route ? ` (${pageTasks[0].route})` : "";
    const pri = pageTasks[0].priority.toUpperCase();
    lines.push(`### ${idx + 1}. ${page}${route} — ${pri} PRIORITY`);
    pageTasks.forEach((t, i) => {
      const noteStr = t.notes ? ` [Note: ${t.notes}]` : "";
      lines.push(`${i + 1}. ${t.task}${noteStr}`);
    });
    lines.push("");
  });

  lines.push("---");
  lines.push("After completing all tasks, run a build check and confirm each item is working correctly.");
  lines.push("");
  lines.push("<!-- TASK_IDS:" + tasks.map((t) => t.id).join(",") + " -->");

  return lines.join("\n");
}

// ── Brief Modal ───────────────────────────────────────────────────────────────

function BriefModal({
  tasks,
  onClose,
  onMarkDone,
}: {
  tasks: ProjectTask[];
  onClose: () => void;
  onMarkDone: () => void;
}) {
  const prompt = buildDevPrompt(tasks);
  const [copied, setCopied] = useState(false);
  const [marking, setMarking] = useState(false);
  const [marked, setMarked] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const grouped: Record<string, ProjectTask[]> = {};
  tasks.forEach((t) => {
    if (!grouped[t.page_label]) grouped[t.page_label] = [];
    grouped[t.page_label].push(t);
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleMarkAllDone = async () => {
    setMarking(true);
    const ids = tasks.map((t) => t.id);
    await supabase
      .from("project_tasks")
      .update({
        status: "done",
        completed_at: new Date().toISOString(),
        completed_by: "ai",
        updated_at: new Date().toISOString(),
      })
      .in("id", ids);
    setMarking(false);
    setMarked(true);
    setTimeout(() => {
      onMarkDone();
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <p className="text-sm font-extrabold text-white">Dev Session Brief</p>
            <p className="text-[10px] text-white/35 mt-0.5">
              {tasks.length} task{tasks.length !== 1 ? "s" : ""} across {Object.keys(grouped).length} page{Object.keys(grouped).length !== 1 ? "s" : ""} — copy and paste into the chat
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {/* Task summary */}
        <div className="px-5 py-3 border-b border-white/6 flex flex-col gap-1.5 max-h-40 overflow-y-auto">
          {Object.entries(grouped).map(([page, pageTasks]) => {
            const topPri = pageTasks.sort((a, b) =>
              PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order
            )[0].priority;
            const pCfg = PRIORITY_CONFIG[topPri];
            return (
              <div key={page} className="flex items-start gap-2">
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border flex-shrink-0 mt-0.5 ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>
                  {pCfg.label}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">{page}</span>
                  <span className="text-[10px] text-white/30 ml-2">{pageTasks.length} task{pageTasks.length !== 1 ? "s" : ""}</span>
                </div>
                {pageTasks[0].route && (
                  <Link
                    to={pageTasks[0].route}
                    target="_blank"
                    className="text-[9px] text-[var(--color-ink-faint)] hover:text-[#f97316] transition-colors flex items-center gap-0.5 flex-shrink-0 cursor-pointer"
                  >
                    <i className="ri-external-link-line" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        {/* Prompt textarea */}
        <div className="flex-1 overflow-hidden flex flex-col px-5 py-4 gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Generated Prompt</p>
            <p className="text-[10px] text-[var(--color-ink-faint)]">Copy → paste into the chat below</p>
          </div>
          <textarea
            ref={textRef}
            readOnly
            value={prompt}
            className="flex-1 min-h-[200px] bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4 text-[11px] text-[var(--color-ink-muted)] font-mono leading-relaxed resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex flex-col gap-1">
            <p className="text-[10px] text-white/25 leading-relaxed max-w-xs">
              Paste into the chat — the AI implements all tasks in order and confirms each one.
            </p>
            <p className="text-[9px] text-white/15">
              Task IDs are embedded in the brief so the AI can auto-mark them done.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              onClick={handleMarkAllDone}
              disabled={marking || marked}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                marked
                  ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                  : "border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20"
              }`}
            >
              {marking
                ? <i className="ri-loader-4-line animate-spin text-xs" />
                : marked
                  ? <i className="ri-check-double-line text-xs" />
                  : <i className="ri-checkbox-circle-line text-xs" />
              }
              {marked ? "Marked Done!" : "Mark All Done"}
            </button>
            <button
              onClick={handleCopy}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                copied
                  ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                  : "bg-[#f97316] text-white hover:bg-[#ea6c0a]"
              }`}
            >
              <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
              {copied ? "Copied!" : "Copy to Clipboard"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Floating queue toolbar ────────────────────────────────────────────────────

function QueueToolbar({
  count,
  onGenerate,
  onClear,
}: {
  count: number;
  onGenerate: () => void;
  onClear: () => void;
}) {
  if (count === 0) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl px-4 py-3 shadow-2xl">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-full bg-[#f97316] flex-shrink-0">
          <span className="text-[10px] font-black text-white">{count}</span>
        </div>
        <span className="text-xs font-semibold text-[var(--color-ink-muted)] whitespace-nowrap">
          task{count !== 1 ? "s" : ""} queued
        </span>
      </div>
      <div className="w-px h-5 bg-white/10" />
      <button
        onClick={onClear}
        className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap"
      >
        Clear all
      </button>
      <button
        onClick={onGenerate}
        className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap"
      >
        <i className="ri-code-s-slash-line text-xs" />
        Generate Brief
      </button>
    </div>
  );
}

// ── Page group with checkable tasks ──────────────────────────────────────────

function PageTaskGroup({
  pageLabel,
  route,
  tasks,
  queuedIds,
  onToggle,
  onQueueAll,
  onClearPage,
}: {
  pageLabel: string;
  route: string | null;
  tasks: ProjectTask[];
  queuedIds: Set<string>;
  onToggle: (task: ProjectTask) => void;
  onQueueAll: (tasks: ProjectTask[]) => void;
  onClearPage: (tasks: ProjectTask[]) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const topPriority = tasks.sort((a, b) =>
    PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order
  )[0]?.priority ?? "low";
  const pCfg = PRIORITY_CONFIG[topPriority];
  const queuedCount = tasks.filter((t) => queuedIds.has(t.id)).length;

  return (
    <div className="border-b border-white/5 last:border-0">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
      >
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${pCfg.dot}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-white/75 whitespace-nowrap">{pageLabel}</span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>
              {pCfg.label}
            </span>
            <span className="text-[10px] text-white/25">{tasks.length} task{tasks.length !== 1 ? "s" : ""}</span>
            {queuedCount > 0 && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#f97316]/15 border border-[#f97316]/25 text-[#f97316]">
                {queuedCount} queued
              </span>
            )}
          </div>
        </div>
        {route && (
          <Link
            to={route}
            target="_blank"
            onClick={(e) => e.stopPropagation()}
            className="text-[10px] text-[var(--color-ink-faint)] hover:text-[#f97316] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap flex-shrink-0"
          >
            <i className="ri-external-link-line text-[9px]" />
            Open
          </Link>
        )}
        <i className={`ri-arrow-down-s-line text-sm text-white/30 transition-transform duration-200 flex-shrink-0 ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="px-4 pb-3 flex flex-col gap-1 pl-9">
          {tasks.map((task) => {
            const isQueued = queuedIds.has(task.id);
            const catCfg = CATEGORY_CONFIG[task.category];
            const tPriCfg = PRIORITY_CONFIG[task.priority];
            return (
              <label
                key={task.id}
                className={`flex items-start gap-3 p-2 rounded-lg cursor-pointer transition-colors group ${
                  isQueued ? "bg-[#f97316]/8 border border-[#f97316]/15" : "hover:bg-white/[0.02] border border-transparent"
                }`}
                onClick={() => onToggle(task)}
              >
                <div
                  className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                    isQueued
                      ? "bg-[#f97316] border-[#f97316]"
                      : "border-white/15 group-hover:border-white/30"
                  }`}
                >
                  {isQueued && <i className="ri-check-line text-[8px] text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[11px] leading-relaxed transition-colors ${isQueued ? "text-[var(--color-ink)]" : "text-white/45"}`}>
                    {task.task}
                  </p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={`text-[9px] font-bold px-1 py-0.5 rounded border ${tPriCfg.bg} ${tPriCfg.border} ${tPriCfg.color}`}>
                      {tPriCfg.label}
                    </span>
                    <span className="flex items-center gap-0.5 text-[9px] text-[var(--color-ink-faint)]">
                      <i className={`${catCfg.icon} ${catCfg.color} text-[9px]`} />
                      {catCfg.label}
                    </span>
                    {task.notes && (
                      <span className="text-[9px] text-[var(--color-ink-faint)] flex items-center gap-0.5" title={task.notes}>
                        <i className="ri-sticky-note-line text-[9px]" />
                        Note
                      </span>
                    )}
                  </div>
                </div>
                {isQueued && (
                  <span className="text-[9px] text-[#f97316] font-bold flex-shrink-0 mt-0.5 whitespace-nowrap">Queued</span>
                )}
              </label>
            );
          })}

          {/* Queue all / clear page */}
          <div className="flex items-center gap-2 mt-1 pt-1 border-t border-white/5">
            <button
              onClick={() => onQueueAll(tasks)}
              className="text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap"
            >
              Queue all for {pageLabel}
            </button>
            {queuedCount > 0 && (
              <>
                <span className="text-white/10">·</span>
                <button
                  onClick={() => onClearPage(tasks)}
                  className="text-[10px] text-white/25 hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Clear {pageLabel}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Manual task checklist row ─────────────────────────────────────────────────

function ManualTaskRow({ task, onDone }: { task: ProjectTask; onDone: (id: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const priCfg = PRIORITY_CONFIG[task.priority];
  const catCfg = CATEGORY_CONFIG[task.category];

  const handleConfirm = async () => {
    setSaving(true);
    await supabase.from("project_tasks").update({
      status: "done",
      completed_at: new Date().toISOString(),
      completed_by: "human",
      updated_at: new Date().toISOString(),
    }).eq("id", task.id);
    setSaving(false);
    onDone(task.id);
  };

  return (
    <div className="flex items-start gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors group border-b border-white/4 last:border-0">
      <button
        onClick={() => setConfirming(true)}
        disabled={saving}
        className="flex-shrink-0 mt-0.5 cursor-pointer disabled:opacity-40"
        title="Mark as done — you completed this manually"
      >
        {saving
          ? <i className="ri-loader-4-line text-white/30 text-base animate-spin" />
          : <i className="ri-checkbox-blank-circle-line text-[var(--color-ink-faint)] hover:text-[var(--color-success)] text-base transition-colors" />
        }
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[var(--color-ink)] leading-snug">{task.task}</p>
        {confirming && (
          <div className="mt-2 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-lg px-3 py-2">
            <i className="ri-question-line text-[var(--color-success)] text-xs flex-shrink-0" />
            <p className="text-[10px] text-[var(--color-ink-muted)] flex-1">You completed this manually?</p>
            <button onClick={handleConfirm} className="text-[10px] font-bold text-[var(--color-success)] hover:text-[color-mix(in_srgb,var(--color-success)_70%,transparent)] cursor-pointer whitespace-nowrap">
              Yes, mark done
            </button>
            <span className="text-white/15">·</span>
            <button onClick={() => setConfirming(false)} className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap">
              Cancel
            </button>
          </div>
        )}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <span className="text-[9px] text-white/30 font-medium">{task.page_label}</span>
          <span className={`text-[9px] font-bold px-1 py-0.5 rounded border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>
            {priCfg.label}
          </span>
          <span className="flex items-center gap-0.5 text-[9px] text-[var(--color-ink-faint)]">
            <i className={`${catCfg.icon} ${catCfg.color} text-[9px]`} />
            {catCfg.label}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Main Tab ──────────────────────────────────────────────────────────────────

const CODE_CATEGORIES: TaskCategory[] = ["improvement", "bug", "blocker"];
const MANUAL_CATEGORIES: TaskCategory[] = ["audit", "content"];

export default function BriefGeneratorTab() {
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [queuedIds, setQueuedIds] = useState<Set<string>>(new Set());
  const [showBrief, setShowBrief] = useState(false);
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">("all");
  const [search, setSearch] = useState("");
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [activeSection, setActiveSection] = useState<"code" | "manual">("code");

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("project_tasks")
      .select("id, page_label, route, task, priority, status, category, notes")
      .in("status", ["todo", "in_progress"])
      .order("priority")
      .order("page_label");
    if (data) setTasks(data as ProjectTask[]);
    setLastRefresh(new Date());
    setLoading(false);
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  // Split by category
  const codeTasks   = tasks.filter((t) => CODE_CATEGORIES.includes(t.category));
  const manualTasks = tasks.filter((t) => MANUAL_CATEGORIES.includes(t.category));

  const queuedTasks = codeTasks.filter((t) => queuedIds.has(t.id));

  const handleToggle = useCallback((task: ProjectTask) => {
    setQueuedIds((prev) => {
      const next = new Set(prev);
      if (next.has(task.id)) { next.delete(task.id); } else { next.add(task.id); }
      return next;
    });
  }, []);

  const handleQueueAll = useCallback((pageTasks: ProjectTask[]) => {
    setQueuedIds((prev) => {
      const next = new Set(prev);
      pageTasks.forEach((t) => next.add(t.id));
      return next;
    });
  }, []);

  const handleClearPage = useCallback((pageTasks: ProjectTask[]) => {
    setQueuedIds((prev) => {
      const next = new Set(prev);
      pageTasks.forEach((t) => next.delete(t.id));
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => setQueuedIds(new Set()), []);

  const handleMarkDone = useCallback(() => {
    fetchTasks();
    setQueuedIds(new Set());
  }, [fetchTasks]);

  const handleManualDone = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Filter code tasks
  const filteredCode = codeTasks.filter((t) => {
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    if (search) {
      const q = search.toLowerCase();
      return t.task.toLowerCase().includes(q) || t.page_label.toLowerCase().includes(q);
    }
    return true;
  });

  // Filter manual tasks
  const filteredManual = manualTasks.filter((t) => {
    if (search) {
      const q = search.toLowerCase();
      return t.task.toLowerCase().includes(q) || t.page_label.toLowerCase().includes(q);
    }
    return true;
  });

  // Group code tasks by page
  const grouped = filteredCode.reduce<Record<string, { route: string | null; tasks: ProjectTask[] }>>((acc, t) => {
    if (!acc[t.page_label]) acc[t.page_label] = { route: t.route, tasks: [] };
    acc[t.page_label].tasks.push(t);
    return acc;
  }, {});

  const sortedPages = Object.entries(grouped).sort(([, a], [, b]) => {
    const aTop = a.tasks.sort((x, y) => PRIORITY_CONFIG[x.priority].order - PRIORITY_CONFIG[y.priority].order)[0]?.priority ?? "low";
    const bTop = b.tasks.sort((x, y) => PRIORITY_CONFIG[x.priority].order - PRIORITY_CONFIG[y.priority].order)[0]?.priority ?? "low";
    return PRIORITY_CONFIG[aTop].order - PRIORITY_CONFIG[bTop].order;
  });

  // Group manual tasks by page
  const manualGrouped = filteredManual.reduce<Record<string, { route: string | null; tasks: ProjectTask[] }>>((acc, t) => {
    if (!acc[t.page_label]) acc[t.page_label] = { route: t.route, tasks: [] };
    acc[t.page_label].tasks.push(t);
    return acc;
  }, {});

  const criticalCount = codeTasks.filter((t) => t.priority === "critical").length;
  const highCount     = codeTasks.filter((t) => t.priority === "high").length;
  const mediumCount   = codeTasks.filter((t) => t.priority === "medium").length;
  const lowCount      = codeTasks.filter((t) => t.priority === "low").length;

  return (
    <div className="flex flex-col gap-5 pb-24">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold text-white">Brief Generator</h3>
          <p className="text-[11px] text-white/35 mt-0.5">
            Code tasks go into a brief for the AI. Manual tasks you tick off yourself.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchTasks} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap disabled:opacity-40">
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {queuedTasks.length > 0 && (
            <button onClick={() => setShowBrief(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-code-s-slash-line text-xs" />
              Generate Brief ({queuedTasks.length})
            </button>
          )}
        </div>
      </div>

      {/* ── Section switcher ── */}
      <div className="flex items-center gap-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl p-1">
        <button
          onClick={() => setActiveSection("code")}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeSection === "code" ? "bg-[#f97316] text-white" : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"}`}
        >
          <i className="ri-code-s-slash-line text-xs" />
          Code Tasks
          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeSection === "code" ? "bg-white/20 text-white" : "bg-[#f97316]/20 text-[#f97316]"}`}>
            {codeTasks.length}
          </span>
        </button>
        <button
          onClick={() => setActiveSection("manual")}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeSection === "manual" ? "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0 text-white" : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"}`}
        >
          <i className="ri-checkbox-line text-xs" />
          Your Checklist
          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeSection === "manual" ? "bg-white/20 text-white" : "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/20 text-[var(--color-warning)]"}`}>
            {manualTasks.length}
          </span>
        </button>
      </div>

      {/* ── Search ── */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 flex-1 min-w-[180px]">
          <i className="ri-search-line text-white/25 text-xs" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={activeSection === "code" ? "Search code tasks..." : "Search manual tasks..."}
            className="bg-transparent text-xs text-white placeholder-white/20 focus:outline-none flex-1" />
          {search && (
            <button onClick={() => setSearch("")} className="text-white/25 hover:text-[var(--color-ink-muted)] cursor-pointer">
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
        {activeSection === "code" && filterPriority !== "all" && (
          <button onClick={() => setFilterPriority("all")} className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap">
            Clear filter
          </button>
        )}
        <span className="text-[10px] text-[var(--color-ink-faint)] ml-auto whitespace-nowrap">
          {activeSection === "code" ? `${filteredCode.length} code tasks` : `${filteredManual.length} manual tasks`}
          {" "}· {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : activeSection === "code" ? (
        <>
          {/* ── Priority stats ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Critical", value: criticalCount, color: "var(--color-danger)", pri: "critical" as TaskPriority },
              { label: "High",     value: highCount,     color: "var(--color-warning)", pri: "high"     as TaskPriority },
              { label: "Medium",   value: mediumCount,   color: "var(--color-build)", pri: "medium"   as TaskPriority },
              { label: "Low",      value: lowCount,      color: "#ffffff40", pri: "low"    as TaskPriority },
            ].map((s) => (
              <button key={s.label}
                onClick={() => setFilterPriority(filterPriority === s.pri ? "all" : s.pri)}
                className={`bg-[var(--color-surface-muted)] border rounded-xl p-3 flex items-center gap-3 transition-all cursor-pointer text-left ${filterPriority === s.pri ? "border-[var(--color-build)]" : "border-[var(--color-border)] hover:border-[var(--color-border-light)]"}`}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${s.color}15` }}>
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                </div>
                <div>
                  <p className="text-lg font-black text-white leading-none">{s.value}</p>
                  <p className="text-[10px] text-white/30 mt-0.5">{s.label}</p>
                </div>
              </button>
            ))}
          </div>

          {/* ── Queue summary ── */}
          {queuedTasks.length > 0 && (
            <div className="bg-[var(--color-surface-muted)] border border-[var(--color-build)] rounded-xl px-4 py-3 flex items-center gap-3 flex-wrap">
              <div className="w-6 h-6 flex items-center justify-center rounded-full bg-[#f97316] flex-shrink-0">
                <span className="text-[10px] font-black text-white">{queuedTasks.length}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-[var(--color-ink)]">
                  {queuedTasks.length} task{queuedTasks.length !== 1 ? "s" : ""} queued across{" "}
                  {new Set(queuedTasks.map((t) => t.page_label)).size} page{new Set(queuedTasks.map((t) => t.page_label)).size !== 1 ? "s" : ""}
                </p>
                <p className="text-[10px] text-white/30 mt-0.5 truncate">
                  {queuedTasks.map((t) => t.page_label).filter((v, i, a) => a.indexOf(v) === i).join(", ")}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={handleClearAll} className="text-xs text-white/30 hover:text-[var(--color-danger)] cursor-pointer whitespace-nowrap">Clear all</button>
                <button onClick={() => setShowBrief(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] cursor-pointer whitespace-nowrap">
                  <i className="ri-code-s-slash-line text-xs" />
                  Generate Brief
                </button>
              </div>
            </div>
          )}

          {/* ── Code task list ── */}
          {sortedPages.length === 0 ? (
            <div className="text-center py-12 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl">
              <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-3xl mb-3 block" />
              <p className="text-white/50 text-sm font-semibold">No code tasks open</p>
              <p className="text-white/25 text-xs mt-1">All code work is done — check Your Checklist for manual tasks</p>
            </div>
          ) : (
            <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white/80">Code Tasks — Tick to Queue for Brief</p>
                  <p className="text-[10px] text-white/30 mt-0.5">improvement · bug · blocker — these need a dev brief to implement</p>
                </div>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-[#f97316]/15 border border-[#f97316]/25 text-[#f97316] whitespace-nowrap">
                  {sortedPages.length} pages
                </span>
              </div>
              {(["critical", "high", "medium", "low"] as TaskPriority[]).map((pri) => {
                const priPages = sortedPages.filter(([, { tasks: pts }]) =>
                  pts.sort((a, b) => PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order)[0]?.priority === pri
                );
                if (priPages.length === 0) return null;
                const pCfg = PRIORITY_CONFIG[pri];
                return (
                  <div key={pri}>
                    <div className={`px-4 py-1.5 flex items-center gap-2 border-b border-white/4 ${pCfg.bg}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${pCfg.dot}`} />
                      <span className={`text-[9px] font-black uppercase tracking-widest ${pCfg.color}`}>{pCfg.label} Priority</span>
                      <span className="text-[9px] text-[var(--color-ink-faint)] ml-auto">{priPages.length} page{priPages.length !== 1 ? "s" : ""}</span>
                    </div>
                    {priPages.map(([pageLabel, { route, tasks: pageTasks }]) => (
                      <PageTaskGroup key={pageLabel} pageLabel={pageLabel} route={route} tasks={pageTasks}
                        queuedIds={queuedIds} onToggle={handleToggle} onQueueAll={handleQueueAll} onClearPage={handleClearPage} />
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* ── Manual checklist ── */
        <div className="flex flex-col gap-4">
          <div className="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-4 py-3 flex items-start gap-3">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 flex-shrink-0">
              <i className="ri-user-line text-[var(--color-warning)] text-sm" />
            </div>
            <div>
              <p className="text-xs font-bold text-[var(--color-ink)]">Your homework — no brief needed</p>
              <p className="text-[10px] text-white/35 mt-0.5 leading-relaxed">
                These are audit and content tasks — things only you can do. Read through pages, verify content, check links, get expert sign-off. Tick each one when you&apos;ve done it manually.
              </p>
            </div>
          </div>

          {Object.keys(manualGrouped).length === 0 ? (
            <div className="text-center py-12 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl">
              <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-3xl mb-3 block" />
              <p className="text-white/50 text-sm font-semibold">All manual tasks done</p>
              <p className="text-white/25 text-xs mt-1">Nothing left to check or audit</p>
            </div>
          ) : (
            Object.entries(manualGrouped)
              .sort(([, a], [, b]) => {
                const aTop = a.tasks.sort((x, y) => PRIORITY_CONFIG[x.priority].order - PRIORITY_CONFIG[y.priority].order)[0]?.priority ?? "low";
                const bTop = b.tasks.sort((x, y) => PRIORITY_CONFIG[x.priority].order - PRIORITY_CONFIG[y.priority].order)[0]?.priority ?? "low";
                return PRIORITY_CONFIG[aTop].order - PRIORITY_CONFIG[bTop].order;
              })
              .map(([pageLabel, { route, tasks: pageTasks }]) => {
                const topPri = pageTasks.sort((a, b) => PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order)[0]?.priority ?? "low";
                const pCfg = PRIORITY_CONFIG[topPri];
                return (
                  <div key={pageLabel} className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${pCfg.dot}`} />
                      <span className="text-sm font-bold text-white/80 flex-1">{pageLabel}</span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>
                        {pCfg.label}
                      </span>
                      {route && (
                        <Link to={route} target="_blank"
                          className="text-[10px] text-[var(--color-ink-faint)] hover:text-[#f97316] transition-colors flex items-center gap-0.5 cursor-pointer whitespace-nowrap">
                          <i className="ri-external-link-line text-[9px]" /> Open
                        </Link>
                      )}
                      <span className="text-[10px] text-white/25">{pageTasks.length} task{pageTasks.length !== 1 ? "s" : ""}</span>
                    </div>
                    {pageTasks.map((t) => (
                      <ManualTaskRow key={t.id} task={t} onDone={handleManualDone} />
                    ))}
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* ── Floating toolbar (code section only) ── */}
      {activeSection === "code" && (
        <QueueToolbar count={queuedTasks.length} onGenerate={() => setShowBrief(true)} onClear={handleClearAll} />
      )}

      {/* ── Brief modal ── */}
      {showBrief && (
        <BriefModal tasks={queuedTasks} onClose={() => setShowBrief(false)} onMarkDone={handleMarkDone} />
      )}
    </div>
  );
}
