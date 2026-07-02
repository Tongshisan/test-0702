import { useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";

// ── AI scenario generation ────────────────────────────────────────────────────
async function generateAIScenarios(
  featureLabel: string, category: string, path: string
): Promise<Array<{ scenario: string; expected_result: string; priority: "critical" | "standard" | "low" }>> {
  try {
    // Race against a 12-second timeout so a slow Claude response doesn't block the whole scan
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000));
    const fetchPromise = supabase.functions.invoke("generate-test-scenarios", {
      body: { featureLabel, category, path },
    });
    const winner = await Promise.race([fetchPromise, timeoutPromise]);
    if (!winner) return []; // timed out — fall back to template
    const { data, error } = winner as Awaited<typeof fetchPromise>;
    if (error || !data?.scenarios) return [];
    return data.scenarios as Array<{ scenario: string; expected_result: string; priority: "critical" | "standard" | "low" }>;
  } catch {
    return [];
  }
}

// ── Route map ─────────────────────────────────────────────────────────────────
const ROUTE_FEATURE_MAP: { path: string; featureId: string; featureLabel: string; category: string }[] = [
  { path: "/rigs",               featureId: "load-calculator",      featureLabel: "Load Planner",             category: "Core Tools" },
  { path: "/cable-checker",       featureId: "cable-checker",        featureLabel: "Cable & Fuse Checker",        category: "Core Tools" },
  { path: "/panel-checker",       featureId: "panel-checker",        featureLabel: "Panel Compatibility Checker", category: "Core Tools" },
  { path: "/solar-wiring",        featureId: "solar-wiring",         featureLabel: "Solar Wiring Configurator",   category: "Core Tools" },
  { path: "/battery-bank",        featureId: "battery-bank",         featureLabel: "Battery Bank Sizing",         category: "Core Tools" },
  { path: "/voltage-upgrade",     featureId: "voltage-upgrade",      featureLabel: "Voltage Upgrade Calculator",  category: "Core Tools" },
  { path: "/lithium-upgrade",     featureId: "lithium-upgrade",      featureLabel: "Lithium Upgrade Calculator",  category: "Core Tools" },
  { path: "/compare",             featureId: "compare",              featureLabel: "Product Comparison",          category: "Core Tools" },
  { path: "/impact-calculator",   featureId: "impact-calculator",    featureLabel: "Impact Calculator",           category: "Core Tools" },
  { path: "/inverter-load-plan",  featureId: "inverter-load-plan",   featureLabel: "Inverter Load Planner",       category: "Core Tools" },
  { path: "/component-wizard",    featureId: "component-wizard",     featureLabel: "Component Wizard",            category: "Core Tools" },
  { path: "/mppt-sizer",          featureId: "mppt-sizer",           featureLabel: "MPPT Sizer",                  category: "Core Tools" },
  { path: "/inverter-sizer",      featureId: "inverter-sizer",       featureLabel: "Inverter Sizer",              category: "Core Tools" },
  { path: "/dcdc-sizer",          featureId: "dcdc-sizer",           featureLabel: "DC-DC Charger Sizer",         category: "Core Tools" },
  { path: "/panel-positioner",    featureId: "panel-positioner",     featureLabel: "Panel Positioner",            category: "Core Tools" },
  { path: "/build-wizard",        featureId: "build-wizard",         featureLabel: "Build Wizard",                category: "Core Tools" },
  { path: "/",                    featureId: "my-systems",           featureLabel: "Home & My Systems",           category: "My System" },
  { path: "/new-rig",              featureId: "saved-setups",         featureLabel: "Saved Setups",                category: "My System" },
  { path: "/locations",           featureId: "locations",            featureLabel: "Location Profiles",           category: "My System" },
  { path: "/trip-planner",        featureId: "trip-planner",         featureLabel: "Trip Planner",                category: "My System" },
  { path: "/monitoring-connect",  featureId: "monitoring",           featureLabel: "Monitoring Connect",          category: "My System" },
  { path: "/monitoring-selector", featureId: "monitoring",           featureLabel: "Monitoring Selector",         category: "My System" },
  { path: "/upgrade-planner",     featureId: "upgrade-planner",      featureLabel: "Upgrade Planner",             category: "My System" },
  { path: "/usage-tracker",       featureId: "usage-tracker",        featureLabel: "Usage Tracker",               category: "My System" },
  { path: "/saved-quotes",        featureId: "saved-quotes",         featureLabel: "Saved Quotes",                category: "My System" },
  { path: "/community",           featureId: "community-qa",         featureLabel: "Community Q&A",               category: "Community" },
  { path: "/community-hub",      featureId: "community-feed",       featureLabel: "Community Feed",              category: "Community" },
  { path: "/community-rigs",    featureId: "community-builds",     featureLabel: "Community Builds",            category: "Community" },
  { path: "/price-tracker",       featureId: "price-tracker",        featureLabel: "Price Tracker",               category: "Community" },
  { path: "/build-journal",       featureId: "build-journal",        featureLabel: "Build Journal",               category: "Community" },
  { path: "/installer-finder",    featureId: "installer-finder",     featureLabel: "Installer Finder",            category: "Community" },
  { path: "/campsites",           featureId: "campsites",            featureLabel: "Campsite Database",           category: "Community" },
  { path: "/electrical-basics",   featureId: "electrical-basics",    featureLabel: "Electrical 101",              category: "Knowledge Base" },
  { path: "/electrical-deep-dive",featureId: "electrical-deep-dive", featureLabel: "Electrical Deep Dive",        category: "Knowledge Base" },
  { path: "/guides",              featureId: "guides",               featureLabel: "How-To Guides",               category: "Knowledge Base" },
  { path: "/troubleshooting",     featureId: "troubleshooting",      featureLabel: "Troubleshooting Guide",       category: "Knowledge Base" },
  { path: "/glossary",            featureId: "glossary",             featureLabel: "Glossary",                    category: "Knowledge Base" },
  { path: "/buyers-guide",        featureId: "buyers-guide",         featureLabel: "Buyer\'s Guide",              category: "Knowledge Base" },
  { path: "/faq",                 featureId: "faq",                  featureLabel: "FAQ",                         category: "Knowledge Base" },
  { path: "/regulations",         featureId: "regulations",          featureLabel: "Wiring Regulations",          category: "Knowledge Base" },
  { path: "/profile",             featureId: "auth-profiles",        featureLabel: "Profile & Account",           category: "Account" },
  { path: "/notifications",       featureId: "auth-profiles",        featureLabel: "Notifications",               category: "Account" },
  { path: "/support-tickets",     featureId: "auth-profiles",        featureLabel: "Support Tickets",             category: "Account" },
];

