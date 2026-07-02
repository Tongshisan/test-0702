import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { LearnNote, noteEventBus } from "./SectionNotes";

// ── IndexedDB read-all helper ─────────────────────────────────────────────────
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

async function getAllLocalNotes(): Promise<LearnNote[]> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

// ── Page labels ───────────────────────────────────────────────────────────────
const PAGE_META: Record<string, { label: string; color: string; icon: string }> = {
  "electrical-basics": { label: "Electrical 101", color: "#10b981", icon: "ri-seedling-line" },
  "electrical-deep-dive": { label: "Electrical Deep Dive", color: "#f97316", icon: "ri-microscope-line" },
};

// ── Print helper ──────────────────────────────────────────────────────────────
function printNotes(notes: LearnNote[]) {
  const grouped: Record<string, LearnNote[]> = {};
  notes.forEach((n) => {
    const key = n.page;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(n);
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>My Learn Notes — DIY Off-Grid Advisor</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Georgia, serif; color: #1a1a1a; background: #fff; padding: 40px; max-width: 720px; margin: 0 auto; }
        .header { border-bottom: 2px solid #f97316; padding-bottom: 16px; margin-bottom: 32px; }
        .header h1 { font-size: 22px; font-weight: 700; color: #1a1a1a; }
        .header p { font-size: 12px; color: #666; margin-top: 4px; }
        .page-group { margin-bottom: 36px; }
        .page-title { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #f97316; border-bottom: 1px solid #e5e5e5; padding-bottom: 8px; margin-bottom: 16px; }
        .note-card { margin-bottom: 20px; padding: 14px 16px; border: 1px solid #e5e5e5; border-left: 3px solid #f97316; border-radius: 4px; }
        .note-section { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #888; margin-bottom: 6px; }
        .note-text { font-size: 14px; line-height: 1.7; color: #2a2a2a; white-space: pre-wrap; }
        .note-date { font-size: 10px; color: #aaa; margin-top: 8px; }
        .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e5e5; font-size: 10px; color: #aaa; }
        .disclaimer { margin-top: 24px; padding: 12px 16px; background: #fafafa; border: 1px solid #e5e5e5; border-radius: 4px; font-size: 11px; color: #888; line-height: 1.6; }
        @media print { body { padding: 20px; } }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>My Learning Notes</h1>
        <p>DIY Off-Grid Advisor &nbsp;·&nbsp; Printed ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}</p>
      </div>

      ${Object.entries(grouped).map(([page, pageNotes]) => {
        const meta = PAGE_META[page] ?? { label: page, color: "#f97316", icon: "" };
        return `
          <div class="page-group">
            <div class="page-title">${meta.label}</div>
            ${pageNotes
              .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
              .map((n) => `
                <div class="note-card">
                  <div class="note-section">${n.section_label}</div>
                  <div class="note-text">${n.note_text.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
                  <div class="note-date">Added ${new Date(n.updated_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}</div>
                </div>
              `).join("")}
          </div>
        `;
      }).join("")}

      <div class="disclaimer">
        These are your personal notes only. The educational content from DIY Off-Grid Advisor is proprietary and not included in this printout. For reference, visit the relevant pages on the site.
      </div>

      <div class="footer">
        DIY Off-Grid Advisor &nbsp;·&nbsp; diyoffgridadvisor.com &nbsp;·&nbsp; Your notes are private and belong to you.
      </div>
    </body>
    </html>
  `;

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); }, 400);
}

// ── Component ─────────────────────────────────────────────────────────────────
interface Props {
  currentPage?: string;
}

export default function LearnNotesPanel({ currentPage }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<LearnNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterPage, setFilterPage] = useState<string>("all");
  const panelRef = useRef<HTMLDivElement>(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    if (user) {
      const { data } = await supabase
        .from("learn_notes")
        .select("*")
        .eq("user_id", user.id)
        .order("page")
        .order("created_at");
      setNotes(data ?? []);
    } else {
      const local = await getAllLocalNotes();
      setNotes(local.sort((a, b) => a.page.localeCompare(b.page) || new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (open) loadNotes();
  }, [open, loadNotes]);

  // Listen for note changes from SectionNotes
  useEffect(() => {
    const handler = () => { if (open) loadNotes(); };
    noteEventBus.addEventListener("notes_changed", handler);
    return () => noteEventBus.removeEventListener("notes_changed", handler);
  }, [open, loadNotes]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const filteredNotes = filterPage === "all" ? notes : notes.filter((n) => n.page === filterPage);
  const pages = Array.from(new Set(notes.map((n) => n.page)));

  // Scroll to section on the current page
  const jumpToSection = (sectionId: string, page: string) => {
    if (currentPage && page === currentPage) {
      const el = document.getElementById(sectionId);
      if (el) {
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
        setOpen(false);
      }
    } else {
      const meta = PAGE_META[page];
      if (meta) {
        setOpen(false);
        navigate(`/${page}`, { state: { scrollToSection: sectionId } });
      }
    }
  };

  return (
    <div ref={panelRef} className="fixed bottom-6 right-6 z-50">
      {/* Floating trigger button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-full border shadow-lg transition-all cursor-pointer whitespace-nowrap ${
          open
            ? "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] text-[var(--color-warning)]"
            : notes.length > 0
            ? "bg-[#1a1a1a] border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)] hover:border-[color-mix(in_srgb,var(--color-warning)_50%,transparent)] hover:text-[var(--color-warning)]"
            : "bg-[#1a1a1a] border-white/10 text-white/35 hover:text-white/60 hover:border-white/20"
        }`}
        title="My section notes"
      >
        <div className="w-4 h-4 flex items-center justify-center relative">
          <i className={`text-sm ${notes.length > 0 ? "ri-sticky-note-fill" : "ri-sticky-note-line"}`} />
          {notes.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 flex items-center justify-center bg-[var(--color-warning)] text-[#0d0d0d] text-[8px] font-black rounded-full">
              {notes.length > 9 ? "9+" : notes.length}
            </span>
          )}
        </div>
        <span className="text-xs font-semibold">My Notes</span>
      </button>

      {/* Panel */}
      {open && (
        <div className="absolute bottom-full right-0 mb-3 w-80 bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-white/8 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center">
                <i className="ri-sticky-note-fill text-[var(--color-warning)] text-sm" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">My Notes</p>
                <p className="text-[10px] text-white/30">{notes.length} note{notes.length !== 1 ? "s" : ""} saved</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {notes.length > 0 && (
                <button
                  onClick={() => printNotes(filteredNotes.length > 0 ? filteredNotes : notes)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/40 hover:text-white/70 hover:bg-white/8 transition-colors cursor-pointer text-xs font-semibold whitespace-nowrap"
                  title="Print my notes"
                >
                  <i className="ri-printer-line text-xs" /> Print
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="w-6 h-6 flex items-center justify-center text-white/25 hover:text-white/60 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          </div>

          {/* Page filter tabs */}
          {pages.length > 1 && (
            <div className="px-3 pt-2 pb-1 flex gap-1 flex-wrap">
              <button
                onClick={() => setFilterPage("all")}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  filterPage === "all" ? "bg-[var(--color-warning)]/15 text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" : "text-white/30 hover:text-white/60 hover:bg-white/5"
                }`}
              >
                All ({notes.length})
              </button>
              {pages.map((p) => {
                const meta = PAGE_META[p] ?? { label: p, color: "#f97316", icon: "" };
                const count = notes.filter((n) => n.page === p).length;
                return (
                  <button
                    key={p}
                    onClick={() => setFilterPage(p)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      filterPage === p ? "bg-[var(--color-warning)]/15 text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" : "text-white/30 hover:text-white/60 hover:bg-white/5"
                    }`}
                  >
                    {meta.label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Notes list */}
          <div className="max-h-80 overflow-y-auto p-3 space-y-2">
            {loading && (
              <div className="flex items-center justify-center py-8">
                <div className="w-5 h-5 border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] border-t-[var(--color-warning)] rounded-full animate-spin" />
              </div>
            )}

            {!loading && filteredNotes.length === 0 && (
              <div className="text-center py-8">
                <div className="w-10 h-10 flex items-center justify-center mx-auto mb-3">
                  <i className="ri-sticky-note-line text-white/15 text-2xl" />
                </div>
                <p className="text-xs text-white/25 leading-relaxed">
                  No notes yet. Use the &ldquo;Add a note&rdquo; button at the bottom of any section.
                </p>
              </div>
            )}

            {!loading && filteredNotes.map((note) => {
              const meta = PAGE_META[note.page] ?? { label: note.page, color: "#f97316", icon: "" };
              return (
                <div key={note.id} className="bg-[var(--color-warning)]/5 border border-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] rounded-xl p-3">
                  {/* Page + section label */}
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border"
                      style={{ color: meta.color, backgroundColor: `${meta.color}15`, borderColor: `${meta.color}30` }}>
                      {meta.label}
                    </span>
                    <i className="ri-arrow-right-s-line text-white/20 text-xs" />
                    <span className="text-[10px] text-white/40 font-medium">{note.section_label}</span>
                  </div>

                  {/* Note text */}
                  <p className="text-xs text-white/65 leading-relaxed whitespace-pre-wrap line-clamp-4 mb-2">{note.note_text}</p>

                  {/* Footer */}
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-white/20">
                      {new Date(note.updated_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                    </span>
                    <button
                      onClick={() => jumpToSection(note.section_id, note.page)}
                      className="flex items-center gap-1 text-[10px] text-[var(--color-warning)]/60 hover:text-[var(--color-warning)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Go to section <i className="ri-arrow-right-line text-[10px]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="px-4 py-3 border-t border-white/8">
            {!user ? (
              <p className="text-[10px] text-white/25 leading-relaxed text-center">
                <i className="ri-information-line mr-1" />
                Notes saved locally. Sign in to sync across devices.
              </p>
            ) : (
              <p className="text-[10px] text-white/25 leading-relaxed text-center">
                <i className="ri-cloud-line mr-1" />
                Notes synced to your account.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
