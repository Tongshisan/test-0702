import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface CommunityStats {
  answersThisWeek: string;
  buildsThisMonth: string;
  solarScoredCampsites: string;
  answerRate: number;
  /** kept for legacy consumers that reference .questions */
  questions: string;
  /** unified aliases for hub hero stats */
  members: string;
  builds: string;
  answers: string;
  /** true while fetching */
  loading: boolean;
}

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k+`;
  if (n === 0) return "0";
  return n.toString();
}

export function useCommunityStats(): CommunityStats {
  const [stats, setStats] = useState<CommunityStats>({
    answersThisWeek: "—",
    buildsThisMonth: "—",
    solarScoredCampsites: "—",
    answerRate: 0,
    questions: "—",
    members: "—",
    builds: "—",
    answers: "—",
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;

    supabase.functions
      .invoke("community-stats")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          setStats((prev) => ({ ...prev, loading: false }));
          return;
        }
        setStats({
          answersThisWeek: formatCount(data.answersThisWeek ?? 0),
          buildsThisMonth: formatCount(data.buildsThisMonth ?? 0),
          solarScoredCampsites: formatCount(data.solarScoredCampsites ?? 0),
          answerRate: data.answerRate ?? 0,
          questions: formatCount(data.totalQuestions ?? 0),
          members: formatCount(data.totalMembers ?? 0),
          builds: formatCount(data.totalBuilds ?? data.buildsThisMonth ?? 0),
          answers: formatCount(data.answersThisWeek ?? 0),
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setStats((prev) => ({ ...prev, loading: false }));
      });

    return () => { cancelled = true; };
  }, []);

  return stats;
}
