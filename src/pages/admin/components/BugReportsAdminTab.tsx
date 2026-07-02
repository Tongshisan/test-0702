import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useAccordion } from "@/hooks/useAccordion";

// ── Keyword → severity auto-suggest ──────────────────────────────────────────
const SEVERITY_KEYWORDS: { critical: string[]; high: string[]; medium: string[] } = {
  critical: ["crash", "data loss", "security", "payment", "auth", "login", "logout", "500", "fatal", "unable to", "broken", "not working", "database", "production"],
  high: ["error", "fail", "missing", "wrong", "incorrect", "404", "timeout", "freeze", "stuck", "can\'t", "cannot", "doesn\'t", "does not"],
  medium: ["slow", "delay", "unexpected", "weird", "odd", "confused", "unclear", "layout", "style", "ui", "display"],
};

function suggestPriority(title: string, description: string): BugPriority | null {
  const combined = (title + " " + description).toLowerCase();
  for (const kw of SEVERITY_KEYWORDS.critical) {
    if (combined.includes(kw)) return "critical";
  }
  for (const kw of SEVERITY_KEYWORDS.high) {
    if (combined.includes(kw)) return "high";
  }
  for (const kw of SEVERITY_KEYWORDS.medium) {
    if (combined.includes(kw)) return "medium";
  }
  return null;
}

type BugPriority = "critical" | "high" | "medium" | "low";
type BugStatus = "open" | "investigating" | "fixed" | "wont_fix" | "duplicate";

interface BugReport {
  id: string;
  filed_by: string | null;
  filed_by_email: string | null;
  filed_by_name: string | null;
  page_url: string;
  page_path: string;
  title: string;
  description: string;
  steps_to_reproduce: string | null;
  priority: BugPriority;
  status: BugStatus;
  tester_role: string | null;
  tester_simulated_role: string | null;
  browser_info: string | null;
  screen_size: string | null;
  admin_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  converted_to_test_case: string | null;
  converted_at: string | null;
  duplicate_of: string | null;
}

const PRIORITY_CFG: Record<BugPriority, { label: string; color: string; bg: string; border: string; icon: string }> = {
  critical: { label: "Critical", color: "var(--color-danger)", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)", icon: "ri-alarm-warning-line" },
  high:     { label: "High",     color: "#f97316", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.25)", icon: "ri-error-warning-line" },
  medium:   { label: "Medium",   color: "#eab308", bg: "rgba(234,179,8,0.08)",  border: "rgba(234,179,8,0.25)",  icon: "ri-alert-line" },
  low:      { label: "Low",      color: "var(--color-ink-faint)", bg: "rgba(160,176,164,0.1)", border: "rgba(160,176,164,0.3)", icon: "ri-information-line" },
};

const STATUS_CFG: Record<BugStatus, { label: string; color: string; bg: string; border: string; icon: string }> = {
  open:          { label: "Open",          color: "var(--color-danger)", bg: "rgba(239,68,68,0.08)",   border: "rgba(239,68,68,0.2)",   icon: "ri-record-circle-line" },
  investigating: { label: "Investigating", color: "#f97316", bg: "rgba(249,115,22,0.08)",  border: "rgba(249,115,22,0.2)",  icon: "ri-search-eye-line" },
  fixed:         { label: "Fixed",         color: "#22c55e", bg: "rgba(34,197,94,0.08)",   border: "rgba(34,197,94,0.2)",   icon: "ri-checkbox-circle-line" },
  wont_fix:      { label: "Won't Fix",     color: "var(--color-ink-faint)", bg: "rgba(160,176,164,0.1)",  border: "rgba(160,176,164,0.3)", icon: "ri-close-circle-line" },
  duplicate:     { label: "Duplicate",     color: "#a78bfa", bg: "rgba(167,139,250,0.08)", border: "rgba(167,139,250,0.2)", icon: "ri-file-copy-line" },
};

