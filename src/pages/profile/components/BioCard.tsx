import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

interface Props {
  userId: string;
  initialBio: string | null;
  onUpdated: () => void;
}

const MAX_BIO = 280;

export default function BioCard({ userId, initialBio, onUpdated }: Props) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState(initialBio ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ bio: bio.trim() || null } as Record<string, unknown>)
      .eq("id", userId);
    setSaving(false);
    if (error) {
      showToast("Failed to save bio", "error");
    } else {
      showToast("Bio updated", "success");
      onUpdated();
      setEditing(false);
    }
  };

  const handleCancel = () => {
    setBio(initialBio ?? "");
    setEditing(false);
  };

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)" }}>
          <i className="ri-user-voice-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>About Me</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Shown on your community posts</p>
        </div>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-pencil-line text-xs" />
            {bio ? "Edit" : "Add bio"}
          </button>
        )}
      </div>

      <div className="p-5">
        {editing ? (
          <div className="flex flex-col gap-3">
            <div className="relative">
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, MAX_BIO))}
                rows={4}
                autoFocus
                placeholder="Tell the community about yourself — your build type, experience level, location, what you're working on..."
                className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none leading-relaxed border"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
              <span
                className="absolute bottom-3 right-3 text-[10px]"
                style={{ color: bio.length > MAX_BIO * 0.9 ? "var(--color-warning)" : "var(--color-ink-faint)" }}
              >
                {bio.length}/{MAX_BIO}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                className="flex-1 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                {saving ? "Saving..." : "Save Bio"}
              </button>
            </div>
          </div>
        ) : bio ? (
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{bio}</p>
        ) : (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)" }}>
              <i className="ri-user-voice-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
              No bio yet — add one to help the community know who you are
            </p>
            <button
              onClick={() => setEditing(true)}
              className="text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              style={{ color: "var(--color-learn)" }}
            >
              Add a bio →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
