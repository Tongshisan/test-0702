import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

/**
 * SpecCalcDataTab — Appears in the Specs Hub
 * Shows calculator reports where the root cause is wrong product DATA / SPECS
 * (issue_type = "data_issue"). These need the spec reviewer team to fix the database.
 *
 * calc_logic issues (wrong formula/code) live in Admin Hub → Calc Logic Issues.
 */

type IssueStatus = "pending" | "investigating" | "resolved" | "dismissed";

interface DataIssue {
  id: string;
  claim: string;
  context: string | null;
  severity: string;
  status: string;
  created_at: string;
  page_path: string | null;
  section_id: string | null;
  reviewer_notes: string | null;
  resolved_at: string | null;
  // parsed
  feature_label?: string;
  calculator_input?: Record<string, unknown>;
  calculator_output?: Record<string, unknown>;
  expected_result?: string | null;
}

function parseIssue(raw: DataIssue): DataIssue {
  try {
    const ctx = raw.context ? safeParseJson(raw.context, {} as Record<string, unknown>) : {};
    return {
      ...raw,
      feature_label: ctx.feature_label ?? raw.section_id ?? "Unknown",
      calculator_input: ctx.calculator_input ?? null,
      calculator_output: ctx.calculator_output ?? null,
      expected_result: ctx.expected_result ?? null,
    };
  } catch {
    return { ...raw, feature_label: raw.section_id ?? "Unknown" };
  }
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

interface IssueCardProps {
  issue: DataIssue;
  onStatusChange: (id: string, status: IssueStatus, notes?: string) => Promise<void>;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

function IssueCard({ issue, onStatusChange, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: IssueCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState(issue.reviewer_notes ?? "");
  const [saving, setSaving] = useState(false);

  const handleStatus = async (status: IssueStatus) => {
    setSaving(true);
    await onStatusChange(issue.id, status, notes.trim() || undefined);
    setSaving(false);
  };

  const daysSince = Math.floor((Date.now() - new Date(issue.created_at).getTime()) / 86400000);
  const statusColors: Record<string, { bg: string; color: string; label: string }> = {
    pending: { bg: "rgba(249,115,22,0.08)", color: "var(--color-warning)", label: "Pending" },
    investigating: { bg: "rgba(234,179,8,0.08)", color: "#d97706", label: "Investigating" },
    resolved: { bg: "rgba(34,197,94,0.08)", color: "#16a34a", label: "Resolved" },
    dismissed: { bg: sidebarBg, color: textFaint, label: "Dismissed" },
  };
  const statusCfg = statusColors[issue.status] ?? statusColors.pending;

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-3 p-4 text-left cursor-pointer transition-colors"
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = sidebarBg; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
          <i className="ri-database-2-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap"
              style={{ background: statusCfg.bg, color: statusCfg.color }}
            >
              {statusCfg.label}
            </span>
            {issue.severity === "major" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>
                <i className="ri-alarm-warning-line text-[9px]" />Major
              </span>
            )}
            <span className="text-[10px]" style={{ color: textFaint }}>{issue.feature_label}</span>
          </div>
          <p className="text-sm font-semibold leading-snug" style={{ color: text }}>
            {issue.claim.replace(/^\[.*?\]\s*/, "").replace(/^[^:]+:\s*/, "")}
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
            {issue.page_path ?? "Unknown page"} · {daysSince === 0 ? "Today" : `${daysSince}d ago`}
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

          {/* Guidance */}
          <div className="rounded-xl p-3" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.18)" }}>
            <div className="flex items-start gap-2">
              <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <div>
                <p className="text-xs font-bold mb-0.5" style={{ color: text }}>Data Issue — Fix Product Spec</p>
                <p className="text-[11px]" style={{ color: textMuted }}>
                  The calculator used wrong input data (bad Ah, incorrect watts, wrong voltage rating, etc.). Check the product record in Admin Hub → Products, verify against the manufacturer datasheet, and update the spec. Then mark this resolved.
                </p>
              </div>
            </div>
          </div>

          {/* Reviewer notes */}
          <div>
            <label className="text-xs font-semibold block mb-1.5" style={{ color: textMuted }}>Notes (what you found / fixed)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Battery Ah was 100 but should be 200 — corrected in Products tab."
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
                onClick={() => handleStatus("investigating")}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
                style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.25)", color: "#d97706" }}
              >
                <i className="ri-search-line text-xs" />Investigating
              </button>
            )}
            {issue.status !== "resolved" && (
              <button
                onClick={() => handleStatus("resolved")}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
                style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#16a34a" }}
              >
                <i className="ri-check-double-line text-xs" />Spec Fixed
              </button>
            )}
            {issue.status !== "dismissed" && (
              <button
                onClick={() => handleStatus("dismissed")}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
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

interface SpecCalcDataTabProps {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

export default function SpecCalcDataTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: SpecCalcDataTabProps) {
  const { profile } = useAuth();
  const [issues, setIssues] = useState<DataIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<IssueStatus | "all">("pending");

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("fact_checks")
      .select("id, claim, context, severity, status, created_at, page_path, section_id, reviewer_notes, resolved_at")
      .ilike("claim", "[Wrong product data%")
      .order("created_at", { ascending: false });

    if (data) setIssues((data as DataIssue[]).map(parseIssue));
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

    await supabase.from("fact_checks").update(update).eq("id", id);
    setIssues((prev) => prev.map((i) => i.id === id ? { ...i, status, reviewer_notes: notes ?? i.reviewer_notes } : i));
  };

  const counts = {
    pending: issues.filter((i) => i.status === "pending").length,
    investigating: issues.filter((i) => i.status === "investigating").length,
    resolved: issues.filter((i) => i.status === "resolved").length,
    dismissed: issues.filter((i) => i.status === "dismissed").length,
  };

  const filtered = filterStatus === "all" ? issues : issues.filter((i) => i.status === filterStatus);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Calculator Data Issues</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Users flagged wrong results — where the root cause is incorrect product specs in the database
          </p>
        </div>
        <button
          onClick={fetchIssues}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {/* Explainer callout */}
      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
        <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: accent }} />
        <div>
          <p className="text-xs font-bold mb-1" style={{ color: text }}>These are your queue — not engineering&apos;s</p>
          <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>
            Each report here means a calculator gave a wrong answer because the product data was bad — wrong Ah, incorrect wattage, wrong voltage rating, etc.
            Your job: find the product, verify against the datasheet, fix the spec, and mark the issue resolved.
            Calculation logic bugs (wrong formula/code) go to Admin Hub and the dev team.
          </p>
        </div>
      </div>

      {/* Status stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([
          { id: "pending", label: "Pending", value: counts.pending, color: "var(--color-warning)", bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.18)" },
          { id: "investigating", label: "Investigating", value: counts.investigating, color: "#d97706", bg: "rgba(234,179,8,0.06)", border: "rgba(234,179,8,0.18)" },
          { id: "resolved", label: "Resolved", value: counts.resolved, color: "#16a34a", bg: "rgba(34,197,94,0.06)", border: "rgba(34,197,94,0.18)" },
          { id: "dismissed", label: "Dismissed", value: counts.dismissed, color: textFaint, bg: sidebarBg, border },
        ] as const).map((s) => (
          <button
            key={s.id}
            onClick={() => setFilterStatus(filterStatus === s.id ? "all" : s.id)}
            className="rounded-xl p-4 text-left cursor-pointer transition-all"
            style={{
              background: filterStatus === s.id ? s.bg : cardBg,
              border: `1px solid ${filterStatus === s.id ? s.border : border}`,
            }}
          >
            <p className="text-2xl font-black mb-1" style={{ color: s.color }}>{s.value}</p>
            <p className="text-xs" style={{ color: textMuted }}>{s.label}</p>
          </button>
        ))}
      </div>

      {/* Filter status pills */}
      <div className="flex gap-1.5 flex-wrap">
        {([
          { id: "all" as const, label: "All" },
          { id: "pending" as const, label: "Pending" },
          { id: "investigating" as const, label: "Investigating" },
          { id: "resolved" as const, label: "Resolved" },
          { id: "dismissed" as const, label: "Dismissed" },
        ]).map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterStatus(f.id)}
            className="px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={filterStatus === f.id
              ? { background: `${accent}15`, borderColor: `${accent}30`, color: accent }
              : { background: "transparent", borderColor: border, color: textFaint }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 rounded-2xl" style={{ border: `1px dashed ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: "#16a34a" }} />
          </div>
          <p className="text-sm font-bold" style={{ color: text }}>
            {filterStatus === "pending" ? "No pending data issues — great!" : "Nothing matches this filter"}
          </p>
          <p className="text-xs" style={{ color: textMuted }}>Reports submitted via the calculator will appear here</p>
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
    </div>
  );
}