function timeSince(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface BugRowProps {
  bug: BugReport;
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
  onUpdate: (id: string, status: BugStatus, notes: string) => Promise<void>;
  allBugs: BugReport[];
}

function BugRow({ bug, accent, border, text, textMuted, textFaint, onUpdate, allBugs }: BugRowProps & { allBugs: BugReport[] }) {
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState(bug.admin_notes ?? "");
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [linkingDupe, setLinkingDupe] = useState(false);
  const [dupeSearchQuery, setDupeSearchQuery] = useState("");
  const [dupeLinked, setDupeLinked] = useState(bug.duplicate_of ?? null);

  // Auto-suggest priority
  const suggestedPriority = useMemo(() => suggestPriority(bug.title, bug.description), [bug.title, bug.description]);
  const [appliedSuggest, setAppliedSuggest] = useState(false);

  const filteredDupes = useMemo(() => {
    const q = dupeSearchQuery.toLowerCase().trim();
    if (!q) return allBugs.filter((b) => b.id !== bug.id).slice(0, 8);
    return allBugs.filter((b) => b.id !== bug.id && (
      b.title.toLowerCase().includes(q) ||
      b.page_path.toLowerCase().includes(q) ||
      b.id.includes(q)
    )).slice(0, 8);
  }, [allBugs, bug.id, dupeSearchQuery]);

  const handleLinkDupe = async (originalId: string) => {
    await supabase.from("bug_reports").update({ duplicate_of: originalId, status: "duplicate", updated_at: new Date().toISOString() }).eq("id", bug.id);
    setDupeLinked(originalId);
    setLinkingDupe(false);
    // Notify the tester
    if (bug.filed_by) {
      const original = allBugs.find((b) => b.id === originalId);
      await supabase.from("community_notifications").insert({
        user_id: bug.filed_by,
        type: "bug_report_update",
        title: `Bug "${bug.title.slice(0, 60)}" marked as duplicate`,
        body: original ? `This is a known issue: "${original.title.slice(0, 80)}"` : "This bug is a duplicate of a known issue.",
        link: "/testing?tab=bugs",
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
  };

  const priCfg = PRIORITY_CFG[bug.priority];
  const stsCfg = STATUS_CFG[bug.status];

  const handleSave = async (newStatus: BugStatus) => {
    setSaving(true);
    await onUpdate(bug.id, newStatus, notes);
    setSaving(false);
  };

  const handleConvertToTestCase = async () => {
    if (bug.converted_to_test_case) return;
    setConverting(true);
    const { data, error } = await supabase.from("test_cases").insert({
      feature_id: "bug_derived",
      feature_label: `Bug: ${bug.page_path}`,
      scenario: bug.title,
      expected_result: bug.description,
      priority: bug.priority === "critical" ? "critical" : bug.priority === "high" ? "standard" : "low",
      requires_dual_validation: bug.priority === "critical",
      status: "untested",
      archived: false,
      sort_order: 99,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).select("id").maybeSingle();
    if (!error && data) {
      const testCaseId = (data as { id: string }).id;
      
      // Update the bug report
      await supabase.from("bug_reports").update({
        converted_to_test_case: testCaseId,
        converted_at: new Date().toISOString(),
      }).eq("id", bug.id);
      
      // Also link in the test_case_links table for R034 audit trail
      await supabase.from("test_case_links").insert({
        bug_report_id: bug.id,
        test_template_id: testCaseId,
        generated_by: "auto",
        status: "approved",
      });
      
      // Notify the tester who filed it
      if (bug.filed_by) {
        await supabase.from("community_notifications").insert({
          user_id: bug.filed_by,
          type: "bug_converted",
          title: `Your bug "${bug.title.slice(0, 60)}" was converted to a test case`,
          body: "An admin created a formal test case from your bug report. It will now be tracked in the Testing Hub.",
          link: "/testing?tab=queue",
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
    }
    setConverting(false);
    window.location.reload();
  };

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        border: `1px solid ${bug.priority === "critical" && bug.status === "open" ? "rgba(239,68,68,0.35)" : border}`,
        background: "#fff",
      }}
    >
      {/* Row header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer transition-colors"
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "var(--color-surface-alt)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
      >
        <i className={`${priCfg.icon} text-base flex-shrink-0 mt-0.5`} style={{ color: priCfg.color }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full border whitespace-nowrap"
              style={{ background: priCfg.bg, borderColor: priCfg.border, color: priCfg.color }}>
              {priCfg.label}
            </span>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap"
              style={{ background: stsCfg.bg, borderColor: stsCfg.border, color: stsCfg.color }}>
              <i className={`${stsCfg.icon} text-[9px] mr-0.5`} />{stsCfg.label}
            </span>
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-md whitespace-nowrap" style={{ background: "var(--color-surface-muted)", color: textFaint }}>
              {bug.page_path}
            </span>
          </div>
          <p className="text-sm font-semibold leading-snug" style={{ color: text }}>{bug.title}</p>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            <span className="text-[10px]" style={{ color: textFaint }}>
              {bug.filed_by_name ?? bug.filed_by_email ?? "Unknown"}
            </span>
            <span className="text-[10px]" style={{ color: textFaint }}>{timeSince(bug.created_at)}</span>
            {bug.tester_simulated_role && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: `${accent}10`, color: accent }}>
                simulated: {bug.tester_simulated_role}
              </span>
            )}
            {bug.tester_role && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: textFaint }}>
                {bug.tester_role}
              </span>
            )}
          </div>
        </div>
        <i className={`ri-arrow-down-s-line text-sm flex-shrink-0 mt-1 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} style={{ color: textFaint }} />
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-4" style={{ borderTop: `1px solid ${border}` }}>
          {/* Description */}
          <div className="pt-4">
            <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Description</p>
            <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: textMuted }}>{bug.description}</p>
          </div>

          {bug.steps_to_reproduce && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Steps to Reproduce</p>
              <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: textMuted }}>{bug.steps_to_reproduce}</p>
            </div>
          )}

          {/* Environment */}
          <div className="rounded-xl p-3 flex gap-6 flex-wrap" style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}` }}>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: textFaint }}>Full URL</p>
              <a href={bug.page_url} target="_blank" rel="noopener noreferrer" className="text-[10px] font-mono truncate max-w-[300px] block" style={{ color: accent }}>
                {bug.page_url}
              </a>
            </div>
            {bug.screen_size && (
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: textFaint }}>Screen</p>
                <p className="text-[10px]" style={{ color: textMuted }}>{bug.screen_size}</p>
              </div>
            )}
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: textFaint }}>Filed</p>
              <p className="text-[10px]" style={{ color: textMuted }}>
                {new Date(bug.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>

          {/* Convert to test case */}
          {!bug.converted_to_test_case ? (
            <button
              onClick={handleConvertToTestCase}
              disabled={converting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all whitespace-nowrap self-start disabled:opacity-50"
              style={{ borderColor: `${accent}30`, color: accent, background: `${accent}06` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}12`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}06`; }}
            >
              {converting ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-test-tube-line text-xs" />}
              Convert to Test Case
            </button>
          ) : (
            <div className="flex items-center gap-3 px-3 py-2 rounded-xl flex-wrap" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <i className="ri-checkbox-circle-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
              <p className="text-xs font-semibold" style={{ color: "var(--color-success)" }}>Converted to test case</p>
              {bug.converted_at && <p className="text-[10px]" style={{ color: "var(--color-success)" }}>{new Date(bug.converted_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</p>}
              <a
                href={`/admin?tab=test_cases`}
                className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap ml-auto"
                style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#15803d" }}
                onClick={(e) => e.stopPropagation()}
              >
                <i className="ri-external-link-line text-[10px]" />
                View in Test Manager
              </a>
            </div>
          )}

          {/* Severity auto-suggest */}
          {suggestedPriority && suggestedPriority !== bug.priority && !appliedSuggest && (
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ background: `${PRIORITY_CFG[suggestedPriority].bg}`, border: `1px solid ${PRIORITY_CFG[suggestedPriority].border}` }}>
              <i className="ri-magic-line text-sm flex-shrink-0" style={{ color: PRIORITY_CFG[suggestedPriority].color }} />
              <div className="flex-1">
                <p className="text-xs font-bold" style={{ color: text }}>Severity suggestion: <span style={{ color: PRIORITY_CFG[suggestedPriority].color }}>{suggestedPriority}</span></p>
                <p className="text-[10px]" style={{ color: textMuted }}>Based on keywords in the title and description</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={async () => { setAppliedSuggest(true); await onUpdate(bug.id, suggestedPriority, notes); }}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                  style={{ background: `${PRIORITY_CFG[suggestedPriority].color}15`, border: `1px solid ${PRIORITY_CFG[suggestedPriority].border}`, color: PRIORITY_CFG[suggestedPriority].color }}
                >
                  Apply
                </button>
                <button onClick={() => setAppliedSuggest(true)} className="text-[10px] px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap" style={{ color: textFaint }}>
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Duplicate linking */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Duplicate Linking</p>
              {!linkingDupe && !dupeLinked && (
                <button
                  onClick={() => setLinkingDupe(true)}
                  className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer transition-colors"
                  style={{ color: textFaint }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                >
                  <i className="ri-link text-[10px]" />Link to original
                </button>
              )}
            </div>

            {dupeLinked && (() => {
              const original = allBugs.find((b) => b.id === dupeLinked);
              return (
                <div className="flex items-center gap-3 px-3 py-2 rounded-xl" style={{ background: "rgba(167,139,250,0.08)", border: "1px solid rgba(167,139,250,0.2)" }}>
                  <i className="ri-file-copy-line text-[var(--color-accent)] text-sm flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold" style={{ color: text }}>Duplicate of: {original?.title?.slice(0, 60) ?? dupeLinked}</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>{original?.page_path ?? ""}</p>
                  </div>
                  <button onClick={() => { setDupeLinked(null); supabase.from("bug_reports").update({ duplicate_of: null }).eq("id", bug.id); }}
                    className="text-[10px] text-[var(--color-accent)] cursor-pointer whitespace-nowrap">
                    Unlink
                  </button>
                </div>
              );
            })()}

            {linkingDupe && (
              <div className="flex flex-col gap-2 p-3 rounded-xl" style={{ background: "var(--color-surface)", border: `1px solid ${border}` }}>
                <input
                  value={dupeSearchQuery}
                  onChange={(e) => setDupeSearchQuery(e.target.value)}
                  placeholder="Search by title or page path…"
                  className="w-full px-3 py-2 rounded-lg text-xs focus:outline-none"
                  style={{ border: `1px solid ${border}`, color: text, background: "#fff" }}
                  autoFocus
                />
                <div className="flex flex-col gap-0.5 max-h-40 overflow-y-auto">
                  {filteredDupes.map((b) => (
                    <button key={b.id} onClick={() => handleLinkDupe(b.id)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-left cursor-pointer transition-colors"
                      style={{ background: "transparent" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#fff"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                    >
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                        style={{ background: `${PRIORITY_CFG[b.priority].bg}`, color: PRIORITY_CFG[b.priority].color }}>
                        {PRIORITY_CFG[b.priority].label}
                      </span>
                      <span className="text-xs flex-1 truncate" style={{ color: text }}>{b.title}</span>
                      <span className="text-[9px] font-mono flex-shrink-0" style={{ color: textFaint }}>{b.page_path}</span>
                    </button>
                  ))}
                  {filteredDupes.length === 0 && (
                    <p className="text-[11px] text-center py-3" style={{ color: textFaint }}>No matching bugs found</p>
                  )}
                </div>
                <button onClick={() => setLinkingDupe(false)} className="text-[10px] cursor-pointer text-center" style={{ color: textFaint }}>Cancel</button>
              </div>
            )}
          </div>

          {/* Admin controls */}
          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: `${accent}05`, border: `1px solid ${accent}15` }}>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Admin Controls</p>

            {/* Status picker */}
            <div>
              <p className="text-[10px] font-semibold mb-2" style={{ color: textMuted }}>Status</p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(STATUS_CFG) as BugStatus[]).map((s) => {
                  const cfg = STATUS_CFG[s];
                  const isActive = bug.status === s;
                  return (
                    <button
                      key={s}
                      onClick={() => handleSave(s)}
                      disabled={saving}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                      style={isActive
                        ? { background: cfg.bg, borderColor: cfg.border, color: cfg.color }
                        : { background: "transparent", borderColor: border, color: textMuted }
                      }
                    >
                      <i className={`${cfg.icon} text-[10px]`} />
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Admin notes */}
            <div>
              <p className="text-[10px] font-semibold mb-1.5" style={{ color: textMuted }}>Notes for tester</p>
              <textarea
                value={notes}
                onChange={(e) => { if (e.target.value.length <= 500) setNotes(e.target.value); }}
                placeholder="e.g. Fixed in latest deploy · Duplicate of #23 · Cannot reproduce — need more steps"
                rows={2}
                maxLength={500}
                className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none"
                style={{ background: "#fff", border: `1px solid ${border}`, color: text }}
              />
              <button
                onClick={() => handleSave(bug.status)}
                disabled={saving}
                className="mt-1.5 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: `${accent}12`, color: accent, border: `1px solid ${accent}25` }}
              >
                {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-save-line text-xs" />}
                Save Notes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BugReportsAdminTab() {
  const { user } = useAuth();
  const palette = usePalette();
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<BugStatus | "all">("all");
  const [filterPriority, setFilterPriority] = useState<BugPriority | "all">("all");
  const [filterPath, setFilterPath] = useState("");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const PRIORITY_GROUP_ORDER: BugPriority[] = ["critical", "high", "medium", "low"];
  const accordion = useAccordion("admin-bugs-accordion", PRIORITY_GROUP_ORDER);
  const searchActive = search.trim().length > 0;

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchBugs = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bug_reports")
      .select("*")
      .order("priority", { ascending: true })
      .order("created_at", { ascending: false });
    if (data) setBugs(data as BugReport[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  const handleUpdate = async (id: string, status: BugStatus, adminNotes: string) => {
    const update: Record<string, unknown> = {
      status,
      admin_notes: adminNotes || null,
      updated_at: new Date().toISOString(),
    };
    if (status === "fixed" || status === "wont_fix") {
      update.resolved_at = new Date().toISOString();
      update.resolved_by = user?.id ?? null;
    }
    const { error } = await supabase.from("bug_reports").update(update).eq("id", id);
    if (error) { showToast("Failed to update", false); return; }
    setBugs((prev) => prev.map((b) => b.id === id ? { ...b, status, admin_notes: adminNotes || null } as BugReport : b));

    // If fixed/wont_fix, notify the tester via community_notifications
    // (tester will get a confirmation prompt in their inbox)
    if (status === "fixed" || status === "wont_fix") {
      const bug = bugs.find((b) => b.id === id);
      if (bug?.filed_by) {
        await supabase.from("community_notifications").insert({
          user_id: bug.filed_by,
          type: "bug_report_update",
          title: status === "fixed"
            ? `Bug "${bug.title.slice(0, 60)}" marked as Fixed — can you confirm?`
            : `Bug "${bug.title.slice(0, 60)}" marked as Won\'t Fix`,
          body: adminNotes
            ? `Admin notes: ${adminNotes.slice(0, 120)}`
            : status === "fixed"
            ? `Your bug on ${bug.page_path} has been fixed. Please verify and reply if it\'s still present.`
            : `Your bug report on ${bug.page_path} has been marked as Won\'t Fix.`,
          link: "/testing?tab=bugs",
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
    }

    showToast(`Updated to ${STATUS_CFG[status].label}`);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return bugs.filter((b) => {
      if (filterStatus !== "all" && b.status !== filterStatus) return false;
      if (filterPriority !== "all" && b.priority !== filterPriority) return false;
      if (filterPath && !b.page_path.toLowerCase().includes(filterPath.toLowerCase())) return false;
      if (q) {
        return (
          b.title.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.page_path.toLowerCase().includes(q) ||
          (b.filed_by_name ?? "").toLowerCase().includes(q) ||
          (b.steps_to_reproduce ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bugs, filterStatus, filterPriority, filterPath, search]);

  // Group filtered bugs by priority
  const grouped = useMemo(() => {
    return PRIORITY_GROUP_ORDER.reduce<Record<BugPriority, BugReport[]>>(
      (acc, p) => { acc[p] = filtered.filter((b) => b.priority === p); return acc; },
      { critical: [], high: [], medium: [], low: [] }
    );
  }, [filtered]);

  const counts = {
    total: bugs.length,
    open: bugs.filter((b) => b.status === "open").length,
    investigating: bugs.filter((b) => b.status === "investigating").length,
    fixed: bugs.filter((b) => b.status === "fixed").length,
    critical: bugs.filter((b) => b.priority === "critical" && ["open", "investigating"].includes(b.status)).length,
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Bug Reports</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            All bugs filed by testers — triage, update status, add resolution notes
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {counts.critical > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <i className="ri-alarm-warning-line text-xs" style={{ color: "var(--color-danger)" }} />
              <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>{counts.critical} critical open</span>
            </div>
          )}
          <button
            onClick={fetchBugs}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Critical alert */}
      {!loading && counts.critical > 0 && (
        <div className="rounded-2xl border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] p-4 flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
            <i className="ri-alarm-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: text }}>
              {counts.critical} critical bug{counts.critical > 1 ? "s" : ""} open
            </p>
            <p className="text-xs mt-0.5" style={{ color: textMuted }}>
              These are marked critical by your testers — review and update status immediately.
            </p>
          </div>
        </div>
      )}

      {/* Stat strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Filed",   value: counts.total,        color: accent },
          { label: "Open",          value: counts.open,          color: "var(--color-danger)" },
          { label: "Investigating", value: counts.investigating, color: "#f97316" },
          { label: "Fixed",         value: counts.fixed,         color: "#22c55e" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <p className="text-2xl font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: textMuted }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Search bar */}
      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search bugs by title, description, path, reporter…"
          className="w-full pl-8 pr-8 py-2.5 rounded-xl text-xs focus:outline-none"
          style={{ border: `1px solid ${search ? accent : border}`, color: text, background: cardBg, transition: "border-color 0.15s" }}
        />
        {search && (
          <button onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: textFaint, color: "#fff" }}>
            <i className="ri-close-line text-[9px]" />
          </button>
        )}
      </div>
      {search && (
        <p className="-mt-3 text-[11px]" style={{ color: textMuted }}>
          {filtered.length} result{filtered.length !== 1 ? "s" : ""} for &ldquo;{search}&rdquo;
        </p>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-2">
        {/* Status row */}
        <div className="flex flex-wrap gap-1.5">
          {(["all", "open", "investigating", "fixed", "wont_fix", "duplicate"] as (BugStatus | "all")[]).map((s) => {
            const isActive = filterStatus === s;
            const cfg = s !== "all" ? STATUS_CFG[s] : null;
            return (
              <button key={s} onClick={() => setFilterStatus(s)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: cfg ? cfg.bg : `${accent}12`, borderColor: cfg ? cfg.border : `${accent}30`, color: cfg ? cfg.color : accent }
                  : { background: "transparent", borderColor: border, color: textFaint }
                }>
                {cfg && <i className={`${cfg.icon} text-[10px]`} />}
                {s === "all" ? "All Statuses" : s === "wont_fix" ? "Won't Fix" : STATUS_CFG[s as BugStatus].label}
              </button>
            );
          })}
        </div>
        {/* Priority + path filter row */}
        <div className="flex flex-wrap gap-1.5 items-center">
          {(["all", "critical", "high", "medium", "low"] as (BugPriority | "all")[]).map((p) => {
            const isActive = filterPriority === p;
            const cfg = p !== "all" ? PRIORITY_CFG[p] : null;
            return (
              <button key={p} onClick={() => setFilterPriority(p)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: cfg ? cfg.bg : `${accent}12`, borderColor: cfg ? cfg.border : `${accent}30`, color: cfg ? cfg.color : accent }
                  : { background: "transparent", borderColor: border, color: textFaint }
                }>
                {p === "all" ? "All Priorities" : PRIORITY_CFG[p as BugPriority].label}
              </button>
            );
          })}
          <input
            value={filterPath}
            onChange={(e) => setFilterPath(e.target.value)}
            placeholder="Filter by page path…"
            className="ml-auto px-3 py-1.5 rounded-xl text-xs focus:outline-none"
            style={{ border: `1px solid ${border}`, color: text, background: cardBg, width: "180px" }}
          />
        </div>
      </div>

      {/* Grouped list by priority */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2">
          <i className="ri-bug-line text-3xl" style={{ color: textFaint }} />
          <p className="text-sm" style={{ color: textMuted }}>No bug reports match your filters</p>
        </div>
      ) : searchActive ? (
        // When searching — flat list, no groups
        <div className="flex flex-col gap-2">
          {filtered.map((bug) => (
            <BugRow key={bug.id} bug={bug} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} onUpdate={handleUpdate} allBugs={bugs} />
          ))}
        </div>
      ) : (
        // Grouped accordion by priority
        <div className="flex flex-col gap-3">
          {PRIORITY_GROUP_ORDER.map((priority) => {
            const groupBugs = grouped[priority];
            if (groupBugs.length === 0) return null;
            const cfg = PRIORITY_CFG[priority];
            const isOpen = accordion.isOpen(priority);
            const openCount = groupBugs.filter((b) => b.status === "open" || b.status === "investigating").length;
            return (
              <div key={priority} ref={accordion.setGroupRef(priority)} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${isOpen ? cfg.border : border}` }}>
                <button
                  onClick={() => accordion.toggle(priority)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-colors"
                  style={{ background: isOpen ? cfg.bg : "var(--color-surface-muted)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = cfg.bg; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = isOpen ? cfg.bg : "var(--color-surface-muted)"; }}
                >
                  <i className={isOpen ? "ri-arrow-down-s-line text-sm" : "ri-arrow-right-s-line text-sm"} style={{ color: isOpen ? cfg.color : textFaint }} />
                  <i className={`${cfg.icon} text-sm flex-shrink-0`} style={{ color: cfg.color }} />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: text }}>{cfg.label}</span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: isOpen ? cfg.border : "var(--color-border)", color: isOpen ? cfg.color : textFaint }}>
                    {groupBugs.length} bug{groupBugs.length !== 1 ? "s" : ""}
                  </span>
                  {openCount > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--color-danger)" }}>
                      {openCount} open
                    </span>
                  )}
                </button>
                {isOpen && (
                  <div className="flex flex-col gap-2 p-3" style={{ background: "var(--color-card)" }}>
                    {groupBugs.map((bug) => (
                      <BugRow key={bug.id} bug={bug} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} onUpdate={handleUpdate} allBugs={bugs} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border ${
          toast.ok ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]" : "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]"
        }`}>
          <i className={toast.ok ? "ri-check-line" : "ri-close-line"} />{toast.msg}
        </div>
      )}
    </div>
  );
}
