/**
 * DebugPanel — hidden developer overlay.
 * Triggered by: Ctrl+Shift+D (desktop) or tapping version number 5x (mobile).
 * Invisible to regular users. Shows page health, error logs, edge fn calls,
 * modal stack, recent actions, and a "Copy for AI" button.
 */

import { useState, useRef } from "react";
import { useDebug, type DebugEntry, type LogLevel, type PageHealth } from "@/contexts/DebugContext";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem } from "@/lib/systemData";

// ── Version — bump this manually or pull from env ────────────────────────────
const APP_VERSION = "1276";

// ── Level config ─────────────────────────────────────────────────────────────
const LEVEL_CONFIG: Record<LogLevel, { icon: string; color: string; bg: string; label: string }> = {
  error:   { icon: "ri-error-warning-fill",    color: "var(--color-danger)",  bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)",    label: "ERROR" },
  warn:    { icon: "ri-alert-fill",             color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)",   label: "WARN" },
  info:    { icon: "ri-information-fill",       color: "var(--color-ink-muted)", bg: "rgba(107,124,110,0.08)",  label: "INFO" },
  success: { icon: "ri-checkbox-circle-fill",   color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)",    label: "OK" },
  action:  { icon: "ri-cursor-fill",            color: "var(--color-ink-faint)", bg: "rgba(160,176,164,0.08)",  label: "ACTION" },
  query:   { icon: "ri-database-2-fill",        color: "var(--color-cool)", bg: "color-mix(in srgb, var(--color-cool) 8%, transparent)",    label: "QUERY" },
  edge_fn: { icon: "ri-flashlight-fill",        color: "var(--color-connect)", bg: "color-mix(in srgb, var(--color-connect) 8%, transparent)",   label: "EDGE" },
  modal:   { icon: "ri-layout-fill",            color: "var(--color-build)", bg: "color-mix(in srgb, var(--color-build) 8%, transparent)",    label: "MODAL" },
  page:    { icon: "ri-pages-fill",             color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 8%, transparent)",     label: "PAGE" },
};

const HEALTH_CONFIG: Record<PageHealth, { icon: string; color: string; label: string; bg: string }> = {
  green:   { icon: "ri-checkbox-circle-fill", color: "var(--color-success)", label: "All good",       bg: "color-mix(in srgb, var(--color-success) 10%, transparent)" },
  yellow:  { icon: "ri-alert-fill",           color: "var(--color-warning)", label: "Warnings",       bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)" },
  red:     { icon: "ri-error-warning-fill",   color: "var(--color-danger)",  label: "Errors detected", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)" },
  unknown: { icon: "ri-loader-2-line",        color: "var(--color-ink-faint)", label: "Loading...",     bg: "rgba(160,176,164,0.1)" },
};

type FilterLevel = "all" | "error" | "warn" | "query" | "edge_fn" | "modal" | "action";

// ── Performance helpers ───────────────────────────────────────────────────────
function getNavPerfData() {
  if (typeof window === "undefined" || !window.performance) return null;
  try {
    const entries = window.performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (!entries.length) return null;
    const nav = entries[0];
    return {
      ttfb: Math.round(nav.responseStart - nav.requestStart),
      domInteractive: Math.round(nav.domInteractive - nav.startTime),
      fullLoad: Math.round(nav.loadEventEnd - nav.startTime),
    };
  } catch { return null; }
}

function getTopSlowResources(limit = 5) {
  if (typeof window === "undefined" || !window.performance) return [];
  try {
    const entries = window.performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    return entries
      .filter((e) => e.duration > 100)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit)
      .map((e) => {
        const name = e.name.split("/").pop()?.split("?")[0] ?? e.name;
        return { name: name.length > 35 ? name.slice(0, 35) + "…" : name, ms: Math.round(e.duration) };
      });
  } catch { return []; }
}

function perfColor(ms: number): string {
  if (ms <= 600) return "var(--color-success)";
  if (ms <= 1200) return "#ca8a04";
  if (ms <= 2500) return "#f97316";
  return "#dc2626";
}

