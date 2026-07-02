import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function ShiftHandoverNote({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [note, setNote] = useState("");
  const [savedNote, setSavedNote] = useState<{ text: string; by: string; at: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const fetchNote = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("site_config")
      .select("shift_handover_note, shift_handover_updated_by, shift_handover_updated_at")
      .eq("id", "default")
      .maybeSingle();

    if (data?.shift_handover_note) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", data.shift_handover_updated_by)
        .maybeSingle();

      setSavedNote({
        text: data.shift_handover_note,
        by: profile?.display_name ?? "Unknown",
        at: data.shift_handover_updated_at,
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchNote(); }, [fetchNote]);

  const saveNote = async () => {
    if (!note.trim() || !user) return;
    setSaving(true);
    await supabase.from("site_config").upsert({
      id: "default",
      shift_handover_note: note.trim(),
      shift_handover_updated_by: user.id,
      shift_handover_updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    setNote("");
    setEditing(false);
    await fetchNote();
    setSaving(false);
  };

  const clearNote = async () => {
    if (!confirm("Clear the handover note?")) return;
    await supabase.from("site_config").upsert({
      id: "default",
      shift_handover_note: null,
      shift_handover_updated_by: null,
      shift_handover_updated_at: null,
    }, { onConflict: "id" });
    setSavedNote(null);
    setEditing(false);
  };

  const timeSince = (iso: string) => {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  if (loading) return null;

  return (
    <div className="rounded-xl p-4" style={{ background: savedNote ? `${accent}06` : sidebarBg, border: `1px solid ${savedNote ? `${accent}25` : border}` }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
          <i className="ri-exchange-line text-xs" style={{ color: accent }} />
        </div>
        <p className="text-xs font-bold" style={{ color: text }}>Shift Handover</p>
        {savedNote && (
          <span className="text-[9px] ml-auto" style={{ color: textFaint }}>
            Left by {savedNote.by} · {timeSince(savedNote.at)}
          </span>
        )}
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            placeholder="Leave a note for the next moderator coming on shift..."
            rows={2}
            className="w-full rounded-lg px-3 py-2 text-xs resize-none focus:outline-none"
            style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
          />
          <div className="flex items-center justify-between">
            <span className="text-[9px]" style={{ color: textFaint }}>{note.length}/300</span>
            <div className="flex gap-2">
              <button
                onClick={() => { setEditing(false); setNote(""); }}
                className="px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
              >
                Cancel
              </button>
              <button
                onClick={saveNote}
                disabled={!note.trim() || saving}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
              >
                {saving ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-save-line text-[10px]" />}
                Save
              </button>
            </div>
          </div>
        </div>
      ) : savedNote ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{savedNote.text}</p>
          <div className="flex gap-2">
            <button
              onClick={() => { setEditing(true); setNote(savedNote.text); }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
            >
              <i className="ri-edit-line text-[10px]" />Edit
            </button>
            <button
              onClick={clearNote}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: "#dc2626" }}
            >
              <i className="ri-delete-bin-line text-[10px]" />Clear
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <p className="text-[11px]" style={{ color: textFaint }}>No handover note. Leave one for the next mod.</p>
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
          >
            <i className="ri-add-line text-[10px]" />Leave Note
          </button>
        </div>
      )}
    </div>
  );
}