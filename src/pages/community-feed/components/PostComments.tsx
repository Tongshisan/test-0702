import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { getActiveSystem } from "@/lib/systemData";

interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  display_name: string | null;
  body: string;
  created_at: string;
}

interface MentionSuggestion {
  display_name: string;
  id: string;
}

interface AiSuggestion {
  text: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function renderWithMentions(text: string, accentColor: string): React.ReactNode {
  const parts = text.split(/(@\w[\w\s]{0,28})/g);
  return parts.map((part, i) =>
    part.startsWith("@") ? (
      <span key={i} className="font-bold" style={{ color: accentColor }}>{part}</span>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

interface Props {
  postId: string;
  postTitle?: string;
  postBody?: string;
  postType?: string;
  commentCount: number;
  accentColor?: string;
}

export default function PostComments({ postId, postTitle, postBody, postType, commentCount, accentColor = "var(--color-learn)" }: Props) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localCount, setLocalCount] = useState(commentCount);

  // @mention state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionSuggestions, setMentionSuggestions] = useState<MentionSuggestion[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);

  // AI suggestions state
  const [aiSuggestions, setAiSuggestions] = useState<AiSuggestion[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiShown, setAiShown] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const mentionRef = useRef<HTMLDivElement>(null);

  const fetchComments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from("community_post_comments")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: true })
        .limit(50);
      setComments((data as Comment[]) ?? []);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    if (open && comments.length === 0) fetchComments();
  }, [open, comments.length, fetchComments]);

  // Fetch mention suggestions
  useEffect(() => {
    if (mentionQuery === null || mentionQuery.length < 1) {
      setMentionSuggestions([]);
      return;
    }
    setMentionLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await supabase
          .from("profiles")
          .select("id, display_name")
          .ilike("display_name", `${mentionQuery}%`)
          .limit(6);
        setMentionSuggestions(
          ((data ?? []) as { id: string; display_name: string | null }[])
            .filter((p) => p.display_name)
            .map((p) => ({ id: p.id, display_name: p.display_name! }))
        );
        setMentionIndex(0);
      } finally {
        setMentionLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [mentionQuery]);

  // Fetch AI suggestions on first focus
  const fetchAiSuggestions = useCallback(async () => {
    if (aiShown || aiLoading || !postTitle) return;
    setAiLoading(true);
    try {
      const activeSystem = getActiveSystem();
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/suggest-community-reply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            postTitle,
            postBody,
            postType,
            existingComments: comments.slice(-3).map((c) => ({ display_name: c.display_name, body: c.body })),
            userSystem: activeSystem,
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.suggestions?.length > 0) {
          setAiSuggestions(data.suggestions.map((s: string) => ({ text: s })));
          setAiShown(true);
        }
      }
    } catch { /* silent */ } finally {
      setAiLoading(false);
    }
  }, [aiShown, aiLoading, postTitle, postBody, postType, comments]);

  const handleCommentChange = (val: string) => {
    if (val.length > 280) return;
    setNewComment(val);

    const cursorPos = inputRef.current?.selectionStart ?? val.length;
    const textUpToCursor = val.slice(0, cursorPos);
    const mentionMatch = textUpToCursor.match(/@(\w*)$/);
    if (mentionMatch) {
      setMentionQuery(mentionMatch[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const applyMention = (name: string) => {
    const cursorPos = inputRef.current?.selectionStart ?? newComment.length;
    const textUpToCursor = newComment.slice(0, cursorPos);
    const mentionMatch = textUpToCursor.match(/@(\w*)$/);
    if (!mentionMatch) return;
    const before = textUpToCursor.slice(0, textUpToCursor.length - mentionMatch[0].length);
    const after = newComment.slice(cursorPos);
    const newVal = `${before}@${name} ${after}`;
    setNewComment(newVal);
    setMentionQuery(null);
    setMentionSuggestions([]);
    setTimeout(() => {
      if (inputRef.current) {
        const pos = before.length + name.length + 2;
        inputRef.current.focus();
        inputRef.current.setSelectionRange(pos, pos);
      }
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setMentionIndex((i) => Math.min(i + 1, mentionSuggestions.length - 1)); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setMentionIndex((i) => Math.max(i - 1, 0)); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); applyMention(mentionSuggestions[mentionIndex].display_name); return; }
      if (e.key === "Escape") { setMentionQuery(null); setMentionSuggestions([]); return; }
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  const handleSubmit = async () => {
    if (!user || !newComment.trim()) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.from("community_post_comments").insert({
        post_id: postId,
        user_id: user.id,
        display_name: profile?.display_name ?? "Anonymous",
        body: newComment.trim(),
      }).select().maybeSingle();

      if (error) {
        console.error("[PostComments] Insert error:", error);
        showToast("Comment failed", "error", error.message);
        return;
      }

      if (data) {
        setComments((prev) => [...prev, data as Comment]);
        const newCount = localCount + 1;
        setLocalCount(newCount);
        setNewComment("");
        setMentionQuery(null);
        setAiSuggestions([]);
        setAiShown(false);

        // Sync comment_count on parent post
        const { error: countError } = await supabase
          .from("community_posts")
          .update({ comment_count: newCount })
          .eq("id", postId);
        if (countError) {
          console.error("[PostComments] Count update error:", countError);
        }
      }
    } catch (err) {
      console.error("[PostComments] Unexpected error:", err);
      showToast("Something went wrong", "error", "Could not post your comment. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const charCount = newComment.length;
  const charNearLimit = charCount > 240;

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
        style={{ color: open ? accentColor : "var(--color-ink-faint)" }}
      >
        <i className="ri-chat-3-line text-[11px]" />
        {localCount > 0 ? `${localCount} comment${localCount !== 1 ? "s" : ""}` : "Comment"}
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[11px]`} />
      </button>

      {open && (
        <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--color-border)" }}>
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accentColor}30`, borderTopColor: accentColor }} />
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {comments.length === 0 && (
                <p className="text-[11px] text-center py-2" style={{ color: "var(--color-ink-faint)" }}>No comments yet — be the first.</p>
              )}
              {comments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2.5">
                  <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 text-[11px] font-black text-white" style={{ background: accentColor }}>
                    {(comment.display_name ?? "?")[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{comment.display_name ?? "Anonymous"}</span>
                      <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(comment.created_at)}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      {renderWithMentions(comment.body, accentColor)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Comment input */}
          {user ? (
            <div className="flex items-start gap-2.5 mt-3 pt-3 relative" style={{ borderTop: "1px solid var(--color-border)" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 text-[11px] font-black text-white" style={{ background: accentColor }}>
                {(profile?.display_name ?? user.email ?? "?")[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5 relative">
                {/* @mention dropdown */}
                {mentionSuggestions.length > 0 && (
                  <div
                    ref={mentionRef}
                    className="absolute bottom-full mb-1 left-0 z-30 rounded-xl overflow-hidden"
                    style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", minWidth: 180, maxWidth: 260 }}
                  >
                    {mentionLoading ? (
                      <div className="px-3 py-2 text-[11px]" style={{ color: "var(--color-ink-faint)" }}>Searching...</div>
                    ) : (
                      mentionSuggestions.map((s, i) => (
                        <button
                          key={s.id}
                          onMouseDown={(e) => { e.preventDefault(); applyMention(s.display_name); }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer transition-colors"
                          style={{ background: i === mentionIndex ? `${accentColor}10` : "transparent", color: "var(--color-ink)" }}
                          onMouseEnter={() => setMentionIndex(i)}
                        >
                          <div className="w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black text-white flex-shrink-0" style={{ background: accentColor }}>
                            {s.display_name[0].toUpperCase()}
                          </div>
                          <span className="text-[11px] font-semibold truncate">@{s.display_name}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {/* AI reply suggestions */}
                {(aiLoading || aiSuggestions.length > 0) && !newComment && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <i className="ri-sparkling-line text-[9px]" style={{ color: accentColor }} />
                      <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>AI suggestions</span>
                    </div>
                    {aiLoading ? (
                      <div className="flex gap-1.5">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="h-6 rounded-full animate-pulse flex-1" style={{ background: "var(--color-surface-muted)", maxWidth: 120 }} />
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {aiSuggestions.map((s, i) => (
                          <button
                            key={i}
                            onClick={() => { setNewComment(s.text); inputRef.current?.focus(); }}
                            className="text-[10px] font-medium px-2.5 py-1 rounded-full border cursor-pointer transition-all text-left"
                            style={{ borderColor: `${accentColor}25`, color: accentColor, background: `${accentColor}06`, maxWidth: 220 }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = `${accentColor}12`; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = `${accentColor}06`; }}
                          >
                            {s.text.length > 60 ? s.text.slice(0, 60) + "…" : s.text}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={newComment}
                    onChange={(e) => handleCommentChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={fetchAiSuggestions}
                    placeholder="Add a comment… (@ to mention)"
                    className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs focus:outline-none"
                    style={{ background: "var(--color-surface-subtle)", border: `1px solid ${charNearLimit ? accentColor + "50" : "var(--color-border)"}`, color: "var(--color-ink)" }}
                  />
                  <button
                    onClick={handleSubmit}
                    disabled={submitting || !newComment.trim()}
                    className="flex items-center justify-center w-8 h-8 rounded-xl text-white transition-all cursor-pointer disabled:opacity-40 flex-shrink-0"
                    style={{ background: accentColor }}
                  >
                    {submitting
                      ? <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                      : <i className="ri-send-plane-fill text-xs" />
                    }
                  </button>
                </div>
                {charNearLimit && (
                  <p className="text-[10px] text-right" style={{ color: charCount >= 280 ? "var(--color-danger)" : "var(--color-ink-faint)" }}>
                    {280 - charCount} left
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[11px] mt-3 text-center" style={{ color: "var(--color-ink-faint)" }}>
              <a href="/auth" className="font-semibold" style={{ color: accentColor }}>Sign in</a> to comment
            </p>
          )}
        </div>
      )}
    </div>
  );
}
