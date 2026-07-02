/**
 * CalculatorIssueReportsTab — CALCULATION LOGIC ISSUES ONLY
 * 
 * Shows only calc_logic type issues: wrong formulas / calculation algorithms.
 * These are engineering/code problems that need a code fix + test case.
 *
 * DATA issues (wrong product specs) live in Specs Hub → Calculator Data Issues.
 * This clean split means spec reviewers fix data, engineering fixes logic.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { safeParseJson } from "@/lib/safeStorage";

type IssueType = "calc_logic";
type IssueStatus = "pending" | "investigating" | "resolved" | "dismissed";

interface CalculatorIssue {
  id: string;
  claim: string;
  context: string | null;
  severity: string;
  status: string;
  created_at: string;
  page_path: string | null;
  section_id: string | null;
  user_id: string | null;
  reviewer_notes: string | null;
  resolved_at: string | null;
  // Parsed from context
  issue_type?: IssueType;
  feature_label?: string;
  calculator_input?: Record<string, unknown>;
  calculator_output?: Record<string, unknown>;
  expected_result?: string | null;
}

function parseIssue(raw: CalculatorIssue): CalculatorIssue {
  try {
    const ctx = raw.context ? safeParseJson(raw.context, {} as Record<string, unknown>) : {};
    return {
      ...raw,
      issue_type: ctx.issue_type ?? "data_issue",
      feature_label: ctx.feature_label ?? raw.section_id ?? "Unknown",
      calculator_input: ctx.calculator_input ?? null,
      calculator_output: ctx.calculator_output ?? null,
      expected_result: ctx.expected_result ?? null,
    };
  } catch {
    return { ...raw, issue_type: "data_issue", feature_label: raw.section_id ?? "Unknown" };
  }
}

const ISSUE_TYPE_CONFIG: Record<string, { label: string; icon: string; color: string; bgClass: string; borderClass: string }> = {
  calc_logic: { label: "Wrong Calculation Logic", icon: "ri-calculator-line", color: "#ef4444", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bgClass: string }> = {
  pending: { label: "Pending", color: "var(--color-warning)", bgClass: "bg-[var(--color-warning)]/8" },
  investigating: { label: "Investigating", color: "#eab308", bgClass: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]" },
  resolved: { label: "Resolved", color: "var(--color-success)", bgClass: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]" },
  dismissed: { label: "Dismissed", color: "var(--color-ink-faint)", bgClass: "bg-[var(--color-surface-subtle)]" },
};

function IssueCard({
  issue, onStatusChange, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
}: {
  issue: CalculatorIssue;
  onStatusChange: (id: string, status: IssueStatus, notes?: string) => Promise<void>;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState(issue.reviewer_notes ?? "");
  const [saving, setSaving] = useState(false);

  const typeCfg = ISSUE_TYPE_CONFIG[issue.issue_type ?? "data_issue"];
  const statusCfg = STATUS_CONFIG[issue.status] ?? STATUS_CONFIG.pending;

  const handleStatusChange = async (status: IssueStatus) => {
    setSaving(true);
    await onStatusChange(issue.id, status, notes.trim() || undefined);
    setSaving(false);
  };

  const daysSince = Math.floor((Date.now() - new Date(issue.created_at).getTime()) / 86400000);

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-3 p-4 text-left cursor-pointer transition-colors"
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = sidebarBg; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
      >
        {/* Type badge */}
        <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 ${typeCfg.bgClass}`}>
          <i className={`${typeCfg.icon} text-sm`} style={{ color: typeCfg.color }} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${typeCfg.bgClass} ${typeCfg.borderClass} whitespace-nowrap`} style={{ color: typeCfg.color }}>
              <i className={`${typeCfg.icon} text-[9px]`} />
              {typeCfg.label}
            </span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold ${statusCfg.bgClass} whitespace-nowrap`} style={{ color: statusCfg.color }}>
              {statusCfg.label}
            </span>
            {issue.severity === "major" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] whitespace-nowrap">
                <i className="ri-alarm-warning-line text-[9px]" />Major
              </span>
            )}
            <span className="text-[10px]" style={{ color: textFaint }}>{issue.feature_label}</span>
          </div>
          <p className="text-sm font-semibold leading-snug" style={{ color: text }}>
            {issue.claim.replace(/^\[.*?\]\s*/, "").replace(/^[^:]+:\s*/, "")}
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
            {issue.page_path} · {daysSince === 0 ? "Today" : `${daysSince}d ago`}
          </p>
        </div>

        <i className={`ri-arrow-down-s-line text-sm flex-shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} style={{ color: textFaint }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-4 pt-4" style={{ borderTop: `1px solid ${border}` }}>
          {/* Calculator context */}
          {(issue.calculator_input || issue.calculator_output) && (
            <div className="rounded-xl p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: textFaint }}>Calculator Context</p>
              {issue.calculator_input && (
                <div className="mb-2">
                  <p className="text-[10px] font-semibold mb-1" style={{ color: textMuted }}>Inputs used:</p>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(issue.calculator_input).map(([k, v]) => (
                      <span key={k} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: cardBg, border: `1px solid ${border}`, color: textMuted }}>
                        {k}: {String(v)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {issue.calculator_output && (
                <div className="mb-2">
                  <p className="text-[10px] font-semibold mb-1" style={{ color: textMuted }}>Output produced:</p>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(issue.calculator_output).map(([k, v]) => (
                      <span key={k} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: cardBg, border: `1px solid ${border}`, color: textMuted }}>
                        {k}: {String(v)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {issue.expected_result && (
                <div>
                  <p className="text-[10px] font-semibold mb-1" style={{ color: textMuted }}>User expected:</p>
                  <p className="text-xs" style={{ color: text }}>{issue.expected_result}</p>
                </div>
              )}
            </div>
          )}

          {/* Routing guidance */}
          <div className="rounded-xl p-3" style={{ backgroundColor: `${typeCfg.color}08`, border: `1px solid ${typeCfg.color}20` }}>
            <div className="flex items-start gap-2">
              <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: typeCfg.color }} />
              <div>
                <p className="text-xs font-bold mb-0.5" style={{ color: text }}>
                  {issue.issue_type === "data_issue" ? "Data Issue — Route to Product Team" : "Calculation Issue — Route to Engineering"}
                </p>
                <p className="text-[11px]" style={{ color: textMuted }}>
                  {issue.issue_type === "data_issue"
                    ? "Check the product specs in the database. If confirmed, update the product data and mark resolved. Consider creating a test case to prevent regression."
                    : "Review the calculation formula in the codebase. If confirmed, fix the logic and create a test case with the correct expected output."}
                </p>
              </div>
            </div>
          </div>

          {/* Reviewer notes */}
          <div>
            <label className="text-xs font-semibold block mb-1.5" style={{ color: textMuted }}>Reviewer notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add investigation notes, fix details, or reason for dismissal..."
              maxLength={500}
              rows={2}
              className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none transition-colors"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
              onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {issue.status !== "investigating" && (
              <button
                onClick={() => handleStatusChange("investigating")}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <i className="ri-search-line text-xs" />Investigating
              </button>
            )}
            {issue.status !== "resolved" && (
              <button
                onClick={() => handleStatusChange("resolved")}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <i className="ri-check-double-line text-xs" />Mark Resolved
              </button>
            )}
            {issue.status !== "dismissed" && (
              <button
                onClick={() => handleStatusChange("dismissed")}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ border: `1px solid ${border}`, color: textFaint }}
              >
                <i className="ri-close-line text-xs" />Dismiss
              </button>
            )}
            {saving && <i className="ri-loader-4-line animate-spin text-sm" style={{ color: accent }} />}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CalculatorIssueReportsTab() {
  const { profile } = useAuth();
  const palette = usePalette();
  const [issues, setIssues] = useState<CalculatorIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<IssueType | "all">("all");
  const [filterStatus, setFilterStatus] = useState<IssueStatus | "all">("pending");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    // Only calc_logic issues — data issues live in Specs Hub
    const { data } = await supabase
      .from("fact_checks")
      .select("id, claim, context, severity, status, created_at, page_path, section_id, user_id, reviewer_notes, resolved_at")
      .ilike("claim", "[Wrong calculation%")
      .order("created_at", { ascending: false });

    if (data) setIssues((data as CalculatorIssue[]).map(parseIssue));
    setLoading(false);
  }, []);

  useEffect(() => { fetchIssues(); }, [fetchIssues]);

  const handleStatusChange = async (id: string, status: IssueStatus, notes?: string) => {
    const update: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
      reviewed_by: profile?.id,
    };
    if (notes) update.reviewer_notes = notes;
    if (status === "resolved") update.resolved_at = new Date().toISOString();

    const { error } = await supabase.from("fact_checks").update(update).eq("id", id);
    if (error) { showToast("Failed to update", "error"); return; }
    setIssues((prev) => prev.map((i) => i.id === id ? { ...i, status, reviewer_notes: notes ?? i.reviewer_notes } : i));
    showToast(status === "resolved" ? "Marked as resolved" : status === "dismissed" ? "Dismissed" : "Status updated");
  };

  const filtered = issues.filter((i) => {
    if (filterStatus !== "all" && i.status !== filterStatus) return false;
    return true;
  });

  const counts = {
    all: issues.length,
    calc_logic: issues.length,
    pending: issues.filter((i) => i.status === "pending").length,
    investigating: issues.filter((i) => i.status === "investigating").length,
    resolved: issues.filter((i) => i.status === "resolved").length,
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Calculation Logic Issues</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Wrong formulas or algorithms — these need a code fix. Wrong product data issues live in Specs Hub.
          </p>
        </div>
        <button
          onClick={fetchIssues}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Single explanation card */}
      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
          <i className="ri-calculator-line text-base" style={{ color: "#ef4444" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold mb-1" style={{ color: text }}>Engineering queue — code needs fixing</p>
          <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>
            These reports mean the <strong>formula or algorithm is wrong</strong> — the product data is fine, but the calculation itself produced an incorrect result.
            Review the logic, fix the code, create a regression test case in Testing Hub, then mark resolved.
            Wrong product <em>data</em> issues are handled by the Spec Review team in the Specs Hub.
          </p>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <span className="text-[10px] font-semibold" style={{ color: "#ef4444" }}>
              <i className="ri-arrow-right-s-line" />Fix formula in codebase
            </span>
            <span className="text-[10px]" style={{ color: textFaint }}>·</span>
            <span className="text-[10px] font-semibold" style={{ color: accent }}>
              <i className="ri-arrow-right-s-line" />Add regression test in Testing Hub
            </span>
          </div>
        </div>
        <span className="text-2xl font-black flex-shrink-0" style={{ color: counts.pending > 0 ? "#ef4444" : textFaint }}>{counts.pending}</span>
      </div>

      {/* Status Filters */}
      <div className="flex flex-wrap gap-1.5">
          {([
            { id: "all" as const, label: "All Status" },
            { id: "pending" as const, label: "Pending" },
            { id: "investigating" as const, label: "Investigating" },
            { id: "resolved" as const, label: "Resolved" },
            { id: "dismissed" as const, label: "Dismissed" },
          ]).map((f) => {
            const isActive = filterStatus === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setFilterStatus(f.id)}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: `${accent}15`, borderColor: `${accent}30`, color: accent }
                  : { background: "transparent", borderColor: border, color: textFaint }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ backgroundColor: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-sm font-bold" style={{ color: text }}>No issues match this filter</p>
          <p className="text-xs" style={{ color: textMuted }}>
            {filterStatus === "pending" ? "No pending calculator issues — great!" : "Try a different filter"}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((issue) => (
            <IssueCard
              key={issue.id}
              issue={issue}
              onStatusChange={handleStatusChange}
              accent={accent}
              border={border}
              text={text}
              textMuted={textMuted}
              textFaint={textFaint}
              cardBg={cardBg}
              sidebarBg={sidebarBg}
            />
          ))}
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border ${
          toast.type === "success" ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]" : "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]"
        }`}>
          <i className={toast.type === "success" ? "ri-check-line" : "ri-close-line"} />
          {toast.msg}
        </div>
      )}
    </div>
  );
}