// ── Scenario templates ────────────────────────────────────────────────────────
type Priority = "critical" | "standard" | "low";
type ScenarioTemplate = { scenario: string; expected_result: string; priority: Priority };

function generateScenarios(featureId: string, featureLabel: string, category: string, path: string): ScenarioTemplate[] {
  const base: ScenarioTemplate[] = [
    { scenario: `Navigate to ${path} — verify page loads without errors`, expected_result: "Page loads with no blank screens, console errors, or broken layouts", priority: "critical" },
  ];
  if (category === "Core Tools") {
    base.push(
      { scenario: `On ${featureLabel}: enter valid inputs and run the calculation`, expected_result: "Results appear correctly with no NaN, undefined, or calculation errors", priority: "critical" },
      { scenario: `On ${featureLabel}: try edge case inputs (zero, very large numbers, missing fields)`, expected_result: "App handles gracefully — shows validation or sensible fallback, does not crash", priority: "standard" },
      { scenario: `On ${featureLabel}: verify mobile layout at 375px viewport width`, expected_result: "Layout is readable and interactive — no overflow, overlapping elements, or cut-off buttons", priority: "standard" },
    );
  }
  if (category === "Community") {
    base.push(
      { scenario: `On ${featureLabel}: load page while logged out — check gated vs public content`, expected_result: "Public content visible; gated actions prompt login correctly", priority: "standard" },
      { scenario: `On ${featureLabel}: submit a new entry as a logged-in user`, expected_result: "Submission saves and appears in the list without requiring a page refresh", priority: "critical" },
    );
  }
  if (category === "My System") {
    base.push(
      { scenario: `On ${featureLabel}: log in as a user with an existing system — verify data loads`, expected_result: "User\'s system data displays without blank sections or stuck loading spinners", priority: "critical" },
      { scenario: `On ${featureLabel}: check that changes persist after page refresh`, expected_result: "Any edits or updates are still present after a full reload", priority: "standard" },
    );
  }
  if (category === "Knowledge Base") {
    base.push(
      { scenario: `On ${featureLabel}: browse at least 3 sections and verify all content loads`, expected_result: "All text, diagrams, and interactive elements render correctly with no broken images", priority: "standard" },
      { scenario: `On ${featureLabel}: test search or filter functionality if present`, expected_result: "Search/filter returns relevant results and handles empty queries gracefully", priority: "low" },
    );
  }
  if (category === "Account") {
    base.push(
      { scenario: `On ${featureLabel}: access the page while logged out`, expected_result: "User is redirected to login or shown an appropriate gate — not a blank/broken page", priority: "critical" },
      { scenario: `On ${featureLabel}: update settings and verify they save`, expected_result: "Changes persist after page reload — success confirmation shown to user", priority: "standard" },
    );
  }
  // Feature-specific
  if (featureId === "load-calculator") base.push({ scenario: "Add 5+ load items, set varying hours, check daily Ah/Wh totals update in real-time", expected_result: "Summary bar updates correctly; totals match manual calculation; no duplicate rows", priority: "critical" });
  if (featureId === "cable-checker") base.push({ scenario: "Enter a cable run near capacity limit — check derate warnings trigger at correct thresholds", expected_result: "Yellow/red derate warning appears; fuse recommendation updates correctly", priority: "critical" });
  if (featureId === "component-wizard") base.push({ scenario: "Complete the full Component Wizard flow from start to results without skipping any step", expected_result: "Results page shows a complete component list with compatibility scores and no missing data", priority: "critical" });
  if (featureId === "my-systems") base.push({ scenario: "Create a new system via quick-entry modal — verify it appears in dashboard immediately", expected_result: "New system card visible after creation; switching between systems works correctly", priority: "critical" });
  if (featureId === "community-qa") base.push({ scenario: "Post a new question, add a reply, vote on an answer — verify all three actions save", expected_result: "Question appears in feed, reply attaches correctly, vote count increments", priority: "critical" });
  return base;
}

