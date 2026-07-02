import { useState, useMemo, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useForumPosts } from "@/hooks/useForumPosts";
import { useForumViews } from "@/hooks/useForumViews";
import GuestPrompt from "@/components/feature/GuestPrompt";
import FeatureOfTheDayWidget from "@/components/feature/FeatureOfTheDayWidget";
import type { FeatureOfTheDay } from "@/components/feature/FeatureOfTheDayWidget";
import {
  FORUM_CATEGORIES,
  type ForumCategory,
  type ForumThread,
} from "@/mocks/platformForum";
import ThreadCard from "@/pages/platform-forum/components/ThreadCard";
import ThreadDetailView from "@/pages/platform-forum/components/ThreadDetailView";
import StartDiscussionModal from "@/pages/platform-forum/components/StartDiscussionModal";
import { getFuzzySuggestion } from "@/lib/fuzzySearch";

export function ForumRightSidebar({
  activeCategory,
  setActiveCategory,
  sortMode,
  setSortMode,
  categoryCounts,
  handleOpenCreate,
}: {
  activeCategory: ForumCategory | "all";
  setActiveCategory: (c: ForumCategory | "all") => void;
  sortMode: "hot" | "new";
  setSortMode: (m: "hot" | "new") => void;
  categoryCounts: Record<string, number>;
  handleOpenCreate: (category?: ForumCategory | "") => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <FeatureOfTheDayWidget onStartDiscussion={() => {}} />

      {/* Categories */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Categories</p>
        <div className="flex flex-col gap-1">
          <button
            onClick={() => { setActiveCategory("all"); }}
            className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={activeCategory === "all" ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" } : { background: "transparent", color: "var(--color-ink-muted)" }}
          >
            <span className="flex items-center gap-2"><i className="ri-apps-line text-xs" />All Threads</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{categoryCounts.all ?? 0}</span>
          </button>
          {FORUM_CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => { setActiveCategory(c.id); }}
              className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
              style={activeCategory === c.id ? { background: `${c.color}08`, color: c.color } : { background: "transparent", color: "var(--color-ink-muted)" }}
            >
              <span className="flex items-center gap-2"><i className={`${c.icon} text-xs`} />{c.label}</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{categoryCounts[c.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Sort */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Sort By</p>
        <div className="flex gap-2">
          {(["hot", "new"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setSortMode(m)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={sortMode === m
                ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }
                : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid transparent" }
              }
            >
              <i className={m === "hot" ? "ri-fire-line" : "ri-time-line"} />
              {m === "hot" ? "Hot" : "New"}
            </button>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Quick Actions</p>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => handleOpenCreate("feature_discussion")}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
          >
            <i className="ri-lightbulb-line text-xs" style={{ color: "var(--color-success)" }} />Suggest a Feature
          </button>
          <button
            onClick={() => handleOpenCreate("bug_reports")}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
          >
            <i className="ri-bug-line text-xs" style={{ color: "var(--color-danger)" }} />Report a Bug
          </button>
          <Link to="/report-issue" className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}>
            <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-warning)" }} />Security Report
          </Link>
        </div>
      </div>

      {/* Forum rules */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Forum Etiquette</p>
        <ul className="flex flex-col gap-1.5 text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
          <li className="flex items-start gap-1.5"><i className="ri-check-line text-[10px] mt-0.5" style={{ color: "var(--color-success)" }} />Be specific in bug reports — include steps to reproduce</li>
          <li className="flex items-start gap-1.5"><i className="ri-check-line text-[10px] mt-0.5" style={{ color: "var(--color-success)" }} />Search existing threads before posting</li>
          <li className="flex items-start gap-1.5"><i className="ri-check-line text-[10px] mt-0.5" style={{ color: "var(--color-success)" }} />Keep feature requests focused on one idea</li>
          <li className="flex items-start gap-1.5"><i className="ri-check-line text-[10px] mt-0.5" style={{ color: "var(--color-success)" }} />Reply to threads, don't start duplicates</li>
        </ul>
      </div>
    </div>
  );
}

export default function ForumTab() {
  const { user } = useAuth();
  const { trackView } = useForumViews();

  const [activeCategory, setActiveCategory] = useState<ForumCategory | "all">("all");
  const [sortMode, setSortMode] = useState<"hot" | "new">("hot");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedThread, setSelectedThread] = useState<ForumThread | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultCategory, setCreateDefaultCategory] = useState<ForumCategory | "">("");
  const [createDefaultTitle, setCreateDefaultTitle] = useState("");
  const [createDefaultBody, setCreateDefaultBody] = useState("");
  const [guestPrompt, setGuestPrompt] = useState<{
    action: string;
    benefit?: string;
  } | null>(null);
  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);

  const {
    posts,
    loading,
    hasMore,
    categoryCounts,
    error,
    refetch,
    createPost,
  } = useForumPosts(activeCategory, sortMode, searchQuery, page);

  const handleOpenCreate = (category: ForumCategory | "" = "") => {
    if (!user) {
      setGuestPrompt({
        action: "start a discussion",
        benefit: "Join the platform forum to share ideas, report bugs, and discuss features.",
      });
      return;
    }
    setCreateDefaultCategory(category);
    setCreateOpen(true);
  };

  const handleSelectThread = useCallback(
    (thread: ForumThread) => {
      setSelectedThread(thread);
      trackView(thread.id);
    },
    [trackView]
  );

  const handleCreatePost = async (values: {
    title: string;
    body: string;
    category: ForumCategory;
    tags: string[];
  }) => {
    const displayName = user?.user_metadata?.display_name as string ??
      user?.email?.split("@")[0] ?? "Anonymous";

    await createPost({
      ...values,
      display_name: displayName,
    });
    setCreateOpen(false);
    setCreateDefaultTitle("");
    setCreateDefaultBody("");
    setPage(1);
    refetch();
  };

  // Fuzzy suggestion for forum threads
  useEffect(() => {
    if (!searchQuery.trim() || posts.length >= 3) {
      setFuzzySuggestion(null);
      return;
    }
    const allTitles = posts.map((p) => (p as unknown as { title?: string }).title ?? "").filter(Boolean);
    const suggestion = getFuzzySuggestion(searchQuery, allTitles, 0.45);
    setFuzzySuggestion(suggestion && suggestion.toLowerCase() !== searchQuery.toLowerCase() ? suggestion : null);
  }, [searchQuery, posts.length]);

  if (selectedThread) {
    return (
      <ThreadDetailView thread={selectedThread} onBack={() => setSelectedThread(null)} />
    );
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        {/* Guest prompt */}
        {!user && (
          <GuestPrompt
            action="start discussions and reply to threads"
            benefit="Join 12,000+ members in platform discussions — share ideas, report bugs, and help shape the roadmap."
            context="banner"
            color="var(--color-success)"
            icon="ri-chat-3-line"
          />
        )}

        {/* Search bar */}
        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <i className="ri-search-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              placeholder="Search discussions..."
              className="flex-1 bg-transparent text-sm focus:outline-none"
              style={{ color: "var(--color-ink)", border: "none", outline: "none", boxShadow: "none" }}
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(""); setPage(1); }}
                className="w-5 h-5 flex items-center justify-center rounded-full cursor-pointer"
                style={{ background: "var(--color-surface-muted)" }}
              >
                <i className="ri-close-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            )}
          </div>
        </div>

        {/* Fuzzy "Did You Mean" banner */}
        {fuzzySuggestion && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
            <i className="ri-question-line text-xs" style={{ color: "var(--color-warning)" }} />
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Did you mean{" "}
              <button
                onClick={() => { setSearchQuery(fuzzySuggestion); }}
                className="font-bold underline cursor-pointer"
                style={{ color: "var(--color-warning)" }}
              >
                {fuzzySuggestion}
              </button>
              ?
            </span>
          </div>
        )}

        {/* Mobile category pills */}
        <div className="flex lg:hidden gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => { setActiveCategory("all"); setPage(1); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
            style={activeCategory === "all"
              ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }
              : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid transparent" }
            }
          >
            <i className="ri-apps-line" />All
          </button>
          {FORUM_CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => { setActiveCategory(c.id); setPage(1); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
              style={activeCategory === c.id
                ? { background: `${c.color}08`, color: c.color, border: `1px solid ${c.color}30` }
                : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid transparent" }
              }
            >
              <i className={c.icon} />{c.label}
            </button>
          ))}
        </div>

        {/* Thread count + error */}
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            {posts.length} thread{posts.length !== 1 ? "s" : ""}
            {activeCategory !== "all" && (
              <span> in {FORUM_CATEGORIES.find((c) => c.id === activeCategory)?.label}</span>
            )}
          </p>
          <div className="hidden sm:flex items-center gap-1 text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
            <i className={sortMode === "hot" ? "ri-fire-line" : "ri-time-line"} />
            Sorted by {sortMode === "hot" ? "Hot" : "New"}
          </div>
        </div>

        {error && (
          <div className="rounded-xl p-4 text-center" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
            <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
          </div>
        )}

        {/* Thread list */}
        <div className="flex flex-col gap-3">
          {posts.map((thread) => (
            <ThreadCard key={thread.id} thread={thread as unknown as ForumThread} onClick={() => handleSelectThread(thread as unknown as ForumThread)} />
          ))}
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex justify-center py-6">
            <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-success)", borderTopColor: "transparent" }} />
          </div>
        )}

        {/* Load more */}
        {hasMore && !loading && (
          <button
            onClick={() => setPage((p) => p + 1)}
            className="w-full py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            Load more threads
          </button>
        )}

        {/* Empty state */}
        {!loading && posts.length === 0 && !error && (
          <div className="rounded-2xl p-8 text-center" style={{ background: "var(--color-card)", border: "1px dashed var(--color-border)" }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-chat-1-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>
              No threads yet
            </p>
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
              {searchQuery ? "Try a different search term" : "Be the first to start a discussion!"}
            </p>
          </div>
        )}
      </div>

      {/* Guest prompt modal */}
      {guestPrompt && (
        <GuestPrompt
          action={guestPrompt.action}
          benefit={guestPrompt.benefit}
          context="modal"
          color="var(--color-success)"
          icon="ri-chat-3-line"
          onDismiss={() => setGuestPrompt(null)}
        />
      )}

      {/* Create discussion modal */}
      <StartDiscussionModal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setCreateDefaultTitle(""); setCreateDefaultBody(""); }}
        defaultCategory={createDefaultCategory}
        defaultTitle={createDefaultTitle}
        defaultBody={createDefaultBody}
        onSubmit={handleCreatePost}
      />
    </>
  );
}

