/**
 * useWizardDraft
 *
 * Persists wizard state to IndexedDB so users can recover if they navigate away.
 * Uses a simple key-value store pattern with a single "wizard_drafts" object store.
 */

import { useState, useEffect, useCallback, useRef } from "react";

const DB_NAME = "offgrid_wizard_drafts";
const DB_VERSION = 1;
const STORE_NAME = "drafts";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME, { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result?.value ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function dbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({ key, value, savedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch { /* silent */ }
}

async function dbDelete(key: string): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch { /* silent */ }
}

async function dbGetMeta(key: string): Promise<{ savedAt: string } | null> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ? { savedAt: req.result.savedAt } : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

interface UseWizardDraftOptions<T> {
  key: string;
  debounceMs?: number;
}

interface UseWizardDraftResult<T> {
  draft: T | null;
  draftSavedAt: string | null;
  hasDraft: boolean;
  saveDraft: (value: T) => void;
  clearDraft: () => void;
  loadingDraft: boolean;
}

export function useWizardDraft<T>({ key, debounceMs = 800 }: UseWizardDraftOptions<T>): UseWizardDraftResult<T> {
  const [draft, setDraft] = useState<T | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load draft on mount
  useEffect(() => {
    let cancelled = false;
    setLoadingDraft(true);
    Promise.all([dbGet<T>(key), dbGetMeta(key)]).then(([value, meta]) => {
      if (cancelled) return;
      if (value !== null) {
        setDraft(value);
        setHasDraft(true);
        setDraftSavedAt(meta?.savedAt ?? null);
      }
      setLoadingDraft(false);
    });
    return () => { cancelled = true; };
  }, [key]);

  const saveDraft = useCallback((value: T) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      await dbSet(key, value);
      const meta = await dbGetMeta(key);
      setDraftSavedAt(meta?.savedAt ?? new Date().toISOString());
      setHasDraft(true);
    }, debounceMs);
  }, [key, debounceMs]);

  const clearDraft = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    dbDelete(key);
    setDraft(null);
    setHasDraft(false);
    setDraftSavedAt(null);
  }, [key]);

  return { draft, draftSavedAt, hasDraft, saveDraft, clearDraft, loadingDraft };
}
