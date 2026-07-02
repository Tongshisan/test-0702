import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

type TaskPriority = "critical" | "high" | "medium" | "low";
type TaskStatus   = "todo" | "in_progress" | "done" | "wont_do";
type TaskCategory = "improvement" | "content" | "bug" | "blocker" | "audit";
type ReviewStatus = "not_started" | "in_review" | "approved";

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

interface PageVerification {
  id?: string;
  page: string;
  page_label: string;
  verified_at?: string;
  verified_by?: string;
  notes?: string;
}

// ── Config ────────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<TaskPriority, {
  label: string; color: string; bg: string; border: string; dot: string; order: number;
}> = {
  critical: { label: "Critical", color: "text-[var(--color-danger)]",    bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",    dot: "bg-[var(--color-danger)]",    order: 0 },
  high:     { label: "High",     color: "text-[#f97316]",  bg: "bg-[#f97316]/10",  border: "border-[#f97316]/25",  dot: "bg-[#f97316]",  order: 1 },
  medium:   { label: "Medium",   color: "text-[var(--color-warning)]",  bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",  dot: "bg-[var(--color-warning)]",  order: 2 },
  low:      { label: "Low",      color: "text-[var(--color-ink-faint)]",   bg: "bg-[var(--color-surface-alt)]",       border: "border-[var(--color-border)]",      dot: "bg-[var(--color-border)]",   order: 3 },
};

const CATEGORY_CONFIG: Record<TaskCategory, { label: string; icon: string; color: string }> = {
  improvement: { label: "Improvement", icon: "ri-arrow-up-circle-line", color: "text-[#f97316]" },
  content:     { label: "Content",     icon: "ri-file-text-line",       color: "text-[var(--color-success)]" },
  bug:         { label: "Bug",         icon: "ri-bug-line",             color: "text-[var(--color-danger)]" },
  blocker:     { label: "Blocker",     icon: "ri-alarm-warning-line",   color: "text-[var(--color-danger)]" },
  audit:       { label: "Audit",       icon: "ri-search-eye-line",      color: "text-[var(--color-warning)]" },
};

const REVIEW_STATUS_CONFIG: Record<ReviewStatus, { label: string; icon: string; color: string; bg: string; border: string }> = {
  not_started: { label: "Not Reviewed", icon: "ri-circle-line",       color: "text-[var(--color-ink-faint)]",    bg: "bg-[var(--color-surface-alt)]",        border: "border-[var(--color-border)]" },
  in_review:   { label: "In Review",    icon: "ri-eye-line",          color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" },
  approved:    { label: "Approved",     icon: "ri-check-double-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]" },
};

// Static recommendations per page (from ContentReviewTab)
const PAGE_RECOMMENDATIONS: Record<string, {
  priority: "critical" | "high" | "medium" | "low";
  recommendations: string[];
  todoIfNotFinal: string[];
}> = {
  "electrical-basics": {
    priority: "high",
    recommendations: [
      "Verify all voltage/current examples use correct Australian standards",
      "Check that lithium vs AGM comparisons reflect current market pricing",
      "Ensure the safety chapter covers AS/NZS 3000 wiring rules",
      "Add a 'what to read next' link at the end of each chapter",
      "Confirm all diagrams match the actual component wizard outputs",
    ],
    todoIfNotFinal: [
      "Read through all 18 chapters end-to-end",
      "Flag any calculations that need expert sign-off",
      "Check all internal links still resolve correctly",
      "Verify glossary terms match the /glossary page definitions",
    ],
  },
  "electrical-deep-dive": {
    priority: "high",
    recommendations: [
      "All cable sizing tables must reference AS/NZS 3008.1.1",
      "Derating factors should match the cable checker tool outputs exactly",
      "MPPT sizing examples should use real products from the component database",
      "Add worked examples for common system sizes (100Ah, 200Ah, 400Ah)",
      "Cross-reference with the Component Wizard results step",
    ],
    todoIfNotFinal: [
      "Have an electrician verify all derating calculations",
      "Check MPPT sizing formulas against manufacturer specs",
      "Ensure all product references exist in the product database",
      "Verify BMS specs are current for top-selling batteries",
    ],
  },
  "guides": {
    priority: "high",
    recommendations: [
      "Each guide should have a difficulty rating and estimated time",
      "Add tool/parts lists at the start of each installation guide",
      "Ensure safety warnings are prominent and consistent across all guides",
      "Link each guide to relevant products in the component database",
      "Add a 'common mistakes' section to the top 5 most-read guides",
    ],
    todoIfNotFinal: [
      "Audit all 20+ guides for accuracy",
      "Check that step photos/diagrams are clear and correctly labelled",
      "Verify all product links resolve to real products",
      "Test that the guide search returns relevant results",
    ],
  },
  "site-guide": {
    priority: "critical",
    recommendations: [
      "Must match the current 4-step flow exactly — any drift here confuses new users",
      "Add screenshots of each step from the actual app",
      "Include a 'what happens next' section after each step",
      "Link directly to each tool from the relevant section",
      "Add a FAQ section for the most common onboarding questions",
    ],
    todoIfNotFinal: [
      "Walk through the entire 4-step flow yourself and compare to the guide",
      "Update any screenshots that show old UI",
      "Verify all links in the guide go to the correct pages",
      "Check the guide matches what the onboarding modal says",
    ],
  },
  "troubleshooting": {
    priority: "medium",
    recommendations: [
      "Add a quick-diagnosis flowchart at the top",
      "Link each issue to the relevant community Q&A threads",
      "Include voltage readings that indicate each fault condition",
      "Add a 'when to call an electrician' section",
      "Cross-reference with the cable checker and component wizard",
    ],
    todoIfNotFinal: [
      "Verify all diagnostic steps are technically accurate",
      "Check that fault descriptions match real-world symptoms",
      "Add any new fault types reported in community Q&A",
    ],
  },
  "faq": {
    priority: "medium",
    recommendations: [
      "Pull the top 10 most-asked community questions and add them",
      "Ensure pricing FAQs reflect current market rates",
      "Add a 'can I do this myself?' section for DIY vs professional install",
      "Link each FAQ answer to the relevant deep-dive content",
      "Add schema.org FAQPage markup for SEO",
    ],
    todoIfNotFinal: [
      "Read all 40+ answers and check for accuracy",
      "Update any answers that reference old product names or prices",
      "Check that all internal links still work",
    ],
  },
  "buyers-guide": {
    priority: "medium",
    recommendations: [
      "Ensure all recommended products exist in the component database",
      "Add price ranges that reflect current market (mid-2025)",
      "Include a 'best for budget / best for quality' breakdown per category",
      "Link each recommendation to the compare tool",
      "Add a 'what to avoid' section for common cheap products with issues",
    ],
    todoIfNotFinal: [
      "Verify all product recommendations are still available",
      "Update pricing to reflect current market",
      "Check that brand recommendations align with verified partners",
    ],
  },
  "regulations": {
    priority: "medium",
    recommendations: [
      "Verify AS/NZS 3000 references are current edition",
      "Add state-by-state AU variations (QLD, NSW, VIC differ on some rules)",
      "Include a 'what needs a licensed electrician' summary box",
      "Add links to official standards bodies for each region",
      "Note any recent regulatory changes (2024-2025)",
    ],
    todoIfNotFinal: [
      "Have a licensed electrician verify all AU/NZ content",
      "Check EU and USA sections against current standards",
      "Verify Marine standards are current (ABYC, ISO 13297)",
    ],
  },
  "glossary": {
    priority: "low",
    recommendations: [
      "Ensure all terms used in Electrical 101 and Deep Dive are defined here",
      "Add abbreviations section (SOC, BMS, MPPT, PWM, etc.)",
      "Link glossary terms back to the relevant content pages",
      "Check definitions match industry-standard usage",
    ],
    todoIfNotFinal: [
      "Cross-reference with Electrical 101 and Deep Dive for missing terms",
      "Verify all definitions are technically accurate",
    ],
  },
};

const CODE_CATEGORIES: TaskCategory[] = ["improvement", "bug", "blocker"];
const MANUAL_CATEGORIES: TaskCategory[] = ["audit", "content"];

function isCodeTask(cat: TaskCategory) { return CODE_CATEGORIES.includes(cat); }

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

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
    await supabase
      .from("project_tasks")
      .update({
        status: "done",
        completed_at: new Date().toISOString(),
        completed_by: "ai",
        updated_at: new Date().toISOString(),
      })
      .in("id", tasks.map((t) => t.id));
    setMarking(false);
    setMarked(true);
    setTimeout(() => { onMarkDone(); onClose(); }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <p className="text-sm font-extrabold text-white">Dev Session Brief</p>
            <p className="text-[10px] text-white/35 mt-0.5">
              {tasks.length} task{tasks.length !== 1 ? "s" : ""} across {Object.keys(grouped).length} page{Object.keys(grouped).length !== 1 ? "s" : ""} — copy and paste into the chat
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer">
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/6 flex flex-col gap-1.5 max-h-36 overflow-y-auto">
          {Object.entries(grouped).map(([page, pageTasks]) => {
            const topPri = [...pageTasks].sort((a, b) => PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order)[0].priority;
            const pCfg = PRIORITY_CONFIG[topPri];
            return (
              <div key={page} className="flex items-center gap-2">
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border flex-shrink-0 ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>
                  {pCfg.label}
                </span>
                <span className="text-xs font-semibold text-[var(--color-ink)] flex-1">{page}</span>
                <span className="text-[10px] text-white/30">{pageTasks.length} task{pageTasks.length !== 1 ? "s" : ""}</span>
              </div>
            );
          })}
        </div>

        <div className="flex-1 overflow-hidden flex flex-col px-5 py-4 gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Generated Prompt</p>
            <p className="text-[10px] text-[var(--color-ink-faint)]">Copy → paste into the chat below</p>
          </div>
          <textarea
            ref={textRef}
            readOnly
            value={prompt}
            className="flex-1 min-h-[180px] bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4 text-[11px] text-[var(--color-ink-muted)] font-mono leading-relaxed resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
          />
        </div>

        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[10px] text-[var(--color-ink-faint)] max-w-xs leading-relaxed">
            Paste into the chat — AI implements all tasks in order and confirms each one.
          </p>
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">
              Cancel
            </button>
            <button
              onClick={handleMarkAllDone}
              disabled={marking || marked}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                marked ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : "border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20"
              }`}
            >
              {marking ? <i className="ri-loader-4-line animate-spin text-xs" /> : marked ? <i className="ri-check-double-line text-xs" /> : <i className="ri-checkbox-circle-line text-xs" />}
              {marked ? "Marked Done!" : "Mark All Done"}
            </button>
            <button
              onClick={handleCopy}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                copied ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : "bg-[#f97316] text-white hover:bg-[#ea6c0a]"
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

// ── Audit Template ────────────────────────────────────────────────────────────

const AUDIT_TEMPLATE = {
  rawTitle: "Page Audit",
  rawDescription: `Run a full audit on this page covering:
- UX & Flow: navigation clarity, step logic, dead ends, confusing labels, call-to-action placement
- Content Accuracy: technical correctness, outdated info, missing context, gaps vs Electrical 101 / Deep Dive alignment
- Personalisation Hooks: where location data (state/region from user setups) could tailor content; where setup type (boat/van/caravan/4WD) could be used
- Cross-links: links to related tools (wizard, cable checker, loads planner); links to 101/Deep Dive where relevant
- Structure Alignment: consistent tone, depth, and layout with Electrical 101 and Deep Dive so pages feel connected
- Mobile: layout on small screens, any overflow or readability issues
- SEO: title tag, meta description, heading hierarchy, schema markup opportunities`,
  category: "audit" as TaskCategory,
  priority: "medium" as TaskPriority,
};

// ── Add / Edit Task Modal ─────────────────────────────────────────────────────

type RewriteState = "idle" | "loading" | "done" | "error";

function TaskModal({
  task,
  defaultPageLabel,
  defaultRoute,
  onClose,
  onSaved,
}: {
  task?: ProjectTask;
  defaultPageLabel?: string;
  defaultRoute?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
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

  // AI rewriter state
  const [showRewriter, setShowRewriter] = useState(false);
  const [rawTitle, setRawTitle] = useState("");
  const [rawDescription, setRawDescription] = useState("");
  const [rewriteState, setRewriteState] = useState<RewriteState>("idle");
  const [rewriteError, setRewriteError] = useState<string | null>(null);

  const handleAuditTemplate = () => {
    setRawTitle(AUDIT_TEMPLATE.rawTitle);
    setRawDescription(AUDIT_TEMPLATE.rawDescription);
    setShowRewriter(true);
  };

  const handleRewrite = async () => {
    if (!rawTitle.trim() && !rawDescription.trim()) return;
    setRewriteState("loading");
    setRewriteError(null);
    try {
      const res = await fetch(
        "https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/task-rewriter",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawTitle: rawTitle.trim(),
            rawDescription: rawDescription.trim(),
            pageLabel: form.page_label || "Unknown",
            route: form.route || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? "Rewrite failed");
      const r = data.result;
      setForm((f) => ({
        ...f,
        task:     r.task     ?? f.task,
        priority: r.priority ?? f.priority,
        category: r.category ?? f.category,
        notes:    r.notes    ?? f.notes,
      }));
      setRewriteState("done");
      // Show description in notes if present
      if (r.description) {
        setForm((f) => ({ ...f, notes: r.description }));
      }
      setTimeout(() => setShowRewriter(false), 800);
    } catch (err) {
      setRewriteState("error");
      setRewriteError(String(err));
    }
  };

  const handleSave = async () => {
    if (!form.page_label.trim() || !form.task.trim()) { setError("Page and task description are required."); return; }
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

          {/* ── AI Rewriter Panel ── */}
          {!isEdit && (
            <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
              {/* Header row */}
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-white/6">
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
                  <i className="ri-sparkling-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                </div>
                <p className="text-[10px] font-bold text-white/50 flex-1">AI Task Rewriter</p>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleAuditTemplate}
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                    style={{ border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)", background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" }}
                  >
                    <i className="ri-search-eye-line text-[9px]" />
                    Audit Template
                  </button>
                  <button
                    onClick={() => setShowRewriter((v) => !v)}
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold border border-[var(--color-border)] text-white/30 hover:text-[var(--color-ink-muted)] hover:border-white/20 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-edit-line text-[9px]" />
                    Write my own
                  </button>
                </div>
              </div>

              {/* Expandable input area */}
              {showRewriter && (
                <div className="px-3 py-3 flex flex-col gap-2.5">
                  <div>
                    <label className="text-[9px] font-bold text-white/30 uppercase tracking-widest block mb-1">Rough Title</label>
                    <input
                      type="text"
                      value={rawTitle}
                      onChange={(e) => setRawTitle(e.target.value)}
                      placeholder="e.g. Page Audit, Fix navigation, Add location content..."
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none transition-colors"
                      style={{ '--tw-ring-color': 'color-mix(in srgb, var(--color-warning) 40%, transparent)' } as React.CSSProperties}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-white/30 uppercase tracking-widest block mb-1">Your Notes <span className="text-[var(--color-ink-faint)] normal-case font-normal">(rough is fine)</span></label>
                    <textarea
                      value={rawDescription}
                      onChange={(e) => setRawDescription(e.target.value)}
                      placeholder="Write whatever comes to mind — Claude will structure it into a clean task with the right category, priority, and description..."
                      rows={4}
                      maxLength={1000}
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none transition-colors resize-none leading-relaxed"
                    />
                    <p className="text-[9px] text-white/15 mt-0.5 text-right">{rawDescription.length}/1000</p>
                  </div>
                  {rewriteError && (
                    <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-lg px-2.5 py-2">
                      <i className="ri-error-warning-line text-[var(--color-danger)] text-xs flex-shrink-0" />
                      <p className="text-[10px] text-[var(--color-danger)]">{rewriteError}</p>
                    </div>
                  )}
                  <button
                    onClick={handleRewrite}
                    disabled={rewriteState === "loading" || (!rawTitle.trim() && !rawDescription.trim())}
                    className={`flex items-center justify-center gap-2 w-full py-2 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      rewriteState === "done"
                        ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                        : "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]"
                    }`}
                  >
                    {rewriteState === "loading" && <i className="ri-loader-4-line animate-spin text-xs" />}
                    {rewriteState === "done" && <i className="ri-check-double-line text-xs" />}
                    {rewriteState === "idle" || rewriteState === "error" ? <i className="ri-sparkling-line text-xs" /> : null}
                    {rewriteState === "loading" ? "Claude is thinking..." : rewriteState === "done" ? "Fields updated!" : "Rewrite with Claude"}
                  </button>
                  <p className="text-[9px] text-[var(--color-ink-faint)] text-center leading-relaxed">
                    Claude will fill in the task, category, priority, and notes below — you can edit anything after.
                  </p>
                </div>
              )}

              {!showRewriter && (
                <div className="px-3 py-2">
                  <p className="text-[9px] text-[var(--color-ink-faint)] leading-relaxed">
                    Write rough notes and Claude will structure them into a clean task — or use the Audit Template for a full page review.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Standard fields ── */}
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

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Task <span className="text-[var(--color-danger)]">*</span></label>
              {rewriteState === "done" && (
                <span className="flex items-center gap-1 text-[9px] text-[var(--color-success)]">
                  <i className="ri-sparkling-line text-[9px]" />
                  AI filled this in
                </span>
              )}
            </div>
            <textarea value={form.task} onChange={(e) => setForm((f) => ({ ...f, task: e.target.value }))}
              placeholder="What needs to be done — be specific enough to execute without ambiguity"
              rows={3} maxLength={500}
              className={`w-full bg-[var(--color-surface-alt)] border rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none resize-none leading-relaxed transition-colors ${
                rewriteState === "done" ? "border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] focus:border-[color-mix(in_srgb,var(--color-success)_50%,transparent)]" : "border-[var(--color-border)] focus:border-[#f97316]/50"
              }`} />
            <p className="text-[10px] text-[var(--color-ink-faint)] mt-1 text-right">{form.task.length}/500</p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {(["priority", "status", "category"] as const).map((field) => (
              <div key={field}>
                <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">{field.charAt(0).toUpperCase() + field.slice(1)}</label>
                <select value={form[field]} onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
                  className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer">
                  {field === "priority" && (Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>)}
                  {field === "status" && (["todo", "in_progress", "done", "wont_do"] as TaskStatus[]).map((s) => <option key={s} value={s}>{s === "todo" ? "To Do" : s === "in_progress" ? "In Progress" : s === "done" ? "Done" : "Won\'t Do"}</option>)}
                  {field === "category" && (Object.keys(CATEGORY_CONFIG) as TaskCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_CONFIG[c].label}</option>)}
                </select>
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Notes <span className="text-[var(--color-ink-faint)]">(optional)</span></label>
              {rewriteState === "done" && (
                <span className="flex items-center gap-1 text-[9px] text-[var(--color-success)]">
                  <i className="ri-sparkling-line text-[9px]" />
                  AI filled this in
                </span>
              )}
            </div>
            <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Context, links, or anything useful for whoever implements this"
              rows={2} maxLength={500}
              className={`w-full bg-[var(--color-surface-alt)] border rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none resize-none transition-colors ${
                rewriteState === "done" ? "border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] focus:border-[color-mix(in_srgb,var(--color-success)_50%,transparent)]" : "border-[var(--color-border)] focus:border-[#f97316]/50"
              }`} />
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] rounded-lg px-3 py-2">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-xs" />
              <p className="text-xs text-[var(--color-danger)]">{error}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">Cancel</button>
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

// ── Single task row inside a page group ───────────────────────────────────────

function TaskRow({
  task,
  checked,
  onToggleCheck,
  onUpdated,
  onEdit,
}: {
  task: ProjectTask;
  checked: boolean;
  onToggleCheck: (t: ProjectTask) => void;
  onUpdated: () => void;
  onEdit: (t: ProjectTask) => void;
}) {
  const [toggling, setToggling] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const priCfg = PRIORITY_CONFIG[task.priority];
  const catCfg = CATEGORY_CONFIG[task.category];
  const isDone = task.status === "done";
  const needsCode = isCodeTask(task.category);

  const handleManualTick = async () => {
    if (isDone) {
      setToggling(true);
      await supabase.from("project_tasks").update({ status: "todo", updated_at: new Date().toISOString(), completed_at: null, completed_by: null }).eq("id", task.id);
      setToggling(false);
      onUpdated();
      return;
    }
    setConfirming(true);
  };

  const handleConfirmDone = async () => {
    setConfirming(false);
    setToggling(true);
    await supabase.from("project_tasks").update({ status: "done", updated_at: new Date().toISOString(), completed_at: new Date().toISOString(), completed_by: "human" }).eq("id", task.id);
    setToggling(false);
    onUpdated();
  };

  return (
    <div className={`flex items-start gap-3 px-4 py-2.5 hover:bg-white/[0.02] transition-colors group ${isDone ? "opacity-45" : ""}`}>

      {/* Checkbox (code tasks) or tick (manual tasks) */}
      <div className="flex-shrink-0 mt-0.5 w-5 h-5 flex items-center justify-center">
        {needsCode && !isDone ? (
          <button
            onClick={() => onToggleCheck(task)}
            className="cursor-pointer"
            title="Check to add to brief"
          >
            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
              checked ? "bg-[#f97316] border-[#f97316]" : "border-white/20 hover:border-[#f97316]/60"
            }`}>
              {checked && <i className="ri-check-line text-[8px] text-white" />}
            </div>
          </button>
        ) : (
          <button
            onClick={handleManualTick}
            disabled={toggling}
            className="cursor-pointer disabled:opacity-40"
            title={isDone ? "Mark as to-do" : "Mark as done — you completed this manually"}
          >
            {toggling
              ? <i className="ri-loader-4-line text-white/30 text-sm animate-spin" />
              : isDone
                ? <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm" />
                : <i className="ri-checkbox-blank-circle-line text-[var(--color-ink-faint)] hover:text-[var(--color-success)] text-sm transition-colors" />
            }
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`text-xs leading-snug ${isDone ? "line-through text-white/30" : "text-[var(--color-ink)]"}`}>{task.task}</p>

        {confirming && (
          <div className="mt-1.5 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-lg px-2.5 py-1.5">
            <i className="ri-question-line text-[var(--color-success)] text-xs flex-shrink-0" />
            <p className="text-[10px] text-white/55 flex-1">You completed this manually?</p>
            <button onClick={handleConfirmDone} className="text-[10px] font-bold text-[var(--color-success)] hover:text-[var(--color-success)] cursor-pointer whitespace-nowrap">Yes, done</button>
            <span className="text-white/15">·</span>
            <button onClick={() => setConfirming(false)} className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap">Cancel</button>
          </div>
        )}

        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>
            {priCfg.label}
          </span>
          <span className="flex items-center gap-0.5 text-[9px] text-[var(--color-ink-faint)]">
            <i className={`${catCfg.icon} ${catCfg.color} text-[9px]`} />
            {catCfg.label}
          </span>
          {needsCode && !isDone && (
            <span className="text-[9px] text-[#f97316]/50 flex items-center gap-0.5">
              <i className="ri-code-s-slash-line text-[9px]" />
              {checked ? "In brief" : "Tick to brief"}
            </span>
          )}
          {isDone && task.completed_at && (
            <span className="text-[9px] text-[var(--color-success)]/50 flex items-center gap-0.5">
              <i className="ri-check-line text-[9px]" />
              {task.completed_by === "ai" ? "AI" : "You"} · {timeAgo(task.completed_at)}
            </span>
          )}
          {task.notes && (
            <span className="text-[9px] text-[var(--color-ink-faint)] flex items-center gap-0.5" title={task.notes}>
              <i className="ri-sticky-note-line text-[9px]" />
              Note
            </span>
          )}
        </div>
      </div>

      {/* Edit */}
      <button
        onClick={() => onEdit(task)}
        className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/8 text-[var(--color-ink-faint)] hover:text-white/50 transition-all cursor-pointer opacity-0 group-hover:opacity-100 flex-shrink-0"
      >
        <i className="ri-pencil-line text-[10px]" />
      </button>
    </div>
  );
}

