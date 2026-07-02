import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import SubmitPriceModal from "@/pages/price-tracker/components/SubmitPriceModal";
import PriceCard from "@/pages/price-tracker/components/PriceCard";
import { isDemoMode } from "@/components/feature/DemoModeBanner";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";

export interface ComponentPrice {
  id: string;
  user_id: string | null;
  product_name: string;
  brand: string | null;
  category: string;
  price_aud: number;
  retailer: string;
  retailer_url: string | null;
  country: string;
  state_region: string | null;
  city: string | null;
  confirmation_count: number;
  is_verified: boolean;
  submitted_at: string;
}

const CATEGORIES = ["All", "Battery", "Solar Panel", "MPPT Controller", "Inverter", "DC-DC Charger", "Wiring & Fuses", "Monitoring", "Other"];

const SEED_PRICES: ComponentPrice[] = [
  { id: "s1", user_id: null, product_name: "Victron SmartSolar MPPT 100/50", brand: "Victron Energy", category: "MPPT Controller", price_aud: 389, retailer: "Baintech", retailer_url: null, country: "AU", state_region: "VIC", city: "Melbourne", confirmation_count: 7, is_verified: true, submitted_at: new Date(Date.now() - 86400000 * 1).toISOString() },
  { id: "s2", user_id: null, product_name: "Victron SmartSolar MPPT 100/50", brand: "Victron Energy", category: "MPPT Controller", price_aud: 412, retailer: "Jaycar", retailer_url: null, country: "AU", state_region: "NSW", city: "Sydney", confirmation_count: 3, is_verified: false, submitted_at: new Date(Date.now() - 86400000 * 3).toISOString() },
  { id: "s3", user_id: null, product_name: "Redarc BCDC1225D DC-DC Charger", brand: "Redarc", category: "DC-DC Charger", price_aud: 549, retailer: "Autobarn", retailer_url: null, country: "AU", state_region: "QLD", city: "Brisbane", confirmation_count: 12, is_verified: true, submitted_at: new Date(Date.now() - 86400000 * 0.5).toISOString() },
  { id: "s4", user_id: null, product_name: "Battle Born 100Ah LiFePO4 12V", brand: "Battle Born", category: "Battery", price_aud: 1299, retailer: "Enerdrive", retailer_url: null, country: "AU", state_region: "WA", city: "Perth", confirmation_count: 5, is_verified: false, submitted_at: new Date(Date.now() - 86400000 * 2).toISOString() },
  { id: "s5", user_id: null, product_name: "Victron MultiPlus-II 12/3000", brand: "Victron Energy", category: "Inverter", price_aud: 1850, retailer: "Baintech", retailer_url: null, country: "AU", state_region: "VIC", city: "Melbourne", confirmation_count: 4, is_verified: true, submitted_at: new Date(Date.now() - 86400000 * 4).toISOString() },
  { id: "s6", user_id: null, product_name: "Enerdrive ePOWER 200Ah LiFePO4", brand: "Enerdrive", category: "Battery", price_aud: 1749, retailer: "Enerdrive", retailer_url: null, country: "AU", state_region: "QLD", city: "Gold Coast", confirmation_count: 9, is_verified: true, submitted_at: new Date(Date.now() - 86400000 * 1.5).toISOString() },
  { id: "s7", user_id: null, product_name: "Renogy 200W Mono Solar Panel", brand: "Renogy", category: "Solar Panel", price_aud: 249, retailer: "Renogy AU", retailer_url: null, country: "AU", state_region: "NSW", city: "Sydney", confirmation_count: 15, is_verified: true, submitted_at: new Date(Date.now() - 86400000 * 0.2).toISOString() },
  { id: "s8", user_id: null, product_name: "Victron BMV-712 Battery Monitor", brand: "Victron Energy", category: "Monitoring", price_aud: 219, retailer: "Baintech", retailer_url: null, country: "AU", state_region: "VIC", city: "Melbourne", confirmation_count: 6, is_verified: false, submitted_at: new Date(Date.now() - 86400000 * 5).toISOString() },
];

