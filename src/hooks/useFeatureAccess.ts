import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";

// ── Feature keys ──────────────────────────────────────────────────────────────
export type FeatureKey =
  // Builder tier features
  | "component_wizard"
  | "build_journal"
  | "upgrade_planner"
  | "project_hub"
  | "wire_diagram"
  | "build_compare"
  | "save_multiple_builds"
  // Traveller tier features
  | "trip_mode"
  | "trip_planner"
  | "campsite_finder"
  | "travel_hub"
  | "live_dashboard"
  | "monitoring_connect"
  | "usage_tracker"
  | "solar_forecast"
  | "offline_packs"
  | "smart_monitoring"
  | "terrain_power"
  // Vanlifer tier features
  | "ai_trip_debrief"
  | "convoy_mode"
  | "partner_discounts"
  | "watt_priority_queue"
  | "morning_briefing_pro"
  | "advanced_analytics"
  // Fleet tier features
  | "white_label"
  | "installer_finder_premium"
  | "multi_rig_dashboard"
  | "team_management"
  // Early access / flag-based
  | "trip_viability"
  | "founding_badge"
  | "early_preview";

// ── Tier rank ─────────────────────────────────────────────────────────────────
export const TIER_RANK: Record<string, number> = {
  scout: 0,
  builder: 1,
  traveller: 2,
  vanlifer: 3,
  fleet: 4,
  installer: 4,
  admin: 99,
};

// ── Tier limits — per-resource creation limits ────────────────────────────────
export const TIER_LIMITS: Record<string, {
  systems: number;
  trips: number;
  locations: number;
  questionsPerMonth: number;
  wattQuestionsPerMonth: number;
  marketplaceListings: number;
}> = {
  scout:     { systems: 1,        trips: 1,        locations: 1,  questionsPerMonth: 3,        wattQuestionsPerMonth: 3,   marketplaceListings: 0 },
  builder:   { systems: 5,        trips: 5,        locations: 5,  questionsPerMonth: Infinity, wattQuestionsPerMonth: 50,  marketplaceListings: 5 },
  traveller: { systems: 10,       trips: Infinity, locations: 10, questionsPerMonth: Infinity, wattQuestionsPerMonth: 100, marketplaceListings: 10 },
  vanlifer:  { systems: Infinity, trips: Infinity, locations: Infinity, questionsPerMonth: Infinity, wattQuestionsPerMonth: Infinity, marketplaceListings: Infinity },
  fleet:     { systems: Infinity, trips: Infinity, locations: Infinity, questionsPerMonth: Infinity, wattQuestionsPerMonth: Infinity, marketplaceListings: Infinity },
  installer: { systems: Infinity, trips: Infinity, locations: Infinity, questionsPerMonth: Infinity, wattQuestionsPerMonth: Infinity, marketplaceListings: Infinity },
  admin:     { systems: Infinity, trips: Infinity, locations: Infinity, questionsPerMonth: Infinity, wattQuestionsPerMonth: Infinity, marketplaceListings: Infinity },
};

