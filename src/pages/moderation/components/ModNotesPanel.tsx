import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ModNote {
  id: string;
  actor_user_id: string;
  target_user_id: string;
  note: string;
  note_pinned: boolean;
  created_at: string;
  actor_name?: string;
}

interface Props {
  userId: string;
  userName: string;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function ModNotesPanel({ userId, userName, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [notes, setNotes] = useState<ModNote[]>([]);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("community_audit_log")
      .select("id, actor_user_id, target_user_id, note, note_pinned, created_at")
      .eq("target_user_id", userId)
      .eq("is_mod_note", true)
      .order("note_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20);

    if (!data) { setNotes([]); setLoading(false); return; }

    const actorIds = [...new Set(data.map((n) => n.actor_user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", actorIds);

    const nameMap = new Map<string, string>();
    (profiles ?? []).forEach((p) => nameMap.set(p.id, p.display_name ?? "Unknown"));

    setNotes(data.map((n) => ({
      ...n,
      actor_name: nameMap.get(n.actor_user_id) ?? "Unknown",
    })) as ModNote[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchNotes(); }, [fetchNotes]);

  const addNote = async () => {
    if (!newNote.trim() || !user) return;
    setSaving(true);
    await supabase.from("community_audit_log").insert({
      actor_user_id: user.id,
      target_user_id: userId,
      action_type: "mod_note",
      note: newNote.trim(),
      is_mod_note: true,
      note_pinned: false,
      is_public: false,
    });
    setNewNote("");
    await fetchNotes();
    setSaving(false);
  };

  const togglePin = async (noteId: string, currentPinned: boolean) => {
    await supabase.from("community_audit_log").update({ note_pinned: !currentPinned }).eq("id", noteId);
    await fetchNotes();
  };

  const deleteNote = async (noteId: string) => {
    if (!confirm("Delete this mod note?")) return;
    await supabase.from("community_audit_log").delete().eq("id", noteId);
    await fetchNotes();
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Add note */}
      <div className="flex flex-col gap-2">
        <textarea
          value={newNote}
          onChange={(e) => setNewNote(e.target.value.slice(0, 300))}
          placeholder={`Add an internal note about ${userName}... Only moderators can see this.`}
          rows={2}
          className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
        />
        <div className="flex items-center justify-between">
          <span className="text-[9px]" style={{ color: textFaint }}>{newNote.length}/300</span>
          <button
            onClick={addNote}
            disabled={!newNote.trim() || saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
          >
            {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-add-line text-xs" />}
            Add Note
          </button>
        </div>
      </div>

      {/* Notes list */}
      {loading ? (
        <div className="flex items-center justify-center py-4">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : notes.length === 0 ? (
        <p className="text-[11px] text-center py-3" style={{ color: textFaint }}>No mod notes yet. Add one above.</p>
      ) : (
        <div className="flex flex-col gap-2 max-h-[240px] overflow-y-auto">
          {notes.map((note) => (
            <div
              key={note.id}
              className="rounded-lg p-2.5 flex flex-col gap-1"
              style={{
                background: note.note_pinned ? `${accent}08` : cardBg,
                border: `1px solid ${note.note_pinned ? `${accent}30` : border}`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold" style={{ color: text }}>{note.actor_name}</span>
                  <span className="text-[9px]" style={{ color: textFaint }}>
                    {new Date(note.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </span>
                  {note.note_pinned && (
                    <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]">Pinned</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => togglePin(note.id, note.note_pinned)}
                    className="w-5 h-5 flex items-center justify-center rounded cursor-pointer transition-colors"
                    style={{ color: note.note_pinned ? "#f59e0b" : textFaint }}
                    title={note.note_pinned ? "Unpin" : "Pin"}
                  >
                    <i className="ri-pushpin-line text-[10px]" />
                  </button>
                  {note.actor_user_id === user?.id && (
                    <button
                      onClick={() => deleteNote(note.id)}
                      className="w-5 h-5 flex items-center justify-center rounded cursor-pointer transition-colors"
                      style={{ color: textFaint }}
                      title="Delete"
                    >
                      <i className="ri-delete-bin-line text-[10px]" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{note.note}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}