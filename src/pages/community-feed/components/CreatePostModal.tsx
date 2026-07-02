import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem } from "@/lib/systemData";

interface Props {
  open: boolean;
  onClose: () => void;
  onPosted: () => void;
  defaultType?: string;
}

const POST_TYPES = [
  { value: "debate",   label: "Debate Card",      icon: "ri-discuss-line",         color: "#e8a020", desc: "Share an opinion. Change some minds." },
  { value: "lesson",   label: "Lessons Learned",  icon: "ri-error-warning-line",   color: "#f43f5e", desc: "A mistake so others don't have to make it." },
  { value: "snapshot", label: "System Snapshot",  icon: "ri-dashboard-line",       color: "#38bdf8", desc: "Share your system's current state." },
  { value: "weather",  label: "Weather Check",    icon: "ri-cloud-windy-line",     color: "#6366f1", desc: "Rough forecast? Ask the community." },
  { value: "journal",  label: "Rig Journal",      icon: "ri-book-open-line",       color: "#10b981", desc: "Share a rig milestone or progress update." },
];

const TOPIC_TAGS = ["Battery", "Solar", "MPPT", "Inverter", "Wiring", "DC-DC", "Monitoring", "Van", "Boat", "Cabin", "Lifestyle", "Gear", "LiFePO4", "AGM", "12V", "24V", "Victron", "Redarc", "Renogy"];

export default function CreatePostModal({ open, onClose, onPosted, defaultType = "debate" }: Props) {
  const { user, profile } = useAuth();
  const activeSystem = getActiveSystem();
  const [postType, setPostType] = useState(defaultType);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [attachSystem, setAttachSystem] = useState(!!activeSystem);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]);
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!title.trim()) { setError("Please add a title."); return; }
    if (!body.trim()) { setError("Please add some content."); return; }
    setError("");
    setSubmitting(true);
    try {
      const systemSnap = attachSystem && activeSystem ? {
        name: activeSystem.name,
        type: activeSystem.type,
        voltage: activeSystem.voltage,
        chemistry: activeSystem.existingComponents?.battery?.chemistry ?? null,
      } : null;

      const { error: insertError } = await supabase.from("community_posts").insert({
        user_id: user.id,
        display_name: profile?.display_name ?? "Anonymous",
        system_id: attachSystem && activeSystem ? activeSystem.id : null,
        system_snapshot: systemSnap,
        post_type: postType,
        title: title.trim(),
        body: body.trim(),
        tags: selectedTags,
        system_type: activeSystem?.type ?? null,
        voltage: activeSystem?.voltage ?? null,
        chemistry: activeSystem?.existingComponents?.battery?.chemistry ?? null,
        reaction_counts: {},
        comment_count: 0,
        is_published: true,
      });

      if (insertError) throw insertError;
      onPosted();
      onClose();
      setTitle("");
      setBody("");
      setSelectedTags([]);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedTypeMeta = POST_TYPES.find((t) => t.value === postType);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)" }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col" style={{ background: "#fff", maxHeight: "90vh" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid #e0dbd0" }}>
          <h2 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Share with the Community</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#9aab9d" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
          {/* Post type selector */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#9aab9d" }}>Post Type</p>
            <div className="grid grid-cols-2 gap-2">
              {POST_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setPostType(t.value)}
                  className="flex items-start gap-2.5 p-3 rounded-xl text-left transition-all cursor-pointer"
                  style={postType === t.value
                    ? { background: `${t.color}12`, border: `1px solid ${t.color}40` }
                    : { background: "#faf8f4", border: "1px solid #e0dbd0" }
                  }
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${t.color}15` }}>
                    <i className={`${t.icon} text-sm`} style={{ color: t.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{t.label}</p>
                    <p className="text-[10px] leading-snug mt-0.5" style={{ color: "#9aab9d" }}>{t.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>
              {postType === "debate" ? "Your Position" : postType === "lesson" ? "What Happened" : "Title"}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                postType === "debate" ? "e.g. LiFePO4 is always worth the premium — change my mind." :
                postType === "lesson" ? "e.g. I undersized my cable run and here's what happened" :
                postType === "snapshot" ? "e.g. Running 94% health score heading into a cloudy week" :
                "e.g. Rough week ahead — anyone have tips for low-solar days?"
              }
              className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none"
              style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}
            />
          </div>

          {/* Body */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>
              {postType === "debate" ? "Your Reasoning" : postType === "lesson" ? "What Went Wrong & What You'd Do Differently" : "Details"}
            </label>
            <textarea
              value={body}
              onChange={(e) => { if (e.target.value.length <= 500) setBody(e.target.value); }}
              placeholder={
                postType === "debate" ? "Explain your position. Be specific — the more detail, the better the debate." :
                postType === "lesson" ? "What did you do? What went wrong? What would you do differently?" :
                postType === "snapshot" ? "What's your system doing right now? Any concerns or wins to share?" :
                "What's your situation? What have you tried? What are you looking for?"
              }
              rows={4}
              maxLength={500}
              className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none"
              style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}
            />
            <p className="text-[10px] text-right mt-1" style={{ color: "#9aab9d" }}>{body.length}/500</p>
          </div>

          {/* Tags */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#9aab9d" }}>Tags (pick up to 5)</p>
            <div className="flex flex-wrap gap-1.5">
              {TOPIC_TAGS.map((tag) => (
                <button
                  key={tag}
                  onClick={() => selectedTags.length < 5 || selectedTags.includes(tag) ? toggleTag(tag) : undefined}
                  className="text-[11px] px-2.5 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap"
                  style={selectedTags.includes(tag)
                    ? { background: selectedTypeMeta ? `${selectedTypeMeta.color}15` : "color-mix(in srgb, var(--color-learn) 15%, transparent)", color: selectedTypeMeta?.color ?? "var(--color-learn)", border: `1px solid ${selectedTypeMeta?.color ?? "var(--color-learn)"}30` }
                    : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
                  }
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Attach system */}
          {activeSystem && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Attach your system</p>
                <p className="text-[10px]" style={{ color: "#9aab9d" }}>{activeSystem.name} · {activeSystem.voltage}V</p>
              </div>
              <button
                onClick={() => setAttachSystem((v) => !v)}
                className="w-10 h-6 rounded-full transition-all cursor-pointer flex-shrink-0 relative"
                style={{ background: attachSystem ? "var(--color-learn)" : "#e0dbd0" }}
              >
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: attachSystem ? "calc(100% - 22px)" : "2px" }} />
              </button>
            </div>
          )}

          {error && (
            <p className="text-xs flex items-center gap-1.5" style={{ color: "#dc2626" }}>
              <i className="ri-error-warning-line" />{error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: "1px solid #e0dbd0" }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer" style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !title.trim() || !body.trim()}
            className="flex-1 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{ background: selectedTypeMeta?.color ?? "var(--color-learn)" }}
          >
            {submitting ? "Posting…" : "Post to Community"}
          </button>
        </div>
      </div>
    </div>
  );
}
