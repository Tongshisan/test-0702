import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PostComments from "@/pages/community-feed/components/PostComments";
import InlineTripViability from "@/components/feature/InlineTripViability";

export interface CommunityPost {
  id: string;
  user_id: string | null;
  display_name: string | null;
  system_id: string | null;
  system_snapshot: Record<string, unknown> | null;
  post_type: "journal" | "upgrade" | "debate" | "lesson" | "snapshot" | "weather" | "issue" | "trip";
  title: string;
  body: string | null;
  tags: string[];
  system_type: string | null;
  voltage: number | null;
  chemistry: string | null;
  location_name: string | null;
  reaction_counts: Record<string, number>;
  comment_count: number;
  created_at: string;
}

const POST_TYPE_META: Record<string, { label: string; icon: string; color: string }> = {
  journal:  { label: "Rig Journal",      icon: "ri-book-open-line",       color: "var(--color-learn)" },
  upgrade:  { label: "Upgrade Reveal",   icon: "ri-arrow-up-circle-line", color: "#f97316" },
  debate:   { label: "Debate",           icon: "ri-discuss-line",         color: "#e8a020" },
  lesson:   { label: "Lessons Learned",  icon: "ri-error-warning-line",   color: "#f43f5e" },
  snapshot: { label: "System Snapshot",  icon: "ri-dashboard-line",       color: "var(--color-learn)" },
  weather:  { label: "Weather Check",    icon: "ri-cloud-windy-line",     color: "var(--color-success)" },
  issue:    { label: "System Issue",     icon: "ri-tools-line",           color: "#dc2626" },
  trip:     { label: "Trip Report",      icon: "ri-road-map-line",        color: "#f97316" },
};

const REACTIONS: { key: string; label: string; icon: string }[] = [
  { key: "helpful",     label: "Helpful",      icon: "ri-thumb-up-line" },
  { key: "same_issue",  label: "Same issue",   icon: "ri-user-shared-line" },
  { key: "nice_build",  label: "Nice build",   icon: "ri-award-line" },
  { key: "inspired_me", label: "Inspired me",  icon: "ri-sparkling-line" },
];

const DEBATE_REACTIONS: { key: string; label: string; icon: string }[] = [
  { key: "agree",    label: "Agree",    icon: "ri-checkbox-circle-line" },
  { key: "disagree", label: "Disagree", icon: "ri-close-circle-line" },
  { key: "nuanced",  label: "Nuanced",  icon: "ri-scales-line" },
];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

// Reaction tooltip — shows who reacted on hover
function ReactionTooltip({ postId, reactionKey, count, color }: { postId: string; reactionKey: string; count: number; color: string }) {
  const [names, setNames] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = () => {
    timerRef.current = setTimeout(() => {
      setVisible(true);
      if (!loaded) {
        supabase
          .from("community_post_reactions")
          .select("user_id")
          .eq("post_id", postId)
          .eq("reaction_type", reactionKey)
          .limit(5)
          .then(async ({ data }) => {
            if (!data || data.length === 0) { setLoaded(true); return; }
            const ids = data.map((r: { user_id: string }) => r.user_id);
            const { data: profiles } = await supabase
              .from("profiles")
              .select("display_name")
              .in("id", ids);
            setNames((profiles ?? []).map((p: { display_name: string | null }) => p.display_name ?? "Someone"));
            setLoaded(true);
          });
      }
    }, 400);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
  };

  if (count === 0) return null;

  return (
    <div className="relative inline-block" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <span className="font-black text-[11px]" style={{ color }}>{count}</span>
      {visible && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 rounded-xl px-3 py-2 whitespace-nowrap pointer-events-none"
          style={{ background: "var(--color-ink)", minWidth: 100 }}
        >
          <div className="flex flex-col gap-0.5">
            {!loaded ? (
              <span className="text-[10px] text-white/60">Loading...</span>
            ) : names.length === 0 ? (
              <span className="text-[10px] text-white/60">No names available</span>
            ) : (
              names.map((n, i) => (
                <span key={i} className="text-[10px] text-white font-medium">{n}</span>
              ))
            )}
            {loaded && count > 5 && (
              <span className="text-[10px] text-white/50">+{count - 5} more</span>
            )}
          </div>
          {/* Arrow */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0" style={{ borderLeft: "5px solid transparent", borderRight: "5px solid transparent", borderTop: "5px solid var(--color-ink)" }} />
        </div>
      )}
    </div>
  );
}

