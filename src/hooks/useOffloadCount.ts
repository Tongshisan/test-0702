import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const INBOX_LOCAL_KEY = "offgrid_gtd_inbox";

export interface OffloadBreakdown {
  inbox: number;     // status=inbox, no due_date — true intray items
  tasks: number;     // has due_date, not completed
  waiting: number;   // status=waiting, no due_date
  someday: number;   // status=someday
  completed: number; // status=completed
  total: number;     // inbox + tasks + waiting + someday
}

const EMPTY: OffloadBreakdown = {
  inbox: 0, tasks: 0, waiting: 0, someday: 0, completed: 0, total: 0,
};

function countItems(items: { status?: string; due_date?: string | null; processed?: boolean }[]): OffloadBreakdown {
  const bd: OffloadBreakdown = { ...EMPTY };
  items.forEach((i) => {
    const status = i.status ?? "inbox";
    const hasDue = !!i.due_date;
    if (status === "completed") {
      bd.completed += 1;
    } else if (hasDue && status !== "completed") {
      bd.tasks += 1;
      bd.total += 1;
    } else if (status === "waiting") {
      bd.waiting += 1;
      bd.total += 1;
    } else if (status === "someday") {
      bd.someday += 1;
      bd.total += 1;
    } else if (status === "inbox") {
      bd.inbox += 1;
      bd.total += 1;
    }
  });
  return bd;
}

/**
 * Returns a full breakdown of the user's Offload inbox state.
 * For logged-in users: queries Supabase gtd_items and merges with localStorage,
 * deduplicating by ID so nothing is double-counted.
 * For guests: localStorage only.
 */
export function useOffloadCount(): OffloadBreakdown {
  const { user } = useAuth();
  const [breakdown, setBreakdown] = useState<OffloadBreakdown>(EMPTY);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const computeBreakdown = useCallback(async () => {
    let cloudItems: { id: string; status: string; due_date: string | null }[] = [];
    if (user?.id) {
      const { data, error } = await supabase
        .from("gtd_items")
        .select("id, status, due_date")
        .eq("user_id", user.id)
        .eq("item_type", "inbox")
        .in("status", ["inbox", "waiting", "someday", "completed"]);
      if (!error && data) {
        cloudItems = data as { id: string; status: string; due_date: string | null }[];
      }
    }

    let localItems: { id?: string; status?: string; due_date?: string | null; processed?: boolean }[] = [];
    try {
      const raw = localStorage.getItem(INBOX_LOCAL_KEY);
      if (raw) {
        localItems = JSON.parse(raw);
      }
    } catch {
      // ignore localStorage errors
    }

    // Merge: local items not in cloud
    const cloudIds = new Set(cloudItems.map((d) => d.id));
    const allItems = [
      ...cloudItems.map((c) => ({ status: c.status, due_date: c.due_date })),
      ...localItems.filter((l) => !cloudIds.has(l.id ?? "")).map((l) => ({ status: l.status, due_date: l.due_date })),
    ];

    setBreakdown(countItems(allItems));
  }, [user?.id]);

  useEffect(() => {
    computeBreakdown();

    // Recompute when localStorage changes (cross-tab sync)
    const onStorage = (e: StorageEvent) => {
      if (e.key === INBOX_LOCAL_KEY) computeBreakdown();
    };
    window.addEventListener("storage", onStorage);

    // Recompute when custom events fire (same-tab sync)
    const onCustom = () => computeBreakdown();
    window.addEventListener("offgrid:offload-count-updated", onCustom);

    // Poll Supabase every 30s for cloud sync across devices
    intervalRef.current = setInterval(() => computeBreakdown(), 30000);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("offgrid:offload-count-updated", onCustom);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [computeBreakdown]);

  return breakdown;
}

/**
 * Fire a custom event that tells all useOffloadCount listeners to refresh.
 * Call this after adding/processing an inbox item.
 */
export function broadcastOffloadCountUpdate(): void {
  window.dispatchEvent(new CustomEvent("offgrid:offload-count-updated"));
}