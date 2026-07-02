import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import FactCheckVerdictHistory from "./FactCheckVerdictHistory";

interface FactCheck {
  id: string;
  page: string;
  page_label: string;
  section_label: string | null;
  flagged_text: string;
  suggested_correction: string;
  source_url: string | null;
  severity: "safety" | "factual" | "outdated" | "major" | "minor";
  status: "pending" | "verified" | "corrected" | "dismissed" | "investigating";
  created_at: string;
  claim?: string;
  claim_count?: number;
}

interface Claim {
  fact_check_id: string;
  reviewer_id: string;
  verdict: string | null;
}

const SEV: Record<string, { label: string; color: string; bg: string; border: string; icon: string }> = {
  safety: { label: "Safety", color: "#ef4444", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", icon: "ri-alarm-warning-line" },
  factual: { label: "Factual", color: "#f97316", bg: "bg-[var(--color-warning)]/10", border: "border-[var(--color-warning)]/20", icon: "ri-error-warning-line" },
  outdated: { label: "Outdated", color: "#eab308", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", icon: "ri-time-line" },
  major: { label: "Major", color: "#ef4444", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", icon: "ri-alarm-warning-line" },
  minor: { label: "Minor", color: "#a0b0a4", bg: "bg-gray-50", border: "border-gray-200", icon: "ri-information-line" },
};

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
  filterMine?: boolean;
}

export default function FactCheckQueue({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg, filterMine = false }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [checks, setChecks] = useState<FactCheck[]>([]);
  const [myClaims, setMyClaims] = useState<Claim[]>([]);
  const [allClaims, setAllClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterSev, setFilterSev] = useState("all");
  const [verdict, setVerdict] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [sourceUrl, setSourceUrl] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"severity" | "oldest" | "most_claimed">("severity");

  const load = useCallback(async () => {
    setLoading(true);
    const [checksRes, myClaimsRes, allClaimsRes] = await Promise.all([
      supabase.from("fact_checks").select("*").in("status", ["pending", "investigating"]).order("severity").order("created_at"),
      user ? supabase.from("fact_check_claims").select("*").eq("reviewer_id", user.id) : Promise.resolve({ data: [] }),
      supabase.from("fact_check_claims").select("fact_check_id, reviewer_id, verdict"),
    ]);
    const all = (checksRes.data ?? []) as FactCheck[];
    // Add claim count to each check
    const claimCounts = new Map<string, number>();
    (allClaimsRes.data ?? []).forEach((c: Claim) => {
      claimCounts.set(c.fact_check_id, (claimCounts.get(c.fact_check_id) ?? 0) + 1);
    });
    const withCounts = all.map((c) => ({ ...c, claim_count: claimCounts.get(c.id) ?? 0 }));
    if (filterMine) {
      const myIds = new Set((myClaimsRes.data ?? []).map((c: Claim) => c.fact_check_id));
      setChecks(withCounts.filter((c) => myIds.has(c.id)));
    } else {
      setChecks(withCounts);
    }
    setMyClaims((myClaimsRes.data ?? []) as Claim[]);
    setAllClaims((allClaimsRes.data ?? []) as Claim[]);
    setLoading(false);
  }, [user, filterMine]);

  useEffect(() => { load(); }, [load]);

  const hasClaimed = (id: string) => myClaims.some((c) => c.fact_check_id === id);
  const claimCount = (id: string) => allClaims.filter((c) => c.fact_check_id === id).length;
  const completedCount = (id: string) => allClaims.filter((c) => c.fact_check_id === id && c.verdict).length;

  const needsTwoPerson = (check: FactCheck) => check.severity === "safety" || check.severity === "factual" || check.severity === "major";

  const claim = async (id: string) => {
    if (!user) return;
    const { error } = await supabase.from("fact_check_claims").upsert({ fact_check_id: id, reviewer_id: user.id, claimed_at: new Date().toISOString() }, { onConflict: "fact_check_id,reviewer_id" });
    if (!error) { showToast("Claimed — review and submit your verdict below", "success"); load(); }
  };

  const submitVerdict = async (check: FactCheck) => {
    if (!user || !verdict[check.id]) return;
    setSubmitting(check.id);
    const { error } = await supabase.from("fact_check_claims").update({
      verdict: verdict[check.id],
      notes: notes[check.id] ?? null,
      source_url: sourceUrl[check.id] ?? null,
      completed_at: new Date().toISOString(),
    }).eq("fact_check_id", check.id).eq("reviewer_id", user.id);

    if (!error) {
      // Check if we now have enough verdicts to auto-resolve
      const done = completedCount(check.id) + 1;
      const needed = needsTwoPerson(check) ? 2 : 1;
      if (done >= needed) {
        // Majority verdict wins
        const allForThis = allClaims.filter((c) => c.fact_check_id === check.id && c.verdict);
        const confirmed = allForThis.filter((c) => c.verdict === "confirmed").length + (verdict[check.id] === "confirmed" ? 1 : 0);
        const disputed = allForThis.filter((c) => c.verdict === "disputed").length + (verdict[check.id] === "disputed" ? 1 : 0);
        const newStatus = confirmed > disputed ? "corrected" : "dismissed";
        await supabase.from("fact_checks").update({ status: newStatus, updated_at: new Date().toISOString() }).eq("id", check.id);
        showToast(`Verdict submitted — check auto-resolved as "${newStatus}" (${done}/${needed} reviewers)`, "success");
      } else {
        showToast(`Verdict submitted (${done}/${needed} reviewers needed)`, "success");
      }
      setExpandedId(null);
      load();
    }
    setSubmitting(null);
  };

  const escalateToTestCase = async (check: FactCheck) => {
    const { error } = await supabase.from("test_cases").insert({
      feature_id: check.section_label ?? check.page,
      feature_label: check.page_label,
      scenario: `Verify: ${check.flagged_text?.slice(0, 120) ?? check.claim?.slice(0, 100)}`,
      expected_result: check.suggested_correction || "Content should be factually correct per sources",
      priority: check.severity === "safety" ? "critical" : "standard",
      status: "untested",
      created_by: user?.id ?? null,
      source_fact_check_id: check.id,
      sort_order: 999,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    if (!error) showToast("Escalated to Testing Hub as a test case", "success");
  };

  const filtered = checks
    .filter((c) => {
      const matchesSev = filterSev === "all" || c.severity === filterSev;
      const matchesSearch = !search.trim() || (
        c.page_label.toLowerCase().includes(search.toLowerCase()) ||
        (c.section_label ?? "").toLowerCase().includes(search.toLowerCase()) ||
        (c.flagged_text ?? "").toLowerCase().includes(search.toLowerCase()) ||
        (c.claim ?? "").toLowerCase().includes(search.toLowerCase())
      );
      return matchesSev && matchesSearch;
    })
    .sort((a, b) => {
      if (sortMode === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sortMode === "most_claimed") return (b.claim_count ?? 0) - (a.claim_count ?? 0);
      // severity order
      const sevOrder = { safety: 0, major: 1, factual: 2, outdated: 3, minor: 4 };
      return (sevOrder[a.severity] ?? 5) - (sevOrder[b.severity] ?? 5);
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {/* Search + Sort row */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by page, section, or flagged text..."
              className="w-full pl-8 pr-8 py-2 rounded-xl text-sm focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
            className="rounded-xl px-3 py-2 text-sm focus:outline-none cursor-pointer"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <option value="severity">Severity (default)</option>
            <option value="oldest">Oldest first</option>
            <option value="most_claimed">Most claimed first</option>
          </select>
        </div>

        {/* Severity filter + result count */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-sm font-semibold" style={{ color: textMuted }}>
              {filtered.length} item{filtered.length !== 1 ? "s" : ""}
              {filterMine ? " you've claimed" : " awaiting review"}
              {search && ` matching "${search}"`}
            </p>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {["all", "safety", "factual", "outdated", "minor"].map((s) => (
              <button key={s} onClick={() => setFilterSev(s)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer capitalize whitespace-nowrap"
                style={filterSev === s ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent } : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
                {s === "all" ? "All types" : SEV[s]?.label ?? s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl animate-pulse" style={{ background: sidebarBg }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-3" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-check-double-line text-xl" style={{ color: accent }} />
          </div>
          <p className="font-semibold text-sm" style={{ color: textMuted }}>
            {filterMine ? "No active claims" : "Queue is clear"}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((check) => {
            const sev = SEV[check.severity] ?? SEV.factual;
            const claimed = hasClaimed(check.id);
            const claims = claimCount(check.id);
            const completed = completedCount(check.id);
            const needed = needsTwoPerson(check) ? 2 : 1;
            const isExpanded = expandedId === check.id;
            const myClaimRecord = myClaims.find((c) => c.fact_check_id === check.id);
            const alreadyVerdicted = !!myClaimRecord?.verdict;

            return (
              <div key={check.id} className="rounded-xl overflow-hidden"
                style={{ border: `1px solid ${claimed ? `${accent}30` : (check.severity === "safety" || check.severity === "major") ? "#ef444430" : border}`, background: cardBg }}>
                <div className="p-4">
                  <div className="flex items-start gap-3 mb-2">
                    <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold flex-shrink-0 ${sev.bg} ${sev.border}`} style={{ color: sev.color }}>
                      <i className={`${sev.icon} text-xs`} />
                      {sev.label}
                    </div>
                    {needsTwoPerson(check) && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-600 flex-shrink-0">
                        2-person rule
                      </span>
                    )}
                    <div className="ml-auto flex items-center gap-2 flex-shrink-0">
                      <span className="text-[10px]" style={{ color: textFaint }}>
                        {completed}/{needed} reviewed
                      </span>
                      {completed > 0 && (
                        <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: border }}>
                          <div className="h-full rounded-full" style={{ width: `${(completed / needed) * 100}%`, background: accent }} />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 mb-2">
                    <i className="ri-pages-line text-xs" style={{ color: textFaint }} />
                    <span className="text-xs font-semibold" style={{ color: accent }}>{check.page_label}</span>
                    {check.section_label && <><span className="text-xs" style={{ color: textFaint }}>·</span><span className="text-xs" style={{ color: textMuted }}>{check.section_label}</span></>}
                  </div>

                  {check.flagged_text && (
                    <div className="rounded-lg p-2.5 mb-2 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                      <p className="text-xs italic leading-relaxed" style={{ color: textMuted }}>&ldquo;{check.flagged_text.slice(0, 160)}{check.flagged_text.length > 160 ? "…" : ""}&rdquo;</p>
                    </div>
                  )}
                  {check.suggested_correction && (
                    <div className="rounded-lg p-2.5 mb-3 bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                      <p className="text-[10px] text-[var(--color-success)]/70 uppercase tracking-wide mb-1">Suggested correction</p>
                      <p className="text-xs" style={{ color: textMuted }}>{check.suggested_correction}</p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 flex-wrap">
                    {!claimed && !alreadyVerdicted && (
                      <button onClick={() => claim(check.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                        style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}>
                        <i className="ri-hand-coin-line text-xs" />Claim &amp; Review
                      </button>
                    )}
                    {claimed && !alreadyVerdicted && (
                      <button onClick={() => setExpandedId(isExpanded ? null : check.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                        style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}>
                        <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-edit-line"} text-xs`} />
                        {isExpanded ? "Collapse" : "Submit Verdict"}
                      </button>
                    )}
                    {alreadyVerdicted && (
                      <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] whitespace-nowrap">
                        <i className="ri-check-line text-xs" />
                        Your verdict: {myClaimRecord?.verdict}
                      </span>
                    )}
                    <button onClick={() => escalateToTestCase(check)}
                      className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
                      style={{ color: textFaint }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                      <i className="ri-test-tube-line text-[10px]" />Escalate to Testers
                    </button>
                    {claims > 0 && (
                      <span className="text-[10px]" style={{ color: textFaint }}>
                        {claims} reviewer{claims !== 1 ? "s" : ""} on this
                      </span>
                    )}
                  </div>
                </div>

                {isExpanded && claimed && !alreadyVerdicted && (
                  <div className="px-4 pb-4 pt-3 flex flex-col gap-3" style={{ borderTop: `1px solid ${border}` }}>
                    {/* Verdict history */}
                    <FactCheckVerdictHistory
                      factCheckId={check.id}
                      accent={accent}
                      border={border}
                      text={text}
                      textMuted={textMuted}
                      textFaint={textFaint}
                      cardBg={cardBg}
                      sidebarBg={sidebarBg}
                    />
                    <div>
                      <p className="text-xs font-bold mb-2" style={{ color: text }}>Your verdict</p>
                      <div className="flex gap-2">
                        {[
                          { v: "confirmed", label: "Confirmed — this is wrong", color: "#ef4444", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", border2: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
                          { v: "disputed", label: "Disputed — I think it\'s correct", color: "#22c55e", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", border2: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
                          { v: "needs_more_info", label: "Needs more info", color: "#eab308", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", border2: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" },
                        ].map(({ v, label, color, bg, border2 }) => (
                          <button key={v} onClick={() => setVerdict((prev) => ({ ...prev, [check.id]: v }))}
                            className={`flex-1 py-2 rounded-xl text-[10px] font-bold cursor-pointer transition-all border ${bg} ${border2}`}
                            style={{ color: verdict[check.id] === v ? color : textFaint, opacity: verdict[check.id] && verdict[check.id] !== v ? 0.4 : 1 }}>
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold block mb-1" style={{ color: text }}>Source URL <span className="text-[var(--color-danger)]">*</span></label>
                      <input type="url" value={sourceUrl[check.id] ?? ""} onChange={(e) => setSourceUrl((p) => ({ ...p, [check.id]: e.target.value }))}
                        placeholder="https://manufacturer.com/specs or official source..."
                        className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold block mb-1" style={{ color: text }}>Notes (optional)</label>
                      <textarea value={notes[check.id] ?? ""} onChange={(e) => setNotes((p) => ({ ...p, [check.id]: e.target.value }))}
                        placeholder="Explain your verdict with evidence..."
                        rows={2} maxLength={500}
                        className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }} />
                    </div>
                    <button onClick={() => submitVerdict(check)}
                      disabled={!verdict[check.id] || !sourceUrl[check.id] || submitting === check.id}
                      className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 transition-all"
                      style={{ backgroundColor: accent }}>
                      {submitting === check.id ? <><i className="ri-loader-4-line animate-spin text-xs" />Submitting…</> : "Submit Verdict"}
                    </button>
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
