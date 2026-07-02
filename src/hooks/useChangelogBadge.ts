import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

const LAST_SEEN_KEY = "offgrid_changelog_last_seen";

export function useChangelogBadge() {
  const [hasNew, setHasNew] = useState(false);

  useEffect(() => {
    const lastSeen = localStorage.getItem(LAST_SEEN_KEY);

    // Silently skip if not authenticated — decision_log may have RLS
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) return;

      supabase
        .from("decision_log")
        .select("session_date")
        .in("status", ["completed", "partial", "in_progress"])
        .order("session_date", { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error || !data) return;
          const latestDate = (data as { session_date: string }).session_date;
          if (!lastSeen || latestDate > lastSeen) {
            setHasNew(true);
          }
        })
        .catch(() => { /* silent */ });
    }).catch(() => { /* silent */ });
  }, []);

  const markSeen = () => {
    const today = new Date().toISOString().split("T")[0];
    localStorage.setItem(LAST_SEEN_KEY, today);
    setHasNew(false);
  };

  return { hasNew, markSeen };
}