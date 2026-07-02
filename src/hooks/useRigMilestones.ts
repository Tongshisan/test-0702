/**
 * useRigMilestones — Auto-detect rig journey milestones from real data
 *
 * Derives the 7-phase rig journey from:
 * - wizard_progress (which wizard steps completed)
 * - existing_components (which components entered)
 * - build_status (planning/building/built)
 * - build_journal_entries (physical build entries)
 * - soc_history (first check-in = "Live" milestone)
 *
 * Returns milestone data with completion status, dates, and celebration messages.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useActiveRig } from "@/hooks/useActiveRig";

// ── Milestone Types ─────────────────────────────────────────────────────────
export interface RigMilestone {
  id: string;
  phase: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  completed: boolean;
  date: string | null; // ISO date or null
  celebration: string;
  detectedFrom: string; // what data source detected this
}

export interface MilestoneState {
  milestones: RigMilestone[];
  progress: number; // 0-100
  completedCount: number;
  totalCount: number;
  loading: boolean;
  error: string | null;
}

// ── Default milestone skeleton (all incomplete) ───────────────────────────
const MILESTONE_SKELETON: Omit<RigMilestone, "completed" | "date" | "detectedFrom">[] = [
  {
    id: "dream",
    phase: "Dream",
    title: "The Spark",
    description: "You imagined life off-grid",
    icon: "ri-lightbulb-flash-line",
    color: "#eab308",
    celebration: "Every great rig starts with a dream",
  },
  {
    id: "plan",
    phase: "Plan",
    title: "Blueprint",
    description: "Sized your loads and budget",
    icon: "ri-draft-line",
    color: "#38bdf8",
    celebration: "Knowledge is power",
  },
  {
    id: "design",
    phase: "Design",
    title: "System Design",
    description: "Matched components to your needs",
    icon: "ri-stack-line",
    color: "#f97316",
    celebration: "Your system is taking shape",
  },
  {
    id: "procure",
    phase: "Procure",
    title: "Gear Acquired",
    description: "Bought panels, battery, inverter",
    icon: "ri-shopping-cart-line",
    color: "#22c55e",
    celebration: "The parts are in your hands",
  },
  {
    id: "install",
    phase: "Install",
    title: "First Wire",
    description: "Started the physical build",
    icon: "ri-tools-line",
    color: "#8b5cf6",
    celebration: "This is where it gets real",
  },
  {
    id: "test",
    phase: "Test",
    title: "Power On",
    description: "First successful charge cycle",
    icon: "ri-flashlight-line",
    color: "#ec4899",
    celebration: "You made electrons flow",
  },
  {
    id: "live",
    phase: "Live",
    title: "Off-Grid Life",
    description: "Living on your own power",
    icon: "ri-sun-line",
    color: "#e8a020",
    celebration: "Welcome to freedom",
  },
];

// ── Wizard step mapping ─────────────────────────────────────────────────────
// Maps wizard progress keys to milestone phases
const WIZARD_STEP_MAP: Record<string, string[]> = {
  loads: ["plan"],
  location: ["plan"],
  setup: ["plan", "design"],
  components: ["design"],
  results: ["design"],
};

// ── Milestone detection logic ───────────────────────────────────────────────
function detectMilestones(
  wizardProgress: Record<string, unknown> | null,
  existingComponents: Record<string, unknown> | null,
  buildStatus: string | null,
  journalEntries: Array<{ entry_type: string; entry_date: string }> | null,
  socHistory: Array<{ recorded_at: string }> | null,
  systemCreatedAt: string | null,
  monitoringReadings: Array<{ recorded_at: string }> | null
): RigMilestone[] {
  const now = new Date().toISOString().split("T")[0];
  const completed = new Set<string>();
  const dates: Record<string, string> = {};
  const sources: Record<string, string> = {};

  // ── Dream: always complete if they have a system ─────────────────────────
  if (systemCreatedAt) {
    completed.add("dream");
    dates.dream = systemCreatedAt.split("T")[0];
    sources.dream = "system_created";
  }

  // ── Plan: wizard progress on loads/location ───────────────────────────────
  if (wizardProgress && Object.keys(wizardProgress).length > 0) {
    const steps = Object.keys(wizardProgress);
    const planSteps = steps.filter((s) => WIZARD_STEP_MAP[s]?.includes("plan"));
    if (planSteps.length >= 2) {
      completed.add("plan");
      dates.plan = now;
      sources.plan = `wizard: ${planSteps.join(", ")}`;
    }
  }

  // ── Design: wizard completed OR component selections made ─────────────────
  const hasWizardResults = wizardProgress && (wizardProgress.results || wizardProgress.components);
  const ec = existingComponents ?? {};
  const hasComponents = existingComponents && (
    ec.battery || ec.panels ||
    ec.inverter || ec.mppt || ec.dcdc
  );
  if (hasWizardResults || hasComponents) {
    completed.add("design");
    dates.design = now;
    sources.design = hasWizardResults ? "wizard_results" : "components_entered";
  }

  // ── Procure: all major components entered ────────────────────────────────
  if (ec) {
    const majorComponents = ["battery", "panels", "inverter", "mppt"];
    const hasAllMajor = majorComponents.every((c) => !!ec[c]);
    const hasSome = majorComponents.some((c) => !!ec[c]);
    if (hasAllMajor) {
      completed.add("procure");
      dates.procure = now;
      sources.procure = "all_major_components";
    } else if (hasSome && completed.has("design")) {
      // Partial procure — still mark if they have at least 2 major components
      const hasTwo = majorComponents.filter((c) => !!ec[c]).length >= 2;
      if (hasTwo) {
        completed.add("procure");
        dates.procure = now;
        sources.procure = "partial_components";
      }
    }
  }

  // ── Install: build_status = "building" OR journal entries ─────────────────
  if (buildStatus === "building") {
    completed.add("install");
    dates.install = now;
    sources.install = "build_status";
  }
  if (journalEntries && journalEntries.length > 0) {
    const installEntry = journalEntries.find((e) =>
      ["install", "wiring", "mounting", "first_wire"].includes(e.entry_type)
    );
    if (installEntry) {
      completed.add("install");
      dates.install = installEntry.entry_date;
      sources.install = "journal_entry";
    }
  }

  // ── Test: build_status = "built" OR test journal entry ────────────────────
  if (buildStatus === "built") {
    completed.add("test");
    dates.test = now;
    sources.test = "build_status";
  }
  if (journalEntries && journalEntries.length > 0) {
    const testEntry = journalEntries.find((e) =>
      ["test", "power_on", "first_charge", "commissioning"].includes(e.entry_type)
    );
    if (testEntry) {
      completed.add("test");
      dates.test = testEntry.entry_date;
      sources.test = "journal_entry";
    }
  }

  // ── Live: first SOC check-in OR live monitoring data ─────────────────────
  const firstLiveData = monitoringReadings && monitoringReadings.length > 0
    ? monitoringReadings[0]
    : socHistory && socHistory.length > 0
      ? socHistory[0]
      : null;
  if (firstLiveData) {
    completed.add("live");
    dates.live = firstLiveData.recorded_at.split("T")[0];
    sources.live = monitoringReadings && monitoringReadings.length > 0 ? "live_monitoring" : "first_checkin";
  }

  // Build final milestones
  return MILESTONE_SKELETON.map((skeleton) => ({
    ...skeleton,
    completed: completed.has(skeleton.id),
    date: dates[skeleton.id] ?? null,
    detectedFrom: sources[skeleton.id] ?? "pending",
  }));
}

// ── Main hook ───────────────────────────────────────────────────────────────
export function useRigMilestones(): MilestoneState {
  const { user } = useAuth();
  const { activeRig, activeRigId } = useActiveRig();
  const [state, setState] = useState<MilestoneState>({
    milestones: MILESTONE_SKELETON.map((s) => ({ ...s, completed: false, date: null, detectedFrom: "pending" })),
    progress: 0,
    completedCount: 0,
    totalCount: MILESTONE_SKELETON.length,
    loading: true,
    error: null,
  });

  const fetchMilestones = useCallback(async () => {
    if (!user || !activeRigId) {
      setState((prev) => ({
        ...prev,
        loading: false,
        milestones: MILESTONE_SKELETON.map((s) => ({ ...s, completed: s.id === "dream", date: null, detectedFrom: "default" })),
        progress: Math.round(100 / MILESTONE_SKELETON.length),
        completedCount: 1,
      }));
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      // Fetch system data with wizard_progress and existing_components
      const { data: systemData, error: systemError } = await supabase
        .from("saved_systems")
        .select("wizard_progress, existing_components, build_status, created_at")
        .eq("id", activeRigId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (systemError) throw systemError;

      // Fetch build journal entries
      const { data: journalData } = await supabase
        .from("build_journal_entries")
        .select("entry_type, entry_date")
        .eq("user_id", user.id)
        .eq("system_id", activeRigId)
        .order("entry_date", { ascending: true });

      // Fetch SOC history (first check-in)
      const { data: socData } = await supabase
        .from("soc_history")
        .select("recorded_at")
        .eq("user_id", user.id)
        .eq("system_id", activeRigId)
        .order("recorded_at", { ascending: true })
        .limit(1);

      // NEW: Check monitoring_readings for live data (real "Live" milestone)
      const { data: monitoringData } = await supabase
        .from("monitoring_readings")
        .select("recorded_at")
        .eq("user_id", user.id)
        .eq("system_id", activeRigId)
        .order("recorded_at", { ascending: true })
        .limit(1);

      const milestones = detectMilestones(
        (systemData?.wizard_progress as Record<string, unknown>) ?? null,
        (systemData?.existing_components as Record<string, unknown>) ?? null,
        (systemData?.build_status as string) ?? null,
        (journalData as Array<{ entry_type: string; entry_date: string }>) ?? null,
        (socData as Array<{ recorded_at: string }>) ?? null,
        (systemData?.created_at as string) ?? null,
        (monitoringData as Array<{ recorded_at: string }>) ?? null
      );

      const completedCount = milestones.filter((m) => m.completed).length;
      const progress = Math.round((completedCount / milestones.length) * 100);

      setState({
        milestones,
        progress,
        completedCount,
        totalCount: milestones.length,
        loading: false,
        error: null,
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "Failed to load milestones",
      }));
    }
  }, [user, activeRigId]);

  useEffect(() => {
    fetchMilestones();
  }, [fetchMilestones]);

  // Also listen for rig changes
  useEffect(() => {
    const handler = () => fetchMilestones();
    window.addEventListener("offgrid:active-rig-changed", handler);
    window.addEventListener("offgrid:rig-saved", handler);
    return () => {
      window.removeEventListener("offgrid:active-rig-changed", handler);
      window.removeEventListener("offgrid:rig-saved", handler);
    };
  }, [fetchMilestones]);

  return state;
}

// ── Helper: mark a milestone complete manually ──────────────────────────────
export async function markMilestoneComplete(
  userId: string,
  systemId: string,
  milestoneId: string
): Promise<{ error: string | null }> {
  try {
    // Store in build_journal_entries as a milestone achievement
    const { error } = await supabase.from("build_journal_entries").insert({
      user_id: userId,
      system_id: systemId,
      title: `Milestone: ${milestoneId}`,
      body: `Completed milestone: ${milestoneId}`,
      entry_type: "milestone",
      entry_date: new Date().toISOString().split("T")[0],
    });

    if (error) throw error;
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save milestone" };
  }
}