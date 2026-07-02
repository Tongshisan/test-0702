import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ── IndexedDB helpers for guest notes ────────────────────────────────────────
const DB_NAME = "learn_notes_db";
const DB_VERSION = 1;
const STORE = "notes";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("by_section", ["page", "section_id"], { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface LearnNote {
  id: string;
  page: string;
  page_label: string;
  section_id: string;
  section_label: string;
  note_text: string;
  created_at: string;
  updated_at: string;
  user_id?: string | null;
}

async function getLocalNote(page: string, sectionId: string): Promise<LearnNote | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const idx = tx.objectStore(STORE).index("by_section");
      const req = idx.get([page, sectionId]);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function saveLocalNote(note: LearnNote): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(note);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch { /* silent */ }
}

async function deleteLocalNote(page: string, sectionId: string): Promise<void> {
  try {
    const db = await openDB();
    const existing = await getLocalNote(page, sectionId);
    if (!existing) return;
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(existing.id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch { /* silent */ }
}

// ── Shared event bus so LearnNotesPanel can react to note changes ─────────────
export const noteEventBus = new EventTarget();
export function emitNoteChange() {
  noteEventBus.dispatchEvent(new Event("notes_changed"));
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  page: string;
  pageLabel: string;
  sectionId: string;
  sectionLabel: string;
  /** "dark" (default) for dark-background pages, "light" for light-background pages */
  theme?: "dark" | "light";
}

const MAX_CHARS = 500;

export default function SectionNotes({ page, pageLabel, sectionId, sectionLabel, theme = "dark" }: Props) {
  const isLight = theme === "light";
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [savedNote, setSavedNote] = useState<LearnNote | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Load existing note on mount
  const loadNote = useCallback(async () => {
    if (user) {
      const { data } = await supabase
        .from("learn_notes")
        .select("*")
        .eq("user_id", user.id)
        .eq("page", page)
        .eq("section_id", sectionId)
        .maybeSingle();
      setSavedNote(data ?? null);
      if (data) setText(data.note_text);
    } else {
      const local = await getLocalNote(page, sectionId);
      setSavedNote(local);
      if (local) setText(local.note_text);
    }
  }, [user, page, sectionId]);

  useEffect(() => {
    loadNote();
  }, [loadNote]);

  const handleSave = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setSaving(true);

    const now = new Date().toISOString();

    if (user) {
      if (savedNote) {
        await supabase
          .from("learn_notes")
          .update({ note_text: trimmed, updated_at: now })
          .eq("id", savedNote.id);
      } else {
        await supabase.from("learn_notes").insert({
          user_id: user.id,
          page,
          page_label: pageLabel,
          section_id: sectionId,
          section_label: sectionLabel,
          note_text: trimmed,
        });
      }
      await loadNote();
    } else {
      const note: LearnNote = {
        id: savedNote?.id ?? `${page}-${sectionId}-${Date.now()}`,
        page,
        page_label: pageLabel,
        section_id: sectionId,
        section_label: sectionLabel,
        note_text: trimmed,
        created_at: savedNote?.created_at ?? now,
        updated_at: now,
        user_id: null,
      };
      await saveLocalNote(note);
      setSavedNote(note);
    }

    setSaving(false);
    setEditing(false);
    emitNoteChange();
  };

  const handleDelete = async () => {
    if (!savedNote) return;
    setDeleting(true);

    if (user) {
      await supabase.from("learn_notes").delete().eq("id", savedNote.id);
    } else {
      await deleteLocalNote(page, sectionId);
    }

    setSavedNote(null);
    setText("");
    setEditing(false);
    setOpen(false);
    setDeleting(false);
    emitNoteChange();
  };

  const hasNote = !!savedNote;

  // Theme-aware class helpers
  const triggerCls = hasNote
    ? "text-[var(--color-warning)]/80 hover:text-[var(--color-warning)]"
    : isLight
    ? "text-stone-400 hover:text-stone-600"
    : "text-white/20 hover:text-white/45";

  const panelBg = isLight
    ? "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]"
    : "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]";

  const closeBtnCls = isLight
    ? "text-stone-400 hover:text-stone-600"
    : "text-white/25 hover:text-white/60";

  const noteTextCls = isLight ? "text-stone-600" : "text-white/65";
  const dateCls = isLight ? "text-stone-400" : "text-white/20";
  const textareaCls = isLight
    ? "bg-white border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-stone-700 placeholder-stone-400 focus:border-[var(--color-warning)]"
    : "bg-[#0d0d0d]/60 border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-white/75 placeholder-white/20 focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)]";
  const charCountCls = isLight
    ? text.length >= MAX_CHARS ? "text-[var(--color-danger)]" : "text-stone-400"
    : text.length >= MAX_CHARS ? "text-[var(--color-danger)]" : "text-white/20";
  const cancelBtnCls = isLight
    ? "text-stone-500 hover:text-stone-700"
    : "text-white/40 hover:text-white/70";
  const infoTextCls = isLight ? "text-stone-400" : "text-white/20";

  return (
    <div className="mt-4">
      {/* Trigger row */}
      {!open && (
        <button
          onClick={() => { setOpen(true); if (hasNote) setEditing(false); }}
          className={`flex items-center gap-2 text-xs transition-colors cursor-pointer group ${triggerCls}`}
        >
          <div className={`w-4 h-4 flex items-center justify-center flex-shrink-0`}>
            <i className={hasNote ? "ri-sticky-note-fill text-xs" : "ri-sticky-note-line text-xs"} />
          </div>
          {hasNote ? "View my note" : "Add a note to this section"}
        </button>
      )}

      {/* Expanded panel */}
      {open && (
        <div className={`border rounded-xl p-4 mt-1 ${panelBg}`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 flex items-center justify-center">
                <i className="ri-sticky-note-fill text-[var(--color-warning)] text-sm" />
              </div>
              <span className="text-xs font-semibold text-[var(--color-warning)]">My Note — {sectionLabel}</span>
            </div>
            <button
              onClick={() => { setOpen(false); setEditing(false); if (!hasNote) setText(""); }}
              className={`w-5 h-5 flex items-center justify-center transition-colors cursor-pointer ${closeBtnCls}`}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* View mode */}
          {hasNote && !editing && (
            <div>
              <p className={`text-sm leading-relaxed whitespace-pre-wrap mb-3 ${noteTextCls}`}>{savedNote!.note_text}</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setEditing(true); setText(savedNote!.note_text); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] text-[var(--color-warning)] text-xs font-semibold hover:bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-edit-line text-xs" /> Edit
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]/70 text-xs font-semibold hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <i className="ri-delete-bin-line text-xs" /> {deleting ? "Deleting..." : "Delete"}
                </button>
                <span className={`text-[10px] ml-auto ${dateCls}`}>
                  {new Date(savedNote!.updated_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          )}

          {/* Edit / new mode */}
          {(!hasNote || editing) && (
            <div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
                placeholder={`Jot your thoughts on "${sectionLabel}"...`}
                rows={3}
                className={`w-full border rounded-lg px-3 py-2.5 text-sm resize-none focus:outline-none transition-colors leading-relaxed ${textareaCls}`}
              />
              <div className="flex items-center justify-between mt-2">
                <span className={`text-[10px] ${charCountCls}`}>
                  {text.length}/{MAX_CHARS}
                </span>
                <div className="flex items-center gap-2">
                  {editing && (
                    <button
                      onClick={() => { setEditing(false); setText(savedNote?.note_text ?? ""); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${cancelBtnCls}`}
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={handleSave}
                    disabled={saving || !text.trim()}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)] text-xs font-semibold hover:bg-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    {saving ? (
                      <><div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] border-t-[var(--color-warning)] rounded-full animate-spin" /> Saving...</>
                    ) : (
                      <><i className="ri-save-line text-xs" /> Save Note</>
                    )}
                  </button>
                </div>
              </div>
              {!user && (
                <p className={`text-[10px] mt-2 leading-relaxed ${infoTextCls}`}>
                  <i className="ri-information-line mr-1" />
                  Saved locally on this device. Sign in to sync notes across devices.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
