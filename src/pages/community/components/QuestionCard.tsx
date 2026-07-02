import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { CommunityQuestion } from "@/pages/community/types";
import UserMiniProfile from "@/pages/community/components/UserMiniProfile";
import ContributorTierBadge from "@/components/feature/ContributorTierBadge";

// ─── Inline Follow Button ─────────────────────────────────────────────────────
function InlineFollowButton({ questionId }: { questionId: string }) {
  const { user } = useAuth();
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!user || questionId.startsWith("seed-") || questionId.startsWith("help-")) { setChecked(true); return; }
    supabase
      .from("community_subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .eq("question_id", questionId)
      .maybeSingle()
      .then(({ data }) => { setFollowing(!!data); setChecked(true); });
  }, [user, questionId]);

  if (!user || !checked || questionId.startsWith("seed-") || questionId.startsWith("help-")) return null;

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoading(true);
    if (following) {
      await supabase.from("community_subscriptions").delete().eq("user_id", user.id).eq("question_id", questionId);
      setFollowing(false);
    } else {
      await supabase.from("community_subscriptions").insert({ user_id: user.id, question_id: questionId });
      setFollowing(true);
    }
    setLoading(false);
  };

  return (
    <button
      onClick={toggle}
      disabled={loading}
      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
      style={following
        ? { border: "1px solid color-mix(in srgb, var(--color-learn) 30%, transparent)", color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 8%, transparent)" }
        : { border: "1px solid transparent", color: "#c0ccc4" }
      }
      onMouseEnter={(e) => { if (!following) { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; } }}
      onMouseLeave={(e) => { if (!following) { (e.currentTarget as HTMLElement).style.color = "#c0ccc4"; (e.currentTarget as HTMLElement).style.borderColor = "transparent"; } }}
      title={following ? "Unfollow this question" : "Follow to get notified of new answers"}
    >
      <i className={`text-[10px] ${following ? "ri-notification-3-fill" : "ri-notification-3-line"}`} />
      {following ? "Following" : "Follow"}
    </button>
  );
}

function copyQuestionLink(questionId: string, onCopied: () => void) {
  const url = `${window.location.origin}/community?question=${questionId}`;
  navigator.clipboard.writeText(url).then(onCopied).catch(() => {
    // Fallback for older browsers
    const el = document.createElement("textarea");
    el.value = url;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    onCopied();
  });
}

