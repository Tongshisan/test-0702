/**
 * useHeroPriority — determines what contextual cards to show in the hero
 *
 * Priority Queue:
 *   1. Critical alert (health <50, trip in 2 days, urgent notification)
 *   2. Time-sensitive (morning briefing before noon, weather nudge)
 *   3. Progress-related (build completion, next learn module, incomplete setup)
 *   4. Engagement (community activity, new features, price drops)
 *   5. Social (reputation, achievements, streak)
 *
 * Returns top 3 items for the hero, rest go below fold.
 */

import { useMemo } from "react";
import type { LifecycleStage } from "@/hooks/useUserStage";

export type PriorityItem =
  | "health_alert"
  | "trip_urgent"
  | "notification_urgent"
  | "morning_briefing"
  | "weather_nudge"
  | "build_progress"
  | "next_learn"
  | "incomplete_setup"
  | "changelog_new"
  | "price_drop"
  | "community_activity"
  | "reputation"
  | "streak"
  | "monitoring_status"
  | "profile_incomplete"
  | "upgrade_nudge"
  | "live_soc";

export interface PriorityResult {
  heroItems: PriorityItem[];      // Top 3 for hero
  belowFoldItems: PriorityItem[]; // Rest for below fold
  primary: PriorityItem | null;   // The ONE big card
}

interface PriorityInput {
  stage: LifecycleStage;
  healthScore: number | null;
  buildProgress: number;
  daysUntilTrip: number | null;
  unreadNotifications: number;
  urgentNotifications: number;
  hasMorningBriefing: boolean;
  hasWeatherNudge: boolean;
  nextLearnModule: string | null;
  profileComplete: number;
  hasNewChangelog: boolean;
  hasPriceDrops: boolean;
  communityAnswers: number;
  reputation: number;
  learnStreak: number;
  isMonitoringConnected: boolean;
  latestSoc: number | null;
  pendingUpgrades: number;
}

const PRIORITY_WEIGHTS: Record<PriorityItem, number> = {
  health_alert: 100,
  trip_urgent: 95,
  notification_urgent: 90,
  morning_briefing: 80,
  weather_nudge: 75,
  build_progress: 70,
  next_learn: 65,
  incomplete_setup: 60,
  monitoring_status: 55,
  live_soc: 50,
  upgrade_nudge: 45,
  changelog_new: 40,
  price_drop: 35,
  community_activity: 30,
  reputation: 25,
  streak: 20,
  profile_incomplete: 15,
};

export function useHeroPriority(input: PriorityInput): PriorityResult {
  return useMemo(() => {
    const scored: { item: PriorityItem; score: number }[] = [];

    // 1. Critical alerts
    // Don't show health_alert if the NextStepCard is already the health CTA for this stage
    const nextStepIsHealthCta = input.stage === "active_builder";
    if (!nextStepIsHealthCta && input.healthScore !== null && input.healthScore < 50) {
      scored.push({ item: "health_alert", score: PRIORITY_WEIGHTS.health_alert });
    }
    if (input.daysUntilTrip !== null && input.daysUntilTrip <= 2 && input.daysUntilTrip >= 0) {
      scored.push({ item: "trip_urgent", score: PRIORITY_WEIGHTS.trip_urgent });
    }
    if (input.urgentNotifications > 0) {
      scored.push({ item: "notification_urgent", score: PRIORITY_WEIGHTS.notification_urgent });
    }

    // 2. Time-sensitive
    if (input.hasMorningBriefing) {
      scored.push({ item: "morning_briefing", score: PRIORITY_WEIGHTS.morning_briefing });
    }
    if (input.hasWeatherNudge) {
      scored.push({ item: "weather_nudge", score: PRIORITY_WEIGHTS.weather_nudge });
    }

    // 3. Progress-related
    if (input.buildProgress > 0 && input.buildProgress < 100) {
      scored.push({ item: "build_progress", score: PRIORITY_WEIGHTS.build_progress - (input.buildProgress / 2) });
    }
    if (input.nextLearnModule) {
      scored.push({ item: "next_learn", score: PRIORITY_WEIGHTS.next_learn });
    }
    if (input.profileComplete < 60) {
      scored.push({ item: "profile_incomplete", score: PRIORITY_WEIGHTS.profile_incomplete + (60 - input.profileComplete) });
    }

    // 4. Monitoring & upgrades
    if (input.isMonitoringConnected && input.latestSoc !== null) {
      scored.push({ item: "live_soc", score: PRIORITY_WEIGHTS.live_soc });
    } else if (!input.isMonitoringConnected && input.stage === "living" || input.stage === "power_user") {
      scored.push({ item: "monitoring_status", score: PRIORITY_WEIGHTS.monitoring_status });
    }
    // Don't show upgrade_nudge if NextStepCard is already the upgrade CTA for this stage
    const nextStepIsUpgradeCta = input.stage === "upgrade_path";
    if (!nextStepIsUpgradeCta && input.pendingUpgrades > 0) {
      scored.push({ item: "upgrade_nudge", score: PRIORITY_WEIGHTS.upgrade_nudge });
    }

    // 5. Engagement
    if (input.hasNewChangelog) {
      scored.push({ item: "changelog_new", score: PRIORITY_WEIGHTS.changelog_new });
    }
    if (input.hasPriceDrops) {
      scored.push({ item: "price_drop", score: PRIORITY_WEIGHTS.price_drop });
    }
    if (input.communityAnswers > 0) {
      scored.push({ item: "community_activity", score: PRIORITY_WEIGHTS.community_activity + Math.min(input.communityAnswers, 10) });
    }

    // 6. Social
    if (input.reputation > 0) {
      scored.push({ item: "reputation", score: PRIORITY_WEIGHTS.reputation + Math.min(input.reputation / 10, 20) });
    }
    if (input.learnStreak > 2) {
      scored.push({ item: "streak", score: PRIORITY_WEIGHTS.streak + input.learnStreak });
    }

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    const allItems = scored.map((s) => s.item);
    const heroItems = allItems.slice(0, 3);
    const belowFoldItems = allItems.slice(3);
    const primary = heroItems[0] ?? null;

    return { heroItems, belowFoldItems, primary };
  }, [input]);
}