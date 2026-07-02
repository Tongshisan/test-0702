import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem } from "@/lib/systemData";
import FeedPostCard, { type CommunityPost } from "@/pages/community-feed/components/FeedPostCard";
import { SEED_POSTS } from "@/mocks/community";
import EmptyState from "@/components/base/EmptyState";
import { safeParseJson } from "@/lib/safeStorage";

type FeedTab = "for_you" | "trending" | "following" | "near_you" | "all";

interface FeedTabConfig {
  id: FeedTab;
  label: string;
  icon: string;
  description: string;
}

const FEED_TABS: FeedTabConfig[] = [
  { id: "for_you", label: "For You", icon: "ri-sparkling-line", description: "Personalized based on your rig and interests" },
  { id: "trending", label: "Trending", icon: "ri-fire-line", description: "What's getting the most engagement right now" },
  { id: "following", label: "Following", icon: "ri-user-follow-line", description: "Posts from members you follow" },
  { id: "near_you", label: "Near You", icon: "ri-map-pin-line", description: "Members and rigs in your region" },
  { id: "all", label: "All Posts", icon: "ri-layout-grid-line", description: "Everything, newest first" },
];

export default function AiCuratedFeed() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<FeedTab>("for_you");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => {
    try { return new Set(safeParseJson(localStorage.getItem("offgrid_feed_bookmarks"), [] as string[])); }
    catch { return new Set(); }
  });

  const activeSystem = getActiveSystem();

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("community_posts")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(50);

      const { data } = await query;
      const dbPosts = (data as CommunityPost[]) ?? [];
      setPosts(dbPosts.length > 0 ? dbPosts : SEED_POSTS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const getFilteredPosts = (): CommunityPost[] => {
    const base = posts.length > 0 ? posts : SEED_POSTS;

    switch (activeTab) {
      case "for_you": {
        if (!activeSystem) return base;
        const userVoltage = activeSystem.voltage;
        const userChemistry = activeSystem.chemistry;
        const userType = activeSystem.type;

        return [...base].sort((a, b) => {
          let scoreA = 0;
          let scoreB = 0;
          if (a.voltage === userVoltage) scoreA += 3;
          if (b.voltage === userVoltage) scoreB += 3;
          if (a.chemistry === userChemistry) scoreA += 2;
          if (b.chemistry === userChemistry) scoreB += 2;
          if (a.system_type === userType) scoreA += 2;
          if (b.system_type === userType) scoreB += 2;
          const now = Date.now();
          const ageA = now - new Date(a.created_at).getTime();
          const ageB = now - new Date(b.created_at).getTime();
          scoreA += Math.max(0, 5 - ageA / 86400000);
          scoreB += Math.max(0, 5 - ageB / 86400000);
          const reactionsA = Object.values(a.reaction_counts ?? {}).reduce((s, v) => s + v, 0);
          const reactionsB = Object.values(b.reaction_counts ?? {}).reduce((s, v) => s + v, 0);
          scoreA += reactionsA * 0.1;
          scoreB += reactionsB * 0.1;
          return scoreB - scoreA;
        });
      }

      case "trending": {
        const now = Date.now();
        return [...base].sort((a, b) => {
          const scoreA = Object.values(a.reaction_counts ?? {}).reduce((s, v) => s + v, 0) * 2
            + a.comment_count * 3
            - (now - new Date(a.created_at).getTime()) / 3600000;
          const scoreB = Object.values(b.reaction_counts ?? {}).reduce((s, v) => s + v, 0) * 2
            + b.comment_count * 3
            - (now - new Date(b.created_at).getTime()) / 3600000;
          return scoreB - scoreA;
        });
      }

      case "following": {
        const topBuilders = ["SolarSarah_WA", "VanLifeMike", "MarineMax_QLD", "CabinBuilder_SA"];
        return base.filter((p) => topBuilders.includes(p.display_name ?? ""));
      }

      case "near_you": {
        return base.filter((p) => p.location_name !== null);
      }

      case "all":
      default:
        return base;
    }
  };

  const filteredPosts = getFilteredPosts();

  const toggleBookmark = (id: string) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try { localStorage.setItem("offgrid_feed_bookmarks", JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  };

  const activeTabData = FEED_TABS.find((t) => t.id === activeTab);

  return (
    <div className="flex flex-col gap-4">
      {/* Tab bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {FEED_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
            style={activeTab === tab.id
              ? { background: "var(--color-learn-12)", color: "var(--color-learn)", border: "1px solid var(--color-learn-30)" }
              : { background: "transparent", color: "var(--color-ink-muted)", border: "1px solid transparent" }
            }
            onMouseEnter={(e) => {
              if (activeTab !== tab.id) {
                (e.currentTarget as HTMLElement).style.background = "var(--color-card)";
                (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)";
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== tab.id) {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.borderColor = "transparent";
              }
            }}
            title={tab.description}
          >
            <i className={`${tab.icon} text-[10px]`} />
            {tab.label}
            {tab.id === "for_you" && activeSystem && (
              <span className="text-[8px] px-1 py-0.5 rounded-full" style={{ background: "var(--color-learn-20)", color: "var(--color-learn)" }}>
                AI
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab description */}
      <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
        <i className={`${activeTabData?.icon} text-[10px] mr-1`} />
        {activeTabData?.description}
        {activeTab === "for_you" && activeSystem && (
          <span> — matched to your {activeSystem.voltage}V {activeSystem.chemistry} {activeSystem.type}</span>
        )}
      </p>

      {/* Posts */}
      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl p-5 border" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
              <div className="flex items-start gap-3 mb-4">
                <div className="w-9 h-9 rounded-full skeleton-shimmer flex-shrink-0" />
                <div className="flex-1 flex flex-col gap-2">
                  <div className="h-3 w-32 skeleton-shimmer" />
                  <div className="h-2.5 w-20 skeleton-shimmer" />
                </div>
              </div>
              <div className="h-4 w-3/4 skeleton-shimmer mb-2" />
              <div className="h-3 w-full skeleton-shimmer mb-1" />
              <div className="h-3 w-5/6 skeleton-shimmer mb-4" />
              <div className="flex gap-2 pt-3" style={{ borderTop: "1px solid var(--color-surface-muted)" }}>
                <div className="h-7 w-20 rounded-full skeleton-shimmer" />
                <div className="h-7 w-24 rounded-full skeleton-shimmer" />
                <div className="h-7 w-20 rounded-full skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <EmptyState
          icon="ri-discuss-line"
          title="No posts in this feed yet"
          description="Be the first to share something with the community."
          action={{
            label: "Share Something",
            onClick: () => {
              if (!user) { navigate("/community-hub"); return; }
              navigate("/community-hub");
            },
            icon: "ri-add-line",
          }}
          color="var(--color-learn)"
        />
      ) : (
        <div className="flex flex-col gap-4">
          {filteredPosts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              onReacted={fetchPosts}
              isBookmarked={bookmarkedIds.has(post.id)}
              onBookmark={() => toggleBookmark(post.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
