/**
 * SmokeTestRunner — Admin/developer tool for automated page testing
 * Runs E2E smoke tests across all routes and reports failures
 * Rolls Royce UI: Clean report cards, progress visualization, export
 */
import { useState } from "react";
import { useSmokeTest } from "@/hooks/useSmokeTest";

export default function SmokeTestRunner() {
  const { results, running, progress, runAll, stop, exportReport, totalRoutes } = useSmokeTest();
  const [expanded, setExpanded] = useState(false);

  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.filter((r) => r.status === "fail").length;
  const timeouts = results.filter((r) => r.status === "timeout").length;
  const missingSEO = results.filter((r) => !r.hasSEO && r.status === "pass").length;

  const allDone = !running && results.length > 0;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "rgba(26,92,58,0.08)" }}>
            <i className="ri-test-tube-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>E2E Smoke Tests</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {results.length > 0 ? `${passed} passed · ${failed} failed · ${timeouts} timeouts` : `${totalRoutes} routes ready`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {allDone && (
            <button
              onClick={exportReport}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{ background: "#f0ece4", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-download-line text-xs" />
              Export JSON
            </button>
          )}
          {running ? (
            <button
              onClick={stop}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-danger)" }}
            >
              <i className="ri-stop-line text-xs" />
              Stop
            </button>
          ) : (
            <button
              onClick={runAll}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-play-line text-xs" />
              Run All
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      {running && (
        <div className="px-5 py-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
              Testing {results.length} / {totalRoutes} routes
            </span>
            <span className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>{progress}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progress}%`, background: "var(--color-learn)" }}
            />
          </div>
        </div>
      )}

      {/* Summary cards */}
      {allDone && (
        <div className="px-5 py-3 grid grid-cols-4 gap-2">
          <div className="rounded-xl p-3 text-center" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}>
            <p className="text-xl font-black" style={{ color: "var(--color-success)" }}>{passed}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-success)" }}>Passed</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
            <p className="text-xl font-black" style={{ color: "var(--color-danger)" }}>{failed}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-danger)" }}>Failed</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)" }}>
            <p className="text-xl font-black" style={{ color: "var(--color-warning)" }}>{timeouts}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-warning)" }}>Timeouts</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: "rgba(139,92,246,0.06)", border: "1px solid rgba(139,92,246,0.15)" }}>
            <p className="text-xl font-black" style={{ color: "#8b5cf6" }}>{missingSEO}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#8b5cf6" }}>No SEO</p>
          </div>
        </div>
      )}

      {/* Results list */}
      {results.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-full px-5 py-2.5 flex items-center justify-between text-xs font-semibold cursor-pointer"
            style={{ color: "var(--color-ink-muted)", borderTop: expanded ? "1px solid #f0ece4" : "none" }}
          >
            <span>{expanded ? "Hide" : "Show"} detailed results</span>
            <i className={expanded ? "ri-arrow-up-line text-xs" : "ri-arrow-down-line text-xs"} />
          </button>

          {expanded && (
            <div className="px-5 pb-4 flex flex-col gap-1.5 max-h-80 overflow-y-auto">
              {results.map((r) => {
                const color = r.status === "pass" ? "var(--color-success)" : r.status === "fail" ? "var(--color-danger)" : "var(--color-warning)";
                return (
                  <div
                    key={r.route}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-xs"
                    style={{ background: r.status === "pass" ? "rgba(34,197,94,0.04)" : "rgba(239,68,68,0.04)", border: `1px solid ${color}15` }}
                  >
                    <i className={`${r.status === "pass" ? "ri-check-line" : r.status === "fail" ? "ri-close-line" : "ri-time-line"} text-sm`} style={{ color }} />
                    <span className="font-semibold flex-1" style={{ color: "var(--color-ink)" }}>{r.route}</span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{r.loadTimeMs}ms</span>
                    {!r.hasSEO && r.status === "pass" && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-bold" style={{ background: "rgba(139,92,246,0.1)", color: "#8b5cf6" }}>No SEO</span>
                    )}
                    {r.errors.length > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-bold" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>{r.errors.length} error{r.errors.length > 1 ? "s" : ""}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}