export default function PriceTrackerPage() {
  const { user, authReady } = useAuth();
  const navigate = useNavigate();
  const access = useFeatureAccess();
  const [prices, setPrices] = useState<ComponentPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [showSubmitGate, setShowSubmitGate] = useState(false);
  const [demoMode] = useState(() => isDemoMode());
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterState, setFilterState] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "price_asc" | "price_desc" | "confirmed">("recent");

  const fetchPrices = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const { data, error } = await supabase
        .from("component_prices")
        .select("*")
        .order("submitted_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      setPrices((data as ComponentPrice[]) ?? []);
    } catch {
      setFetchError("Couldn't load prices — check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    // Fetch real data for all logged-in users (Scout+); guests see sample data
    if (access.isLoggedIn) {
      fetchPrices();
    } else {
      setLoading(false);
    }
  }, [fetchPrices, authReady, access.isLoggedIn]);

  const handleSubmitClick = () => {
    if (!access.canSubmitPrice) {
      setShowSubmitGate(true);
      return;
    }
    setSubmitOpen(true);
  };

  // Only unauthenticated users see sample data — all logged-in users (Scout+) see real data
  const isSampleData = !access.isLoggedIn;

  const displayPrices = (isSampleData ? SEED_PRICES : (prices.length > 0 ? prices : SEED_PRICES)).filter((p) => {
    if (filterCategory !== "All" && p.category !== filterCategory) return false;
    if (filterState !== "All" && p.state_region !== filterState) return false;
    if (searchQuery && !p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) && !(p.brand ?? "").toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  }).sort((a, b) => {
    if (sortBy === "price_asc") return a.price_aud - b.price_aud;
    if (sortBy === "price_desc") return b.price_aud - a.price_aud;
    if (sortBy === "confirmed") return b.confirmation_count - a.confirmation_count;
    return new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime();
  });

  const states = ["All", "NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];

  const totalSubmissions = isSampleData ? SEED_PRICES.length : (prices.length || SEED_PRICES.length);
  const verifiedCount = (isSampleData ? SEED_PRICES : (prices.length > 0 ? prices : SEED_PRICES)).filter(p => p.is_verified).length;
  const avgConfirmations = Math.round((isSampleData ? SEED_PRICES : (prices.length > 0 ? prices : SEED_PRICES)).reduce((s, p) => s + p.confirmation_count, 0) / totalSubmissions);

  return (
    <PageShell
      seoTitle="Community Solar Component Price Tracker | DIY Off-Grid Advisor"
      seoDescription="Real prices from real buyers — location-specific. Submit what you paid and find the best deals on batteries, solar panels, MPPT controllers, and inverters."
      seoKeywords="solar component prices, battery price tracker, MPPT price, inverter price Australia, off-grid component costs"
      canonical="/price-tracker"
    >
      <div>
        {/* Hero */}
        <div className="border-b" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="max-w-6xl mx-auto px-6 py-12">
            <div className="flex items-start justify-between gap-6 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] px-2 py-1 rounded-full">Community Driven</span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#f97316] bg-[#f97316]/10 border border-[#f97316]/20 px-2 py-1 rounded-full">PetrolSpy for Solar</span>
                </div>
                <h1 className="text-3xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Component Price Tracker</h1>
                <p className="text-sm max-w-lg leading-relaxed" style={{ color: "#5a6b5c" }}>
                  Real prices from real buyers, location-specific. Submit what you paid, confirm others&apos; prices, and find the best deals near you.
                </p>
              </div>
              {demoMode ? (
                <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] text-[var(--color-warning)] font-semibold px-4 py-3 rounded-xl text-sm">
                  <i className="ri-flask-line text-sm" />
                  <span>Sign up to submit prices</span>
                  <button onClick={() => navigate("/signup")} className="ml-1 text-xs font-bold text-white bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0 hover:bg-[var(--color-warning)] px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap">Sign up</button>
                </div>
              ) : (
                <button
                  onClick={handleSubmitClick}
                  className="flex items-center gap-2 bg-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)] text-white font-bold px-5 py-3 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-price-tag-3-line" />
                  Submit a Price
                </button>
              )}
            </div>

            {/* Sample data banner for unauth/Scout */}
            {isSampleData && (
              <div className="mt-6 flex items-center gap-3 px-4 py-3.5 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 flex-shrink-0">
                  <i className="ri-flask-line text-[var(--color-warning)] text-sm" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[var(--color-warning)]">You&apos;re viewing sample price data</p>
                  <p className="text-[11px] text-[var(--color-warning)]/60 mt-0.5">
                    Create a free Scout account to see real community-submitted prices and submit your own.
                  </p>
                </div>
                <button
                  onClick={() => navigate("/signup")}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_80%,transparent)] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                >
                  Sign up free
                </button>
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-4 gap-4 mt-8">
              {[
                { label: "Price Reports", value: totalSubmissions.toString(), icon: "ri-price-tag-3-line", color: "#f97316" },
                { label: "Verified Prices", value: verifiedCount.toString(), icon: "ri-shield-check-line", color: "#22c55e" },
                { label: "Avg Confirmations", value: avgConfirmations.toString(), icon: "ri-group-line", color: "#0891b2" },
                { label: "Retailers Tracked", value: isSampleData ? "—" : "23", icon: "ri-store-2-line", color: "#7c3aed" },
              ].map((stat) => (
                <div key={stat.label} className="border rounded-xl p-4 flex items-center gap-3" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${stat.color}15` }}>
                    <i className={`${stat.icon} text-base`} style={{ color: stat.color }} />
                  </div>
                  <div>
                    <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
                    <p className="text-[10px] uppercase tracking-wider" style={{ color: "#7a8a7c" }}>{stat.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-6 py-8">
          {/* Watt intro */}
          <WattPageIntroBanner pagePath="/price-tracker" />

          {/* How it works */}
          <div className="border rounded-2xl p-5 mb-8" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <p className="text-xs font-black uppercase tracking-widest mb-4" style={{ color: "#7a8a7c" }}>How It Works</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon: "ri-price-tag-3-line", title: "Submit a Price", desc: "Tell us what you paid, where, and from which retailer. Takes 30 seconds.", color: "#f97316" },
                { icon: "ri-checkbox-circle-line", title: "Confirm Others", desc: "Seen a price that matches? Hit confirm to validate it for the community.", color: "#22c55e" },
                { icon: "ri-map-pin-line", title: "Find Local Deals", desc: "Filter by state to find the best prices near you. Prices are location-specific.", color: "#0891b2" },
              ].map((step) => (
                <div key={step.title} className="flex items-start gap-3">
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${step.color}15` }}>
                    <i className={`${step.icon} text-base`} style={{ color: step.color }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>{step.title}</p>
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-6 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#a0a89e" }} />
              <input
                type="text"
                placeholder="Search products or brands..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full border rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#f97316]/40"
                style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#f97316]/40 cursor-pointer"
              style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              value={filterState}
              onChange={(e) => setFilterState(e.target.value)}
              className="border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#f97316]/40 cursor-pointer"
              style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
            >
              {states.map((s) => <option key={s} value={s}>{s === "All" ? "All States" : s}</option>)}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#f97316]/40 cursor-pointer"
              style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
            >
              <option value="recent">Most Recent</option>
              <option value="confirmed">Most Confirmed</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          {/* Price grid */}
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
            </div>
          ) : fetchError ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-2xl">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] mx-auto mb-3">
                <i className="ri-wifi-off-line text-xl text-[var(--color-danger)]/60" />
              </div>
              <h3 className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Couldn&apos;t load prices</h3>
              <p className="text-xs max-w-xs leading-relaxed mb-4" style={{ color: "#7a8a7c" }}>{fetchError}</p>
              <button onClick={() => fetchPrices()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap" style={{ borderColor: "#d0c9bc", color: "#5a6b5c" }}>
                <i className="ri-refresh-line" />Try Again
              </button>
            </div>
          ) : displayPrices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl" style={{ borderColor: "#d0c9bc" }}>
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] mx-auto mb-4">
                <i className="ri-price-tag-3-line text-2xl text-[var(--color-success)]/60" />
              </div>
              <h3 className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                {searchQuery ? "No prices match your search" : "No prices found"}
              </h3>
              <p className="text-xs max-w-xs leading-relaxed mb-5" style={{ color: "#7a8a7c" }}>
                {searchQuery
                  ? `No results for "${searchQuery}". Try a different search term or clear your filters.`
                  : filterCategory !== "All" || filterState !== "All"
                    ? "No prices match your current filters. Try broadening your search."
                    : "Be the first to submit a price and help the community find the best deals!"}
              </p>
              <div className="flex items-center gap-3 flex-wrap justify-center">
                {(searchQuery || filterCategory !== "All" || filterState !== "All") && (
                  <button
                    onClick={() => { setSearchQuery(""); setFilterCategory("All"); setFilterState("All"); }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "#d0c9bc", color: "#5a6b5c" }}
                  >
                    <i className="ri-close-line" />
                    Clear Filters
                  </button>
                )}
                <button
                  onClick={handleSubmitClick}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-price-tag-3-line" />
                  Submit a Price
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Sample data watermark on grid */}
              {isSampleData && (
                <div className="flex items-center gap-2 mb-4 px-3 py-2 bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] rounded-xl">
                  <i className="ri-flask-line text-[var(--color-warning)]/60 text-xs" />
                  <p className="text-[11px] text-[var(--color-warning)]/60">Sample data — prices shown are illustrative only</p>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {displayPrices.map((price) => (
                  <PriceCard key={price.id} price={price} onConfirmed={isSampleData ? () => {} : fetchPrices} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>



      <SubmitPriceModal open={submitOpen} onClose={() => setSubmitOpen(false)} onSubmitted={fetchPrices} />

      {/* Submit gate */}
      {showSubmitGate && (
        <UpgradePrompt
          target={!access.isLoggedIn ? "signup" : "builder"}
          feature="Submit a price"
          description={!access.isLoggedIn
            ? "Create a free account to start contributing prices to the community tracker."
            : "Outfitter members can submit prices and access real community price data. Upgrade to contribute."}
          variant="modal"
          onDismiss={() => setShowSubmitGate(false)}
        />
      )}
    </PageShell>
  );
}
