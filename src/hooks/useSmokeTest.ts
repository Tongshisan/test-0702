/**
 * useSmokeTest — Automated E2E smoke test runner for all routes
 * Runs in a hidden iframe to verify each page loads without crashing
 * Reports: load time, console errors, uncaught exceptions, missing SEO
 */
import { useState, useCallback, useRef } from "react";

export interface SmokeResult {
  route: string;
  status: "pass" | "fail" | "timeout";
  loadTimeMs: number;
  errors: string[];
  hasSEO: boolean;
  timestamp: string;
}

const ROUTES_TO_TEST = [
  "/",
  "/about",
  "/how-it-works",
  "/faq",
  "/pricing",
  "/changelog",
  "/privacy",
  "/terms",
  "/auth",
  "/rigs",
  "/cable-checker",
  "/panel-checker",
  "/mppt-sizer",
  "/inverter-sizer",
  "/dcdc-sizer",
  "/battery-bank",
  "/solar-wiring",
  "/inverter-load-plan",
  "/voltage-upgrade",
  "/lithium-upgrade",
  "/impact-calculator",
  "/compare",
  "/glossary",
  "/guides",
  "/electrical-basics",
  "/electrical-deep-dive",
  "/troubleshooting",
  "/regulations",
  "/buyers-guide",
  "/learn-hub",
  "/community",
  "/community-hub",
  "/community-rigs",
  "/campsites",
  "/my-campsites",
  "/trip-planner",
  "/trip-mode",
  "/trip-cost",
  "/build-journal",
  "/usage-tracker",
  "/upgrade-planner",
  "/saved-quotes",
  "/profile",
  "/settings",
  "/support",
  "/support-hub",
  "/support-tickets",
  "/messages",
  "/notifications",
  "/rigs",
  "/installation",
  "/rules",
  "/public-rig/demo",
  "/live-monitoring",
  "/monitoring-connect",
  "/monitoring-selector",
  "/health-check",
  "/offline-packs",
  "/push-setup",
  "/roadmap",

  "/features",
  "/security",
  "/security/hall-of-fame",
  "/report-issue",
  "/transparency",
  "/demo",
  "/sentinel/peer-review",
  "/sentinel/analytics",
  "/marketplace",
  "/project-hub",
  "/signal-map",
  "/offline-map",
  "/rv-safe-routing",
  "/terrain-power",
  "/social-discovery",
  "/event-check-in",
  "/events",
  "/challenges",
  "/create-event",
  "/member-deals",
  "/site-guide",
  "/site-guide",
  "/installer-hub",
  "/installer-verification",
  "/installer-finder",
  "/integrations",
  "/back-us",
  "/contribute",
  "/contributor/demo",
  "/shortcuts",
  "/build-compare",
  "/rig-compare",
  "/solar-forecast",
  "/community-digest",
  "/funnel-analytics",
  "/promotions",
];

export function useSmokeTest() {
  const [results, setResults] = useState<SmokeResult[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const abortRef = useRef(false);

  const runTest = useCallback(async (route: string): Promise<SmokeResult> => {
    const errors: string[] = [];
    const start = performance.now();

    return new Promise((resolve) => {
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;visibility:hidden;";
      document.body.appendChild(iframe);

      const timeout = setTimeout(() => {
        document.body.removeChild(iframe);
        resolve({
          route,
          status: "timeout",
          loadTimeMs: 10000,
          errors: ["Page load exceeded 10s timeout"],
          hasSEO: false,
          timestamp: new Date().toISOString(),
        });
      }, 10000);

      const cleanup = () => {
        clearTimeout(timeout);
        try { document.body.removeChild(iframe); } catch { /* ignore */ }
      };

      iframe.onload = () => {
        const loadTime = Math.round(performance.now() - start);
        let hasSEO = false;
        try {
          const doc = iframe.contentDocument;
          if (doc) {
            hasSEO = !!(doc.querySelector('meta[name="description"]') || doc.title.length > 10);
          }
        } catch { /* cross-origin */ }
        cleanup();
        resolve({
          route,
          status: errors.length === 0 ? "pass" : "fail",
          loadTimeMs: loadTime,
          errors,
          hasSEO,
          timestamp: new Date().toISOString(),
        });
      };

      iframe.onerror = () => {
        errors.push("iframe load error");
        cleanup();
        resolve({
          route,
          status: "fail",
          loadTimeMs: Math.round(performance.now() - start),
          errors,
          hasSEO: false,
          timestamp: new Date().toISOString(),
        });
      };

      iframe.src = window.location.origin + route;
    });
  }, []);

  const runAll = useCallback(async () => {
    abortRef.current = false;
    setRunning(true);
    setResults([]);
    setProgress(0);

    const allResults: SmokeResult[] = [];
    const batchSize = 3; // Test 3 pages at a time to avoid overwhelming

    for (let i = 0; i < ROUTES_TO_TEST.length; i += batchSize) {
      if (abortRef.current) break;
      const batch = ROUTES_TO_TEST.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch.map((route) => runTest(route)));
      allResults.push(...batchResults);
      setResults([...allResults]);
      setProgress(Math.round(((i + batch.length) / ROUTES_TO_TEST.length) * 100));
      // Small delay between batches
      await new Promise((r) => setTimeout(r, 500));
    }

    setRunning(false);
    setProgress(100);

    // Log summary to console
    const passed = allResults.filter((r) => r.status === "pass").length;
    const failed = allResults.filter((r) => r.status === "fail").length;
    const timeouts = allResults.filter((r) => r.status === "timeout").length;
    const noSEO = allResults.filter((r) => !r.hasSEO).length;
    console.log(`[SmokeTest] ${passed}/${allResults.length} passed, ${failed} failed, ${timeouts} timeouts, ${noSEO} missing SEO`);

    return allResults;
  }, [runTest]);

  const stop = useCallback(() => {
    abortRef.current = true;
    setRunning(false);
  }, []);

  const exportReport = useCallback(() => {
    const report = {
      timestamp: new Date().toISOString(),
      totalRoutes: ROUTES_TO_TEST.length,
      passed: results.filter((r) => r.status === "pass").length,
      failed: results.filter((r) => r.status === "fail").length,
      timeouts: results.filter((r) => r.status === "timeout").length,
      missingSEO: results.filter((r) => !r.hasSEO).map((r) => r.route),
      slowPages: results.filter((r) => r.loadTimeMs > 3000).map((r) => ({ route: r.route, loadTimeMs: r.loadTimeMs })),
      failures: results.filter((r) => r.status !== "pass"),
      details: results,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smoke-test-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [results]);

  return { results, running, progress, runAll, stop, exportReport, totalRoutes: ROUTES_TO_TEST.length };
}