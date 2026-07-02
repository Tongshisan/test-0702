import { useState, useEffect, useCallback, useRef } from "react";

/**
 * useAccordion
 *
 * Manages an accordion where exactly one group is open at a time.
 * - Groups are collapsed by default (no group is open on first visit).
 * - Open group is persisted to localStorage under the given key.
 * - When a group opens, the page smooth-scrolls to its container.
 *
 * @param storageKey  Unique key for localStorage persistence (e.g. "admin-test-case-accordion")
 * @param groupKeys   All possible group keys (used to validate restored state)
 */
export function useAccordion(storageKey: string, groupKeys: string[]) {
  const [openGroup, setOpenGroup] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved && groupKeys.includes(saved)) return saved;
    } catch {
      // ignore
    }
    return null;
  });

  // When groupKeys change (data loads), re-validate the saved key
  useEffect(() => {
    if (openGroup && !groupKeys.includes(openGroup)) {
      setOpenGroup(null);
    }
  }, [groupKeys, openGroup]);

  // Persist open group
  useEffect(() => {
    try {
      if (openGroup) {
        localStorage.setItem(storageKey, openGroup);
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // ignore
    }
  }, [storageKey, openGroup]);

  // Ref map for scroll targets — caller attaches these to group container divs
  const groupRefs = useRef<Map<string, HTMLElement | null>>(new Map());

  const setGroupRef = useCallback((key: string) => (el: HTMLElement | null) => {
    groupRefs.current.set(key, el);
  }, []);

  const toggle = useCallback((key: string) => {
    setOpenGroup((prev) => {
      const next = prev === key ? null : key;
      // Smooth scroll to the group after state update
      if (next) {
        requestAnimationFrame(() => {
          const el = groupRefs.current.get(next);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });
      }
      return next;
    });
  }, []);

  const isOpen = useCallback((key: string) => openGroup === key, [openGroup]);

  const closeAll = useCallback(() => setOpenGroup(null), []);

  return { openGroup, toggle, isOpen, closeAll, setGroupRef };
}
