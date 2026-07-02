import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useAccordion } from "@/hooks/useAccordion";
import { SkeletonCard } from "@/components/base/SkeletonLoader";
import { FileBugModal } from "./BugReportsTab";
import TestSessionBar from "./TestSessionBar";

type TestStatus = "untested" | "in_testing" | "passed" | "failed" | "needs_retest";
type Priority = "critical" | "standard" | "low";

interface ResultHistoryEntry {
  id: string;
  tester_name: string | null;
  result: string;
  notes: string | null;
  created_at: string;
}

interface TestCase {
  id: string;
  feature_id: string;
  feature_label: string;
  scenario: string;
  expected_result: string;
  preconditions: string | null;
  priority: Priority;
  requires_dual_validation: boolean;
  status: TestStatus;
  claimed_by: string | null;
  claimed_at: string | null;
  first_pass_by: string | null;
  last_tested_by: string | null;
  last_tested_at: string | null;
  tester_notes: string | null;
  fail_reason: string | null;
  sort_order: number;
}

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string; bgClass: string; borderClass: string }> = {
  critical: { label: "Critical", color: "var(--color-danger)", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
  standard: { label: "Standard", color: "var(--color-warning)", bgClass: "bg-[var(--color-warning)]/10", borderClass: "border-[var(--color-warning)]/20" },
  low: { label: "Low", color: "#a0b0a4", bgClass: "bg-gray-100", borderClass: "border-gray-200" },
};

const STATUS_CONFIG: Record<TestStatus, { label: string; color: string; icon: string }> = {
  untested: { label: "Untested", color: "#a0b0a4", icon: "ri-circle-line" },
  in_testing: { label: "In Testing", color: "#eab308", icon: "ri-loader-3-line" },
  passed: { label: "Passed", color: "var(--color-success)", icon: "ri-check-double-line" },
  failed: { label: "Failed", color: "var(--color-danger)", icon: "ri-close-circle-line" },
  needs_retest: { label: "Needs Retest", color: "#a78bfa", icon: "ri-refresh-line" },
};

function PriorityBadge({ priority }: { priority: Priority }) {
  const cfg = PRIORITY_CONFIG[priority];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${cfg.bgClass} ${cfg.borderClass} whitespace-nowrap`} style={{ color: cfg.color }}>
      {priority === "critical" && <i className="ri-alarm-warning-line text-[9px]" />}
      {cfg.label}
    </span>
  );
}

function TestCaseCard({
  tc, currentUserId, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
  onClaim, onComplete, onRelease, onFileBug,
}: {
  tc: TestCase; currentUserId: string;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
  onClaim: (id: string) => Promise<void>;
  onComplete: (id: string, passed: boolean, notes: string) => Promise<void>;
  onRelease: (id: string) => Promise<void>;
  onFileBug: (featureLabel: string, pagePath: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [history, setHistory] = useState<ResultHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const isMine = tc.claimed_by === currentUserId;
  const isClaimedByOther = tc.claimed_by && tc.claimed_by !== currentUserId;
  const canClaim = (tc.status === "untested" || tc.status === "needs_retest") && !tc.claimed_by;
  const canComplete = tc.status === "in_testing" && isMine;

  const handleClaim = async () => {
    setClaiming(true);
    await onClaim(tc.id);
    setClaiming(false);
    setExpanded(true);
  };

  const loadHistory = async () => {
    if (history.length > 0) { setShowHistory((v) => !v); return; }
    setLoadingHistory(true);
    const { data } = await supabase
      .from("test_result_history")
      .select("id, tester_name, result, notes, created_at")
      .eq("test_case_id", tc.id)
      .order("created_at", { ascending: false })
      .limit(10);
    setHistory((data as ResultHistoryEntry[]) ?? []);
    setShowHistory(true);
    setLoadingHistory(false);
  };

  const handleComplete = async (passed: boolean) => {
    if (!notes.trim()) return;
    setSaving(true);
    await onComplete(tc.id, passed, notes.trim());
    setSaving(false);
    setCompleting(false);
    setNotes("");
  };

  const handleRelease = async () => {
    setSaving(true);
    await onRelease(tc.id);
    setSaving(false);
  };

  const statusCfg = STATUS_CONFIG[tc.status];

  const cardBorderColor = isMine && tc.status === "in_testing"
    ? `${accent}40`
    : tc.status === "failed"
    ? "#ef444430"
    : tc.status === "passed"
    ? "#22c55e25"
    : border;

  return (
    <div className="rounded-xl overflow-hidden transition-all" style={{ border: `1px solid ${cardBorderColor}`, background: cardBg }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-3 p-4 text-left cursor-pointer transition-colors"
        style={{ background: "transparent" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}05`; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className={`${statusCfg.icon} text-sm`} style={{ color: statusCfg.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: textFaint }}>{tc.feature_label}</span>
            <PriorityBadge priority={tc.priority} />
            {tc.requires_dual_validation && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] whitespace-nowrap">
                <i className="ri-user-2-line text-[9px]" />Dual validation
              </span>
            )}
            {isMine && tc.status === "in_testing" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25`, color: accent }}>
                <i className="ri-user-line text-[9px]" />Claimed by you
              </span>
            )}
          </div>
          <p className="text-sm font-semibold leading-snug" style={{ color: text }}>{tc.scenario}</p>
        </div>
        <i className={`ri-arrow-down-s-line text-sm flex-shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} style={{ color: textFaint }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-4 pt-4" style={{ borderTop: `1px solid ${border}` }}>
          {/* Pre-conditions / setup notes */}
          {tc.preconditions && (
            <div className="rounded-xl p-3" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#92400e" }}>
                <i className="ri-checkbox-blank-circle-line mr-1" />Before you start — setup required
              </p>
              <p className="text-xs leading-relaxed" style={{ color: "#78350f" }}>{tc.preconditions}</p>
            </div>
          )}

          <div className="rounded-xl p-3" style={{ background: "#f8f6f1" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: textFaint }}>Expected Result</p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{tc.expected_result}</p>
          </div>

          {/* Previous fail note — shown on needs_retest so next tester sees the history */}
          {tc.status === "needs_retest" && tc.fail_reason && (
            <div className="rounded-xl p-3 bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#92400e" }}>
                <i className="ri-history-line mr-1" />Previous Fail Note
              </p>
              <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{tc.fail_reason}</p>
              {tc.last_tested_at && (
                <p className="text-[10px] mt-1" style={{ color: textFaint }}>
                  Recorded {new Date(tc.last_tested_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
            </div>
          )}

          {tc.tester_notes && tc.status !== "in_testing" && tc.status !== "needs_retest" && (
            <div className={`rounded-xl p-3 ${tc.status === "passed" ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: tc.status === "passed" ? "var(--color-success)" : "var(--color-danger)" }}>
                {tc.status === "passed" ? "Pass Notes" : "Fail Reason"}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{tc.tester_notes || tc.fail_reason}</p>
              {tc.last_tested_at && (
                <p className="text-[10px] mt-1.5" style={{ color: textFaint }}>
                  Tested {new Date(tc.last_tested_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
            </div>
          )}

          {/* Result history */}
          <div>
            <button
              onClick={loadHistory}
              className="flex items-center gap-1.5 text-[10px] cursor-pointer transition-colors"
              style={{ color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
            >
              {loadingHistory ? (
                <i className="ri-loader-4-line animate-spin text-[10px]" />
              ) : (
                <i className={`${showHistory ? "ri-history-line" : "ri-history-line"} text-[10px]`} />
              )}
              {showHistory ? "Hide" : "View"} result history
            </button>
            {showHistory && (
              <div className="mt-2 rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
                {history.length === 0 ? (
                  <p className="text-[10px] px-3 py-2" style={{ color: textFaint }}>No result history yet</p>
                ) : (
                  <div className="divide-y" style={{ borderColor: border }}>
                    {history.map((h) => {
                      const diff = Date.now() - new Date(h.created_at).getTime();
                      const timeStr = diff < 3600000 ? `${Math.floor(diff / 60000)}m ago` : diff < 86400000 ? `${Math.floor(diff / 3600000)}h ago` : `${Math.floor(diff / 86400000)}d ago`;
                      return (
                        <div key={h.id} className="flex items-start gap-3 px-3 py-2">
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ backgroundColor: h.result === "passed" ? "var(--color-success)" : h.result === "failed" ? "var(--color-danger)" : textFaint }} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold capitalize" style={{ color: h.result === "passed" ? "var(--color-success)" : h.result === "failed" ? "var(--color-danger)" : textMuted }}>{h.result}</span>
                              <span className="text-[10px]" style={{ color: textFaint }}>{h.tester_name ?? "Unknown"}</span>
                              <span className="text-[10px] ml-auto" style={{ color: textFaint }}>{timeStr}</span>
                            </div>
                            {h.notes && <p className="text-[10px] mt-0.5" style={{ color: textMuted }}>{h.notes}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canClaim && (
              <button
                onClick={handleClaim}
                disabled={claiming}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ backgroundColor: accent }}
              >
                {claiming ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-hand-coin-line text-xs" />}
                Claim &amp; Start Testing
              </button>
            )}
            {isClaimedByOther && tc.status === "in_testing" && (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs" style={{ color: textFaint, background: "#f8f6f1", border: `1px solid ${border}` }}>
                <i className="ri-lock-line text-xs" />Claimed by another tester
              </div>
            )}
            {canComplete && !completing && (
              <>
                <button
                  onClick={() => setCompleting(true)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]-PLACEHOLDER-100 transition-all cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-check-line text-xs" />Mark Result
                </button>
                <button
                  onClick={handleRelease}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ color: textFaint, border: `1px solid ${border}` }}
                >
                  <i className="ri-close-line text-xs" />Release
                </button>
              </>
            )}
            {/* Found a bug shortcut — always visible when expanded */}
            <button
              onClick={() => onFileBug(tc.feature_label, window.location.pathname)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all ml-auto"
              style={{ color: "var(--color-danger)", border: "1px solid rgba(239,68,68,0.2)", background: "rgba(239,68,68,0.05)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.12)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.05)"; }}
              title="Found a bug while testing this? Pre-fill a report for this feature"
            >
              <i className="ri-bug-line text-[10px]" />Found a bug
            </button>
          </div>

          {completing && canComplete && (
            <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "#f8f6f1", border: `1px solid ${border}` }}>
              <p className="text-xs font-bold" style={{ color: textMuted }}>Add your testing notes (required)</p>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe what you tested and what you observed..."
                maxLength={500}
                rows={3}
                className="w-full rounded-lg px-3 py-2 text-xs resize-none focus:outline-none transition-colors"
                style={{ background: "#ffffff", border: `1px solid ${border}`, color: text }}
              />
              <p className="text-[10px] -mt-1" style={{ color: textFaint }}>{notes.length}/500 characters</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleComplete(true)}
                  disabled={saving || !notes.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[color-mix(in_srgb,var(--color-success)_60%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_70%,transparent)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
                >
                  {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-double-line text-xs" />}
                  Pass
                </button>
                <button
                  onClick={() => handleComplete(false)}
                  disabled={saving || !notes.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0 hover:bg-[color-mix(in_srgb,var(--color-danger)_70%,transparent)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
                >
                  {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-close-circle-line text-xs" />}
                  Fail
                </button>
                <button
                  onClick={() => { setCompleting(false); setNotes(""); }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap transition-colors"
                  style={{ color: textFaint }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TestQueue({ filterMine = false, regressionMode = false }: { filterMine?: boolean; regressionMode?: boolean }) {
  const { user } = useAuth();
  const palette = usePalette();
  const [cases, setCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<TestStatus | "all">(regressionMode ? "needs_retest" : "all");
  const [filterPriority, setFilterPriority] = useState<Priority | "all">("all");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [fileBug, setFileBug] = useState<{ featureLabel: string; pagePath: string } | null>(null);
  const [bulkClaimingFeature, setBulkClaimingFeature] = useState<string | null>(null);

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchCases = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("test_cases")
      .select("*")
      .order("feature_label", { ascending: true })
      .order("sort_order", { ascending: true });

    if (filterMine && user) {
      query = query.eq("claimed_by", user.id);
    } else if (regressionMode) {
      query = query.eq("status", "needs_retest");
    } else if (!filterMine) {
      query = query.in("status", ["untested", "needs_retest", "in_testing"]);
    }

    const { data } = await query;
    if (data) {
      // Sort within feature groups: critical first, then standard, then low, then by sort_order
      const priorityOrder: Record<Priority, number> = { critical: 0, standard: 1, low: 2 };
      const sorted = (data as TestCase[]).sort((a, b) => {
        if (a.feature_label !== b.feature_label) return a.feature_label.localeCompare(b.feature_label);
        const pd = priorityOrder[a.priority] - priorityOrder[b.priority];
        if (pd !== 0) return pd;
        return a.sort_order - b.sort_order;
      });
      setCases(sorted);
    }
    setLoading(false);
  }, [filterMine, user]);

  useEffect(() => { fetchCases(); }, [fetchCases]);



  const handleClaim = async (id: string) => {
    if (!user) return;
    const now = new Date();
    const autoReleaseAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const { error } = await supabase
      .from("test_cases")
      .update({
        status: "in_testing",
        claimed_by: user.id,
        claimed_at: now.toISOString(),
        auto_release_at: autoReleaseAt,
        updated_at: now.toISOString(),
      })
      .eq("id", id)
      .in("status", ["untested", "needs_retest"]);
    if (error) { showToast("Failed to claim test case", "error"); return; }
    setCases((prev) => prev.map((tc) => tc.id === id ? { ...tc, status: "in_testing", claimed_by: user.id, claimed_at: now.toISOString() } : tc));
    showToast("Test case claimed — auto-releases in 24h if not submitted");
  };

  const handleComplete = async (id: string, passed: boolean, notes: string) => {
    if (!user) return;
    const tc = cases.find((c) => c.id === id);
    if (!tc) return;
    const now = new Date().toISOString();
    const newStatus: TestStatus = passed ? "passed" : "failed";
    const needsSecondPass = tc.requires_dual_validation && passed && !tc.first_pass_by;
    const finalStatus: TestStatus = needsSecondPass ? "in_testing" : newStatus;
    const update: Record<string, unknown> = {
      status: finalStatus, last_tested_by: user.id, last_tested_at: now,
      tester_notes: notes, fail_reason: passed ? null : notes, updated_at: now,
    };
    if (needsSecondPass) { update.first_pass_by = user.id; update.first_pass_at = now; update.claimed_by = null; }
    else if (passed) { update.second_pass_by = user.id; update.second_pass_at = now; }
    const { error } = await supabase.from("test_cases").update(update).eq("id", id);
    if (error) { showToast("Failed to save result", "error"); return; }
    // Write audit history entry
    await supabase.from("test_result_history").insert({
      test_case_id: id,
      tester_id: user.id,
      tester_name: user.email?.split("@")[0] ?? "Unknown",
      result: passed ? (needsSecondPass ? "first_pass" : "passed") : "failed",
      notes,
    });
    if (!needsSecondPass) {
      await updateFeatureTestStatus(tc.feature_id, finalStatus);
      // Notify QA reviewer who converted this fact check to a test case
      await notifyTestCaseResult(tc, finalStatus, notes);
    }
    setCases((prev) => prev.map((c) => c.id === id ? { ...c, ...update, status: finalStatus } : c));
    if (needsSecondPass) showToast("First pass recorded — a second tester must verify this critical case");
    else showToast(passed ? "Marked as passed!" : "Marked as failed — admin has been notified");
  };

  const notifyTestCaseResult = async (tc: TestCase & { source_fact_check_id?: string }, status: TestStatus, notes: string) => {
    // If this test case was converted from a fact check, notify the fact check reviewer
    const tcWithSource = tc as TestCase & { source_fact_check_id?: string };
    if (!tcWithSource.source_fact_check_id) return;
    try {
      // Get the fact check to find the reviewer
      const { data: fc } = await supabase
        .from("fact_checks")
        .select("submitter_email, page_label, reviewer_notes")
        .eq("id", tcWithSource.source_fact_check_id)
        .maybeSingle();
      if (!fc) return;
      // Create an in-app notification for any QA user who reviewed this fact check
      // We use community_notifications table for in-app notifications
      await supabase.from("community_notifications").insert({
        user_id: user?.id ?? null,
        type: "test_case_result",
        title: `Test case ${status === "passed" ? "passed" : "failed"}: ${tc.feature_label}`,
        body: `The test case converted from your fact check on "${fc.page_label}" has been ${status}. Tester notes: ${notes.slice(0, 120)}`,
        link: `/testing?tab=features`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    } catch {
      // Non-blocking — notification failure shouldn't break the test flow
    }
  };

  const updateFeatureTestStatus = async (featureId: string, status: TestStatus) => {
    const { data: allCases } = await supabase.from("test_cases").select("status").eq("feature_id", featureId);
    if (!allCases) return;
    const passCount = allCases.filter((c) => c.status === "passed").length;
    const failCount = allCases.filter((c) => c.status === "failed").length;
    const total = allCases.length;
    let featureTestStatus = "in_testing";
    if (failCount > 0) featureTestStatus = "failed";
    else if (passCount === total) featureTestStatus = "passed";
    await supabase.from("feature_status").update({
      test_status: featureTestStatus, test_pass_count: passCount, test_case_count: total,
      last_tested_at: new Date().toISOString(), last_tested_by: user?.id,
    }).eq("id", featureId);
  };

  const handleBulkClaimFeature = async (featureLabel: string) => {
    if (!user) return;
    setBulkClaimingFeature(featureLabel);
    const claimable = cases.filter(
      (tc) => tc.feature_label === featureLabel &&
        (tc.status === "untested" || tc.status === "needs_retest") &&
        !tc.claimed_by
    );
    if (claimable.length === 0) {
      showToast("No unclaimed cases in this feature group", "error");
      setBulkClaimingFeature(null);
      return;
    }
    const now = new Date();
    const autoReleaseAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const ids = claimable.map((tc) => tc.id);
    const { error } = await supabase
      .from("test_cases")
      .update({
        status: "in_testing",
        claimed_by: user.id,
        claimed_at: now.toISOString(),
        auto_release_at: autoReleaseAt,
        updated_at: now.toISOString(),
      })
      .in("id", ids);
    setBulkClaimingFeature(null);
    if (error) { showToast("Bulk claim failed", "error"); return; }
    setCases((prev) =>
      prev.map((tc) =>
        ids.includes(tc.id)
          ? { ...tc, status: "in_testing", claimed_by: user.id, claimed_at: now.toISOString() }
          : tc
      )
    );
    showToast(`Claimed all ${claimable.length} cases in "${featureLabel}"`);
  };

  const handleRelease = async (id: string) => {
    const { error } = await supabase.from("test_cases").update({ status: "untested", claimed_by: null, claimed_at: null, auto_release_at: null, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { showToast("Failed to release", "error"); return; }
    setCases((prev) => prev.map((tc) => tc.id === id ? { ...tc, status: "untested", claimed_by: null, claimed_at: null } : tc));
    showToast("Released back to queue");
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return cases.filter((tc) => {
      if (filterStatus !== "all" && tc.status !== filterStatus) return false;
      if (filterPriority !== "all" && tc.priority !== filterPriority) return false;
      if (q) {
        return (
          tc.scenario.toLowerCase().includes(q) ||
          tc.feature_label.toLowerCase().includes(q) ||
          tc.expected_result.toLowerCase().includes(q) ||
          (tc.preconditions ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cases, filterStatus, filterPriority, search]);

  // Detect overdue claims (>24h) for "My Active Tests" view
  const overdueCount = filterMine
    ? cases.filter((tc) => {
        if (tc.status !== "in_testing" || !tc.claimed_at) return false;
        return Date.now() - new Date(tc.claimed_at).getTime() > 86400000;
      }).length
    : 0;

  const grouped = useMemo(() => filtered.reduce<Record<string, TestCase[]>>((acc, tc) => {
    if (!acc[tc.feature_label]) acc[tc.feature_label] = [];
    acc[tc.feature_label].push(tc);
    return acc;
  }, {}), [filtered]);

  const searchActive = search.trim().length > 0;
  const matchCount = filtered.length;

  const groupKeys = useMemo(() => Object.keys(grouped), [grouped]);
  const storageKey = filterMine ? "tester-my-tests-accordion" : regressionMode ? "tester-regression-accordion" : "tester-queue-accordion";
  const accordion = useAccordion(storageKey, groupKeys);

  const statusFilters: { id: TestStatus | "all"; label: string; color?: string }[] = [
    { id: "all", label: "All" },
    { id: "untested", label: "Untested" },
    { id: "needs_retest", label: "Needs Retest", color: "#a78bfa" },
    { id: "in_testing", label: "In Testing", color: "#eab308" },
    { id: "passed", label: "Passed", color: "var(--color-success)" },
    { id: "failed", label: "Failed", color: "var(--color-danger)" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Session bar — only on queue and my_tests */}
      {!regressionMode && <TestSessionBar />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>
            {filterMine ? "My Active Tests" : "Test Queue"}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            {filterMine
              ? "Test cases you have claimed — complete them or release back to queue"
              : "Claim a test case, run through the scenario, and mark pass or fail"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {regressionMode && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent)] animate-pulse" />
              <span className="text-xs font-bold text-[var(--color-accent)]">Regression Mode</span>
            </div>
          )}
          <button
            onClick={fetchCases}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scenarios, features…"
            className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none"
            style={{ border: `1px solid ${search ? accent : border}`, color: text, background: cardBg, transition: "border-color 0.15s" }}
          />
          {search && (
            <button onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center rounded-full cursor-pointer"
              style={{ background: textFaint, color: "#fff" }}>
              <i className="ri-close-line text-[9px]" />
            </button>
          )}
        </div>
        {searchActive && (
          <span className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full whitespace-nowrap" style={{ background: `${accent}10`, color: accent }}>
            {matchCount} match{matchCount !== 1 ? "es" : ""}
          </span>
        )}
        {!searchActive && accordion.openGroup && (
          <button onClick={accordion.closeAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
            <i className="ri-collapse-diagonal-line text-xs" />
            Collapse
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="flex flex-wrap gap-1.5">
          {statusFilters.map((f) => {
            const isActive = filterStatus === f.id;
            return (
              <button key={f.id}
                onClick={() => setFilterStatus(f.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: `${accent}15`, borderColor: `${accent}30`, color: accent }
                  : { background: "transparent", borderColor: border, color: textFaint }}
              >
                {f.color && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: f.color }} />}
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1.5 ml-auto">
          {(["all", "critical", "standard", "low"] as const).map((p) => {
            const isActive = filterPriority === p;
            return (
              <button key={p}
                onClick={() => setFilterPriority(p)}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: `${accent}15`, borderColor: `${accent}30`, color: accent }
                  : { background: "transparent", borderColor: border, color: textFaint }}
              >
                {p === "all" ? "All priorities" : PRIORITY_CONFIG[p].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overdue claim nudge */}
      {filterMine && overdueCount > 0 && (
        <div className="rounded-xl p-4 flex items-start gap-3 bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
            <i className="ri-time-line text-[var(--color-warning)] text-sm" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-[var(--color-warning)]">
              {overdueCount} claim{overdueCount > 1 ? "s are" : " is"} overdue (24h+)
            </p>
            <p className="text-xs mt-0.5 text-[var(--color-warning)]">
              Your lock has expired — an admin may release {overdueCount > 1 ? "them" : "it"} back to the queue.
              Complete or release now to keep your claim.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} rows={2} />
          ))}
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "#f2ede6" }}>
            <i className={`${searchActive ? "ri-search-line" : "ri-check-double-line"} text-2xl`} style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>
            {searchActive ? `No results for "${search}"` : filterMine ? "No active claims — pick up a test case from the queue" : "No test cases match your filters"}
          </p>
          {searchActive && (
            <button onClick={() => setSearch("")} className="text-xs cursor-pointer" style={{ color: accent }}>Clear search</button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {Object.entries(grouped).map(([featureLabel, tcs]) => {
            const isOpen = searchActive || accordion.isOpen(featureLabel);
            const criticalCount = tcs.filter((tc) => tc.priority === "critical").length;
            return (
              <div key={featureLabel} ref={accordion.setGroupRef(featureLabel)} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${isOpen && !searchActive ? `${accent}30` : border}` }}>
                {/* Accordion group header */}
                <div
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-left transition-colors"
                  style={{ background: isOpen && !searchActive ? `${accent}08` : sidebarBg }}
                >
                  <button
                    onClick={() => !searchActive && accordion.toggle(featureLabel)}
                    className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                  >
                    <i className={isOpen ? "ri-arrow-down-s-line text-sm" : "ri-arrow-right-s-line text-sm"} style={{ color: isOpen ? accent : textFaint }} />
                    <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "#e0dbd0" }}>
                      <i className="ri-apps-line text-xs" style={{ color: textFaint }} />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest" style={{ color: text }}>{featureLabel}</p>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: searchActive ? `${accent}15` : "#e0dbd0", color: searchActive ? accent : textFaint }}>
                      {searchActive ? `${tcs.length} match${tcs.length !== 1 ? "es" : ""}` : `${tcs.length} case${tcs.length !== 1 ? "s" : ""}`}
                    </span>
                    {criticalCount > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] whitespace-nowrap">
                        {criticalCount} critical
                      </span>
                    )}
                  </button>
                  {/* Bulk claim button — only on queue tab, when group has claimable cases */}
                  {!filterMine && (() => {
                    const claimableCount = tcs.filter(
                      (tc) => (tc.status === "untested" || tc.status === "needs_retest") && !tc.claimed_by
                    ).length;
                    return claimableCount > 0 ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleBulkClaimFeature(featureLabel); }}
                        disabled={bulkClaimingFeature === featureLabel}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all flex-shrink-0 disabled:opacity-50"
                        style={{ borderColor: `${accent}30`, color: accent, background: `${accent}08` }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}18`; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}08`; }}
                        title={`Claim all ${claimableCount} unclaimed cases in this feature`}
                      >
                        {bulkClaimingFeature === featureLabel
                          ? <i className="ri-loader-4-line animate-spin text-[10px]" />
                          : <i className="ri-hand-coin-line text-[10px]" />}
                        Claim all ({claimableCount})
                      </button>
                    ) : null;
                  })()}
                </div>

                {isOpen && (
                  <div className="flex flex-col gap-2 p-3" style={{ background: "#faf9f6" }}>
                    {tcs.map((tc) => (
                      <TestCaseCard
                        key={tc.id}
                        tc={tc}
                        currentUserId={user?.id ?? ""}
                        accent={accent}
                        border={border}
                        text={text}
                        textMuted={textMuted}
                        textFaint={textFaint}
                        cardBg={cardBg}
                        sidebarBg={sidebarBg}
                        onClaim={handleClaim}
                        onComplete={handleComplete}
                        onRelease={handleRelease}
                        onFileBug={(fl, path) => setFileBug({ featureLabel: fl, pagePath: path })}
                      />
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
          toast.type === "success"
            ? "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]-PLACEHOLDER-50 border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]-PLACEHOLDER-200 text-[var(--color-success)]"
            : "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]"
        }`}>
          <i className={toast.type === "success" ? "ri-check-line" : "ri-close-line"} />
          {toast.msg}
        </div>
      )}

      {/* Found a bug modal — pre-filled with feature context */}
      {fileBug && (
        <FileBugModal
          onClose={() => setFileBug(null)}
          onSubmitted={() => showToast("Bug filed — thanks!")}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          initialUrl={window.location.href}
          initialPath={fileBug.pagePath}
          initialFeatureContext={fileBug.featureLabel}
        />
      )}
    </div>
  );
}
