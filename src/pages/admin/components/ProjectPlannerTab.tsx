import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import DevCommandsTab, { getPageDevCommands, DEV_COMMANDS } from "@/pages/admin/components/DevCommandsTab";
import DecisionLogTab from "@/pages/admin/components/DecisionLogTab";
import SuggestionsTab from "@/pages/admin/components/SuggestionsTab";

// ── Types ─────────────────────────────────────────────────────────────────────

type FeatureStatus = "live" | "in_review" | "in_progress" | "coming_soon";
type TaskPriority  = "critical" | "high" | "medium" | "low";
type TaskStatus    = "todo" | "in_progress" | "done" | "wont_do";
type TaskCategory  = "improvement" | "content" | "bug" | "blocker" | "audit";
type ReviewStatus  = "not_started" | "in_review" | "approved";

interface Feature {
  id: string;
  label: string;
  description: string;
  category: string;
  status: FeatureStatus;
  sort_order: number;
  updated_at?: string;
}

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

const FEATURE_STATUS_CONFIG: Record<FeatureStatus, {
  label: string; icon: string; color: string;
  bg: string; border: string; dot: string; barColor: string;
}> = {
  live:        { label: "Live",        icon: "ri-check-double-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", dot: "bg-[var(--color-success)]",  barColor: "var(--color-success)" },
  in_review:   { label: "In Review",   icon: "ri-eye-line",          color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",   dot: "bg-[var(--color-warning)]",   barColor: "var(--color-warning)" },
  in_progress: { label: "In Progress", icon: "ri-loader-3-line",     color: "text-[#f97316]",   bg: "bg-[#f97316]/12",   border: "border-[#f97316]/25",   dot: "bg-[#f97316]",   barColor: "#f97316" },
  coming_soon: { label: "Coming Soon", icon: "ri-time-line",         color: "text-[var(--color-ink-faint)]",    bg: "bg-[var(--color-surface-alt)]",        border: "border-[var(--color-border)]",       dot: "bg-[var(--color-ink-faint)]",    barColor: "var(--color-border)" },
};

const FEATURE_STATUS_ORDER: FeatureStatus[] = ["live", "in_review", "in_progress", "coming_soon"];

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

// ── Static data ───────────────────────────────────────────────────────────────

const FEATURE_ROUTE_MAP: Record<string, string> = {
  "Load Planner":          "/rigs",
  "Component Wizard":         "/component-wizard",
  "Cable & Fuse Checker":     "/cable-checker",
  "Solar Panel Checker":      "/panel-checker",
  "Battery Bank Calculator":  "/battery-bank",
  "Inverter Load Planner":    "/inverter-load-plan",
  "My Systems":               "/my-systems",
  "Locations & Solar":        "/rigs",
  "Community Q&A":            "/community",
  "Community Builds":         "/community-rigs",
  "Price Tracker":            "/price-tracker",
  "Trip Mode":                "/trip-mode",
  "Usage Tracker":            "/usage-tracker",
  "Upgrade Planner":          "/upgrade-planner",
  "Electrical 101":           "/electrical-basics",
  "Electrical Deep Dive":     "/electrical-deep-dive",
  "How-To Guides":            "/guides",
  "Regulations":              "/regulations",
  "FAQ":                      "/faq",
  "Buyer\'s Guide":           "/buyers-guide",
  "Site Guide":               "/site-guide",
  "Pricing":                  "/pricing",
  
  "Roadmap":                  "/roadmap",
  "Glossary":                 "/glossary",
  "Troubleshooting":          "/troubleshooting",
  "Saved Quotes":             "/saved-quotes",
  "Build Journal":            "/build-journal",
  "Compare Products":         "/compare",
  "Notifications":            "/notifications",
  "Profile":                  "/profile",
};

const PAGE_RECOMMENDATIONS: Record<string, {
  priority: TaskPriority;
  recommendations: string[];
  todoIfNotFinal: string[];
}> = {
  "electrical-basics": {
    priority: "high",
    recommendations: [
      "Verify all voltage/current examples use correct Australian standards",
      "Check that lithium vs AGM comparisons reflect current market pricing",
      "Ensure the safety chapter covers AS/NZS 3000 wiring rules",
      "Add a \'what to read next\' link at the end of each chapter",
    ],
    todoIfNotFinal: [
      "Read through all 18 chapters end-to-end",
      "Flag any calculations that need expert sign-off",
      "Verify glossary terms match the /glossary page definitions",
    ],
  },
  "electrical-deep-dive": {
    priority: "high",
    recommendations: [
      "All cable sizing tables must reference AS/NZS 3008.1.1",
      "MPPT sizing examples should use real products from the component database",
      "Add worked examples for common system sizes (100Ah, 200Ah, 400Ah)",
    ],
    todoIfNotFinal: [
      "Have an electrician verify all derating calculations",
      "Check MPPT sizing formulas against manufacturer specs",
      "Ensure all product references exist in the product database",
    ],
  },
  "guides": {
    priority: "high",
    recommendations: [
      "Each guide should have a difficulty rating and estimated time",
      "Add tool/parts lists at the start of each installation guide",
      "Link each guide to relevant products in the component database",
    ],
    todoIfNotFinal: [
      "Audit all 20+ guides for accuracy",
      "Verify all product links resolve to real products",
    ],
  },
  "site-guide": {
    priority: "critical",
    recommendations: [
      "Must match the current 4-step flow exactly",
      "Add screenshots of each step from the actual app",
      "Link directly to each tool from the relevant section",
    ],
    todoIfNotFinal: [
      "Walk through the entire 4-step flow yourself and compare to the guide",
      "Update any screenshots that show old UI",
      "Verify all links in the guide go to the correct pages",
    ],
  },
  "troubleshooting": {
    priority: "medium",
    recommendations: [
      "Add a quick-diagnosis flowchart at the top",
      "Link each issue to the relevant community Q&A threads",
      "Add a \'when to call an electrician\' section",
    ],
    todoIfNotFinal: [
      "Verify all diagnostic steps are technically accurate",
      "Add any new fault types reported in community Q&A",
    ],
  },
  "faq": {
    priority: "medium",
    recommendations: [
      "Pull the top 10 most-asked community questions and add them",
      "Add schema.org FAQPage markup for SEO",
    ],
    todoIfNotFinal: [
      "Read all answers and check for accuracy",
      "Update any answers that reference old product names or prices",
    ],
  },
  "buyers-guide": {
    priority: "medium",
    recommendations: [
      "Ensure all recommended products exist in the component database",
      "Add a \'what to avoid\' section for common cheap products with issues",
    ],
    todoIfNotFinal: [
      "Verify all product recommendations are still available",
      "Update pricing to reflect current market",
    ],
  },
  "regulations": {
    priority: "medium",
    recommendations: [
      "Verify AS/NZS 3000 references are current edition",
      "Add state-by-state AU variations (QLD, NSW, VIC)",
    ],
    todoIfNotFinal: [
      "Have a licensed electrician verify all AU/NZ content",
      "Verify Marine standards are current (ABYC, ISO 13297)",
    ],
  },
  "glossary": {
    priority: "low",
    recommendations: [
      "Ensure all terms used in Electrical 101 and Deep Dive are defined here",
      "Add abbreviations section (SOC, BMS, MPPT, PWM, etc.)",
    ],
    todoIfNotFinal: [
      "Cross-reference with Electrical 101 and Deep Dive for missing terms",
    ],
  },
};

const CODE_CATEGORIES: TaskCategory[] = ["improvement", "bug", "blocker"];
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
    "Please implement the following changes. Work through each page in order.",
    "",
  ];
  sortedPages.forEach(([page, pageTasks], idx) => {
    const route = pageTasks[0].route ? ` (${pageTasks[0].route})` : "";
    lines.push(`### ${idx + 1}. ${page}${route} — ${pageTasks[0].priority.toUpperCase()} PRIORITY`);
    pageTasks.forEach((t, i) => {
      lines.push(`${i + 1}. ${t.task}${t.notes ? ` [Note: ${t.notes}]` : ""}`);
    });
    lines.push("");
  });
  lines.push("---");
  lines.push("After completing all tasks, run a build check and confirm each item is working correctly.");
  lines.push("");
  lines.push("<!-- TASK_IDS:" + tasks.map((t) => t.id).join(",") + " -->");
  return lines.join("\n");
}

