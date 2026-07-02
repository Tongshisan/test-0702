/**
 * useHealth — Unified health monitoring hook
 * Consolidates: useHealthInsights + useHealthScoreHistory + useRigHealthScore
 *             + useSecurityHealthScore + useLiveMonitoring + useMonitoringAnomalies
 *             + usePredictiveAlerts + usePredictiveSafety
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { deriveExistingComponents } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";

// ── Re-export types from individual hooks ──────────────────────────────────
export type { HealthInsight, InsightFilters } from "./useHealthInsights";
export type { HealthScoreSnapshot } from "./useHealthScoreHistory";
export type { RigHealthScore, HealthScoreItem } from "./useRigHealthScore";
export type { SecurityHealthScore } from "./useSecurityHealthScore";
export type {
  MonitoringProvider,
  MonitoringConnection,
  LiveReading,
  UseLiveMonitoringReturn,
  PROVIDER_META,
} from "./useLiveMonitoring";
export type { MonitoringAnomaly } from "./useMonitoringAnomalies";
export type { PredictiveAlert } from "./usePredictiveAlerts";

// ── Rig Health Score (inline to avoid circular deps) ─────────────────────────

export interface HealthScoreItem {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  isComplete: boolean;
  unlocks: string;
}

export interface RigHealthScore {
  total: number;
  grade: string;
  color: string;
  label: string;
  items: HealthScoreItem[];
  nextBestAction: { label: string; action: string; pointsGain: number } | null;
}

export function calculateRigHealthScore(
  system: OffGridSystem | null,
  locationProfiles: LocationProfile[],
  hasLoads: boolean,
  dailyLoadWh?: number,
): RigHealthScore {
  if (!system) {
    return {
      total: 0,
      grade: "D",
      color: "#ef4444",
      label: "No rig",
      items: [],
      nextBestAction: { label: "Create your rig", action: "/wizard", pointsGain: 40 },
    };
  }

  const ec = deriveExistingComponents(system);
  const hasLocation = locationProfiles.some((p) => p.systemId === system.id);
  const activeLoc = locationProfiles.find((p) => p.id === system.activeLocationProfileId);

  // Granular loads score based on dailyLoadWh
  let loadsPoints = 0;
  if (hasLoads && dailyLoadWh != null) {
    if (dailyLoadWh >= 1000) loadsPoints = 15;
    else if (dailyLoadWh >= 200) loadsPoints = 10;
    else loadsPoints = 5;
  } else if (hasLoads) {
    loadsPoints = 10; // fallback when dailyLoadWh not provided
  }

  const items: HealthScoreItem[] = [
    { id: "identity", label: "Rig identity", points: system.name && system.type ? 10 : 0, maxPoints: 10, isComplete: !!(system.name && system.type), unlocks: "Personalised dashboard, Watt context" },
    { id: "location", label: "Location set", points: hasLocation ? 10 : 0, maxPoints: 10, isComplete: hasLocation, unlocks: "Solar forecasts, regional pricing" },
    { id: "voltage", label: "Voltage confirmed", points: system.voltage ? 10 : 0, maxPoints: 10, isComplete: !!system.voltage, unlocks: "All calculations, compatibility checks" },
    { id: "power_mode", label: "Power intent", points: system.powerMode ? 10 : 0, maxPoints: 10, isComplete: !!system.powerMode, unlocks: "Load pre-population, inverter recommendation" },
    { id: "battery", label: "Battery specs", points: ec.battery ? 15 : 0, maxPoints: 15, isComplete: !!ec.battery, unlocks: "Autonomy calculation, health monitoring" },
    { id: "solar", label: "Solar panels", points: ec.panels ? 15 : 0, maxPoints: 15, isComplete: !!ec.panels, unlocks: "Generation estimates, trip viability" },
    { id: "loads", label: "Loads entered", points: loadsPoints, maxPoints: 15, isComplete: hasLoads && (dailyLoadWh == null || dailyLoadWh >= 200), unlocks: "Energy balance, daily forecasts" },
    { id: "mppt", label: "Charge controller", points: ec.mppt ? 10 : 0, maxPoints: 10, isComplete: !!ec.mppt, unlocks: "Efficiency analysis, compatibility" },
    { id: "tilt_shade", label: "Panel positioning", points: activeLoc && (activeLoc.tilt !== 15 || activeLoc.shadeRisk !== "medium") ? 5 : 0, maxPoints: 5, isComplete: !!(activeLoc && (activeLoc.tilt !== 15 || activeLoc.shadeRisk !== "medium")), unlocks: "Precise solar estimates" },
  ];

  const total = items.reduce((s, i) => s + i.points, 0);
  let grade: string; let color: string; let label: string;
  if (total >= 86) { grade = "A+"; color = "var(--color-success)"; label = "Fully loaded"; }
  else if (total >= 61) { grade = "A"; color = "var(--color-success)"; label = "Looking good"; }
  else if (total >= 31) { grade = "B"; color = "var(--color-warning)"; label = "Building out"; }
  else if (total >= 11) { grade = "C"; color = "var(--color-secondary)"; label = "Getting started"; }
  else { grade = "D"; color = "var(--color-danger)"; label = "Just begun"; }

  const incomplete = items.filter((i) => !i.isComplete);
  const nextBest = incomplete.length > 0 ? { label: `Add ${incomplete[0].label.toLowerCase()}`, action: incomplete[0].id === "loads" ? "/rigs" : `/rigs?tab=${incomplete[0].id}`, pointsGain: incomplete[0].maxPoints } : null;

  return { total, grade, color, label, items, nextBestAction: nextBest };
}

// ── Security Health Score (inline) ─────────────────────────────────────────

export interface SecurityHealthScore {
  score: number;
  maxScore: number;
  category: "excellent" | "good" | "fair" | "poor" | "critical";
  breakdown: {
    twoFactor: { enabled: boolean; points: number; max: number };
    loginAlerts: { enabled: boolean; points: number; max: number };
    privacyConfigured: { enabled: boolean; points: number; max: number };
    safetyModeUsed: { used: boolean; points: number; max: number };
    auditClean: { clean: boolean; points: number; max: number };
    e2eeEnabled: { enabled: boolean; points: number; max: number };
    profileComplete: { complete: boolean; points: number; max: number };
    emailVerified: { verified: boolean; points: number; max: number };
  };
  recommendations: string[];
}

// ── Predictive Alerts (inline) ─────────────────────────────────────────────

export interface PredictiveAlert {
  id: string;
  type: "warning" | "info" | "action";
  icon: string;
  title: string;
  message: string;
  link?: string;
  linkLabel?: string;
  priority: number;
}

// ── Unified useHealth hook ─────────────────────────────────────────────────

interface UseHealthOptions {
  systemId?: string | null;
  system?: OffGridSystem | null;
  locationProfiles?: LocationProfile[];
  hasLoads?: boolean;
  dailyLoadWh?: number;
  currentScore?: number | null;
  currentGrade?: string | null;
}

export function useHealth(options: UseHealthOptions = {}) {
  const { user } = useAuth();
  const [securityScore, setSecurityScore] = useState<SecurityHealthScore | null>(null);
  const [securityLoading, setSecurityLoading] = useState(true);

  // Rig health score (memoized)
  const rigHealth = useMemo(() =>
    calculateRigHealthScore(options.system ?? null, options.locationProfiles ?? [], options.hasLoads ?? false, options.dailyLoadWh),
    [options.system, options.locationProfiles, options.hasLoads, options.dailyLoadWh]
  );

  // Health score history
  const [history, setHistory] = useState<Array<{ id: string; score: number; grade: string; recordedAt: string }>>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!options.systemId || !user) return;
    setHistoryLoading(true);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data } = await supabase
      .from("health_score_history")
      .select("id, score, grade, recorded_at")
      .eq("system_id", options.systemId)
      .eq("user_id", user.id)
      .gte("recorded_at", thirtyDaysAgo)
      .order("recorded_at", { ascending: true });
    if (data) {
      setHistory(data.map((r) => ({ id: r.id as string, score: r.score as number, grade: r.grade as string, recordedAt: r.recorded_at as string })));
    }
    setHistoryLoading(false);
  }, [options.systemId, user]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  // Write snapshot
  const writeSnapshot = useCallback(async () => {
    if (!options.systemId || options.currentScore === null || options.currentGrade === null || !user) return;
    const todayStr = new Date().toISOString().split("T")[0];
    const startOfDay = `${todayStr}T00:00:00.000Z`;
    const endOfDay = `${todayStr}T23:59:59.999Z`;
    const { data: existing } = await supabase.from("health_score_history").select("id").eq("system_id", options.systemId).eq("user_id", user.id).gte("recorded_at", startOfDay).lte("recorded_at", endOfDay).maybeSingle();
    if (existing) return;
    await supabase.from("health_score_history").insert({ user_id: user.id, system_id: options.systemId, score: options.currentScore, grade: options.currentGrade });
    await fetchHistory();
  }, [options.systemId, options.currentScore, options.currentGrade, user, fetchHistory]);

  useEffect(() => {
    if (options.currentScore !== null && options.currentGrade !== null) writeSnapshot();
  }, [options.systemId, options.currentScore, writeSnapshot]);

  // Security score
  const calculateSecurity = useCallback(async () => {
    if (!user) { setSecurityLoading(false); return; }
    setSecurityLoading(true);
    try {
      const [{ data: sec }, { data: priv }, { data: safety }, { data: audit }, { data: e2ee }, { data: profile }] = await Promise.all([
        supabase.from("user_security_settings").select("totp_enabled, login_alerts_enabled, passkey_enabled").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_privacy_settings").select("who_can_message, profile_visibility").eq("user_id", user.id).maybeSingle(),
        supabase.from("safety_mode_log").select("id").eq("user_id", user.id).limit(1),
        supabase.from("security_audit_log").select("id").eq("user_id", user.id).eq("severity", "critical").gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()).limit(1),
        supabase.from("e2ee_keys").select("id").eq("user_id", user.id).limit(1),
        supabase.from("profiles").select("display_name, avatar_url, bio, email").eq("id", user.id).maybeSingle(),
      ]);

      const twoFactor = !!(sec?.totp_enabled || sec?.passkey_enabled);
      const loginAlerts = !!sec?.login_alerts_enabled;
      const privacyConfigured = !!(priv?.who_can_message && priv?.who_can_message !== "everyone");
      const safetyModeUsed = !!(safety && safety.length > 0);
      const auditClean = !(audit && audit.length > 0);
      const e2eeEnabled = !!(e2ee && e2ee.length > 0);
      const profileComplete = !!(profile?.display_name && profile?.avatar_url && profile?.bio);
      const emailVerified = !!profile?.email;

      const breakdown = {
        twoFactor: { enabled: twoFactor, points: twoFactor ? 20 : 0, max: 20 },
        loginAlerts: { enabled: loginAlerts, points: loginAlerts ? 15 : 0, max: 15 },
        privacyConfigured: { enabled: privacyConfigured, points: privacyConfigured ? 15 : 0, max: 15 },
        safetyModeUsed: { used: safetyModeUsed, points: safetyModeUsed ? 10 : 0, max: 10 },
        auditClean: { clean: auditClean, points: auditClean ? 15 : 0, max: 15 },
        e2eeEnabled: { enabled: e2eeEnabled, points: e2eeEnabled ? 10 : 0, max: 10 },
        profileComplete: { complete: profileComplete, points: profileComplete ? 10 : 0, max: 10 },
        emailVerified: { verified: emailVerified, points: emailVerified ? 5 : 0, max: 5 },
      };

      const totalScore = Object.values(breakdown).reduce((sum, item) => sum + item.points, 0);
      const maxScore = Object.values(breakdown).reduce((sum, item) => sum + item.max, 0);
      let category: SecurityHealthScore["category"];
      if (totalScore >= 90) category = "excellent";
      else if (totalScore >= 70) category = "good";
      else if (totalScore >= 50) category = "fair";
      else if (totalScore >= 30) category = "poor";
      else category = "critical";

      const recommendations: string[] = [];
      if (!twoFactor) recommendations.push("Enable two-factor authentication for stronger account protection");
      if (!loginAlerts) recommendations.push("Turn on login alerts to be notified of new device sign-ins");
      if (!privacyConfigured) recommendations.push("Configure who can message you in privacy settings");
      if (!safetyModeUsed) recommendations.push("Familiarize yourself with Safety Mode");
      if (!auditClean) recommendations.push("Review recent security alerts in your Security Panel");
      if (!e2eeEnabled) recommendations.push("Enable secret conversations for end-to-end encrypted messaging");
      if (!profileComplete) recommendations.push("Complete your profile with a display name, avatar, and bio");

      setSecurityScore({ score: totalScore, maxScore, category, breakdown, recommendations });
    } catch { /* silent */ }
    setSecurityLoading(false);
  }, [user]);

  useEffect(() => { calculateSecurity(); }, [calculateSecurity]);

  // Predictive alerts (memoized)
  const alerts = useMemo(() => {
    const result: PredictiveAlert[] = [];
    if (!options.system) return result;

    const ec = options.system ? deriveExistingComponents(options.system) : { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
    const hasBattery = !!ec.battery;
    const hasPanels = !!ec.panels;
    const hasMppt = !!ec.mppt;
    const hasInverter = !!ec.inverter;
    const batteryAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;
    const batteryChemistry = ec.battery?.chemistry ?? null;
    const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
    const voltage = options.system.voltage ?? 12;

    let totalDcWh = 0; let totalAcWh = 0;
    try {
      const profiles = loadAllLoadProfiles();
      const profile = profiles.find((p) => p.setupId === options.system?.id);
      if (profile) {
        totalDcWh = profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
        totalAcWh = profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
      }
    } catch { /* ignore */ }
    const totalWh = totalDcWh + totalAcWh;

    if (!hasBattery) result.push({ id: "missing-battery", type: "action", icon: "ri-battery-2-charge-line", title: "No battery logged", message: "Your rig has no battery bank configured.", link: "/rigs", linkLabel: "Log battery", priority: 1 });
    if (!hasPanels) result.push({ id: "missing-panels", type: "action", icon: "ri-sun-line", title: "No solar panels logged", message: "Add your panels to get solar coverage estimates.", link: "/rigs", linkLabel: "Log panels", priority: 2 });
    if (hasBattery && batteryChemistry !== "lifepo4") result.push({ id: "battery-ageing", type: "warning", icon: "ri-time-line", title: "Battery may be losing capacity", message: "Lead-acid batteries lose 15-30% capacity after 12+ months.", link: "/lithium-upgrade", linkLabel: "Explore LiFePO4", priority: 3 });
    if (hasBattery && hasPanels && totalWh > 0) {
      const usableWh = batteryAh * voltage * (batteryChemistry === "lifepo4" ? 0.8 : 0.5);
      const dailySolarWh = panelWatts * 5 * 0.8;
      if (dailySolarWh / totalWh < 0.8) result.push({ id: "undersized-solar", type: "warning", icon: "ri-sun-cloudy-line", title: "Solar array may be undersized", message: `Your ${panelWatts}W array may not cover your ${Math.round(totalWh)}Wh/day loads.`, link: "/mppt-sizer", linkLabel: "Size solar", priority: 2 });
      if (usableWh / totalWh < 1.5) result.push({ id: "low-autonomy", type: "warning", icon: "ri-battery-low-line", title: "Low battery autonomy", message: "Your bank gives less than 1.5 days of autonomy. 2+ days is recommended for cloudy weather.", link: "/battery-bank", linkLabel: "Size battery", priority: 3 });
    }
    if (voltage === 12 && totalWh > 2000) result.push({ id: "12v-high-loads", type: "info", icon: "ri-arrow-up-circle-line", title: "Consider 24V upgrade", message: "At 24V, current halves for the same power — allowing thinner cables and improving inverter efficiency.", link: "/voltage-upgrade", linkLabel: "Explore 24V", priority: 5 });
    if (hasPanels && !hasMppt) result.push({ id: "missing-mppt", type: "action", icon: "ri-cpu-line", title: "No MPPT charge controller", message: "Every solar array needs a charge controller.", link: "/mppt-sizer", linkLabel: "Size MPPT", priority: 2 });
    if (totalAcWh > 0 && !hasInverter) result.push({ id: "missing-inverter", type: "action", icon: "ri-flashlight-line", title: "AC loads but no inverter", message: "You have AC loads but no inverter configured.", link: "/inverter-sizer", linkLabel: "Size inverter", priority: 2 });
    if (hasBattery && totalWh === 0) result.push({ id: "no-loads", type: "action", icon: "ri-plug-2-line", title: "No loads calculated", message: "Calculate your daily energy needs to properly size your system.", link: "/rigs", linkLabel: "Load Planner", priority: 1 });

    return result.sort((a, b) => a.priority - b.priority);
  }, [options.system]);

  // Trend from history
  const trend = useMemo(() => {
    if (history.length < 2) return null;
    const first = history[0].score;
    const last = history[history.length - 1].score;
    if (last > first + 2) return "up" as const;
    if (last < first - 2) return "down" as const;
    return "flat" as const;
  }, [history]);

  const delta = history.length >= 2 ? history[history.length - 1].score - history[0].score : null;

  return {
    // Rig health
    rigHealth,
    // History
    history,
    historyLoading,
    trend,
    delta,
    // Security
    securityScore,
    securityLoading,
    recalculateSecurity: calculateSecurity,
    // Predictive alerts
    alerts,
  };
}

// ── Predictive safety (standalone effect hook) ───────────────────────────────

export function usePredictiveSafety() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    const hasChecked = sessionStorage.getItem(`predictive_safety_${user.id}`);
    if (hasChecked) return;

    const checkSafety = async () => {
      try {
        await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/predictive-safety`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: user.id }),
        });
        sessionStorage.setItem(`predictive_safety_${user.id}`, "checked");
      } catch { /* silent */ }
    };

    const timer = setTimeout(checkSafety, 5000);
    return () => clearTimeout(timer);
  }, [user]);
}