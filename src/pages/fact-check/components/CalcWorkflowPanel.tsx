import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface CalcIssue {
  id: string;
  page_label: string;
  flagged_text: string;
  suggested_correction: string;
  status: string;
  severity: string;
  created_at: string;
  admin_notes: string | null;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

const STATUS_FLOW: { id: string; label: string; color: string; next: string | null }[] = [
  { id: "pending", label: "Open", color: "#f97316", next: "investigating" },
  { id: "investigating", label: "Investigating", color: "#e8a020", next: "fix_deployed" },
  { id: "fix_deployed", label: "Fix Deployed", color: "#0ea5e9", next: "verified" },
  { id: "verified", label: "Verified", color: "#22c55e", next: null },
];

export default function CalcWorkflowPanel({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [issues, setIssues] = useState<CalcIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "open" | "investigating" | "fix_deployed" | "verified">("all");

  const load = useCallback(async () => {
    setLoading(true);
    const query = supabase
      .from("fact_checks")
      .select("id, page_label, flagged_text, suggested_correction, status, severity, created_at, admin_notes")
      .or("claim.ilike.[Wrong calculation%,claim.ilike.[Wrong product data%,claim.ilike.[Calculator%")
      .order("created_at", { ascending: false })
      .limit(50);

    const { data } = filter === "all"
      ? await query
      : await query.eq("status", filter);

    setIssues((data ?? []) as CalcIssue[]);
    setLoading(false);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const advanceStatus = async (id: string, newStatus: string) => {
    await supabase.from("fact_checks").update({ status: newStatus, updated_at: new Date().toISOString() }).eq("id", id);
    if (user) {
      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id,
        action_type: "calc_status_changed",
        target_id: id,
        target_type: "fact_check",
        note: `Calculator issue status changed to ${newStatus}`,
      });
    }
    showToast(`Status updated to ${newStatus}`, "success");
    load();
  };

  const counts = {
    all: issues.length,
    open: issues.filter((i) => i.status === "pending").length,
    investigating: issues.filter((i) => i.status === "investigating").length,
    fix_deployed: issues.filter((i) => i.status === "fix_deployed").length,
    verified: issues.filter((i) => i.status === "verified").length,
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm font-bold" style={{ color: text }}>Calculator Issue Resolution</p>
          <p className="text-xs" style={{ color: textMuted }}>Track calculator bugs through the full workflow</p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {(["all", "open", "investigating", "fix_deployed", "verified"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer capitalize whitespace-nowrap"
              style={filter === f
                ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
                : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
              }
            >
              {f === "all" ? "All" : f.replace("_", " ")}
              <span className="ml-1 text-[9px]" style={{ color: textFaint }}>{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}
        </div>
      ) : issues.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-check-double-line text-2xl mb-2" style={{ color: accent }} />
          <p className="text-sm font-semibold" style={{ color: textMuted }}>No calculator issues</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {issues.map((issue) => {
            const currentStatus = STATUS_FLOW.find((s) => s.id === issue.status) ?? STATUS_FLOW[0];
            const currentIdx = STATUS_FLOW.findIndex((s) => s.id === issue.status);

            return (
              <div key={issue.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-xs font-semibold" style={{ color: accent }}>{issue.page_label}</span>
                    <span
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: `${currentStatus.color}12`, border: `1px solid ${currentStatus.color}25`, color: currentStatus.color }}
                    >
                      {currentStatus.label}
                    </span>
                    <span className="text-[9px] ml-auto" style={{ color: textFaint }}>
                      {new Date(issue.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                    </span>
                  </div>

                  {issue.flagged_text && (
                    <div className="rounded-lg p-2.5 mb-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                      <p className="text-[10px] text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)] uppercase tracking-wide mb-1">Issue</p>
                      <p className="text-xs italic" style={{ color: textMuted }}>&ldquo;{issue.flagged_text}&rdquo;</p>
                    </div>
                  )}

                  {/* Status pipeline */}
                  <div className="flex items-center gap-1 mt-3">
                    {STATUS_FLOW.map((step, idx) => {
                      const isActive = idx === currentIdx;
                      const isPast = idx < currentIdx;
                      return (
                        <div key={step.id} className="flex items-center gap-1 flex-1">
                          <div
                            className="flex-1 h-1.5 rounded-full"
                            style={{
                              background: isPast || isActive ? step.color : border,
                              opacity: isActive ? 1 : isPast ? 0.5 : 0.3,
                            }}
                          />
                          {idx < STATUS_FLOW.length - 1 && (
                            <i className="ri-arrow-right-line text-[8px] flex-shrink-0" style={{ color: isPast ? step.color : textFaint }} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    {STATUS_FLOW.map((step) => (
                      <span key={step.id} className="text-[8px] font-bold" style={{ color: step.id === issue.status ? step.color : textFaint }}>
                        {step.label}
                      </span>
                    ))}
                  </div>

                  {/* Actions */}
                  {currentStatus.next && (
                    <div className="flex gap-2 mt-3 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                      <button
                        onClick={() => advanceStatus(issue.id, currentStatus.next!)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                        style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
                      >
                        <i className="ri-arrow-right-line text-xs" />
                        Mark as {STATUS_FLOW.find((s) => s.id === currentStatus.next)?.label}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}