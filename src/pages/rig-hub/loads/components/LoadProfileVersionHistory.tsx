/**
 * LoadProfileVersionHistory
 *
 * Shows the last 5 saved versions of a load profile (stored in IndexedDB).
 * Allows restoring any previous version.
 */

import { useState, useEffect, useCallback } from "react";

const DB_NAME = "offgrid_load_profile_history";
const DB_VERSION = 1;
const STORE_NAME = "versions";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface LoadProfileVersion {
  id?: number;
  profileId: string;
  profileName: string;
  savedAt: string;
  dcLoads: unknown[];
  acLoads: unknown[];
  totalWh: number;
}

export async function saveLoadProfileVersion(version: Omit<LoadProfileVersion, "id">): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.add(version);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    // Prune to last 5 per profileId
    await pruneVersions(db, version.profileId);
  } catch { /* silent */ }
}

async function pruneVersions(db: IDBDatabase, profileId: string): Promise<void> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const all = (req.result as LoadProfileVersion[]).filter((v) => v.profileId === profileId);
      // Sort by id descending (newest first)
      all.sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
      // Delete all beyond the 5 most recent
      const toDelete = all.slice(5);
      toDelete.forEach((v) => { if (v.id) store.delete(v.id); });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    };
    req.onerror = () => resolve();
  });
}

export async function getLoadProfileVersions(profileId: string): Promise<LoadProfileVersion[]> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const all = (req.result as LoadProfileVersion[])
          .filter((v) => v.profileId === profileId)
          .sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
          .slice(0, 5);
        resolve(all);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

interface Props {
  profileId: string;
  profileName: string;
  onRestore: (version: LoadProfileVersion) => void;
  color?: string;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default function LoadProfileVersionHistory({ profileId, profileName, onRestore, color = "var(--color-learn)" }: Props) {
  const [versions, setVersions] = useState<LoadProfileVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<LoadProfileVersion | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const v = await getLoadProfileVersions(profileId);
    setVersions(v);
    setLoading(false);
  }, [profileId]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
        style={{ color: "var(--color-ink-faint)" }}
        onMouseEnter={(e) => { e.currentTarget.style.color = color; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = "#a0b0a4"; }}
        title="View version history"
      >
        <i className="ri-history-line text-xs" />
        Version history
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="bg-white border border-[#e0dbd0] rounded-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e0dbd0]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
              <i className="ri-history-line text-sm" style={{ color }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Version History</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{profileName} · last 5 saves</p>
            </div>
          </div>
          <button onClick={() => setOpen(false)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors hover:bg-[#f0ece4]">
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>

        <div className="p-5">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} />
            </div>
          ) : versions.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${color}10` }}>
                <i className="ri-history-line text-xl" style={{ color }} />
              </div>
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>No saved versions yet</p>
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Versions are saved automatically each time you save this profile.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {versions.map((v, i) => (
                <div
                  key={v.id}
                  className="flex items-center gap-3 p-3 rounded-xl border"
                  style={{ borderColor: "#f0ece4", background: i === 0 ? `${color}04` : "#fafaf8" }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}10` }}>
                    <i className="ri-save-line text-sm" style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                        {i === 0 ? "Latest save" : `Version ${versions.length - i}`}
                      </p>
                      {i === 0 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}15`, color }}>Current</span>
                      )}
                    </div>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {timeAgo(v.savedAt)} · {v.dcLoads.length} DC + {v.acLoads.length} AC loads · {Math.round(v.totalWh)}Wh/day
                    </p>
                  </div>
                  {i > 0 && (
                    <button
                      onClick={() => setRestoreTarget(v)}
                      className="text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                      style={{ color }}
                      onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.7"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
                    >
                      Restore
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Restore confirmation */}
        {restoreTarget && (
          <div className="px-5 pb-5">
            <div className="p-3 rounded-xl" style={{ background: "rgba(232,160,32,0.06)", border: "1px solid rgba(232,160,32,0.2)" }}>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Restore this version?</p>
              <p className="text-[11px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
                This will replace your current loads with the version from {timeAgo(restoreTarget.savedAt)}.
                Your current state will be saved as a new version first.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => { onRestore(restoreTarget); setRestoreTarget(null); setOpen(false); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: color }}
                >
                  <i className="ri-history-line text-xs" />Restore version
                </button>
                <button
                  onClick={() => setRestoreTarget(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "#e0dbd0", color: "#6b7c6e" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
