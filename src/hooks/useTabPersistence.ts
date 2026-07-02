/**
 * useTabPersistence — remember the last active tab per role dashboard
 * Persists to localStorage so the user lands back on their last tab
 */
import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY_PREFIX = "offgrid_last_tab_";

export function useTabPersistence<T extends string>(
  dashboardId: string,
  defaultTab: T,
  urlTab?: T | null,
): [T, (tab: T) => void] {
  const storageKey = `${STORAGE_KEY_PREFIX}${dashboardId}`;

  const getInitialTab = (): T => {
    // URL param takes priority
    if (urlTab) return urlTab;
    // Then localStorage
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) return stored as T;
    } catch {
      // ignore
    }
    return defaultTab;
  };

  const [activeTab, setActiveTabState] = useState<T>(getInitialTab);

  // Sync from URL param changes
  useEffect(() => {
    if (urlTab && urlTab !== activeTab) {
      setActiveTabState(urlTab);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTab]);

  const setActiveTab = useCallback(
    (tab: T) => {
      setActiveTabState(tab);
      try {
        localStorage.setItem(storageKey, tab);
      } catch {
        // ignore
      }
    },
    [storageKey],
  );

  return [activeTab, setActiveTab];
}