interface Props {
  post: CommunityPost;
  onReacted?: () => void;
  isBookmarked?: boolean;
  onBookmark?: () => void;
}

export default function FeedPostCard({ post, onReacted, isBookmarked = false, onBookmark }: Props) {
  const { user } = useAuth();
  const meta = POST_TYPE_META[post.post_type] ?? POST_TYPE_META.journal;
  const reactions = post.post_type === "debate" ? DEBATE_REACTIONS : REACTIONS;
  const [reacting, setReacting] = useState<string | null>(null);
  const [localCounts, setLocalCounts] = useState<Record<string, number>>(post.reaction_counts ?? {});
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/community-hub?post=${post.id}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  const snap = post.system_snapshot as Record<string, unknown> | null;

  const handleReact = async (key: string) => {
    if (!user) return;
    setReacting(key);
    try {
      const { error } = await supabase.from("community_post_reactions").insert({
        post_id: post.id,
        user_id: user.id,
        reaction_type: key,
      });
      if (!error) {
        setLocalCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
        onReacted?.();
      }
    } finally {
      setReacting(null);
    }
  };

  const totalReactions = Object.values(localCounts).reduce((s, v) => s + v, 0);
  const bodyPreview = post.body ? (post.body.length > 200 ? post.body.slice(0, 200) + "…" : post.body) : null;

  return (
    <article className="rounded-2xl overflow-hidden transition-all" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
      {/* Header */}
      <div className="px-5 pt-5 pb-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 font-black text-sm text-white" style={{ background: meta.color }}>
            {(post.display_name ?? "?")[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{post.display_name ?? "Anonymous"}</span>
              <span className="text-[10px]" style={{ color: "#9aab9d" }}>{timeAgo(post.created_at)}</span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}25` }}>
                <i className={`${meta.icon} text-[10px]`} />
                {meta.label}
              </span>
              {post.location_name && (
                <span className="text-[10px] flex items-center gap-0.5" style={{ color: "#9aab9d" }}>
                  <i className="ri-map-pin-line text-[10px]" />{post.location_name}
                </span>
              )}
            </div>
          </div>
        </div>

        <h3 className="text-sm font-bold mt-3 leading-snug" style={{ color: "var(--color-ink)" }}>{post.title}</h3>

        {bodyPreview && (
          <div className="mt-2">
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {expanded ? post.body : bodyPreview}
            </p>
            {post.body && post.body.length > 200 && (
              <button onClick={() => setExpanded((v) => !v)} className="text-[11px] font-semibold mt-1 cursor-pointer" style={{ color: meta.color }}>
                {expanded ? "Show less" : "Read more"}
              </button>
            )}
          </div>
        )}

        {snap && (
          <div className="mt-3 flex items-center gap-3 px-3 py-2.5 rounded-xl flex-wrap" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-border)" }}>
            <div className="flex items-center gap-1.5 min-w-0">
              <i className="ri-stack-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {snap.nickname ? String(snap.nickname) : String(snap.name ?? "System")}
              </span>
              {snap.nickname && snap.name && (
                <span className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{String(snap.name)}</span>
              )}
            </div>
            {snap.voltage && <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{String(snap.voltage)}V</span>}
            {snap.chemistry && <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{String(snap.chemistry)}</span>}
            {snap.type && <span className="text-[10px] px-1.5 py-0.5 rounded-full capitalize" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{String(snap.type)}</span>}
          </div>
        )}

        {post.post_type === "upgrade" && snap?.before && snap?.after && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: "var(--color-danger)" }}>Before</p>
              {Object.entries(snap.before as Record<string, string>).map(([k, v]) => (
                <p key={k} className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}><span className="font-semibold" style={{ color: "var(--color-ink)" }}>{k}:</span> {v}</p>
              ))}
            </div>
            <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
              <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: "var(--color-success)" }}>After</p>
              {Object.entries(snap.after as Record<string, string>).map(([k, v]) => (
                <p key={k} className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}><span className="font-semibold" style={{ color: "var(--color-ink)" }}>{k}:</span> {v}</p>
              ))}
            </div>
          </div>
        )}

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {post.tags.map((tag) => (
              <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}>{tag}</span>
            ))}
          </div>
        )}

        {post.location_name && (
          <div className="mt-3">
            <InlineTripViability location={post.location_name} />
          </div>
        )}

        {/* Photos from new composer */}
        {post.photos && Array.isArray(post.photos) && post.photos.length > 0 && (
          <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: post.photos.length === 1 ? "1fr" : post.photos.length === 2 ? "1fr 1fr" : "1fr 1fr 1fr" }}>
            {post.photos.slice(0, 3).map((photo: { data?: string; caption?: string; name?: string }, i: number) => (
              <div key={i} className="rounded-xl overflow-hidden" style={{ border: "1px solid #e0dbd0", maxHeight: 200 }}>
                <img
                  src={photo.data || ""}
                  alt={photo.caption || photo.name || `Photo ${i + 1}`}
                  className="w-full h-full object-cover"
                  style={{ maxHeight: 200 }}
                />
                {photo.caption && (
                  <p className="px-3 py-1.5 text-[10px]" style={{ color: "#6b7c6e", background: "#faf8f4", borderTop: "1px solid #f0ece4" }}>
                    {photo.caption}
                  </p>
                )}
              </div>
            ))}
            {post.photos.length > 3 && (
              <div className="rounded-xl overflow-hidden flex items-center justify-center" style={{ border: "1px solid #e0dbd0", background: "#f0ece4", minHeight: 100 }}>
                <span className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>+{post.photos.length - 3} more</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reaction bar */}
      <div className="px-5 py-3 flex items-center gap-2 flex-wrap" style={{ borderTop: "1px solid var(--color-border)" }}>
        {reactions.map((r) => {
          const count = localCounts[r.key] ?? 0;
          return (
            <button
              key={r.key}
              onClick={() => handleReact(r.key)}
              disabled={!user || reacting === r.key}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{ background: count > 0 ? `${meta.color}12` : "var(--color-surface-subtle)", border: `1px solid ${count > 0 ? meta.color + "30" : "var(--color-border)"}`, color: count > 0 ? meta.color : "var(--color-ink-muted)" }}
            >
              <i className={`${r.icon} text-[11px]`} />
              {r.label}
              {count > 0 && (
                <ReactionTooltip postId={post.id} reactionKey={r.key} count={count} color={meta.color} />
              )}
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-2">
          {totalReactions > 0 && (
            <span className="text-[10px]" style={{ color: "#9aab9d" }}>{totalReactions} reaction{totalReactions !== 1 ? "s" : ""}</span>
          )}
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={copied ? { background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" } : { background: "var(--color-surface-subtle)", border: "1px solid var(--color-border)", color: "var(--color-ink-faint)" }}
            title="Copy link to post"
          >
            <i className={`${copied ? "ri-check-line" : "ri-link"} text-[11px]`} />
            {copied ? "Copied!" : "Copy link"}
          </button>
          {onBookmark && (
            <button
              onClick={onBookmark}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
              style={isBookmarked ? { background: "color-mix(in srgb, var(--color-learn) 0.1)", color: "var(--color-learn)" } : { color: "#9aab9d" }}
              title={isBookmarked ? "Remove bookmark" : "Bookmark post"}
            >
              <i className={`${isBookmarked ? "ri-bookmark-fill" : "ri-bookmark-line"} text-[11px]`} />
            </button>
          )}
          <PostComments postId={post.id} commentCount={post.comment_count} accentColor={meta.color} postTitle={post.title} postBody={post.body ?? ""} postType={post.post_type} />
        </div>
      </div>
    </article>
  );
}