// ── Feature map — minimum tier required for each feature ──────────────────────
// null = requires explicit early_access_flags flag (not tier-based)
export const FEATURE_MAP: Record<FeatureKey, { requiredTier: string | null; label: string; upsellCopy: string }> = {
  // Builder
  component_wizard:      { requiredTier: "builder",   label: "Component Wizard",        upsellCopy: "Get exact battery, panel, MPPT and inverter recommendations with Builder." },
  build_journal:         { requiredTier: "builder",   label: "Rig Journal",            upsellCopy: "Log every purchase, install and milestone with Builder." },
  upgrade_planner:       { requiredTier: "builder",   label: "Upgrade Planner",          upsellCopy: "See which upgrade gives the biggest impact per dollar with Builder." },
  project_hub:           { requiredTier: "builder",   label: "Project Hub",              upsellCopy: "Kanban-style task board for your build with Builder." },
  wire_diagram:          { requiredTier: "builder",   label: "Wire Diagram",             upsellCopy: "Generate professional wiring diagrams with Builder." },
  build_compare:         { requiredTier: "builder",   label: "Compare Rigs",           upsellCopy: "Side-by-side comparison of your rigs with Builder." },
  save_multiple_builds:  { requiredTier: "builder",   label: "Multiple Rigs",          upsellCopy: "Save up to 5 builds with Builder, unlimited with Vanlifer." },
  // Traveller
  trip_mode:             { requiredTier: "traveller", label: "Trip Mode",                upsellCopy: "Check if your battery will last before you leave with Traveller." },
  trip_planner:          { requiredTier: "traveller", label: "Trip Planner",             upsellCopy: "Plan multi-stop trips with power budgets and weather alerts with Traveller." },
  campsite_finder:       { requiredTier: "traveller", label: "Campsite Finder",          upsellCopy: "Find campsites filtered by solar score and legal status with Traveller." },
  travel_hub:            { requiredTier: "traveller", label: "Travel Hub",               upsellCopy: "Your adventure command centre — maps, pins and journals with Traveller." },
  live_dashboard:        { requiredTier: "traveller", label: "Live Dashboard",           upsellCopy: "See your battery, solar and loads in real time with Traveller." },
  monitoring_connect:    { requiredTier: "traveller", label: "Connect Monitoring",       upsellCopy: "Connect Victron, Renogy or other monitoring devices with Traveller." },
  usage_tracker:         { requiredTier: "traveller", label: "Usage Tracker",            upsellCopy: "Track actual energy usage over time with Traveller." },
  solar_forecast:        { requiredTier: "traveller", label: "Solar Forecast",           upsellCopy: "7-day solar yield prediction with weather derate with Traveller." },
  offline_packs:         { requiredTier: "traveller", label: "Offline Packs",            upsellCopy: "Download guides, calculators and campsite data for offline use with Traveller." },
  smart_monitoring:      { requiredTier: "traveller", label: "Smart Monitoring",         upsellCopy: "Advanced monitoring predictions and anomaly detection with Traveller." },
  terrain_power:         { requiredTier: "traveller", label: "Terrain-Aware Power",      upsellCopy: "See how mountain routes affect your battery drain with Traveller." },
  // Vanlifer
  ai_trip_debrief:       { requiredTier: "vanlifer",  label: "AI Trip Debrief",          upsellCopy: "Post-trip AI analysis and recommendations with Vanlifer." },
  convoy_mode:           { requiredTier: "vanlifer",  label: "Convoy Mode",              upsellCopy: "Group trip sharing and coordination with Vanlifer." },
  partner_discounts:     { requiredTier: "vanlifer",  label: "Partner Discounts",        upsellCopy: "Exclusive partner pricing from Victron, Renogy and more with Vanlifer." },
  watt_priority_queue:   { requiredTier: "vanlifer",  label: "Watt Priority Queue",      upsellCopy: "Priority AI responses with no queue with Vanlifer." },
  morning_briefing_pro:  { requiredTier: "vanlifer",  label: "Morning Briefing Pro",     upsellCopy: "Personalised daily briefing with weather, solar and trip intel with Vanlifer." },
  advanced_analytics:  { requiredTier: "vanlifer",  label: "Advanced Analytics",       upsellCopy: "Deep dive into your energy patterns and system performance with Vanlifer." },
  // Fleet
  white_label:           { requiredTier: "fleet",     label: "White-Label PDFs",         upsellCopy: "Branded PDF exports for clients with Fleet." },
  installer_finder_premium: { requiredTier: "fleet",  label: "Installer Directory Pro",  upsellCopy: "Premium installer directory listing with Fleet." },
  multi_rig_dashboard:   { requiredTier: "fleet",     label: "Multi-Rig Dashboard",      upsellCopy: "Manage multiple rigs from a single dashboard with Fleet." },
  team_management:       { requiredTier: "fleet",     label: "Team Management",          upsellCopy: "Invite team members with role-based access with Fleet." },
  // Flag-based
  trip_viability:        { requiredTier: null,        label: "Trip Viability",           upsellCopy: "Early access feature — check back soon." },
  founding_badge:        { requiredTier: null,        label: "Founding Badge",           upsellCopy: "Exclusive to founding members." },
  early_preview:         { requiredTier: null,        label: "Early Preview",            upsellCopy: "Early access feature — check back soon." },
};

// ── Early access feature type (legacy compat) ─────────────────────────────────
export type EarlyFeature = FeatureKey;

// ── Result type ───────────────────────────────────────────────────────────────
export interface FeatureAccessResult {
  /** Can this user access the feature? */
  canAccess: boolean;
  /** Access is from tier level */
  tierAccess: boolean;
  /** Access is from explicit early_access_flags */
  flagAccess: boolean;
  /** User's current tier */
  userTier: string;
  /** User's current tier rank */
  userRank: number;
  /** Minimum tier required */
  requiredTier: string | null;
  /** Minimum tier rank needed */
  requiredRank: number;
  /** Feature is gated but user can see a preview/teaser */
  canPreview: boolean;
  /** Human-readable upsell copy */
  upsellCopy: string;
  /** Feature label */
  featureLabel: string;
}

