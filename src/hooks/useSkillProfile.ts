/**
 * useSkillProfile — manages the user's adaptive learning profile.
 * Stores skill level, life stage, and topic confidence in Supabase.
 * Falls back to localStorage for guests.
 */
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

export type SkillLevel = "beginner" | "intermediate" | "advanced" | "expert";
export type LifeStage = "planning" | "building" | "living" | "troubleshooting";
export type ContentDepth = "beginner" | "standard" | "advanced" | "expert";

export interface SkillProfile {
  skillLevel: SkillLevel;
  lifeStage: LifeStage;
  defaultDepth: ContentDepth;
  weakTopics: string[];
  strongTopics: string[];
  assessmentCompleted: boolean;
  simplifyClicks: number;
  deeperClicks: number;
}

const DEFAULT_PROFILE: SkillProfile = {
  skillLevel: "beginner",
  lifeStage: "planning",
  defaultDepth: "standard",
  weakTopics: [],
  strongTopics: [],
  assessmentCompleted: false,
  simplifyClicks: 0,
  deeperClicks: 0,
};

const LS_KEY = "offgrid_skill_profile_v1";

function loadFromLocalStorage(): SkillProfile {
  const raw = localStorage.getItem(LS_KEY);
  const parsed = safeParseJson(raw, null) as Partial<SkillProfile> | null;
  return { ...DEFAULT_PROFILE, ...(parsed ?? {}) };
}

function saveToLocalStorage(profile: SkillProfile) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(profile));
  } catch { /* noop */ }
}

export function useSkillProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<SkillProfile>(loadFromLocalStorage);
  const [loading, setLoading] = useState(false);

  // Load from Supabase when user is available
  useEffect(() => {
    if (!user) {
      setProfile(loadFromLocalStorage());
      return;
    }
    setLoading(true);
    supabase
      .from("user_skill_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const p: SkillProfile = {
            skillLevel: data.skill_level as SkillLevel,
            lifeStage: data.life_stage as LifeStage,
            defaultDepth: data.default_depth as ContentDepth,
            weakTopics: data.weak_topics ?? [],
            strongTopics: data.strong_topics ?? [],
            assessmentCompleted: data.assessment_completed ?? false,
            simplifyClicks: data.simplify_clicks ?? 0,
            deeperClicks: data.deeper_clicks ?? 0,
          };
          setProfile(p);
          saveToLocalStorage(p);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user]);

  const saveProfile = useCallback(async (updates: Partial<SkillProfile>) => {
    const next = { ...profile, ...updates };
    setProfile(next);
    saveToLocalStorage(next);

    if (!user) return;

    await supabase
      .from("user_skill_profiles")
      .upsert({
        user_id: user.id,
        skill_level: next.skillLevel,
        life_stage: next.lifeStage,
        default_depth: next.defaultDepth,
        weak_topics: next.weakTopics,
        strong_topics: next.strongTopics,
        assessment_completed: next.assessmentCompleted,
        simplify_clicks: next.simplifyClicks,
        deeper_clicks: next.deeperClicks,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
  }, [profile, user]);

  const completeAssessment = useCallback(async (result: {
    skillLevel: SkillLevel;
    lifeStage: LifeStage;
    defaultDepth: ContentDepth;
    weakTopics: string[];
    strongTopics: string[];
  }) => {
    await saveProfile({ ...result, assessmentCompleted: true });
  }, [saveProfile]);

  const trackSimplifyClick = useCallback(async (topicId: string) => {
    const newClicks = profile.simplifyClicks + 1;
    const newWeak = profile.weakTopics.includes(topicId)
      ? profile.weakTopics
      : [...profile.weakTopics, topicId];
    // Auto-promote to simpler depth if user keeps clicking simplify
    const newDepth: ContentDepth = newClicks > 5 && profile.defaultDepth === "advanced"
      ? "standard"
      : newClicks > 10 && profile.defaultDepth === "standard"
      ? "beginner"
      : profile.defaultDepth;
    await saveProfile({ simplifyClicks: newClicks, weakTopics: newWeak, defaultDepth: newDepth });
  }, [profile, saveProfile]);

  const trackDeeperClick = useCallback(async (topicId: string) => {
    const newClicks = profile.deeperClicks + 1;
    const newStrong = profile.strongTopics.includes(topicId)
      ? profile.strongTopics
      : [...profile.strongTopics, topicId];
    // Auto-promote to deeper depth if user keeps clicking deeper
    const newDepth: ContentDepth = newClicks > 5 && profile.defaultDepth === "beginner"
      ? "standard"
      : newClicks > 10 && profile.defaultDepth === "standard"
      ? "advanced"
      : profile.defaultDepth;
    await saveProfile({ deeperClicks: newClicks, strongTopics: newStrong, defaultDepth: newDepth });
  }, [profile, saveProfile]);

  return {
    profile,
    loading,
    saveProfile,
    completeAssessment,
    trackSimplifyClick,
    trackDeeperClick,
  };
}
