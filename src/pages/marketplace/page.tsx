import { useState, useMemo, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import HubShell from "@/components/feature/HubShell";
import {
  MOCK_LISTINGS,
  MOCK_MY_LISTINGS,
  MOCK_BUYER_SUBURB,
  DISTANCE_TIERS,
  filterListingsByDistance,
  getNextTierCount,
  type MarketplaceListing,
} from "@/mocks/marketplace";
import ListingCard from "@/pages/marketplace/components/ListingCard";
import DistanceSlider from "@/pages/marketplace/components/DistanceSlider";
import ListingDetailModal from "@/pages/marketplace/components/ListingDetailModal";
import CreateListingModal from "@/pages/marketplace/components/CreateListingModal";
import MyListingsTab from "@/pages/marketplace/components/MyListingsTab";
import SearchFiltersPanel, { type SearchFilters } from "@/pages/marketplace/components/SearchFiltersPanel";
import CompleteMySystemPanel from "@/pages/marketplace/components/CompleteMySystemPanel";
import TrendingNearYou from "@/pages/marketplace/components/TrendingNearYou";
import CompareListingsModal from "@/pages/marketplace/components/CompareListingsModal";
import SavedSearchModal from "@/pages/marketplace/components/SavedSearchModal";
import RouteDeliveryModal from "@/pages/marketplace/components/RouteDeliveryModal";
import PartOutWizard from "@/pages/marketplace/components/PartOutWizard";
import { useAuth } from "@/contexts/AuthContext";
import { useRegion } from "@/hooks/useRegion";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useActiveRig } from "@/hooks/useActiveRig";
import { getDisplayName } from "@/lib/systemData";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import GuestPrompt from "@/components/feature/GuestPrompt";
import { getFuzzySuggestion } from "@/lib/fuzzySearch";
import LimitBanner, { LimitGate } from "@/components/feature/LimitBanner";
import { useResourceCounts } from "@/hooks/useResourceCounts";
import { useResourceLimit } from "@/hooks/useFeatureAccess";
import BrandFilterDropdown from "@/pages/community-hub/components/BrandFilterDropdown";
import { useRegisterPageHelp, usePageHelp } from "@/contexts/PageHelpContext";
import { HelpButton } from "@/components/feature/PageHelpDrawer";
import { PageHelpContent } from "@/components/feature/PageHelpDrawer";

const TABS = [
  { id: "browse", label: "Browse", icon: "ri-search-line" },
  { id: "my-listings", label: "My Listings", icon: "ri-shopping-bag-line" },
  { id: "wanted", label: "Wanted", icon: "ri-megaphone-line" },
  { id: "watchlist", label: "Watchlist", icon: "ri-bookmark-line" },
];

const MOCK_BUYER_VOLTAGE = "12V";

const DEFAULT_FILTERS: SearchFilters = {
  priceMin: "",
  priceMax: "",
  conditions: [],
  voltage: "",
  brand: "",
  sortBy: "distance",
  compatibleOnly: false,
};

const MARKETPLACE_HELP: PageHelpContent = {
  title: "Marketplace",
  subtitle: "Buy, sell & trade off-grid gear",
  icon: "ri-shopping-bag-line",
  color: "var(--color-build)",
  overview: "Browse local listings for off-grid solar equipment. Contact sellers, compare items, and list your own gear with no platform fees.",
  steps: [
    { num: "1", title: "Browse", desc: "Search by category, distance, and price to find gear near you.", icon: "ri-search-line" },
    { num: "2", title: "Contact", desc: "Message sellers to ask questions or make an offer.", icon: "ri-message-3-line" },
    { num: "3", title: "List", desc: "Sell your unused gear with our Part-Out Wizard.", icon: "ri-add-circle-line" },
  ],
  tips: [
    { icon: "ri-shield-check-line", text: "Cash on pickup is safest for local deals.", type: "success" },
    { icon: "ri-eye-line", text: "Inspect before you pay — always.", type: "warning" },
  ],
  relatedLinks: [
    { label: "Community Hub", to: "/community-hub", icon: "ri-group-line" },
    { label: "Price Tracker", to: "/price-tracker", icon: "ri-price-tag-3-line" },
  ],
};

