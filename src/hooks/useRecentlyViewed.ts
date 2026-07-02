import { useState, useEffect, useCallback } from "react";

interface ViewedBuild {
  id: string;
  name: string;
  systemType: string;
  viewedAt: string;
}

const STORAGE_KEY = "cr_recently_viewed";
const MAX_ITEMS = 8;

export function useRecentlyViewed() {
  const [items, setItems] = useState<ViewedBuild[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ViewedBuild[];
        setItems(parsed);
      }
    } catch {
      // ignore
    }
    setIsReady(true);
  }, []);

  const record = useCallback((build: { id: string; name: string; system_type: string }) => {
    setItems((prev) => {
      const filtered = prev.filter((i) => i.id !== build.id);
      const next: ViewedBuild[] = [
        {
          id: build.id,
          name: build.name,
          systemType: build.system_type,
          viewedAt: new Date().toISOString(),
        },
        ...filtered,
      ].slice(0, MAX_ITEMS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { items, record, clear, isReady, count: items.length };
}