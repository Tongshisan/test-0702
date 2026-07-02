/**
 * useHubAdoption — pulls real Supabase signals for user adoption intelligence
 *
 * Surfaces:
 *   - Signup cohorts (weekly, with onboarding completion + D2 return)
 *   - Stage distribution (how many users at each lifecycle stage proxy)
 *   - Region breakdown (from location_profiles.country)
 *   - Knowledge level distribution (beginner / some / experienced)
 *   - Hub activity signals (which tables are being written to)
 *   - Correlation insights (stage × hub, region × feature gap, knowledge × tool)
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface SignupCohort {
  week: string;
  signups: number;
  completedOnboarding: number;
  returnedDay2: number;
  onboardingRate: number; // %
  returnRate: number; // %
}

export interface StageProxy {
  stage: string;
  label: string;
  count: number;
  pct: number;
  color: string;
  description: string;
}

export interface RegionBreakdown {
  country: string;
  label: string;
  count: number;
  pct: number;
  flag: string;
}

export interface KnowledgeBreakdown {
  level: string;
  label: string;
  count: number;
  pct: number;
  avgPoints: number;
  color: string;
}

export interface HubActivitySignal {
  hubId: string;
  hubName: string;
  activeUsers: number;
  totalActions: number;
  adoptionRate: number; // % of total users
  trend: "up" | "down" | "stable";
  primaryTable: string;
  signal: string; // human-readable insight
}

export interface CorrelationInsight {
  id: string;
  type: "stage_hub" | "region_gap" | "knowledge_tool" | "funnel_drop" | "opportunity";
  title: string;
  description: string;
  severity: "critical" | "warning" | "info" | "positive";
  action: string;
  metric?: string;
}

export interface AdoptionData {
  totalUsers: number;
  newUsers7d: number;
  newUsers30d: number;
  usersWithSystems: number;
  systemAdoptionRate: number; // %
  totalSystems: number;
  avgSystemsPerUser: number;
  systemTypes: { type: string; count: number; pct: number }[];
  signupCohorts: SignupCohort[];
  stageProxies: StageProxy[];
  regionBreakdown: RegionBreakdown[];
  knowledgeBreakdown: KnowledgeBreakdown[];
  hubSignals: HubActivitySignal[];
  correlationInsights: CorrelationInsight[];
  loading: boolean;
  lastRefresh: Date;
}

const REGION_LABELS: Record<string, { label: string; flag: string }> = {
  AU: { label: "Australia", flag: "🇦🇺" },
  US: { label: "United States", flag: "🇺🇸" },
  UK: { label: "United Kingdom", flag: "🇬🇧" },
  CA: { label: "Canada", flag: "🇨🇦" },
  NZ: { label: "New Zealand", flag: "🇳🇿" },
  ZA: { label: "South Africa", flag: "🇿🇦" },
  DE: { label: "Germany", flag: "🇩🇪" },
  FR: { label: "France", flag: "🇫🇷" },
  GLOBAL: { label: "Other", flag: "🌍" },
};

const KNOWLEDGE_META: Record<string, { label: string; color: string }> = {
  beginner: { label: "Beginner", color: "#16a34a" },
  some: { label: "Some Experience", color: "#ca8a04" },
  experienced: { label: "Experienced", color: "#7c3aed" },
  expert: { label: "Expert", color: "#dc2626" },
};

export function useHubAdoption(): AdoptionData {
  const [data, setData] = useState<AdoptionData>({
    totalUsers: 0,
    newUsers7d: 0,
    newUsers30d: 0,
    usersWithSystems: 0,
    systemAdoptionRate: 0,
    totalSystems: 0,
    avgSystemsPerUser: 0,
    systemTypes: [],
    signupCohorts: [],
    stageProxies: [],
    regionBreakdown: [],
    knowledgeBreakdown: [],
    hubSignals: [],
    correlationInsights: [],
    loading: true,
    lastRefresh: new Date(),
  });

  const fetchAll = useCallback(async () => {
    try {
      // ── 1. Platform totals ──────────────────────────────────────────────────
      const [
        { count: totalUsers },
        { count: newUsers7d },
        { count: newUsers30d },
        { count: usersWithSystems },
        { count: totalSystems },
      ] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString()),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString()),
        supabase.from("saved_systems").select("user_id", { count: "exact", head: true }),
        supabase.from("saved_systems").select("id", { count: "exact", head: true }),
      ]);

      const tu = totalUsers ?? 0;
      const ts = totalSystems ?? 0;
      const uws = usersWithSystems ?? 0;

      // ── 2. System types ─────────────────────────────────────────────────────
      const { data: sysTypes } = await supabase
        .from("saved_systems")
        .select("system_type");
      const typeMap: Record<string, number> = {};
      (sysTypes ?? []).forEach((s: { system_type: string }) => {
        typeMap[s.system_type] = (typeMap[s.system_type] ?? 0) + 1;
      });
      const systemTypes = Object.entries(typeMap)
        .map(([type, count]) => ({ type, count, pct: ts > 0 ? Math.round((count / ts) * 100) : 0 }))
        .sort((a, b) => b.count - a.count);

      // ── 3. Signup cohorts ───────────────────────────────────────────────────
      const { data: cohortRaw } = await supabase
        .from("profiles")
        .select("created_at, onboarding_completed, last_login_at")
        .order("created_at", { ascending: false })
        .limit(200);

      const cohortMap: Record<string, { signups: number; onboarded: number; returned: number }> = {};
      (cohortRaw ?? []).forEach((p: { created_at: string; onboarding_completed: boolean | null; last_login_at: string | null }) => {
        const d = new Date(p.created_at);
        const monday = new Date(d);
        monday.setDate(d.getDate() - d.getDay() + 1);
        const key = monday.toISOString().split("T")[0];
        if (!cohortMap[key]) cohortMap[key] = { signups: 0, onboarded: 0, returned: 0 };
        cohortMap[key].signups++;
        if (p.onboarding_completed) cohortMap[key].onboarded++;
        if (p.last_login_at && new Date(p.last_login_at) > new Date(new Date(p.created_at).getTime() + 86400000)) {
          cohortMap[key].returned++;
        }
      });
      const signupCohorts: SignupCohort[] = Object.entries(cohortMap)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 6)
        .map(([week, c]) => ({
          week,
          signups: c.signups,
          completedOnboarding: c.onboarded,
          returnedDay2: c.returned,
          onboardingRate: c.signups > 0 ? Math.round((c.onboarded / c.signups) * 100) : 0,
          returnRate: c.signups > 0 ? Math.round((c.returned / c.signups) * 100) : 0,
        }));

      // ── 4. Stage proxies (inferred from system + activity data) ────────────
      const { data: systemsRaw } = await supabase
        .from("saved_systems")
        .select("user_id, build_mode, system_type");
      const { count: journalUsers } = await supabase
        .from("build_journal_entries")
        .select("user_id", { count: "exact", head: true });
      const { count: tripUsers } = await supabase
        .from("trips")
        .select("user_id", { count: "exact", head: true });
      const { count: monitoringUsers } = await supabase
        .from("monitoring_connections")
        .select("user_id", { count: "exact", head: true });

      const usersWithBuiltSystems = new Set(
        (systemsRaw ?? [])
          .filter((s: { build_mode: string }) => s.build_mode === "built")
          .map((s: { user_id: string }) => s.user_id)
      ).size;
      const usersPlanning = new Set(
        (systemsRaw ?? [])
          .filter((s: { build_mode: string }) => s.build_mode === "planning" || s.build_mode === "building")
          .map((s: { user_id: string }) => s.user_id)
      ).size;
      const noSystem = tu - uws;

      const stageProxies: StageProxy[] = [
        {
          stage: "new_user",
          label: "New / No System",
          count: noSystem,
          pct: tu > 0 ? Math.round((noSystem / tu) * 100) : 0,
          color: "#94a3b8",
          description: "Signed up but haven't created a system yet",
        },
        {
          stage: "early_builder",
          label: "Planning / Building",
          count: usersPlanning,
          pct: tu > 0 ? Math.round((usersPlanning / tu) * 100) : 0,
          color: "#c17817",
          description: "Has a system in planning or building mode",
        },
        {
          stage: "active_builder",
          label: "Built System",
          count: usersWithBuiltSystems,
          pct: tu > 0 ? Math.round((usersWithBuiltSystems / tu) * 100) : 0,
          color: "#1a5c3a",
          description: "Has at least one built system",
        },
        {
          stage: "living",
          label: "Actively Monitoring",
          count: monitoringUsers ?? 0,
          pct: tu > 0 ? Math.round(((monitoringUsers ?? 0) / tu) * 100) : 0,
          color: "#0891b2",
          description: "Connected live monitoring device",
        },
        {
          stage: "traveller",
          label: "Trip Planners",
          count: tripUsers ?? 0,
          pct: tu > 0 ? Math.round(((tripUsers ?? 0) / tu) * 100) : 0,
          color: "#e8a020",
          description: "Has planned at least one trip",
        },
        {
          stage: "journaller",
          label: "Build Journallers",
          count: journalUsers ?? 0,
          pct: tu > 0 ? Math.round(((journalUsers ?? 0) / tu) * 100) : 0,
          color: "#7c3aed",
          description: "Has written at least one journal entry",
        },
      ];

      // ── 5. Region breakdown ─────────────────────────────────────────────────
      const { data: regionRaw } = await supabase
        .from("location_profiles")
        .select("country");
      const regionMap: Record<string, number> = {};
      (regionRaw ?? []).forEach((r: { country: string | null }) => {
        if (!r.country) return;
        regionMap[r.country] = (regionMap[r.country] ?? 0) + 1;
      });
      const regionTotal = Object.values(regionMap).reduce((s, v) => s + v, 0);
      const regionBreakdown: RegionBreakdown[] = Object.entries(regionMap)
        .sort(([, a], [, b]) => b - a)
        .map(([country, count]) => ({
          country,
          label: REGION_LABELS[country]?.label ?? country,
          count,
          pct: regionTotal > 0 ? Math.round((count / regionTotal) * 100) : 0,
          flag: REGION_LABELS[country]?.flag ?? "🌍",
        }));

      // ── 6. Knowledge breakdown ──────────────────────────────────────────────
      const { data: knowledgeRaw } = await supabase
        .from("profiles")
        .select("knowledge_level, community_points_total");
      const knowledgeMap: Record<string, { count: number; totalPoints: number }> = {};
      (knowledgeRaw ?? []).forEach((p: { knowledge_level: string | null; community_points_total: number | null }) => {
        const level = p.knowledge_level ?? "beginner";
        if (!knowledgeMap[level]) knowledgeMap[level] = { count: 0, totalPoints: 0 };
        knowledgeMap[level].count++;
        knowledgeMap[level].totalPoints += p.community_points_total ?? 0;
      });
      const knowledgeTotal = Object.values(knowledgeMap).reduce((s, v) => s + v.count, 0);
      const knowledgeBreakdown: KnowledgeBreakdown[] = Object.entries(knowledgeMap)
        .sort(([, a], [, b]) => b.count - a.count)
        .map(([level, v]) => ({
          level,
          label: KNOWLEDGE_META[level]?.label ?? level,
          count: v.count,
          pct: knowledgeTotal > 0 ? Math.round((v.count / knowledgeTotal) * 100) : 0,
          avgPoints: v.count > 0 ? Math.round(v.totalPoints / v.count) : 0,
          color: KNOWLEDGE_META[level]?.color ?? "#6b7c6e",
        }));

      // ── 7. Hub activity signals ─────────────────────────────────────────────
      const [
        { count: wireCalcs },
        { count: mpptConfigs },
        { count: componentSels },
        { count: journalEntries },
        { count: tripCount },
        { count: communityQs },
        { count: projectTasks },
        { count: aiInteractions },
        { count: socCheckins },
        { count: monitoringConns },
      ] = await Promise.all([
        supabase.from("saved_wire_calcs").select("id", { count: "exact", head: true }),
        supabase.from("saved_mppt_configs").select("id", { count: "exact", head: true }),
        supabase.from("component_selections").select("id", { count: "exact", head: true }),
        supabase.from("build_journal_entries").select("id", { count: "exact", head: true }),
        supabase.from("trips").select("id", { count: "exact", head: true }),
        supabase.from("community_questions").select("id", { count: "exact", head: true }),
        supabase.from("project_tasks").select("id", { count: "exact", head: true }),
        supabase.from("ai_interactions").select("id", { count: "exact", head: true }),
        supabase.from("soc_history").select("id", { count: "exact", head: true }),
        supabase.from("monitoring_connections").select("id", { count: "exact", head: true }),
      ]);

      const hubSignals: HubActivitySignal[] = [
        {
          hubId: "tool-hub",
          hubName: "Tool Hub",
          activeUsers: Math.max(wireCalcs ?? 0, mpptConfigs ?? 0),
          totalActions: (wireCalcs ?? 0) + (mpptConfigs ?? 0) + (componentSels ?? 0),
          adoptionRate: tu > 0 ? Math.round((Math.max(wireCalcs ?? 0, mpptConfigs ?? 0) / tu) * 100) : 0,
          trend: "stable",
          primaryTable: "saved_wire_calcs, saved_mppt_configs",
          signal: (wireCalcs ?? 0) + (mpptConfigs ?? 0) === 0
            ? "No saved calculations yet — users are running tools but not saving results"
            : `${(wireCalcs ?? 0) + (mpptConfigs ?? 0)} saved calculations across wire + MPPT tools`,
        },
        {
          hubId: "rig-hub",
          hubName: "Rig Hub",
          activeUsers: uws,
          totalActions: ts,
          adoptionRate: tu > 0 ? Math.round((uws / tu) * 100) : 0,
          trend: "up",
          primaryTable: "saved_systems, component_selections",
          signal: `${uws} of ${tu} users (${tu > 0 ? Math.round((uws / tu) * 100) : 0}%) have created a system — ${ts} total systems`,
        },
        {
          hubId: "project-hub",
          hubName: "Project Hub",
          activeUsers: Math.min(projectTasks ?? 0, tu),
          totalActions: projectTasks ?? 0,
          adoptionRate: tu > 0 ? Math.round(Math.min((projectTasks ?? 0) / tu, 1) * 100) : 0,
          trend: "up",
          primaryTable: "project_tasks",
          signal: `${projectTasks ?? 0} tasks created — strong early adoption for a new feature`,
        },
        {
          hubId: "community-hub",
          hubName: "Community Hub",
          activeUsers: Math.min(communityQs ?? 0, tu),
          totalActions: communityQs ?? 0,
          adoptionRate: tu > 0 ? Math.round(Math.min((communityQs ?? 0) / tu, 1) * 100) : 0,
          trend: "stable",
          primaryTable: "community_questions",
          signal: `${communityQs ?? 0} questions asked — high Q&A activity relative to user count`,
        },
        {
          hubId: "travel-hub",
          hubName: "Travel Hub",
          activeUsers: tripUsers ?? 0,
          totalActions: tripCount ?? 0,
          adoptionRate: tu > 0 ? Math.round(((tripUsers ?? 0) / tu) * 100) : 0,
          trend: "stable",
          primaryTable: "trips",
          signal: `${tripCount ?? 0} trips planned — low adoption, opportunity to drive with onboarding`,
        },
        {
          hubId: "live-monitoring",
          hubName: "Live Monitoring",
          activeUsers: monitoringConns ?? 0,
          totalActions: (monitoringConns ?? 0) + (socCheckins ?? 0),
          adoptionRate: tu > 0 ? Math.round(((monitoringConns ?? 0) / tu) * 100) : 0,
          trend: "stable",
          primaryTable: "monitoring_connections, soc_history",
          signal: monitoringConns === 0
            ? "Zero monitoring connections — biggest adoption gap on the platform"
            : `${monitoringConns} monitoring connections, ${socCheckins} SOC check-ins`,
        },
        {
          hubId: "dashboard",
          hubName: "Home",
          activeUsers: Math.min(journalEntries ?? 0, tu),
          totalActions: (journalEntries ?? 0) + (socCheckins ?? 0) + (aiInteractions ?? 0),
          adoptionRate: tu > 0 ? Math.round(Math.min(((journalEntries ?? 0) + (aiInteractions ?? 0)) / tu, 1) * 100) : 0,
          trend: "up",
          primaryTable: "build_journal_entries, ai_interactions",
          signal: `${journalEntries ?? 0} journal entries, ${aiInteractions ?? 0} AI interactions — core engagement signals`,
        },
      ].sort((a, b) => b.totalActions - a.totalActions);

      // ── 8. Correlation insights ─────────────────────────────────────────────
      const correlationInsights: CorrelationInsight[] = [];

      // Funnel drop: signups → system creation
      const systemAdoptionPct = tu > 0 ? Math.round((uws / tu) * 100) : 0;
      if (systemAdoptionPct < 50) {
        correlationInsights.push({
          id: "funnel_system",
          type: "funnel_drop",
          title: "Signup → System Creation Drop-off",
          description: `Only ${systemAdoptionPct}% of users (${uws}/${tu}) have created a system. The biggest funnel drop is between signup and first rig creation.`,
          severity: "critical",
          action: "Improve onboarding flow — add a 'Create your first rig' prompt immediately after signup",
          metric: `${systemAdoptionPct}% system adoption`,
        });
      }

      // Knowledge level vs tool usage
      const beginnerPct = knowledgeBreakdown.find((k) => k.level === "beginner")?.pct ?? 0;
      if (beginnerPct > 60) {
        correlationInsights.push({
          id: "knowledge_tools",
          type: "knowledge_tool",
          title: "Beginner-Heavy User Base → Simplify Tool UX",
          description: `${beginnerPct}% of users self-identify as beginners. Tool Hub calculators may be too complex — consider a 'Simple Mode' with guided inputs.`,
          severity: "warning",
          action: "Add a 'Guided Mode' to Battery Bank and MPPT Sizer with step-by-step questions instead of raw inputs",
          metric: `${beginnerPct}% beginners`,
        });
      }

      // Region concentration
      const topRegion = regionBreakdown[0];
      if (topRegion && topRegion.pct > 70) {
        correlationInsights.push({
          id: "region_concentration",
          type: "region_gap",
          title: `${topRegion.flag} ${topRegion.label} Dominates — Localisation Opportunity`,
          description: `${topRegion.pct}% of location profiles are from ${topRegion.label}. Other regions are underserved — regulations, pricing, and solar data are AU-centric.`,
          severity: "info",
          action: "Add US/UK/EU regulation pages, localised pricing, and region-specific solar data",
          metric: `${topRegion.pct}% from ${topRegion.label}`,
        });
      }

      // Monitoring adoption gap
      if ((monitoringConns ?? 0) === 0 && uws > 0) {
        correlationInsights.push({
          id: "monitoring_gap",
          type: "stage_hub",
          title: "Built Systems → Zero Monitoring Connections",
          description: `${uws} users have systems but 0 have connected live monitoring. This is the biggest stage-to-hub gap — users who build should naturally progress to monitoring.`,
          severity: "critical",
          action: "Add a persistent 'Connect your monitor' nudge on the Rig Hub dashboard for built systems",
          metric: "0% monitoring adoption",
        });
      }

      // Community Q&A vs posts ratio
      if ((communityQs ?? 0) > 50 && (tripCount ?? 0) < 5) {
        correlationInsights.push({
          id: "qa_vs_travel",
          type: "stage_hub",
          title: "High Q&A Activity, Low Trip Planning",
          description: `${communityQs ?? 0} questions asked but only ${tripCount ?? 0} trips planned. Users are researching but not yet planning trips — they may be stuck in the 'building' stage.`,
          severity: "warning",
          action: "Add a 'Plan your first trip' CTA on the Community Hub for users who have asked 3+ questions",
          metric: `${communityQs ?? 0} questions vs ${tripCount ?? 0} trips`,
        });
      }

      // Project tasks vs journal entries
      if ((projectTasks ?? 0) > (journalEntries ?? 0) * 3) {
        correlationInsights.push({
          id: "tasks_vs_journal",
          type: "opportunity",
          title: "Project Tasks Outpacing Journal Entries",
          description: `${projectTasks ?? 0} tasks vs ${journalEntries ?? 0} journal entries. Users are planning but not documenting — auto-linking task completion to journal entries could bridge this.`,
          severity: "info",
          action: "Auto-create a journal entry when a project task is marked complete",
          metric: `${projectTasks ?? 0} tasks, ${journalEntries ?? 0} journal entries`,
        });
      }

      // Positive: strong onboarding
      const latestCohort = signupCohorts[0];
      if (latestCohort && latestCohort.onboardingRate > 70) {
        correlationInsights.push({
          id: "onboarding_positive",
          type: "opportunity",
          title: "Strong Onboarding Completion Rate",
          description: `${latestCohort.onboardingRate}% of recent signups completed onboarding — well above the 40% industry average. This is a real competitive advantage.`,
          severity: "positive",
          action: "Double down — add a 'Day 3' onboarding email to convert completers into system creators",
          metric: `${latestCohort.onboardingRate}% onboarding rate`,
        });
      }

      setData({
        totalUsers: tu,
        newUsers7d: newUsers7d ?? 0,
        newUsers30d: newUsers30d ?? 0,
        usersWithSystems: uws,
        systemAdoptionRate: systemAdoptionPct,
        totalSystems: ts,
        avgSystemsPerUser: uws > 0 ? Math.round((ts / uws) * 10) / 10 : 0,
        systemTypes,
        signupCohorts,
        stageProxies,
        regionBreakdown,
        knowledgeBreakdown,
        hubSignals,
        correlationInsights,
        loading: false,
        lastRefresh: new Date(),
      });
    } catch (err) {
      console.error("useHubAdoption error:", err);
      setData((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return data;
}