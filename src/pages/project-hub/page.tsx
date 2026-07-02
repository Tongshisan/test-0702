/**
 * ProjectHubPage — Central project dashboard
 *
 * A unified hub for all build & project management activities.
 * Matches the HubShell pattern used by Community Hub, Learn Hub, etc.
 *
 * Sections:
 *  - Build progress snapshot (wired to build_guide_progress)
 *  - Quick action cards (Build Guide, Journal, Maintenance, GTD, Upgrades, Wire Guide)
 *  - Recent journal entries (wired to build_journal_entries)
 *  - Maintenance alerts (wired to maintenance_reminders)
 *  - GTD overview (wired to gtd_items)
 *  - Calculator quick links
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useRegisterPageHelp } from "@/contexts/PageHelpContext";
import { markCompletionKeys, type CompletionKey, type CompletionStatus } from "@/lib/completionStatus";
import { pageHelpContent } from "@/lib/pageHelpContent";
import HubShell from "@/components/feature/HubShell";
import InteractiveCard from "@/components/base/InteractiveCard";
import Portal from "@/components/base/Portal";
import { useMaintenanceBadgeCount } from "@/hooks/useMaintenanceBadgeCount";
import { getDisplayName } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import BuildProgressChecklistModal from "@/pages/project-hub/components/BuildProgressChecklistModal";
import type { AtomicInventory, AtomicBattery } from "@/lib/atomicComponents";

// ── Types ──────────────────────────────────────────────────────────────────

interface JournalEntry {
  id: string;
  title: string;
  created_at: string;
  type: string;
}

interface MaintenanceItem {
  id: string;
  title: string;
  due_date: string;
  status: string;
  priority: string;
}

interface GtdSummary {
  inbox: number;
  nextActions: number;
  todayFocus: number;
}

interface BuildPhaseProgress {
  prep: number;
  batteryBank: number;
  solarMppt: number;
  distribution: number;
  commissioning: number;
  overall: number;
}

interface BuildProgressRow {
  phase: string;
  completed: boolean;
}

// ── Initial empty state (no mock data) ─────────────────────────────────────

const EMPTY_BUILD_PROGRESS: BuildPhaseProgress = { prep: 0, batteryBank: 0, solarMppt: 0, distribution: 0, commissioning: 0, overall: 0 };

// ── Phase definition —───────────────────────────────────────────────────────

const PHASES = [
  { key: "prep", label: "Prep", icon: "ri-clipboard-line" },
  { key: "battery_bank", label: "Battery Bank", icon: "ri-battery-charge-line" },
  { key: "solar_mppt", label: "Solar & MPPT", icon: "ri-sun-line" },
  { key: "distribution", label: "Distribution", icon: "ri-git-branch-line" },
  { key: "commissioning", label: "Commissioning", icon: "ri-check-double-line" },
];

// ── Quick Action Cards —─────────────────────────────────────────────────────

const QUICK_ACTIONS = [
  { icon: "ri-hammer-line", label: "Build Guide", description: "Phase-by-phase build tracking, topology, cable sizing", to: "/build-hub", color: "var(--color-build)" },
  { icon: "ri-book-open-line", label: "Journal", description: "Build entries, photos, costs & equipment snapshots", to: "/journal", color: "var(--color-learn)" },
  { icon: "ri-tools-line", label: "Maintenance", description: "Scheduled reminders, service logs, warranty tracking", to: "/maintenance", color: "var(--color-warning)" },
  { icon: "ri-arrow-up-circle-line", label: "Upgrades", description: "Staged upgrade roadmap & priority planning", to: "/upgrades", color: "var(--color-success)" },
  { icon: "ri-task-line", label: "Tasks", description: "Unified task list — build, maintenance & captured items", to: "/tasks", color: "var(--color-build)" },
  { icon: "ri-git-branch-line", label: "Wire Guide", description: "Interactive wiring diagrams & commissioning checklist", to: "/installation", color: "var(--color-danger)" },
];

// ── Calculator Quick Links —─────────────────────────────────────────────────

const CALCULATORS = [
  { icon: "ri-calculator-line", label: "Inverter Load Plan", to: "/inverter-load-plan" },
  { icon: "ri-flashlight-line", label: "Inverter Sizer", to: "/inverter-sizer" },
  { icon: "ri-battery-charge-line", label: "DC-DC Sizer", to: "/dcdc-sizer" },
  { icon: "ri-stack-line", label: "Battery Bank", to: "/battery-bank" },
  { icon: "ri-git-branch-line", label: "Cable Checker", to: "/cable-checker" },
  { icon: "ri-sun-line", label: "Panel Checker", to: "/panel-checker" },
  { icon: "ri-map-pin-line", label: "Panel Positioner", to: "/panel-positioner" },
  { icon: "ri-cpu-line", label: "MPPT Sizer", to: "/mppt-sizer" },
  { icon: "ri-flow-chart", label: "Solar Wiring", to: "/solar-wiring" },
  { icon: "ri-bar-chart-horizontal-line", label: "Impact Calculator", to: "/impact-calculator" },
  { icon: "ri-bar-chart-horizontal-line", label: "Compare", to: "/compare" },
  { icon: "ri-arrow-up-circle-line", label: "Voltage Upgrade", to: "/voltage-upgrade" },
  { icon: "ri-battery-2-charge-line", label: "Lithium Upgrade", to: "/lithium-upgrade" },
  { icon: "ri-bar-chart-2-line", label: "Monitoring Selector", to: "/monitoring-selector" },
];

// ── Tabs —───────────────────────────────────────────────────────────────────

const TABS = [{ id: "dashboard", label: "Dashboard", icon: "ri-dashboard-3-line" }];

// ── Helpers —────────────────────────────────────────────────────────────────

const formatDate = (d: string) => {
  const date = new Date(d);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const daysUntil = (d: string) => {
  const diff = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  if (diff < 0) return "Overdue";
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `${diff}d`;
};

const priorityColor = (p: string) => {
  switch (p) {
    case "high": return "var(--color-danger)";
    case "medium": return "var(--color-warning)";
    default: return "var(--color-ink-faint)";
  }
};

const journalTypeIcon = (t: string) => {
  switch (t) {
    case "build": return "ri-hammer-line";
    case "parts": return "ri-box-3-line";
    case "planning": return "ri-lightbulb-line";
    default: return "ri-book-open-line";
  }
};

/** Map DB phase keys (snake_case) to the frontend camelCase keys used in BuildPhaseProgress. */
function mapDbPhaseToKey(dbPhase: string): keyof BuildPhaseProgress | null {
  switch (dbPhase) {
    case "prep": return "prep";
    case "battery_bank": return "batteryBank";
    case "solar_mppt": return "solarMppt";
    case "distribution": return "distribution";
    case "commissioning": return "commissioning";
    default: return null;
  }
}

