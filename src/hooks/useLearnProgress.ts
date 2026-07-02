import { useEffect, useState, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

const LEARN_PAGES = [
  "/electrical-basics",
  "/electrical-deep-dive",
  "/guides",
  "/troubleshooting",
  "/faq",
  "/glossary",
  "/buyers-guide",
  "/regulations",
  "/resource-hub",
];

const STORAGE_KEY = "learn_visited_pages_v1";

function loadVisited(): Set<string> {
  const raw = localStorage.getItem(STORAGE_KEY);
  return new Set(safeParseJson(raw, [] as string[]));
}

function saveVisited(set: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // noop
  }
}

/**
 * Tracks which learn pages the user has visited.
 * - For logged-in users: syncs to Supabase profiles.learn_progress
 * - For all users: also persists in localStorage as a fast local cache
 */
export function useLearnProgress() {
  const { pathname } = useLocation();
  const { user, authReady } = useAuth();
  const [visited, setVisited] = useState<Set<string>>(loadVisited);
  const [synced, setSynced] = useState(false);

  // On auth ready + logged in: load from Supabase and merge with local
  useEffect(() => {
    if (!authReady || !user) {
      setSynced(true); // no sync needed for guests
      return;
    }
    let cancelled = false;
    supabase
      .from("profiles")
      .select("learn_progress")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const raw = (data as { learn_progress?: unknown } | null)?.learn_progress;
        const remote: string[] = Array.isArray(raw) ? (raw as string[]) : [];
        setVisited((prev) => {
          const merged = new Set([...prev, ...remote]);
          saveVisited(merged);
          return merged;
        });
        setSynced(true);
      })
      .catch(() => {
        if (!cancelled) setSynced(true);
      });
    return () => { cancelled = true; };
  }, [user, authReady]);

  // Persist a new page visit to localStorage + Supabase
  const persistVisit = useCallback(async (page: string, currentVisited: Set<string>) => {
    saveVisited(currentVisited);
    if (!user) return;
    await supabase
      .from("profiles")
      .update({ learn_progress: [...currentVisited] })
      .eq("id", user.id);
  }, [user]);

  // Record current page on mount (after sync is ready)
  useEffect(() => {
    if (!synced) return;
    if (!LEARN_PAGES.includes(pathname)) return;
    setVisited((prev) => {
      if (prev.has(pathname)) return prev;
      const next = new Set(prev);
      next.add(pathname);
      persistVisit(pathname, next);
      return next;
    });
  }, [pathname, synced, persistVisit]);

  return {
    visited,
    visitedCount: visited.size,
    totalCount: LEARN_PAGES.length,
    hasVisited: (page: string) => visited.has(page),
    isSynced: synced,
  };
}
