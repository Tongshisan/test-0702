import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { getDisplayName } from "@/lib/systemData";
import HubShell from "@/components/feature/HubShell";
import FeedPostCard, { type CommunityPost } from "@/pages/community-feed/components/FeedPostCard";
import CreatePostComposer from "@/pages/community-hub/components/CreatePostComposer";
import CommunityLeaderboard from "@/pages/community/components/CommunityLeaderboard";
import EventsTab from "@/pages/community-hub/components/EventsTab";
import CommunityPulseHeader from "@/pages/community-hub/components/CommunityPulseHeader";
import EventCalendarStrip from "@/pages/community-hub/components/EventCalendarStrip";
import BuilderSpotlight from "@/pages/community-hub/components/BuilderSpotlight";
import AiCuratedFeed from "@/pages/community-hub/components/AiCuratedFeed";
import BuilderMatchCard from "@/pages/community-hub/components/BuilderMatchCard";
import DailyRituals from "@/pages/community-hub/components/DailyRituals";
import CommunitySidebar from "@/pages/community-hub/components/CommunitySidebar";
import BrandFilterDropdown from "@/pages/community-hub/components/BrandFilterDropdown";

import CommunityQATab from "@/pages/community-hub/components/CommunityQATab";
import { useWattComposerPrefill } from "@/components/feature/watt/WattComposerBridge";
import NpsFeedback from "@/components/feature/NpsFeedback";
import MarketplaceSidebarWidget from "@/pages/marketplace/components/MarketplaceSidebarWidget";
import { syncFeedBookmarks, loadFeedBookmarks, toggleFeedBookmark as unifiedToggleBookmark } from "@/lib/feedBookmarks";
import { safeParseJson } from "@/lib/safeStorage";
import GuestPrompt from "@/components/feature/GuestPrompt";
import InteractiveCard from "@/components/base/InteractiveCard";
import HubEmptyState from "@/components/base/HubEmptyState";
import { useRegisterPageHelp } from "@/contexts/PageHelpContext";
import pageHelpContent from "@/lib/pageHelpContent";

// ── Community Rig type (from DB only — no fake data) ─────────────────────────
interface CommunityRig {
  id: string;
  name: string;
  author: string;
  type: string;
  voltage: number;
  chemistry: string;
  health: number;
  image: string;
  tags: string[];
  location: string;
}

const TABS = [
  { id: "feed",        label: "Feed",        icon: "ri-discuss-line" },
  { id: "qa",          label: "Q&A",         icon: "ri-question-answer-line" },
  { id: "rigs",        label: "Rigs",        icon: "ri-stack-line" },
  { id: "events",      label: "Events",      icon: "ri-calendar-event-line" },
  { id: "leaderboard", label: "Leaderboard", icon: "ri-trophy-line" },
];

