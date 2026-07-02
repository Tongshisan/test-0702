import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { SkeletonCard } from "@/components/base/SkeletonLoader";

interface FactCheck {
  id: string;
  user_id: string | null;
  submitter_email: string | null;
  page: string;
  page_label: string;
  section_label: string | null;
  section_id: string | null;
  flagged_text: string;
  suggested_correction: string;
  source_url: string | null;
  severity: "safety" | "factual" | "outdated" | "major" | "minor";
  status: "pending" | "verified" | "corrected" | "dismissed" | "investigating";
  admin_notes: string | null;
  reviewer_notes: string | null;
  duplicate_count: number;
  created_at: string;
  claim?: string;
  context?: string | null;
}

const SEVERITY_STYLES: Record<string, { label: string; color: string; bgClass: string; borderClass: string; icon: string }> = {
  safety: { label: "Safety", color: "var(--color-danger)", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", icon: "ri-alarm-warning-line" },
  factual: { label: "Factual", color: "#f97316", bgClass: "bg-[var(--color-warning)]/8", borderClass: "border-[var(--color-warning)]/20", icon: "ri-error-warning-line" },
  outdated: { label: "Outdated", color: "var(--color-warning)", bgClass: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", icon: "ri-time-line" },
  major: { label: "Major", color: "var(--color-danger)", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", icon: "ri-alarm-warning-line" },
  minor: { label: "Minor", color: "#f97316", bgClass: "bg-[var(--color-warning)]/8", borderClass: "border-[var(--color-warning)]/20", icon: "ri-error-warning-line" },
};

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;

function ConvertToTestCaseModal({
  check, onClose, onConverted, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
}: {
  check: FactCheck;
  onClose: () => void;
  onConverted: () => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const { user } = useAuth();
  const [scenario, setScenario] = useState(
    check.claim
      ? check.claim.replace(/^\[.*?\]\s*/, "").replace(/^[^:]+:\s*/, "")
      : `Verify: ${check.flagged_text?.slice(0, 100) ?? "reported issue"}`
  );
  const [expectedResult, setExpectedResult] = useState(check.suggested_correction ?? "");
  const [priority, setPriority] = useState<"critical" | "standard" | "low">("standard");
  const [saving, setSaving] = useState(false);

  const featureId = check.section_id ?? check.page ?? "unknown";
  const featureLabel = check.section_label ?? check.page_label ?? "Unknown Feature";

  const handleCreate = async () => {
    if (!scenario.trim() || !expectedResult.trim()) return;
    setSaving(true);

    const { error } = await supabase.from("test_cases").insert({
      feature_id: featureId,
      feature_label: featureLabel,
      scenario: scenario.trim(),
      expected_result: expectedResult.trim(),
      priority,
      requires_dual_validation: priority === "critical",
      status: "untested",
      created_by: user?.id ?? null,
      source_fact_check_id: check.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sort_order: 999,
    });

    if (!error) {
      // Also update the fact check to note it was converted
      await supabase.from("fact_checks").update({
        admin_notes: `${check.admin_notes ? check.admin_notes + " | " : ""}Converted to test case`,
        updated_at: new Date().toISOString(),
      }).eq("id", check.id);
      onConverted();
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "color-mix(in srgb, #000 30%, transparent)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${accent}15` }}>
              <i className="ri-test-tube-line text-sm" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Convert to Test Case</p>
              <p className="text-[10px]" style={{ color: textFaint }}>Creates a test case in the Testing Hub queue</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textFaint }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="rounded-xl p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: textFaint }}>Source fact check</p>
            <p className="text-xs" style={{ color: textMuted }}>{check.flagged_text?.slice(0, 120) ?? check.claim?.slice(0, 120)}</p>
            <p className="text-[10px] mt-1" style={{ color: textFaint }}>Feature: {featureLabel}</p>
          </div>

          <div>
            <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>Test scenario <span className="text-[var(--color-danger)]">*</span></label>
            <textarea
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
              placeholder="Describe the test scenario — what should a tester do?"
              maxLength={400}
              rows={3}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none transition-colors"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
              onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            />
          </div>

          <div>
            <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>Expected result <span className="text-[var(--color-danger)]">*</span></label>
            <textarea
              value={expectedResult}
              onChange={(e) => setExpectedResult(e.target.value)}
              placeholder="What should the correct output be?"
              maxLength={400}
              rows={2}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none transition-colors"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
              onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            />
          </div>

          <div>
            <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>Priority</label>
            <div className="flex gap-2">
              {(["critical", "standard", "low"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className="flex-1 py-2 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer"
                  style={priority === p
                    ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
                    : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCreate}
              disabled={saving || !scenario.trim() || !expectedResult.trim()}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              {saving ? <><i className="ri-loader-4-line animate-spin text-xs mr-1" />Creating...</> : "Create Test Case"}
            </button>
            <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer" style={{ border: `1px solid ${border}`, color: textMuted }}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FactCheckTab() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const palette = usePalette();
  const [checks, setChecks] = useState<FactCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("pending");
  const [filterSeverity, setFilterSeverity] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [updating, setUpdating] = useState<string | null>(null);
  const [convertingCheck, setConvertingCheck] = useState<FactCheck | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const loadChecks = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("fact_checks")
      .select("*")
      .order("severity", { ascending: true })
      .order("created_at", { ascending: true });
    if (!error && data) {
      const checks = data as FactCheck[];
      const ninetyDaysAgo = Date.now() - 90 * 86400000;
      const pageMap = new Map<string, FactCheck[]>();
      checks.forEach((c) => {
        const existing = pageMap.get(c.page) ?? [];
        pageMap.set(c.page, [...existing, c]);
      });
      const toUpdate: string[] = [];
      pageMap.forEach((items) => {
        if (items.length > 1) {
          const recent = items.filter((i) => new Date(i.created_at).getTime() > ninetyDaysAgo);
          if (recent.length > 1) {
            recent.forEach((item) => { if (item.duplicate_count < recent.length) toUpdate.push(item.id); });
          }
        }
      });
      if (toUpdate.length > 0) {
        toUpdate.forEach((id) => {
          const item = checks.find((c) => c.id === id);
          if (item) {
            const siblings = (pageMap.get(item.page) ?? []).filter((i) => i.id !== id && new Date(i.created_at).getTime() > ninetyDaysAgo);
            supabase.from("fact_checks").update({ duplicate_count: siblings.length + 1 }).eq("id", id).then(() => {});
          }
        });
        const updatedChecks = checks.map((c) => {
          if (toUpdate.includes(c.id)) {
            const siblings = (pageMap.get(c.page) ?? []).filter((i) => i.id !== c.id && new Date(i.created_at).getTime() > ninetyDaysAgo);
            return { ...c, duplicate_count: siblings.length + 1 };
          }
          return c;
        });
        setChecks(updatedChecks);
        const notes: Record<string, string> = {};
        updatedChecks.forEach((c) => { notes[c.id] = c.admin_notes ?? ""; });
        setAdminNotes(notes);
      } else {
        setChecks(checks);
        const notes: Record<string, string> = {};
        checks.forEach((c) => { notes[c.id] = c.admin_notes ?? ""; });
        setAdminNotes(notes);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadChecks(); }, [loadChecks]);

  const updateStatus = async (id: string, status: FactCheck["status"], notifyUser = false) => {
    setUpdating(id);
    const check = checks.find((c) => c.id === id);
    if (!check) { setUpdating(null); return; }
    const { error } = await supabase
      .from("fact_checks")
      .update({ status, admin_notes: adminNotes[id] ?? null, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) { showToast("Update failed", "error"); setUpdating(null); return; }
    setChecks((prev) => prev.map((c) => c.id === id ? { ...c, status, admin_notes: adminNotes[id] ?? null } : c));
    if (user) {
      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id, action_type: `fact_check_${status}`, target_id: id, target_type: "fact_check",
        note: `Fact check on "${check.page_label}" marked as ${status}. ${adminNotes[id] ? `Notes: ${adminNotes[id]}` : ""}`,
        is_public: status === "corrected" || status === "verified",
      });
    }
    if (notifyUser && check.submitter_email) {
      try {
        await fetch(`${SUPABASE_URL}/functions/v1/unified-notify`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}` },
          body: JSON.stringify({ type: "fact_check_outcome", submitterEmail: check.submitter_email, pageLabel: check.page_label, sectionLabel: check.section_label, flaggedText: check.flagged_text, status, adminNotes: adminNotes[id] || null }),
        });
      } catch { /* non-blocking */ }
    }
    showToast(`Marked as ${status}${notifyUser && check.submitter_email ? " · User notified" : ""}`, "success");
    setExpandedId(null);
    setUpdating(null);
  };

  const markPageVerified = async (check: FactCheck) => {
    await supabase.from("page_verifications").upsert({ page: check.page, page_label: check.page_label, verified_at: new Date().toISOString() }, { onConflict: "page" });
    showToast(`${check.page_label} marked as verified`, "success");
  };

  const filtered = checks.filter((c) => {
    if (filterStatus !== "all" && c.status !== filterStatus) return false;
    if (filterSeverity !== "all" && c.severity !== filterSeverity) return false;
    return true;
  });

  const pendingCount = checks.filter((c) => c.status === "pending").length;
  const safetyCount = checks.filter((c) => (c.severity === "safety" || c.severity === "major") && c.status === "pending").length;
  const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(filtered.map((c) => c.id)));
  const clearSelection = () => setSelectedIds(new Set());

  const bulkAction = async (status: FactCheck["status"]) => {
    if (selectedIds.size === 0) return;
    setBulkProcessing(true);
    const ids = [...selectedIds];
    await supabase.from("fact_checks").update({ status, updated_at: new Date().toISOString() }).in("id", ids);
    setChecks((prev) => prev.map((c) => selectedIds.has(c.id) ? { ...c, status } : c));
    setSelectedIds(new Set());
    showToast(`${ids.length} fact check${ids.length !== 1 ? "s" : ""} marked as ${status}`, "success");
    setBulkProcessing(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: text }}>Fact Check Queue</h2>
          <p className="text-sm mt-0.5" style={{ color: textMuted }}>
            {checks.length} total
            {pendingCount > 0 && <span className="ml-2 text-[var(--color-warning)] font-semibold">{pendingCount} pending</span>}
            {safetyCount > 0 && <span className="ml-2 font-bold animate-pulse" style={{ color: "var(--color-danger)" }}>{safetyCount} safety</span>}
          </p>
        </div>
        <button
          onClick={loadChecks}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className="ri-refresh-line text-xs" />Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1.5 flex-wrap">
          {["all", "pending", "investigating", "corrected", "dismissed"].map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer capitalize whitespace-nowrap"
              style={filterStatus === s
                ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
                : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 ml-auto flex-wrap">
          {["all", "safety", "factual", "outdated"].map((sv) => {
            const sev = SEVERITY_STYLES[sv];
            const isActive = filterSeverity === sv;
            return (
              <button
                key={sv}
                onClick={() => setFilterSeverity(sv)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer capitalize whitespace-nowrap border ${isActive && sv !== "all" ? `${sev.bgClass} ${sev.borderClass}` : ""}`}
                style={isActive && sv !== "all"
                  ? { color: sev.color }
                  : isActive
                  ? { background: `${accent}15`, borderColor: `${accent}30`, color: accent }
                  : { background: sidebarBg, borderColor: border, color: textFaint }}
              >
                {sv !== "all" && <i className={`${sev?.icon} mr-1 text-xs`} />}
                {sv === "all" ? "All types" : sev.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bulk action bar */}
      {filtered.length > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl flex-wrap" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          <input
            type="checkbox"
            checked={selectedIds.size === filtered.length && filtered.length > 0}
            onChange={() => selectedIds.size === filtered.length ? clearSelection() : selectAll()}
            className="cursor-pointer"
          />
          <span className="text-xs" style={{ color: textMuted }}>
            {selectedIds.size > 0 ? `${selectedIds.size} selected` : `Select all ${filtered.length}`}
          </span>
          {selectedIds.size > 0 && (
            <>
              <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                <button
                  onClick={() => bulkAction("corrected")}
                  disabled={bulkProcessing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }}
                >
                  {bulkProcessing ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-check-double-line text-[10px]" />}
                  Bulk Approve ({selectedIds.size})
                </button>
                <button
                  onClick={() => bulkAction("dismissed")}
                  disabled={bulkProcessing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
                >
                  <i className="ri-close-line text-[10px]" />
                  Bulk Dismiss ({selectedIds.size})
                </button>
                <button
                  onClick={() => bulkAction("investigating")}
                  disabled={bulkProcessing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)", color: "var(--color-warning)" }}
                >
                  <i className="ri-search-line text-[10px]" />
                  Mark Investigating ({selectedIds.size})
                </button>
                <button onClick={clearSelection} className="text-[10px] cursor-pointer" style={{ color: textFaint }}>Clear</button>
              </div>
            </>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} rows={3} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ backgroundColor: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-flag-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="font-medium" style={{ color: textMuted }}>No fact checks</p>
          <p className="text-sm mt-1" style={{ color: textFaint }}>User fact check submissions will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((check) => {
            const sev = SEVERITY_STYLES[check.severity] ?? SEVERITY_STYLES.factual;
            const age = daysSince(check.created_at);
            const isExpanded = expandedId === check.id;
            const isCalculatorIssue = check.claim && (check.claim.startsWith("[Wrong product data") || check.claim.startsWith("[Wrong calculation"));

            return (
              <div
                key={check.id}
                className="rounded-xl overflow-hidden"
                style={{
                  border: `1px solid ${selectedIds.has(check.id) ? `${accent}40` : (check.severity === "safety" || check.severity === "major") && check.status === "pending" ? "#ef444440" : check.status === "pending" ? "#eab30830" : border}`,
                  background: selectedIds.has(check.id) ? `${accent}04` : cardBg,
                }}
              >
                <div className="p-4">
                  {/* Top row */}
                  <div className="flex items-start gap-3 mb-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(check.id)}
                      onChange={() => toggleSelect(check.id)}
                      className="cursor-pointer mt-0.5 flex-shrink-0"
                    />
                    <div className="flex items-start justify-between gap-3 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold ${sev.bgClass} ${sev.borderClass}`} style={{ color: sev.color }}>
                          <i className={`${sev.icon} text-xs`} />
                          {sev.label}
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize" style={{
                          background: check.status === "pending" ? "#fef3c7" : check.status === "investigating" ? "#eff6ff" : check.status === "corrected" || check.status === "verified" ? "#f0fdf4" : "#f9fafb",
                          borderColor: check.status === "pending" ? "#fde68a" : check.status === "investigating" ? "#bfdbfe" : check.status === "corrected" || check.status === "verified" ? "#bbf7d0" : "#e5e7eb",
                          color: check.status === "pending" ? "#92400e" : check.status === "investigating" ? "#1e40af" : check.status === "corrected" || check.status === "verified" ? "#166534" : "#6b7280",
                        }}>
                          {check.status}
                        </span>
                        {isCalculatorIssue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[var(--color-warning)]/8 border border-[var(--color-warning)]/20 text-[var(--color-warning)] whitespace-nowrap">
                            <i className="ri-calculator-line text-[9px]" />Calculator
                          </span>
                        )}
                        {check.duplicate_count > 1 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-surface-muted)] border border-[var(--color-border)]" style={{ color: textMuted }}>
                            {check.duplicate_count}x flagged
                          </span>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-[10px]" style={{ color: textFaint }}>{new Date(check.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</p>
                        {age > 0 && (
                          <p className={`text-[10px] font-semibold ${age >= 3 ? "text-[var(--color-danger)]" : age >= 1 ? "text-[var(--color-warning)]" : "text-[var(--color-success)]"}`}>
                            {age}d old
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Page + section */}
                  <div className="flex items-center gap-1.5 mb-3">
                    <i className="ri-pages-line text-xs" style={{ color: textFaint }} />
                    <span className="text-xs font-semibold" style={{ color: accent }}>{check.page_label}</span>
                    {check.section_label && (
                      <><span className="text-xs" style={{ color: textFaint }}>·</span><span className="text-xs" style={{ color: textMuted }}>{check.section_label}</span></>
                    )}
                  </div>

                  {/* Flagged text */}
                  {check.flagged_text && (
                    <div className="rounded-lg p-3 mb-2 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                      <p className="text-[10px] text-[var(--color-danger)]/70 uppercase tracking-wide mb-1">Flagged text</p>
                      <p className="text-xs leading-relaxed italic" style={{ color: textMuted }}>&ldquo;{check.flagged_text}&rdquo;</p>
                    </div>
                  )}

                  {/* Claim (for calculator issues) */}
                  {!check.flagged_text && check.claim && (
                    <div className="rounded-lg p-3 mb-2" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                      <p className="text-[10px] uppercase tracking-wide mb-1" style={{ color: textFaint }}>Issue reported</p>
                      <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{check.claim.replace(/^\[.*?\]\s*/, "").replace(/^[^:]+:\s*/, "")}</p>
                    </div>
                  )}

                  {/* Suggested correction */}
                  {check.suggested_correction && (
                    <div className="rounded-lg p-3 mb-3 bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                      <p className="text-[10px] text-[var(--color-success)]/70 uppercase tracking-wide mb-1">Suggested correction</p>
                      <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{check.suggested_correction}</p>
                    </div>
                  )}

                  {/* Source + submitter */}
                  <div className="flex items-center gap-4 text-[10px] mb-3" style={{ color: textFaint }}>
                    {check.submitter_email && <span>From: {check.submitter_email}</span>}
                    {check.source_url && (
                      <a href={check.source_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 transition-colors cursor-pointer" style={{ color: accent }}>
                        <i className="ri-external-link-line text-xs" />Source link
                      </a>
                    )}
                  </div>

                  {/* Admin notes (resolved) */}
                  {check.admin_notes && check.status !== "pending" && (
                    <div className="rounded-lg p-2.5 mb-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                      <p className="text-[10px] uppercase tracking-wide mb-1" style={{ color: textFaint }}>Admin notes</p>
                      <p className="text-xs" style={{ color: textMuted }}>{check.admin_notes}</p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {(check.status === "pending" || check.status === "investigating") && (
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : check.id)}
                        className="text-xs font-semibold cursor-pointer transition-colors"
                        style={{ color: accent }}
                      >
                        {isExpanded ? "Cancel" : "Review →"}
                      </button>
                    )}
                    {/* Convert to Test Case button */}
                    <button
                      onClick={() => setConvertingCheck(check)}
                      className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer transition-colors"
                      style={{ color: textFaint }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                      title="Convert this fact check into a test case for the Testing Hub"
                    >
                      <i className="ri-test-tube-line text-[10px]" />Convert to test case
                    </button>
                    {(check.status === "corrected" || check.status === "verified") && (
                      <button
                        onClick={() => markPageVerified(check)}
                        className="text-[10px] cursor-pointer transition-colors flex items-center gap-1"
                        style={{ color: textFaint }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#22c55e"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                      >
                        <i className="ri-shield-check-line text-xs" />Mark page verified
                      </button>
                    )}
                  </div>
                </div>

                {/* Expanded review panel */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 flex flex-col gap-3" style={{ borderTop: `1px solid ${border}` }}>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{ color: textFaint }}>
                        Response to user <span style={{ color: textFaint }}>(shown in their profile)</span>
                      </label>
                      <textarea
                        value={adminNotes[check.id] ?? ""}
                        onChange={(e) => setAdminNotes((prev) => ({ ...prev, [check.id]: e.target.value }))}
                        placeholder="Explain what action was taken, or why it was dismissed..."
                        rows={2}
                        maxLength={400}
                        className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none transition-colors"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => updateStatus(check.id, "investigating")}
                        disabled={updating === check.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]"
                      >
                        <i className="ri-search-line text-xs" />Investigating
                      </button>
                      <button
                        onClick={() => updateStatus(check.id, "corrected", true)}
                        disabled={updating === check.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"
                      >
                        {updating === check.id
                          ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" />
                          : <i className="ri-check-line text-xs" />}
                        Corrected + Notify
                      </button>
                      <button
                        onClick={() => updateStatus(check.id, "dismissed", false)}
                        disabled={updating === check.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
                      >
                        <i className="ri-close-line text-xs" />Dismiss
                      </button>
                    </div>
                    <p className="text-[10px]" style={{ color: textFaint }}>
                      &ldquo;Corrected + Notify&rdquo; will email the user if they&apos;re logged in. &ldquo;Dismiss&rdquo; is silent.
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Convert to Test Case modal */}
      {convertingCheck && (
        <ConvertToTestCaseModal
          check={convertingCheck}
          onClose={() => setConvertingCheck(null)}
          onConverted={() => {
            setConvertingCheck(null);
            showToast("Test case created in Testing Hub!", "success");
          }}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          cardBg={cardBg}
          sidebarBg={sidebarBg}
        />
      )}
    </div>
  );
}
