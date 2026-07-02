import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface CalcIssue {
  id: string;
  claim: string;
  page: string;
  page_label: string;
  flagged_text: string;
  suggested_correction: string;
  source_url: string | null;
  status: string;
  severity: string;
  created_at: string;
}

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

export default function CalculatorAuditTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [issues, setIssues] = useState<CalcIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("fact_checks")
      .select("*")
      .or("claim.ilike.[Wrong calculation%,claim.ilike.[Wrong product data%,claim.ilike.[Calculator%")
      .in("status", ["pending", "investigating"])
      .order("severity")
      .order("created_at");
    setIssues((data ?? []) as CalcIssue[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const resolve = async (id: string, status: "corrected" | "dismissed") => {
    setSubmitting(id);
    await supabase.from("fact_checks").update({ status, admin_notes: notes[id] ?? null, updated_at: new Date().toISOString() }).eq("id", id);
    if (user) {
      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id, action_type: `calc_audit_${status}`, target_id: id, target_type: "fact_check",
        note: `Calculator audit: ${status}. ${notes[id] ? `Notes: ${notes[id]}` : ""}`,
      });
    }
    showToast(`Calculator issue marked as ${status}`, "success");
    setExpandedId(null);
    load();
    setSubmitting(null);
  };

  const escalate = async (issue: CalcIssue) => {
    await supabase.from("test_cases").insert({
      feature_id: issue.page,
      feature_label: issue.page_label,
      scenario: `Calculator audit: ${issue.flagged_text?.slice(0, 100) ?? issue.claim?.slice(0, 100)}`,
      expected_result: issue.suggested_correction || "Calculator output should match correct formula",
      priority: "critical",
      status: "untested",
      created_by: user?.id ?? null,
      source_fact_check_id: issue.id,
      sort_order: 999,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    showToast("Escalated to Testing Hub for calculator verification", "success");
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
          <i className="ri-calculator-line text-sm" style={{ color: accent }} />
        </div>
        <div>
          <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Calculator Math Audit</p>
          <p className="text-xs" style={{ color: textMuted }}>Issues reported specifically about calculator outputs, formulas, or wrong product data used in calculations. These require technical verification against electrical engineering formulas.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">{[1, 2].map((i) => <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : issues.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-calculator-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="font-semibold text-sm" style={{ color: textMuted }}>No pending calculator issues</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {issues.map((issue) => {
            const isExpanded = expandedId === issue.id;
            return (
              <div key={issue.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/20 text-[var(--color-warning)] flex-shrink-0">
                      <i className="ri-calculator-line text-[9px] mr-1" />Calculator
                    </span>
                    <span className="text-xs font-semibold" style={{ color: accent }}>{issue.page_label}</span>
                    <span className="ml-auto text-[10px]" style={{ color: textFaint }}>{new Date(issue.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</span>
                  </div>
                  {issue.flagged_text && (
                    <div className="rounded-lg p-2.5 mb-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                      <p className="text-[10px] text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)] uppercase tracking-wide mb-1">Reported issue</p>
                      <p className="text-xs italic" style={{ color: textMuted }}>&ldquo;{issue.flagged_text}&rdquo;</p>
                    </div>
                  )}
                  {issue.suggested_correction && (
                    <div className="rounded-lg p-2.5 mb-3 bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                      <p className="text-[10px] text-[var(--color-success)]/70 uppercase tracking-wide mb-1">Suggested fix</p>
                      <p className="text-xs" style={{ color: textMuted }}>{issue.suggested_correction}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button onClick={() => setExpandedId(isExpanded ? null : issue.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}>
                      <i className="ri-edit-line text-xs" />{isExpanded ? "Collapse" : "Review"}
                    </button>
                    <button onClick={() => escalate(issue)}
                      className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                      style={{ color: textFaint }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                      <i className="ri-test-tube-line text-[10px]" />Escalate to Testers
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 flex flex-col gap-3" style={{ borderTop: `1px solid ${border}` }}>
                    <textarea value={notes[issue.id] ?? ""} onChange={(e) => setNotes((p) => ({ ...p, [issue.id]: e.target.value }))}
                      placeholder="Notes on the math verification — what did you confirm?" rows={3} maxLength={500}
                      className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
                      style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }} />
                    <div className="flex gap-2">
                      <button onClick={() => resolve(issue.id, "corrected")} disabled={submitting === issue.id}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
                        <i className="ri-check-line text-xs" />Confirmed — Fix Needed
                      </button>
                      <button onClick={() => resolve(issue.id, "dismissed")} disabled={submitting === issue.id}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}>
                        <i className="ri-close-line text-xs" />Math is Correct
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
