import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useForumReplies } from "@/hooks/useForumReplies";
import { useForumVotes } from "@/hooks/useForumVotes";
import { type ForumThread, type ForumReply } from "@/mocks/platformForum";
import CategoryBadge from "./CategoryBadge";

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks}w ago`;
}

function formatNumber(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return `${n}`;
}

function isTeam(name: string): boolean {
  return name === "DIY Off-Grid Team";
}

// ── Reply Item ──
function ReplyItem({
  reply,
  depth = 0,
  children,
  onReply,
  isReplying,
}: {
  reply: ForumReply;
  depth?: number;
  children?: React.ReactNode;
  onReply?: (parentId: string, body: string) => void;
  isReplying?: boolean;
}) {
  const { vote, fetchUserVotes, userVotes } = useForumVotes();
  const [voteScore, setVoteScore] = useState(reply.vote_score ?? 0);
  const [showReplyBox, setShowReplyBox] = useState(false);

  useEffect(() => {
    fetchUserVotes("reply", [reply.id]);
  }, [fetchUserVotes, reply.id]);

  const handleVote = useCallback(
    async (value: 1 | -1) => {
      try {
        const result = await vote("reply", reply.id, value);
        setVoteScore((s) => s + (result?.voteDelta ?? 0));
      } catch {
        /* silent */
      }
    },
    [vote, reply.id]
  );

  const userVote = userVotes?.[reply.id] ?? 0;

  return (
    <div className={depth > 0 ? "ml-6 md:ml-10 border-l-2 pl-4 md:pl-5" : ""} style={depth > 0 ? { borderColor: "var(--color-border)" } : {}}>
      <div className="py-3">
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 text-xs font-black"
            style={{
              background: isTeam(reply.display_name)
                ? "color-mix(in srgb, var(--color-success) 12%, transparent)"
                : "var(--color-surface-muted)",
              color: isTeam(reply.display_name) ? "var(--color-success)" : "var(--color-ink-faint)",
            }}
          >
            {reply.display_name[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                {reply.display_name}
              </span>
              {isTeam(reply.display_name) && (
                <span
                  className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                  style={{
                    background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                    color: "var(--color-success)",
                    border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)",
                  }}
                >
                  TEAM
                </span>
              )}
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {timeAgo(reply.created_at)}
              </span>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: "var(--color-ink-muted)" }}>
              {reply.body}
            </p>
            <div className="flex items-center gap-3 mt-2">
              <button
                onClick={() => handleVote(1)}
                className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer transition-all"
                style={userVote === 1 ? { color: "var(--color-success)" } : { color: "var(--color-ink-faint)" }}
              >
                <i className="ri-arrow-up-line text-[10px]" />
                {voteScore > 0 ? voteScore : ""}
              </button>
              <button
                onClick={() => handleVote(-1)}
                className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer transition-all"
                style={userVote === -1 ? { color: "var(--color-danger)" } : { color: "var(--color-ink-faint)" }}
              >
                <i className="ri-arrow-down-line text-[10px]" />
              </button>
              {onReply && !isReplying && (
                <button
                  onClick={() => setShowReplyBox((s) => !s)}
                  className="text-[10px] font-semibold cursor-pointer transition-all"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Reply
                </button>
              )}
            </div>

            {/* Nested reply composer */}
            {showReplyBox && onReply && (
              <div className="mt-2">
                <NestedReplyComposer
                  onSubmit={(body) => {
                    onReply(reply.id, body);
                    setShowReplyBox(false);
                  }}
                  onCancel={() => setShowReplyBox(false)}
                  placeholder={`Reply to ${reply.display_name}...`}
                />
              </div>
            )}
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}

function NestedReplyComposer({
  onSubmit,
  onCancel,
  placeholder = "Write a reply...",
}: {
  onSubmit: (body: string) => void;
  onCancel: () => void;
  placeholder?: string;
}) {
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(body.trim());
      setBody("");
    } catch {
      /* error handled by parent */
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none resize-none"
        style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
      />
      <div className="flex items-center gap-2">
        <button
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={!body.trim() || submitting}
          className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer disabled:opacity-40"
          style={{ background: "var(--color-learn)" }}
        >
          {submitting ? "Posting..." : "Reply"}
        </button>
      </div>
    </div>
  );
}

interface Props {
  thread: ForumThread;
  onBack: () => void;
}

export default function ThreadDetailView({ thread, onBack }: Props) {
  const { user } = useAuth();
  const { replies, loading: repliesLoading, createReply } = useForumReplies(thread.id);
  const [replyBody, setReplyBody] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const allReplies = replies;
  const rootReplies = allReplies.filter((r) => !r.parent_id);
  const childReplies = allReplies.filter((r) => r.parent_id);

  const handleReply = async () => {
    if (!replyBody.trim() || !user) return;
    setReplySubmitting(true);
    setReplyError(null);
    try {
      const displayName = (user.user_metadata?.display_name as string) ??
        user.email?.split("@")[0] ?? "Anonymous";

      await createReply({
        body: replyBody.trim(),
        parent_id: null,
        display_name: displayName,
      });
      setReplyBody("");
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : "Failed to post reply");
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleNestedReply = async (parentId: string, body: string) => {
    if (!user || !body.trim()) return;
    setReplySubmitting(true);
    setReplyError(null);
    try {
      const displayName = (user.user_metadata?.display_name as string) ??
        user.email?.split("@")[0] ?? "Anonymous";

      await createReply({
        body: body.trim(),
        parent_id: parentId,
        display_name: displayName,
      });
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : "Failed to post reply");
    } finally {
      setReplySubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Back button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-xs font-semibold cursor-pointer whitespace-nowrap self-start"
        style={{ color: "var(--color-ink-faint)" }}
      >
        <i className="ri-arrow-left-line" />
        Back to threads
      </button>

      {/* Thread header */}
      <div
        className="rounded-2xl p-5 md:p-6"
        style={{
          background: "var(--color-surface)",
          border: "1px solid var(--color-surface-border)",
        }}
      >
        <div className="flex items-start gap-2 mb-2 flex-wrap">
          {thread.is_pinned && (
            <span
              className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full"
              style={{
                background: "color-mix(in srgb, var(--color-build) 12%, transparent)",
                color: "var(--color-build)",
                border: "1px solid color-mix(in srgb, var(--color-build) 25%, transparent)",
              }}
            >
              <i className="ri-pushpin-fill text-[9px]" />
              PINNED
            </span>
          )}
          <CategoryBadge category={thread.category} />
        </div>

        <h2 className="text-lg md:text-xl font-black mb-3" style={{ color: "var(--color-ink)" }}>
          {thread.title}
        </h2>

        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-full text-xs font-black"
            style={{
              background: isTeam(thread.display_name)
                ? "color-mix(in srgb, var(--color-success) 12%, transparent)"
                : "var(--color-surface-muted)",
              color: isTeam(thread.display_name) ? "var(--color-success)" : "var(--color-ink-faint)",
            }}
          >
            {thread.display_name[0].toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                {thread.display_name}
              </span>
              {isTeam(thread.display_name) && (
                <span
                  className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                  style={{
                    background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                    color: "var(--color-success)",
                    border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)",
                  }}
                >
                  TEAM
                </span>
              )}
            </div>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {timeAgo(thread.created_at)} · {formatNumber(thread.view_count)} views
            </span>
          </div>
        </div>

        <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: "var(--color-ink-muted)" }}>
          {thread.body}
        </p>

        {thread.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {thread.tags.map((tag) => (
              <span
                key={tag}
                className="text-[10px] px-2 py-0.5 rounded-full"
                style={{
                  background: "var(--color-surface-muted)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-ink-faint)",
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {thread.category === "bug_reports" && (
          <div
            className="mt-4 rounded-xl p-3 flex items-start gap-2"
            style={{
              background: "color-mix(in srgb, var(--color-danger) 4%, transparent)",
              border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)",
            }}
          >
            <i className="ri-bug-line text-sm mt-0.5" style={{ color: "var(--color-danger)" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>
                Bug Report
              </p>
              <p className="text-[11px]" style={{ color: "var(--color-danger)" }}>
                Thanks for reporting. The team reviews all bug reports and will respond here with updates. Check{" "}
                <Link to="/report-issue" className="underline cursor-pointer" style={{ color: "var(--color-danger)" }}>
                  Report Issue
                </Link>{" "}
                for sensitive security issues.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Replies section */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>
            {allReplies.length} {allReplies.length === 1 ? "reply" : "replies"}
          </p>
        </div>

        {repliesLoading ? (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-success)", borderTopColor: "transparent" }} />
          </div>
        ) : allReplies.length === 0 ? (
          <div
            className="rounded-2xl p-8 text-center"
            style={{
              background: "var(--color-surface)",
              border: "1px dashed var(--color-surface-border)",
            }}
          >
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-chat-1-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>
              No replies yet
            </p>
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
              Be the first to share your thoughts on this thread.
            </p>
          </div>
        ) : (
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-surface-border)",
            }}
          >
            <div className="px-4 md:px-5 py-1">
              {rootReplies.map((reply) => (
                <ReplyItem
                  key={reply.id}
                  reply={reply}
                  onReply={handleNestedReply}
                  isReplying={replySubmitting}
                >
                  {childReplies
                    .filter((c) => c.parent_id === reply.id)
                    .map((child) => (
                      <ReplyItem
                        key={child.id}
                        reply={child}
                        depth={1}
                        onReply={handleNestedReply}
                        isReplying={replySubmitting}
                      />
                    ))}
                </ReplyItem>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Reply composer */}
      <div
        className="rounded-2xl p-4"
        style={{
          background: "var(--color-surface)",
          border: "1px solid var(--color-surface-border)",
        }}
      >
        <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
          Add a reply
        </p>
        {replyError && (
          <div className="rounded-lg p-2 mb-2 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
            <i className="ri-error-warning-line text-xs" style={{ color: "var(--color-danger)" }} />
            <p className="text-xs" style={{ color: "var(--color-danger)" }}>{replyError}</p>
          </div>
        )}
        {user ? (
          <div className="flex flex-col gap-2">
            <textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Share your thoughts..."
              rows={4}
              className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none"
              style={{
                background: "var(--color-surface-subtle)",
                border: "1px solid var(--color-surface-border)",
                color: "var(--color-ink)",
              }}
            />
            <div className="flex items-center justify-between">
              <p className="text-[10px]" style={{ color: replyBody.length > 1500 ? "var(--color-danger)" : "var(--color-ink-faint)" }}>
                {replyBody.length}/2000
              </p>
              <button
                onClick={handleReply}
                disabled={!replyBody.trim() || replySubmitting}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40 flex items-center gap-2"
                style={{ background: "var(--color-learn)" }}
              >
                {replySubmitting ? (
                  <>
                    <div className="w-3 h-3 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "rgba(255,255,255,0.5)", borderTopColor: "transparent" }} />
                    Posting...
                  </>
                ) : (
                  <>
                    <i className="ri-send-plane-line" />
                    Post Reply
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div
            className="w-full rounded-xl px-4 py-3 text-sm min-h-[80px] flex items-start"
            style={{
              background: "var(--color-surface-subtle)",
              border: "1px dashed var(--color-surface-border)",
              color: "var(--color-ink-faint)",
            }}
          >
            <i className="ri-edit-line mr-2 mt-0.5 text-xs" />
            Sign in to reply to this thread
          </div>
        )}
      </div>
    </div>
  );
}