// ═══════════════════════════════════════════════════════════════════════════════
//  Watt Offline Queue — IndexedDB backed queue for offline Watt questions
//  Stores questions when offline, syncs when connection returns (Jordan critical)
// ═══════════════════════════════════════════════════════════════════════════════

const DB_NAME = "watt_offline_queue";
const STORE_NAME = "pending_questions";
const DB_VERSION = 1;

interface PendingQuestion {
  id: string;
  question: string;
  imageUrl?: string;
  responseMode?: string;
  threadId: string;
  createdAt: number;
  attempts: number;
  lastAttempt?: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
  return dbPromise;
}

export async function queueOfflineQuestion(
  question: string,
  threadId: string,
  imageUrl?: string,
  responseMode?: string
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  const pending: PendingQuestion = {
    id: `offline_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    question,
    imageUrl,
    responseMode,
    threadId,
    createdAt: Date.now(),
    attempts: 0,
  };
  store.put(pending);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingQuestions(): Promise<PendingQuestion[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readonly");
  const store = tx.objectStore(STORE_NAME);
  const req = store.getAll();
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result as PendingQuestion[]);
    req.onerror = () => reject(req.error);
  });
}

export async function removePendingQuestion(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  store.delete(id);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearOfflineQueue(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  store.clear();
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function isOnline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine;
}

export function addOnlineListener(callback: () => void): () => void {
  const handler = () => { if (navigator.onLine) callback(); };
  window.addEventListener("online", handler);
  return () => window.removeEventListener("online", handler);
}