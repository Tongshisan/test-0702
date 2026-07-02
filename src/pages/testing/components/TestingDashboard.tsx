import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import TesterOnboarding from "./TesterOnboarding";
import SmokeTestRunner from "@/components/feature/SmokeTestRunner";
import BundleAudit from "@/components/feature/BundleAudit";

const ONBOARDING_DISMISSED_KEY = "tester_onboarding_main_dismissed";

interface RecentBug {
  id: string;
  title: string;
  priority: string;
  status: string;
  page_path: string;
  filed_by_name: string | null;
  created_at: string;
}

interface TesterStat {
  tester_name: string | null;
  tester_id: string | null;
  passed: number;
  failed: number;
  filed_bugs: number;
  total: number;
}

interface DashboardStats {
  totalCases: number;
  untested: number;
  inTesting: number;
  passed: number;
  failed: number;
  needsRetest: number;
  criticalFailing: number;
  myClaimedCount: number;
  featuresNeedingTest: number;
  openBugs: number;
  criticalBugs: number;
}

function StatCard({
  icon, label, value, color, sub, cardBg, border, text, textMuted,
}: {
  icon: string; label: string; value: number | string; color: string; sub?: string;
  cardBg: string; border: string; text: string; textMuted: string;
}) {
  return (
    <div className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
      <div className="flex items-start justify-between mb-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}15` }}>
          <i className={`${icon} text-sm`} style={{ color }} />
        </div>
      </div>
      <p className="text-2xl font-black leading-none" style={{ color: text }}>{value}</p>
      <p className="text-[11px] mt-1 font-medium" style={{ color: textMuted }}>{label}</p>
      {sub && <p className="text-[10px] mt-0.5 font-semibold" style={{ color }}>{sub}</p>}
    </div>
  );
}

// ── Session Summary Report ─────────────────────────────────────────────────────
function SessionSummary({ stats, total, accent, border, text, textMuted, cardBg }: {
  stats: DashboardStats; total: number;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [copied, setCopied] = useState(false);
  const passRate = total > 0 ? Math.round((stats.passed / total) * 100) : 0;
  const coverage = total > 0 ? Math.round(((stats.passed + stats.failed) / total) * 100) : 0;
  const date = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
  const summary = [
    `Testing Round Summary — ${date}`,
    `---`,
    `Test Suite: ${total} total cases`,
    `PASSED: ${stats.passed} (${passRate}% pass rate)`,
    `FAILED: ${stats.failed}`,
    `In Progress: ${stats.inTesting}`,
    `Needs Retest: ${stats.needsRetest}`,
    `Untested: ${stats.untested}`,
    `Coverage: ${coverage}% tested`,
    ``,
    `Open Bugs: ${stats.openBugs}${stats.criticalBugs > 0 ? ` (${stats.criticalBugs} critical)` : ""}`,
    `Features needing test: ${stats.featuresNeedingTest}`,
    stats.criticalFailing > 0 ? `WARNING — Critical Failing: ${stats.criticalFailing}` : `Critical Cases: All clear`,
  ].join("\n");
  const handleCopy = () => {
    navigator.clipboard.writeText(summary).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
      <div className="flex items-center justify-between px-4 py-3" style={{ background: "#f2ede6", borderBottom: `1px solid ${border}` }}>
        <div className="flex items-center gap-2">
          <i className="ri-file-list-3-line text-sm" style={{ color: textMuted }} />
          <span className="text-xs font-bold" style={{ color: text }}>Session Summary Report</span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: `${accent}10`, color: accent }}>Copyable</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={copied
            ? { background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#15803d" }
            : { background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }
          }
        >
          <i className={copied ? "ri-check-line text-xs" : "ri-clipboard-line text-xs"} />
          {copied ? "Copied!" : "Copy to clipboard"}
        </button>
      </div>
      <div className="px-4 py-4">
        <pre className="text-[11px] leading-relaxed font-mono whitespace-pre-wrap" style={{ color: textMuted }}>{summary}</pre>
      </div>
    </div>
  );
}