// ── Types ─────────────────────────────────────────────────────────────────────
type CaseState = "new" | "stale" | "covered";

interface SuggestedCase extends ScenarioTemplate {
  id: string;
  featureId: string;
  featureLabel: string;
  category: string;
  path: string;
  state: CaseState;
  selected: boolean;
  // for stale cases — the IDs of existing test_cases to reset
  staleTestCaseIds?: string[];
  featureUpdatedAt?: string;
  lastTestedAt?: string | null;
}

interface StaleFeatureSummary {
  featureId: string;
  featureLabel: string;
  caseIds: string[];
  featureUpdatedAt: string;
  lastTestedAt: string | null;
  selectedForReset: boolean;
}

const PRIORITY_CFG: Record<Priority, { label: string; color: string; bg: string; border: string }> = {
  critical: { label: "Critical", color: "#ef4444", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)" },
  standard: { label: "Standard", color: "#f97316", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.25)" },
  low:      { label: "Low",      color: "var(--color-ink-faint)", bg: "rgba(160,176,164,0.1)", border: "rgba(160,176,164,0.3)" },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

interface ScanSeedPanelProps {
  onSeeded: () => void;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
}

export default function ScanSeedPanel({ onSeeded, accent, border, text, textMuted, textFaint }: ScanSeedPanelProps) {
  const [phase, setPhase] = useState<"idle" | "scanning" | "reviewing" | "applying" | "done">("idle");
  const [suggestions, setSuggestions] = useState<SuggestedCase[]>([]);
  const [staleFeatures, setStaleFeatures] = useState<StaleFeatureSummary[]>([]);
  const [scanProgress, setScanProgress] = useState(0);
  const [applyProgress, setApplyProgress] = useState(0);
  const [resultMsg, setResultMsg] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterState, setFilterState] = useState<CaseState | "all">("all");
  const [useAI, setUseAI] = useState(false);
  const useAIRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);

  const showMsg = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const runScan = useCallback(async () => {
    const aiEnabled = useAIRef.current;
    setPhase("scanning");
    setScanProgress(0);

    // 1. Load existing test cases with their test timestamps
    const { data: existingCases } = await supabase
      .from("test_cases")
      .select("id, feature_id, scenario, status, last_tested_at")
      .eq("archived", false);

    setScanProgress(25);

    // 2. Load feature_status with updated_at timestamps
    const { data: featureRows } = await supabase
      .from("feature_status")
      .select("id, label, category, updated_at");

    setScanProgress(50);

    const featureUpdatedAt = new Map<string, string>();
    (featureRows ?? []).forEach((f: { id: string; updated_at: string }) => {
      featureUpdatedAt.set(f.id, f.updated_at);
    });

    // Build existing coverage maps
    // scenarioFingerprint → true (to detect exact duplicates)
    const existingFingerprints = new Map<string, boolean>();
    // featureId → list of {id, last_tested_at, status}
    const existingByFeature = new Map<string, { id: string; last_tested_at: string | null; status: string }[]>();

    (existingCases ?? []).forEach((c: { id: string; feature_id: string; scenario: string; status: string; last_tested_at: string | null }) => {
      const fp = `${c.feature_id}::${c.scenario.toLowerCase().slice(0, 60)}`;
      existingFingerprints.set(fp, true);
      if (!existingByFeature.has(c.feature_id)) existingByFeature.set(c.feature_id, []);
      existingByFeature.get(c.feature_id)!.push({ id: c.id, last_tested_at: c.last_tested_at, status: c.status });
    });

    setScanProgress(65);

    // 3. Detect STALE features: have test cases, feature was updated AFTER they were last tested
    const staleMap = new Map<string, StaleFeatureSummary>();

    existingByFeature.forEach((cases, featureId) => {
      const featureUpdated = featureUpdatedAt.get(featureId);
      if (!featureUpdated) return;

      // A feature is stale if ANY of its test cases were tested before the feature was updated
      // OR if they are currently in "passed"/"failed" state (tested) but feature has since changed
      const testedCases = cases.filter((c) => c.last_tested_at !== null && ["passed", "failed"].includes(c.status));
      if (testedCases.length === 0) return; // never tested = untested, not stale

      const latestTestedAt = testedCases.reduce((latest, c) => {
        if (!c.last_tested_at) return latest;
        return latest === null || new Date(c.last_tested_at) > new Date(latest) ? c.last_tested_at : latest;
      }, null as string | null);

      if (!latestTestedAt) return;

      // Stale = feature updated AFTER the cases were last tested
      const isStale = new Date(featureUpdated) > new Date(latestTestedAt);
      if (!isStale) return;

      const featureRow = (featureRows ?? []).find((f: { id: string; label: string }) => f.id === featureId);
      staleMap.set(featureId, {
        featureId,
        featureLabel: featureRow?.label ?? featureId,
        caseIds: cases.map((c) => c.id),
        featureUpdatedAt: featureUpdated,
        lastTestedAt: latestTestedAt,
        selectedForReset: true,
      });
    });

    setScanProgress(80);

    // 4. Generate new case suggestions
    // When AI is enabled: batch by category, run each category in parallel to save time
    const allSuggestions: SuggestedCase[] = [];
    const seen = new Set<string>();
    let idx = 0;

    if (aiEnabled) {
      // Group routes by category
      const byCategory = ROUTE_FEATURE_MAP.reduce<Record<string, typeof ROUTE_FEATURE_MAP>>((acc, r) => {
        if (!acc[r.category]) acc[r.category] = [];
        acc[r.category].push(r);
        return acc;
      }, {});

      const categories = Object.keys(byCategory);
      let catDone = 0;

      // Process all categories in parallel
      await Promise.all(
        categories.map(async (cat) => {
          const routes = byCategory[cat];
          // Within a category, run routes in parallel too (but cap at 5 concurrent)
          const CHUNK = 5;
          for (let ci = 0; ci < routes.length; ci += CHUNK) {
            const chunk = routes.slice(ci, ci + CHUNK);
            await Promise.all(
              chunk.map(async (route) => {
                const featureUpdated = featureUpdatedAt.get(route.featureId);
                const aiScenarios = await generateAIScenarios(route.featureLabel, route.category, route.path);
                const scenarios = aiScenarios.length > 0
                  ? aiScenarios
                  : generateScenarios(route.featureId, route.featureLabel, route.category, route.path);
                for (const s of scenarios) {
                  const fp = `${route.featureId}::${s.scenario.toLowerCase().slice(0, 60)}`;
                  if (seen.has(fp)) continue;
                  seen.add(fp);
                  const alreadyExists = existingFingerprints.has(fp);
                  const state: CaseState = alreadyExists ? (staleMap.has(route.featureId) ? "stale" : "covered") : "new";
                  allSuggestions.push({
                    id: `${route.featureId}-${idx++}`,
                    featureId: route.featureId,
                    featureLabel: route.featureLabel,
                    category: route.category,
                    path: route.path,
                    scenario: s.scenario,
                    expected_result: s.expected_result,
                    priority: s.priority,
                    state,
                    selected: state === "new",
                    featureUpdatedAt: featureUpdated,
                  });
                }
              })
            );
          }
          catDone++;
          // Update progress from 80 → 99 as categories complete
          setScanProgress(80 + Math.round((catDone / categories.length) * 19));
        })
      );
    } else {
      // Template-only: fast synchronous generation
      for (const route of ROUTE_FEATURE_MAP) {
        const featureUpdated = featureUpdatedAt.get(route.featureId);
        const scenarios = generateScenarios(route.featureId, route.featureLabel, route.category, route.path);
        for (const s of scenarios) {
          const fp = `${route.featureId}::${s.scenario.toLowerCase().slice(0, 60)}`;
          if (seen.has(fp)) continue;
          seen.add(fp);
          const alreadyExists = existingFingerprints.has(fp);
          const state: CaseState = alreadyExists ? (staleMap.has(route.featureId) ? "stale" : "covered") : "new";
          allSuggestions.push({
            id: `${route.featureId}-${idx++}`,
            featureId: route.featureId,
            featureLabel: route.featureLabel,
            category: route.category,
            path: route.path,
            scenario: s.scenario,
            expected_result: s.expected_result,
            priority: s.priority,
            state,
            selected: state === "new",
            featureUpdatedAt: featureUpdated,
          });
        }
      }
    }

    setScanProgress(100);
    await new Promise((r) => setTimeout(r, 400));

    setSuggestions(allSuggestions);
    setStaleFeatures([...staleMap.values()]);
    setPhase("reviewing");
  }, []);

  const toggleSuggestion = (id: string) => {
    setSuggestions((prev) => prev.map((s) => s.id === id && s.state === "new" ? { ...s, selected: !s.selected } : s));
  };

  const toggleAllNew = (val: boolean) => {
    setSuggestions((prev) => prev.map((s) => s.state === "new" ? { ...s, selected: val } : s));
  };

  const toggleStale = (featureId: string) => {
    setStaleFeatures((prev) => prev.map((f) => f.featureId === featureId ? { ...f, selectedForReset: !f.selectedForReset } : f));
  };

  const handleApply = async () => {
    const toSeed = suggestions.filter((s) => s.selected && s.state === "new");
    const toReset = staleFeatures.filter((f) => f.selectedForReset);
    if (!toSeed.length && !toReset.length) { showMsg("Nothing selected to apply"); return; }

    setPhase("applying");
    setApplyProgress(0);

    const total = toSeed.length + toReset.length;
    let done = 0;

    // Seed new cases — assign sort_order by priority within each feature group
    // critical = 0–9, standard = 10–49, low = 50+
    const PRIORITY_SORT_BASE: Record<string, number> = { critical: 0, standard: 10, low: 50 };
    const featurePriorityCounter: Record<string, Record<string, number>> = {};
    const toSeedWithOrder = toSeed.map((s) => {
      if (!featurePriorityCounter[s.featureId]) featurePriorityCounter[s.featureId] = {};
      const key = `${s.featureId}-${s.priority}`;
      if (featurePriorityCounter[s.featureId][s.priority] === undefined) featurePriorityCounter[s.featureId][s.priority] = 0;
      const base = PRIORITY_SORT_BASE[s.priority] ?? 0;
      const sortOrder = base + featurePriorityCounter[s.featureId][s.priority];
      featurePriorityCounter[s.featureId][s.priority]++;
      return { ...s, computedSortOrder: sortOrder };
    });

    const BATCH = 10;
    for (let i = 0; i < toSeedWithOrder.length; i += BATCH) {
      const batch = toSeedWithOrder.slice(i, i + BATCH).map((s) => ({
        feature_id: s.featureId,
        feature_label: s.featureLabel,
        scenario: s.scenario,
        expected_result: s.expected_result,
        priority: s.priority,
        requires_dual_validation: s.priority === "critical",
        status: "untested",
        archived: false,
        sort_order: s.computedSortOrder,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      await supabase.from("test_cases").insert(batch);
      done += batch.length;
      setApplyProgress(Math.round((done / total) * 100));
      await new Promise((r) => setTimeout(r, 80));
    }

    // Reset stale features — update existing test cases to needs_retest, not create new ones
    for (const stale of toReset) {
      await supabase.from("test_cases")
        .update({ status: "needs_retest", claimed_by: null, claimed_at: null, updated_at: new Date().toISOString() })
        .in("id", stale.caseIds);
      await supabase.from("feature_status")
        .update({ test_status: "needs_retest", updated_at: new Date().toISOString() })
        .eq("id", stale.featureId);
      done += 1;
      setApplyProgress(Math.round((done / total) * 100));
      await new Promise((r) => setTimeout(r, 60));
    }

    const parts: string[] = [];
    if (toSeed.length) parts.push(`${toSeed.length} new case${toSeed.length !== 1 ? "s" : ""} seeded`);
    if (toReset.length) parts.push(`${toReset.length} stale feature${toReset.length !== 1 ? "s" : ""} reset to needs_retest`);
    setResultMsg(parts.join(" · "));
    setPhase("done");
    setTimeout(() => onSeeded(), 1800);
  };

  const filteredSuggestions = suggestions.filter((s) => {
    if (filterState !== "all" && s.state !== filterState) return false;
    if (filterCategory !== "all" && s.category !== filterCategory) return false;
    if (filterState === "all" && s.state === "covered") return false; // hide covered by default unless explicitly filtered
    return true;
  });

  const categories = [...new Set(suggestions.map((s) => s.category))].sort();
  const newCount = suggestions.filter((s) => s.state === "new").length;
  const staleCount = staleFeatures.length;
  const coveredCount = suggestions.filter((s) => s.state === "covered").length;
  const selectedNew = suggestions.filter((s) => s.selected && s.state === "new").length;
  const selectedReset = staleFeatures.filter((f) => f.selectedForReset).length;

  // ── Idle ──────────────────────────────────────────────────────────────────
  if (phase === "idle") {
    return (
      <div className="rounded-2xl p-6 flex flex-col gap-4" style={{ background: `${accent}04`, border: `1px dashed ${accent}25` }}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-radar-line text-xl" style={{ color: accent }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black" style={{ color: text }}>Auto-Scan &amp; Seed</p>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: textMuted }}>
              Scans every route and feature, detects missing coverage and stale tests, then lets you review before anything changes. Stale tests are <strong style={{ color: text }}>reset — not duplicated</strong> — so you only ever test the latest version.
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {[
                { icon: "ri-route-line",        label: `${ROUTE_FEATURE_MAP.length} routes scanned` },
                { icon: "ri-history-line",       label: "Staleness detection" },
                { icon: "ri-shield-check-line",  label: "No duplicates" },
                { icon: "ri-eye-line",           label: "Review before applying" },
              ].map((f) => (
                <span key={f.label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold" style={{ background: `${accent}10`, color: accent }}>
                  <i className={`${f.icon} text-[10px]`} />{f.label}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={runScan} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
            <i className="ri-radar-line" />Scan the app now
          </button>
          <button
            onClick={() => { const next = !useAI; setUseAI(next); useAIRef.current = next; }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
            style={useAI
              ? { background: "rgba(167,139,250,0.12)", border: "1px solid rgba(167,139,250,0.35)", color: "#7c3aed" }
              : { background: "transparent", border: `1px solid ${border}`, color: textMuted }
            }
            title={useAI ? "AI scenario generation is ON — uses Claude to write context-aware scenarios" : "Enable AI scenario generation"}
          >
            <i className="ri-sparkling-2-line text-sm" />
            AI Scenarios {useAI ? "ON" : "OFF"}
          </button>
          {useAI && (
            <span className="text-[10px] leading-relaxed" style={{ color: textFaint }}>
              Claude will write context-aware scenarios for each route — requires an edge function deployment
            </span>
          )}
        </div>
      </div>
    );
  }

  // ── Scanning ──────────────────────────────────────────────────────────────
  if (phase === "scanning") {
    const msg = scanProgress < 25 ? "Loading existing test coverage…"
      : scanProgress < 50 ? "Checking feature update timestamps…"
      : scanProgress < 65 ? "Detecting stale coverage…"
      : scanProgress < 80 ? "Finding coverage gaps…"
      : useAIRef.current ? "Asking Claude to write scenarios… (this takes ~20s)"
      : "Generating suggestions…";
    return (
      <div className="rounded-2xl p-8 flex flex-col items-center gap-5" style={{ background: "var(--color-surface)", border: `1px solid ${border}` }}>
        <div className="relative w-16 h-16">
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" fill="none" stroke={`${accent}20`} strokeWidth="4" />
            <circle cx="32" cy="32" r="28" fill="none" stroke={accent} strokeWidth="4"
              strokeDasharray={`${2 * Math.PI * 28 * scanProgress / 100} ${2 * Math.PI * 28}`}
              strokeLinecap="round" className="transition-all duration-300" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <i className="ri-radar-line text-xl animate-pulse" style={{ color: accent }} />
          </div>
        </div>
        <div className="text-center">
          <p className="text-sm font-bold" style={{ color: text }}>Scanning the app…</p>
          <p className="text-xs mt-1" style={{ color: textMuted }}>{msg}</p>
        </div>
        <div className="w-full max-w-xs h-1.5 rounded-full overflow-hidden" style={{ background: `${accent}20` }}>
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${scanProgress}%`, background: accent }} />
        </div>
        <p className="text-[10px]" style={{ color: textFaint }}>{scanProgress}%</p>
      </div>
    );
  }

  // ── Applying ──────────────────────────────────────────────────────────────
  if (phase === "applying") {
    return (
      <div className="rounded-2xl p-8 flex flex-col items-center gap-5" style={{ background: "var(--color-surface)", border: `1px solid ${border}` }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}12` }}>
          <i className="ri-database-2-line text-xl animate-pulse" style={{ color: accent }} />
        </div>
        <div className="text-center">
          <p className="text-sm font-bold" style={{ color: text }}>Applying changes…</p>
          <p className="text-xs mt-1" style={{ color: textMuted }}>{applyProgress}% complete</p>
        </div>
        <div className="w-full max-w-xs h-1.5 rounded-full overflow-hidden" style={{ background: `${accent}20` }}>
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${applyProgress}%`, background: accent }} />
        </div>
      </div>
    );
  }

  // ── Done ──────────────────────────────────────────────────────────────────
  if (phase === "done") {
    return (
      <div className="rounded-2xl p-8 flex flex-col items-center gap-4" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]">
          <i className="ri-check-double-line text-xl text-[var(--color-success)]" />
        </div>
        <p className="text-sm font-black text-[var(--color-success)]">Done!</p>
        <p className="text-xs text-[var(--color-success)]">{resultMsg}</p>
        <p className="text-[10px] text-[var(--color-success)]">Refreshing…</p>
      </div>
    );
  }

  // ── Reviewing ─────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-5">

      {/* Scan summary header */}
      <div className="rounded-2xl p-4" style={{ background: `${accent}06`, border: `1px solid ${accent}20` }}>
        <p className="text-sm font-black mb-2" style={{ color: text }}>Scan complete</p>
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="rounded-xl p-3 text-center" style={{ background: "#fff", border: `1px solid ${border}` }}>
            <p className="text-lg font-black" style={{ color: accent }}>{newCount}</p>
            <p className="text-[10px]" style={{ color: textFaint }}>New scenarios</p>
            <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>Will be seeded as untested</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: staleCount > 0 ? "rgba(245,158,11,0.06)" : "#fff", border: `1px solid ${staleCount > 0 ? "rgba(245,158,11,0.25)" : border}` }}>
            <p className="text-lg font-black" style={{ color: staleCount > 0 ? "#f59e0b" : textFaint }}>{staleCount}</p>
            <p className="text-[10px]" style={{ color: staleCount > 0 ? "#92400e" : textFaint }}>Stale features</p>
            <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>Updated since last test</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: "#fff", border: `1px solid ${border}` }}>
            <p className="text-lg font-black" style={{ color: "var(--color-success)" }}>{coveredCount}</p>
            <p className="text-[10px]" style={{ color: textFaint }}>Already covered</p>
            <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>Up-to-date, no action needed</p>
          </div>
        </div>
        <p className="text-[10px] leading-relaxed" style={{ color: textMuted }}>
          <strong style={{ color: text }}>Stale features</strong> already have test cases — they just need to be re-run because the feature changed. The scan will <strong style={{ color: text }}>reset those existing cases to needs_retest</strong>, not create duplicates. Testers will then pick them up in Regression Mode.
        </p>
      </div>

      {/* ── STALE FEATURES section ── */}
      {staleFeatures.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-widest" style={{ color: "#f59e0b" }}>
              <i className="ri-history-line mr-1.5" />Stale Features — Reset to needs_retest
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setStaleFeatures((p) => p.map((f) => ({ ...f, selectedForReset: true })))} className="text-[10px] font-bold cursor-pointer" style={{ color: textMuted }}>Select all</button>
              <span style={{ color: textFaint }}>·</span>
              <button onClick={() => setStaleFeatures((p) => p.map((f) => ({ ...f, selectedForReset: false })))} className="text-[10px] font-bold cursor-pointer" style={{ color: textMuted }}>Deselect all</button>
            </div>
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid rgba(245,158,11,0.25)` }}>
            {staleFeatures.map((f, i) => (
              <div
                key={f.featureId}
                onClick={() => toggleStale(f.featureId)}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors"
                style={{
                  background: f.selectedForReset ? "rgba(245,158,11,0.06)" : "#fff",
                  borderTop: i > 0 ? `1px solid rgba(245,158,11,0.15)` : "none",
                }}
                onMouseEnter={(e) => { if (!f.selectedForReset) (e.currentTarget as HTMLElement).style.background = "rgba(245,158,11,0.03)"; }}
                onMouseLeave={(e) => { if (!f.selectedForReset) (e.currentTarget as HTMLElement).style.background = "#fff"; }}
              >
                {/* Checkbox */}
                <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0" style={{ border: `1.5px solid ${f.selectedForReset ? "#f59e0b" : border}`, background: f.selectedForReset ? "#f59e0b" : "transparent" }}>
                  {f.selectedForReset && <i className="ri-check-line text-[9px] text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: text }}>{f.featureLabel}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
                    Feature updated {timeAgo(f.featureUpdatedAt)} · Last tested {f.lastTestedAt ? timeAgo(f.lastTestedAt) : "never"}
                    {" "}· {f.caseIds.length} case{f.caseIds.length !== 1 ? "s" : ""} to reset
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] whitespace-nowrap">
                    <i className="ri-refresh-line mr-0.5" />Reset existing
                  </span>
                  <span className="text-[9px]" style={{ color: textFaint }}>No duplicates</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── NEW CASES section ── */}
      {newCount > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-widest" style={{ color: accent }}>
              <i className="ri-add-circle-line mr-1.5" />New Test Cases to Seed
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => toggleAllNew(true)} className="text-[10px] font-bold cursor-pointer" style={{ color: textMuted }}>Select all</button>
              <span style={{ color: textFaint }}>·</span>
              <button onClick={() => toggleAllNew(false)} className="text-[10px] font-bold cursor-pointer" style={{ color: textMuted }}>Deselect all</button>
            </div>
          </div>

          {/* Filters for new cases */}
          <div className="flex flex-wrap gap-2">
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="px-3 py-1.5 rounded-xl text-xs focus:outline-none cursor-pointer" style={{ border: `1px solid ${border}`, color: text, background: "#fff" }}>
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {(["all", "critical", "standard", "low"] as const).map((p) => (
              <button key={p} onClick={() => setFilterState(p === "all" ? "all" : "new")} className="px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap" style={filterCategory === "all" ? { background: "transparent", borderColor: border, color: textFaint } : { background: `${accent}15`, borderColor: `${accent}30`, color: accent }}>
                {p === "all" ? "All priorities" : PRIORITY_CFG[p].label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5 max-h-[40vh] overflow-y-auto pr-1">
            {suggestions
              .filter((s) => s.state === "new" && (filterCategory === "all" || s.category === filterCategory))
              .map((s) => {
                const pcfg = PRIORITY_CFG[s.priority];
                return (
                  <div
                    key={s.id}
                    onClick={() => toggleSuggestion(s.id)}
                    className="flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all"
                    style={{
                      border: `1px solid ${s.selected ? `${accent}35` : border}`,
                      background: s.selected ? `${accent}06` : "#fff",
                    }}
                  >
                    <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 mt-0.5" style={{ border: `1.5px solid ${s.selected ? accent : border}`, background: s.selected ? accent : "transparent" }}>
                      {s.selected && <i className="ri-check-line text-[9px] text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: textFaint }}>{s.featureLabel}</span>
                        <span className="text-[9px]" style={{ color: textFaint }}>·</span>
                        <span className="text-[9px]" style={{ color: textFaint }}>{s.path}</span>
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ background: pcfg.bg, borderColor: pcfg.border, color: pcfg.color }}>
                          {pcfg.label}
                        </span>
                      </div>
                      <p className="text-xs font-semibold leading-snug" style={{ color: text }}>{s.scenario}</p>
                      <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: textFaint }}>{s.expected_result}</p>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {newCount === 0 && staleFeatures.length === 0 && (
        <div className="text-center py-10" style={{ color: textFaint }}>
          <i className="ri-checkbox-circle-line text-3xl" />
          <p className="text-sm mt-2">Everything is covered and up-to-date</p>
        </div>
      )}

      {/* Sticky apply bar */}
      <div className="sticky bottom-0 flex items-center justify-between gap-3 px-4 py-3 rounded-xl" style={{ background: "#fff", border: `1px solid ${border}`, boxShadow: "0 -2px 8px color-mix(in srgb, #000 4%, transparent)" }}>
        <div className="flex items-center gap-4">
          {selectedNew > 0 && (
            <span className="text-xs" style={{ color: textMuted }}>
              <strong style={{ color: text }}>{selectedNew}</strong> new case{selectedNew !== 1 ? "s" : ""} to seed
            </span>
          )}
          {selectedReset > 0 && (
            <span className="text-xs" style={{ color: textMuted }}>
              <strong style={{ color: "#f59e0b" }}>{selectedReset}</strong> stale feature{selectedReset !== 1 ? "s" : ""} to reset
            </span>
          )}
          {selectedNew === 0 && selectedReset === 0 && (
            <span className="text-xs" style={{ color: textFaint }}>Nothing selected</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPhase("idle")} className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>
            Cancel
          </button>
          <button
            onClick={handleApply}
            disabled={selectedNew === 0 && selectedReset === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ background: accent }}
          >
            <i className="ri-check-double-line text-xs" />
            Apply changes
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]">
          <i className="ri-information-line" />{toast}
        </div>
      )}
    </div>
  );
}
