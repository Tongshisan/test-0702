import { useState, useEffect, useCallback } from "react";
import { FORUM_CATEGORIES, type ForumThread } from "@/mocks/platformForum";
import { useForumVotes } from "@/hooks/useForumVotes";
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

interface Props {
  thread: ForumThread;
  onClick: () => void;
}

export default function ThreadCard({ thread, onClick }: Props) {
  const { vote, fetchUserVotes, userVotes } = useForumVotes();
  const [voteScore, setVoteScore] = useState(thread.vote_score ?? 0);

  useEffect(() => {
    fetchUserVotes("post", [thread.id]);
  }, [fetchUserVotes, thread.id]);

  const handleVote = useCallback(
    async (value: 1 | -1) => {
      try {
        const result = await vote("post", thread.id, value);
        setVoteScore((s) => s + (result?.voteDelta ?? 0));
      } catch {
        // Silent — vote errors shouldn't break the UI
      }
    },
    [vote, thread.id]
  );

  const userVote = userVotes?.[thread.id] ?? 0;

  return (
    <div
      className="w-full rounded-2xl p-5 transition-all group"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-surface-border)",
      }}
    >
      <div className="flex items-start gap-4">
        {/* Voting column */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0 min-w-[40px]">
          <button
            onClick={(e) => { e.stopPropagation(); handleVote(1); }}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
            style={userVote === 1
              ? { background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }
              : { background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }
            }
          >
            <i className="ri-arrow-up-line text-xs" />
          </button>
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {formatNumber(voteScore)}
          </span>
          <button
            onClick={(e) => { e.stopPropagation(); handleVote(-1); }}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
            style={userVote === -1
              ? { background: "color-mix(in srgb, var(--color-danger) 12%, transparent)", color: "var(--color-danger)" }
              : { background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }
            }
          >
            <i className="ri-arrow-down-line text-xs" />
          </button>
        </div>

        {/* Content */}
        <button onClick={onClick} className="flex-1 min-w-0 text-left cursor-pointer">
          <div className="flex items-start gap-2 mb-1.5 flex-wrap">
            {thread.is_pinned && (
              <span
                className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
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
            {thread.is_locked && (
              <span
                className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                style={{
                  background: "color-mix(in srgb, var(--color-danger) 8%, transparent)",
                  color: "var(--color-danger)",
                  border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)",
                }}
              >
                <i className="ri-lock-line text-[9px]" />
                LOCKED
              </span>
            )}
            <CategoryBadge category={thread.category} />
          </div>

          <h3
            className="text-sm font-bold leading-snug transition-colors mb-1"
            style={{ color: "var(--color-ink)" }}
          >
            {thread.title}
          </h3>

          <p className="text-xs leading-relaxed line-clamp-2 mb-3" style={{ color: "var(--color-ink-faint)" }}>
            {thread.body}
          </p>

          <div className="flex items-center gap-2 flex-wrap">
            {thread.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="text-[9px] px-2 py-0.5 rounded-full whitespace-nowrap"
                style={{
                  background: "var(--color-surface-muted)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-ink-faint)",
                }}
              >
                {tag}
              </span>
            ))}
            <span className="ml-auto flex items-center gap-1.5 flex-shrink-0">
              {isTeam(thread.display_name) && (
                <span
                  className="text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{
                    background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                    color: "var(--color-success)",
                    border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)",
                  }}
                >
                  <i className="ri-verified-badge-line mr-0.5 text-[9px]" />
                  TEAM
                </span>
              )}
              <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                {thread.display_name}
              </span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                ·
              </span>
              <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                {timeAgo(thread.created_at)}
              </span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                ·
              </span>
              <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-eye-line mr-0.5 text-[9px]" />
                {formatNumber(thread.view_count)}
              </span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                ·
              </span>
              <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-chat-1-line mr-0.5 text-[9px]" />
                {formatNumber(thread.reply_count)}
              </span>
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}