/** Compute BuildPhaseProgress from raw DB rows. */
function computeBuildProgress(rows: BuildProgressRow[]): BuildPhaseProgress {
  const phaseTotals: Record<string, { total: number; completed: number }> = {};
  for (const r of rows) {
    if (!phaseTotals[r.phase]) phaseTotals[r.phase] = { total: 0, completed: 0 };
    phaseTotals[r.phase].total += 1;
    if (r.completed) phaseTotals[r.phase].completed += 1;
  }

  const result: BuildPhaseProgress = { prep: 0, batteryBank: 0, solarMppt: 0, distribution: 0, commissioning: 0, overall: 0 };
  let overallCompleted = 0;
  let overallTotal = 0;

  for (const [phase, counts] of Object.entries(phaseTotals)) {
    const pct = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
    const key = mapDbPhaseToKey(phase);
    if (key) {
      result[key] = pct;
      overallCompleted += counts.completed;
      overallTotal += counts.total;
    }
  }

  result.overall = overallTotal > 0 ? Math.round((overallCompleted / overallTotal) * 100) : 0;
  return result;
}

/** Check if a rig's batteries have internal BMS (LiFePO4 always has built-in BMS) */
function hasInternalBMSBatteries(rig: Record<string, unknown> | null | undefined): boolean {
  if (!rig) return false;
  // Check atomic inventory first
  const ai = rig.atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    return ai.batteries.some((b: AtomicBattery) => {
      const chem = (b.chemistry ?? "").toLowerCase();
      return chem === "lifepo4" || chem === "lithium-ion" || chem === "lithium";
    });
  }
  // Fall back to legacy existingComponents
  const ec = rig.existingComponents as Record<string, unknown> | null | undefined;
  const bat = ec?.battery as Record<string, unknown> | null | undefined;
  if (bat) {
    const chem = ((bat.chemistry as string) ?? "").toLowerCase();
    return chem === "lifepo4" || chem === "lithium-ion" || chem === "lithium";
  }
  return false;
}

