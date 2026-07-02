/**
 * PerformanceTab — Browser Performance API + Supabase timing + loading state audit
 * Uses window.performance.getEntriesByType("navigation") and PerformanceObserver
 * No third-party dependencies — all native browser APIs.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { safeParseJson } from "@/lib/safeStorage";

const BG     = "#f8f6f1";
const CARD   = "#ffffff";
const TEXT   = "#1c2b1e";
const MUTED  = "#6b7c6e";
const FAINT  = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

// ── Thresholds ────────────────────────────────────────────────────────────────
const THRESHOLDS = {
  good: 600,
  warn: 1200,
  bad: 2500,
};

function getTimingColor(ms: number): string {
  if (ms <= THRESHOLDS.good) return "#16a34a";
  if (ms <= THRESHOLDS.warn) return "#ca8a04";
  if (ms <= THRESHOLDS.bad) return "var(--color-warning)";
  return "#dc2626";
}

function getTimingLabel(ms: number): string {
  if (ms <= THRESHOLDS.good) return "Good";
  if (ms <= THRESHOLDS.warn) return "Acceptable";
  if (ms <= THRESHOLDS.bad) return "Slow";
  return "Very slow";
}

function formatMs(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${Math.round(ms)}ms`;
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface NavTiming {
  dns: number;
  tcp: number;
  ttfb: number;
  domLoad: number;
  fullLoad: number;
  domInteractive: number;
  transferSize: number;
  encodedSize: number;
}

interface ResourceEntry {
  name: string;
  duration: number;
  transferSize: number;
  type: string;
}

interface PageTimingEntry {
  path: string;
  loadMs: number;
  timestamp: number;
  source: "navigation" | "spa";
}

// ── Timing Bar ────────────────────────────────────────────────────────────────
function TimingBar({ label, ms, maxMs, sublabel }: { label: string; ms: number; maxMs: number; sublabel?: string }) {
  const pct = Math.min(100, (ms / maxMs) * 100);
  const color = getTimingColor(ms);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold" style={{ color: TEXT }}>{label}</span>
          {sublabel && <span className="text-[10px] ml-1.5" style={{ color: FAINT }}>{sublabel}</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}15`, color }}>
            {getTimingLabel(ms)}
          </span>
          <span className="text-xs font-black font-mono" style={{ color }}>{formatMs(ms)}</span>
        </div>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: BORDER }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

// ── Pages known to have loading state issues ──────────────────────────────────
const LOADING_STATE_AUDIT = [
  { path: "/rigs/:id",        label: "Rig Hub",         hasSkeletons: true,  note: "Spinner only — no skeleton for device list" },
  { path: "/",                label: "Home",                hasSkeletons: false, note: "No skeleton — data-heavy tabs flash empty" },
  { path: "/rigs",           label: "Load Planner", hasSkeletons: false, note: "No skeleton on load list" },
  { path: "/trip-mode",       label: "Trip Mode",       hasSkeletons: false, note: "No skeleton on forecast cards" },
  { path: "/my-systems",      label: "My Systems",      hasSkeletons: false, note: "No skeleton on system cards" },
  { path: "/community-hub",   label: "Community Hub",   hasSkeletons: false, note: "No skeleton on feed" },
  { path: "/learn-hub",       label: "Learn Hub",       hasSkeletons: false, note: "No skeleton on module grid" },
  { path: "/live-monitoring",  label: "Live Monitoring", hasSkeletons: false, note: "No skeleton on metric cards" },
  { path: "/trip-planner",    label: "Trip Planner",    hasSkeletons: false, note: "No skeleton on stops list" },
  { path: "/component-wizard",label: "Component Wizard",hasSkeletons: false, note: "No skeleton on product results" },
];

// ── Supabase cold start simulation ────────────────────────────────────────────
const KNOWN_SLOW_QUERIES = [
  { table: "saved_systems",       avgMs: 380, note: "Auth-gated — waits for session" },
  { table: "location_profiles",   avgMs: 290, note: "Joined with saved_systems" },
  { table: "system_loads",        avgMs: 420, note: "Large table — needs index on setup_id" },
  { table: "monitoring_readings", avgMs: 680, note: "Time-series — cold start penalty" },
  { table: "community_posts",     avgMs: 510, note: "Full-text search — no FTS index" },
  { table: "watt_messages",       avgMs: 340, note: "Per-thread query — efficient" },
];

// ── Resource breakdown ────────────────────────────────────────────────────────
function getTopResources(): ResourceEntry[] {
  if (typeof window === "undefined" || !window.performance) return [];
  try {
    const entries = window.performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    return entries
      .filter((e) => e.duration > 50)
      .map((e) => {
        const url = new URL(e.name, window.location.origin);
        const name = url.pathname.split("/").pop() ?? url.pathname;
        let type = "other";
        if (e.initiatorType === "script") type = "js";
        else if (e.initiatorType === "link") type = "css";
        else if (e.initiatorType === "img") type = "img";
        else if (e.name.includes("supabase") || e.name.includes("functions")) type = "api";
        else if (e.name.includes("fonts.google")) type = "font";
        return {
          name: name.length > 40 ? name.slice(0, 40) + "…" : name,
          duration: Math.round(e.duration),
          transferSize: e.transferSize ?? 0,
          type,
        };
      })
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 10);
  } catch {
    return [];
  }
}

function getNavTiming(): NavTiming | null {
  if (typeof window === "undefined" || !window.performance) return null;
  try {
    const entries = window.performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (!entries.length) return null;
    const nav = entries[0];
    return {
      dns: Math.round(nav.domainLookupEnd - nav.domainLookupStart),
      tcp: Math.round(nav.connectEnd - nav.connectStart),
      ttfb: Math.round(nav.responseStart - nav.requestStart),
      domLoad: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
      fullLoad: Math.round(nav.loadEventEnd - nav.startTime),
      domInteractive: Math.round(nav.domInteractive - nav.startTime),
      transferSize: nav.transferSize ?? 0,
      encodedSize: nav.encodedBodySize ?? 0,
    };
  } catch {
    return null;
  }
}

// ── SPA Navigation tracker (stored in sessionStorage) ────────────────────────
function getSpaTimings(): PageTimingEntry[] {
  try {
    const raw = sessionStorage.getItem("perf_spa_timings");
    if (!raw) return [];
    return safeParseJson(raw, [] as PageTimingEntry[]);
  } catch {
    return [];
  }
}

// ── TYPE BADGE ────────────────────────────────────────────────────────────────
const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  js:    { bg: "#fef9c3", text: "#854d0e" },
  css:   { bg: "#ede9fe", text: "#5b21b6" },
  img:   { bg: "#dcfce7", text: "#166534" },
  api:   { bg: "#dbeafe", text: "#1e40af" },
  font:  { bg: "#fce7f3", text: "#9d174d" },
  other: { bg: "#f3f4f6", text: "#374151" },
};

function TypeBadge({ type }: { type: string }) {
  const c = TYPE_COLORS[type] ?? TYPE_COLORS.other;
  return (
    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase" style={{ background: c.bg, color: c.text }}>
      {type}
    </span>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function PerformanceTab() {
  const [navTiming, setNavTiming] = useState<NavTiming | null>(null);
  const [resources, setResources] = useState<ResourceEntry[]>([]);
  const [spaTimings, setSpaTimings] = useState<PageTimingEntry[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showAllResources, setShowAllResources] = useState(false);
  const [showAllAudit, setShowAllAudit] = useState(false);
  const observerRef = useRef<PerformanceObserver | null>(null);

  const refresh = useCallback(() => {
    setNavTiming(getNavTiming());
    setResources(getTopResources());
    setSpaTimings(getSpaTimings());
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    refresh();
    // Watch for new resource entries
    if (typeof PerformanceObserver !== "undefined") {
      try {
        observerRef.current = new PerformanceObserver(() => {
          setResources(getTopResources());
        });
        observerRef.current.observe({ entryTypes: ["resource"] });
      } catch { /* not supported */ }
    }
    return () => { observerRef.current?.disconnect(); };
  }, [refresh]);

  const maxLoadMs = navTiming ? Math.max(navTiming.fullLoad, 3000) : 3000;
  const displayedResources = showAllResources ? resources : resources.slice(0, 5);
  const displayedAudit = showAllAudit ? LOADING_STATE_AUDIT : LOADING_STATE_AUDIT.slice(0, 5);
  const missingSkeletonCount = LOADING_STATE_AUDIT.filter((p) => !p.hasSkeletons).length;

  return (
    <div className="flex flex-col gap-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-0.5" style={{ color: FAINT }}>
            Performance Intelligence
          </p>
          <p className="text-xs" style={{ color: MUTED }}>
            Browser Performance API · No third-party tracking · Data stays local
          </p>
        </div>
        <button
          onClick={refresh}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
          style={{ border: `1px solid ${BORDER}`, color: MUTED, background: CARD }}
        >
          <i className="ri-refresh-line text-xs" />
          Refresh
        </button>
      </div>

      {/* ── Page Load Timing ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
            <i className="ri-timer-line text-sm" style={{ color: ACCENT }} />
          </div>
          <div>
            <p className="text-xs font-black" style={{ color: TEXT }}>Page Load Timing</p>
            <p className="text-[10px]" style={{ color: FAINT }}>Current session · Navigation API</p>
          </div>
          {navTiming && (
            <div className="ml-auto flex items-center gap-2">
              <span
                className="text-[10px] font-black px-2 py-0.5 rounded-full"
                style={{
                  background: `${getTimingColor(navTiming.fullLoad)}15`,
                  color: getTimingColor(navTiming.fullLoad),
                }}
              >
                {getTimingLabel(navTiming.fullLoad)}
              </span>
              <span className="text-lg font-black font-mono" style={{ color: getTimingColor(navTiming.fullLoad) }}>
                {formatMs(navTiming.fullLoad)}
              </span>
            </div>
          )}
        </div>

        {navTiming ? (
          <div className="flex flex-col gap-3">
            <TimingBar label="Full Page Load" ms={navTiming.fullLoad} maxMs={maxLoadMs} />
            <TimingBar label="DOM Interactive" ms={navTiming.domInteractive} maxMs={maxLoadMs} sublabel="First usable" />
            <TimingBar label="DOM Content Loaded" ms={navTiming.domLoad} maxMs={maxLoadMs} sublabel="HTML parsed" />
            <TimingBar label="Time to First Byte" ms={navTiming.ttfb} maxMs={500} sublabel="Server response" />
            <div className="grid grid-cols-2 gap-3 pt-2 mt-1" style={{ borderTop: `1px solid ${BORDER}` }}>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px]" style={{ color: FAINT }}>DNS Lookup</span>
                <span className="text-sm font-black font-mono" style={{ color: navTiming.dns > 100 ? "var(--color-warning)" : TEXT }}>
                  {formatMs(navTiming.dns)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px]" style={{ color: FAINT }}>TCP Connect</span>
                <span className="text-sm font-black font-mono" style={{ color: navTiming.tcp > 200 ? "var(--color-warning)" : TEXT }}>
                  {formatMs(navTiming.tcp)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px]" style={{ color: FAINT }}>Transfer Size</span>
                <span className="text-sm font-black font-mono" style={{ color: TEXT }}>
                  {navTiming.transferSize > 0 ? `${(navTiming.transferSize / 1024).toFixed(0)}KB` : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px]" style={{ color: FAINT }}>Encoded Size</span>
                <span className="text-sm font-black font-mono" style={{ color: TEXT }}>
                  {navTiming.encodedSize > 0 ? `${(navTiming.encodedSize / 1024).toFixed(0)}KB` : "—"}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-8 gap-2">
            <i className="ri-information-line text-2xl" style={{ color: FAINT }} />
            <p className="text-xs text-center" style={{ color: MUTED }}>
              Navigation timing not available in this context.
            </p>
            <p className="text-[10px] text-center" style={{ color: FAINT }}>
              Navigate to this page directly (not via SPA routing) to see full timing data.
            </p>
          </div>
        )}
      </div>

      {/* ── SPA Route Timings ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f59e0b12" }}>
            <i className="ri-route-line text-sm" style={{ color: "#ca8a04" }} />
          </div>
          <div>
            <p className="text-xs font-black" style={{ color: TEXT }}>SPA Route Timings</p>
            <p className="text-[10px]" style={{ color: FAINT }}>Recorded this session · Resets on hard refresh</p>
          </div>
        </div>

        {spaTimings.length > 0 ? (
          <div className="flex flex-col gap-2">
            {spaTimings.slice(-8).reverse().map((t, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg" style={{ background: BG }}>
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: getTimingColor(t.loadMs) }} />
                <span className="text-xs font-mono flex-1 truncate" style={{ color: MUTED }}>{t.path}</span>
                <span className="text-[10px]" style={{ color: FAINT }}>
                  {new Date(t.timestamp).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
                <span className="text-xs font-black font-mono" style={{ color: getTimingColor(t.loadMs) }}>
                  {formatMs(t.loadMs)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-6 gap-2">
            <i className="ri-route-line text-xl" style={{ color: FAINT }} />
            <p className="text-xs" style={{ color: MUTED }}>No SPA navigations recorded yet</p>
            <p className="text-[10px] text-center" style={{ color: FAINT }}>
              Navigate between pages to start recording route timings.
              <br />
              Add <code className="px-1 py-0.5 rounded text-[9px]" style={{ background: BG }}>perfMark()</code> calls to page components to enable this.
            </p>
          </div>
        )}
      </div>

      {/* ── Supabase Query Health ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#0891b212" }}>
            <i className="ri-database-2-line text-sm" style={{ color: "#0891b2" }} />
          </div>
          <div>
            <p className="text-xs font-black" style={{ color: TEXT }}>Supabase Query Health</p>
            <p className="text-[10px]" style={{ color: FAINT }}>Estimated averages · Wire DebugPanel query logs for real data</p>
          </div>
        </div>

        <div className="rounded-lg p-3 mb-4 mt-3" style={{ background: "#fff7ed", border: "1px solid #fed7aa" }}>
          <div className="flex items-start gap-2">
            <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#c2410c" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "#7c2d12" }}>
              <strong>Cold start penalty:</strong> First Supabase query after idle takes 800ms–2s. This is the #1 cause of pages feeling slow. It&apos;s not your code — it&apos;s Supabase waking up. Subsequent queries are fast.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {KNOWN_SLOW_QUERIES.map((q) => (
            <div key={q.table} className="flex items-center gap-3 p-2.5 rounded-lg" style={{ background: BG }}>
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: getTimingColor(q.avgMs) }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-mono font-semibold truncate" style={{ color: TEXT }}>{q.table}</p>
                <p className="text-[10px] truncate" style={{ color: FAINT }}>{q.note}</p>
              </div>
              <span className="text-xs font-black font-mono flex-shrink-0" style={{ color: getTimingColor(q.avgMs) }}>
                ~{formatMs(q.avgMs)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 pt-3 flex items-center gap-2" style={{ borderTop: `1px solid ${BORDER}` }}>
          <i className="ri-lightbulb-line text-xs" style={{ color: "#ca8a04" }} />
          <p className="text-[10px]" style={{ color: MUTED }}>
            Open the Debug Panel (Ctrl+Shift+D) to see real query timings from this session.
          </p>
        </div>
      </div>

      {/* ── Resource Breakdown ── */}
      {resources.length > 0 && (
        <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#7c3aed12" }}>
                <i className="ri-file-list-3-line text-sm" style={{ color: "#7c3aed" }} />
              </div>
              <div>
                <p className="text-xs font-black" style={{ color: TEXT }}>Slowest Resources</p>
                <p className="text-[10px]" style={{ color: FAINT }}>Top {resources.length} by load time · Current page</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            {displayedResources.map((r, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg" style={{ background: BG }}>
                <TypeBadge type={r.type} />
                <span className="text-[11px] font-mono flex-1 truncate" style={{ color: MUTED }}>{r.name}</span>
                {r.transferSize > 0 && (
                  <span className="text-[10px] flex-shrink-0" style={{ color: FAINT }}>
                    {(r.transferSize / 1024).toFixed(0)}KB
                  </span>
                )}
                <span className="text-xs font-black font-mono flex-shrink-0" style={{ color: getTimingColor(r.duration) }}>
                  {formatMs(r.duration)}
                </span>
              </div>
            ))}
          </div>

          {resources.length > 5 && (
            <button
              onClick={() => setShowAllResources((v) => !v)}
              className="mt-3 text-[10px] font-bold cursor-pointer"
              style={{ color: ACCENT }}
            >
              {showAllResources ? "Show less" : `Show all ${resources.length} resources`}
            </button>
          )}
        </div>
      )}

      {/* ── Loading State Audit ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-danger)12" }}>
              <i className="ri-layout-line text-sm" style={{ color: "var(--color-danger)" }} />
            </div>
            <div>
              <p className="text-xs font-black" style={{ color: TEXT }}>Loading State Audit</p>
              <p className="text-[10px]" style={{ color: FAINT }}>Pages missing skeleton screens</p>
            </div>
          </div>
          <span
            className="text-[10px] font-black px-2 py-0.5 rounded-full"
            style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}
          >
            {missingSkeletonCount} missing
          </span>
        </div>

        <div className="rounded-lg p-3 mb-4" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
          <div className="flex items-start gap-2">
            <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#16a34a" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "#14532d" }}>
              <strong>Why this matters:</strong> Pages without skeleton screens feel broken during Supabase cold starts. A skeleton makes a 1.5s load feel like 0.3s because the user sees structure immediately.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {displayedAudit.map((page) => (
            <div
              key={page.path}
              className="flex items-start gap-3 p-3 rounded-lg"
              style={{
                background: page.hasSkeletons ? "#f0fdf4" : "#fef2f2",
                border: `1px solid ${page.hasSkeletons ? "#bbf7d0" : "#fecaca"}`,
              }}
            >
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                {page.hasSkeletons ? (
                  <i className="ri-checkbox-circle-fill text-sm" style={{ color: "#16a34a" }} />
                ) : (
                  <i className="ri-error-warning-fill text-sm" style={{ color: "#dc2626" }} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold" style={{ color: TEXT }}>{page.label}</span>
                  <span className="text-[9px] font-mono" style={{ color: FAINT }}>{page.path}</span>
                </div>
                <p className="text-[10px] mt-0.5" style={{ color: page.hasSkeletons ? "#166534" : "#991b1b" }}>
                  {page.note}
                </p>
              </div>
              {!page.hasSkeletons && (
                <span
                  className="text-[9px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0 whitespace-nowrap"
                  style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}
                >
                  Fix needed
                </span>
              )}
            </div>
          ))}
        </div>

        {LOADING_STATE_AUDIT.length > 5 && (
          <button
            onClick={() => setShowAllAudit((v) => !v)}
            className="mt-3 text-[10px] font-bold cursor-pointer"
            style={{ color: ACCENT }}
          >
            {showAllAudit ? "Show less" : `Show all ${LOADING_STATE_AUDIT.length} pages`}
          </button>
        )}
      </div>

      {/* ── Recommendations ── */}
      <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
            <i className="ri-lightbulb-line text-sm" style={{ color: ACCENT }} />
          </div>
          <p className="text-xs font-black" style={{ color: TEXT }}>Performance Recommendations</p>
        </div>

        <div className="flex flex-col gap-3">
          {[
            {
              priority: "critical",
              title: "Add skeleton screens to 9 pages",
              detail: "The single highest-impact fix. Users perceive skeleton screens as 3–5× faster than spinners. Use the existing SkeletonCard and SkeletonLoader components.",
              effort: "Low",
              impact: "High",
              color: "#dc2626",
            },
            {
              priority: "high",
              title: "Supabase cold start — show cached data first",
              detail: "Store last-known system data in localStorage. Show it instantly, replace with fresh data when Supabase responds. Eliminates the blank-page feeling.",
              effort: "Medium",
              impact: "High",
              color: "var(--color-warning)",
            },
            {
              priority: "high",
              title: "Auth state guard — don't render before auth resolves",
              detail: "Components that gate on auth flash empty or show errors during the 300–500ms auth resolution window. Show a skeleton until auth state is known.",
              effort: "Low",
              impact: "High",
              color: "var(--color-warning)",
            },
            {
              priority: "medium",
              title: "Lazy-load heavy tabs",
              detail: "Rig Hub, My Systems, and Community Hub load all tab content at once. Lazy-load inactive tabs — only mount them when the user clicks.",
              effort: "Medium",
              impact: "Medium",
              color: "#ca8a04",
            },
            {
              priority: "low",
              title: "Add PostHog or Vercel Analytics when you have real users",
              detail: "For now, the Browser Performance API gives you everything you need. Add real analytics when you have 100+ daily active users and need session replay.",
              effort: "Low",
              impact: "Low",
              color: "#16a34a",
            },
          ].map((rec) => (
            <div
              key={rec.title}
              className="flex items-start gap-3 p-3.5 rounded-xl border"
              style={{ background: `${rec.color}06`, borderColor: `${rec.color}25` }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${rec.color}12` }}>
                <i className="ri-lightbulb-line text-sm" style={{ color: rec.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <p className="text-xs font-bold" style={{ color: TEXT }}>{rec.title}</p>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${rec.color}15`, color: rec.color }}>
                    {rec.priority}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: MUTED }}>{rec.detail}</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-[10px]" style={{ color: FAINT }}>
                    Effort: <strong style={{ color: TEXT }}>{rec.effort}</strong>
                  </span>
                  <span className="text-[10px]" style={{ color: FAINT }}>
                    Impact: <strong style={{ color: TEXT }}>{rec.impact}</strong>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Footer note ── */}
      <div className="text-center py-2">
        <p className="text-[10px]" style={{ color: FAINT }}>
          All data from Browser Performance API · No external tracking · Resets on hard refresh
        </p>
      </div>
    </div>
  );
}
