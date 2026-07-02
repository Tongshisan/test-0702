import { useState, useEffect, useCallback } from "react";
import { safeParseJson } from "@/lib/safeStorage";

const STORAGE_KEY_PREFIX = "learn_section_read_v1_";
const READ_HISTORY_KEY = "learn_read_history_v1";
const LAST_SECTION_KEY = "learn_last_section_v1";

interface ReadHistoryEntry {
  page: string;
  pageLabel: string;
  sectionId: string;
  sectionLabel: string;
  timestamp: number;
}

function getKey(page: string) {
  return `${STORAGE_KEY_PREFIX}${page.replace(/\//g, "_")}`;
}

function loadRead(page: string): Set<string> {
  const raw = localStorage.getItem(getKey(page));
  return new Set(safeParseJson(raw, [] as string[]));
}

function saveRead(page: string, set: Set<string>) {
  try { localStorage.setItem(getKey(page), JSON.stringify([...set])); } catch { /* noop */ }
}

function addToHistory(entry: ReadHistoryEntry) {
  try {
    const raw = localStorage.getItem(READ_HISTORY_KEY);
    const history: ReadHistoryEntry[] = safeParseJson(raw, []);
    const filtered = history.filter((h) => !(h.page === entry.page && h.sectionId === entry.sectionId));
    filtered.unshift(entry);
    const trimmed = filtered.slice(0, 20);
    localStorage.setItem(READ_HISTORY_KEY, JSON.stringify(trimmed));
  } catch { /* noop */ }
}

function saveLastSection(page: string, pageLabel: string, sectionId: string, sectionLabel: string) {
  try {
    localStorage.setItem(LAST_SECTION_KEY, JSON.stringify({
      page, pageLabel, sectionId, sectionLabel, timestamp: Date.now(),
    }));
  } catch { /* noop */ }
}

interface Options {
  page: string;
  sectionIds: string[];
  threshold?: number;
  pageLabel?: string;
  sectionLabels?: Record<string, string>;
  onSectionRead?: (sectionLabel: string) => void;
}

export function useLearnSectionProgress({ page, sectionIds, threshold = 200, pageLabel = "", sectionLabels = {}, onSectionRead }: Options) {
  const [readSections, setReadSections] = useState<Set<string>>(() => loadRead(page));

  const markRead = useCallback((sectionId: string) => {
    setReadSections((prev) => {
      if (prev.has(sectionId)) return prev;
      const next = new Set(prev);
      next.add(sectionId);
      saveRead(page, next);
      const label = sectionLabels[sectionId] ?? sectionId;
      addToHistory({ page, pageLabel: pageLabel || page, sectionId, sectionLabel: label, timestamp: Date.now() });
      saveLastSection(page, pageLabel || page, sectionId, label);
      if (onSectionRead) onSectionRead(label);
      return next;
    });
  }, [page, pageLabel, sectionLabels, onSectionRead]);

  useEffect(() => {
    const handleScroll = () => {
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= threshold) {
          markRead(id);
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sectionIds, threshold, markRead]);

  return { readSections, markRead };
}