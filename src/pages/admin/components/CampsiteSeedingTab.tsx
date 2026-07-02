import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import {
  SEED_REGIONS,
  type SubRegionStatus,
  type CountryStats,
  type SeedRegion,
} from "./seeding/seedingConfig";
import SmartSyncPanel from "./seeding/SmartSyncPanel";
import SeedAuditLog from "./seeding/SeedAuditLog";
import PhotoGenPanel from "./seeding/PhotoGenPanel";
import CampsiteMatrixPanel from "./CampsiteMatrixPanel";
import { safeParseJson } from "@/lib/safeStorage";

// Duplicate run protection: lock a region for this many ms after a successful run
const LOCK_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

type ActiveTab = "manual" | "smart_sync" | "photos" | "matrix" | "audit";

export default function CampsiteSeedingTab() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("smart_sync");
  const [statuses, setStatuses] = useState<Record<string, SubRegionStatus>>(() => {
    // Persist statuses across page refreshes
    try {
      const saved = localStorage.getItem("campsite_seed_statuses");
      return safeParseJson(saved, {} as Record<string, unknown>);
    } catch { return {}; }
  });
  const [countryStats, setCountryStats] = useState<CountryStats[]>([]);
  const [totalCampsites, setTotalCampsites] = useState(0);
  const [totalWithSolar, setTotalWithSolar] = useState(0);
  const [totalWithPhotos, setTotalWithPhotos] = useState(0);
  const [running, setRunning] = useState(false);
  const [selectedRegions, setSelectedRegions] = useState<Set<string>>(new Set());
  const [runAll, setRunAll] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [expandedErrors, setExpandedErrors] = useState<Set<string>>(new Set());
  const [testingRegion, setTestingRegion] = useState<string | null>(null);
  const [runQueue, setRunQueue] = useState<string[]>([]);
  const [runStartTime, setRunStartTime] = useState<number | null>(null);
  const [currentRegionLabel, setCurrentRegionLabel] = useState<string>("");
  const [countingAll, setCountingAll] = useState(false);
  const [autoSyncRunning, setAutoSyncRunning] = useState(false);
  const [lastAutoSync, setLastAutoSync] = useState<string | null>(null);

  // Persist statuses to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("campsite_seed_statuses", JSON.stringify(statuses));
    } catch { /* ignore */ }
  }, [statuses]);

  const loadStats = useCallback(async () => {
    // Use per-country queries to avoid the 1000-row default limit of a single unfiltered select.
    // Previously, .select() without a filter only returned 1000 rows, making country stats wildly wrong.
    const [totalRes, solarRes, photoRes, lastSyncRes] = await Promise.all([
      supabase.from("campsites").select("*", { count: "exact", head: true }),
      supabase.from("campsites").select("*", { count: "exact", head: true }).not("solar_score", "is", null),
      supabase.from("campsites").select("*", { count: "exact", head: true }).not("photo_url", "is", null),
      supabase.from("seed_audit_log").select("run_at").eq("triggered_by", "cron").order("run_at", { ascending: false }).limit(1),
    ]);

    setTotalCampsites(totalRes.count ?? 0);
    setTotalWithSolar(solarRes.count ?? 0);
    setTotalWithPhotos(photoRes.count ?? 0);

    if (lastSyncRes.data?.[0]) {
      setLastAutoSync(lastSyncRes.data[0].run_at);
    }

    // Per-country breakdown — run in parallel, each filtered by country so no row limit issues
    const countryCodes = SEED_REGIONS.map((r) => r.country);
    const countryResults = await Promise.all(
      countryCodes.map(async (country) => {
        const { data, count } = await supabase
          .from("campsites")
          .select("is_free, solar_score, seeded_at", { count: "exact" })
          .eq("country", country)
          .limit(50000);
        return { country, data: data ?? [], count: count ?? 0 };
      })
    );

    const byCountry: Record<string, CountryStats> = {};
    for (const { country, data, count } of countryResults) {
      const stats: CountryStats = {
        country,
        total: count,
        free: 0,
        paid: 0,
        with_solar: 0,
        last_seeded: null,
      };
      for (const row of data as Array<{
        is_free: boolean | null;
        solar_score: number | null;
        seeded_at: string | null;
      }>) {
        if (row.is_free) stats.free++;
        else stats.paid++;
        if (row.solar_score != null) stats.with_solar++;
        if (row.seeded_at && (!stats.last_seeded || row.seeded_at > stats.last_seeded)) {
          stats.last_seeded = row.seeded_at;
        }
      }
      byCountry[country] = stats;
    }
    setCountryStats(Object.values(byCountry).sort((a, b) => b.total - a.total));
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  const addLog = (msg: string, type: "info" | "success" | "error" | "warn" = "info") => {
    const prefix = type === "success" ? "✓" : type === "error" ? "✗" : type === "warn" ? "⚠" : "·";
    setLog((prev) => [`[${new Date().toLocaleTimeString()}] ${prefix} ${msg}`, ...prev.slice(0, 199)]);
  };

  // Check if a region is locked (duplicate run protection)
  function isLocked(regionId: string): boolean {
    const status = statuses[regionId];
    if (!status?.lockedUntil) return false;
    return new Date(status.lockedUntil) > new Date();
  }

  function lockRegion(regionId: string) {
    const lockedUntil = new Date(Date.now() + LOCK_DURATION_MS).toISOString();
    setStatuses((prev) => ({
      ...prev,
      [regionId]: { ...prev[regionId], lockedUntil, completedAt: new Date().toISOString() },
    }));
  }

  async function countOSMForSubRegion(region: SeedRegion, sub: SeedRegion["subRegions"][0]) {
    const key = sub.id;
    setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], regionId: key, status: "counting" } }));
    addLog(`Counting OSM campsites for ${sub.label}...`);

    try {
      const { data, error } = await supabase.functions.invoke("seed-campsites", {
        body: { bbox: sub.bbox, country: region.country, countMode: true },
      });
      if (error) throw new Error(error.message);

      const result = data as { success?: boolean; osmCount?: number; message?: string; error?: string; errors?: string[] };
      const count = result.osmCount ?? 0;

      setStatuses((prev) => ({
        ...prev,
        [key]: { ...prev[key], regionId: key, status: "idle", osmCount: count, errors: result.errors, message: result.message },
      }));

      if (count > 0) {
        addLog(`${sub.label}: ${count} campsites on OSM`, count >= sub.estimatedTotal * 0.8 ? "success" : "warn");
      } else {
        addLog(`${sub.label}: Count failed — ${result.error ?? result.message ?? "Unknown"}`, "error");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], regionId: key, status: "idle", errors: [msg] } }));
      addLog(`${sub.label}: Count error — ${msg}`, "error");
    }
  }

  async function countAllRegions() {
    if (countingAll) return;
    setCountingAll(true);
    setLog([]);
    addLog("Starting OSM count across all regions...");
    for (const region of SEED_REGIONS) {
      for (const sub of region.subRegions) {
        await countOSMForSubRegion(region, sub);
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    addLog("OSM count complete", "success");
    setCountingAll(false);
  }

  async function runTestMode(region: SeedRegion, sub: SeedRegion["subRegions"][0]) {
    const key = sub.id;
    setTestingRegion(key);
    setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], regionId: key, status: "testing" } }));
    addLog(`TEST: ${sub.label} — seeding 3 campsites to verify pipeline...`);

    try {
      const { data, error } = await supabase.functions.invoke("seed-campsites", {
        body: { bbox: sub.bbox, country: region.country, limit: 3, testMode: true },
      });
      if (error) throw new Error(error.message);

      const result = data as { success?: boolean; inserted?: number; processed?: number; errors?: string[]; message?: string; error?: string };
      const passed = result.success === true && (result.inserted ?? 0) > 0;

      setStatuses((prev) => ({
        ...prev,
        [key]: {
          ...prev[key], regionId: key,
          status: passed ? "done" : "error",
          inserted: result.inserted ?? 0,
          processed: result.processed ?? 0,
          errors: result.errors ?? (result.error ? [result.error] : []),
          message: result.message,
          testPassed: passed,
        },
      }));

      if (passed) addLog(`TEST PASSED: ${sub.label} — pipeline working, ${result.inserted} inserted`, "success");
      else addLog(`TEST FAILED: ${sub.label} — ${result.errors?.[0] ?? result.error ?? "Unknown"}`, "error");

      await loadStats();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], regionId: key, status: "error", errors: [msg], testPassed: false } }));
      addLog(`TEST ERROR: ${sub.label} — ${msg}`, "error");
    } finally {
      setTestingRegion(null);
    }
  }

  async function seedSubRegion(region: SeedRegion, sub: SeedRegion["subRegions"][0]) {
    const key = sub.id;
    setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], regionId: key, status: "running" } }));
    addLog(`Starting ${sub.label} (limit: ${sub.limit})...`);

    try {
      const { data, error } = await supabase.functions.invoke("seed-campsites", {
        body: {
          bbox: sub.bbox, country: region.country,
          regionId: sub.id, regionLabel: sub.label,
          limit: sub.limit, testMode: false,
        },
      });
      if (error) throw new Error(error.message);

      const result = data as {
        success?: boolean; inserted?: number; updated?: number; processed?: number; skipped?: number;
        solarFallbacks?: number; errors?: string[]; message?: string; error?: string;
      };

      if (!result.success && result.error) throw new Error(result.error);

      const hasErrors = (result.errors?.length ?? 0) > 0;
      const newStatus: SubRegionStatus = {
        regionId: key,
        status: hasErrors && (result.inserted ?? 0) === 0 && (result.updated ?? 0) === 0 ? "error" : "done",
        inserted: result.inserted ?? 0,
        updated: result.updated ?? 0,
        processed: result.processed ?? 0,
        skipped: result.skipped ?? 0,
        solarFallbacks: result.solarFallbacks ?? 0,
        errors: result.errors,
        message: result.message,
      };

      setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], ...newStatus } }));

      if (newStatus.status === "done") {
        lockRegion(key);
        addLog(`${sub.label}: +${result.inserted ?? 0} new + ${result.updated ?? 0} updated / ${result.processed ?? 0} from OSM`, "success");
      } else {
        addLog(`${sub.label}: ${result.inserted ?? 0} inserted — ${result.errors!.length} error(s)`, "warn");
      }

      await loadStats();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatuses((prev) => ({ ...prev, [key]: { ...prev[key], regionId: key, status: "error", errors: [msg] } }));
      addLog(`${sub.label}: FAILED — ${msg}`, "error");
    }
  }

  async function handleRunSelected() {
    if (running) return;
    setRunning(true);
    setLog([]);

    const toRun: Array<{ region: SeedRegion; sub: SeedRegion["subRegions"][0] }> = [];
    for (const region of SEED_REGIONS) {
      for (const sub of region.subRegions) {
        if ((runAll || selectedRegions.has(sub.id)) && !isLocked(sub.id)) {
          toRun.push({ region, sub });
        }
      }
    }

    if (!toRun.length) {
      addLog("No regions to run — all selected regions are locked (ran recently)", "warn");
      setRunning(false);
      return;
    }

    setRunQueue(toRun.map((r) => r.sub.id));
    setRunStartTime(Date.now());
    addLog(`Starting seeding run: ${toRun.length} sub-region(s)`);

    for (const { region, sub } of toRun) {
      setCurrentRegionLabel(sub.label);
      await seedSubRegion(region, sub);
      await new Promise((r) => setTimeout(r, 500));
    }

    setCurrentRegionLabel("");
    addLog(`Run complete.`, "success");
    setRunning(false);
    setRunQueue([]);
    setRunStartTime(null);
  }

  async function triggerAutoSync() {
    if (autoSyncRunning) return;
    setAutoSyncRunning(true);
    addLog("Triggering full auto-sync...");
    try {
      const { data, error } = await supabase.functions.invoke("campsite-auto-sync", {
        body: { triggeredBy: "manual" },
      });
      if (error) throw new Error(error.message);
      const result = data as { totalInserted?: number; totalStaleFlagged?: number; regionsProcessed?: number };
      addLog(`Auto-sync complete: +${result.totalInserted ?? 0} inserted, ${result.totalStaleFlagged ?? 0} stale flagged across ${result.regionsProcessed ?? 0} regions`, "success");
      await loadStats();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addLog(`Auto-sync failed: ${msg}`, "error");
    } finally {
      setAutoSyncRunning(false);
    }
  }

  function toggleRegion(id: string) {
    setSelectedRegions((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllInGroup(region: SeedRegion) {
    const allSelected = region.subRegions.every((s) => selectedRegions.has(s.id));
    setSelectedRegions((prev) => {
      const next = new Set(prev);
      if (allSelected) region.subRegions.forEach((s) => next.delete(s.id));
      else region.subRegions.forEach((s) => next.add(s.id));
      return next;
    });
  }

  function toggleErrorExpand(id: string) {
    setExpandedErrors((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function clearAllStatuses() {
    setStatuses({});
    setLog([]);
    addLog("All statuses cleared — will recount from DB", "info");
    await loadStats();
  }

  async function resetStaleFlags() {
    addLog("Resetting stale flags for all campsites...", "info");
    const { error } = await supabase
      .from("campsites")
      .update({ stale_flagged: false, stale_checked_at: new Date().toISOString() })
      .eq("stale_flagged", true);
    if (error) {
      addLog(`Stale reset failed: ${error.message}`, "error");
    } else {
      addLog("Stale flags reset — all campsites marked fresh", "success");
      await loadStats();
    }
  }

  const totalSelected = runAll ? SEED_REGIONS.reduce((a, r) => a + r.subRegions.length, 0) : selectedRegions.size;
  const doneCount = Object.values(statuses).filter((s) => s.status === "done").length;
  const errorCount = Object.values(statuses).filter((s) => s.status === "error").length;
  const runningCount = Object.values(statuses).filter((s) => s.status === "running").length;
  const totalInsertedThisRun = Object.values(statuses).reduce((sum, s) => sum + (s.inserted ?? 0), 0);
  const totalUpdatedThisRun = Object.values(statuses).reduce((sum, s) => sum + (s.updated ?? 0), 0);
  const grandEstimatedTotal = SEED_REGIONS.reduce((sum, r) => sum + r.estimatedTotal, 0);
  const grandProgress = grandEstimatedTotal > 0 ? Math.round((totalCampsites / grandEstimatedTotal) * 100) : 0;

  const tabs: { id: ActiveTab; label: string; icon: string }[] = [
    { id: "smart_sync", label: "Smart Sync", icon: "ri-refresh-line" },
    { id: "manual", label: "Manual Seed", icon: "ri-play-fill" },
    { id: "photos", label: "Photo Gen", icon: "ri-sparkling-line" },
    { id: "matrix", label: "Matrix", icon: "ri-grid-line" },
    { id: "audit", label: "Audit Log", icon: "ri-history-line" },
  ];

  return (
    <div className="flex flex-col gap-6">

      {/* ── Database Health ──────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Database Health</p>
          <button
            onClick={loadStats}
            className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "color-mix(in srgb, var(--color-info) 15%, transparent)", color: "var(--color-info)" }}
          >
            <i className="ri-refresh-line" />
            Refresh Counts
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: "Total Campsites", value: totalCampsites.toLocaleString(),
              sub: totalCampsites === 0 ? "None seeded yet" : totalCampsites < 1000 ? "Getting there" : "Good coverage",
              color: totalCampsites === 0 ? "var(--color-danger)" : totalCampsites < 1000 ? "var(--color-warning)" : "var(--color-success)",
              icon: "ri-tent-line",
            },
            {
              label: "With Solar Data",
              value: totalCampsites > 0 ? `${Math.round((totalWithSolar / totalCampsites) * 100)}%` : "0%",
              sub: `${totalWithSolar.toLocaleString()} of ${totalCampsites.toLocaleString()}`,
              color: totalWithSolar === totalCampsites && totalCampsites > 0 ? "var(--color-success)" : "var(--color-warning)",
              icon: "ri-sun-line",
            },
            {
              label: "With Photos",
              value: totalCampsites > 0 ? `${Math.round((totalWithPhotos / totalCampsites) * 100)}%` : "0%",
              sub: `${totalWithPhotos.toLocaleString()} of ${totalCampsites.toLocaleString()}`,
              color: totalWithPhotos > 0 ? "var(--color-success)" : "var(--color-ink-faint)",
              icon: "ri-image-line",
            },
            {
              label: "This Run",
              value: totalInsertedThisRun > 0 ? `+${totalInsertedThisRun.toLocaleString()}` : doneCount > 0 ? `${doneCount} done` : "—",
              sub: errorCount > 0 ? `${errorCount} error(s)` : runningCount > 0 ? `${runningCount} running` : "Ready",
              color: errorCount > 0 ? "var(--color-danger)" : runningCount > 0 ? "var(--color-warning)" : "var(--color-success)",
              icon: "ri-database-2-line",
            },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col gap-1.5 p-4 rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</span>
              </div>
              <span className="text-2xl font-black" style={{ color: stat.color }}>{stat.value}</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{stat.sub}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Global Progress + Country Bars ──────────────────────────────── */}
      <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Global Progress</p>
            <p className="text-sm mt-0.5" style={{ color: "#7a8a7c" }}>
              {totalCampsites.toLocaleString()} of ~{grandEstimatedTotal.toLocaleString()} estimated
            </p>
          </div>
          <div className="flex items-center gap-3">
            {lastAutoSync && (
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-time-line mr-1" />
                Last auto-sync: {new Date(lastAutoSync).toLocaleDateString("en", { day: "numeric", month: "short" })}
              </span>
            )}
            <span className="text-2xl font-black" style={{ color: grandProgress >= 80 ? "var(--color-success)" : grandProgress >= 50 ? "var(--color-warning)" : "var(--color-danger)" }}>
              {grandProgress}%
            </span>
          </div>
        </div>
        <div className="w-full h-2.5 rounded-full overflow-hidden mb-4" style={{ background: "var(--color-surface-muted)" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${Math.min(100, grandProgress)}%`,
              background: grandProgress >= 80 ? "var(--color-success)" : grandProgress >= 50 ? "var(--color-warning)" : "var(--color-danger)",
            }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {SEED_REGIONS.map((region) => {
            const dbStat = countryStats.find((c) => c.country === region.country);
            const seeded = dbStat?.total ?? 0;
            const pct = region.estimatedTotal > 0 ? Math.round((seeded / region.estimatedTotal) * 100) : 0;
            const isDone = pct >= 90;
            const isStarted = seeded > 0;
            return (
              <div key={region.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{region.label}</span>
                  <span className="text-[10px] font-bold" style={{ color: isDone ? "var(--color-success)" : isStarted ? "var(--color-warning)" : "var(--color-ink-faint)" }}>
                    {isDone ? "✓" : `${pct}%`}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="h-full rounded-full transition-all" style={{
                    width: `${Math.min(100, pct)}%`,
                    background: isDone ? "var(--color-success)" : isStarted ? "var(--color-warning)" : "var(--color-border)",
                  }} />
                </div>
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {seeded.toLocaleString()} / ~{region.estimatedTotal.toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Per-Country Table ────────────────────────────────────────────── */}
      {countryStats.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>By Country</p>
          <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: "var(--color-surface-muted)", borderBottom: "1px solid var(--color-border)" }}>
                  {["Country", "In DB", "Estimated", "Progress", "Free", "Paid", "Solar %", "Last Seeded"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-black uppercase tracking-wider text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {countryStats.map((row, i) => {
                  const region = SEED_REGIONS.find((r) => r.country === row.country);
                  const estimated = region?.estimatedTotal ?? 0;
                  const progress = estimated > 0 ? Math.round((row.total / estimated) * 100) : 0;
                  return (
                    <tr key={row.country} style={{ borderTop: i > 0 ? `1px solid var(--color-border)` : undefined }}>
                      <td className="px-4 py-2.5 font-bold" style={{ color: "var(--color-ink)" }}>{row.country}</td>
                      <td className="px-4 py-2.5 font-black" style={{ color: "var(--color-ink)" }}>{row.total.toLocaleString()}</td>
                      <td className="px-4 py-2.5" style={{ color: "var(--color-ink-faint)" }}>~{estimated.toLocaleString()}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1.5 rounded-full" style={{ background: "var(--color-surface-muted)" }}>
                            <div className="h-full rounded-full" style={{
                              width: `${Math.min(100, progress)}%`,
                              background: progress >= 90 ? "var(--color-success)" : progress >= 50 ? "var(--color-warning)" : "var(--color-danger)",
                            }} />
                          </div>
                          <span className="text-[10px] font-bold" style={{ color: progress >= 90 ? "var(--color-success)" : "var(--color-ink-faint)" }}>{progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5" style={{ color: "var(--color-success)" }}>{row.free.toLocaleString()}</td>
                      <td className="px-4 py-2.5" style={{ color: "var(--color-warning)" }}>{row.paid.toLocaleString()}</td>
                      <td className="px-4 py-2.5" style={{ color: "#7a8a7c" }}>
                        {row.total > 0 ? Math.round((row.with_solar / row.total) * 100) : 0}%
                      </td>
                      <td className="px-4 py-2.5" style={{ color: "var(--color-ink-faint)" }}>
                        {row.last_seeded
                          ? new Date(row.last_seeded).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })
                          : <span style={{ color: "var(--color-danger)" }}>Never</span>
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab Navigation ───────────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition-all flex-1 justify-center whitespace-nowrap"
            style={activeTab === tab.id
              ? { background: "var(--color-card)", color: "var(--color-ink)" }
              : { background: "transparent", color: "#7a8a7c" }
            }
          >
            <i className={tab.icon} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Smart Sync Tab ───────────────────────────────────────────────── */}
      {activeTab === "smart_sync" && (
        <div className="flex flex-col gap-4">
          {/* Auto-sync status */}
          <div className="flex items-center justify-between p-4 rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#dcfce7" }}>
                <i className="ri-timer-line text-sm" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Auto-Sync Schedule</p>
                <p className="text-xs" style={{ color: "#7a8a7c" }}>
                  Runs automatically every 3 days at 2am UTC · Seeds only new campsites, flags stale ones
                </p>
              </div>
            </div>
            <button
              onClick={triggerAutoSync}
              disabled={autoSyncRunning}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", color: "var(--color-success)" }}
            >
              {autoSyncRunning
                ? <><i className="ri-loader-4-line animate-spin" />Running...</>
                : <><i className="ri-play-fill" />Run Now</>
              }
            </button>
          </div>

          <SmartSyncPanel
        onComplete={loadStats}
        onRegionResult={(regionId, status) => {
          setStatuses((prev) => ({
            ...prev,
            [regionId]: { ...prev[regionId], ...status },
          }));
        }}
      />
        </div>
      )}

      {/* ── Manual Seed Tab ──────────────────────────────────────────────── */}
      {activeTab === "manual" && (
        <div className="flex flex-col gap-4">
          {/* Controls */}
          <div className="flex items-center gap-3 p-4 rounded-2xl border flex-wrap" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <button
              onClick={() => setRunAll(!runAll)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer transition-all whitespace-nowrap"
              style={runAll
                ? { background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", color: "var(--color-warning)" }
                : { background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "#7a8a7c" }
              }
            >
              <i className="ri-global-line" />
              {runAll ? "All regions selected" : "Select all regions"}
            </button>

            <button
              onClick={countAllRegions}
              disabled={countingAll}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer transition-all whitespace-nowrap disabled:opacity-50"
              style={{ background: "color-mix(in srgb, var(--color-info) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-info) 30%, transparent)", color: "var(--color-info)" }}
            >
              <i className={countingAll ? "ri-loader-4-line animate-spin" : "ri-numbers-line"} />
              {countingAll ? "Counting..." : "Count OSM Campsites"}
            </button>

            <div className="flex-1 text-sm" style={{ color: "#7a8a7c" }}>
              {totalSelected > 0
                ? `${totalSelected} sub-region${totalSelected !== 1 ? "s" : ""} selected`
                : "Select regions below to seed"
              }
            </div>

            <button
              onClick={handleRunSelected}
              disabled={running || totalSelected === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              {running
                ? <><i className="ri-loader-4-line animate-spin" />Seeding...</>
                : <><i className="ri-play-fill" />Run Seeding</>
              }
            </button>
          </div>

          {/* Progress bar during run */}
          {running && runQueue.length > 0 && (() => {
            const completedIds = runQueue.filter((id) => statuses[id]?.status === "done" || statuses[id]?.status === "error");
            const doneInRun = completedIds.length;
            const totalInRun = runQueue.length;
            const pct = Math.round((doneInRun / totalInRun) * 100);
            const insertedSoFar = runQueue.reduce((sum, id) => sum + (statuses[id]?.inserted ?? 0), 0);
            const errorsSoFar = runQueue.filter((id) => statuses[id]?.status === "error").length;
            let etaStr = "";
            if (runStartTime && doneInRun > 0) {
              const elapsed = (Date.now() - runStartTime) / 1000;
              const remaining = ((elapsed / doneInRun) * (totalInRun - doneInRun));
              etaStr = remaining < 60 ? `~${Math.round(remaining)}s left` : `~${Math.round(remaining / 60)}m left`;
            }
            return (
              <div className="rounded-2xl border p-4 flex flex-col gap-3" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-warning)" }} />
                    <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Seeding in progress</span>
                    {currentRegionLabel && (
                      <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                        {currentRegionLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {etaStr && <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{etaStr}</span>}
                    <span className="text-sm font-black" style={{ color: "var(--color-warning)" }}>{pct}%</span>
                  </div>
                </div>
                <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{
                    width: `${pct}%`,
                    background: errorsSoFar > 0 ? "var(--color-danger)" : "var(--color-warning)",
                  }} />
                </div>
                <div className="flex items-center gap-4 text-xs" style={{ color: "#7a8a7c" }}>
                  <span><span className="font-bold" style={{ color: "var(--color-ink)" }}>{doneInRun}</span> / {totalInRun} regions</span>
                  <span><span className="font-bold" style={{ color: "var(--color-success)" }}>+{insertedSoFar.toLocaleString()}</span> inserted</span>
                  {errorsSoFar > 0 && <span><span className="font-bold" style={{ color: "var(--color-danger)" }}>{errorsSoFar}</span> failed</span>}
                </div>
              </div>
            );
          })()}

          {/* Region selector grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {SEED_REGIONS.map((region) => {
              const allSelected = region.subRegions.every((s) => selectedRegions.has(s.id));
              const regionCountry = countryStats.find((c) => c.country === region.country);
              const regionSeeded = regionCountry?.total ?? 0;
              const regionProgress = region.estimatedTotal > 0 ? Math.round((regionSeeded / region.estimatedTotal) * 100) : 0;

              return (
                <div key={region.id} className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                  <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)" }}>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{region.label}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{
                        background: regionProgress >= 90 ? "#dcfce7" : regionProgress >= 50 ? "#fef3c7" : regionSeeded > 0 ? "#fee2e2" : "#f0ece4",
                        color: regionProgress >= 90 ? "var(--color-success)" : regionProgress >= 50 ? "var(--color-warning)" : regionSeeded > 0 ? "var(--color-danger)" : "var(--color-ink-faint)",
                      }}>
                        {regionSeeded.toLocaleString()} / ~{region.estimatedTotal.toLocaleString()}
                      </span>
                      {regionProgress >= 90 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", color: "var(--color-success)" }}>
                          <i className="ri-check-line mr-0.5" />Done
                        </span>
                      )}
                    </div>
                    {!runAll && (
                      <button
                        onClick={() => toggleAllInGroup(region)}
                        className="text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        style={{ color: allSelected ? "var(--color-danger)" : "var(--color-warning)" }}
                      >
                        {allSelected ? "Deselect all" : "Select all"}
                      </button>
                    )}
                  </div>

                  <div className="px-4 py-2 border-b" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                        <div className="h-full rounded-full transition-all" style={{
                          width: `${Math.min(100, regionProgress)}%`,
                          background: regionProgress >= 90 ? "var(--color-success)" : regionProgress >= 50 ? "var(--color-warning)" : "var(--color-danger)",
                        }} />
                      </div>
                      <span className="text-[10px] font-bold" style={{ color: regionProgress >= 90 ? "var(--color-success)" : "var(--color-ink-faint)" }}>{regionProgress}%</span>
                    </div>
                  </div>

                  <div className="p-3 flex flex-col gap-1.5">
                    {region.subRegions.map((sub) => {
                      const status = statuses[sub.id];
                      const isSelected = runAll || selectedRegions.has(sub.id);
                      const hasErrors = (status?.errors?.length ?? 0) > 0;
                      const errorsExpanded = expandedErrors.has(sub.id);
                      const isTesting = testingRegion === sub.id;
                      const locked = isLocked(sub.id);
                      const osmCount = status?.osmCount;

                      return (
                        <div key={sub.id} className="flex flex-col rounded-xl overflow-hidden" style={{
                          border: hasErrors ? "1px solid #fecaca" : locked ? "1px solid #fde68a" : "1px solid transparent",
                        }}>
                          <div
                            className="flex items-center gap-3 px-3 py-2 cursor-pointer transition-all"
                            style={{
                              background: locked ? "#fffbeb" : isSelected ? "rgba(249,115,22,0.06)" : "var(--color-surface-muted)",
                            }}
                            onClick={() => !runAll && !locked && toggleRegion(sub.id)}
                          >
                            <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0" style={{
                              background: locked ? "color-mix(in srgb, var(--color-warning) 40%, transparent)" : isSelected ? "var(--color-warning)" : "var(--color-border)",
                              border: isSelected && !locked ? "none" : "1px solid #d0c8c0",
                            }}>
                              {locked
                                ? <i className="ri-lock-line text-[9px]" style={{ color: "#92400e" }} />
                                : isSelected && <i className="ri-check-line text-[9px] text-white" />
                              }
                            </div>

                            <div className="flex flex-col flex-1 min-w-0">
                              <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{sub.label}</span>
                              {locked && status?.completedAt && (
                                <span className="text-[9px]" style={{ color: "#92400e" }}>
                                  Locked — ran {new Date(status.completedAt).toLocaleDateString("en", { day: "numeric", month: "short" })}
                                  · unlocks in {Math.round((new Date(status.lockedUntil!).getTime() - Date.now()) / 3600000)}h
                                </span>
                              )}
                              {!locked && osmCount != null && (
                                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                                  OSM: ~{osmCount} · limit: {sub.limit}
                                </span>
                              )}
                              {!locked && osmCount == null && (
                                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                                  Est: ~{sub.estimatedTotal} · limit: {sub.limit}
                                </span>
                              )}
                            </div>

                            {status && !locked && (
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                {(status.status === "running" || isTesting || status.status === "counting") && (
                                  <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-warning)" }} />
                                )}
                                {status.status === "testing" && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)" }}>Testing...</span>
                                )}
                                {status.status === "counting" && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-info) 15%, transparent)", color: "var(--color-info)" }}>Counting...</span>
                                )}
                                {status.status === "done" && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                                    +{status.inserted}
                                  </span>
                                )}
                                {status.status === "error" && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); toggleErrorExpand(sub.id); }}
                                    className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full cursor-pointer"
                                    style={{ background: "color-mix(in srgb, var(--color-danger) 15%, transparent)", color: "var(--color-danger)" }}
                                  >
                                    <i className="ri-error-warning-line" />
                                    {status.errors?.length ?? 1} error{(status.errors?.length ?? 1) !== 1 ? "s" : ""}
                                    {errorsExpanded ? <i className="ri-arrow-up-s-line" /> : <i className="ri-arrow-down-s-line" />}
                                  </button>
                                )}
                              </div>
                            )}

                            {!running && !isTesting && !locked && (
                              <div className="flex items-center gap-1 flex-shrink-0">
                                {!status?.status && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); countOSMForSubRegion(region, sub); }}
                                    className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                                    style={{ background: "color-mix(in srgb, var(--color-info) 15%, transparent)", color: "var(--color-info)" }}
                                  >
                                    Count
                                  </button>
                                )}
                                <button
                                  onClick={(e) => { e.stopPropagation(); runTestMode(region, sub); }}
                                  className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                                >
                                  Test (3)
                                </button>
                              </div>
                            )}

                            {locked && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStatuses((prev) => {
                                    const next = { ...prev };
                                    if (next[sub.id]) { delete next[sub.id].lockedUntil; }
                                    return next;
                                  });
                                }}
                                className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0"
                                style={{ background: "#fef3c7", color: "#92400e" }}
                                title="Override lock and allow re-seeding"
                              >
                                Unlock
                              </button>
                            )}
                          </div>

                          {hasErrors && errorsExpanded && (
                            <div className="px-3 py-2 flex flex-col gap-1" style={{ background: "#fff5f5" }}>
                              {status.errors!.map((err, i) => (
                                <p key={i} className="text-[10px] font-mono" style={{ color: "var(--color-danger)" }}>
                                  <i className="ri-arrow-right-s-line mr-1" />{err}
                                </p>
                              ))}
                            </div>
                          )}

                          {status?.testPassed !== undefined && status.status !== "running" && status.status !== "counting" && (
                            <div className="px-3 py-1.5 text-[10px] font-semibold" style={{
                              background: status.testPassed ? "#f0fdf4" : "#fff5f5",
                              color: status.testPassed ? "var(--color-success)" : "var(--color-danger)",
                            }}>
                              {status.testPassed
                                ? "✓ Pipeline verified — safe to run full seed"
                                : "✗ Pipeline failed — check errors before running"
                              }
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Seed log */}
          {log.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "#1c2b1e", borderColor: "#2d4a32" }}>
              <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ borderColor: "#2d4a32" }}>
                <div className="flex items-center gap-2">
                  <i className="ri-terminal-box-line text-xs" style={{ color: "var(--color-success)" }} />
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-success)" }}>Seed Log</span>
                </div>
                <button onClick={() => setLog([])} className="text-[10px] cursor-pointer" style={{ color: "#4a6a4e" }}>Clear</button>
              </div>
              <div className="p-4 max-h-72 overflow-y-auto flex flex-col gap-0.5">
                {log.map((line, i) => (
                  <p key={i} className="text-[11px] font-mono leading-relaxed" style={{
                    color: line.includes("✓") ? "var(--color-success)" : line.includes("✗") ? "var(--color-danger)" : line.includes("⚠") ? "var(--color-warning)" : "var(--color-ink-faint)",
                  }}>
                    {line}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Photo Gen Tab ────────────────────────────────────────────────── */}
      {activeTab === "photos" && <PhotoGenPanel />}

      {/* ── Matrix Tab ───────────────────────────────────────────────────── */}
      {activeTab === "matrix" && <CampsiteMatrixPanel />}

      {/* ── Audit Log Tab ────────────────────────────────────────────────── */}
      {activeTab === "audit" && <SeedAuditLog />}
    </div>
  );
}
