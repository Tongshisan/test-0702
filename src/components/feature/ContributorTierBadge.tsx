/**
 * ContributorTierBadge — Shows Sentinel/Guardian/Sleuth/Spotter/Scout
 * next to usernames in community Q&A and other content areas.
 *
 * Fetches contributor_level from profile. Caches results to avoid N+1.
 */

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { SENTINEL_TIERS } from "@/lib/communityPoints";

const cache: Record<string, string | null> = {};

function useContributorLevel(userId: string | null | undefined): { level: string | null; loading: boolean } {
  const [level, setLevel] = useState<string | null>(() => {
    if (!userId) return null;
    return cache[userId] ?? null;
  });
  const [loading, setLoading] = useState(!userId ? false : cache[userId] === undefined);

  useEffect(() => {
    if (!userId) return;
    if (cache[userId] !== undefined) { setLevel(cache[userId]); setLoading(false); return; }

    setLoading(true);
    supabase.from("profiles").select("contributor_level").eq("id", userId).maybeSingle()
      .then(({ data }) => {
        const lvl = (data as { contributor_level?: string } | null)?.contributor_level ?? null;
        cache[userId] = lvl;
        setLevel(lvl);
        setLoading(false);
      })
      .catch(() => { setLoading(false); });
  }, [userId]);

  return { level, loading };
}

interface Props {
  userId: string | null | undefined;
  compact?: boolean;
  className?: string;
}

export default function ContributorTierBadge({ userId, compact = false, className = "" }: Props) {
  const { level } = useContributorLevel(userId);

  const tierMeta = useMemo(() => {
    if (!level) return null;
    return SENTINEL_TIERS.find((t) => t.key === level) ?? null;
  }, [level]);

  if (!tierMeta || tierMeta.key === "scout") return null;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap ${className}`}
        style={{
          color: tierMeta.color,
          borderColor: `${tierMeta.color}30`,
          backgroundColor: `${tierMeta.color}10`,
        }}
        title={`Verified ${tierMeta.label} Contributor`}
      >
        <i className={`${tierMeta.icon} text-[9px]`} />
        {tierMeta.label}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border whitespace-nowrap ${className}`}
      style={{
        color: tierMeta.color,
        borderColor: `${tierMeta.color}30`,
        backgroundColor: `${tierMeta.color}10`,
      }}
      title={`Verified ${tierMeta.label} Contributor on DIY Off-Grid Advisor`}
    >
      <i className={`${tierMeta.icon} text-[10px]`} />
      {tierMeta.label}
    </span>
  );
}