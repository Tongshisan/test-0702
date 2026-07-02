/**
 * locationStore.ts — IndexedDB-backed store for recent location searches
 *
 * Replaces the localStorage pattern used in UnifiedLocationPicker.
 * Follows the same structure as commandPaletteStore and rigCommandStore.
 *
 * Auto-migrates from the old localStorage key "offgrid-recent-locations"
 * on first read (one-shot migration, clears old key after).
 */

const DB_NAME = "offgrid-location-store";
const STORE_NAME = "recent_locations";
const DB_VERSION = 1;
const MAX_RECENT = 5;
const LS_MIGRATE_KEY = "offgrid-recent-locations";

export interface StoredRecentLocation {
  name: string;
  lat: number;
  lon: number;
  country?: string;
  state?: string;
  postcode?: string;
  placeType?: string;
  timestamp: number;
}

// ── DB bootstrap ─────────────────────────────────────────────────────────────

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (ev) => {
      const db = (ev.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "name" });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
    };

    req.onsuccess = (ev) => resolve((ev.target as IDBOpenDBRequest).result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });

  return dbPromise;
}

// ── Internal helpers ──────────────────────────────────────────────────────────

async function readAll(): Promise<StoredRecentLocation[]> {
  try {
    const db = await openDb();
    return new Promise<StoredRecentLocation[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).index("timestamp").getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredRecentLocation[]) ?? [];
        // Descending by timestamp (newest first)
        rows.sort((a, b) => b.timestamp - a.timestamp);
        resolve(rows.slice(0, MAX_RECENT));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function upsert(item: StoredRecentLocation): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    // Prune old entries beyond MAX_RECENT
    const all = await readAll();
    if (all.length > MAX_RECENT) {
      const db2 = await openDb();
      const toDelete = all.slice(MAX_RECENT);
      await new Promise<void>((resolve, reject) => {
        const tx2 = db2.transaction(STORE_NAME, "readwrite");
        let pending = toDelete.length;
        if (pending === 0) { resolve(); return; }
        for (const entry of toDelete) {
          const r = tx2.objectStore(STORE_NAME).delete(entry.name);
          r.onsuccess = () => { pending -= 1; if (pending === 0) resolve(); };
          r.onerror = () => reject(r.error);
        }
      });
    }
  } catch {
    /* non-critical */
  }
}

async function clearAll(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    /* non-critical */
  }
}

// ── One-shot localStorage migration ──────────────────────────────────────────

let migrated = false;

async function maybeRunMigration(): Promise<void> {
  if (migrated) return;
  migrated = true;
  try {
    const raw = localStorage.getItem(LS_MIGRATE_KEY);
    if (!raw) return;
    const items = JSON.parse(raw) as StoredRecentLocation[];
    if (!Array.isArray(items)) return;
    // Insert in reverse order so newest ends up on top
    const sorted = [...items].sort((a, b) => a.timestamp - b.timestamp);
    for (const item of sorted) {
      await upsert(item);
    }
    localStorage.removeItem(LS_MIGRATE_KEY);
  } catch {
    /* migration failure is silent */
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Load recent location searches (newest first, max 5) */
export async function getRecentLocations(): Promise<StoredRecentLocation[]> {
  await maybeRunMigration();
  return readAll();
}

/** Save a location to recent searches */
export async function saveRecentLocation(location: Omit<StoredRecentLocation, "timestamp">): Promise<void> {
  await maybeRunMigration();
  await upsert({ ...location, timestamp: Date.now() });
}

/** Clear all recent location searches */
export async function clearRecentLocations(): Promise<void> {
  await clearAll();
  // Also clear the old LS key if still there
  try { localStorage.removeItem(LS_MIGRATE_KEY); } catch { /* noop */ }
}