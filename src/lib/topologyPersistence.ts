import type { Point } from "@/pages/home/components/topology/types";
import type { WireConnectionOverride } from "@/pages/home/components/topology/types";

const DB_NAME = "topology_layout_db";
const DB_VERSION = 1;
const STORE_NAME = "layouts";

interface TopologyLayoutRecord {
  rigId: string;
  positions: Record<string, Point>;
  wireOverrides: Record<string, WireConnectionOverride>;
  savedAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "rigId" });
      }
    };
  });
}

export async function saveTopologyLayout(
  rigId: string,
  positions: Map<string, Point>,
  wireOverrides: Map<string, WireConnectionOverride>,
): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);

    const positionsRecord: Record<string, Point> = {};
    for (const [k, v] of positions) {
      positionsRecord[k] = v;
    }

    const overridesRecord: Record<string, WireConnectionOverride> = {};
    for (const [k, v] of wireOverrides) {
      overridesRecord[k] = v;
    }

    const record: TopologyLayoutRecord = {
      rigId,
      positions: positionsRecord,
      wireOverrides: overridesRecord,
      savedAt: Date.now(),
    };

    store.put(record);
    tx.oncomplete = () => db.close();
  } catch {
    // IndexedDB failures are non-critical; silently ignore
  }
}

export async function loadTopologyLayout(
  rigId: string,
): Promise<{ positions: Map<string, Point>; wireOverrides: Map<string, WireConnectionOverride> } | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(rigId);

    return new Promise((resolve) => {
      req.onsuccess = () => {
        const result = req.result as TopologyLayoutRecord | undefined;
        if (!result) {
          resolve(null);
          db.close();
          return;
        }

        const positions = new Map<string, Point>();
        for (const [k, v] of Object.entries(result.positions)) {
          if (v && typeof v.x === "number" && typeof v.y === "number") {
            positions.set(k, { x: v.x, y: v.y });
          }
        }

        const wireOverrides = new Map<string, WireConnectionOverride>();
        for (const [k, v] of Object.entries(result.wireOverrides)) {
          if (v && typeof v.edgeKey === "string") {
            wireOverrides.set(k, {
              edgeKey: v.edgeKey,
              fromPointId: v.fromPointId,
              toPointId: v.toPointId,
            });
          }
        }

        resolve({ positions, wireOverrides });
        db.close();
      };
      req.onerror = () => {
        resolve(null);
        db.close();
      };
    });
  } catch {
    return null;
  }
}

export async function clearTopologyLayout(rigId: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.delete(rigId);
    tx.oncomplete = () => db.close();
  } catch {
    // Silently ignore
  }
}