import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "cr_saved_build_ids";

export function useSavedBuilds() {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        setSavedIds(new Set(parsed));
      }
    } catch {
      // ignore parse errors
    }
    setIsReady(true);
  }, []);

  const persist = useCallback((next: Set<string>) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const isSaved = useCallback(
    (id: string) => savedIds.has(id),
    [savedIds],
  );

  const clear = useCallback(() => {
    setSavedIds(new Set());
    localStorage.removeItem(STORAGE_KEY);
  }, [persist]);

  return { savedIds, isSaved, toggle, clear, isReady, count: savedIds.size };
}