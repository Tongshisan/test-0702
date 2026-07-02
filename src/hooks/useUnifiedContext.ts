/**
 * useUnifiedContext — The "Connected Brain" hook.
 *
 * Combines build context + skill profile + monitoring anomalies
 * into a single unified context object that powers personalised
 * experiences across Learn, Diagnose, Campsites, and Trip Planner.
 */
import { useMemo } from "react";
import { useRigContext, type RigContext as BuildContext } from "@/hooks/useRigContext";
import { useSkillProfile, type SkillProfile } from "@/hooks/useSkillProfile";
import { useMonitoringAnomalies, type MonitoringAnomaly } from "@/hooks/useMonitoringAnomalies";

export interface UnifiedContext {
  // Build
  build: BuildContext;
  // Skills
  skill: SkillProfile;
  // Monitoring anomalies (derived from live data)
  anomalies: MonitoringAnomaly[];
  monitoringHasData: boolean;
  monitoringLoading: boolean;
  // Derived helpers
  isReady: boolean;
  isNewUser: boolean; // No setup or not finished
  isExpert: boolean;
  isTroubleshooting: boolean;
  primaryLanguage: string; // "simple" | "standard" | "expert"
  // Content personalisation string for Claude prompts
  contextString: string;
}

export function useUnifiedContext(): UnifiedContext {
  const build = useRigContext();
  const { profile: skill } = useSkillProfile();
  const { anomalies, loading: monitoringLoading, hasData: monitoringHasData } = useMonitoringAnomalies(
    build.setupId,
    build.systemVoltage
  );

  const isReady = build.ready;
  const isNewUser = !build.hasSetup;
  const isExpert = skill.skillLevel === "expert" || skill.skillLevel === "advanced";
  const isTroubleshooting = skill.lifeStage === "troubleshooting";

  const primaryLanguage = useMemo(() => {
    if (skill.defaultDepth === "beginner") return "simple";
    if (skill.defaultDepth === "expert") return "expert";
    return "standard";
  }, [skill.defaultDepth]);

  // Build a rich context string for Claude prompts
  const contextString = useMemo(() => {
    const parts: string[] = [];

    if (build.setupName) parts.push(`Build: ${build.setupName}`);
    if (build.setupType) parts.push(`Type: ${build.setupType}`);
    if (build.systemVoltage) parts.push(`Voltage: ${build.systemVoltage}`);
    if (build.batteryChemistry) parts.push(`Battery: ${build.batteryChemistry}`);
    if (build.components.length > 0) {
      const comps = build.components.slice(0, 5).map(c => `${c.brand} ${c.model} (${c.category})`).join(", ");
      parts.push(`Components: ${comps}`);
    }
    if (build.locationName) parts.push(`Location: ${build.locationName}`);
    if (build.registrationRegion) parts.push(`Region: ${build.registrationRegion}`);

    parts.push(`Skill level: ${skill.skillLevel}`);
    parts.push(`Life stage: ${skill.lifeStage}`);
    parts.push(`Content depth: ${skill.defaultDepth}`);

    if (anomalies.length > 0) {
      const anomalyTitles = anomalies.map(a => a.title).join("; ");
      parts.push(`Active monitoring alerts: ${anomalyTitles}`);
    }

    return parts.join(" | ");
  }, [build, skill, anomalies]);

  return {
    build,
    skill,
    anomalies,
    monitoringHasData,
    monitoringLoading,
    isReady,
    isNewUser,
    isExpert,
    isTroubleshooting,
    primaryLanguage,
    contextString,
  };
}
