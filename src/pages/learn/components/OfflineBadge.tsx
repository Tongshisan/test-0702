import { useState, useEffect } from "react";
import { safeParseJson } from "@/lib/safeStorage";

const OFFLINE_CACHE_KEY = "learn_offline_cache_v1";

interface CacheEntry {
  page: string;
  cachedAt: number;
  sections: string[];
}

export function isPageCached(page: string): boolean {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return false;
    const cache = safeParseJson(raw, [] as CacheEntry[]);
    const entry = cache.find((c) => c.page === page);
    if (!entry) return false;
    // Cache valid for 30 days
    return Date.now() - entry.cachedAt < 30 * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function cachePage(page: string, sections: string[]) {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    const cache: CacheEntry[] = safeParseJson(raw, [] as CacheEntry[]);
    const idx = cache.findIndex((c) => c.page === page);
    const entry = { page, cachedAt: Date.now(), sections };
    if (idx >= 0) cache[idx] = entry;
    else cache.push(entry);
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(cache));
  } catch { /* noop */ }
}

interface Props {
  page: string;
  showLabel?: boolean;
}

export default function OfflineBadge({ page, showLabel = false }: Props) {
  const [cached, setCached] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    setCached(isPageCached(page));
    const handler = () => setOnline(navigator.onLine);
    window.addEventListener("online", handler);
    window.addEventListener("offline", handler);
    return () => {
      window.removeEventListener("online", handler);
      window.removeEventListener("offline", handler);
    };
  }, [page]);

  // Only show when offline and page IS cached, or when online to indicate cacheable
  if (online && !showLabel) return null;

  if (!online && cached) {
    return (
      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
        <i className="ri-wifi-off-line text-[8px]" />
        Available offline
      </span>
    );
  }

  if (online && showLabel) {
    return (
      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-stone-50 text-stone-400 border border-stone-200">
        <i className="ri-download-cloud-line text-[8px]" />
        Cache for offline
      </span>
    );
  }

  return null;
}