/** Extract wizard target specs from the rig's wizard_progress field */
function extractWizardTarget(rig: Record<string, unknown> | null | undefined): { batteryAh: number; solarW: number; inverterW: number } | null {
  if (!rig) return null;
  const wp = rig.wizard_progress as Record<string, unknown> | null | undefined;
  if (!wp) return null;
  const sizing = wp.sizing as Record<string, unknown> | null | undefined;
  if (!sizing?.batteryAh && !sizing?.solarW) return null;
  return {
    batteryAh: (sizing.batteryAh as number) ?? 0,
    solarW: (sizing.solarW as number) ?? 0,
    inverterW: (sizing.inverterW as number) ?? 0,
  };
}

// ── Main Page —──────────────────────────────────────────────────────────────

export default function ProjectHubPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { activeRigId, activeRig } = useActiveRig();
  const maintenanceBadge = useMaintenanceBadgeCount();

  // Register page help content
  useRegisterPageHelp(pageHelpContent.projectHub, "var(--color-build)");

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceItem[]>([]);
  const [buildProgress, setBuildProgress] = useState<BuildPhaseProgress>(EMPTY_BUILD_PROGRESS);
  const [gtdSummary, setGtdSummary] = useState<GtdSummary>({ inbox: 0, nextActions: 0, todayFocus: 0 });
  const [allDataLoaded, setAllDataLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  // ── Wiring completion state ────────────────────────────────────────────
  const [wiringSaving, setWiringSaving] = useState<string | null>(null);

  // ── Load all real data from Supabase —────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!user || !activeRigId) {
      setAllDataLoaded(true);
      return;
    }
    setLoadError(false);
    try {
      // ----- Build Progress (wrap individually so one missing table doesn't kill everything) -----
      try {
        const { data: progressRows, error: progressErr } = await supabase
          .from("build_guide_progress")
          .select("phase, completed")
          .eq("user_id", user.id)
          .eq("system_id", activeRigId);
        if (progressErr) throw progressErr;
        if (progressRows && progressRows.length > 0) {
          setBuildProgress(computeBuildProgress(progressRows as BuildProgressRow[]));
        } else {
          setBuildProgress(EMPTY_BUILD_PROGRESS);
        }

        // ── Auto-complete BMS step for batteries with internal BMS ──────────
        if (hasInternalBMSBatteries(activeRig as unknown as Record<string, unknown>)) {
          const existingBms = (progressRows as BuildProgressRow[] | null)?.find(
            (r) => (r as Record<string, unknown>).step_id === "battery_5"
          );
          if (!existingBms?.completed) {
            const { data: bmsRow } = await supabase
              .from("build_guide_progress")
              .select("id")
              .eq("user_id", user.id)
              .eq("system_id", activeRigId)
              .eq("phase", "battery_bank")
              .eq("step_id", "battery_5")
              .maybeSingle();
            if (bmsRow?.id) {
              await supabase
                .from("build_guide_progress")
                .update({ completed: true, completed_at: new Date().toISOString() })
                .eq("id", bmsRow.id);
            } else {
              await supabase
                .from("build_guide_progress")
                .insert({
                  user_id: user.id,
                  system_id: activeRigId,
                  phase: "battery_bank",
                  step_id: "battery_5",
                  completed: true,
                  completed_at: new Date().toISOString(),
                });
            }
            // Re-fetch to get updated progress
            const { data: refreshed } = await supabase
              .from("build_guide_progress")
              .select("phase, completed")
              .eq("user_id", user.id)
              .eq("system_id", activeRigId);
            if (refreshed && refreshed.length > 0) {
              setBuildProgress(computeBuildProgress(refreshed as BuildProgressRow[]));
            }
          }
        }
      } catch {
        // Graceful fallback — table may not exist or RLS may block
        setBuildProgress(EMPTY_BUILD_PROGRESS);
      }

      // ----- Journal -----
      try {
        const { data: journal, error: journalErr } = await supabase
          .from("build_journal_entries")
          .select("id, title, created_at, type")
          .eq("system_id", activeRigId)
          .order("created_at", { ascending: false })
          .limit(4);
        if (journalErr) throw journalErr;
        setJournalEntries(journal && journal.length > 0 ? (journal as JournalEntry[]) : []);
      } catch {
        setJournalEntries([]);
      }

      // ----- Maintenance -----
      try {
        const { data: maintenance, error: maintErr } = await supabase
          .from("maintenance_reminders")
          .select("id, component_label, reminder_type, due_date, status, priority")
          .eq("system_id", activeRigId)
          .eq("status", "pending")
          .order("due_date", { ascending: true })
          .limit(5);
        if (maintErr) throw maintErr;
        if (maintenance && maintenance.length > 0) {
          const mapped: MaintenanceItem[] = maintenance.map((m: Record<string, unknown>) => ({
            id: m.id as string,
            title: [m.component_label, m.reminder_type].filter(Boolean).join(" — ") || (m.message as string) || "Maintenance item",
            due_date: m.due_date as string,
            status: m.status as string,
            priority: m.priority as string,
          }));
          setMaintenanceItems(mapped);
        } else {
          setMaintenanceItems([]);
        }
      } catch {
        setMaintenanceItems([]);
      }

      // ----- GTD -----
      try {
        const { data: gtdItems, error: gtdErr } = await supabase
          .from("gtd_items")
          .select("id, item_type, dest, processed")
          .eq("user_id", user.id);
        if (gtdErr) throw gtdErr;
        if (gtdItems && gtdItems.length > 0) {
          const inbox = gtdItems.filter((g: Record<string, unknown>) => !g.processed).length;
          const nextActions = gtdItems.filter((g: Record<string, unknown>) => g.processed && g.item_type === "next_action").length;
          const todayFocus = gtdItems.filter((g: Record<string, unknown>) => {
            const dest = g.dest as string | null;
            return dest === "today" || g.item_type === "today_focus";
          }).length;
          setGtdSummary({ inbox, nextActions, todayFocus });
        } else {
          setGtdSummary({ inbox: 0, nextActions: 0, todayFocus: 0 });
        }
      } catch {
        setGtdSummary({ inbox: 0, nextActions: 0, todayFocus: 0 });
      }
    } catch {
      setLoadError(true);
    }
    setAllDataLoaded(true);
  }, [user, activeRigId]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Hero stats — only show rig stats when active rig exists ──
  const heroStats = useMemo(() => {
    if (!activeRig) return undefined;
    return [
      { label: "voltage", value: `${activeRig.voltage}V`, icon: "ri-flashlight-line" },
      { label: "solar", value: `${systemTotalSolarW(activeRig)}W`, icon: "ri-sun-cloudy-line" },
      { label: "battery", value: `${systemTotalBatteryAh(activeRig)}Ah`, icon: "ri-battery-2-charge-line" },
      { label: "health", value: "—", icon: "ri-heart-pulse-line" },
    ];
  }, [activeRig]);

  return (
    <HubShell
      hubName="Rig Build"
      hubTagline={activeRig ? getDisplayName(activeRig) : "Plan, build, and maintain your rig"}
      hubColor="var(--color-build)"
      hubIcon="ri-hammer-line"
      tabs={TABS}
      activeTab="dashboard"
      onTabChange={() => {}}
      heroCTA={{ label: "New Rig", to: "/new-rig", icon: "ri-add-line" }}
      heroSecondaryCTA={{ label: "Open Build Guide", to: "/build-hub", icon: "ri-arrow-right-line" }}
      seoTitle="Project Hub — Build, Maintain & Upgrade Your Rig | DIY Off-Grid Advisor"
      seoDescription="Your central command for rig projects. Track rig build progress, manage maintenance, plan upgrades, and access all calculators from one dashboard."
      seoKeywords="off-grid build tracker, solar project management, rig maintenance planner, DIY solar build, van electrical progress"
      canonical="/project-hub"
      heroStats={heroStats}
      pageContext={{
        icon: "ri-dashboard-3-line",
        heading: "Your rig build dashboard",
        description: "Track progress, plan maintenance, manage tasks, and monitor your entire build journey from one place.",
        color: "var(--color-build)",
        aiPage: "project-hub",
      }}
    >
      <div className="flex flex-col gap-6">
        {/* ── Guest / No-rig guard ─────────────────────────────────────── */}
        {!user && (
          <div
            className="rounded-2xl border p-6 text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-user-add-line text-lg" style={{ color: "var(--color-build)" }} />
            </div>
            <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to track your build</h3>
            <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              Create a free account to track build progress, manage maintenance, and plan upgrades for your rig.
            </p>
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-user-add-line" /> Sign Up Free
            </Link>
          </div>
        )}
        {user && !activeRigId && (
          <div
            className="rounded-2xl border p-6 text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-tools-line text-lg" style={{ color: "var(--color-build)" }} />
            </div>
            <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Create a rig to get started</h3>
            <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              Your project hub unlocks when you have an active rig. Start the wizard to create your first build.
            </p>
            <Link
              to="/new-rig"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-add-line" /> Create Your First Rig
            </Link>
          </div>
        )}
        {/* ── Error state with retry ────────────────────────────────────── */}
        {loadError && user && activeRigId && (
          <div
            className="rounded-2xl border p-4 flex items-center gap-3"
            style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
              <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Couldn&apos;t load your project data</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Check your connection and try again.</p>
            </div>
            <button
              onClick={() => loadData()}
              className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
            >
              <i className="ri-refresh-line mr-1" /> Retry
            </button>
          </div>
        )}
        {/* ── Build Progress —─────────────────────────────────────────────── */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-pie-chart-line text-xs" style={{ color: "var(--color-build)" }} />
              </div>
              <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Build Progress</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setChecklistOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}
              >
                <i className="ri-list-check-2 text-[10px]" /> Check Off
              </button>
              <Link
                to="/build-hub"
                className="flex items-center gap-1 text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-build)" }}
              >
                Full Guide <i className="ri-arrow-right-line" />
              </Link>
            </div>
          </div>

          <InteractiveCard padding="md" accentColor="var(--color-build)">
            {/* Overall progress bar */}
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
                <span className="text-lg font-black" style={{ color: "var(--color-build)" }}>{buildProgress.overall}%</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${buildProgress.overall}%`, background: "var(--color-build)" }}
                  />
                </div>
                <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-muted)" }}>
                  {activeRig ? `${activeRig.name} — ` : ""}
                  {!allDataLoaded ? "Loading..." :
                    buildProgress.overall === 0 ? "Not started yet" :
                    buildProgress.overall < 30 ? "Getting started" :
                    buildProgress.overall < 70 ? "Making progress" :
                    buildProgress.overall < 100 ? "Almost there" :
                    "Complete!"}
                </p>
              </div>
            </div>

            {/* Phase breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {PHASES.map((phase) => {
                const pct = buildProgress[mapDbPhaseToKey(phase.key) as keyof BuildPhaseProgress] ?? 0;
                const isComplete = pct >= 100;
                return (
                  <div
                    key={phase.key}
                    className="rounded-xl p-3"
                    style={{ background: isComplete ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "var(--color-surface-subtle)" }}
                  >
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <i
                        className={`${phase.icon} text-[10px]`}
                        style={{ color: isComplete ? "var(--color-success)" : "var(--color-ink-faint)" }}
                      />
                      <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                        {phase.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: isComplete ? "var(--color-success)" : "var(--color-build)" }}
                        />
                      </div>
                      <span className="text-[10px] font-bold" style={{ color: isComplete ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </InteractiveCard>
        </section>

        {/* ── Wiring & Distribution ──────────────────────────────────── */}
        {user && activeRigId && activeRig && (() => {
          const WIRING_ITEMS: Array<{ key: CompletionKey; label: string; icon: string; color: string; desc: string; toolPath: string; toolLabel: string }> = [
            { key: "cable_runs", label: "Cable runs", icon: "ri-node-tree", color: "var(--color-warning)", desc: "All wiring routes measured, sized and installed", toolPath: "/cable-checker", toolLabel: "Cable Checker" },
            { key: "fuse_sizing", label: "Fuse sizing", icon: "ri-shield-flash-line", color: "var(--color-danger)", desc: "All fuses and breakers sized and installed", toolPath: "/installation", toolLabel: "Wire Guide" },
            { key: "busbar", label: "Busbar", icon: "ri-router-line", color: "var(--color-success)", desc: "Positive and negative busbars installed and torqued", toolPath: `/rigs/${activeRigId}?tab=components`, toolLabel: "Components" },
            { key: "grounding", label: "Grounding", icon: "ri-earth-line", color: "var(--color-secondary)", desc: "Safety ground cables run to chassis and components", toolPath: "/installation", toolLabel: "Wire Guide" },
            { key: "lvd", label: "Low-voltage disconnect", icon: "ri-alert-line", color: "var(--color-build)", desc: "LVD configured to protect battery from deep discharge", toolPath: `/rigs/${activeRigId}?tab=components`, toolLabel: "Components" },
          ];
          const rawStatus = (activeRig as unknown as Record<string, unknown>).completion_status as CompletionStatus | null | undefined;
          const status = rawStatus ?? {};
          const done = WIRING_ITEMS.filter((i) => status[i.key]?.completed).length;
          const total = WIRING_ITEMS.length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          const allDone = done === total;

          const handleWiringToggle = async (key: CompletionKey, checked: boolean) => {
            setWiringSaving(key);
            const now = new Date().toISOString();
            const updated: CompletionStatus = { ...status, [key]: { completed: checked, completedAt: checked ? now : undefined } };
            try {
              if (checked) {
                await markCompletionKeys(activeRigId, [key]);
              } else {
                await supabase.from("saved_systems").update({ completion_status: updated }).eq("id", activeRigId).eq("user_id", user.id);
              }
            } catch { /* noop */ } finally {
              setWiringSaving(null);
            }
          };

          return (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: allDone ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                    <i className={`${allDone ? "ri-check-double-line" : "ri-git-branch-line"} text-xs`} style={{ color: allDone ? "var(--color-success)" : "var(--color-warning)" }} />
                  </div>
                  <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Wiring & Distribution</h2>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: allDone ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: allDone ? "var(--color-success)" : "var(--color-warning)" }}>
                  {done}/{total} done
                </span>
              </div>

              <InteractiveCard padding="md">
                {/* Progress bar */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: allDone ? "var(--color-success)" : "var(--color-build)" }} />
                  </div>
                  <span className="text-xs font-black" style={{ color: allDone ? "var(--color-success)" : "var(--color-build)" }}>{pct}%</span>
                </div>

                {/* Items */}
                <div className="flex flex-col gap-2">
                  {WIRING_ITEMS.map((item) => {
                    const isDone = status[item.key]?.completed ?? false;
                    const isSaving = wiringSaving === item.key;
                    return (
                      <div key={item.key} className="flex items-center gap-3">
                        <button
                          onClick={() => !isSaving && handleWiringToggle(item.key, !isDone)}
                          className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all flex-1 min-w-0"
                          style={{ background: isDone ? "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))" : "var(--color-surface-subtle)", borderColor: isDone ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" : "var(--color-surface-border)" }}
                        >
                          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${isDone ? "var(--color-success)" : item.color} 10%, transparent)` }}>
                            {isSaving ? (
                              <i className="ri-loader-4-line animate-spin text-xs" style={{ color: item.color }} />
                            ) : (
                              <i className={`${isDone ? "ri-check-line" : item.icon} text-xs`} style={{ color: isDone ? "var(--color-success)" : item.color }} />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold" style={{ color: isDone ? "var(--color-ink-muted)" : "var(--color-ink)" }}>{item.label}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{item.desc}</p>
                          </div>
                          <div
                            className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                            style={{ borderColor: isDone ? "var(--color-success)" : "var(--color-border)", background: isDone ? "var(--color-success)" : "transparent" }}
                          >
                            {isDone && <i className="ri-check-line text-[9px] text-white" />}
                          </div>
                        </button>
                        <Link
                          to={item.toolPath}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all hover:opacity-80"
                          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                        >
                          <i className="ri-external-link-line text-[8px]" />
                          {item.toolLabel}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </InteractiveCard>
            </section>
          );
        })()}

        {/* ── System Snapshot — Target vs Actual ─────────────────────── */}
        {user && activeRigId && activeRig && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-accent-500) 12%, transparent)" }}>
                <i className="ri-cpu-line text-xs" style={{ color: "oklch(var(--accent-500))" }} />
              </div>
              <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>System Snapshot</h2>
            </div>
            {(() => {
              const target = extractWizardTarget(activeRig as unknown as Record<string, unknown>);
              const ai = (activeRig as unknown as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
              const ec = activeRig.existingComponents;
              const actualAh = ai?.batteries?.length
                ? ai.batteries.reduce((s: number, b: AtomicBattery) => s + b.nominalAh * (b.qty ?? 1), 0)
                : (ec?.battery ? ec.battery.ah * (ec.battery.qty ?? 1) : 0);
              const actualSolarW = ai?.solarArrays?.length
                ? ai.solarArrays.reduce((s: number, a) => s + a.wattsPerPanel * (a.qty ?? 1), 0)
                : (ec?.panels ? ec.panels.watts * (ec.panels.qty ?? 1) : 0);
              const actualInverterW = ai?.inverters?.length
                ? ai.inverters.reduce((s: number, i) => s + i.continuousW * (i.qty ?? 1), 0)
                : (ec?.inverter?.watts ?? 0);
              const hasAnyComponent = actualAh > 0 || actualSolarW > 0 || actualInverterW > 0;

              if (!hasAnyComponent && !target) {
                return (
                  <InteractiveCard padding="md">
                    <p className="text-[10px] py-3 text-center" style={{ color: "var(--color-ink-faint)" }}>
                      No components installed yet. Start your build to see your system here.
                    </p>
                  </InteractiveCard>
                );
              }

              const specs = [
                { label: "Battery", actual: actualAh, target: target?.batteryAh, unit: "Ah", icon: "ri-battery-charge-line", color: "var(--color-success)" },
                { label: "Solar", actual: actualSolarW, target: target?.solarW, unit: "W", icon: "ri-sun-line", color: "var(--color-build)" },
                { label: "Inverter", actual: actualInverterW, target: target?.inverterW, unit: "W", icon: "ri-flashlight-line", color: "var(--color-warning)" },
              ];

              return (
                <InteractiveCard padding="md">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {specs.map((spec) => {
                      const hasTarget = spec.target != null && spec.target > 0;
                      const hasActual = spec.actual > 0;
                      const pctOfTarget = hasTarget && hasActual ? Math.round((spec.actual / spec.target!) * 100) : null;
                      const isOverTarget = pctOfTarget != null && pctOfTarget >= 100;
                      const isUnderTarget = pctOfTarget != null && pctOfTarget < 100;

                      return (
                        <div key={spec.label} className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)" }}>
                          <div className="flex items-center gap-1.5 mb-2">
                            <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, ${spec.color} 12%, transparent)` }}>
                              <i className={`${spec.icon} text-[10px]`} style={{ color: spec.color }} />
                            </div>
                            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{spec.label}</span>
                          </div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-black" style={{ color: hasActual ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                              {hasActual ? spec.actual : "—"}
                            </span>
                            <span className="text-[10px] font-medium" style={{ color: "var(--color-ink-faint)" }}>{spec.unit}</span>
                          </div>
                          {hasTarget && (
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                                Target: {spec.target}{spec.unit}
                              </span>
                              {pctOfTarget != null && (
                                <span
                                  className="text-[9px] font-bold px-1 py-0.5 rounded-full"
                                  style={{
                                    background: isOverTarget ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : isUnderTarget ? "color-mix(in srgb, var(--color-warning) 10%, transparent)" : "var(--color-surface-muted)",
                                    color: isOverTarget ? "var(--color-success)" : isUnderTarget ? "var(--color-warning)" : "var(--color-ink-faint)",
                                  }}
                                >
                                  {pctOfTarget}%
                                </span>
                              )}
                            </div>
                          )}
                          {!hasTarget && hasActual && (
                            <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                              No wizard target set
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {target && (
                    <p className="text-[9px] mt-3 pt-2 border-t" style={{ color: "var(--color-ink-faint)", borderColor: "var(--color-surface-border)" }}>
                      <i className="ri-information-line text-[9px] mr-1" />
                      Targets are from your wizard sizing. Update by running the wizard again.
                    </p>
                  )}
                </InteractiveCard>
              );
            })()}
          </section>
        )}

        {/* ── Quick Actions Grid —─────────────────────────────────────────── */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-accent-500) 12%, transparent)" }}>
              <i className="ri-flashlight-line text-xs" style={{ color: "oklch(var(--accent-500))" }} />
            </div>
            <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Quick Actions</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {QUICK_ACTIONS.map((action) => (
              <Link key={action.to} to={action.to} className="block">
                <InteractiveCard padding="md" accentColor={action.color} className="h-full group cursor-pointer">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: `color-mix(in srgb, ${action.color} 12%, transparent)` }}
                    >
                      <i className={`${action.icon} text-sm`} style={{ color: action.color }} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>{action.label}</h3>
                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{action.description}</p>
                    </div>
                    <i className="ri-arrow-right-line text-xs flex-shrink-0 ml-auto self-center opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: action.color }} />
                  </div>
                </InteractiveCard>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Bottom grid: Journal + Maintenance + GTD —──────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Journal */}
          <InteractiveCard padding="md" className="flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                  <i className="ri-book-open-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                </div>
                <h3 className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Recent Journal</h3>
              </div>
              <Link to="/journal" className="text-[10px] font-bold whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                View all
              </Link>
            </div>
            {journalEntries.length === 0 ? (
              <p className="text-[10px] py-4 text-center" style={{ color: "var(--color-ink-faint)" }}>No journal entries yet</p>
            ) : (
              <div className="flex flex-col gap-2 flex-1">
                {journalEntries.slice(0, 4).map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => navigate("/journal")}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-all hover:opacity-80 text-left w-full"
                    style={{ background: "var(--color-surface-subtle)" }}
                    title="View in Journal"
                  >
                    <i className={`${journalTypeIcon(entry.type)} text-[10px] flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
                    <span className="text-[10px] font-medium truncate flex-1" style={{ color: "var(--color-ink)" }}>{entry.title}</span>
                    <span className="text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>{formatDate(entry.created_at)}</span>
                  </button>
                ))}
              </div>
            )}
          </InteractiveCard>

          {/* Maintenance */}
          <InteractiveCard padding="md" className="flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                  <i className="ri-tools-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                </div>
                <h3 className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Maintenance</h3>
              </div>
              <Link to="/maintenance" className="text-[10px] font-bold whitespace-nowrap" style={{ color: "var(--color-warning)" }}>
                View all
              </Link>
            </div>
            {maintenanceItems.length === 0 ? (
              <p className="text-[10px] py-4 text-center" style={{ color: "var(--color-ink-faint)" }}>All caught up!</p>
            ) : (
              <div className="flex flex-col gap-2 flex-1">
                {maintenanceItems.slice(0, 5).map((item) => {
                  const days = daysUntil(item.due_date);
                  const isOverdue = days === "Overdue";
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate("/maintenance")}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-all hover:opacity-80 text-left w-full"
                      style={{ background: isOverdue ? "color-mix(in srgb, var(--color-danger) 5%, transparent)" : "var(--color-surface-subtle)" }}
                      title="View in Maintenance"
                    >
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: priorityColor(item.priority) }} />
                      <span className="text-[10px] font-medium truncate flex-1" style={{ color: "var(--color-ink)" }}>{item.title}</span>
                      <span
                        className="text-[9px] font-bold flex-shrink-0 px-1.5 py-0.5 rounded-full"
                        style={{
                          background: isOverdue ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "var(--color-surface-muted)",
                          color: isOverdue ? "var(--color-danger)" : "var(--color-ink-faint)",
                        }}
                      >
                        {days}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </InteractiveCard>

          {/* GTD */}
          <InteractiveCard padding="md" className="flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)" }}>
                  <i className="ri-focus-3-line text-[10px]" style={{ color: "var(--color-travel)" }} />
                </div>
                <h3 className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>GTD Overview</h3>
              </div>
              <Link to="/tasks" className="text-[10px] font-bold whitespace-nowrap" style={{ color: "var(--color-build)" }}>
                Open GTD
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <button onClick={() => navigate("/tasks")} className="rounded-xl p-3 text-center cursor-pointer transition-all hover:opacity-80" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{gtdSummary.inbox}</p>
                <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>Inbox</p>
              </button>
              <button onClick={() => navigate("/tasks")} className="rounded-xl p-3 text-center cursor-pointer transition-all hover:opacity-80" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-lg font-black" style={{ color: "var(--color-build)" }}>{gtdSummary.nextActions}</p>
                <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>Next Actions</p>
              </button>
              <button onClick={() => navigate("/tasks")} className="rounded-xl p-3 text-center cursor-pointer transition-all hover:opacity-80" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)" }}>
                <p className="text-lg font-black" style={{ color: "var(--color-travel)" }}>{gtdSummary.todayFocus}</p>
                <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>Today</p>
              </button>
            </div>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("offgrid:sidebar-open-offload"))}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: "color-mix(in srgb, var(--color-travel) 10%, transparent)", color: "var(--color-travel)", border: "1px solid color-mix(in srgb, var(--color-travel) 20%, transparent)" }}
            >
              <i className="ri-brain-line" /> Capture to Offload
            </button>
          </InteractiveCard>
        </div>

        {/* ── Calculators —─────────────────────────────────────────────────── */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-calculator-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>All Calculators</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
            {CALCULATORS.map((calc) => (
              <Link
                key={calc.to}
                to={calc.to}
                className="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-subtle)" }}
              >
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
                  <i className={`${calc.icon} text-[10px]`} style={{ color: "var(--color-build)" }} />
                </div>
                <span className="text-[10px] font-medium truncate" style={{ color: "var(--color-ink-muted)" }}>{calc.label}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* ── Build Progress Checklist Modal ── */}
      {checklistOpen && (
        <Portal>
          <BuildProgressChecklistModal
            open={checklistOpen}
            onClose={() => setChecklistOpen(false)}
            onProgressChanged={loadData}
            systemId={activeRigId ?? ""}
          />
        </Portal>
      )}
    </HubShell>
  );
}