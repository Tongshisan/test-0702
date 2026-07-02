import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import type { OffGridSystem } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { getTaskTemplatesForRig, isTaskUnlocked } from "@/lib/taskTemplates";

const safeParseJson = (value: string | null) => {
  if (!value) return null;
  try { return JSON.parse(value); } catch { return null; }
};

const OFFLOAD_TIPS = [
  { icon: "ri-inbox-line", text: "Capture everything — ideas, tasks, parts, questions. Get them out of your head." },
  { icon: "ri-checkbox-line", text: "Clarify each item: what's the next action? If it's not actionable, trash it or incubate it." },
  { icon: "ri-calendar-line", text: "Use your calendar for hard deadlines and time-sensitive tasks only." },
  { icon: "ri-folder-line", text: "Organise by project or context — not by priority. Priority emerges from what's due next." },
  { icon: "ri-refresh-line", text: "Weekly review: clear the inbox, review projects, check waiting-fors, scan someday/maybe." },
];

interface Props {
  system: OffGridSystem;
  onSystemChanged: () => void;
}

export default function RigGTDTab({ system }: Props) {
  const { user } = useAuth();
  const access = useFeatureAccess("upgrade_planner");
  const isLoggedIn = !!user;
  const navigate = useNavigate();

  const [tasks, setTasks] = useState<string[]>([]);
  const [taskModal, setTaskModal] = useState<{ open: boolean; taskId?: string }>({ open: false });
  const [taskForm, setTaskForm] = useState({ title: "", priority: "medium" as const, due: "" });
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureText, setCaptureText] = useState("");
  const [captureType, setCaptureType] = useState("task");
  const [inboxCount, setInboxCount] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [nextActionDraft, setNextActionDraft] = useState("");
  const [nextActions, setNextActions] = useState<Record<string, string>>();
  const [projectNotes, setProjectNotes] = useState("");
  const [showWeeklyReview, setShowWeeklyReview] = useState(false);
  const [justCaptured, setJustCaptured] = useState(false);

  const taskTemplates = getTaskTemplatesForRig(system.type);
  const completedTasks = new Set(tasks);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`offgrid_gtd_tasks_${system.id}`);
      setTasks(safeParseJson(raw) ?? []);
    } catch { /* ignore */ }
  }, [system.id]);

  useEffect(() => {
    import("@/lib/gtdItems").then(({ loadNextActions }) => {
      loadNextActions(user?.id ?? null).then((map) => {
        if (map[system.id]) setNextActionDraft(map[system.id]);
        setNextActions(map);
      });
    });
  }, [user?.id, system.id]);

  useEffect(() => {
    import("@/lib/gtdItems").then(({ loadInbox }) => {
      loadInbox(user?.id ?? null).then((items) => {
        const unprocessed = items.filter((i) => i.status === "inbox" && !i.processed);
        setInboxCount(unprocessed.length);
      });
    });
  }, [user?.id]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`offgrid_project_notes_${system.id}`);
      setProjectNotes(saved ?? "");
    } catch { /* ignore */ }
  }, [system.id]);

  const saveTasks = useCallback(
    (next: string[]) => {
      setTasks(next);
      try {
        localStorage.setItem(`offgrid_gtd_tasks_${system.id}`, JSON.stringify(next));
      } catch { /* ignore */ }
    },
    [system.id]
  );

  const handleAddTask = () => {
    if (!taskForm.title.trim()) return;
    const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const taskItem = JSON.stringify({
      id,
      title: taskForm.title,
      priority: taskForm.priority,
      due: taskForm.due,
      createdAt: new Date().toISOString(),
    });
    const all = [...tasks, taskItem];
    saveTasks(all);
    setTaskModal({ open: false });
    setTaskForm({ title: "", priority: "medium", due: "" });
  };

  const handleToggleTask = (taskJson: string) => {
    const parsed = JSON.parse(taskJson);
    const isDone = tasks.some((t) => {
      const p = JSON.parse(t);
      return p.id === parsed.id && p.done;
    });
    const updated = tasks.map((t) => {
      const p = JSON.parse(t);
      if (p.id === parsed.id) return JSON.stringify({ ...p, done: !isDone });
      return t;
    });
    saveTasks(updated);
  };

  const handleDeleteTask = (taskJson: string) => {
    const parsed = JSON.parse(taskJson);
    saveTasks(tasks.filter((t) => JSON.parse(t).id !== parsed.id));
  };

  const handleSaveNextAction = async () => {
    const next = { ...nextActions, [system.id]: nextActionDraft };
    setNextActions(next);
    try {
      localStorage.setItem("offgrid_next_actions", JSON.stringify(next));
    } catch { /* ignore */ }
    if (user?.id) {
      const { saveNextActions } = await import("@/lib/gtdItems");
      saveNextActions(user.id, next);
    }
  };

  const handleSaveNotes = (val: string) => {
    setProjectNotes(val);
    try {
      localStorage.setItem(`offgrid_project_notes_${system.id}`, val);
    } catch { /* ignore */ }
  };

  const handleCapture = async () => {
    if (!captureText.trim()) return;
    if (user?.id) {
      const { saveGTDItemToCloud } = await import("@/lib/gtdItems");
      await saveGTDItemToCloud(user.id, {
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        item_type: "inbox",
        text: captureText,
        capture_type: captureType as "task" | "idea" | "question" | "part" | "note" | "decision",
        processed: false,
        created_at: new Date().toISOString(),
      });
    }
    setCaptureText("");
    setCaptureOpen(false);
    setInboxCount((c) => c + 1);
    setJustCaptured(true);
    setTimeout(() => setJustCaptured(false), 3000);
  };

  const loadProfiles = loadAllLoadProfiles();
  const lp = loadProfiles.find((p) => p.setupId === system.id) ?? loadProfiles[0] ?? null;
  const dcWh = lp?.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
  const acWh = lp?.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
  const totalWh = dcWh + acWh;

  const allTasks = tasks;
  const pendingTasks = allTasks.filter((t) => !JSON.parse(t).done);
  const doneTasks = allTasks.filter((t) => JSON.parse(t).done);
  const totalTemplateTasks = taskTemplates.length;
  const progress = totalTemplateTasks > 0 ? Math.round((doneTasks.length / totalTemplateTasks) * 100) : 0;

  if (!access.canAccess) {
    return (
      <UpgradePrompt
        variant="inline"
        feature="upgrade_planner"
        title="Offload Workflow is a Builder feature"
        description="Get things out of your head and into a system you trust. Capture ideas, define next actions, and track projects from today's wiring task to your ultimate off-grid vision."
        ctaLabel={isLoggedIn ? "Upgrade to Builder" : "Sign Up Free"}
        onClose={() => {}}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-black mb-1" style={{ color: "var(--color-ink)" }}>Offload Workflow</h2>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
            Capture, clarify, organise, and review. Every task finds its place.
          </p>
        </div>
        <button
          onClick={() => setCaptureOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-add-line" />Capture
        </button>
      </div>

      {/* Project identity + Next action */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl p-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2 mb-2">
            <i className="ri-file-text-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Project Notes</span>
          </div>
          <textarea
            value={projectNotes}
            onChange={(e) => handleSaveNotes(e.target.value)}
            placeholder="What is this project? Why are you building it? What does 'done' look like?"
            className="w-full text-xs bg-transparent resize-none focus:outline-none"
            style={{ color: "var(--color-ink)", minHeight: "80px" }}
            maxLength={500}
          />
          <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            {projectNotes.length}/500
          </p>
        </div>

        <div className="rounded-xl p-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2 mb-2">
            <i className="ri-arrow-right-circle-line text-xs" style={{ color: "var(--color-build)" }} />
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Next Action</span>
          </div>
          <input
            value={nextActionDraft}
            onChange={(e) => setNextActionDraft(e.target.value)}
            placeholder="What's the very next physical action?"
            className="w-full text-xs bg-transparent focus:outline-none"
            style={{ color: "var(--color-ink)" }}
          />
          <button
            onClick={handleSaveNextAction}
            className="mt-2 text-[10px] font-bold cursor-pointer"
            style={{ color: "var(--color-build)" }}
          >
            <i className="ri-save-line mr-1" />Save next action
          </button>
        </div>
      </div>

      {/* Offload Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Inbox", count: inboxCount, icon: "ri-inbox-line", onClick: () => navigate("/offload"), color: "var(--color-build)" },
          { label: "Waiting", count: null, icon: "ri-time-line", onClick: () => navigate("/offload?view=waiting"), color: "var(--color-warning)" },
          { label: "Someday", count: null, icon: "ri-archive-line", onClick: () => navigate("/offload?view=someday"), color: "var(--color-ink-muted)" },
          { label: "Completed", count: null, icon: "ri-check-double-line", onClick: () => navigate("/offload?view=completed"), color: "var(--color-success)" },
        ].map((item) => (
          <button
            key={item.label}
            onClick={item.onClick}
            className="rounded-xl p-3 text-left cursor-pointer transition-all border"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <div className="flex items-center gap-2 mb-1">
              <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</span>
            </div>
            <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>
              {item.count !== null ? item.count : "—"}
            </p>
          </button>
        ))}
      </div>

      {/* Inbox quick link + capture confirmation */}
      {justCaptured && (
        <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <i className="ri-check-line text-sm" style={{ color: "var(--color-success)" }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Captured!</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Your item is in the inbox. Want to process it now?</p>
          </div>
          <button
            onClick={() => navigate("/offload")}
            className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap text-white"
            style={{ background: "var(--color-learn)" }}
          >
            View Inbox
          </button>
        </div>
      )}

      {/* Offload tip */}
      <div className="rounded-xl p-4" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-build)12" }}>
            <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>Offload Tip</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {OFFLOAD_TIPS[Math.floor(Math.random() * OFFLOAD_TIPS.length)].text}
            </p>
          </div>
        </div>
      </div>

      {/* Weekly Review Nudge — unchanged */}
      <div className="flex items-center gap-3 rounded-xl p-4 border border-dashed" style={{ borderColor: "var(--color-border)" }}>
        <i className="ri-refresh-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Weekly Review</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Clear inbox, review projects, check waiting-fors, scan someday/maybe.</p>
        </div>
        <button
          onClick={() => setShowWeeklyReview(true)}
          className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border"
          style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
        >
          Start Review
        </button>
      </div>

      {/* Task list */}
      {allTasks.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
              Tasks ({pendingTasks.length} active)
            </p>
            <button
              onClick={() => setTaskModal({ open: true })}
              className="text-[10px] font-bold cursor-pointer"
              style={{ color: "var(--color-build)" }}
            >
              <i className="ri-add-line mr-1" />Add
            </button>
          </div>
          {allTasks.map((taskJson) => {
            const p = JSON.parse(taskJson);
            return (
              <div
                key={p.id}
                className="flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer"
                style={{
                  background: p.done ? "var(--color-surface-alt)" : "var(--color-card)",
                  borderColor: "var(--color-border)",
                  opacity: p.done ? 0.6 : 1,
                }}
                onClick={() => handleToggleTask(taskJson)}
              >
                <div
                  className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 border-2 transition-all"
                  style={{
                    borderColor: p.done ? "var(--color-success)" : "var(--color-border)",
                    background: p.done ? "var(--color-success)" : "transparent",
                  }}
                >
                  {p.done && <i className="ri-check-line text-[10px] text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: "var(--color-ink)", textDecoration: p.done ? "line-through" : "none" }}>
                    {p.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {p.priority && (
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{
                          background: p.priority === "high" ? "var(--color-danger)15" : p.priority === "medium" ? "var(--color-warning)15" : "var(--color-ink-faint)15",
                          color: p.priority === "high" ? "var(--color-danger)" : p.priority === "medium" ? "var(--color-warning)" : "var(--color-ink-faint)",
                        }}
                      >
                        {p.priority}
                      </span>
                    )}
                    {p.due && (
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                        Due {new Date(p.due).toLocaleDateString("en", { day: "numeric", month: "short" })}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteTask(taskJson); }}
                  className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  <i className="ri-delete-bin-line text-xs" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Task Modal */}
      {taskModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="rounded-2xl p-5 w-full max-w-sm mx-4" style={{ background: "var(--color-surface)" }}>
            <h3 className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>New Task</h3>
            <div className="flex flex-col gap-3">
              <input
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                placeholder="Task title"
                className="w-full px-3 py-2 rounded-lg text-xs border"
                style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
              />
              <div className="flex gap-2">
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as "high" | "medium" | "low" })}
                  className="flex-1 px-3 py-2 rounded-lg text-xs border"
                  style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <input
                  type="date"
                  value={taskForm.due}
                  onChange={(e) => setTaskForm({ ...taskForm, due: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg text-xs border"
                  style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={handleAddTask}
                  className="flex-1 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{ background: "var(--color-build)" }}
                >
                  Add Task
                </button>
                <button
                  onClick={() => setTaskModal({ open: false })}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Capture Modal */}
      {captureOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="rounded-2xl p-5 w-full max-w-sm mx-4" style={{ background: "var(--color-surface)" }}>
            <h3 className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>Capture to Inbox</h3>
            <div className="flex flex-col gap-3">
              <select
                value={captureType}
                onChange={(e) => setCaptureType(e.target.value)}
                className="px-3 py-2 rounded-lg text-xs border"
                style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
              >
                <option value="task">Task</option>
                <option value="idea">Idea</option>
                <option value="question">Question</option>
                <option value="part">Part to buy</option>
                <option value="note">Note</option>
                <option value="decision">Decision</option>
              </select>
              <textarea
                value={captureText}
                onChange={(e) => setCaptureText(e.target.value)}
                placeholder="What's on your mind?"
                className="w-full px-3 py-2 rounded-lg text-xs border resize-none"
                style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)", minHeight: "80px" }}
                maxLength={500}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleCapture}
                  className="flex-1 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{ background: "var(--color-build)" }}
                >
                  Capture
                </button>
                <button
                  onClick={() => setCaptureOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Weekly Review Modal — unchanged */}
      {showWeeklyReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="rounded-2xl p-5 w-full max-w-md mx-4" style={{ background: "var(--color-surface)" }}>
            <h3 className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>Weekly Review</h3>
            <div className="flex flex-col gap-2 mb-4">
              {[
                "Clear your inbox — process every uncaptured item",
                "Review projects — check status, add next actions",
                "Review waiting-fors — follow up on pending items",
                "Review someday/maybe — promote or delete",
                "Review goals — are your projects aligned?",
              ].map((item) => (
                <label key={item} className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" className="mt-0.5" />
                  <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{item}</span>
                </label>
              ))}
            </div>
            <button
              onClick={() => setShowWeeklyReview(false)}
              className="w-full py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
              style={{ background: "var(--color-build)" }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}