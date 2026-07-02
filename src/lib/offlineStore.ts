/**
 * OfflineStore — IndexedDB-based form caching and background sync
 *
 * Features:
 * - Cache form submissions when offline
 * - Queue for background sync
 * - Offline indicator state
 * - Tool page caching for offline calculator use
 */

const DB_NAME = "offgrid-offline";
const DB_VERSION = 1;

interface PendingSubmission {
  id: string;
  type: "journal_entry" | "soc_checkin" | "trip_update" | "community_post" | "form_submission";
  data: Record<string, unknown>;
  endpoint: string;
  method: "POST" | "PUT" | "PATCH";
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

interface CachedPage {
  path: string;
  html: string;
  cachedAt: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains("submissions")) {
        db.createObjectStore("submissions", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("pages")) {
        db.createObjectStore("pages", { keyPath: "path" });
      }
      if (!db.objectStoreNames.contains("formDrafts")) {
        db.createObjectStore("formDrafts", { keyPath: "id" });
      }
    };
  });

  return dbPromise;
}

// ── Pending Submissions ────────────────────────────────────────────────────

export async function queueSubmission(
  type: PendingSubmission["type"],
  data: Record<string, unknown>,
  endpoint: string,
  method: PendingSubmission["method"] = "POST"
): Promise<string> {
  const db = await openDB();
  const id = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const submission: PendingSubmission = {
    id,
    type,
    data,
    endpoint,
    method,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };

  const tx = db.transaction("submissions", "readwrite");
  await new Promise<void>((resolve, reject) => {
    const store = tx.objectStore("submissions");
    const req = store.put(submission);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  // Request background sync if available
  if ("serviceWorker" in navigator && "SyncManager" in window) {
    const registration = await navigator.serviceWorker.ready;
    try {
      await (registration as ServiceWorkerRegistration & { sync: { register: (tag: string) => Promise<void> } }).sync.register("offline-form-sync");
    } catch {
      // Background sync not supported or denied
    }
  }

  return id;
}

export async function getPendingSubmissions(): Promise<PendingSubmission[]> {
  const db = await openDB();
  const tx = db.transaction("submissions", "readonly");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("submissions");
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as PendingSubmission[]);
    req.onerror = () => reject(req.error);
  });
}

