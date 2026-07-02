import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";

interface RunStats {
  total: number;
  passed: number;
  failed: number;
  needsRetest: number;
  inTesting: number;
  untested: number;
  criticalFailing: number;
  openBugs: number;
  topTesters: { name: string; count: number }[];
  coveragePercent: number;
  passRate: number;
}

export default function RegressionRunSummary() {
  const palette = usePalette();
  const [stats, setStats] = useState<RunStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [cycleComplete, setCycleComplete] = useState(false);
  const [startingRun, setStartingRun] = useState(false);
  const [runStarted, setRunStarted] = useState(false);

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      const [totalRes, passedRes, failedRes, retestRes, inTestRes, untestedRes, critRes, bugsRes, testerRes] = await Promise.all([
        supabase.from("test_cases").select("id", { count: "exact", head: true }).neq("archived", true),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "passed"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "needs_retest"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "in_testing"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "untested"),
        supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed").eq("priority", "critical"),
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
        supabase.from("test_result_history").select("tester_name, result").order("created_at", { ascending: false }).limit(200),
      ]);

      const total = totalRes.count ?? 0;
      const passed = passedRes.count ?? 0;
      const failed = failedRes.count ?? 0;
      const coverage = total > 0 ? Math.round(((passed + failed) / total) * 100) : 0;
      const passRate = (passed + failed) > 0 ? Math.round((passed / (passed + failed)) * 100) : 0;

      // Tally top testers
      const tMap = new Map<string, number>();
      ((testerRes.data ?? []) as { tester_name: string | null; result: string }[]).forEach((r) => {
        const name = r.tester_name ?? "Unknown";
        tMap.set(name, (tMap.get(name) ?? 0) + 1);
      });
      const topTesters = [...tMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

      const complete = (untestedRes.count ?? 0) === 0 && (inTestRes.count ?? 0) === 0 && (retestRes.count ?? 0) === 0;
      setCycleComplete(complete);

      setStats({
        total,
        passed,
        failed,
        needsRetest: retestRes.count ?? 0,
        inTesting: inTestRes.count ?? 0,
        untested: untestedRes.count ?? 0,
        criticalFailing: critRes.count ?? 0,
        openBugs: bugsRes.count ?? 0,
        topTesters,
        coveragePercent: coverage,
        passRate,
      });
      setLoading(false);
    };
    fetchStats();
  }, []);

  const getShareableText = () => {
    if (!stats) return "";
    const date = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
    const lines = [
      `📋 Regression Run Summary — ${date}`,
      ``,
      `Test Suite: ${stats.total} cases`,
      `✅ Passed: ${stats.passed} (${stats.passRate}% pass rate)`,
      `❌ Failed: ${stats.failed}`,
      `🔄 Needs Retest: ${stats.needsRetest}`,
      `⏳ Untested: ${stats.untested}`,
      ``,
      `📊 Coverage: ${stats.coveragePercent}% tested`,
      `🐛 Open Bugs: ${stats.openBugs}`,
      stats.criticalFailing > 0 ? `⚠️ CRITICAL FAILING: ${stats.criticalFailing}` : `✅ No critical failures`,
      ``,
    ];
    if (stats.topTesters.length > 0) {
      lines.push(`Top contributors:`);
      stats.topTesters.forEach((t, i) => lines.push(`  ${i + 1}. ${t.name} — ${t.count} tests`));
    }
    if (cycleComplete) lines.push(``, `🎉 Full cycle complete — all cases tested!`);
    return lines.join("\n");
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getShareableText()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleStartRegressionRun = async () => {
    if (!stats || stats.needsRetest === 0) return;
    setStartingRun(true);
    try {
      // Get all needs_retest case IDs
      const { data: cases } = await supabase
        .from("test_cases")
        .select("id")
        .eq("status", "needs_retest");
      if (!cases || cases.length === 0) { setStartingRun(false); return; }
      // Reset them to untested so they appear in the queue fresh
      await supabase
        .from("test_cases")
        .update({ status: "untested", claimed_by: null, claimed_at: null })
        .eq("status", "needs_retest");
      setRunStarted(true);
      // Refresh stats
      setTimeout(() => { setRunStarted(false); }, 4000);
    } finally {
      setStartingRun(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Regression Run Summary</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Live snapshot of the current test cycle — copy and share when a cycle completes
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Start Regression Run */}
          {stats && stats.needsRetest > 0 && (
            <button
              onClick={handleStartRegressionRun}
              disabled={startingRun || runStarted}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
              style={runStarted
                ? { background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#15803d" }
                : { background: "#ef444412", border: "1px solid #ef444425", color: "#ef4444" }
              }
            >
              <i className={`${runStarted ? "ri-check-line" : startingRun ? "ri-loader-3-line animate-spin" : "ri-play-circle-line"} text-xs`} />
              {runStarted ? "Run started!" : startingRun ? "Starting..." : `Start Regression Run (${stats.needsRetest} cases)`}
            </button>
          )}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={copied
              ? { background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#15803d" }
              : { background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }
            }
          >
            <i className={`${copied ? "ri-check-line" : "ri-share-line"} text-xs`} />
            {copied ? "Copied!" : "Copy Summary"}
          </button>
        </div>
      </div>

      {/* Cycle complete banner */}
      {cycleComplete && (
        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.25)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] flex-shrink-0">
            <i className="ri-medal-line text-[var(--color-success)] text-sm" />
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--color-success)]">Full cycle complete!</p>
            <p className="text-xs text-[var(--color-success)]">All test cases have been run — no untested, in-progress, or needs-retest cases remaining.</p>
          </div>
        </div>
      )}

      {/* Critical alert */}
      {stats.criticalFailing > 0 && (
        <div className="rounded-2xl p-4 flex items-center gap-3 bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
          <i className="ri-alarm-warning-line text-[var(--color-danger)] text-lg flex-shrink-0" />
          <p className="text-sm font-bold text-[var(--color-danger)]">
            {stats.criticalFailing} critical case{stats.criticalFailing !== 1 ? "s" : ""} failing — cycle cannot be marked complete until resolved
          </p>
        </div>
      )}

      {/* Pass rate hero */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Pass Rate", value: `${stats.passRate}%`, color: stats.passRate >= 90 ? "#22c55e" : stats.passRate >= 70 ? "#eab308" : "#ef4444", icon: "ri-percent-line" },
          { label: "Coverage", value: `${stats.coveragePercent}%`, color: accent, icon: "ri-pie-chart-line" },
          { label: "Passed", value: stats.passed, color: "#22c55e", icon: "ri-check-double-line" },
          { label: "Failed", value: stats.failed, color: "#ef4444", icon: "ri-close-circle-line" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4 flex flex-col gap-2" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <p className="text-2xl font-black leading-none" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[11px]" style={{ color: textMuted }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="rounded-xl p-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold" style={{ color: textMuted }}>Test Progress</span>
          <span className="text-xs font-black" style={{ color: text }}>{stats.passed + stats.failed} / {stats.total}</span>
        </div>
        <div className="w-full h-3 rounded-full overflow-hidden flex" style={{ background: border }}>
          {stats.total > 0 && <>
            <div className="h-full bg-[var(--color-success)] transition-all" style={{ width: `${(stats.passed / stats.total) * 100}%` }} />
            <div className="h-full bg-[var(--color-danger)] transition-all" style={{ width: `${(stats.failed / stats.total) * 100}%` }} />
            <div className="h-full bg-[var(--color-warning)] transition-all" style={{ width: `${(stats.inTesting / stats.total) * 100}%` }} />
            <div className="h-full bg-[var(--color-accent)] transition-all" style={{ width: `${(stats.needsRetest / stats.total) * 100}%` }} />
          </>}
        </div>
        <div className="flex flex-wrap gap-4 mt-2">
          {[
            { label: "Passed", val: stats.passed, color: "#22c55e" },
            { label: "Failed", val: stats.failed, color: "#ef4444" },
            { label: "In Testing", val: stats.inTesting, color: "#eab308" },
            { label: "Needs Retest", val: stats.needsRetest, color: "#a78bfa" },
            { label: "Untested", val: stats.untested, color: textFaint },
          ].map((i) => (
            <div key={i.label} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: i.color }} />
              <span className="text-[10px]" style={{ color: textFaint }}>{i.label}</span>
              <span className="text-[10px] font-bold" style={{ color: textMuted }}>{i.val}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top contributors */}
      {stats.topTesters.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
          <div className="px-4 py-2.5 flex items-center gap-2" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
            <i className="ri-trophy-line text-xs" style={{ color: accent }} />
            <span className="text-xs font-bold" style={{ color: text }}>Tester Contributions This Cycle</span>
          </div>
          <div className="divide-y" style={{ borderColor: border, background: cardBg }}>
            {stats.topTesters.map((t, i) => (
              <div key={t.name} className="flex items-center gap-3 px-4 py-2.5">
                <div className="w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black flex-shrink-0"
                  style={{ background: i === 0 ? "rgba(234,179,8,0.15)" : "#f2ede6", color: i === 0 ? "#92400e" : textFaint }}>
                  {i + 1}
                </div>
                <p className="text-xs font-semibold flex-1" style={{ color: text }}>{t.name}</p>
                <span className="text-xs font-bold" style={{ color: accent }}>{t.count}</span>
                <span className="text-[10px]" style={{ color: textFaint }}>tests</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shareable text preview */}
      <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
        <div className="flex items-center justify-between px-4 py-2.5" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
          <span className="text-xs font-bold" style={{ color: text }}>Shareable Text</span>
          <button onClick={handleCopy} className="text-[10px] font-semibold cursor-pointer" style={{ color: accent }}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
        <div className="p-4">
          <pre className="text-[11px] leading-relaxed font-mono whitespace-pre-wrap" style={{ color: textMuted }}>{getShareableText()}</pre>
        </div>
      </div>
    </div>
  );
}