// ── Legacy dashboard type (no-argument mode) ───────────────────────────────────
export interface LegacyFeatureAccess {
  isLoggedIn: boolean;
  role: string;
  userTier: string;
  userRank: number;
  canAccess: boolean;
  tierAccess: boolean;
  flagAccess: boolean;
  requiredTier: string | null;
  requiredRank: number;
  canPreview: boolean;
  upsellCopy: string;
  featureLabel: string;
  // Convenience flags for common feature checks
  canUseTripMode: boolean;
  canUseOwnBuildJournal: boolean;
  canSaveQuotes: boolean;
  canSubmitPrice: boolean;
  canUseMonitoring: boolean;
  canUseUpgradePlanner: boolean;
  canUseUsageTracker: boolean;
  canUseTripPlanner: boolean;
  canUseCampsiteFinder: boolean;
  canUseTravelHub: boolean;
  canUseLiveDashboard: boolean;
  canUseSolarForecast: boolean;
  canUseOfflinePacks: boolean;
  canUseSmartMonitoring: boolean;
  canUseTerrainPower: boolean;
  canUseAITripDebrief: boolean;
  canUseConvoyMode: boolean;
  canUsePartnerDiscounts: boolean;
  canUseWattPriorityQueue: boolean;
  canUseMorningBriefingPro: boolean;
  canUseAdvancedAnalytics: boolean;
  canUseWhiteLabel: boolean;
  canUseInstallerFinderPremium: boolean;
  canUseMultiRigDashboard: boolean;
  canUseTeamManagement: boolean;
  canUseTripViability: boolean;
  canUseFoundingBadge: boolean;
  canUseEarlyPreview: boolean;
  canUseComponentWizard: boolean;
  canUseBuildCompare: boolean;
  canUseSaveMultipleBuilds: boolean;
  canUseProjectHub: boolean;
  canUseWireDiagram: boolean;
  // Tier limits
  maxQuestionsPerMonth: number | null;
  maxWattQuestionsPerMonth: number | null;
  maxSystems: number | null;
  maxTrips: number | null;
  maxLocations: number | null;
  maxMarketplaceListings: number | null;
  maxLoads: number | null;
}

// ── Main hook ─────────────────────────────────────────────────────────────────
export function useFeatureAccess(feature: FeatureKey): FeatureAccessResult;
export function useFeatureAccess(): LegacyFeatureAccess;
export function useFeatureAccess(feature?: FeatureKey): FeatureAccessResult | LegacyFeatureAccess {
  const { user, profile } = useAuth();

  return useMemo(() => {
    const userTier = (profile?.role as string) ?? "scout";
    const userRank = TIER_RANK[userTier] ?? 0;
    const isAdmin = userTier === "admin";
    const isLoggedIn = !!user;
    const flags = (profile as Record<string, unknown>)?.early_access_flags as Record<string, boolean> | null;

    // Single-feature mode
    if (feature) {
      const featureDef = FEATURE_MAP[feature];
      const requiredTier = featureDef?.requiredTier ?? null;
      const requiredRank = requiredTier ? (TIER_RANK[requiredTier] ?? 99) : 99;
      const tierAccess = userRank >= requiredRank;
      const flagAccess = flags?.[feature] === true;
      const canAccess = isAdmin || tierAccess || flagAccess;
      const canPreview = !canAccess && (userRank >= requiredRank - 1);

      return {
        canAccess,
        tierAccess: isAdmin ? true : tierAccess,
        flagAccess: isAdmin ? false : flagAccess,
        userTier,
        userRank,
        requiredTier,
        requiredRank,
        canPreview,
        upsellCopy: featureDef?.upsellCopy ?? "Upgrade to access this feature.",
        featureLabel: featureDef?.label ?? feature,
      };
    }

    // Dashboard mode (no argument) — returns legacy flat object
    const tierLimits = TIER_LIMITS[userTier] ?? TIER_LIMITS.scout;

    const checkFeature = (key: FeatureKey): boolean => {
      const featureDef = FEATURE_MAP[key];
      const requiredTier = featureDef?.requiredTier ?? null;
      const requiredRank = requiredTier ? (TIER_RANK[requiredTier] ?? 99) : 99;
      const tierAccess = userRank >= requiredRank;
      const flagAccess = flags?.[key] === true;
      return isAdmin || tierAccess || flagAccess;
    };

    const result: LegacyFeatureAccess = {
      isLoggedIn,
      role: userTier,
      userTier,
      userRank,
      canAccess: false,
      tierAccess: false,
      flagAccess: false,
      requiredTier: null,
      requiredRank: 99,
      canPreview: false,
      upsellCopy: "Upgrade to access this feature.",
      featureLabel: "dashboard",
      // Convenience flags
      canUseTripMode: checkFeature("trip_mode"),
      canUseOwnBuildJournal: checkFeature("build_journal"),
      canSaveQuotes: checkFeature("save_multiple_builds"),
      canSubmitPrice: checkFeature("save_multiple_builds"),
      canUseMonitoring: checkFeature("monitoring_connect"),
      canUseUpgradePlanner: checkFeature("upgrade_planner"),
      canUseUsageTracker: checkFeature("usage_tracker"),
      canUseTripPlanner: checkFeature("trip_planner"),
      canUseCampsiteFinder: checkFeature("campsite_finder"),
      canUseTravelHub: checkFeature("travel_hub"),
      canUseLiveDashboard: checkFeature("live_dashboard"),
      canUseSolarForecast: checkFeature("solar_forecast"),
      canUseOfflinePacks: checkFeature("offline_packs"),
      canUseSmartMonitoring: checkFeature("smart_monitoring"),
      canUseTerrainPower: checkFeature("terrain_power"),
      canUseAITripDebrief: checkFeature("ai_trip_debrief"),
      canUseConvoyMode: checkFeature("convoy_mode"),
      canUsePartnerDiscounts: checkFeature("partner_discounts"),
      canUseWattPriorityQueue: checkFeature("watt_priority_queue"),
      canUseMorningBriefingPro: checkFeature("morning_briefing_pro"),
      canUseAdvancedAnalytics: checkFeature("advanced_analytics"),
      canUseWhiteLabel: checkFeature("white_label"),
      canUseInstallerFinderPremium: checkFeature("installer_finder_premium"),
      canUseMultiRigDashboard: checkFeature("multi_rig_dashboard"),
      canUseTeamManagement: checkFeature("team_management"),
      canUseTripViability: checkFeature("trip_viability"),
      canUseFoundingBadge: checkFeature("founding_badge"),
      canUseEarlyPreview: checkFeature("early_preview"),
      canUseComponentWizard: checkFeature("component_wizard"),
      canUseBuildCompare: checkFeature("build_compare"),
      canUseSaveMultipleBuilds: checkFeature("save_multiple_builds"),
      canUseProjectHub: checkFeature("project_hub"),
      canUseWireDiagram: checkFeature("wire_diagram"),
      // Limits
      maxQuestionsPerMonth: tierLimits.questionsPerMonth === Infinity ? null : tierLimits.questionsPerMonth,
      maxWattQuestionsPerMonth: tierLimits.wattQuestionsPerMonth === Infinity ? null : tierLimits.wattQuestionsPerMonth,
      maxSystems: tierLimits.systems === Infinity ? null : tierLimits.systems,
      maxTrips: tierLimits.trips === Infinity ? null : tierLimits.trips,
      maxLocations: tierLimits.locations === Infinity ? null : tierLimits.locations,
      maxMarketplaceListings: tierLimits.marketplaceListings === Infinity ? null : tierLimits.marketplaceListings,
      maxLoads: null, // not tracked in TIER_LIMITS, callers can set their own
    };

    return result;
  }, [profile, user, feature]);
}

