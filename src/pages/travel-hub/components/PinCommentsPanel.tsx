import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Comment {
  id: string;
  content: string;
  created_at: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface Reaction {
  emoji: string;
  count: number;
  reacted: boolean;
}

const REACTION_EMOJIS = [
  { key: "fire", icon: "ri-fire-line", label: "Epic" },
  { key: "sun", icon: "ri-sun-line", label: "Sunny" },
  { key: "heart", icon: "ri-heart-line", label: "Love" },
  { key: "star", icon: "ri-star-line", label: "Fave" },
  { key: "bolt", icon: "ri-flashlight-line", label: "Charged" },
];

interface Props {
  pinId: string;
  isOwner: boolean;
}

export default function PinCommentsPanel({ pinId, isOwner }: Props) {
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [newComment, setNewComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [commentsRes, reactionsRes, myReactionsRes] = await Promise.all([
      supabase
        .from("pin_comments")
        .select("id, content, created_at, profiles:user_id(display_name, avatar_url)")
        .eq("pin_id", pinId)
        .order("created_at", { ascending: true })
        .limit(50),
      supabase
        .from("pin_reactions")
        .select("emoji")
        .eq("pin_id", pinId),
      user
        ? supabase.from("pin_reactions").select("emoji").eq("pin_id", pinId).eq("user_id", user.id)
        : Promise.resolve({ data: [] }),
    ]);

    const rawComments = (commentsRes.data ?? []).map((c: any) => ({
      id: c.id,
      content: c.content,
      created_at: c.created_at,
      display_name: c.profiles?.display_name ?? "Anonymous",
      avatar_url: c.profiles?.avatar_url ?? null,
    }));
    setComments(rawComments);

    const allReactions = reactionsRes.data ?? [];
    const myReacted = new Set((myReactionsRes.data ?? []).map((r: any) => r.emoji));
    const counts: Record<string, number> = {};
    allReactions.forEach((r: any) => { counts[r.emoji] = (counts[r.emoji] ?? 0) + 1; });
    setReactions(REACTION_EMOJIS.map((e) => ({
      emoji: e.key,
      count: counts[e.key] ?? 0,
      reacted: myReacted.has(e.key),
    })));

    setLoading(false);
  }, [pinId, user]);

  useEffect(() => { load(); }, [load]);

  async function handleReact(emoji: string) {
    if (!user) return;
    const existing = reactions.find((r) => r.emoji === emoji);
    if (existing?.reacted) {
      await supabase.from("pin_reactions").delete().eq("pin_id", pinId).eq("user_id", user.id).eq("emoji", emoji);
    } else {
      await supabase.from("pin_reactions").insert({ pin_id: pinId, user_id: user.id, emoji });
    }
    load();
  }

  async function handleComment() {
    if (!user || !newComment.trim()) return;
    setPosting(true);
    await supabase.from("pin_comments").insert({ pin_id: pinId, user_id: user.id, content: newComment.trim() });
    setNewComment("");
    setPosting(false);
    load();
  }

  async function handleDeleteComment(id: string) {
    await supabase.from("pin_comments").delete().eq("id", id);
    setComments((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Reactions */}
      <div className="flex items-center gap-2 flex-wrap">
        {reactions.map((r) => {
          const cfg = REACTION_EMOJIS.find((e) => e.key === r.emoji)!;
          return (
            <button
              key={r.emoji}
              onClick={() => handleReact(r.emoji)}
              disabled={!user}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={r.reacted
                ? { background: "var(--color-connect-10)", color: "var(--color-connect)", border: "1px solid var(--color-connect-20)" }
                : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid transparent" }
              }
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${cfg.icon} text-xs`} />
              </div>
              {cfg.label}
              {r.count > 0 && <span className="font-black">{r.count}</span>}
            </button>
          );
        })}
      </div>

      {/* Comments */}
      {loading ? (
        <div className="flex items-center justify-center py-4">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-connect) 15%, transparent)", borderTopColor: "var(--color-connect)" }} />
        </div>
      ) : (
        <>
          {comments.length > 0 && (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2">
                  {c.avatar_url ? (
                    <img src={c.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover flex-shrink-0 mt-0.5" />
                  ) : (
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "var(--color-connect-10)" }}>
                      <i className="ri-user-line text-[9px]" style={{ color: "var(--color-connect)" }} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{c.display_name}</span>
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                        {new Date(c.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                      </span>
                      {(isOwner || user?.id) && (
                        <button onClick={() => handleDeleteComment(c.id)} className="ml-auto text-[9px] cursor-pointer" style={{ color: "var(--color-danger)" }}>
                          <i className="ri-close-line" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {comments.length === 0 && (
            <p className="text-xs text-center py-2" style={{ color: "var(--color-ink-faint)" }}>
              No comments yet — be the first!
            </p>
          )}

          {user ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value.slice(0, 200))}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleComment(); } }}
                placeholder="Add a comment..."
                className="flex-1 px-3 py-2 rounded-xl text-xs focus:outline-none"
                style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
              />
              <button
                onClick={handleComment}
                disabled={posting || !newComment.trim()}
                className="px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: posting || !newComment.trim() ? "var(--color-ink-faint)" : "var(--color-connect)" }}
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-send-plane-line text-xs" />
                </div>
              </button>
            </div>
          ) : (
            <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
              Sign in to react and comment
            </p>
          )}
        </>
      )}
    </div>
  );
}