import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { loadAllSystems, type OffGridSystem } from "@/lib/systemData";

export type LifecycleStage =
  | "first_visit"
  | "new_user"
  | "early_builder"
  | "active_builder"
  | "upgrade_path"
  | "living"
  | "power_user";

export interface StageData {
  stage: LifecycleStage;
  displayStage: string;
  systems: OffGridSystem[];
  activeSystem: OffGridSystem | null;
  healthScore: number | null;
  buildProgress: number;
  daysSinceJoin: number;
  hasComponents: boolean;
  pendingUpgrades: number;
  totalTrips: number;
  communityPosts: number;
  learnModulesCompleted: number;
  isFirstSession: boolean;
  loading: boolean;
}

function computeBuildProgress(system: OffGridSystem | null): number {
  if (!system) return 0;
  let score = 0;
  if (system.name) score += 10;
  if (system.type) score += 10;
  if (system.voltage) score += 10;
  if (system.existingComponents?.battery) score += 20;
  if (system.existingComponents?.panels) score += 15;
  if (system.existingComponents?.mppt) score += 10;
  if (system.existingComponents?.inverter) score += 10;
  if (system.buildStatus === "built") score += 15;
  return Math.min(100, score);
}

function hasMeaningfulComponents(system: OffGridSystem): boolean {
  const ec = system.existingComponents;
  let count = 0;
  if (ec.battery && ec.battery.ah > 0) count++;
  if (ec.panels && ec.panels.watts > 0) count++;
  if (ec.mppt && ec.mppt.maxChargeA > 0) count++;
  if (ec.inverter && ec.inverter.watts > 0) count++;
  return count >= 2;
}

function detectStage(
  systems: OffGridSystem[],
  healthScore: number | null,
  pendingUpgrades: number,
  daysSinceJoin: number,
  totalTrips: number,
  communityPosts: number,
  learnModules: number
): LifecycleStage {
  // Power user: 6+ months, multiple systems, high engagement
  if (daysSinceJoin > 180 && systems.length >= 2 && (totalTrips > 5 || communityPosts > 10 || learnModules > 5)) {
    return "power_user";
  }

  // First visit: <24h, no systems
  if (daysSinceJoin < 1 && systems.length === 0) return "first_visit";

  // New user: <48h or no systems
  if (daysSinceJoin < 2 || systems.length === 0) return "new_user";

  const builtSystems = systems.filter((s) => s.buildStatus === "built");
  const planningSystems = systems.filter((s) => s.buildStatus === "planning" || s.buildStatus === "building");
  const hasComponents = systems.some((s) => hasMeaningfulComponents(s));

  // Living: built system, good health, no urgent upgrades
  if (builtSystems.length > 0 && (healthScore ?? 0) >= 80 && pendingUpgrades === 0) {
    return "living";
  }

  // Upgrade path: built system with pending upgrades
  if (builtSystems.length > 0 && pendingUpgrades > 0) {
    return "upgrade_path";
  }

  // Early builder: planning/building, no meaningful components yet
  if (planningSystems.length > 0 && !hasComponents) {
    return "early_builder";
  }

  // Active builder: has meaningful components, still building
  if (planningSystems.length > 0 && hasComponents && (healthScore ?? 0) < 80) {
    return "active_builder";
  }

  // Default fallback — be conservative: if no components, early_builder
  if (systems.length > 0) {
    return hasComponents ? "active_builder" : "early_builder";
  }

  return "new_user";
}

export function useUserStage(): StageData {
  const { user, profile, authReady } = useAuth();
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [healthScore, setHealthScore] = useState<number | null>(null);
  const [pendingUpgrades, setPendingUpgrades] = useState(0);
  const [totalTrips, setTotalTrips] = useState(0);
  const [communityPosts, setCommunityPosts] = useState(0);
  const [learnModules, setLearnModules] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadSystems = useCallback(() => {
    setSystems(loadAllSystems());
  }, []);

  useEffect(() => {
    loadSystems();
    window.addEventListener("offgrid:setup-saved", loadSystems);
    return () => window.removeEventListener("offgrid:setup-saved", loadSystems);
  }, [loadSystems]);

  useEffect(() => {
    // Guard: only run Supabase queries when auth is fully stable
    if (!user || !authReady) {
      setLoading(false);
      return;
    }
    // Extra guard: ensure user.id is a valid UUID string before using in queries
    if (!user.id || typeof user.id !== "string" || user.id.length < 10) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    async function fetchAll() {
      const activeSystem = systems[0] ?? null;
      const activeId = activeSystem?.id;

      // Health score
      if (activeId) {
        const { data: hData } = await supabase
          .from("health_score_history")
          .select("score")
          .eq("system_id", activeId)
          .eq("user_id", user.id)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!cancelled && hData) setHealthScore(hData.score as number);
      }

      // Pending upgrades
      const { count: upCount } = await supabase
        .from("pending_upgrades")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "pending");
      if (!cancelled) setPendingUpgrades(upCount ?? 0);

      // Total trips
      const { count: tripCount } = await supabase
        .from("trips")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (!cancelled) setTotalTrips(tripCount ?? 0);

      // Community posts
      const { count: postCount } = await supabase
        .from("community_posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (!cancelled) setCommunityPosts(postCount ?? 0);

      // Learn progress
      const { data: profileData } = await supabase
        .from("profiles")
        .select("learn_progress")
        .eq("id", user.id)
        .maybeSingle();
      if (!cancelled) {
        const raw = (profileData as { learn_progress?: unknown } | null)?.learn_progress;
        const arr = Array.isArray(raw) ? (raw as string[]) : [];
        setLearnModules(arr.length);
      }

      if (!cancelled) setLoading(false);
    }

    fetchAll();
    return () => { cancelled = true; };
  }, [user?.id, authReady, systems.length]);

  const daysSinceJoin = useMemo(() => {
    if (!profile?.created_at) return 0;
    return Math.floor((Date.now() - new Date(profile.created_at).getTime()) / 86400000);
  }, [profile?.created_at]);

  const isFirstSession = daysSinceJoin < 2;

  const activeSystem = systems[0] ?? null;
  const buildProgress = computeBuildProgress(activeSystem);
  const hasComponents = systems.some((s) => s.existingComponents?.battery || s.existingComponents?.panels);

  const stage = useMemo(() =>
    detectStage(systems, healthScore, pendingUpgrades, daysSinceJoin, totalTrips, communityPosts, learnModules),
    [systems, healthScore, pendingUpgrades, daysSinceJoin, totalTrips, communityPosts, learnModules]
  );

  const displayStage = useMemo(() => {
    const map: Record<LifecycleStage, string> = {
      first_visit: "Welcome",
      new_user: "Getting Started",
      early_builder: "Building",
      active_builder: "Building",
      upgrade_path: "Upgrading",
      living: "Living Off-Grid",
      power_user: "Power User",
    };
    return map[stage];
  }, [stage]);

  return useMemo(() => ({
    stage,
    displayStage,
    systems,
    activeSystem,
    healthScore,
    buildProgress,
    daysSinceJoin,
    hasComponents,
    pendingUpgrades,
    totalTrips,
    communityPosts,
    learnModulesCompleted: learnModules,
    isFirstSession,
    loading,
  }), [
    stage, displayStage, systems, activeSystem, healthScore, buildProgress,
    daysSinceJoin, hasComponents, pendingUpgrades, totalTrips, communityPosts,
    learnModules, isFirstSession, loading,
  ]);
}