/** Batch check multiple features at once */
export function useFeatureAccessMap(features: FeatureKey[]): Record<FeatureKey, FeatureAccessResult> {
  const { profile } = useAuth();

  return useMemo(() => {
    const results = {} as Record<FeatureKey, FeatureAccessResult>;
    const userTier = (profile?.role as string) ?? "scout";
    const userRank = TIER_RANK[userTier] ?? 0;
    const isAdmin = userTier === "admin";
    const flags = (profile as Record<string, unknown>)?.early_access_flags as Record<string, boolean> | null;

    for (const feature of features) {
      const featureDef = FEATURE_MAP[feature];
      const requiredTier = featureDef?.requiredTier ?? null;
      const requiredRank = requiredTier ? (TIER_RANK[requiredTier] ?? 99) : 99;
      const tierAccess = userRank >= requiredRank;
      const flagAccess = flags?.[feature] === true;
      const canAccess = isAdmin || tierAccess || flagAccess;
      const canPreview = !canAccess && (userRank >= requiredRank - 1);

      results[feature] = {
        canAccess,
        tierAccess: isAdmin ? true : tierAccess,
        flagAccess: isAdmin ? false : flagAccess,
        userTier,
        userRank,
        requiredTier,
        requiredRank,
        canPreview,
        upsellCopy: featureDef?.upsellCopy ?? "Upgrade to access this feature.",
        featureLabel: featureDef?.label ?? feature,
      };
    }

    return results;
  }, [profile, features]);
}

/** Check if user is within their tier's resource limits */
export function useResourceLimit(resource: keyof typeof TIER_LIMITS[string], currentCount: number): {
  withinLimit: boolean;
  limit: number;
  remaining: number;
  percentUsed: number;
} {
  const { profile } = useAuth();
  const userTier = (profile?.role as string) ?? "scout";
  const tierLimits = TIER_LIMITS[userTier] ?? TIER_LIMITS.scout;
  const limit = tierLimits[resource] as number;
  const withinLimit = currentCount < limit;
  const remaining = Math.max(0, limit === Infinity ? Infinity : limit - currentCount);
  const percentUsed = limit === Infinity ? 0 : Math.min(100, Math.round((currentCount / limit) * 100));

  return { withinLimit, limit, remaining, percentUsed };
}