// ── Segmented progress bar ────────────────────────────────────────────────────

function SegmentedBar({ features }: { features: Feature[] }) {
  const total = features.length;
  if (total === 0) return null;
  const counts = {
    live:        features.filter((f) => f.status === "live").length,
    in_review:   features.filter((f) => f.status === "in_review").length,
    in_progress: features.filter((f) => f.status === "in_progress").length,
    coming_soon: features.filter((f) => f.status === "coming_soon").length,
  };
  return (
    <div className="w-full h-2.5 bg-white/8 rounded-full overflow-hidden flex">
      {(["live", "in_review", "in_progress", "coming_soon"] as FeatureStatus[]).map((s) => (
        <div key={s} className="h-full transition-all duration-700"
          style={{ width: `${(counts[s] / total) * 100}%`, backgroundColor: FEATURE_STATUS_CONFIG[s].barColor }} />
      ))}
    </div>
  );
}

// ── Feature status cycle button ───────────────────────────────────────────────

function FeatureStatusCycle({
  status, onChange, saving,
}: {
  status: FeatureStatus; onChange: (next: FeatureStatus) => void; saving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cfg = FEATURE_STATUS_CONFIG[status];
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={saving}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap ${cfg.bg} ${cfg.border} ${cfg.color} hover:opacity-80 disabled:opacity-40`}
      >
        {saving ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className={`${cfg.icon} text-[10px]`} />}
        {cfg.label}
        <i className="ri-arrow-down-s-line text-[10px] opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-20 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl overflow-hidden min-w-[140px]">
            {FEATURE_STATUS_ORDER.map((s) => {
              const c = FEATURE_STATUS_CONFIG[s];
              return (
                <button key={s} onClick={() => { onChange(s); setOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap hover:bg-[var(--color-surface-alt)] ${s === status ? c.color : "text-[var(--color-ink-muted)]"}`}>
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
  );
}

// ── Brief Modal ───────────────────────────────────────────────────────────────

