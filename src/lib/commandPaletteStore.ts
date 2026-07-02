/**
 * commandPaletteStore.ts — IndexedDB-backed async storage for CommandPalette
 *
 * Migrates from localStorage (offgrid_cmd_recent / offgrid_cmd_favorites)
 * to IndexedDB for structured, long-term local storage.
 *
 * Auto-migrates existing localStorage data on first access.
 */

const DB_NAME = "offgrid_cmd";
const DB_VERSION = 1;
const STORE_NAME = "prefs";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getItem(key: string): Promise<string | null> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* ignore */ }
}

async function removeItem(key: string): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* ignore */ }
}

// ── Migration from localStorage (one-time) ──────────────────────────────────
let migrated = false;

async function maybeMigrate(): Promise<void> {
  if (migrated) return;
  migrated = true;

  try {
    const existingRecent = await getItem("recent");
    const existingFavorites = await getItem("favorites");
    if (existingRecent !== null || existingFavorites !== null) return; // Already migrated

    const oldRecent = localStorage.getItem("offgrid_cmd_recent");
    const oldFavorites = localStorage.getItem("offgrid_cmd_favorites");

    if (oldRecent) {
      await setItem("recent", oldRecent);
      localStorage.removeItem("offgrid_cmd_recent");
    }
    if (oldFavorites) {
      await setItem("favorites", oldFavorites);
      localStorage.removeItem("offgrid_cmd_favorites");
    }
  } catch { /* non-critical */ }
}

// ── Public API ──────────────────────────────────────────────────────────────

export async function getRecentIds(): Promise<string[]> {
  await maybeMigrate();
  try {
    const raw = await getItem("recent");
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

export async function addRecentId(id: string): Promise<void> {
  await maybeMigrate();
  try {
    const prev = await getRecentIds();
    const next = [id, ...prev.filter((r) => r !== id)].slice(0, 5);
    await setItem("recent", JSON.stringify(next));
  } catch { /* ignore */ }
}

export async function clearRecent(): Promise<void> {
  await maybeMigrate();
  try {
    await removeItem("recent");
  } catch { /* ignore */ }
}

export async function getFavoriteIds(): Promise<string[]> {
  await maybeMigrate();
  try {
    const raw = await getItem("favorites");
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

export async function toggleFavoriteId(id: string): Promise<boolean> {
  await maybeMigrate();
  try {
    const prev = await getFavoriteIds();
    const isFav = prev.includes(id);
    const next = isFav ? prev.filter((f) => f !== id) : [...prev, id];
    await setItem("favorites", JSON.stringify(next));
    return !isFav;
  } catch {
    return false;
  }
}