// ── Recommendations panel ─────────────────────────────────────────────────────

function RecommendationsPanel({
  pageId,
  verification,
  onSaveVerification,
}: {
  pageId: string;
  verification: PageVerification | null;
  onSaveVerification: (pageId: string, notes: string, status: ReviewStatus) => Promise<void>;
}) {
  const recs = PAGE_RECOMMENDATIONS[pageId];
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<ReviewStatus>("not_started");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  useEffect(() => {
    if (!verification) { setStatus("not_started"); setNotes(""); return; }
    if (verification.verified_at) {
      const match = verification.notes?.match(/^\[(\w+)\]/);
      setStatus((match?.[1] as ReviewStatus) ?? "approved");
    }
    setNotes(verification.notes?.replace(/^\[\w+\]\s*/, "") ?? "");
  }, [verification]);

  if (!recs) return null;

  const sCfg = REVIEW_STATUS_CONFIG[status];

  const handleSave = async () => {
    setSaving(true);
    await onSaveVerification(pageId, notes, status);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="border-t border-white/5 bg-white/[0.01]">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-2 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
      >
        <i className="ri-star-line text-[var(--color-warning)]/60 text-[10px]" />
        <span className="text-[10px] font-bold text-white/35 flex-1">Recommendations &amp; Review</span>
        <span className={`flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${sCfg.bg} ${sCfg.border} ${sCfg.color}`}>
          <i className={`${sCfg.icon} text-[9px]`} />
          {sCfg.label}
        </span>
        <i className={`ri-arrow-down-s-line text-[var(--color-ink-faint)] text-xs transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-3">
          {/* Two columns: todo + recs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <p className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest mb-1.5">If Not Yet Approved</p>
              <div className="flex flex-col gap-1">
                {recs.todoIfNotFinal.map((todo, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <div className="w-3.5 h-3.5 rounded border border-[var(--color-border)] flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[7px] text-[var(--color-ink-faint)] font-bold">{i + 1}</span>
                    </div>
                    <p className="text-[10px] text-[var(--color-ink-muted)] leading-relaxed">{todo}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest mb-1.5">Recommendations</p>
              <div className="flex flex-col gap-1">
                {recs.recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <i className="ri-arrow-right-s-line text-[#f97316]/50 text-xs flex-shrink-0 mt-0.5" />
                    <p className="text-[10px] text-[var(--color-ink-muted)] leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Review status + notes */}
          <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest flex-1">Review Notes</p>
              {/* Status dropdown */}
              <div className="relative">
                <button
                  onClick={() => setStatusOpen((v) => !v)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold border cursor-pointer ${sCfg.bg} ${sCfg.border} ${sCfg.color}`}
                >
                  <i className={`${sCfg.icon} text-[9px]`} />
                  {sCfg.label}
                  <i className="ri-arrow-down-s-line text-[9px] opacity-60" />
                </button>
                {statusOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setStatusOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 z-20 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl overflow-hidden min-w-[140px]">
                      {(["not_started", "in_review", "approved"] as ReviewStatus[]).map((s) => {
                        const c = REVIEW_STATUS_CONFIG[s];
                        return (
                          <button key={s} onClick={() => { setStatus(s); setStatusOpen(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2 text-[10px] font-semibold cursor-pointer hover:bg-[var(--color-surface-alt)] whitespace-nowrap ${s === status ? c.color : "text-[var(--color-ink-muted)]"}`}>
                            <i className={`${c.icon} text-[10px]`} />
                            {c.label}
                            {s === status && <i className="ri-check-line text-[10px] ml-auto" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add review notes — what you checked, what needs fixing..."
              rows={2}
              maxLength={500}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-[10px] text-[var(--color-ink-muted)] placeholder-[var(--color-ink-faint)] resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
            />
            <div className="flex justify-end">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {saving ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : saved ? <i className="ri-check-line text-[10px]" /> : <i className="ri-save-line text-[10px]" />}
                {saved ? "Saved!" : "Save Review"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page Group ────────────────────────────────────────────────────────────────

function PageGroup({
  pageLabel,
  route,
  tasks,
  checkedIds,
  onToggleCheck,
  onUpdated,
  onEdit,
  onAddTask,
  onCheckAll,
  onClearPage,
  verification,
  onSaveVerification,
  defaultExpanded,
}: {
  pageLabel: string;
  route: string | null;
  tasks: ProjectTask[];
  checkedIds: Set<string>;
  onToggleCheck: (t: ProjectTask) => void;
  onUpdated: () => void;
  onEdit: (t: ProjectTask) => void;
  onAddTask: (label: string, route: string | null) => void;
  onCheckAll: (tasks: ProjectTask[]) => void;
  onClearPage: (tasks: ProjectTask[]) => void;
  verification: PageVerification | null;
  onSaveVerification: (pageId: string, notes: string, status: ReviewStatus) => Promise<void>;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const activeTasks = tasks.filter((t) => t.status !== "done" && t.status !== "wont_do");
  const doneTasks   = tasks.filter((t) => t.status === "done");
  const codeTasks   = activeTasks.filter((t) => isCodeTask(t.category));
  const checkedCount = codeTasks.filter((t) => checkedIds.has(t.id)).length;

  const topPriority = activeTasks.sort((a, b) => PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order)[0]?.priority;
  const priCfg = topPriority ? PRIORITY_CONFIG[topPriority] : null;
  const allDone = activeTasks.length === 0 && tasks.length > 0;

  // Derive page ID from route for recommendations lookup
  const pageId = route ? route.replace(/^\//, "") : pageLabel.toLowerCase().replace(/\s+/g, "-");
  const hasRecs = !!PAGE_RECOMMENDATIONS[pageId];

  // Review status
  const reviewStatus: ReviewStatus = (() => {
    if (!verification?.verified_at) return "not_started";
    const match = verification.notes?.match(/^\[(\w+)\]/);
    return (match?.[1] as ReviewStatus) ?? "approved";
  })();
  const rsCfg = REVIEW_STATUS_CONFIG[reviewStatus];

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${allDone ? "border-[color-mix(in_srgb,var(--color-success)_15%,transparent)]" : "border-[var(--color-border)]"}`}>
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
      >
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
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)]">All done</span>
            )}
            {hasRecs && (
              <span className={`flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${rsCfg.bg} ${rsCfg.border} ${rsCfg.color}`}>
                <i className={`${rsCfg.icon} text-[9px]`} />
                {rsCfg.label}
              </span>
            )}
          </div>
        </div>

        {/* Brief badge — always visible when items checked */}
        {checkedCount > 0 && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f97316]/15 border border-[#f97316]/30 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
            <i className="ri-code-s-slash-line text-[#f97316] text-[9px]" />
            <span className="text-[9px] font-black text-[#f97316]">{checkedCount} in brief</span>
          </div>
        )}

        {/* Progress */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1">
            <div className="w-14 h-1.5 bg-white/8 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${allDone ? "bg-[var(--color-success)]" : "bg-[#f97316]"}`}
                style={{ width: `${tasks.length > 0 ? (doneTasks.length / tasks.length) * 100 : 0}%` }}
              />
            </div>
            <span className="text-[10px] text-white/25 whitespace-nowrap">{doneTasks.length}/{tasks.length}</span>
          </div>
          {route && (
            <Link to={route} target="_blank" onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-[var(--color-ink-faint)] hover:text-[#f97316] transition-colors cursor-pointer">
              <i className="ri-external-link-line text-[9px]" />
            </Link>
          )}
          <i className={`ri-arrow-down-s-line text-white/25 text-sm transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-white/5">
          {/* Tasks */}
          <div className="divide-y divide-white/[0.03]">
            {[...tasks]
              .sort((a, b) => {
                const aActive = a.status === "todo" || a.status === "in_progress";
                const bActive = b.status === "todo" || b.status === "in_progress";
                if (aActive && !bActive) return -1;
                if (!aActive && bActive) return 1;
                return PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order;
              })
              .map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  checked={checkedIds.has(t.id)}
                  onToggleCheck={onToggleCheck}
                  onUpdated={onUpdated}
                  onEdit={onEdit}
                />
              ))}
          </div>

          {/* Footer actions */}
          <div className="px-4 py-2 border-t border-white/5 flex items-center gap-3 flex-wrap">
            <button
              onClick={() => onAddTask(pageLabel, route)}
              className="flex items-center gap-1 text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-add-line text-[10px]" />
              Add task
            </button>
            {codeTasks.length > 0 && (
              <>
                <span className="text-white/10">·</span>
                {checkedCount < codeTasks.length ? (
                  <button
                    onClick={() => onCheckAll(codeTasks)}
                    className="text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Check all code tasks
                  </button>
                ) : (
                  <button
                    onClick={() => onClearPage(codeTasks)}
                    className="text-[10px] text-white/25 hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Uncheck all
                  </button>
                )}
              </>
            )}
          </div>

          {/* Recommendations panel */}
          {hasRecs && (
            <RecommendationsPanel
              pageId={pageId}
              verification={verification}
              onSaveVerification={onSaveVerification}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ── Completed This Week ───────────────────────────────────────────────────────

function CompletedThisWeek({ tasks }: { tasks: ProjectTask[] }) {
  const [expanded, setExpanded] = useState(false);
  const preview = tasks.slice(0, 3);
  const rest = tasks.slice(3);
  const byAi = tasks.filter((t) => t.completed_by === "ai").length;
  const byHuman = tasks.filter((t) => t.completed_by === "human").length;

  return (
    <div className="bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[color-mix(in_srgb,var(--color-success)_10%,transparent)]">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] flex-shrink-0">
          <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-[var(--color-success)]">{tasks.length} task{tasks.length !== 1 ? "s" : ""} completed this week</p>
          <p className="text-[10px] text-white/30 mt-0.5">
            {byAi > 0 && `${byAi} by AI`}{byAi > 0 && byHuman > 0 && " · "}{byHuman > 0 && `${byHuman} by you`}
          </p>
        </div>
        <button onClick={() => setExpanded((v) => !v)} className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap flex items-center gap-1">
          {expanded ? "Hide" : "Show all"}
          <i className={`ri-arrow-down-s-line text-xs transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>
      <div className="divide-y divide-emerald-500/8">
        {(expanded ? tasks : preview).map((t) => (
          <div key={t.id} className="flex items-start gap-3 px-4 py-2.5">
            <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-white/45 leading-snug line-through decoration-white/20">{t.task}</p>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-[9px] text-white/25">{t.page_label}</span>
                <span className="text-[9px] text-[var(--color-success)]/50 ml-auto">{t.completed_by === "ai" ? "AI" : "You"} · {timeAgo(t.completed_at!)}</span>
              </div>
            </div>
          </div>
        ))}
        {!expanded && rest.length > 0 && (
          <button onClick={() => setExpanded(true)} className="w-full px-4 py-2 text-[10px] text-white/25 hover:text-[var(--color-success)] cursor-pointer text-left transition-colors">
            + {rest.length} more
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function UnifiedWorkBoardTab() {
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifications, setVerifications] = useState<Record<string, PageVerification>>({});
  const [filterStatus, setFilterStatus] = useState<TaskStatus | "all">("todo");
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">("all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | undefined>();
  const [addingToPage, setAddingToPage] = useState<{ label: string; route: string | null } | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [showBrief, setShowBrief] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [tasksRes, verifRes] = await Promise.all([
      supabase.from("project_tasks").select("*").order("sort_order").order("priority"),
      supabase.from("page_verifications").select("*"),
    ]);
    if (tasksRes.data) setTasks(tasksRes.data as ProjectTask[]);
    if (verifRes.data) {
      const map: Record<string, PageVerification> = {};
      verifRes.data.forEach((v) => { map[v.page] = v; });
      setVerifications(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const handleUpdated = useCallback(() => { fetchAll(); showToast("Task updated"); }, [fetchAll, showToast]);
  const handleEdit = useCallback((t: ProjectTask) => { setEditingTask(t); setShowModal(true); }, []);
  const handleAddToPage = useCallback((label: string, route: string | null) => { setAddingToPage({ label, route }); setEditingTask(undefined); setShowModal(true); }, []);
  const handleModalClose = useCallback(() => { setShowModal(false); setEditingTask(undefined); setAddingToPage(null); }, []);
  const handleModalSaved = useCallback(() => { fetchAll(); showToast("Task saved"); }, [fetchAll, showToast]);

  const handleToggleCheck = useCallback((t: ProjectTask) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(t.id)) { next.delete(t.id); } else { next.add(t.id); }
      return next;
    });
  }, []);

  const handleCheckAll = useCallback((pageTasks: ProjectTask[]) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      pageTasks.forEach((t) => next.add(t.id));
      return next;
    });
  }, []);

  const handleClearPage = useCallback((pageTasks: ProjectTask[]) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      pageTasks.forEach((t) => next.delete(t.id));
      return next;
    });
  }, []);

  const handleBriefMarkDone = useCallback(() => {
    fetchAll();
    setCheckedIds(new Set());
    showToast("Tasks marked done");
  }, [fetchAll, showToast]);

  const handleSaveVerification = useCallback(async (pageId: string, notes: string, status: ReviewStatus) => {
    const existing = verifications[pageId];
    const payload = {
      page: pageId,
      page_label: pageId,
      verified_at: new Date().toISOString(),
      notes: `[${status}] ${notes}`.trim(),
    };
    if (existing?.id) {
      await supabase.from("page_verifications").update(payload).eq("id", existing.id);
    } else {
      await supabase.from("page_verifications").insert(payload);
    }
    setVerifications((prev) => ({ ...prev, [pageId]: { ...payload, id: existing?.id } }));
    showToast("Review saved");
  }, [verifications, showToast]);

  // Filter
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

  const priorityOrder = ["critical", "high", "medium", "low"];
  const sortedPages = Object.entries(grouped).sort(([, a], [, b]) => {
    const aTop = a.tasks.filter((t) => t.status !== "done" && t.status !== "wont_do")
      .sort((x, y) => priorityOrder.indexOf(x.priority) - priorityOrder.indexOf(y.priority))[0]?.priority ?? "low";
    const bTop = b.tasks.filter((t) => t.status !== "done" && t.status !== "wont_do")
      .sort((x, y) => priorityOrder.indexOf(x.priority) - priorityOrder.indexOf(y.priority))[0]?.priority ?? "low";
    return priorityOrder.indexOf(aTop) - priorityOrder.indexOf(bTop);
  });

  // Stats
  const totalTodo       = tasks.filter((t) => t.status === "todo").length;
  const totalDone       = tasks.filter((t) => t.status === "done").length;
  const totalInProgress = tasks.filter((t) => t.status === "in_progress").length;
  const totalCritical   = tasks.filter((t) => t.priority === "critical" && t.status === "todo").length;

  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const completedThisWeek = tasks.filter((t) => t.status === "done" && t.completed_at && t.completed_at >= weekAgo)
    .sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime());

  // Checked tasks for brief
  const checkedTasks = tasks.filter((t) => checkedIds.has(t.id));

  return (
    <div className="flex flex-col gap-5 pb-8">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold text-white">Work Board</h3>
          <p className="text-[11px] text-white/35 mt-0.5">
            All tasks, recommendations, and reviews in one place. Tick code tasks to build a brief — manual tasks tick when you&apos;ve done them.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {checkedTasks.length > 0 && (
            <button
              onClick={() => setShowBrief(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-code-s-slash-line text-xs" />
              Generate Brief ({checkedTasks.length})
            </button>
          )}
          <button
            onClick={() => { setEditingTask(undefined); setAddingToPage(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border)] text-white/50 text-xs font-bold hover:text-white hover:border-white/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line text-xs" />
            Add Task
          </button>
        </div>
      </div>

      {/* ── Legend ── */}
      <div className="flex items-center gap-4 flex-wrap px-1">
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded border border-white/20 flex items-center justify-center">
            <i className="ri-check-line text-[8px] text-white/30" />
          </div>
          <span className="text-[10px] text-white/30">Code task — tick to add to brief</span>
        </div>
        <div className="flex items-center gap-1.5">
          <i className="ri-checkbox-blank-circle-line text-white/30 text-sm" />
          <span className="text-[10px] text-white/30">Manual task — tick when you&apos;ve done it</span>
        </div>
        <div className="flex items-center gap-1.5">
          <i className="ri-star-line text-[var(--color-warning)]/50 text-xs" />
          <span className="text-[10px] text-white/30">Expand row to see recommendations &amp; review</span>
        </div>
      </div>

      {/* ── Completed this week ── */}
      {completedThisWeek.length > 0 && <CompletedThisWeek tasks={completedThisWeek} />}

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "To Do",        value: totalTodo,       icon: "ri-checkbox-blank-circle-line", color: "var(--color-warning)", onClick: () => setFilterStatus("todo") },
          { label: "In Progress",  value: totalInProgress, icon: "ri-loader-3-line",              color: "var(--color-info)", onClick: () => setFilterStatus("in_progress") },
          { label: "Done",         value: totalDone,       icon: "ri-checkbox-circle-fill",       color: "var(--color-success)", onClick: () => setFilterStatus("done") },
          { label: "Critical Open",value: totalCritical,   icon: "ri-alarm-warning-line",         color: "var(--color-danger)", onClick: () => { setFilterStatus("todo"); setFilterPriority("critical"); } },
        ].map((s) => (
          <button key={s.label} onClick={s.onClick}
            className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-3 flex items-center gap-3 hover:border-[var(--color-border-light)] transition-all cursor-pointer text-left">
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
        <div className="flex items-center gap-2 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 flex-1 min-w-[180px]">
          <i className="ri-search-line text-white/25 text-xs" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or pages..."
            className="bg-transparent text-xs text-white placeholder-white/20 focus:outline-none flex-1" />
          {search && <button onClick={() => setSearch("")} className="text-white/25 hover:text-[var(--color-ink-muted)] cursor-pointer"><i className="ri-close-line text-xs" /></button>}
        </div>

        <div className="flex items-center gap-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg p-1">
          {(["all", "todo", "in_progress", "done"] as const).map((s) => (
            <button key={s} onClick={() => setFilterStatus(s)}
              className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${filterStatus === s ? "bg-[#f97316] text-white" : "text-white/35 hover:text-[var(--color-ink-muted)]"}`}>
              {s === "all" ? "All" : s === "todo" ? "To Do" : s === "in_progress" ? "In Progress" : "Done"}
            </button>
          ))}
        </div>

        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as TaskPriority | "all")}
          className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink-muted)] focus:outline-none cursor-pointer">
          <option value="all">All Priorities</option>
          {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>)}
        </select>

        {(filterStatus !== "todo" || filterPriority !== "all" || search) && (
          <button onClick={() => { setFilterStatus("todo"); setFilterPriority("all"); setSearch(""); }}
            className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap">Reset</button>
        )}

        <span className="text-[10px] text-[var(--color-ink-faint)] ml-auto whitespace-nowrap">
          {filtered.length} task{filtered.length !== 1 ? "s" : ""} · {sortedPages.length} page{sortedPages.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* ── Page groups ── */}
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
          {sortedPages.map(([pageLabel, { route, tasks: pageTasks }]) => {
            const pageId = route ? route.replace(/^\//, "") : pageLabel.toLowerCase().replace(/\s+/g, "-");
            return (
              <PageGroup
                key={pageLabel}
                pageLabel={pageLabel}
                route={route}
                tasks={pageTasks}
                checkedIds={checkedIds}
                onToggleCheck={handleToggleCheck}
                onUpdated={handleUpdated}
                onEdit={handleEdit}
                onAddTask={handleAddToPage}
                onCheckAll={handleCheckAll}
                onClearPage={handleClearPage}
                verification={verifications[pageId] ?? null}
                onSaveVerification={handleSaveVerification}
                defaultExpanded={pageTasks.some((t) => t.priority === "critical" || t.priority === "high")}
              />
            );
          })}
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

      {showBrief && (
        <BriefModal
          tasks={checkedTasks}
          onClose={() => setShowBrief(false)}
          onMarkDone={handleBriefMarkDone}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl pointer-events-none">
          <i className="ri-check-line" />
          {toast}
        </div>
      )}
    </div>
  );
}