function BriefModal({
  tasks, onClose, onMarkDone,
}: {
  tasks: ProjectTask[]; onClose: () => void; onMarkDone: () => void;
}) {
  const prompt = buildDevPrompt(tasks);
  const [copied, setCopied] = useState(false);
  const [marking, setMarking] = useState(false);
  const [marked, setMarked] = useState(false);
  const grouped: Record<string, ProjectTask[]> = {};
  tasks.forEach((t) => { if (!grouped[t.page_label]) grouped[t.page_label] = []; grouped[t.page_label].push(t); });

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); });
  };
  const handleMarkAllDone = async () => {
    setMarking(true);
    await supabase.from("project_tasks").update({ status: "done", completed_at: new Date().toISOString(), completed_by: "ai", updated_at: new Date().toISOString() }).in("id", tasks.map((t) => t.id));
    setMarking(false); setMarked(true);
    setTimeout(() => { onMarkDone(); onClose(); }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <p className="text-sm font-extrabold text-white">Dev Session Brief</p>
            <p className="text-[10px] text-white/35 mt-0.5">{tasks.length} task{tasks.length !== 1 ? "s" : ""} across {Object.keys(grouped).length} page{Object.keys(grouped).length !== 1 ? "s" : ""}</p>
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
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border flex-shrink-0 ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>{pCfg.label}</span>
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
          <textarea readOnly value={prompt}
            className="flex-1 min-h-[180px] bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4 text-[11px] text-[var(--color-ink-muted)] font-mono leading-relaxed resize-none focus:outline-none" />
        </div>
        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[10px] text-[var(--color-ink-faint)] max-w-xs leading-relaxed">Paste into the chat — AI implements all tasks in order.</p>
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">Cancel</button>
            <button onClick={handleMarkAllDone} disabled={marking || marked}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${marked ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : "border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20"}`}>
              {marking ? <i className="ri-loader-4-line animate-spin text-xs" /> : marked ? <i className="ri-check-double-line text-xs" /> : <i className="ri-checkbox-circle-line text-xs" />}
              {marked ? "Marked Done!" : "Mark All Done"}
            </button>
            <button onClick={handleCopy}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${copied ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : "bg-[#f97316] text-white hover:bg-[#ea6c0a]"}`}>
              <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
              {copied ? "Copied!" : "Copy to Clipboard"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Add / Edit Task Modal ─────────────────────────────────────────────────────

type RewriteState = "idle" | "loading" | "done" | "error";

const AUDIT_TEMPLATE = {
  rawTitle: "Page Audit",
  rawDescription: `Run a full audit on this page covering:
- UX & Flow: navigation clarity, step logic, dead ends, confusing labels, CTA placement
- Content Accuracy: technical correctness, outdated info, missing context
- Personalisation Hooks: where location/setup type data could tailor content
- Cross-links: links to related tools and content pages
- Mobile: layout on small screens, any overflow or readability issues
- SEO: title tag, meta description, heading hierarchy, schema markup`,
  category: "audit" as TaskCategory,
  priority: "medium" as TaskPriority,
};

function TaskModal({
  task, defaultPageLabel, defaultRoute, onClose, onSaved,
}: {
  task?: ProjectTask; defaultPageLabel?: string; defaultRoute?: string; onClose: () => void; onSaved: () => void;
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
  const [showRewriter, setShowRewriter] = useState(false);
  const [rawTitle, setRawTitle] = useState("");
  const [rawDescription, setRawDescription] = useState("");
  const [rewriteState, setRewriteState] = useState<RewriteState>("idle");
  const [rewriteError, setRewriteError] = useState<string | null>(null);

  const handleAuditTemplate = () => { setRawTitle(AUDIT_TEMPLATE.rawTitle); setRawDescription(AUDIT_TEMPLATE.rawDescription); setShowRewriter(true); };

  const handleRewrite = async () => {
    if (!rawTitle.trim() && !rawDescription.trim()) return;
    setRewriteState("loading"); setRewriteError(null);
    try {
      const res = await fetch("https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/task-rewriter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawTitle: rawTitle.trim(), rawDescription: rawDescription.trim(), pageLabel: form.page_label || "Unknown", route: form.route || null }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? "Rewrite failed");
      const r = data.result;
      setForm((f) => ({ ...f, task: r.task ?? f.task, priority: r.priority ?? f.priority, category: r.category ?? f.category, notes: r.description ?? r.notes ?? f.notes }));
      setRewriteState("done");
      setTimeout(() => setShowRewriter(false), 800);
    } catch (err) { setRewriteState("error"); setRewriteError(String(err)); }
  };

  const handleSave = async () => {
    if (!form.page_label.trim() || !form.task.trim()) { setError("Page and task description are required."); return; }
    setSaving(true); setError(null);
    const payload = { page_label: form.page_label.trim(), route: form.route.trim() || null, task: form.task.trim(), priority: form.priority, status: form.status, category: form.category, notes: form.notes.trim() || null, updated_at: new Date().toISOString(), completed_at: form.status === "done" ? (task?.completed_at ?? new Date().toISOString()) : null };
    const { error: dbErr } = isEdit ? await supabase.from("project_tasks").update(payload).eq("id", task!.id) : await supabase.from("project_tasks").insert(payload);
    setSaving(false);
    if (dbErr) { setError(dbErr.message); return; }
    onSaved(); onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <p className="text-sm font-extrabold text-white">{isEdit ? "Edit Task" : "Add Task"}</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer"><i className="ri-close-line text-base" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {!isEdit && (
            <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-white/6">
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}><i className="ri-sparkling-line text-[10px]" style={{ color: "var(--color-warning)" }} /></div>
                <p className="text-[10px] font-bold text-white/50 flex-1">AI Task Rewriter</p>
                <div className="flex items-center gap-1.5">
                  <button onClick={handleAuditTemplate} className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold transition-colors cursor-pointer whitespace-nowrap" style={{ border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)", background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" }}>
                    <i className="ri-search-eye-line text-[9px]" />Audit Template
                  </button>
                  <button onClick={() => setShowRewriter((v) => !v)} className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold border border-[var(--color-border)] text-white/30 hover:text-[var(--color-ink-muted)] hover:border-white/20 transition-colors cursor-pointer whitespace-nowrap">
                    <i className="ri-edit-line text-[9px]" />Write my own
                  </button>
                </div>
              </div>
              {showRewriter ? (
                <div className="px-3 py-3 flex flex-col gap-2.5">
                  <div>
                    <label className="text-[9px] font-bold text-white/30 uppercase tracking-widest block mb-1">Rough Title</label>
                    <input type="text" value={rawTitle} onChange={(e) => setRawTitle(e.target.value)} placeholder="e.g. Page Audit, Fix navigation..." className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none transition-colors" />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-white/30 uppercase tracking-widest block mb-1">Your Notes</label>
                    <textarea value={rawDescription} onChange={(e) => setRawDescription(e.target.value)} placeholder="Write whatever comes to mind — Claude will structure it..." rows={4} maxLength={1000} className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] transition-colors resize-none leading-relaxed" />
                  </div>
                  {rewriteError && <div className="flex items-center gap-2 rounded-lg px-2.5 py-2" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}><i className="ri-error-warning-line text-xs flex-shrink-0" style={{ color: "var(--color-danger)" }} /><p className="text-[10px]" style={{ color: "var(--color-danger)" }}>{rewriteError}</p></div>}
                  <button onClick={handleRewrite} disabled={rewriteState === "loading" || (!rawTitle.trim() && !rawDescription.trim())}
                    className={`flex items-center justify-center gap-2 w-full py-2 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${rewriteState === "done" ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]"}`}>
                    {rewriteState === "loading" && <i className="ri-loader-4-line animate-spin text-xs" />}
                    {rewriteState === "done" ? "Fields updated!" : rewriteState === "loading" ? "Claude is thinking..." : "Rewrite with Claude"}
                  </button>
                </div>
              ) : (
                <div className="px-3 py-2"><p className="text-[9px] text-[var(--color-ink-faint)] leading-relaxed">Write rough notes and Claude will structure them — or use the Audit Template for a full page review.</p></div>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Page <span className="text-[var(--color-danger)]">*</span></label>
              <input type="text" value={form.page_label} onChange={(e) => setForm((f) => ({ ...f, page_label: e.target.value }))} placeholder="e.g. Electrical 101" className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Route</label>
              <input type="text" value={form.route} onChange={(e) => setForm((f) => ({ ...f, route: e.target.value }))} placeholder="e.g. /electrical-basics" className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]" />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Task <span className="text-[var(--color-danger)]">*</span></label>
              {rewriteState === "done" && <span className="flex items-center gap-1 text-[9px] text-[var(--color-success)]"><i className="ri-sparkling-line text-[9px]" />AI filled this in</span>}
            </div>
            <textarea value={form.task} onChange={(e) => setForm((f) => ({ ...f, task: e.target.value }))} placeholder="What needs to be done — be specific" rows={3} maxLength={500}
              className={`w-full bg-[var(--color-surface-alt)] border rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none resize-none leading-relaxed transition-colors ${rewriteState === "done" ? "border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]" : "border-[var(--color-border)] focus:border-[var(--color-build)]"}`} />
            <p className="text-[10px] text-[var(--color-ink-faint)] mt-1 text-right">{form.task.length}/500</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {(["priority", "status", "category"] as const).map((field) => (
              <div key={field}>
                <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">{field.charAt(0).toUpperCase() + field.slice(1)}</label>
                <select value={form[field]} onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))} className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer">
                  {field === "priority" && (Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>)}
                  {field === "status" && (["todo", "in_progress", "done", "wont_do"] as TaskStatus[]).map((s) => <option key={s} value={s}>{s === "todo" ? "To Do" : s === "in_progress" ? "In Progress" : s === "done" ? "Done" : "Won\'t Do"}</option>)}
                  {field === "category" && (Object.keys(CATEGORY_CONFIG) as TaskCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_CONFIG[c].label}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div>
            <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Notes <span className="text-[var(--color-ink-faint)]">(optional)</span></label>
            <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Context or links for whoever implements this" rows={2} maxLength={500}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none resize-none" />
          </div>
          {error && <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] rounded-lg px-3 py-2"><i className="ri-error-warning-line text-[var(--color-danger)] text-xs" /><p className="text-xs text-[var(--color-danger)]">{error}</p></div>}
        </div>
        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50">
            {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-save-line text-xs" />}
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Task"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Recommendations panel ─────────────────────────────────────────────────────

function RecommendationsPanel({ pageId, verification, onSaveVerification }: {
  pageId: string; verification: PageVerification | null;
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
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="border-t border-white/5 bg-white/[0.01]">
      <button onClick={() => setExpanded((v) => !v)} className="w-full flex items-center gap-2 px-4 py-2 hover:bg-white/[0.02] transition-colors cursor-pointer text-left">
        <i className="ri-star-line text-[var(--color-warning)]/60 text-[10px]" />
        <span className="text-[10px] font-bold text-white/35 flex-1">Recommendations &amp; Review</span>
        <span className={`flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${sCfg.bg} ${sCfg.border} ${sCfg.color}`}>
          <i className={`${sCfg.icon} text-[9px]`} />{sCfg.label}
        </span>
        <i className={`ri-arrow-down-s-line text-[var(--color-ink-faint)] text-xs transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
      </button>
      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <p className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest mb-1.5">If Not Yet Approved</p>
              <div className="flex flex-col gap-1">
                {recs.todoIfNotFinal.map((todo, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <div className="w-3.5 h-3.5 rounded border border-[var(--color-border)] flex items-center justify-center flex-shrink-0 mt-0.5"><span className="text-[7px] text-[var(--color-ink-faint)] font-bold">{i + 1}</span></div>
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
          <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest flex-1">Review Notes</p>
              <div className="relative">
                <button onClick={() => setStatusOpen((v) => !v)} className={`flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold border cursor-pointer ${sCfg.bg} ${sCfg.border} ${sCfg.color}`}>
                  <i className={`${sCfg.icon} text-[9px]`} />{sCfg.label}<i className="ri-arrow-down-s-line text-[9px] opacity-60" />
                </button>
                {statusOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setStatusOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 z-20 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl overflow-hidden min-w-[140px]">
                      {(["not_started", "in_review", "approved"] as ReviewStatus[]).map((s) => {
                        const c = REVIEW_STATUS_CONFIG[s];
                        return (
                          <button key={s} onClick={() => { setStatus(s); setStatusOpen(false); }} className={`w-full flex items-center gap-2 px-3 py-2 text-[10px] font-semibold cursor-pointer hover:bg-[var(--color-surface-alt)] whitespace-nowrap ${s === status ? c.color : "text-white/50"}`}>
                            <i className={`${c.icon} text-[10px]`} />{c.label}{s === status && <i className="ri-check-line text-[10px] ml-auto" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add review notes..." rows={2} maxLength={500}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-[10px] text-[var(--color-ink-muted)] placeholder-[var(--color-ink-faint)] resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors" />
            <div className="flex justify-end">
              <button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50">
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

// ── Task Row ──────────────────────────────────────────────────────────────────

function TaskRow({ task, checked, onToggleCheck, onUpdated, onEdit }: {
  task: ProjectTask; checked: boolean; onToggleCheck: (t: ProjectTask) => void;
  onUpdated: () => void; onEdit: (t: ProjectTask) => void;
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
      setToggling(false); onUpdated(); return;
    }
    setConfirming(true);
  };

  const handleConfirmDone = async () => {
    setConfirming(false); setToggling(true);
    await supabase.from("project_tasks").update({ status: "done", updated_at: new Date().toISOString(), completed_at: new Date().toISOString(), completed_by: "human" }).eq("id", task.id);
    setToggling(false); onUpdated();
  };

  return (
    <div className={`flex items-start gap-3 px-4 py-2.5 hover:bg-white/[0.02] transition-colors group ${isDone ? "opacity-45" : ""}`}>
      <div className="flex-shrink-0 mt-0.5 w-5 h-5 flex items-center justify-center">
        {needsCode && !isDone ? (
          <button onClick={() => onToggleCheck(task)} className="cursor-pointer" title="Check to add to brief">
            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${checked ? "bg-[#f97316] border-[#f97316]" : "border-white/20 hover:border-[#f97316]/60"}`}>
              {checked && <i className="ri-check-line text-[8px] text-white" />}
            </div>
          </button>
        ) : (
          <button onClick={handleManualTick} disabled={toggling} className="cursor-pointer disabled:opacity-40" title={isDone ? "Mark as to-do" : "Mark as done"}>
            {toggling ? <i className="ri-loader-4-line text-white/30 text-sm animate-spin" /> : isDone ? <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm" /> : <i className="ri-checkbox-blank-circle-line text-[var(--color-ink-faint)] hover:text-[var(--color-success)] text-sm transition-colors" />}
          </button>
        )}
      </div>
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
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>{priCfg.label}</span>
          <span className="flex items-center gap-0.5 text-[9px] text-[var(--color-ink-faint)]"><i className={`${catCfg.icon} ${catCfg.color} text-[9px]`} />{catCfg.label}</span>
          {needsCode && !isDone && <span className="text-[9px] text-[#f97316]/50 flex items-center gap-0.5"><i className="ri-code-s-slash-line text-[9px]" />{checked ? "In brief" : "Tick to brief"}</span>}
          {isDone && task.completed_at && <span className="text-[9px] text-[var(--color-success)]/50 flex items-center gap-0.5"><i className="ri-check-line text-[9px]" />{task.completed_by === "ai" ? "AI" : "You"} · {timeAgo(task.completed_at)}</span>}
        </div>
      </div>
      <button onClick={() => onEdit(task)} className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/8 text-[var(--color-ink-faint)] hover:text-white/50 transition-all cursor-pointer opacity-0 group-hover:opacity-100 flex-shrink-0">
        <i className="ri-pencil-line text-[10px]" />
      </button>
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
          <p className="text-[10px] text-white/30 mt-0.5">{byAi > 0 && `${byAi} by AI`}{byAi > 0 && byHuman > 0 && " · "}{byHuman > 0 && `${byHuman} by you`}</p>
        </div>
        <button onClick={() => setExpanded((v) => !v)} className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap flex items-center gap-1">
          {expanded ? "Hide" : "Show all"}<i className={`ri-arrow-down-s-line text-xs transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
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
          <button onClick={() => setExpanded(true)} className="w-full px-4 py-2 text-[10px] text-white/25 hover:text-[var(--color-success)] cursor-pointer text-left transition-colors">+ {rest.length} more</button>
        )}
      </div>
    </div>
  );
}

// ── Merged Page Card ──────────────────────────────────────────────────────────
// Combines Feature Overview status + Work Board tasks in one expandable card

function PageCard({
  feature,
  tasks,
  checkedIds,
  onToggleCheck,
  onTaskUpdated,
  onEditTask,
  onAddTask,
  onCheckAll,
  onClearPage,
  onFeatureStatusChange,
  featureSaving,
  verification,
  onSaveVerification,
}: {
  feature: Feature;
  tasks: ProjectTask[];
  checkedIds: Set<string>;
  onToggleCheck: (t: ProjectTask) => void;
  onTaskUpdated: () => void;
  onEditTask: (t: ProjectTask) => void;
  onAddTask: (label: string, route: string | null) => void;
  onCheckAll: (tasks: ProjectTask[]) => void;
  onClearPage: (tasks: ProjectTask[]) => void;
  onFeatureStatusChange: (id: string, status: FeatureStatus) => void;
  featureSaving: boolean;
  verification: PageVerification | null;
  onSaveVerification: (pageId: string, notes: string, status: ReviewStatus) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);

  const route = FEATURE_ROUTE_MAP[feature.label] ?? null;
  const pageId = route ? route.replace(/^\//, "") : feature.label.toLowerCase().replace(/\s+/g, "-");
  const hasRecs = !!PAGE_RECOMMENDATIONS[pageId];

  const activeTasks = tasks.filter((t) => t.status !== "done" && t.status !== "wont_do");
  const doneTasks   = tasks.filter((t) => t.status === "done");
  const codeTasks   = activeTasks.filter((t) => isCodeTask(t.category));
  const checkedCount = codeTasks.filter((t) => checkedIds.has(t.id)).length;

  const topPriority = activeTasks.length > 0
    ? activeTasks.sort((a, b) => PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order)[0].priority
    : null;
  const priCfg = topPriority ? PRIORITY_CONFIG[topPriority] : null;

  const fsCfg = FEATURE_STATUS_CONFIG[feature.status];
  const allTasksDone = tasks.length > 0 && doneTasks.length === tasks.length;

  const reviewStatus: ReviewStatus = (() => {
    if (!verification?.verified_at) return "not_started";
    const match = verification.notes?.match(/^\[(\w+)\]/);
    return (match?.[1] as ReviewStatus) ?? "approved";
  })();
  const rsCfg = REVIEW_STATUS_CONFIG[reviewStatus];

  const devCmds = getPageDevCommands(feature.label);

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${allTasksDone && feature.status === "live" ? "border-[color-mix(in_srgb,var(--color-success)_15%,transparent)]" : "border-[var(--color-border)]"}`}>
      {/* ── Card header ── */}
      <div className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/[0.02] transition-colors" onClick={() => setExpanded((v) => !v)}>
        {/* Feature status dot */}
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${fsCfg.dot}`} />

        {/* Name + badges */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-white/80">{feature.label}</span>
            {priCfg && activeTasks.length > 0 && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${priCfg.bg} ${priCfg.border} ${priCfg.color}`}>{priCfg.label}</span>
            )}
            {hasRecs && (
              <span className={`flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${rsCfg.bg} ${rsCfg.border} ${rsCfg.color}`}>
                <i className={`${rsCfg.icon} text-[9px]`} />{rsCfg.label}
              </span>
            )}
            {devCmds.length > 0 && (
              <span className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-[var(--color-info)]/10 border-[var(--color-info)]/25 text-[var(--color-info)]">
                <i className="ri-terminal-box-line text-[9px]" />{devCmds.length} cmd{devCmds.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
          {feature.description && (
            <p className="text-[10px] text-white/25 mt-0.5 truncate">{feature.description}</p>
          )}
        </div>

        {/* Brief badge */}
        {checkedCount > 0 && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f97316]/15 border border-[#f97316]/30 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
            <i className="ri-code-s-slash-line text-[#f97316] text-[9px]" />
            <span className="text-[9px] font-black text-[#f97316]">{checkedCount} in brief</span>
          </div>
        )}

        {/* Task progress */}
        {tasks.length > 0 && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-14 h-1.5 bg-white/8 rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all ${allTasksDone ? "bg-[var(--color-success)]" : "bg-[#f97316]"}`}
                style={{ width: `${tasks.length > 0 ? (doneTasks.length / tasks.length) * 100 : 0}%` }} />
            </div>
            <span className="text-[10px] text-white/25 whitespace-nowrap">{doneTasks.length}/{tasks.length}</span>
          </div>
        )}

        {/* Feature status cycle */}
        <div onClick={(e) => e.stopPropagation()}>
          <FeatureStatusCycle
            status={feature.status}
            onChange={(next) => onFeatureStatusChange(feature.id, next)}
            saving={featureSaving}
          />
        </div>

        {/* Route link */}
        {route && (
          <Link to={route} target="_blank" onClick={(e) => e.stopPropagation()}
            className="text-[10px] text-[var(--color-ink-faint)] hover:text-[#f97316] transition-colors cursor-pointer flex-shrink-0">
            <i className="ri-external-link-line text-[9px]" />
          </Link>
        )}

        <i className={`ri-arrow-down-s-line text-white/25 text-sm transition-transform duration-200 flex-shrink-0 ${expanded ? "rotate-180" : ""}`} />
      </div>

      {/* ── Expanded content ── */}
      {expanded && (
        <div className="border-t border-white/5">
          {tasks.length === 0 ? (
            <div className="px-4 py-4 text-center">
              <p className="text-[11px] text-white/25">No tasks yet for this page</p>
            </div>
          ) : (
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
                  <TaskRow key={t.id} task={t} checked={checkedIds.has(t.id)}
                    onToggleCheck={onToggleCheck} onUpdated={onTaskUpdated} onEdit={onEditTask} />
                ))}
            </div>
          )}

          {/* Footer actions */}
          <div className="px-4 py-2 border-t border-white/5 flex items-center gap-3 flex-wrap">
            <button onClick={() => onAddTask(feature.label, route)}
              className="flex items-center gap-1 text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-add-line text-[10px]" />Add task
            </button>
            {codeTasks.length > 0 && (
              <>
                <span className="text-white/10">·</span>
                {checkedCount < codeTasks.length ? (
                  <button onClick={() => onCheckAll(codeTasks)} className="text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap">Check all code tasks</button>
                ) : (
                  <button onClick={() => onClearPage(codeTasks)} className="text-[10px] text-white/25 hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap">Uncheck all</button>
                )}
              </>
            )}
          </div>

          {/* Recommendations */}
          {hasRecs && (
            <RecommendationsPanel pageId={pageId} verification={verification} onSaveVerification={onSaveVerification} />
          )}
        </div>
      )}
    </div>
  );
}

// ── Gaps & Missing (kept as-is) ───────────────────────────────────────────────

const CRITICAL_BLOCKERS = [
  { label: "Stripe billing not connected",  desc: "Users can\'t pay — pricing page has no payment flow",                              link: "/pricing",    linkLabel: "View pricing" },
  { label: "Site Guide may be outdated",    desc: "Must reflect current 4-step workflow: My Systems → Locations → Loads → Components", link: "/site-guide", linkLabel: "Review page" },
];

const PHASES = [
  { phase: "Phase 1 — Marketing Homepage",     pct: 100, status: "complete" as const },
  { phase: "Phase 2 — Knowledge Base",         pct: 85,  status: "review"   as const, note: "Content needs manual review" },
  { phase: "Phase 3 — Core Tools",             pct: 95,  status: "review"   as const, note: "All built, some in review" },
  { phase: "Phase 4 — My Systems + Locations", pct: 100, status: "complete" as const },
  { phase: "Phase 5 — Community & Tracking",   pct: 80,  status: "review"   as const, note: "Trip Mode, Usage Tracker, Upgrade Planner in review" },
  { phase: "Phase 6 — Auth & Profiles",        pct: 98,  status: "review"   as const, note: "Avatar upload, onboarding, notifications all built" },
  { phase: "Phase 7 — Polish & Monetisation",  pct: 45,  status: "active"   as const, note: "Stripe billing is the main remaining blocker" },
];

// ── Main Component ────────────────────────────────────────────────────────────

export default function ProjectPlannerTab() {
  const { profile } = useAuth();

  // Feature status state
  const [features, setFeatures] = useState<Feature[]>([]);
  const [featuresLoading, setFeaturesLoading] = useState(true);
  const [savingFeatureId, setSavingFeatureId] = useState<string | null>(null);

  // Task state
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [verifications, setVerifications] = useState<Record<string, PageVerification>>({});
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [showBrief, setShowBrief] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | undefined>();
  const [addingToPage, setAddingToPage] = useState<{ label: string; route: string | null } | null>(null);

  // Filters (Pages view)
  const [filterStatus, setFilterStatus] = useState<FeatureStatus | "all">("all");
  const [filterTaskStatus, setFilterTaskStatus] = useState<"has_tasks" | "all">("all");
  const [search, setSearch] = useState("");

  const [activeView, setActiveView] = useState<"pages" | "gaps" | "suggestions" | "devcommands" | "decisionlog">("pages");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2500); }, []);

  const fetchFeatures = useCallback(async () => {
    setFeaturesLoading(true);
    const { data } = await supabase.from("feature_status").select("*").order("sort_order");
    if (data) setFeatures(data as Feature[]);
    setFeaturesLoading(false);
  }, []);

  const fetchTasks = useCallback(async () => {
    setTasksLoading(true);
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
    setTasksLoading(false);
  }, []);

  useEffect(() => { fetchFeatures(); fetchTasks(); }, [fetchFeatures, fetchTasks]);

  const handleFeatureStatusChange = async (id: string, status: FeatureStatus) => {
    setSavingFeatureId(id);
    const { error } = await supabase.from("feature_status").update({ status, updated_at: new Date().toISOString(), updated_by: profile?.id }).eq("id", id);
    if (!error) {
      setFeatures((prev) => prev.map((f) => f.id === id ? { ...f, status } : f));
      showToast("Status updated — live on Early Adopter page");
    }
    setSavingFeatureId(null);
  };

  const handleTaskUpdated = useCallback(() => { fetchTasks(); showToast("Task updated"); }, [fetchTasks, showToast]);
  const handleEditTask = useCallback((t: ProjectTask) => { setEditingTask(t); setShowTaskModal(true); }, []);
  const handleAddToPage = useCallback((label: string, route: string | null) => { setAddingToPage({ label, route }); setEditingTask(undefined); setShowTaskModal(true); }, []);
  const handleTaskModalClose = useCallback(() => { setShowTaskModal(false); setEditingTask(undefined); setAddingToPage(null); }, []);
  const handleTaskModalSaved = useCallback(() => { fetchTasks(); showToast("Task saved"); }, [fetchTasks, showToast]);

  const handleToggleCheck = useCallback((t: ProjectTask) => {
    setCheckedIds((prev) => { const next = new Set(prev); if (next.has(t.id)) { next.delete(t.id); } else { next.add(t.id); } return next; });
  }, []);
  const handleCheckAll = useCallback((pageTasks: ProjectTask[]) => {
    setCheckedIds((prev) => { const next = new Set(prev); pageTasks.forEach((t) => next.add(t.id)); return next; });
  }, []);
  const handleClearPage = useCallback((pageTasks: ProjectTask[]) => {
    setCheckedIds((prev) => { const next = new Set(prev); pageTasks.forEach((t) => next.delete(t.id)); return next; });
  }, []);
  const handleBriefMarkDone = useCallback(() => { fetchTasks(); setCheckedIds(new Set()); showToast("Tasks marked done"); }, [fetchTasks, showToast]);

  const handleSaveVerification = useCallback(async (pageId: string, notes: string, status: ReviewStatus) => {
    const existing = verifications[pageId];
    const payload = { page: pageId, page_label: pageId, verified_at: new Date().toISOString(), notes: `[${status}] ${notes}`.trim() };
    if (existing?.id) { await supabase.from("page_verifications").update(payload).eq("id", existing.id); }
    else { await supabase.from("page_verifications").insert(payload); }
    setVerifications((prev) => ({ ...prev, [pageId]: { ...payload, id: existing?.id } }));
    showToast("Review saved");
  }, [verifications, showToast]);

  // ── Derived stats ──
  const live       = features.filter((f) => f.status === "live").length;
  const inReview   = features.filter((f) => f.status === "in_review").length;
  const inProgress = features.filter((f) => f.status === "in_progress").length;
  const comingSoon = features.filter((f) => f.status === "coming_soon").length;
  const total      = features.length;
  const pct        = total > 0 ? Math.round((live / total) * 100) : 0;

  const totalTodo       = tasks.filter((t) => t.status === "todo").length;
  const totalDone       = tasks.filter((t) => t.status === "done").length;
  const totalInProgress = tasks.filter((t) => t.status === "in_progress").length;
  const totalCritical   = tasks.filter((t) => t.priority === "critical" && t.status === "todo").length;

  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const completedThisWeek = tasks
    .filter((t) => t.status === "done" && t.completed_at && t.completed_at >= weekAgo)
    .sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime());

  const checkedTasks = tasks.filter((t) => checkedIds.has(t.id));

  // ── Task map by page label ──
  const tasksByPage = tasks.reduce<Record<string, ProjectTask[]>>((acc, t) => {
    if (!acc[t.page_label]) acc[t.page_label] = [];
    acc[t.page_label].push(t);
    return acc;
  }, {});

  // ── Filtered features for Pages view ──
  const filteredFeatures = features.filter((f) => {
    if (filterStatus !== "all" && f.status !== filterStatus) return false;
    if (filterTaskStatus === "has_tasks" && !tasksByPage[f.label]?.length) return false;
    if (search) {
      const q = search.toLowerCase();
      return f.label.toLowerCase().includes(q) || f.description?.toLowerCase().includes(q);
    }
    return true;
  });

  // Group filtered features by category
  const grouped = filteredFeatures.reduce<Record<string, Feature[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  const loading = featuresLoading || tasksLoading;

  return (
    <div className="flex flex-col gap-6">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold text-white">Project Planner</h2>
          <p className="text-xs text-white/35 mt-0.5">
            Pages view combines feature status and tasks in one place. Status changes update the public Early Adopter page instantly.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {checkedTasks.length > 0 && activeView === "pages" && (
            <button onClick={() => setShowBrief(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-code-s-slash-line text-xs" />
              Generate Brief ({checkedTasks.length})
            </button>
          )}
          <Link to="/support#progress-tracker" target="_blank"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">
            <i className="ri-external-link-line text-xs" />View Live Page
          </Link>
          <button onClick={() => { fetchFeatures(); fetchTasks(); }} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap disabled:opacity-40">
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
        </div>
      </div>

      {/* ── Overall progress strip ── */}
      <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-5">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-3">
          <div className="flex items-center gap-6">
            <div>
              <span className="text-2xl font-black text-white">{pct}%</span>
              <span className="text-white/35 text-sm ml-2">features live</span>
            </div>
            <div className="h-8 w-px bg-white/8" />
            <div className="flex items-center gap-4 flex-wrap">
              {[
                { label: "To Do",       v: totalTodo,       color: "text-[var(--color-warning)]" },
                { label: "In Progress", v: totalInProgress, color: "text-[var(--color-info)]" },
                { label: "Done",        v: totalDone,       color: "text-[var(--color-success)]" },
                { label: "Critical",    v: totalCritical,   color: "text-[var(--color-danger)]" },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-1">
                  <span className={`text-sm font-black ${s.color}`}>{s.v}</span>
                  <span className="text-[10px] text-white/30">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {([
              { s: "live" as FeatureStatus,        v: live },
              { s: "in_review" as FeatureStatus,   v: inReview },
              { s: "in_progress" as FeatureStatus, v: inProgress },
              { s: "coming_soon" as FeatureStatus, v: comingSoon },
            ]).map(({ s, v }) => (
              <button key={s} onClick={() => setFilterStatus(filterStatus === s ? "all" : s)}
                className={`flex items-center gap-1.5 cursor-pointer transition-opacity ${filterStatus !== "all" && filterStatus !== s ? "opacity-30" : ""}`}>
                <div className={`w-2 h-2 rounded-full ${FEATURE_STATUS_CONFIG[s].dot}`} />
                <span className="text-[11px] text-[var(--color-ink-muted)]">{FEATURE_STATUS_CONFIG[s].label} <strong className="text-[var(--color-ink-muted)]">{v}</strong></span>
              </button>
            ))}
          </div>
        </div>
        <SegmentedBar features={features} />
      </div>

      {/* ── View switcher ── */}
      <div className="flex items-center gap-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl p-1 flex-wrap">
        {([
          { id: "pages",       label: "Pages",         icon: "ri-layout-grid-line" },
          { id: "suggestions", label: "Suggestions",   icon: "ri-lightbulb-line" },
          { id: "gaps",        label: "Gaps & Missing", icon: "ri-error-warning-line", badge: `${CRITICAL_BLOCKERS.length}` },
          { id: "devcommands", label: "Dev Commands",  icon: "ri-terminal-box-line",  badge: `${DEV_COMMANDS.length}` },
          { id: "decisionlog", label: "Decision Log",  icon: "ri-history-line" },
        ] as const).map((v) => (
          <button key={v.id} onClick={() => setActiveView(v.id)}
            className={`relative flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${activeView === v.id ? "bg-[#f97316] text-white" : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"}`}>
            <i className={`${v.icon} text-[10px]`} />
            {v.label}
            {v.badge && (
              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeView === v.id ? "bg-white/20 text-white" : v.id === "devcommands" ? "bg-[color-mix(in_srgb,var(--color-build)_20%,transparent)] text-[var(--color-build)]" : "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]"}`}>
                {v.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════
          PAGES — merged Feature Overview + Work Board
      ══════════════════════════════════════════ */}
      {activeView === "pages" && (
        <div className="flex flex-col gap-4">

          {/* Completed this week */}
          {completedThisWeek.length > 0 && <CompletedThisWeek tasks={completedThisWeek} />}

          {/* Legend */}
          <div className="flex items-center gap-4 flex-wrap px-1">
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded border border-white/20 flex items-center justify-center"><i className="ri-check-line text-[8px] text-white/30" /></div>
              <span className="text-[10px] text-white/30">Code task — tick to add to brief</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-checkbox-blank-circle-line text-white/30 text-sm" />
              <span className="text-[10px] text-white/30">Manual task — tick when done</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-star-line text-[var(--color-warning)]/50 text-xs" />
              <span className="text-[10px] text-white/30">Expand to see recommendations &amp; review</span>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 flex-1 min-w-[180px]">
              <i className="ri-search-line text-white/25 text-xs" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search pages..."
                className="bg-transparent text-xs text-white placeholder-white/20 focus:outline-none flex-1" />
              {search && <button onClick={() => setSearch("")} className="text-white/25 hover:text-[var(--color-ink-muted)] cursor-pointer"><i className="ri-close-line text-xs" /></button>}
            </div>
            <div className="flex items-center gap-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg p-1">
              {(["all", "has_tasks"] as const).map((s) => (
                <button key={s} onClick={() => setFilterTaskStatus(s)}
                  className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${filterTaskStatus === s ? "bg-[#f97316] text-white" : "text-white/35 hover:text-[var(--color-ink-muted)]"}`}>
                  {s === "all" ? "All Pages" : "Has Tasks"}
                </button>
              ))}
            </div>
            {(filterStatus !== "all" || filterTaskStatus !== "all" || search) && (
              <button onClick={() => { setFilterStatus("all"); setFilterTaskStatus("all"); setSearch(""); }}
                className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap">Reset</button>
            )}
            <button onClick={() => { setEditingTask(undefined); setAddingToPage(null); setShowTaskModal(true); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap ml-auto">
              <i className="ri-add-line text-xs" />Add Task
            </button>
          </div>

          {/* Page cards grouped by category */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
            </div>
          ) : (
            Object.entries(grouped).map(([category, catFeatures]) => {
              const catLive  = catFeatures.filter((f) => f.status === "live").length;
              const catTotal = catFeatures.length;
              return (
                <div key={category}>
                  {/* Category header */}
                  <div className="flex items-center gap-3 mb-2 px-1">
                    <span className="text-[10px] font-black uppercase tracking-widest text-white/30">{category}</span>
                    <div className="flex-1 h-px bg-white/6" />
                    <span className={`text-[10px] font-bold ${catLive === catTotal ? "text-[var(--color-success)]" : "text-white/25"}`}>{catLive}/{catTotal} live</span>
                  </div>
                  <div className="flex flex-col gap-2 mb-4">
                    {catFeatures.map((feature) => {
                      const pageId = (FEATURE_ROUTE_MAP[feature.label] ?? "").replace(/^\//, "") || feature.label.toLowerCase().replace(/\s+/g, "-");
                      return (
                        <PageCard
                          key={feature.id}
                          feature={feature}
                          tasks={tasksByPage[feature.label] ?? []}
                          checkedIds={checkedIds}
                          onToggleCheck={handleToggleCheck}
                          onTaskUpdated={handleTaskUpdated}
                          onEditTask={handleEditTask}
                          onAddTask={handleAddToPage}
                          onCheckAll={handleCheckAll}
                          onClearPage={handleClearPage}
                          onFeatureStatusChange={handleFeatureStatusChange}
                          featureSaving={savingFeatureId === feature.id}
                          verification={verifications[pageId] ?? null}
                          onSaveVerification={handleSaveVerification}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════
          SUGGESTIONS
      ══════════════════════════════════════════ */}
      {activeView === "suggestions" && <SuggestionsTab />}

      {/* ══════════════════════════════════════════
          GAPS & MISSING
      ══════════════════════════════════════════ */}
      {activeView === "gaps" && (
        <div className="flex flex-col gap-5 pb-24">
          <div className="bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-alarm-warning-line text-[var(--color-danger)] text-base" />
              <p className="text-sm font-bold" style={{ color: "var(--color-danger)" }}>Blocking monetisation or user trust</p>
            </div>
            <div className="flex flex-col gap-3">
              {CRITICAL_BLOCKERS.map((item) => (
                <div key={item.label} className="flex items-start gap-2.5">
                  <i className="ri-close-circle-line text-[var(--color-danger)] text-xs flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[var(--color-ink)]">{item.label}</p>
                    <p className="text-[10px] text-white/35 leading-relaxed">{item.desc}</p>
                  </div>
                  <Link to={item.link} target="_blank" className="text-[10px] text-white/25 hover:text-[#f97316] transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer">
                    {item.linkLabel} <i className="ri-external-link-line" />
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-3">Phase Completion</p>
            <div className="flex flex-col gap-2">
              {PHASES.map((p) => {
                const barColor = p.status === "complete" ? "bg-[var(--color-success)]" : p.status === "active" ? "bg-[var(--color-warning)]" : "bg-[var(--color-build)]";
                const textColor = p.status === "complete" ? "text-[var(--color-success)]" : p.status === "active" ? "text-[var(--color-warning)]" : "text-[var(--color-build)]";
                return (
                  <div key={p.phase} className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl px-4 py-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-semibold text-[var(--color-ink)]">{p.phase}</p>
                      <span className={`text-[10px] font-bold ${textColor}`}>{p.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/8 overflow-hidden mb-1">
                      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${p.pct}%` }} />
                    </div>
                    {p.note && <p className="text-[10px] text-white/25">{p.note}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════
          DEV COMMANDS
      ══════════════════════════════════════════ */}
      {activeView === "devcommands" && <DevCommandsTab />}

      {/* ══════════════════════════════════════════
          DECISION LOG
      ══════════════════════════════════════════ */}
      {activeView === "decisionlog" && <DecisionLogTab />}

      {/* ── Modals ── */}
      {showTaskModal && (
        <TaskModal
          task={editingTask}
          defaultPageLabel={addingToPage?.label}
          defaultRoute={addingToPage?.route ?? undefined}
          onClose={handleTaskModalClose}
          onSaved={handleTaskModalSaved}
        />
      )}
      {showBrief && (
        <BriefModal tasks={checkedTasks} onClose={() => setShowBrief(false)} onMarkDone={handleBriefMarkDone} />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl pointer-events-none">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}