export default function CommunityHubPage() {
  useRegisterPageHelp(pageHelpContent.communityHub, "var(--color-community)");
  const { user } = useAuth();
  const { activeRig } = useActiveRig();
  const rigName = activeRig ? getDisplayName(activeRig) : null;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(urlTab && TABS.find((t) => t.id === urlTab) ? urlTab : "feed");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [rigs, setRigs] = useState<CommunityRig[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultType, setCreateDefaultType] = useState("debate");
  const [postSuccess, setPostSuccess] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => {
    try { return new Set(safeParseJson(localStorage.getItem("offgrid_feed_bookmarks"), [] as string[])); }
    catch { return new Set(); }
  });
  const wattPrefill = useWattComposerPrefill();
  const [guestPrompt, setGuestPrompt] = useState<{action: string; benefit?: string} | null>(null);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(searchQuery.trim()), 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Sync bookmarks to Supabase user_bookmarks table
  useEffect(() => {
    if (!user) return;
    syncFeedBookmarks(user.id, [...bookmarkedIds]).catch(() => {});
  }, [bookmarkedIds, user]);

  // Load bookmarks from Supabase user_bookmarks table
  useEffect(() => {
    if (!user) return;
    loadFeedBookmarks(user.id).then((remoteIds) => {
      if (remoteIds && remoteIds.length > 0) setBookmarkedIds(new Set(remoteIds));
    }).catch(() => {});
  }, [user]);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("community_posts")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(50);

      if (searchDebounced) query = query.or(`title.ilike.%${searchDebounced}%,body.ilike.%${searchDebounced}%,display_name.ilike.%${searchDebounced}%`);

      const { data } = await query;
      setPosts((data as CommunityPost[]) ?? []);
    } finally {
      setLoading(false);
    }
  }, [searchDebounced]);

  useEffect(() => { fetchPosts(); }, [fetchPosts, searchDebounced]);

  // Fetch real community rigs — no fake fallback
  useEffect(() => {
    supabase.from("community_rigs").select("*").eq("is_published", true).order("created_at", { ascending: false }).limit(12)
      .then(({ data }) => { setRigs((data as CommunityRig[]) ?? []); });
  }, []);

  const toggleBookmark = async (id: string) => {
    const next = new Set(bookmarkedIds);
    const isAdding = !next.has(id);
    if (isAdding) next.add(id);
    else next.delete(id);
    setBookmarkedIds(next);
    try { localStorage.setItem("offgrid_feed_bookmarks", JSON.stringify([...next])); } catch { /* ignore */ }
    if (user) await unifiedToggleBookmark(user.id, id, isAdding);
  };

  const handleOpenCreate = (type = "") => {
    if (!user) {
      setGuestPrompt({ action: "share in the community", benefit: "Join members sharing rigs, lessons, and wins." });
      return;
    }
    setCreateDefaultType(type);
    setCreateOpen(true);
  };

  const handlePosted = () => {
    setPostSuccess(true);
    fetchPosts();
    setTimeout(() => setPostSuccess(false), 5000);
  };

  // ── Right Sidebar ──
  const rightSidebar = <CommunitySidebar onOpenCreate={handleOpenCreate} />;

  return (
    <>
      <HubShell
        hubName="Community"
        hubTagline={rigName || "The living heart of off-grid"}
        hubColor="var(--color-connect)"
        hubIcon="ri-group-line"
        tabs={TABS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id)}
        heroStats={[
          { label: "members", value: "Growing", icon: "ri-user-line" },
          { label: "posts", value: "4,200+", icon: "ri-discuss-line" },
          { label: "rigs shared", value: "1,840", icon: "ri-stack-line" },
        ]}
        rightSidebar={rightSidebar}
        showBuildContext={false}
        contextBarBuild={undefined}
        seoTitle="Community Hub — Off-Grid Solar Members | DIY Off-Grid Advisor"
        seoDescription="The social heart of off-grid building. Debates, upgrade reveals, lessons learned, live events, verified rigs, and leaderboards — all in one place."
        seoKeywords="off-grid community, solar member community, van life solar, off-grid debate, solar upgrade reveal, member meetup"
        canonical="/community-hub"
        schema={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "name": "Community Hub — Off-Grid Solar Members",
          "description": "The social heart of off-grid building. Debates, upgrade reveals, lessons learned, live events, verified rigs, and leaderboards.",
          "url": "https://www.diyoffgridadvisor.com/community-hub",
        }}
        pageContext={{
          icon: "ri-group-line",
          heading: "What's happening in your community?",
          description: "Join members sharing rigs, lessons, and wins. Debates, Q&A, events, and leaderboards — all in one place.",
          color: "var(--color-connect)",
          aiPage: "community-hub",
        }}
        heroSecondaryCTA={{ label: "Share Something", onClick: () => handleOpenCreate(""), icon: "ri-add-circle-line" }}
      >

        {/* ── FEED TAB ── */}
        {activeTab === "feed" && (
          <div className="flex flex-col gap-4">
            {!user && (
              <GuestPrompt
                action="post, vote, and bookmark"
                benefit="Browse all community content — sign up to share your own rigs and ask questions."
                context="banner"
                color="var(--color-connect)"
                icon="ri-group-line"
              />
            )}
            <CommunityPulseHeader />
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex-1 min-w-0">
                <EventCalendarStrip />
              </div>
              <BrandFilterDropdown
                selectedBrands={selectedBrands}
                onBrandsChange={setSelectedBrands}
              />
            </div>
            <BuilderSpotlight />
            <AiCuratedFeed />
          </div>
        )}

        {/* ── Q&A TAB ── */}
        {activeTab === "qa" && <CommunityQATab selectedBrands={selectedBrands} onBrandsChange={setSelectedBrands} />}

        {/* ── RIGS TAB ── */}
        {activeTab === "rigs" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                {rigs.length} verified rig{rigs.length !== 1 ? "s" : ""}
              </p>
              <Link
                to="/community-rigs"
                className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-learn)" }}
              >
                Browse all <i className="ri-arrow-right-line" />
              </Link>
            </div>

            {rigs.length === 0 ? (
              <HubEmptyState
                icon="ri-stack-line"
                title="No community rigs yet"
                message="Be the first to share your off-grid rig setup with the community."
                action={{ label: "Share Your Rig", onClick: () => navigate("/community-rigs"), icon: "ri-add-circle-line" }}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 hub-stagger">
                {rigs.map((rig) => (
                  <InteractiveCard
                    key={rig.id}
                    padding="none"
                    accentColor="var(--color-build)"
                    className="overflow-hidden group"
                    onClick={() => navigate("/community-rigs")}
                  >
                    <div className="h-40 overflow-hidden img-hover-zoom">
                      <img
                        src={rig.image}
                        alt={rig.name}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="card-title leading-snug">{rig.name}</h3>
                        <div className="flex items-center gap-1 flex-shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                          <i className="ri-heart-pulse-line text-[9px]" />
                          {rig.health}%
                        </div>
                      </div>
                      <p className="body-text mb-2">
                        <i className="ri-map-pin-line mr-1" />{rig.location}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {rig.tags.map((tag) => (
                          <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-md font-semibold" style={{ background: "var(--color-learn-08)", color: "var(--color-learn)", border: "1px solid var(--color-learn-15)" }}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </InteractiveCard>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── EVENTS TAB ── */}
        {activeTab === "events" && <EventsTab />}

        {/* ── LEADERBOARD TAB ── */}
        {activeTab === "leaderboard" && (
          <div className="flex flex-col gap-4">
            <CommunityLeaderboard />
          </div>
        )}
      </HubShell>

      {/* Guest prompt modal */}
      {guestPrompt && (
        <GuestPrompt
          action={guestPrompt.action}
          benefit={guestPrompt.benefit}
          context="modal"
          color="var(--color-connect)"
          icon="ri-group-line"
          onDismiss={() => setGuestPrompt(null)}
        />
      )}

      {/* Success toast */}
      {postSuccess && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[300] flex items-center gap-3 px-5 py-3.5 rounded-2xl max-w-md w-full mx-4" style={{ background: "var(--color-card)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <i className="ri-checkbox-circle-fill text-[var(--color-success)]" />
          <p style={{ color: "var(--color-ink)" }}>Your post is live! The community will see it now.</p>
        </div>
      )}

      {/* Create post modal */}
      <CreatePostComposer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onPosted={handlePosted}
        defaultType={createDefaultType}
        prefillTitle={wattPrefill?.title}
        prefillBody={wattPrefill?.body}
        prefillTags={wattPrefill?.tags}
      />

      <NpsFeedback featureId="community-hub" featureName="Community Hub — Member Community" delay={60000} />
    </>
  );
}