interface Props {
  question: CommunityQuestion;
  onClick: () => void;
  onEdited?: () => void;
  onWithdrawn?: () => void;
  isAdmin?: boolean;
  isMod?: boolean;
  onFeatureToggled?: () => void;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// ─── Inline Edit Modal for pending questions ──────────────────────────────────
function EditPendingModal({ question, onClose, onSaved }: { question: CommunityQuestion; onClose: () => void; onSaved: () => void }) {
  const [body, setBody] = useState(question.body);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!body.trim()) return;
    setSaving(true);
    const firstLine = body.split(/[\n.!?]/)[0].trim();
    const newTitle = firstLine.length <= 100 ? firstLine : firstLine.slice(0, 97) + "...";
    await supabase
      .from("community_questions")
      .update({ body: body.trim(), title: newTitle })
      .eq("id", question.id);
    setSaving(false);
    onSaved();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="rounded-2xl w-full max-w-lg flex flex-col overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Edit Your Question</p>
            <p className="text-[10px] mt-0.5 flex items-center gap-1" style={{ color: "#d4a020" }}>
              <i className="ri-time-line text-[10px]" />Still pending approval — you can revise before a moderator reviews it
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.color = "#1c2b1e"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}
          >
            <i className="ri-close-line" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Question Body</p>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 2000))}
              rows={8}
              autoFocus
              className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none leading-relaxed"
              style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
            />
            <p className="text-[10px] mt-1 text-right" style={{ color: "var(--color-ink-faint)" }}>{body.length}/2000</p>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap" style={{ border: "1px solid #e0dbd0", color: "var(--color-ink-muted)" }}>
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !body.trim()}
              className="flex-1 py-2.5 rounded-xl text-sm text-white font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
              onMouseEnter={(e) => { if (!saving && body.trim()) (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 80%, black)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-learn)"; }}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Withdraw Confirm Modal ───────────────────────────────────────────────────
function WithdrawConfirmModal({ question, onClose, onWithdrawn }: { question: CommunityQuestion; onClose: () => void; onWithdrawn: () => void }) {
  const [withdrawing, setWithdrawing] = useState(false);

  const handleWithdraw = async () => {
    setWithdrawing(true);
    await supabase.from("community_questions").delete().eq("id", question.id);
    setWithdrawing(false);
    onWithdrawn();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="rounded-2xl w-full max-w-sm overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(220,80,80,0.1)" }}>
              <i className="ri-delete-bin-line text-sm" style={{ color: "#c06060" }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Withdraw Question</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Are you sure you want to withdraw this question? It will be permanently deleted and removed from the review queue.
          </p>
          <div className="rounded-xl px-4 py-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
            <p className="text-xs font-semibold line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{question.title}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
              style={{ border: "1px solid #e0dbd0", color: "var(--color-ink-muted)" }}
            >
              Keep It
            </button>
            <button
              onClick={handleWithdraw}
              disabled={withdrawing}
              className="flex-1 py-2.5 rounded-xl text-sm text-white font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "#c06060" }}
              onMouseEnter={(e) => { if (!withdrawing) (e.currentTarget as HTMLElement).style.background = "#a04040"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#c06060"; }}
            >
              {withdrawing ? "Withdrawing..." : "Yes, Withdraw"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Question Card ────────────────────────────────────────────────────────────
export default function QuestionCard({ question, onClick, onEdited, onWithdrawn, isAdmin, onFeatureToggled }: Props) {
  const { user } = useAuth();
  const photos = (question as CommunityQuestion & { photo_urls?: string[] }).photo_urls ?? [];
  const isPending = question.status === "pending";
  const isOwner = user?.id === question.user_id;
  const [editOpen, setEditOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // ── Optimistic upvote ──────────────────────────────────────────────────────
  const [optimisticVotes, setOptimisticVotes] = useState(question.upvotes);
  const [hasVoted, setHasVoted] = useState(false);
  const [voteLoading, setVoteLoading] = useState(false);

  // Sync if parent question changes
  useState(() => { setOptimisticVotes(question.upvotes); });

  const handleUpvote = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || isPending || question.id.startsWith("seed-") || question.id.startsWith("help-") || voteLoading) return;
    const prev = optimisticVotes;
    const prevVoted = hasVoted;
    // Optimistic update
    setHasVoted((v) => !v);
    setOptimisticVotes((v) => prevVoted ? v - 1 : v + 1);
    setVoteLoading(true);
    try {
      const newCount = prevVoted ? prev - 1 : prev + 1;
      const { error } = await supabase
        .from("community_questions")
        .update({ upvotes: newCount })
        .eq("id", question.id);
      if (error) throw error;
    } catch {
      // Revert on error
      setHasVoted(prevVoted);
      setOptimisticVotes(prev);
    } finally {
      setVoteLoading(false);
    }
  };

  const handleShareLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (question.id.startsWith("seed-") || question.id.startsWith("help-")) return;
    copyQuestionLink(question.id, () => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const handleFeatureToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin || question.id.startsWith("seed-")) return;
    const { supabase } = await import("@/lib/supabase");
    await supabase.from("community_questions").update({
      is_featured: !question.is_featured,
      featured_at: !question.is_featured ? new Date().toISOString() : null,
    }).eq("id", question.id);
    onFeatureToggled?.();
  };

  return (
    <>
      <button
        onClick={onClick}
        className={`w-full text-left rounded-2xl p-5 transition-all cursor-pointer group`}
        style={isPending
          ? { background: "rgba(232,160,32,0.04)", border: "1px solid rgba(232,160,32,0.2)" }
          : { background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
        onMouseEnter={(e) => {
          if (!isPending) (e.currentTarget as HTMLElement).style.borderColor = "#c0bdb5";
        }}
        onMouseLeave={(e) => {
          if (!isPending) (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0";
        }}
      >
        <div className="flex items-start gap-4">
          {/* Vote + answer counts */}
          <div className="flex flex-col items-center gap-2 flex-shrink-0 min-w-[48px]">
            <button
              onClick={handleUpvote}
              disabled={!user || isPending || voteLoading}
              className="flex flex-col items-center transition-all rounded-lg px-1 py-0.5 cursor-pointer disabled:cursor-default"
              style={hasVoted ? { color: "var(--color-learn)" } : { color: "var(--color-ink-muted)" }}
              onMouseEnter={(e) => { if (user && !isPending) (e.currentTarget as HTMLElement).style.color = "var(--color-learn)"; }}
              onMouseLeave={(e) => { if (!hasVoted) (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
              title={hasVoted ? "Remove upvote" : "Upvote this question"}
            >
              <i className={`text-sm ${hasVoted ? "ri-arrow-up-circle-fill" : "ri-arrow-up-circle-line"}`} />
              <span className="text-lg font-black leading-none mt-0.5">{optimisticVotes}</span>
              <span className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>votes</span>
            </button>
            <div className={`flex flex-col items-center px-2 py-1 rounded-lg`} style={question.is_solved ? { background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" } : { background: "var(--color-surface-muted)" }}>
              <span className="text-sm font-black" style={{ color: question.is_solved ? "var(--color-learn)" : "#a0b0a4" }}>{question.answer_count}</span>
              <span className="text-[9px] uppercase tracking-wider" style={{ color: question.is_solved ? "var(--color-learn)" : "#a0b0a4" }}>ans</span>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2 mb-1.5 flex-wrap">
              {isPending && isOwner && (
                <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)", color: "#d4a020", border: "1px solid rgba(232,160,32,0.25)" }}>
                  <i className="ri-time-line text-[9px]" />PENDING APPROVAL
                </span>
              )}
              {isAdmin && !isPending && (
                <button
                  onClick={handleFeatureToggle}
                  title={question.is_featured ? "Unfeature" : "Feature this post"}
                  className={`flex-shrink-0 w-5 h-5 flex items-center justify-center transition-colors cursor-pointer`}
                  style={{ color: question.is_featured ? "#e8a020" : "#c0ccc4" }}
                  onMouseEnter={(e) => { if (!question.is_featured) (e.currentTarget as HTMLElement).style.color = "#e8a020"; }}
                  onMouseLeave={(e) => { if (!question.is_featured) (e.currentTarget as HTMLElement).style.color = "#c0ccc4"; }}
                >
                  <i className={question.is_featured ? "ri-star-fill text-xs" : "ri-star-line text-xs"} />
                </button>
              )}
              {question.is_featured && !isPending && !isAdmin && (
                <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.25)" }}>
                  <i className="ri-star-fill text-[9px]" />FEATURED
                </span>
              )}
              {question.is_solved && !isPending && (
                <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)", color: "var(--color-learn)", border: "1px solid rgba(45,106,79,0.2)" }}>
                  <i className="ri-checkbox-circle-fill text-[9px]" />SOLVED
                </span>
              )}
              <h3
                className="text-sm font-bold leading-snug transition-colors"
                style={{ color: "var(--color-ink)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-learn)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
              >{question.title}</h3>
            </div>

            <p className="text-xs leading-relaxed line-clamp-2 mb-3" style={{ color: "var(--color-ink-faint)" }}>{question.body}</p>

            {isPending && isOwner && (
              <p className="text-[10px] mb-2 flex items-center gap-1" style={{ color: "#d4a020" }}>
                <i className="ri-information-line" />
                Your post is awaiting moderator approval before it goes live to the community.
              </p>
            )}

            {photos.length > 0 && (
              <div className="flex gap-1.5 mb-3">
                {photos.slice(0, 3).map((url, i) => (
                  <div key={i} className="w-16 h-12 rounded-lg overflow-hidden flex-shrink-0 relative" style={{ background: "var(--color-surface-muted)" }}>
                    <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
                    {i === 2 && photos.length > 3 && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <span className="text-xs font-bold text-white">+{photos.length - 3}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              {question.tags.slice(0, 4).map((tag) => (
                <span key={tag} className="text-[9px] px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "var(--color-surface-muted)", border: "1px solid #e0dbd0", color: "var(--color-ink-faint)" }}>{tag}</span>
              ))}
              <div className="ml-auto flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                {/* Follow button — only for approved, non-seed questions */}
                {!isPending && <InlineFollowButton questionId={question.id} />}

                {/* Share link button — only for approved, non-seed questions */}
                {!isPending && !question.id.startsWith("seed-") && !question.id.startsWith("help-") && (
                  <button
                    onClick={handleShareLink}
                    title="Copy link to this question"
                    className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    style={linkCopied
                      ? { border: "1px solid color-mix(in srgb, var(--color-learn) 30%, transparent)", color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 8%, transparent)" }
                      : { border: "1px solid transparent", color: "#c0ccc4" }
                    }
                    onMouseEnter={(e) => { if (!linkCopied) { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; } }}
                    onMouseLeave={(e) => { if (!linkCopied) { (e.currentTarget as HTMLElement).style.color = "#c0ccc4"; (e.currentTarget as HTMLElement).style.borderColor = "transparent"; } }}
                  >
                    <i className={`text-[10px] ${linkCopied ? "ri-checkbox-circle-line" : "ri-share-line"}`} />
                    {linkCopied ? "Copied!" : "Share"}
                  </button>
                )}
                {/* Edit + Withdraw buttons for own pending questions */}
                {isPending && isOwner && (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditOpen(true); }}
                      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      style={{ border: "1px solid rgba(232,160,32,0.25)", color: "#d4a020" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(232,160,32,0.08)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <i className="ri-edit-line text-[10px]" />Edit
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setWithdrawOpen(true); }}
                      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      style={{ border: "1px solid rgba(220,80,80,0.2)", color: "#c06060" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(220,80,80,0.06)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <i className="ri-delete-bin-line text-[10px]" />Withdraw
                    </button>
                  </>
                )}
                <UserMiniProfile displayName={question.display_name ?? "Anonymous"} userId={question.user_id}>
                  <span className="text-[10px] transition-colors whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}
                    onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "#6b7c6e"}
                    onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "#a0b0a4"}
                  >
                    {question.display_name ?? "Anonymous"}
                  </span>
                </UserMiniProfile>
                <ContributorTierBadge userId={question.user_id} compact />
                <span className="text-[10px]" style={{ color: "#d0ccc4" }}>·</span>
                <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(question.created_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </button>

      {editOpen && (
        <EditPendingModal
          question={question}
          onClose={() => setEditOpen(false)}
          onSaved={() => { onEdited?.(); }}
        />
      )}

      {withdrawOpen && (
        <WithdrawConfirmModal
          question={question}
          onClose={() => setWithdrawOpen(false)}
          onWithdrawn={() => { onWithdrawn?.(); onEdited?.(); }}
        />
      )}
    </>
  );
}
