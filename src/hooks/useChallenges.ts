/**
 * useChallenges — Active community challenges + user progress
 *
 * Fetches from community_challenges and user_challenge_progress tables.
 * Returns active challenges with user's current progress and completion status.
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface Challenge {
  id: string;
  title: string;
  description: string;
  challengeType: string;
  targetValue: number;
  unit: string;
  startDate: string;
  endDate: string | null;
  badgeIcon: string;
  badgeColor: string;
  pointsReward: number;
  isActive: boolean;
  currentValue: number;
  isCompleted: boolean;
  completedAt: string | null;
  progressPct: number;
}

interface UseChallengesResult {
  challenges: Challenge[];
  loading: boolean;
  totalPointsAvailable: number;
  completedCount: number;
  activeCount: number;
}

export function useChallenges(): UseChallengesResult {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setChallenges([]);
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      const { data: allChallenges, error } = await supabase
        .from("community_challenges")
        .select("id, title, description, challenge_type, target_value, unit, start_date, end_date, badge_icon, badge_color, points_reward, is_active")
        .eq("is_active", true)
        .order("points_reward", { ascending: false });

      if (error || !allChallenges) { setLoading(false); return; }

      const challengeIds = allChallenges.map((c) => c.id);
      const { data: progressData } = await supabase
        .from("user_challenge_progress")
        .select("challenge_id, current_value, is_completed, completed_at")
        .eq("user_id", user.id)
        .in("challenge_id", challengeIds);

      const progressMap = new Map<string, { currentValue: number; isCompleted: boolean; completedAt: string | null }>();
      (progressData ?? []).forEach((p) => {
        progressMap.set(p.challenge_id, {
          currentValue: p.current_value ?? 0,
          isCompleted: p.is_completed ?? false,
          completedAt: p.completed_at,
        });
      });

      const now = new Date();
      const mapped: Challenge[] = allChallenges
        .filter((c) => {
          const start = new Date(c.start_date);
          const end = c.end_date ? new Date(c.end_date) : null;
          return start <= now && (!end || end >= now);
        })
        .map((c) => {
          const prog = progressMap.get(c.id) ?? { currentValue: 0, isCompleted: false, completedAt: null };
          const target = c.target_value ?? 1;
          const pct = Math.min(100, Math.round((prog.currentValue / target) * 100));
          return {
            id: c.id,
            title: c.title,
            description: c.description,
            challengeType: c.challenge_type,
            targetValue: target,
            unit: c.unit ?? "",
            startDate: c.start_date,
            endDate: c.end_date,
            badgeIcon: c.badge_icon ?? "ri-trophy-line",
            badgeColor: c.badge_color ?? "#f59e0b",
            pointsReward: c.points_reward ?? 0,
            isActive: c.is_active ?? true,
            currentValue: prog.currentValue,
            isCompleted: prog.isCompleted,
            completedAt: prog.completedAt,
            progressPct: pct,
          };
        });

      setChallenges(mapped);
      setLoading(false);
    };

    load();
  }, [user]);

  const totalPointsAvailable = challenges.reduce((s, c) => s + c.pointsReward, 0);
  const completedCount = challenges.filter((c) => c.isCompleted).length;
  const activeCount = challenges.filter((c) => !c.isCompleted).length;

  return { challenges, loading, totalPointsAvailable, completedCount, activeCount };
}