import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { LEARN_MODULES } from "@/mocks/learnDashboard";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

const BOOKMARKS_KEY = "learn_bookmarks_v1";

export interface Bookmark {
  id: string;
  to: string;
  label: string;
  sub: string;
  icon: string;
  savedAt: number;
}

// ── localStorage helpers (fallback + sync source) ───────────────────────────
function loadLocalBookmarks(): Bookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    return safeParseJson(raw, [] as Bookmark[]);
  } catch { return []; }
}

function saveLocalBookmarks(bookmarks: Bookmark[]) {
  try { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks)); } catch { /* noop */ }
}

// ── Supabase sync ────────────────────────────────────────────────────────────
async function syncBookmarksToSupabase(userId: string, bookmarks: Bookmark[]) {
  try {
    // Upsert all bookmarks
    const rows = bookmarks.map((b) => ({
      user_id: userId,
      type: "learn_section" as const,
      item_id: b.id,
      title: b.label,
      url: b.to,
      metadata: { sub: b.sub, icon: b.icon },
    }));
    if (rows.length > 0) {
      await supabase.from("user_bookmarks").upsert(rows, { onConflict: "user_id,type,item_id" });
    }
  } catch { /* silent */ }
}

async function loadBookmarksFromSupabase(userId: string): Promise<Bookmark[] | null> {
  try {
    const { data } = await supabase
      .from("user_bookmarks")
      .select("item_id, title, url, metadata, created_at")
      .eq("user_id", userId)
      .eq("type", "learn_section")
      .order("created_at", { ascending: false });
    if (!data) return null;
    return data.map((row) => ({
      id: row.item_id,
      to: row.url,
      label: row.title,
      sub: row.metadata?.sub ?? "",
      icon: row.metadata?.icon ?? "ri-bookmark-line",
      savedAt: new Date(row.created_at).getTime(),
    }));
  } catch { return null; }
}

export function isBookmarked(id: string): boolean {
  return loadLocalBookmarks().some((b) => b.id === id);
}

export function toggleBookmark(item: { id: string; to: string; label: string; sub: string; icon: string }, userId?: string): boolean {
  const existing = loadLocalBookmarks();
  const idx = existing.findIndex((b) => b.id === item.id);
  let next: Bookmark[];
  if (idx >= 0) {
    existing.splice(idx, 1);
    next = existing;
    // Also delete from Supabase
    if (userId) {
      supabase.from("user_bookmarks").delete()
        .eq("user_id", userId)
        .eq("type", "learn_section")
        .eq("item_id", item.id)
        .then(() => {});
    }
    saveLocalBookmarks(next);
    return false;
  }
  next = [{ ...item, savedAt: Date.now() }, ...existing];
  saveLocalBookmarks(next);
  if (userId) syncBookmarksToSupabase(userId, next);
  return true;
}

interface Props {
  onCountChange?: (count: number) => void;
}

export default function BookmarksShelf({ onCountChange }: Props) {
  const { user } = useAuth();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [mounted, setMounted] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Load from Supabase first (if logged in), fallback to localStorage
  useEffect(() => {
    setMounted(true);
    if (user?.id) {
      setSyncing(true);
      loadBookmarksFromSupabase(user.id).then((remote) => {
        if (remote && remote.length > 0) {
          setBookmarks(remote);
          saveLocalBookmarks(remote);
        } else {
          setBookmarks(loadLocalBookmarks());
        }
        setSyncing(false);
      });
    } else {
      setBookmarks(loadLocalBookmarks());
    }
  }, [user?.id]);

  useEffect(() => {
    onCountChange?.(bookmarks.length);
  }, [bookmarks, onCountChange]);

  const removeBookmark = useCallback((id: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      saveLocalBookmarks(next);
      if (user?.id) {
        supabase.from("user_bookmarks").delete()
          .eq("user_id", user.id)
          .eq("type", "learn_section")
          .eq("item_id", id)
          .then(() => {});
      }
      return next;
    });
  }, [user?.id]);

  if (!mounted || bookmarks.length === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-stone-800">Saved for Later</h2>
        <div className="flex items-center gap-2">
          {syncing && <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />}
          <span className="text-[10px] text-stone-400">{bookmarks.length} bookmark{bookmarks.length > 1 ? "s" : ""}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {bookmarks.map((b) => (
          <div
            key={b.id}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-stone-200 bg-white transition-all hover:border-stone-300"
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(45,106,79,0.06)" }}>
              <i className={`${b.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
            </div>
            <Link to={b.to} className="flex-1 min-w-0 cursor-pointer">
              <p className="text-xs font-semibold text-stone-700 truncate">{b.label}</p>
              <p className="text-[10px] text-stone-400 truncate">{b.sub}</p>
            </Link>
            <button
              onClick={() => removeBookmark(b.id)}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-stone-300 hover:text-stone-500 hover:bg-stone-50 transition-all cursor-pointer flex-shrink-0"
              title="Remove bookmark"
            >
              <i className="ri-bookmark-fill text-sm" style={{ color: "var(--color-learn)" }} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── BookmarkButton — reusable bookmark toggle for module cards ──────────────
interface BookmarkButtonProps {
  item: { id: string; to: string; label: string; sub: string; icon: string };
  onToggle?: (bookmarked: boolean) => void;
}

export function BookmarkButton({ item, onToggle }: BookmarkButtonProps) {
  const { user } = useAuth();
  const [bookmarked, setBookmarked] = useState(false);

  useEffect(() => {
    setBookmarked(isBookmarked(item.id));
  }, [item.id]);

  const handleToggle = useCallback(() => {
    const result = toggleBookmark(item, user?.id);
    setBookmarked(result);
    onToggle?.(result);
  }, [item, user?.id, onToggle]);

  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleToggle(); }}
      className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer flex-shrink-0"
      style={{
        background: bookmarked ? "rgba(45,106,79,0.08)" : "transparent",
        color: bookmarked ? "var(--color-learn)" : "#d0d0d0",
      }}
      title={bookmarked ? "Remove bookmark" : "Save for later"}
    >
      <i className={bookmarked ? "ri-bookmark-fill text-sm" : "ri-bookmark-line text-sm"} />
    </button>
  );
}