function formatTs(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function EntryRow({ entry }: { entry: DebugEntry }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = LEVEL_CONFIG[entry.level];

  return (
    <button
      onClick={() => setExpanded((p) => !p)}
      className="w-full flex items-start gap-2 px-3 py-2 text-left transition-all cursor-pointer"
      style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
    >
      {/* Level badge */}
      <span
        className="text-[8px] font-black px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5 font-mono"
        style={{ background: cfg.bg, color: cfg.color, minWidth: "38px", textAlign: "center" }}
      >
        {cfg.label}
      </span>

      {/* Timestamp */}
      <span className="text-[9px] font-mono flex-shrink-0 mt-0.5" style={{ color: "rgba(255,255,255,0.25)", minWidth: "52px" }}>
        {formatTs(entry.ts)}
      </span>

      {/* Source */}
      <span className="text-[9px] font-mono flex-shrink-0 mt-0.5 truncate max-w-[80px]" style={{ color: "rgba(255,255,255,0.35)" }}>
        {entry.source}
      </span>

      {/* Message */}
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-mono leading-relaxed" style={{ color: "rgba(255,255,255,0.7)", wordBreak: "break-all" }}>
          {entry.message}
        </p>
        {expanded && entry.detail && (
          <p className="text-[9px] font-mono mt-1 leading-relaxed" style={{ color: "rgba(255,255,255,0.4)" }}>
            {entry.detail}
          </p>
        )}
        {(entry.durationMs !== undefined || entry.rowCount !== undefined) && (
          <div className="flex items-center gap-2 mt-0.5">
            {entry.durationMs !== undefined && (
              <span className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>{entry.durationMs}ms</span>
            )}
            {entry.rowCount !== undefined && (
              <span className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>{entry.rowCount} rows</span>
            )}
          </div>
        )}
      </div>
    </button>
  );
}

export default function DebugPanel() {
  const { isOpen, closePanel, entries, pageStatus, modalStack, recentActions, clearLogs } = useDebug();
  const { user, profile } = useAuth();
  const [filter, setFilter] = useState<FilterLevel>("all");
  const [copied, setCopied] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const [activeTab, setActiveTab] = useState<"logs" | "health" | "actions" | "perf">("health");
  const panelRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const activeSystem = getActiveSystem();
  const health = pageStatus?.health ?? "unknown";
  const healthCfg = HEALTH_CONFIG[health];

  // ── Filter entries ────────────────────────────────────────────────────────
  const filteredEntries = filter === "all"
    ? entries
    : entries.filter((e) => e.level === filter);

  const errorCount = entries.filter((e) => e.level === "error").length;
  const warnCount = entries.filter((e) => e.level === "warn").length;

  // ── Copy for AI ───────────────────────────────────────────────────────────
  const handleCopyForAI = () => {
    const lines: string[] = [
      `=== DEBUG SNAPSHOT ===`,
      `Page: ${pageStatus?.path ?? window.location.pathname}`,
      `Version: v${APP_VERSION}`,
      `Time: ${new Date().toISOString()}`,
      `User: ${user?.id ?? "unauthenticated"}`,
      `Build: ${activeSystem ? `${activeSystem.name} · ${activeSystem.voltage}V · ${activeSystem.type}` : "none"}`,
      `Browser: ${navigator.userAgent.slice(0, 80)}`,
      `Screen: ${window.innerWidth}x${window.innerHeight}`,
      ``,
      `=== PAGE HEALTH: ${health.toUpperCase()} ===`,
      `Errors: ${errorCount} | Warnings: ${warnCount}`,
      `Auth: ${pageStatus?.authOk ? "OK" : "not authenticated"}`,
      `Active build: ${pageStatus?.buildLoaded ? "loaded" : "none"}`,
      ``,
    ];

    if (modalStack.length > 0) {
      lines.push(`=== OPEN MODALS ===`);
      modalStack.forEach((m) => lines.push(`  • ${m}`));
      lines.push(``);
    }

    if (recentActions.length > 0) {
      lines.push(`=== RECENT ACTIONS (last ${recentActions.length}) ===`);
      recentActions.slice(0, 10).forEach((a) => lines.push(`  • ${a}`));
      lines.push(``);
    }

    const relevantEntries = entries.filter((e) => ["error", "warn", "edge_fn", "query"].includes(e.level)).slice(0, 20);
    if (relevantEntries.length > 0) {
      lines.push(`=== LOGS (errors, warnings, queries, edge fns) ===`);
      relevantEntries.forEach((e) => {
        const cfg = LEVEL_CONFIG[e.level];
        lines.push(`[${formatTs(e.ts)}] ${cfg.label.padEnd(6)} ${e.source.padEnd(20)} ${e.message}${e.durationMs !== undefined ? ` (${e.durationMs}ms)` : ""}${e.rowCount !== undefined ? ` [${e.rowCount} rows]` : ""}`);
      });
    }

    lines.push(`=== END ===`);

    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {
      // Fallback: select a textarea
      const ta = document.createElement("textarea");
      ta.value = lines.join("\n");
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  // ── Report Bug ────────────────────────────────────────────────────────────
  const handleReportBug = async () => {
    setReporting(true);
    try {
      const errorEntries = entries.filter((e) => e.level === "error").slice(0, 10);
      const description = [
        `Auto-generated debug report`,
        ``,
        `Page: ${pageStatus?.path ?? window.location.pathname}`,
        `Version: v${APP_VERSION}`,
        `Time: ${new Date().toISOString()}`,
        ``,
        `Errors (${errorEntries.length}):`,
        ...errorEntries.map((e) => `  [${formatTs(e.ts)}] ${e.source}: ${e.message}`),
        ``,
        `Open modals: ${modalStack.join(", ") || "none"}`,
        `Recent actions: ${recentActions.slice(0, 5).join(" → ") || "none"}`,
      ].join("\n");

      await supabase.from("bug_reports").insert({
        filed_by: user?.id ?? null,
        filed_by_email: user?.email ?? null,
        filed_by_name: profile?.display_name ?? null,
        page_url: window.location.href,
        page_path: window.location.pathname,
        title: `[Debug Report] ${pageStatus?.path ?? window.location.pathname} — ${errorCount} error${errorCount !== 1 ? "s" : ""}`,
        description,
        priority: errorCount > 0 ? "high" : "medium",
        status: "open",
        browser_info: navigator.userAgent.slice(0, 200),
        screen_size: `${window.innerWidth}x${window.innerHeight}`,
        tester_role: profile?.role ?? "unknown",
      });
      setReported(true);
    } catch {
      // Fallback to feedback table
      try {
        await supabase.from("feedback").insert({
          type: "bug",
          message: `[DEBUG REPORT] Page: ${pageStatus?.path} | Errors: ${errorCount} | ${entries.filter((e) => e.level === "error").slice(0, 3).map((e) => e.message).join("; ")}`,
          page: window.location.pathname,
        });
        setReported(true);
      } catch { /* silent */ }
    } finally {
      setReporting(false);
    }
  };

  // ── Health check items ────────────────────────────────────────────────────
  const healthItems = [
    {
      label: "Page rendered",
      ok: pageStatus?.renderOk ?? false,
      detail: pageStatus?.path ?? window.location.pathname,
    },
    {
      label: "Auth state",
      ok: pageStatus?.authOk !== false,
      detail: pageStatus?.authOk ? `User: ${user?.email ?? user?.id?.slice(0, 8) ?? "unknown"}` : "Not authenticated",
      neutral: pageStatus?.authOk === null,
    },
    {
      label: "Active build",
      ok: pageStatus?.buildLoaded !== false,
      detail: activeSystem ? `${activeSystem.name} · ${activeSystem.voltage}V` : "No build loaded",
      neutral: pageStatus?.buildLoaded === null,
    },
    {
      label: "Console errors",
      ok: errorCount === 0,
      detail: errorCount === 0 ? "None" : `${errorCount} error${errorCount !== 1 ? "s" : ""} captured`,
    },
    {
      label: "Console warnings",
      ok: warnCount === 0,
      detail: warnCount === 0 ? "None" : `${warnCount} warning${warnCount !== 1 ? "s" : ""} captured`,
      neutral: warnCount === 0,
    },
    {
      label: "Open modals",
      ok: true,
      detail: modalStack.length > 0 ? modalStack.join(", ") : "None",
      neutral: true,
    },
  ];

  // ── Query summary ─────────────────────────────────────────────────────────
  const queryEntries = entries.filter((e) => e.level === "query" || (e.level === "error" && e.source.startsWith("supabase:")));
  const edgeFnEntries = entries.filter((e) => e.level === "edge_fn" || (e.level === "error" && e.source.startsWith("edge:")));

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: "color-mix(in srgb, #000 70%, transparent)", backdropFilter: "blur(4px)" }}
      onClick={closePanel}
    >
      <div
        ref={panelRef}
        className="w-full sm:w-[680px] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden"
        style={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: "#0d1117" }}>
          {/* Health indicator */}
          <div
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg flex-shrink-0"
            style={{ background: healthCfg.bg, border: `1px solid ${healthCfg.color}30` }}
          >
            <i className={`${healthCfg.icon} text-xs ${health === "unknown" ? "animate-spin" : ""}`} style={{ color: healthCfg.color }} />
            <span className="text-[10px] font-bold" style={{ color: healthCfg.color }}>{healthCfg.label}</span>
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold font-mono" style={{ color: "rgba(255,255,255,0.7)" }}>
              {pageStatus?.path ?? window.location.pathname}
            </p>
            <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>
              v{APP_VERSION} · {entries.length} log{entries.length !== 1 ? "s" : ""} · {errorCount > 0 ? `${errorCount} error${errorCount !== 1 ? "s" : ""}` : "no errors"}
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Copy for AI */}
            <button
              onClick={handleCopyForAI}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
              style={copied
                ? { background: "color-mix(in srgb, var(--color-success) 15%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 30%, transparent)" }
                : { background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }
              }
            >
              <i className={`${copied ? "ri-checkbox-circle-line" : "ri-clipboard-line"} text-[10px]`} />
              {copied ? "Copied!" : "Copy for AI"}
            </button>

            {/* Report Bug */}
            {reported ? (
              <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                <i className="ri-checkbox-circle-line text-[10px]" />
                Reported
              </div>
            ) : (
              <button
                onClick={handleReportBug}
                disabled={reporting}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap disabled:opacity-50"
                style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}
              >
                {reporting ? (
                  <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] border-t-[var(--color-danger)] rounded-full animate-spin" />
                ) : (
                  <i className="ri-bug-line text-[10px]" />
                )}
                {reporting ? "Sending..." : "Report Bug"}
              </button>
            )}

            {/* Clear */}
            <button
              onClick={clearLogs}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all"
              style={{ color: "rgba(255,255,255,0.3)" }}
              title="Clear logs"
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.6)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.3)"; }}
            >
              <i className="ri-delete-bin-line text-xs" />
            </button>

            {/* Close */}
            <button
              onClick={closePanel}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all"
              style={{ color: "rgba(255,255,255,0.3)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.6)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.3)"; }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-0 px-4 flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          {([
            { id: "health", label: "Health", icon: "ri-heart-pulse-line" },
            { id: "logs",   label: `Logs (${entries.length})`, icon: "ri-terminal-line" },
            { id: "actions", label: `Actions (${recentActions.length})`, icon: "ri-cursor-line" },
            { id: "perf",   label: "Perf", icon: "ri-speed-line" },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-1.5 px-3 py-2.5 text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
              style={activeTab === tab.id
                ? { color: "rgba(255,255,255,0.8)", borderBottom: "2px solid rgba(255,255,255,0.4)" }
                : { color: "rgba(255,255,255,0.3)", borderBottom: "2px solid transparent" }
              }
            >
              <i className={`${tab.icon} text-[10px]`} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {/* ── Health Tab ── */}
          {activeTab === "health" && (
            <div className="p-4 flex flex-col gap-3">
              {/* Page health items */}
              <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                {healthItems.map((item, i) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 px-3 py-2.5"
                    style={{ borderBottom: i < healthItems.length - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                  >
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      {item.neutral ? (
                        <i className="ri-subtract-line text-[10px]" style={{ color: "rgba(255,255,255,0.25)" }} />
                      ) : item.ok ? (
                        <i className="ri-checkbox-circle-fill text-[10px]" style={{ color: "var(--color-success)" }} />
                      ) : (
                        <i className="ri-error-warning-fill text-[10px]" style={{ color: "var(--color-danger)" }} />
                      )}
                    </div>
                    <span className="text-[10px] font-semibold flex-shrink-0" style={{ color: "rgba(255,255,255,0.5)", minWidth: "110px" }}>{item.label}</span>
                    <span className="text-[10px] font-mono" style={{ color: item.ok || item.neutral ? "rgba(255,255,255,0.35)" : "var(--color-danger)" }}>{item.detail}</span>
                  </div>
                ))}
              </div>

              {/* Supabase queries summary */}
              {queryEntries.length > 0 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>Supabase Queries</p>
                  <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                    {queryEntries.slice(0, 8).map((e, i) => (
                      <div
                        key={e.id}
                        className="flex items-center gap-3 px-3 py-2"
                        style={{ borderBottom: i < Math.min(queryEntries.length, 8) - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                      >
                        <i className={`${e.level === "error" ? "ri-error-warning-fill" : "ri-checkbox-circle-fill"} text-[9px] flex-shrink-0`}
                          style={{ color: e.level === "error" ? "var(--color-danger)" : "var(--color-success)" }} />
                        <span className="text-[9px] font-mono flex-1 truncate" style={{ color: "rgba(255,255,255,0.5)" }}>
                          {e.source.replace("supabase:", "")}
                        </span>
                        <span className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>{e.message}</span>
                        {e.durationMs !== undefined && (
                          <span className="text-[8px] font-mono flex-shrink-0" style={{ color: "rgba(255,255,255,0.2)" }}>{e.durationMs}ms</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Edge function calls summary */}
              {edgeFnEntries.length > 0 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>Edge Functions</p>
                  <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                    {edgeFnEntries.slice(0, 6).map((e, i) => (
                      <div
                        key={e.id}
                        className="flex items-center gap-3 px-3 py-2"
                        style={{ borderBottom: i < Math.min(edgeFnEntries.length, 6) - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                      >
                        <i className={`${e.level === "error" ? "ri-error-warning-fill" : "ri-flashlight-fill"} text-[9px] flex-shrink-0`}
                          style={{ color: e.level === "error" ? "var(--color-danger)" : "var(--color-connect)" }} />
                        <span className="text-[9px] font-mono flex-1 truncate" style={{ color: "rgba(255,255,255,0.5)" }}>
                          {e.source.replace("edge:", "")}
                        </span>
                        <span className="text-[9px] font-mono truncate max-w-[160px]" style={{ color: e.level === "error" ? "var(--color-danger)" : "rgba(255,255,255,0.3)" }}>
                          {e.message}
                        </span>
                        {e.durationMs !== undefined && (
                          <span className="text-[8px] font-mono flex-shrink-0" style={{ color: "rgba(255,255,255,0.2)" }}>{e.durationMs}ms</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Hint */}
              <p className="text-[9px] text-center" style={{ color: "rgba(255,255,255,0.15)" }}>
                Ctrl+Shift+D to toggle · Tap version 5× on mobile · Only visible to you
              </p>
            </div>
          )}

          {/* ── Logs Tab ── */}
          {activeTab === "logs" && (
            <div className="flex flex-col">
              {/* Filter bar */}
              <div className="flex items-center gap-1 px-3 py-2 overflow-x-auto flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                {([
                  { id: "all",     label: `All (${entries.length})` },
                  { id: "error",   label: `Errors (${errorCount})` },
                  { id: "warn",    label: `Warns (${warnCount})` },
                  { id: "query",   label: "Queries" },
                  { id: "edge_fn", label: "Edge Fns" },
                  { id: "modal",   label: "Modals" },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilter(f.id)}
                    className="px-2 py-1 rounded-md text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={filter === f.id
                      ? { background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.8)" }
                      : { color: "rgba(255,255,255,0.3)" }
                    }
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Log entries */}
              {filteredEntries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <i className="ri-checkbox-circle-line text-2xl mb-2" style={{ color: "rgba(255,255,255,0.1)" }} />
                  <p className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>No {filter === "all" ? "" : filter} logs yet</p>
                </div>
              ) : (
                <div className="flex flex-col">
                  {filteredEntries.map((entry) => (
                    <EntryRow key={entry.id} entry={entry} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Actions Tab ── */}
          {activeTab === "actions" && (
            <div className="p-4 flex flex-col gap-3">
              {/* Modal stack */}
              <div>
                <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>Currently Open Modals</p>
                {modalStack.length === 0 ? (
                  <p className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.2)" }}>None</p>
                ) : (
                  <div className="flex flex-col gap-1">
                    {modalStack.map((m) => (
                      <div key={m} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "rgba(217,119,6,0.08)", border: "1px solid rgba(217,119,6,0.15)" }}>
                        <i className="ri-layout-fill text-[10px]" style={{ color: "#d97706" }} />
                        <span className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.6)" }}>{m}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent actions */}
              <div>
                <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>Recent User Actions (last {recentActions.length})</p>
                {recentActions.length === 0 ? (
                  <p className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.2)" }}>No actions recorded yet</p>
                ) : (
                  <div className="flex flex-col gap-1">
                    {recentActions.map((action, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: "rgba(255,255,255,0.03)" }}>
                        <span className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.2)", minWidth: "16px" }}>{i + 1}.</span>
                        <span className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.5)" }}>{action}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* System context */}
              <div>
                <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>System Context</p>
                <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                  {[
                    { label: "User ID", value: user?.id?.slice(0, 16) ?? "not authenticated" },
                    { label: "Email", value: user?.email ?? "—" },
                    { label: "Role", value: profile?.role ?? "—" },
                    { label: "Build", value: activeSystem ? `${activeSystem.name} · ${activeSystem.voltage}V · ${activeSystem.type}` : "none" },
                    { label: "Version", value: `v${APP_VERSION}` },
                    { label: "Screen", value: `${window.innerWidth}×${window.innerHeight}` },
                    { label: "Path", value: window.location.pathname },
                  ].map((item, i, arr) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-3 px-3 py-2"
                      style={{ borderBottom: i < arr.length - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                    >
                      <span className="text-[9px] font-mono flex-shrink-0" style={{ color: "rgba(255,255,255,0.3)", minWidth: "60px" }}>{item.label}</span>
                      <span className="text-[10px] font-mono truncate" style={{ color: "rgba(255,255,255,0.5)" }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Perf Tab ── */}
          {activeTab === "perf" && (() => {
            const navPerf = getNavPerfData();
            const slowResources = getTopSlowResources();
            const queryEntries2 = entries.filter((e) => e.level === "query" && e.durationMs !== undefined);
            const avgQueryMs = queryEntries2.length > 0
              ? Math.round(queryEntries2.reduce((s, e) => s + (e.durationMs ?? 0), 0) / queryEntries2.length)
              : null;
            const slowestQuery = queryEntries2.length > 0
              ? queryEntries2.reduce((a, b) => (a.durationMs ?? 0) > (b.durationMs ?? 0) ? a : b)
              : null;

            return (
              <div className="p-4 flex flex-col gap-4">
                {/* Page load */}
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>Page Load (Navigation API)</p>
                  {navPerf ? (
                    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                      {[
                        { label: "Full Load", ms: navPerf.fullLoad },
                        { label: "DOM Interactive", ms: navPerf.domInteractive },
                        { label: "TTFB", ms: navPerf.ttfb },
                      ].map((item, i, arr) => (
                        <div
                          key={item.label}
                          className="flex items-center gap-3 px-3 py-2.5"
                          style={{ borderBottom: i < arr.length - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                        >
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: perfColor(item.ms) }} />
                          <span className="text-[10px] font-semibold flex-1" style={{ color: "rgba(255,255,255,0.5)" }}>{item.label}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
                              <div className="h-full rounded-full" style={{ width: `${Math.min(100, (item.ms / 3000) * 100)}%`, background: perfColor(item.ms) }} />
                            </div>
                            <span className="text-[10px] font-black font-mono w-14 text-right" style={{ color: perfColor(item.ms) }}>
                              {item.ms >= 1000 ? `${(item.ms / 1000).toFixed(2)}s` : `${item.ms}ms`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.2)" }}>
                      Not available — navigate directly to this page (not via SPA routing)
                    </p>
                  )}
                </div>

                {/* Supabase query timing from this session */}
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>
                    Supabase Queries This Session ({queryEntries2.length})
                  </p>
                  {queryEntries2.length > 0 ? (
                    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                      {[
                        { label: "Avg query time", ms: avgQueryMs ?? 0 },
                        { label: "Slowest query", ms: slowestQuery?.durationMs ?? 0, sub: slowestQuery?.source.replace("supabase:", "") },
                      ].map((item, i, arr) => (
                        <div
                          key={item.label}
                          className="flex items-center gap-3 px-3 py-2.5"
                          style={{ borderBottom: i < arr.length - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                        >
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: perfColor(item.ms) }} />
                          <div className="flex-1 min-w-0">
                            <span className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.5)" }}>{item.label}</span>
                            {item.sub && <p className="text-[9px] font-mono truncate" style={{ color: "rgba(255,255,255,0.2)" }}>{item.sub}</p>}
                          </div>
                          <span className="text-[10px] font-black font-mono" style={{ color: perfColor(item.ms) }}>
                            {item.ms >= 1000 ? `${(item.ms / 1000).toFixed(2)}s` : `${item.ms}ms`}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.2)" }}>No queries logged yet — interact with the page</p>
                  )}
                </div>

                {/* Slowest resources */}
                {slowResources.length > 0 && (
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>Slowest Resources</p>
                    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
                      {slowResources.map((r, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 px-3 py-2"
                          style={{ borderBottom: i < slowResources.length - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined }}
                        >
                          <span className="text-[9px] font-mono flex-1 truncate" style={{ color: "rgba(255,255,255,0.4)" }}>{r.name}</span>
                          <span className="text-[10px] font-black font-mono" style={{ color: perfColor(r.ms) }}>
                            {r.ms >= 1000 ? `${(r.ms / 1000).toFixed(2)}s` : `${r.ms}ms`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cold start warning */}
                <div className="rounded-xl p-3" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: "rgba(249,115,22,0.7)" }}>Cold Start Note</p>
                  <p className="text-[10px] leading-relaxed" style={{ color: "rgba(255,255,255,0.4)" }}>
                    First Supabase query after idle takes 800ms–2s. This is normal — it&apos;s Supabase waking up, not your code. Subsequent queries are fast.
                  </p>
                </div>

                <p className="text-[9px] text-center" style={{ color: "rgba(255,255,255,0.15)" }}>
                  Full performance analysis → Hub Health → Performance tab
                </p>
              </div>
            );
          })()}

        </div>
      </div>
    </div>
  );
}