function MarketplaceUpgradeGate({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }}>
      <div className="relative w-full max-w-md rounded-2xl p-8 text-center" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
        <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
        </button>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <i className="ri-shopping-bag-line text-2xl" style={{ color: "var(--color-success)" }} />
        </div>
        <h3 className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>Marketplace is a Builder feature</h3>
        <p className="text-sm leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
          Listing gear, contacting sellers, and making offers requires a <strong>Builder</strong> or <strong>Vanlifer</strong> plan.
          Scout members can browse listings but can&apos;t buy or sell.
        </p>
        <div className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl mb-5" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <i className="ri-vip-crown-fill text-sm" style={{ color: "var(--color-warning)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>Founding Builder — A$199/yr, locked forever</span>
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => navigate("/pricing#founding-member")}
            className="w-full py-3 rounded-xl text-sm font-black text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-success)" }}
          >
            <i className="ri-vip-crown-fill mr-1.5" />
            Claim Founding Builder — A$199/yr
          </button>
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "transparent" }}
          >
            Keep browsing as Scout
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  useRegisterPageHelp(MARKETPLACE_HELP, "var(--color-build)");
  const { user } = useAuth();
  const { activeRig } = useActiveRig();
  const rigName = activeRig ? getDisplayName(activeRig) : null;
  const { openDrawer } = usePageHelp();
  const region = useRegion();
  const marketplaceAccess = useFeatureAccess("save_multiple_builds"); // builder+ check
  const access = {
    canListMarketplace: marketplaceAccess.userRank >= 1, // builder+
    canContactMarketplaceSellers: marketplaceAccess.userRank >= 1, // builder+
  };
  const [upgradeGateOpen, setUpgradeGateOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("browse");
  const [searchRadius, setSearchRadius] = useState(50);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedListing, setSelectedListing] = useState<MarketplaceListing | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [myListings, setMyListings] = useState<MarketplaceListing[]>(MOCK_MY_LISTINGS);
  const [allListings, setAllListings] = useState<MarketplaceListing[]>(MOCK_LISTINGS);
  const [toast, setToast] = useState<string | null>(null);
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [compareOpen, setCompareOpen] = useState(false);
  const [savedSearchOpen, setSavedSearchOpen] = useState(false);
  const [routeDeliveryOpen, setRouteDeliveryOpen] = useState(false);
  const [partOutOpen, setPartOutOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [loadingListings, setLoadingListings] = useState(true);
  const [guestPrompt, setGuestPrompt] = useState<{action: string; benefit?: string} | null>(null);
  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);
  const [marketplaceBrands, setMarketplaceBrands] = useState<string[]>([]);

  // Resource limit tracking for marketplace listings
  const resourceCounts = useResourceCounts();
  const listingLimit = useResourceLimit("marketplaceListings", resourceCounts.marketplaceListings);
  const showListingLimitBanner = !listingLimit.withinLimit || listingLimit.percentUsed >= 80;

  // Load real listings on mount
  useEffect(() => {
    const fetchListings = async () => {
      setLoadingListings(true);
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(50);
      
      if (!error && data && data.length > 0) {
        const typed = data as unknown as MarketplaceListing[];
        setAllListings(typed);
        // My listings: filter by current user's seller_id
        if (user) {
          const mine = typed.filter((l) => l.seller_id === user.id);
          setMyListings(mine);
        }
      } else {
        // Keep mock data if no real data
        setAllListings(MOCK_LISTINGS);
        setMyListings(MOCK_MY_LISTINGS);
      }
      setLoadingListings(false);
    };
    fetchListings();
  }, [user]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, []);

  // Apply all filters
  const filteredListings = useMemo(() => {
    let results = filterListingsByDistance(allListings, MOCK_BUYER_SUBURB, searchRadius);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      results = results.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.brand.toLowerCase().includes(q) ||
          l.model.toLowerCase().includes(q)
      );
    }

    if (selectedCategory !== "all") {
      results = results.filter((l) => l.category === selectedCategory);
    }

    if (filters.priceMin) results = results.filter((l) => l.price >= parseInt(filters.priceMin));
    if (filters.priceMax) results = results.filter((l) => l.price <= parseInt(filters.priceMax));
    if (filters.conditions.length > 0) results = results.filter((l) => filters.conditions.includes(l.condition));
    if (filters.voltage) results = results.filter((l) => l.voltage.includes(filters.voltage.replace("V", "")));
    if (filters.brand) results = results.filter((l) => l.brand.toLowerCase().includes(filters.brand.toLowerCase()));
    if (filters.compatibleOnly) results = results.filter((l) => l.voltage.includes(MOCK_BUYER_VOLTAGE.replace("V", "")));

    // Sort
    if (filters.sortBy === "price_asc") results = [...results].sort((a, b) => a.price - b.price);
    else if (filters.sortBy === "price_desc") results = [...results].sort((a, b) => b.price - a.price);
    else if (filters.sortBy === "newest") results = [...results].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    else if (filters.sortBy === "most_interested") results = [...results].sort((a, b) => b.offer_count - a.offer_count);

    return results;
  }, [allListings, searchRadius, searchQuery, selectedCategory, filters]);

  // Fuzzy suggestion when few results
  useEffect(() => {
    if (!searchQuery.trim() || filteredListings.length >= 3) {
      setFuzzySuggestion(null);
      return;
    }
    const candidates = allListings.flatMap((l) => [l.title, l.brand, l.model, l.category].filter(Boolean) as string[]);
    const suggestion = getFuzzySuggestion(searchQuery, candidates, 0.45);
    setFuzzySuggestion(suggestion && suggestion.toLowerCase() !== searchQuery.toLowerCase() ? suggestion : null);
  }, [searchQuery, filteredListings.length, allListings]);

  const nextTier = useMemo(() => getNextTierCount(allListings, MOCK_BUYER_SUBURB, searchRadius), [allListings, searchRadius]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allListings.length };
    allListings.forEach((l) => { counts[l.category] = (counts[l.category] ?? 0) + 1; });
    return counts;
  }, [allListings]);

  const hasActiveFilters = filters.priceMin || filters.priceMax || filters.conditions.length > 0 || filters.voltage || filters.brand || filters.compatibleOnly;

  const handleMarkSold = useCallback((id: string) => {
    setMyListings((prev) => prev.map((l) => l.id === id ? { ...l, status: "sold" as const, sold_at: new Date().toISOString() } : l));
    setAllListings((prev) => prev.map((l) => l.id === id ? { ...l, status: "sold" as const, sold_at: new Date().toISOString() } : l));
    showToast("Marked as sold! Want to list your next upgrade?");
  }, [showToast]);

  const handleRenew = useCallback((id: string) => {
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + 30);
    setMyListings((prev) => prev.map((l) => l.id === id ? { ...l, status: "active" as const, expires_at: newExpiry.toISOString() } : l));
    showToast("Listing renewed for 30 days");
  }, [showToast]);

  const handleDelete = useCallback((id: string) => {
    setMyListings((prev) => prev.filter((l) => l.id !== id));
    showToast("Listing deleted");
  }, [showToast]);

  // ── Right Sidebar ──
  const rightSidebar = (
    <div className="flex flex-col gap-4">
      {activeTab === "browse" && (
        <>
          <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <DistanceSlider value={searchRadius} onChange={setSearchRadius} />
            <p className="text-[9px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
              Showing items within {searchRadius}km of {MOCK_BUYER_SUBURB}
            </p>
          </div>

          <SearchFiltersPanel filters={filters} onChange={setFilters} buyerVoltage={MOCK_BUYER_VOLTAGE} regionCode={region.regionCode !== "GLOBAL" ? region.regionCode : undefined} />

          {/* Categories */}
          <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink)" }}>Categories</p>
            <div className="flex flex-col gap-1">
              <button
                onClick={() => setSelectedCategory("all")}
                className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
                style={{ background: selectedCategory === "all" ? "var(--color-learn-08)" : "transparent", color: selectedCategory === "all" ? "var(--color-learn)" : "var(--color-ink)" }}
              >
                <span>All Categories</span>
                <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{categoryCounts.all ?? 0}</span>
              </button>
              {Object.entries(categoryCounts).filter(([k]) => k !== "all").sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([cat, count]) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
                  style={{ background: selectedCategory === cat ? "var(--color-learn-08)" : "transparent", color: selectedCategory === cat ? "var(--color-learn)" : "var(--color-ink)" }}
                >
                  <span className="capitalize">{cat.replace(/_/g, " ")}</span>
                  <span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{count}</span>
                </button>
              ))}
            </div>
          </div>

          <CompleteMySystemPanel listings={allListings} buyerVoltage={MOCK_BUYER_VOLTAGE} onViewListing={setSelectedListing} />
          <TrendingNearYou listings={allListings} buyerSuburb={MOCK_BUYER_SUBURB} />
        </>
      )}

      {/* Phase 5 tools */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink)" }}>Seller Tools</p>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => setPartOutOpen(true)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
          >
            <i className="ri-stack-line text-xs" style={{ color: "var(--color-learn)" }} />
            Part-Out Wizard
          </button>
          <button
            onClick={() => setRouteDeliveryOpen(true)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
          >
            <i className="ri-route-line text-xs" style={{ color: "var(--color-learn)" }} />
            Route Delivery
          </button>
        </div>
      </div>

      {/* Buyer tools */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink)" }}>Buyer Tools</p>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => setCompareOpen(true)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
          >
            <i className="ri-scales-3-line text-xs" style={{ color: "var(--color-learn)" }} />
            Compare Listings
          </button>
          <button
            onClick={() => setSavedSearchOpen(true)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
          >
            <i className="ri-notification-3-line text-xs" style={{ color: "var(--color-learn)" }} />
            Save Search Alert
          </button>
        </div>
      </div>

      {/* Safe Trading */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink)" }}>Safe Trading</p>
        <div className="flex flex-col gap-2">
          {[
            "Cash on pickup is safest for local deals",
            "Inspect before you pay — always",
            "Meet in a public place for handover",
            "Never pay before seeing the item",
            "Beware sellers who only want bank transfer",
          ].map((tip) => (
            <div key={tip} className="flex items-start gap-2">
              <i className="ri-shield-check-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick links */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink)" }}>Quick Links</p>
        <div className="flex flex-col gap-2">
          <Link to="/community-hub" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}>
            <i className="ri-group-line text-xs" style={{ color: "var(--color-connect)" }} />
            Community Hub
          </Link>
          <Link to="/price-tracker" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}>
            <i className="ri-price-tag-3-line text-xs" style={{ color: "var(--color-build)" }} />
            Price Tracker
          </Link>
          <Link to="/build-journal" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}>
            <i className="ri-book-open-line text-xs" style={{ color: "var(--color-learn)" }} />
            Build Journal
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <HubShell
        hubName="Marketplace"
        hubTagline={rigName || "Buy, sell & trade off-grid gear"}
        hubColor="var(--color-build)"
        hubIcon="ri-shopping-bag-line"
        hubTheme="learn"
        tabs={TABS}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        heroStats={[
          { label: "listings", value: "840+", icon: "ri-shopping-bag-line" },
          { label: "sellers", value: "320+", icon: "ri-user-star-line" },
          { label: "sold", value: "1,250+", icon: "ri-checkbox-circle-line" },
        ]}
        rightSidebar={rightSidebar}
        seoTitle="Marketplace — Buy & Sell Off-Grid Solar Gear | DIY Off-Grid Advisor"
        seoDescription="Community marketplace for off-grid solar equipment. Buy, sell and trade panels, batteries, charge controllers, inverters and more. Local pickup, no platform fees."
        seoKeywords="off-grid marketplace, solar equipment for sale, used solar panels, battery sale, MPPT controller, off-grid gear trade"
        canonical="/marketplace"
        schema={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "name": "Marketplace — Buy & Sell Off-Grid Solar Gear",
          "description": "Community marketplace for off-grid solar equipment. Local pickup, no platform fees.",
          "url": "https://www.diyoffgridadvisor.com/marketplace",
        }}
        aboveTabs={
          <div className="flex items-start justify-between gap-3 flex-wrap md:flex-nowrap">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-1"
                style={{ background: `color-mix(in srgb, var(--color-build) 12%, transparent)` }}
              >
                <i className="ri-shopping-bag-line text-lg" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl font-black truncate" style={{ color: "var(--color-ink)" }}>
                  Buy, sell &amp; trade off-grid gear
                </h2>
                <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                  Find solar panels, batteries, charge controllers, inverters and more — local pickup, no platform fees.
                </p>
              </div>
            </div>
            <div className="flex-shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (!user) {
                      setGuestPrompt({ action: "use the Part-Out Wizard", benefit: "Sell your entire system as individual listings — one click, multiple items." });
                      return;
                    }
                    setPartOutOpen(true);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border border-background-200/70 transition-all cursor-pointer whitespace-nowrap text-foreground-600 bg-background-50 hover:bg-background-100"
                >
                  <i className="ri-stack-line mr-1.5" />
                  Part-Out Wizard
                </button>
                <button
                  onClick={() => {
                    if (!user) {
                      setGuestPrompt({ action: "sell your gear", benefit: "List panels, batteries, inverters, and more — no platform fees, local pickup." });
                      return;
                    }
                    if (!access.canListMarketplace) { setUpgradeGateOpen(true); return; }
                    if (!listingLimit.withinLimit) { return; }
                    setCreateOpen(true);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap hover:opacity-90"
                  style={{ background: "var(--color-build)" }}
                >
                  <i className="ri-add-circle-line mr-1.5" />
                  List an Item
                </button>
                <HelpButton onClick={openDrawer} color="var(--color-build)" />
              </div>
            </div>
          </div>
        }
      >
        {/* ── BROWSE TAB ── */}
        {activeTab === "browse" && (
          <div className="flex flex-col gap-4">
            {/* Guest welcome banner */}
            {!user && (
              <GuestPrompt
                action="contact sellers and list your gear"
                benefit="Browse all listings for free — sign up to make offers, message sellers, and list your own equipment."
                context="banner"
                color="var(--color-build)"
                icon="ri-shopping-bag-line"
              />
            )}

            {/* Watt intro */}
            <WattPageIntroBanner pagePath="/marketplace" />

            {/* Scout browse-only banner */}
            {user && !access.canListMarketplace && (
              <div
                className="flex items-center gap-3 px-4 py-3 rounded-xl"
                style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
              >
                <i className="ri-vip-crown-fill text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                <p className="text-xs flex-1" style={{ color: "var(--color-ink-muted)" }}>
                  <strong>Browse mode</strong> — You can view listings but need a <strong>Builder</strong> plan to contact sellers or list gear.
                </p>
                <button
                  onClick={() => setUpgradeGateOpen(true)}
                  className="text-[10px] font-black px-3 py-1.5 rounded-lg text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={{ background: "var(--color-success)" }}
                >
                  Upgrade
                </button>
              </div>
            )}

            {/* Listing limit banner for paid users at/near limit */}
            {user && access.canListMarketplace && showListingLimitBanner && (
              <LimitBanner
                resource="marketplaceListings"
                overrideCount={resourceCounts.marketplaceListings}
                variant="banner"
                onUpgrade={() => setUpgradeGateOpen(true)}
                actionLabel="Upgrade to Vanlifer"
              />
            )}
            {/* Search bar + actions */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex-1 min-w-[200px] relative">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--color-ink)" }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search listings..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
                />
              </div>
              <BrandFilterDropdown
                selectedBrands={marketplaceBrands}
                onBrandsChange={setMarketplaceBrands}
                label="Brand"
              />
              <button
                onClick={() => setSavedSearchOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "var(--color-card)" }}
                title="Save search alert"
              >
                <i className="ri-notification-3-line text-xs" />
                Alert
              </button>
              <button
                onClick={() => setCompareOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "var(--color-card)" }}
                title="Compare listings"
              >
                <i className="ri-scales-3-line text-xs" />
                Compare
              </button>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
                >
                  Clear
                </button>
              )}
            </div>

            {/* Fuzzy "Did You Mean" banner */}
            {fuzzySuggestion && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <i className="ri-question-line text-xs" style={{ color: "var(--color-build)" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Did you mean{" "}
                  <button
                    onClick={() => { setSearchQuery(fuzzySuggestion); }}
                    className="font-bold underline cursor-pointer"
                    style={{ color: "var(--color-build)" }}
                  >
                    {fuzzySuggestion}
                  </button>
                  ?
                </span>
              </div>
            )}

            {/* Active filter chips */}
            {hasActiveFilters && (
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Filters:</span>
                {filters.priceMin && <span className="px-2 py-1 rounded-lg text-[9px] font-bold bg-background-100 text-foreground-600">Min ${filters.priceMin}</span>}
                {filters.priceMax && <span className="px-2 py-1 rounded-lg text-[9px] font-bold bg-background-100 text-foreground-600">Max ${filters.priceMax}</span>}
                {filters.conditions.map((c) => <span key={c} className="px-2 py-1 rounded-lg text-[9px] font-bold bg-background-100 text-foreground-600 capitalize">{c.replace(/_/g, " ")}</span>)}
                {filters.voltage && <span className="px-2 py-1 rounded-lg text-[9px] font-bold bg-background-100 text-foreground-600">{filters.voltage}</span>}
                {filters.brand && <span className="px-2 py-1 rounded-lg text-[9px] font-bold bg-background-100 text-foreground-600">{filters.brand}</span>}
                {filters.compatibleOnly && <span className="px-2 py-1 rounded-lg text-[9px] font-bold bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)]">Compatible only</span>}
                <button onClick={() => setFilters(DEFAULT_FILTERS)} className="text-[9px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                  Clear all
                </button>
              </div>
            )}

            {/* Results count + nudge */}
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                {filteredListings.length} item{filteredListings.length !== 1 ? "s" : ""} within {searchRadius}km
              </p>
              {nextTier && (
                <button
                  onClick={() => setSearchRadius(nextTier.nextKm)}
                  className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ color: "var(--color-learn)" }}
                >
                  <i className="ri-arrow-right-circle-line" />
                  {nextTier.count} more within {nextTier.nextKm}km
                </button>
              )}
            </div>

            {/* Listing grid */}
            {filteredListings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "var(--color-surface-muted)" }}>
                  <i className="ri-search-line text-2xl" style={{ color: "var(--color-ink)" }} />
                </div>
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>No listings found</p>
                <p className="text-xs text-center max-w-xs" style={{ color: "var(--color-ink-faint)" }}>
                  Try expanding your search radius or clearing filters.
                </p>
                <div className="flex gap-2 mt-3">
                  {nextTier && (
                    <button
                      onClick={() => setSearchRadius(nextTier.nextKm)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-learn)" }}
                    >
                      Expand to {nextTier.nextKm}km
                    </button>
                  )}
                  <button
                    onClick={() => setSavedSearchOpen(true)}
                    className="px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "var(--color-card)" }}
                  >
                    Set alert for this search
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredListings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    buyerVoltage={MOCK_BUYER_VOLTAGE}
                    onClick={() => setSelectedListing(listing)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── MY LISTINGS TAB ── */}
        {activeTab === "my-listings" && (
          <MyListingsTab
            listings={myListings}
            onView={(l) => setSelectedListing(l)}
            onMarkSold={handleMarkSold}
            onRenew={handleRenew}
            onDelete={handleDelete}
            isGuest={!user}
          />
        )}

        {/* ── WANTED TAB ── */}
        {activeTab === "wanted" && (
          <div className="flex flex-col gap-4">
            {!user && (
              <GuestPrompt
                action="post wanted ads"
                benefit="Let sellers know what you need — they can reach out when matching items are listed."
                context="card"
                color="var(--color-build)"
                icon="ri-megaphone-line"
              />
            )}
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-megaphone-line text-2xl" style={{ color: "var(--color-ink)" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Wanted board</p>
              <p className="text-xs text-center max-w-xs mb-4" style={{ color: "var(--color-ink-faint)" }}>
                Post what you need and sellers with matching items will be notified.
              </p>
              <button
                onClick={() => setSavedSearchOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-notification-3-line" />
                Set a Search Alert Instead
              </button>
            </div>
          </div>
        )}

        {/* ── WATCHLIST TAB ── */}
        {activeTab === "watchlist" && (
          <div className="flex flex-col items-center justify-center py-16">
            {!user && (
              <GuestPrompt
                action="save listings and get price alerts"
                benefit="Track items you're interested in — get notified when prices drop or similar gear is listed."
                context="card"
                color="var(--color-build)"
                icon="ri-bookmark-line"
              />
            )}
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-bookmark-line text-2xl" style={{ color: "var(--color-ink)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Watchlist</p>
            <p className="text-xs text-center max-w-xs" style={{ color: "var(--color-ink-faint)" }}>
              Save listings and get notified when prices drop or similar items are listed.
            </p>
          </div>
        )}
      </HubShell>

      {/* Listing Detail Modal */}
      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          buyerVoltage={MOCK_BUYER_VOLTAGE}
          onClose={() => setSelectedListing(null)}
          onExpressInterest={() => {
            if (!access.canContactMarketplaceSellers) { setSelectedListing(null); setUpgradeGateOpen(true); return; }
            showToast(`Interest sent to ${selectedListing.seller_name}`);
          }}
          onMakeOffer={() => {
            if (!access.canContactMarketplaceSellers) { setSelectedListing(null); setUpgradeGateOpen(true); return; }
            showToast("Offer sent — seller will be notified");
          }}
          onAskQuestion={() => {
            if (!access.canContactMarketplaceSellers) { setSelectedListing(null); setUpgradeGateOpen(true); return; }
            showToast("Question posted — seller will be notified");
          }}
        />
      )}

      {/* Create Listing Modal */}
      <LimitGate resource="marketplaceListings" onUpgrade={() => setUpgradeGateOpen(true)}>
        <CreateListingModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSubmit={() => { showToast("Listing created! It will appear after review."); setCreateOpen(false); }}
        />
      </LimitGate>

      {/* Compare Modal */}
      {compareOpen && (
        <CompareListingsModal
          listings={filteredListings.length > 0 ? filteredListings : allListings}
          buyerVoltage={MOCK_BUYER_VOLTAGE}
          onClose={() => setCompareOpen(false)}
          onViewListing={(l) => { setSelectedListing(l); setCompareOpen(false); }}
        />
      )}

      {/* Saved Search Modal */}
      {savedSearchOpen && (
        <SavedSearchModal
          prefillQuery={searchQuery || undefined}
          onClose={() => setSavedSearchOpen(false)}
          onSave={() => { showToast("Search alert saved!"); setSavedSearchOpen(false); }}
        />
      )}

      {/* Route Delivery Modal */}
      {routeDeliveryOpen && (
        <RouteDeliveryModal
          onClose={() => setRouteDeliveryOpen(false)}
          onSubmit={() => { showToast("Route posted — buyers along your route will be notified"); setRouteDeliveryOpen(false); }}
        />
      )}

      {/* Part-Out Wizard */}
      {partOutOpen && (
        <PartOutWizard
          onClose={() => setPartOutOpen(false)}
          onComplete={(items) => { showToast(`${items.length} listings created!`); setPartOutOpen(false); }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[300] flex items-center gap-3 px-5 py-3.5 rounded-2xl max-w-md w-full mx-4 bg-[var(--color-card)] border border-[var(--color-success)]/20">
          <i className="ri-checkbox-circle-fill text-[var(--color-success)]" />
          <p className="text-sm text-foreground-700">{toast}</p>
        </div>
      )}

      {/* Guest prompt modal */}
      {guestPrompt && (
        <GuestPrompt
          action={guestPrompt.action}
          benefit={guestPrompt.benefit}
          context="modal"
          color="var(--color-build)"
          icon="ri-shopping-bag-line"
          onDismiss={() => setGuestPrompt(null)}
        />
      )}

      {/* Upgrade Gate Modal */}
      {upgradeGateOpen && <MarketplaceUpgradeGate onClose={() => setUpgradeGateOpen(false)} />}
    </>
  );
}