export async function removeSubmission(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("submissions", "readwrite");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("submissions");
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function updateSubmissionError(id: string, error: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("submissions", "readwrite");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("submissions");
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const sub = getReq.result as PendingSubmission;
      if (sub) {
        sub.retryCount++;
        sub.lastError = error;
        const putReq = store.put(sub);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      } else {
        resolve();
      }
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

// ── Form Drafts ────────────────────────────────────────────────────────────

export async function saveFormDraft(id: string, data: Record<string, unknown>): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("formDrafts", "readwrite");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("formDrafts");
    const req = store.put({ id, data, savedAt: new Date().toISOString() });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getFormDraft(id: string): Promise<Record<string, unknown> | null> {
  const db = await openDB();
  const tx = db.transaction("formDrafts", "readonly");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("formDrafts");
    const req = store.get(id);
    req.onsuccess = () => {
      const result = req.result;
      resolve(result?.data ?? null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteFormDraft(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("formDrafts", "readwrite");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("formDrafts");
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ── Page Caching ───────────────────────────────────────────────────────────

export async function cachePage(path: string, html: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("pages", "readwrite");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("pages");
    const req = store.put({ path, html, cachedAt: new Date().toISOString() });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getCachedPage(path: string): Promise<string | null> {
  const db = await openDB();
  const tx = db.transaction("pages", "readonly");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore("pages");
    const req = store.get(path);
    req.onsuccess = () => {
      const result = req.result as CachedPage | undefined;
      if (!result) { resolve(null); return; }
      // Check if cache is older than 7 days
      const age = Date.now() - new Date(result.cachedAt).getTime();
      if (age > 7 * 86400000) {
        resolve(null);
        return;
      }
      resolve(result.html);
    };
    req.onerror = () => reject(req.error);
  });
}

// ── Online Status ──────────────────────────────────────────────────────────

export function isOnline(): boolean {
  return navigator.onLine;
}

export function isOffline(): boolean {
  return !navigator.onLine;
}

export function subscribeToOnlineStatus(
  onChange: (online: boolean) => void
): () => void {
  const handleOnline = () => onChange(true);
  const handleOffline = () => onChange(false);

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);

  return () => {
    window.removeEventListener("online", handleOnline);
    window.removeEventListener("offline", handleOffline);
  };
}

// ── Storage Estimate ─────────────────────────────────────────────────────

export async function getStorageEstimate(): Promise<{ usedMb: number; quotaMb: number } | null> {
  try {
    if ("storage" in navigator && "estimate" in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      const used = estimate.usage ?? 0;
      const quota = estimate.quota ?? 0;
      return {
        usedMb: Math.round(used / 1024 / 1024),
        quotaMb: Math.round(quota / 1024 / 1024),
      };
    }
  } catch { /* ignore */ }
  return null;
}

// ── Campsite Caching (legacy compatibility) ───────────────────────────────

export interface OfflineCampsite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: string;
  country: string;
  state_region?: string;
  avg_sun_hours?: number;
  solar_score?: number;
  is_free?: boolean;
  facilities?: string[];
  psh_jan?: number;
  psh_feb?: number;
  psh_mar?: number;
  psh_apr?: number;
  psh_may?: number;
  psh_jun?: number;
  psh_jul?: number;
  psh_aug?: number;
  psh_sep?: number;
  psh_oct?: number;
  psh_nov?: number;
  psh_dec?: number;
  photo_url?: string;
  avg_signal_bars?: number;
  avg_road_condition?: string;
  common_shade_level?: string;
  starlink_success_rate?: number;
  _cached_at?: number;
}

export interface OfflinePack {
  id: string;
  label: string;
  country: string;
  campsiteCount: number;
  sizeEstimateKb: number;
  downloadedAt: number;
  version: number;
}

const CAMPSITES_STORE = "offline_campsites";
const PACKS_STORE = "offline_packs";

async function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("offgrid-offline-v2", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(CAMPSITES_STORE)) {
        db.createObjectStore(CAMPSITES_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(PACKS_STORE)) {
        db.createObjectStore(PACKS_STORE, { keyPath: "id" });
      }
    };
  });
}

export async function saveCampsitesOffline(campsites: OfflineCampsite[]): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction(CAMPSITES_STORE, "readwrite");
  const store = tx.objectStore(CAMPSITES_STORE);

  for (const campsite of campsites) {
    await new Promise<void>((resolve, reject) => {
      const req = store.put(campsite);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

export async function savePackMeta(pack: OfflinePack): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction(PACKS_STORE, "readwrite");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore(PACKS_STORE);
    const req = store.put(pack);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getAllPackMeta(): Promise<OfflinePack[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(PACKS_STORE, "readonly");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore(PACKS_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as OfflinePack[]);
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineCampsiteCount(): Promise<number> {
  const db = await openOfflineDB();
  const tx = db.transaction(CAMPSITES_STORE, "readonly");

  return new Promise((resolve, reject) => {
    const store = tx.objectStore(CAMPSITES_STORE);
    const req = store.count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await openOfflineDB();

  await Promise.all([
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CAMPSITES_STORE, "readwrite");
      const req = tx.objectStore(CAMPSITES_STORE).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    }),
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PACKS_STORE, "readwrite");
      const req = tx.objectStore(PACKS_STORE).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    }),
  ]);
}

// ── Sync All Pending ───────────────────────────────────────────────────────

export async function syncAllPending(): Promise<{
  success: number;
  failed: number;
  errors: string[];
}> {
  const submissions = await getPendingSubmissions();
  let success = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const sub of submissions) {
    try {
      // Attempt to sync via Supabase
      const { supabase } = await import("./supabase");
      const { error } = await supabase.from(sub.endpoint).insert(sub.data);

      if (error) {
        throw new Error(error.message);
      }

      await removeSubmission(sub.id);
      success++;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      await updateSubmissionError(sub.id, errorMsg);
      failed++;
      errors.push(`${sub.type}: ${errorMsg}`);
    }
  }

  return { success, failed, errors };
}