export default function TestingDashboard({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user } = useAuth();
  const palette = usePalette();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [testerStats, setTesterStats] = useState<TesterStat[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    return localStorage.getItem(ONBOARDING_DISMISSED_KEY) !== "true";
  });
  const [recentBugs, setRecentBugs] = useState<RecentBug[]>([]);
  const [failingFeatures, setFailingFeatures] = useState<{ id: string; label: string; category: string }[]>([]);
  const [myContribution, setMyContribution] = useState<{ passed: number; failed: number; bugs: number } | null>(null);

  const accent = palette.learn;
  const bg = "#f8f6f1";
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const [
        totalRes, untestedRes, inTestingRes, passedRes, failedRes, retestRes,
        criticalFailRes, myClaimedRes, featuresRes, openBugsRes, criticalBugsRes,
      ] = await Promise.all([
        supabase.from("test_cases").select("id", { count: "exact", head: true }),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "untested"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "in_testing"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "passed"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "needs_retest"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed").eq("priority", "critical"),
        user ? supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("claimed_by", user.id).eq("status", "in_testing") : Promise.resolve({ count: 0 }),
        supabase.from("feature_status").select("id", { count: "exact", head: true }).in("test_status", ["untested", "needs_retest"]),
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("priority", "critical").in("status", ["open", "investigating"]),
      ]);

      setStats({
        totalCases: totalRes.count ?? 0,
        untested: untestedRes.count ?? 0,
        inTesting: inTestingRes.count ?? 0,
        passed: passedRes.count ?? 0,
        failed: failedRes.count ?? 0,
        needsRetest: retestRes.count ?? 0,
        criticalFailing: criticalFailRes.count ?? 0,
        myClaimedCount: myClaimedRes.count ?? 0,
        featuresNeedingTest: featuresRes.count ?? 0,
        openBugs: openBugsRes.count ?? 0,
        criticalBugs: criticalBugsRes.count ?? 0,
      });
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  useEffect(() => {
    supabase
      .from("bug_reports")
      .select("id, title, priority, status, page_path, filed_by_name, created_at")
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => { if (data) setRecentBugs(data as RecentBug[]); });
  }, []);

  // Failing features
  useEffect(() => {
    supabase.from("feature_status").select("id, label, category").eq("test_status", "failed")
      .then(({ data }) => { if (data) setFailingFeatures(data as { id: string; label: string; category: string }[]); });
  }, []);

  // My contribution this cycle
  useEffect(() => {
    if (!user) return;
    const cycleStart = new Date();
    cycleStart.setDate(1); // Start of current month
    Promise.all([
      supabase.from("test_result_history").select("result", { count: "exact" }).eq("tester_id", user.id).in("result", ["passed", "first_pass"]).gte("created_at", cycleStart.toISOString()),
      supabase.from("test_result_history").select("result", { count: "exact" }).eq("tester_id", user.id).eq("result", "failed").gte("created_at", cycleStart.toISOString()),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("filed_by", user.id).gte("created_at", cycleStart.toISOString()),
    ]).then(([passedRes, failedRes, bugsRes]) => {
      setMyContribution({ passed: passedRes.count ?? 0, failed: failedRes.count ?? 0, bugs: bugsRes.count ?? 0 });
    });
  }, [user]);

  useEffect(() => {
    // Fetch tester contribution stats from result history
    supabase
      .from("test_result_history")
      .select("tester_id, tester_name, result")
      .then(({ data: histData }) => {
        if (!histData) return;
        supabase.from("bug_reports").select("filed_by, filed_by_name").then(({ data: bugData }) => {
          const map = new Map<string, TesterStat>();
          (histData as { tester_id: string | null; tester_name: string | null; result: string }[]).forEach((h) => {
            const key = h.tester_id ?? h.tester_name ?? "Unknown";
            if (!map.has(key)) map.set(key, { tester_name: h.tester_name, tester_id: h.tester_id, passed: 0, failed: 0, filed_bugs: 0, total: 0 });
            const s = map.get(key)!;
            if (h.result === "passed" || h.result === "first_pass") s.passed++;
            else if (h.result === "failed") s.failed++;
            s.total++;
          });
          (bugData ?? []).forEach((b: { filed_by: string | null; filed_by_name: string | null }) => {
            const key = b.filed_by ?? b.filed_by_name ?? "Unknown";
            if (map.has(key)) { map.get(key)!.filed_bugs++; }
            else { map.set(key, { tester_name: b.filed_by_name, tester_id: b.filed_by, passed: 0, failed: 0, filed_bugs: 1, total: 0 }); }
          });
          const sorted = [...map.values()].sort((a, b) => (b.total + b.filed_bugs) - (a.total + a.filed_bugs)).slice(0, 8);
          setTesterStats(sorted);
        });
      });
  }, []);

  const handleDismissOnboarding = () => {
    localStorage.setItem(ONBOARDING_DISMISSED_KEY, "true");
    setShowOnboarding(false);
  };

  const totalPending = (stats?.untested ?? 0) + (stats?.needsRetest ?? 0);
  const totalDone = (stats?.passed ?? 0) + (stats?.failed ?? 0);
  const total = stats?.totalCases ?? 0;

  const PRIORITY_COLORS: Record<string, string> = {
    critical: "var(--color-danger)", high: "var(--color-warning)", medium: "var(--color-caution)", low: "#a0b0a4",
  };
  const STATUS_COLORS: Record<string, string> = {
    open: "var(--color-danger)", investigating: "var(--color-warning)", fixed: "var(--color-success)", wont_fix: "#a0b0a4", duplicate: "#a78bfa",
  };

  return (
    <div className="flex flex-col gap-8">

      {/* Tester onboarding checklist */}
      {showOnboarding && (
        <TesterOnboarding onDismiss={handleDismissOnboarding} onNavigate={onNavigate} />
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-extrabold" style={{ color: text }}>Testing Dashboard</h2>
          <p className="text-xs mt-0.5" style={{ color: textFaint }}>
            Last refreshed {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {(stats?.criticalFailing ?? 0) > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <i className="ri-alarm-warning-line text-[var(--color-danger)] text-xs" />
              <span className="text-xs font-bold text-[var(--color-danger)]">{stats!.criticalFailing} critical failing</span>
            </div>
          )}
          {totalPending > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ backgroundColor: `${accent}10`, border: `1px solid ${accent}25` }}>
              <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: accent }} />
              <span className="text-xs font-bold" style={{ color: accent }}>{totalPending} need testing</span>
            </div>
          )}
          <button
            onClick={fetchStats}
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
      {!loading && stats && stats.criticalFailing > 0 && (
        <div className="rounded-2xl border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] p-4 flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] flex-shrink-0">
            <i className="ri-alarm-warning-line text-[var(--color-danger)] text-sm" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold" style={{ color: text }}>Critical test cases failing</p>
            <p className="text-xs mt-0.5" style={{ color: textMuted }}>
              {stats.criticalFailing} critical test case{stats.criticalFailing > 1 ? "s are" : " is"} marked as failed — these need immediate attention and may affect users.
            </p>
          </div>
          <button
            onClick={() => onNavigate("queue")}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-xs font-bold text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
          >
            View failing <i className="ri-arrow-right-line text-xs" />
          </button>
        </div>
      )}

      {loading && !stats ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : stats ? (
        <>
          {/* KPI grid */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Test Suite Overview</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <StatCard icon="ri-test-tube-line" label="Total Test Cases" value={total} color={accent} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-time-line" label="Needs Testing" value={totalPending} color="var(--color-warning)" sub={totalPending > 0 ? "Awaiting a tester" : "All tested"} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-loader-3-line" label="In Progress" value={stats.inTesting} color="#eab308" sub={stats.myClaimedCount > 0 ? `${stats.myClaimedCount} claimed by you` : undefined} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-check-double-line" label="Passed" value={stats.passed} color="var(--color-success)" sub={total > 0 ? `${Math.round((stats.passed / total) * 100)}% pass rate` : undefined} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-close-circle-line" label="Failed" value={stats.failed} color="var(--color-danger)" sub={stats.criticalFailing > 0 ? `${stats.criticalFailing} critical` : undefined} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-refresh-line" label="Needs Retest" value={stats.needsRetest} color="#a78bfa" sub="Feature was updated" cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-apps-line" label="Features Queued" value={stats.featuresNeedingTest} color="var(--color-warning)" sub="Features needing test run" cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-user-line" label="My Active Claims" value={stats.myClaimedCount} color={accent} sub={stats.myClaimedCount > 0 ? "In your queue" : "Nothing claimed"} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              <StatCard icon="ri-bug-line" label="Open Bugs" value={stats.openBugs} color="var(--color-danger)" sub={stats.criticalBugs > 0 ? `${stats.criticalBugs} critical` : stats.openBugs === 0 ? "All clear" : undefined} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
            </div>
          </div>

          {/* Overall progress */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Overall Test Coverage</p>
            <div className="rounded-xl p-5" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold" style={{ color: textMuted }}>Test Suite Progress</span>
                <span className="text-sm font-black" style={{ color: text }}>
                  {totalDone} / {total} completed
                </span>
              </div>
              <div className="w-full h-3 rounded-full overflow-hidden flex" style={{ background: border }}>
                {total > 0 && (
                  <>
                    <div className="h-full bg-[var(--color-success)] transition-all duration-700" style={{ width: `${(stats.passed / total) * 100}%` }} />
                    <div className="h-full bg-[var(--color-danger)] transition-all duration-700" style={{ width: `${(stats.failed / total) * 100}%` }} />
                    <div className="h-full bg-[var(--color-warning)] transition-all duration-700" style={{ width: `${(stats.inTesting / total) * 100}%` }} />
                    <div className="h-full bg-[var(--color-accent)] transition-all duration-700" style={{ width: `${(stats.needsRetest / total) * 100}%` }} />
                  </>
                )}
              </div>
              <div className="flex items-center gap-4 mt-3 flex-wrap">
                {[
                  { label: "Passed", color: "var(--color-success)", count: stats.passed },
                  { label: "Failed", color: "var(--color-danger)", count: stats.failed },
                  { label: "In Testing", color: "#eab308", count: stats.inTesting },
                  { label: "Needs Retest", color: "#a78bfa", count: stats.needsRetest },
                  { label: "Untested", color: textFaint, count: stats.untested },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-[10px]" style={{ color: textFaint }}>{item.label}</span>
                    <span className="text-[10px] font-bold" style={{ color: textMuted }}>{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Quick Actions</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: "Pick Up a Test Case", icon: "ri-hand-coin-line", desc: "Claim an untested case from the queue and run it", tab: "queue", color: accent },
                { label: "My Active Claims", icon: "ri-user-received-line", desc: "Continue working on cases you have already claimed", tab: "my_tests", color: "var(--color-success)" },
                { label: "View All Features", icon: "ri-apps-line", desc: "See test status across all platform features", tab: "features", color: "#a78bfa" },
                { label: "Bug Reports", icon: "ri-bug-line", desc: `${stats.openBugs} open bug${stats.openBugs !== 1 ? "s" : ""} — free-form issues outside test cases`, tab: "bugs", color: "var(--color-danger)" },
              ].map((action) => (
                <button
                  key={action.tab}
                  onClick={() => onNavigate(action.tab)}
                  className="flex items-start gap-3 p-4 rounded-xl transition-all cursor-pointer text-left group"
                  style={{ border: `1px solid ${border}`, background: cardBg }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = action.color; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ backgroundColor: `${action.color}15` }}>
                    <i className={`${action.icon} text-base`} style={{ color: action.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: text }}>{action.label}</p>
                    <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: textMuted }}>{action.desc}</p>
                  </div>
                  <i className="ri-arrow-right-line text-sm flex-shrink-0 mt-1" style={{ color: textFaint }} />
                </button>
              ))}
            </div>
          </div>

          {/* Recent bugs strip */}
          {recentBugs.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Recently Filed Bugs</p>
                <button
                  onClick={() => onNavigate("bugs")}
                  className="text-[10px] cursor-pointer transition-colors whitespace-nowrap"
                  style={{ color: textFaint }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                >
                  View all →
                </button>
              </div>
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
                <div className="divide-y" style={{ borderColor: border }}>
                  {recentBugs.map((bug) => {
                    const timeDiff = Date.now() - new Date(bug.created_at).getTime();
                    const timeStr = timeDiff < 3600000
                      ? `${Math.floor(timeDiff / 60000)}m ago`
                      : timeDiff < 86400000
                      ? `${Math.floor(timeDiff / 3600000)}h ago`
                      : `${Math.floor(timeDiff / 86400000)}d ago`;
                    return (
                      <div
                        key={bug.id}
                        className="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors"
                        style={{ background: "#fff" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#f8f6f1"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#fff"; }}
                        onClick={() => onNavigate("bugs")}
                      >
                        <span
                          className="text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                          style={{
                            background: `${PRIORITY_COLORS[bug.priority] ?? "#a0b0a4"}12`,
                            color: PRIORITY_COLORS[bug.priority] ?? "#a0b0a4",
                            border: `1px solid ${PRIORITY_COLORS[bug.priority] ?? "#a0b0a4"}25`,
                          }}
                        >
                          {bug.priority}
                        </span>
                        <p className="text-xs flex-1 truncate font-medium" style={{ color: text }}>{bug.title}</p>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "#f2ede6", color: textFaint }}>
                          {bug.page_path}
                        </span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                          style={{
                            background: `${STATUS_COLORS[bug.status] ?? "#a0b0a4"}10`,
                            color: STATUS_COLORS[bug.status] ?? "#a0b0a4",
                          }}
                        >
                          {bug.status}
                        </span>
                        <span className="text-[10px] flex-shrink-0" style={{ color: textFaint }}>{timeStr}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* My contribution this cycle */}
          {myContribution && (myContribution.passed + myContribution.failed + myContribution.bugs) > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>My Contribution This Month</p>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Tests Passed", value: myContribution.passed, color: "var(--color-success)", icon: "ri-check-double-line" },
                  { label: "Tests Failed", value: myContribution.failed, color: "var(--color-danger)", icon: "ri-close-circle-line" },
                  { label: "Bugs Filed", value: myContribution.bugs, color: accent, icon: "ri-bug-line" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl p-4 flex items-center gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                    <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${item.color}15` }}>
                      <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                    </div>
                    <div>
                      <p className="text-xl font-black" style={{ color: text }}>{item.value}</p>
                      <p className="text-[10px]" style={{ color: textFaint }}>{item.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Failing features list */}
          {failingFeatures.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Failing Features — Needs Attention</p>
                <button onClick={() => onNavigate("features")} className="text-[10px] cursor-pointer whitespace-nowrap transition-colors" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>View all →</button>
              </div>
              <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #ef444430", background: "#ef444404" }}>
                <div className="divide-y" style={{ borderColor: "#ef444420" }}>
                  {failingFeatures.slice(0, 6).map((f) => (
                    <div key={f.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                        <i className="ri-close-circle-line text-sm text-[var(--color-danger)]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: text }}>{f.label}</p>
                        <p className="text-[10px]" style={{ color: textFaint }}>{f.category}</p>
                      </div>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "#ef444412", color: "var(--color-danger)", border: "1px solid #ef444425" }}>Failed</span>
                    </div>
                  ))}
                  {failingFeatures.length > 6 && (
                    <div className="px-4 py-2 text-center">
                      <button onClick={() => onNavigate("features")} className="text-[10px] font-semibold cursor-pointer" style={{ color: "var(--color-danger)" }}>+{failingFeatures.length - 6} more failing features →</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tester contribution leaderboard */}
          {testerStats.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Tester Contributions</p>
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
                <div className="px-4 py-2 flex items-center gap-3" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
                  <span className="text-[10px] font-bold flex-1" style={{ color: textFaint }}>Tester</span>
                  <span className="text-[10px] font-bold w-12 text-right text-[var(--color-success)]">Passed</span>
                  <span className="text-[10px] font-bold w-12 text-right text-[var(--color-danger)]">Failed</span>
                  <span className="text-[10px] font-bold w-12 text-right" style={{ color: textFaint }}>Bugs</span>
                </div>
                <div className="divide-y" style={{ borderColor: border, background: cardBg }}>
                  {testerStats.map((ts, i) => (
                    <div key={ts.tester_id ?? ts.tester_name ?? i} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black" style={{ background: i === 0 ? "#eab30820" : "#f2ede6", color: i === 0 ? "#92400e" : textFaint }}>#{i + 1}</div>
                      <p className="text-xs font-semibold flex-1 truncate" style={{ color: text }}>{ts.tester_name ?? "Unknown"}</p>
                      <span className="text-xs font-bold w-12 text-right text-[var(--color-success)]">{ts.passed}</span>
                      <span className="text-xs font-bold w-12 text-right text-[var(--color-danger)]">{ts.failed}</span>
                      <span className="text-xs font-bold w-12 text-right" style={{ color: textFaint }}>{ts.filed_bugs}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Session Summary — copyable */}
          <SessionSummary stats={stats} total={total} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />

          {/* ── E2E Smoke Test Runner ── */}
          <div className="mt-4">
            <SmokeTestRunner />
          </div>

          {/* ── Bundle Audit ── */}
          <div className="mt-4">
            <BundleAudit />
          </div>

          {/* How testing works */}
          <div id="how-testing-works-panel" className="rounded-xl p-5 scroll-mt-6" style={{ backgroundColor: `${accent}08`, border: `1px solid ${accent}20` }}>
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ backgroundColor: `${accent}15` }}>
                <i className="ri-information-line text-sm" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-sm font-bold mb-2" style={{ color: text }}>How testing works</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5">
                  {[
                    "Claim a test case from the queue — it locks to you for 24 hours",
                    "Follow the scenario steps and check the expected result",
                    "Mark pass or fail — a note is required either way",
                    "Critical cases need 2 independent testers to pass",
                    "Failed cases are flagged to admin automatically",
                    "When a feature is updated, its cases reset to needs_retest",
                  ].map((tip, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <i className="ri-arrow-right-s-line text-xs" style={{ color: accent }} />
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{tip}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
