import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRegion } from "@/hooks/useRegion";
import { useAnalytics } from "@/hooks/useAnalytics";
import PageSEO from "@/components/base/PageSEO";
import PageShell from "@/components/feature/PageShell";
import { supabase } from "@/lib/supabase";
import { useScrollDepth } from "@/hooks/useScrollDepth";
import FoundingMemberSection from "./components/FoundingMemberSection";

const WAITLIST_FORM_URL = "https://readdy.ai/api/form/d7g89dqispognpoj2pc0";

type Billing = "monthly" | "annual";
type TierId = "scout" | "builder" | "traveller" | "vanlifer" | "fleet" | "installer";

// ── Regional pricing — Global ─────────────────────────────────────────────────
const REGION_PRICING: Record<string, {
  symbol: string; code: string;
  builderMonthly: number; builderAnnual: number; builderAnnualTotal: number;
  travellerMonthly: number; travellerAnnual: number; travellerAnnualTotal: number;
  vanliferMonthly: number; vanliferAnnual: number; vanliferAnnualTotal: number;
  fleetMonthly: number; fleetAnnual: number; fleetAnnualTotal: number;
  foundingBuilder: number; foundingVanlifer: number;
  foundingBuilderPerMonth: string; foundingVanliferPerMonth: string;
  coffeeComparison: string;
  cableComparison: string;
  buildRange: string; consultRate: string;
}> = {
  AU: {
    symbol: "A$", code: "AUD",
    builderMonthly: 25, builderAnnual: 19, builderAnnualTotal: 228,
    travellerMonthly: 25, travellerAnnual: 19, travellerAnnualTotal: 228,
    vanliferMonthly: 45, vanliferAnnual: 34, vanliferAnnualTotal: 408,
    fleetMonthly: 99, fleetAnnual: 79, fleetAnnualTotal: 948,
    foundingBuilder: 199, foundingVanlifer: 329,
    foundingBuilderPerMonth: "16.58", foundingVanliferPerMonth: "27.42",
    coffeeComparison: "Less than one coffee a week (A$5–7 each) — for a full year",
    cableComparison: "Less than 1m of 6mm² twin-core solar cable (A$4–6/m)",
    buildRange: "A$5,000–$15,000", consultRate: "A$150–$400/hr",
  },
  NZ: {
    symbol: "NZ$", code: "NZD",
    builderMonthly: 27, builderAnnual: 20, builderAnnualTotal: 240,
    travellerMonthly: 27, travellerAnnual: 20, travellerAnnualTotal: 240,
    vanliferMonthly: 48, vanliferAnnual: 36, vanliferAnnualTotal: 432,
    fleetMonthly: 109, fleetAnnual: 87, fleetAnnualTotal: 1044,
    foundingBuilder: 219, foundingVanlifer: 359,
    foundingBuilderPerMonth: "18.25", foundingVanliferPerMonth: "29.92",
    coffeeComparison: "Less than one coffee a week (NZ$5–7 each) — for a full year",
    cableComparison: "Less than 1m of 6mm² twin-core solar cable (NZ$4–6/m)",
    buildRange: "NZ$6,000–$16,000", consultRate: "NZ$150–$350/hr",
  },
  UK: {
    symbol: "£", code: "GBP",
    builderMonthly: 11, builderAnnual: 8, builderAnnualTotal: 96,
    travellerMonthly: 11, travellerAnnual: 8, travellerAnnualTotal: 96,
    vanliferMonthly: 20, vanliferAnnual: 15, vanliferAnnualTotal: 180,
    fleetMonthly: 45, fleetAnnual: 36, fleetAnnualTotal: 432,
    foundingBuilder: 89, foundingVanlifer: 149,
    foundingBuilderPerMonth: "7.42", foundingVanliferPerMonth: "12.42",
    coffeeComparison: "Less than one coffee a week (£3–4 each) — for a full year",
    cableComparison: "Less than 1m of 6mm² cable (£2–3/m)",
    buildRange: "£3,000–£10,000", consultRate: "£80–£200/hr",
  },
  US: {
    symbol: "$", code: "USD",
    builderMonthly: 13, builderAnnual: 10, builderAnnualTotal: 120,
    travellerMonthly: 13, travellerAnnual: 10, travellerAnnualTotal: 120,
    vanliferMonthly: 23, vanliferAnnual: 17, vanliferAnnualTotal: 204,
    fleetMonthly: 50, fleetAnnual: 40, fleetAnnualTotal: 480,
    foundingBuilder: 99, foundingVanlifer: 169,
    foundingBuilderPerMonth: "8.25", foundingVanliferPerMonth: "14.08",
    coffeeComparison: "Less than one coffee a week ($4–6 each) — for a full year",
    cableComparison: "Less than 2ft of 10 AWG wire ($1–2/ft)",
    buildRange: "$4,000–$12,000", consultRate: "$100–$300/hr",
  },
  EU: {
    symbol: "€", code: "EUR",
    builderMonthly: 12, builderAnnual: 9, builderAnnualTotal: 108,
    travellerMonthly: 12, travellerAnnual: 9, travellerAnnualTotal: 108,
    vanliferMonthly: 22, vanliferAnnual: 16, vanliferAnnualTotal: 192,
    fleetMonthly: 49, fleetAnnual: 39, fleetAnnualTotal: 468,
    foundingBuilder: 95, foundingVanlifer: 159,
    foundingBuilderPerMonth: "7.92", foundingVanliferPerMonth: "13.25",
    coffeeComparison: "Less than one coffee a week (€3–5 each) — for a full year",
    cableComparison: "Less than 1m of 6mm² cable (€3–4/m)",
    buildRange: "€3,500–€12,000", consultRate: "€80–€200/hr",
  },
  CA: {
    symbol: "CA$", code: "CAD",
    builderMonthly: 18, builderAnnual: 14, builderAnnualTotal: 168,
    travellerMonthly: 18, travellerAnnual: 14, travellerAnnualTotal: 168,
    vanliferMonthly: 32, vanliferAnnual: 24, vanliferAnnualTotal: 288,
    fleetMonthly: 69, fleetAnnual: 55, fleetAnnualTotal: 660,
    foundingBuilder: 129, foundingVanlifer: 219,
    foundingBuilderPerMonth: "10.75", foundingVanliferPerMonth: "18.25",
    coffeeComparison: "Less than one coffee a week (CA$4–6 each) — for a full year",
    cableComparison: "Less than 1m of 10 AWG wire (CA$3–4/m)",
    buildRange: "CA$5,000–$15,000", consultRate: "CA$100–$300/hr",
  },
  ZA: {
    symbol: "R", code: "ZAR",
    builderMonthly: 95, builderAnnual: 72, builderAnnualTotal: 864,
    travellerMonthly: 95, travellerAnnual: 72, travellerAnnualTotal: 864,
    vanliferMonthly: 170, vanliferAnnual: 128, vanliferAnnualTotal: 1536,
    fleetMonthly: 375, fleetAnnual: 300, fleetAnnualTotal: 3600,
    foundingBuilder: 799, foundingVanlifer: 1299,
    foundingBuilderPerMonth: "66.58", foundingVanliferPerMonth: "108.25",
    coffeeComparison: "Less than one coffee a week (R30–45 each) — for a full year",
    cableComparison: "Less than 1m of 6mm² cable (R30–50/m)",
    buildRange: "R40,000–R120,000", consultRate: "R800–R2,000/hr",
  },
};

const DEFAULT_REGION = REGION_PRICING.AU;

function getRegionData(code: string) {
  return REGION_PRICING[code] ?? DEFAULT_REGION;
}

// ── Tier config ───────────────────────────────────────────────────────────────
interface TierConfig {
  id: TierId;
  name: string;
  tagline: string;
  icon: string;
  color: string;
  accentBg: string;
  accentBorder: string;
  persona: string;
  badge?: string;
  features: string[];
  highlight?: boolean;
  comingSoonFeatures?: string[];
}

const TIERS: TierConfig[] = [
  {
    id: "scout",
    name: "Scout",
    tagline: "Explore before you commit",
    icon: "ri-compass-3-line",
    color: "#6b7c6e",
    accentBg: "rgba(107,124,110,0.08)",
    accentBorder: "rgba(107,124,110,0.20)",
    persona: "Curious, exploring, not sure yet",
    features: [
      "All calculators (cable, panel, battery, MPPT)",
      "Solar Forecast — full access",
      "Full Knowledge Base & Learn Hub",
      "Sample build — view, wire diagram, PDF, health score",
      "1 saved system + unlimited loads",
      "1 location profile",
      "Basic trip mode (1 trip)",
      "Browse community builds & Q&A",
      "Ask 3 questions per month",
      "Price Tracker — sample data",
    ],
  },
  {
    id: "builder",
    name: "Builder",
    tagline: "Planning or building your system",
    icon: "ri-hammer-line",
    color: "#2d6a4f",
    accentBg: "rgba(45,106,79,0.08)",
    accentBorder: "rgba(45,106,79,0.20)",
    persona: "Building a rig, choosing components",
    badge: "Most Popular",
    features: [
      "Everything in Scout",
      "Component wizard — all brands + real prices",
      "Wire diagram generator (your own build)",
      "PDF export — full system documentation",
      "Build journal — unlimited entries",
      "Up to 5 systems",
      "Up to 3 location profiles",
      "Upgrade planner + saved quotes",
      "Save shopping lists",
      "Publish & share your build",
      "Marketplace — buy, sell & trade gear",
      "Community reputation + leaderboard",
      "Basic trip mode (3 saved trips)",
      "Priority support",
    ],
  },
  {
    id: "traveller",
    name: "Traveller",
    tagline: "Already have a rig, optimising travel",
    icon: "ri-road-map-line",
    color: "#b4843c",
    accentBg: "rgba(180,132,60,0.08)",
    accentBorder: "rgba(180,132,60,0.20)",
    persona: "Rig is built, living or travelling with it",
    comingSoonFeatures: [
      "Live monitoring (Victron VRM + Renogy ONE)",
    ],
    features: [
      "Everything in Scout",
      "Live monitoring (Victron VRM + Renogy ONE)",
      "Morning Briefing — daily AI energy summary",
      "Ask My System — contextual AI chat",
      "Full Trip Mode — unlimited trips",
      "Campsite system compatibility score",
      "View + submit campsite reports",
      "Offline campsite cache",
      "SOC history + health trends",
      "Usage Tracker",
      "Up to 3 location profiles",
      "Priority support",
    ],
  },
  {
    id: "vanlifer",
    name: "Vanlifer",
    tagline: "Full-time van life — everything",
    icon: "ri-car-washing-line",
    color: "#b8953a",
    accentBg: "rgba(184,149,58,0.08)",
    accentBorder: "rgba(184,149,58,0.20)",
    persona: "This is my life. I want everything.",
    badge: "Best Value",
    features: [
      "Everything in Builder + Traveller",
      "Unlimited systems + trips + location profiles",
      "Maintenance Hub — expense log, fuel log, service schedule",
      "Warranty tracker + cost of ownership dashboard",
      "GTD Capture Inbox + Weekly Review + Focus Mode",
      "Marketplace — buy, sell & trade gear",
      "Vanlifer community badge",
      "AI trip analysis (post-trip debrief)",
      "Custom morning briefing schedule",
      "Early access to new features",
      "Priority support — fast lane",
    ],
  },
];

function buildFaqItems(r: ReturnType<typeof getRegionData>) {
  return [
  {
    q: "What exactly is Founding Member pricing?",
    a: `Founding Members are the first people to subscribe when paid plans launch. Your price is locked in for life — as long as you stay subscribed, you never pay more than the founding rate, even as we raise prices for new users. Founding Builder is ${r.symbol}${r.foundingBuilder}/yr. Founding Vanlifer is ${r.symbol}${r.foundingVanlifer}/yr.`,
  },
  {
    q: `Why is Founding Vanlifer only ${r.symbol}${r.foundingVanlifer}/yr?`,
    a: `${r.coffeeComparison}. For that you get a full year of Builder + Traveller + exclusives + Marketplace access, with your price locked forever. We want the people who believe in this early to get the best deal — that\'s the whole point.`,
  },
  {
    q: `Builder and Traveller are both ${r.symbol}${r.builderMonthly}/mo — which do I pick?`,
    a: `They serve completely different people. Builder is for people planning or building a system — you get the component wizard, wire diagrams, PDF exports, and build journal. Traveller is for people who already have a rig and want live monitoring, trip planning, and campsite tools. If you want both, Vanlifer at ${r.symbol}${r.vanliferMonthly}/mo is cheaper than buying them separately.`,
  },
  {
    q: "Can I switch between Builder and Traveller?",
    a: "Yes — upgrade, downgrade, or switch tiers at any time. Your data is always preserved. Or just go Vanlifer and you never have to think about it again.",
  },
  {
    q: "What happens to my data if I downgrade?",
    a: "Your data is never deleted. If you downgrade, your extra systems and journal entries are preserved — you just can\'t add new ones until you upgrade again. Nothing disappears.",
  },
  {
    q: "Can I cancel at any time?",
    a: "Absolutely. No lock-in, no cancellation fees. Cancel any time from your account. Annual plans are prorated — unused months are refunded.",
  },
  {
    q: "Do you offer a free trial?",
    a: "Scout is free to start — use the calculators, sample build, learn hub, and more before committing to a paid plan. We also offer a 14-day money-back guarantee on all paid plans.",
  },
  {
    q: "What payment methods do you accept?",
    a: "Visa, Mastercard, Amex, Apple Pay, and Google Pay via Stripe. Secure, no card details stored on our servers.",
  },
  {
    q: "What happens to my data if I cancel?",
    a: "Your data is never deleted when you cancel. All your rigs, load profiles, journal entries, and trip plans are preserved. If you downgrade, you can\'t add new items beyond the free tier limits, but everything you\'ve already created stays intact. You can export all your data at any time from your profile settings.",
  },
  {
    q: "Is my payment information secure?",
    a: "All payments are processed by Stripe, a PCI-DSS Level 1 certified payment processor. We never store your card details on our servers. Stripe handles all payment security — the same infrastructure used by Amazon, Google, and Shopify.",
  },
  {
    q: "What happens if a free feature becomes paid?",
    a: "We will give at least 30 days notice before any free feature moves to a paid tier. Scout tier will always include core calculators and the knowledge base. If you are already using a feature that becomes paid, you may receive grandfathered access depending on the feature. Nothing disappears — your data is always preserved.",
  },
  {
    q: "Can a paid feature ever become free?",
    a: "Yes. If we decide to open a previously paid feature to all users, existing subscribers keep any related benefits and early access. We do not remove features from paying users without notice and appropriate alternatives.",
  },
  ];
}

// ── Hook: resolve current tier ────────────────────────────────────────────────
function useCurrentTier(): TierId | null {
  const { profile, user } = useAuth();
  if (!user) return null;
  // Use stripe_subscription_tier as the source of truth for paid plans
  const paidTier = profile?.stripe_subscription_tier;
  if (paidTier && ["builder", "traveller", "vanlifer", "fleet", "installer"].includes(paidTier)) {
    return paidTier as TierId;
  }
  // Fall back to role for legacy / non-Stripe users
  const r = profile?.role ?? "free";
  if (r === "fleet") return "fleet";
  if (r === "installer") return "installer";
  if (r === "vanlifer") return "vanlifer";
  if (r === "traveller") return "traveller";
  if (r === "builder" || r === "outfitter") return "builder";
  return "scout";
}

// ── Tier price helper ─────────────────────────────────────────────────────────
function getTierPrice(
  tierId: TierId,
  billing: Billing,
  r: ReturnType<typeof getRegionData>
): { monthly: number; annual: number; annualTotal: number } {
  if (tierId === "builder") return { monthly: r.builderMonthly, annual: r.builderAnnual, annualTotal: r.builderAnnualTotal };
  if (tierId === "traveller") return { monthly: r.travellerMonthly, annual: r.travellerAnnual, annualTotal: r.travellerAnnualTotal };
  if (tierId === "vanlifer") return { monthly: r.vanliferMonthly, annual: r.vanliferAnnual, annualTotal: r.vanliferAnnualTotal };
  return { monthly: 0, annual: 0, annualTotal: 0 };
}

// ── Trust Badge Strip ─────────────────────────────────────────────────────────
function TrustStrip() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 py-3">
      {[
        { icon: "ri-shield-check-line", text: "14-day money-back guarantee" },
        { icon: "ri-close-circle-line", text: "Cancel anytime — no lock-in" },
        { icon: "ri-secure-payment-line", text: "PCI secure by Stripe" },
        { icon: "ri-lock-2-line", text: "Your data is never deleted" },
      ].map((t) => (
        <div key={t.text} className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
          <i className={`${t.icon} text-xs`} />
          {t.text}
        </div>
      ))}
    </div>
  );
}

// ── Plan Card ─────────────────────────────────────────────────────────────────
function PlanCard({
  tier, billing, currentTier, regionData, promoCode,
}: {
  tier: TierConfig;
  billing: Billing;
  currentTier: TierId | null;
  regionData: ReturnType<typeof getRegionData>;
  promoCode?: string;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { trackBeginCheckout, trackViewItem, trackSelectContent } = useAnalytics();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const isFree = tier.id === "scout";
  const isCurrent = currentTier === tier.id || (tier.id === "scout" && !currentTier);
  const prices = getTierPrice(tier.id, billing, regionData);
  const displayPrice = billing === "annual" ? prices.annual : prices.monthly;
  const saving = prices.monthly > 0 ? Math.round((1 - prices.annual / prices.monthly) * 100) : 0;

  const TIER_RANK: Record<string, number> = {
    scout: 0, builder: 1, traveller: 1, vanlifer: 2, fleet: 3, installer: 3,
  };
  const currentRank = TIER_RANK[currentTier ?? "scout"] ?? 0;
  const thisRank = TIER_RANK[tier.id] ?? 0;
  const isUpgrade = currentTier && currentTier !== "scout" && thisRank > currentRank;
  const isDowngrade = currentTier && currentTier !== "scout" && thisRank < currentRank && tier.id !== "scout";
  const needsPortal = (isUpgrade || isDowngrade) && currentTier !== tier.id;

  // Check if feature is coming soon
  const isComingSoonFeature = (feature: string): boolean => {
    if (!tier.comingSoonFeatures) return false;
    return tier.comingSoonFeatures.some((f) => feature.includes(f.split("(")[0].trim()) || f.includes(feature.split("(")[0].trim()));
  };

  // Track tier impression
  useEffect(() => {
    trackViewItem({
      item_id: tier.id,
      item_name: `${tier.name} Plan`,
      item_category: "subscription",
      price: prices.monthly,
      currency: regionData.code,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJoinClick = useCallback(() => {
    trackSelectContent({ content_type: "pricing_tier", item_id: tier.id, item_name: `${tier.name} Plan` });
  }, [tier.id, tier.name, trackSelectContent]);

  const inFlightRef = useRef(false);

  const openPortal = useCallback(async (retryCount = 0) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setCheckoutLoading(true);
    setCheckoutError(null);

    // Grab navigation context synchronously before async work
    const portalTab = window.open("about:blank", "_blank");

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        if (portalTab) portalTab.close();
        setCheckoutError("Session expired — please sign in again.");
        return;
      }
      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-portal`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
        body: JSON.stringify({ returnUrl: `${window.location.origin}/pricing` }),
      });
      const data = await res.json();
      if (data?.url) {
        if (portalTab) portalTab.location.href = data.url;
        else window.location.href = data.url;
      } else {
        if (portalTab) portalTab.close();
        setCheckoutError("Could not open billing portal. Please try again.");
      }
    } catch (e) {
      if (portalTab) portalTab.close();
      // Retry once on network failure
      if (retryCount < 1) {
        inFlightRef.current = false;
        openPortal(retryCount + 1);
        return;
      }
      setCheckoutError(`Error: ${String(e)}`);
    } finally {
      inFlightRef.current = false;
      setCheckoutLoading(false);
    }
  }, []);

  const handleCheckout = useCallback(async (retryCount = 0) => {
    if (!user) {
      setCheckoutError("You need to be signed in to subscribe. Create a free account first.");
      return;
    }
    if (needsPortal) { navigate(`/checkout-loading?tier=${tier.id}&billing=${billing}&promo=${promoCode ?? ""}&founding=false`); return; }
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    trackBeginCheckout({
      value: billing === "annual" ? prices.annualTotal : prices.monthly,
      currency: regionData.code,
      tier: tier.id,
      billing,
    });

    // Navigate to branded interstitial instead of opening a blank tab
    navigate(`/checkout-loading?tier=${tier.id}&billing=${billing}&promo=${promoCode ?? ""}&founding=false`);
    inFlightRef.current = false;
  }, [user, billing, tier.id, needsPortal, promoCode, prices.annualTotal, prices.monthly, regionData.code, navigate]);

  // CTA text based on tier + state
  const ctaText = (() => {
    if (isCurrent) return "Your Plan";
    if (isFree) return user ? "Go to Dashboard" : "Get Started Free";
    if (checkoutLoading) return "Opening checkout…";
    if (needsPortal) return "Manage subscription";
    return `Get ${tier.name}`;
  })();

  // Keyboard handler for the whole card
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !isCurrent) {
      if (isFree) {
        navigate(user ? "/rigs" : "/signup");
      } else {
        handleJoinClick();
        handleCheckout();
      }
    }
  };

  return (
    <div
      className="relative flex flex-col rounded-2xl border overflow-hidden h-full focus:outline-none focus:ring-2 focus:ring-offset-2"
      style={{
        borderColor: isCurrent ? `${tier.color}50` : tier.highlight ? `${tier.color}40` : "var(--color-border)",
        background: "var(--color-card)",
        outlineColor: tier.color,
      }}
      tabIndex={isCurrent ? -1 : 0}
      role="button"
      aria-label={`Subscribe to ${tier.name} plan`}
      onKeyDown={handleKeyDown}
    >
      {/* Card Header */}
      <div
        className="px-5 pt-5 pb-4 border-b min-h-[152px] flex flex-col justify-between"
        style={{
          borderColor: isCurrent ? `${tier.color}20` : "var(--color-border)",
          background: isCurrent ? `${tier.color}08` : tier.highlight ? `${tier.color}06` : "var(--color-card)",
        }}
      >
        {/* Title Row */}
        <div className="flex items-start justify-between mb-2 h-[52px] overflow-hidden">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: tier.accentBg, border: `1px solid ${tier.accentBorder}` }}
            >
              <i className={`${tier.icon} text-lg`} style={{ color: tier.color }} />
            </div>
            <div>
              <div className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>
                {tier.name}
              </div>
              <div className="text-[11px] line-clamp-2 leading-snug" style={{ color: "var(--color-ink-faint)" }}>{tier.tagline}</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            {tier.badge && !isCurrent && (
              <span
                className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap"
                style={{
                  background: tier.badge === "Most Popular" || tier.badge === "Best Value" ? `${tier.color}12` : "rgba(220,80,60,0.08)",
                  border: `1px solid ${tier.badge === "Most Popular" || tier.badge === "Best Value" ? `${tier.color}25` : "rgba(220,80,60,0.25)"}`,
                  color: tier.badge === "Most Popular" || tier.badge === "Best Value" ? tier.color : "#dc5038",
                }}
              >
                {tier.badge}
              </span>
            )}
            {isCurrent && (
              <span
                className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1"
                style={{ background: "rgba(45,106,79,0.10)", border: "1px solid rgba(45,106,79,0.25)", color: "#2d6a4f" }}
              >
                <i className="ri-checkbox-circle-fill text-[9px]" />
                Your Plan
              </span>
            )}
          </div>
        </div>

        {/* Price */}
        <div className="h-[52px] flex flex-col justify-end">
          {isFree ? (
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-3xl font-extrabold" style={{ color: "var(--color-ink)" }}>Free</span>
                <span className="text-sm" style={{ color: "var(--color-ink-faint)" }}>Forever</span>
              </div>
              <div className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                No credit card required
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-3xl font-extrabold" style={{ color: "var(--color-ink)" }}>
                  {regionData.symbol}{displayPrice}
                </span>
                <span className="text-sm" style={{ color: "var(--color-ink-faint)" }}>
                  {billing === "annual" ? "/mo billed yearly" : "/mo billed monthly"}
                </span>
              </div>
              <div className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                {billing === "annual" ? (
                  <span>
                    {regionData.symbol}{prices.monthly} if billed monthly ·{" "}
                    <span style={{ color: "#2d6a4f" }}>Save {saving}%</span>
                  </span>
                ) : (
                  <span>
                    {regionData.symbol}{prices.annual} per month billed yearly ·{" "}
                    <span style={{ color: "#2d6a4f" }}>Save {saving}%</span>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Features */}
      <div className="px-5 py-5 flex flex-col gap-2 flex-1">
        {tier.features.map((f) => (
          <div key={f} className="flex items-start gap-2">
            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              {isComingSoonFeature(f) ? (
                <i className="ri-time-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              ) : (
                <i className="ri-check-line text-sm" style={{ color: tier.color }} />
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm leading-snug" style={{ color: isComingSoonFeature(f) ? "var(--color-ink-faint)" : "var(--color-ink-muted)" }}>
                {f}
              </span>
              {isComingSoonFeature(f) && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap" style={{ background: "rgba(180,132,60,0.08)", color: "#b4843c", border: "1px solid rgba(180,132,60,0.15)" }}>
                  Coming Soon
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="px-5 pb-5 pt-2">
        {isCurrent ? (
          <div
            className="w-full py-3 rounded-xl text-sm font-bold text-center whitespace-nowrap flex items-center justify-center gap-2"
            style={{ border: "1px solid rgba(45,106,79,0.3)", background: "rgba(45,106,79,0.08)", color: "#2d6a4f" }}
          >
            <i className="ri-checkbox-circle-fill text-sm" />
            Your Current Plan
          </div>
        ) : isFree ? (
          <button
            onClick={() => navigate(user ? "/rigs" : "/signup")}
            className="w-full py-3 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap border"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
          >
            {ctaText}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              onClick={() => { handleJoinClick(); handleCheckout(); }}
              disabled={checkoutLoading}
              className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 transition-all"
              style={{
                backgroundColor: checkoutLoading ? `${tier.color}80` : tier.color,
                opacity: checkoutLoading ? 0.8 : 1,
              }}
            >
              {checkoutLoading ? (
                <><i className="ri-loader-4-line animate-spin text-sm" />{ctaText}</>
              ) : (
                <><i className={`${tier.icon} text-sm`} />{ctaText}</>
              )}
            </button>
            {checkoutError && (
              <div
                className="rounded-xl px-4 py-3 text-center"
                style={{ background: "rgba(220,80,60,0.08)", border: "1px solid rgba(220,80,60,0.2)" }}
              >
                <p className="text-[11px] leading-relaxed mb-1.5" style={{ color: "#dc5038" }}>{checkoutError}</p>
                {!user && (
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => navigate("/signup?returnTo=/pricing")}
                      className="text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer text-white whitespace-nowrap"
                      style={{ background: tier.color }}
                    >
                      Create free account
                    </button>
                    <button
                      onClick={() => navigate("/auth?returnTo=/pricing")}
                      className="text-[11px] font-semibold px-3 py-1 rounded-lg cursor-pointer whitespace-nowrap border"
                      style={{ borderColor: "rgba(220,80,60,0.3)", color: "#dc5038" }}
                    >
                      Sign in
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Comparison table data ─────────────────────────────────────────────────────
const COMPARE_ROWS: { category: string; features: { label: string; scout: boolean | string; builder: boolean | string; traveller: boolean | string; vanlifer: boolean | string }[] }[] = [
  {
    category: "Always Free",
    features: [
      { label: "Calculators, Learn, Solar Forecast", scout: true, builder: true, traveller: true, vanlifer: true },
      { label: "Sample build (view, wire, PDF, health)", scout: true, builder: true, traveller: true, vanlifer: true },
      { label: "Browse community + Q&A", scout: true, builder: true, traveller: true, vanlifer: true },
    ],
  },
  {
    category: "Own Builds — Builder Tools",
    features: [
      { label: "Component wizard (all brands + prices)", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "Wire diagram generator", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "PDF export", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "Build journal", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "Up to 5 systems", scout: "1", builder: "5", traveller: "1", vanlifer: "Unlimited" },
      { label: "Upgrade planner + saved quotes", scout: false, builder: true, traveller: false, vanlifer: true },
    ],
  },
  {
    category: "Travel & Monitoring — Traveller Tools",
    features: [
      { label: "Live monitoring (Victron/Renogy) — Coming Soon", scout: false, builder: false, traveller: "Soon", vanlifer: "Soon" },
      { label: "Morning Briefing (AI daily summary)", scout: false, builder: false, traveller: true, vanlifer: true },
      { label: "Ask My System (AI chat)", scout: false, builder: false, traveller: true, vanlifer: true },
      { label: "Full Trip Mode + Trip Planner", scout: "1 trip", builder: "3 trips", traveller: "Unlimited", vanlifer: "Unlimited" },
      { label: "Campsite compat score + reports", scout: false, builder: false, traveller: true, vanlifer: true },
      { label: "SOC history + health trends", scout: false, builder: false, traveller: true, vanlifer: true },
    ],
  },
  {
    category: "Community",
    features: [
      { label: "Ask questions", scout: "3/mo", builder: "Unlimited", traveller: "3/mo", vanlifer: "Unlimited" },
      { label: "Publish + share build", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "Community reputation", scout: false, builder: true, traveller: false, vanlifer: true },
    ],
  },
  {
    category: "Marketplace",
    features: [
      { label: "Browse listings", scout: true, builder: true, traveller: true, vanlifer: true },
      { label: "Contact sellers + make offers", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "Create listings (sell gear)", scout: false, builder: true, traveller: false, vanlifer: true },
      { label: "Part-Out Wizard", scout: false, builder: true, traveller: false, vanlifer: true },
    ],
  },
  {
    category: "Vanlifer Exclusives",
    features: [
      { label: "Group trip sharing", scout: false, builder: false, traveller: false, vanlifer: true },
      { label: "AI trip analysis (post-trip debrief)", scout: false, builder: false, traveller: false, vanlifer: true },
      { label: "Vanlifer community badge", scout: false, builder: false, traveller: false, vanlifer: true },
    ],
  },
];

function CellVal({ val, color }: { val: boolean | string; color: string }) {
  if (val === false) return <i className="ri-subtract-line text-sm" style={{ color: "var(--color-ink-faint)" }} />;
  if (val === true) return <i className="ri-check-line text-sm" style={{ color }} />;
  if (val === "Soon") return <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "rgba(180,132,60,0.08)", color: "#b4843c", border: "1px solid rgba(180,132,60,0.15)" }}>Soon</span>;
  return <span className="text-[10px] font-semibold leading-tight" style={{ color: "var(--color-ink-muted)" }}>{val}</span>;
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PricingPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [billing, setBilling] = useState<Billing>("annual");
  const [promoCode, setPromoCode] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [highlightedTier, setHighlightedTier] = useState<string | null>(null);
  const currentTier = useCurrentTier();
  const region = useRegion();
  const cardsRef = useRef<HTMLDivElement>(null);
  const regionData = getRegionData(region.regionCode);
  const FAQ_ITEMS = buildFaqItems(regionData);
  const maxSavingsPct = Math.max(
    Math.round((1 - regionData.builderAnnual / regionData.builderMonthly) * 100),
    Math.round((1 - regionData.travellerAnnual / regionData.travellerMonthly) * 100),
    Math.round((1 - regionData.vanliferAnnual / regionData.vanliferMonthly) * 100)
  );
  const { trackScrollDepth, trackViewItemList, trackGenerateLead, trackSelectContent } = useAnalytics();

  // Scroll depth tracking
  useScrollDepth((depth) => trackScrollDepth(depth, "/pricing"), { enabled: true, debounceMs: 500 });

  // ── Pre-warm stripe-checkout edge function to eliminate cold-start delay ──
  useEffect(() => {
    const warmUp = async () => {
      try {
        const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
        const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
        // Fire a lightweight OPTIONS/HEAD-style ping — just enough to wake the function
        // We use a POST with a "ping" flag so the function can short-circuit immediately
        await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": supabaseAnonKey,
          },
          body: JSON.stringify({ ping: true }),
        });
      } catch {
        // Silent — pre-warm is best-effort, never block the page
      }
    };
    // Delay slightly so it doesn't compete with page render
    const timer = setTimeout(warmUp, 1500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // GA4: view_item_list
  useEffect(() => {
    trackViewItemList({
      item_list_name: "Pricing Plans",
      item_list_id: "pricing_page_plans",
      items: TIERS.map((t) => ({ item_id: t.id, item_name: `${t.name} Plan` })),
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle ?tier= query param
  useEffect(() => {
    const tier = searchParams.get("tier");
    if (!tier) return;
    const validTiers: TierId[] = ["scout", "builder", "traveller", "vanlifer", "fleet", "installer"];
    if (validTiers.includes(tier as TierId)) {
      setHighlightedTier(tier);
      setTimeout(() => {
        const el = document.getElementById(`plan-card-${tier}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 300);
      setTimeout(() => setHighlightedTier(null), 3000);
    }
  }, [searchParams]);

  // Fleet is not shown in the consumer grid — contact CTA only
  // const ALL_TIERS = TIERS;

  return (
    <PageShell
      seoTitle="Pricing Plans — Scout, Builder, Traveller, Vanlifer | DIY Off-Grid Advisor"
      seoDescription={`Scout is free to start. Builder and Traveller from ${regionData.symbol}${regionData.builderMonthly}/mo. Vanlifer from ${regionData.symbol}${regionData.vanliferMonthly}/mo — cheaper than buying both separately. Annual billing saves up to ${maxSavingsPct}%.`}
      seoKeywords="off-grid solar pricing, van life subscription, DIY solar planner cost"
      canonical="/pricing"
      contentPadding="py-0"
    >
      {/* ── Hero Header — warm brand palette ── */}
      <div className="border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-12 md:py-16 text-center">
          <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 mb-5" style={{ background: "rgba(45,106,79,0.08)", border: "1px solid rgba(45,106,79,0.2)" }}>
            <i className="ri-vip-crown-line text-sm" style={{ color: "#2d6a4f" }} />
            <span className="text-xs font-bold" style={{ color: "#2d6a4f" }}>Founding Member pricing — lock your rate forever</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold mb-4" style={{ color: "#1c2b1e" }}>
            Lock in your rate forever
          </h1>
          <p className="text-base md:text-lg max-w-xl mx-auto leading-relaxed" style={{ color: "#6b7c6e" }}>
            Founding Members get the best price we will ever offer — locked for life. Or start free and upgrade when you are ready.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-6">
        {/* ── Trust Strip ── */}
        <TrustStrip />

        {/* ── Current Plan Banner ── */}
        {user && currentTier && currentTier !== "scout" && (
          <div className="pt-6 pb-4">
            {(() => {
              // Fleet and Installer are not in the card grid TIERS — handle separately
              if (currentTier === "fleet") {
                return (
                  <div className="flex items-center gap-4 border rounded-xl px-5 py-4" style={{ borderColor: "#8b5cf630", background: "#8b5cf606" }}>
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#8b5cf612" }}>
                      <i className="ri-shield-star-line text-base" style={{ color: "#8b5cf6" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                        You&apos;re on the <span style={{ color: "#8b5cf6" }}>Fleet</span> plan
                        {profile?.display_name ? `, ${profile.display_name.split(" ")[0]}` : ""}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Multi-rig dashboard, team branding, and white-glove support</p>
                    </div>
                    <span
                      className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1 flex-shrink-0"
                      style={{ background: "rgba(139,92,246,0.10)", border: "1px solid rgba(139,92,246,0.25)", color: "#8b5cf6" }}
                    >
                      <i className="ri-checkbox-circle-fill text-[9px]" />
                      Active
                    </span>
                  </div>
                );
              }
              if (currentTier === "installer") {
                return (
                  <div className="flex items-center gap-4 border rounded-xl px-5 py-4" style={{ borderColor: "#1e6b7a30", background: "#1e6b7a06" }}>
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#1e6b7a12" }}>
                      <i className="ri-tools-line text-base" style={{ color: "#1e6b7a" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                        You&apos;re on the <span style={{ color: "#1e6b7a" }}>Installer</span> plan
                        {profile?.display_name ? `, ${profile.display_name.split(" ")[0]}` : ""}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Directory listing, client management, and professional toolkit</p>
                    </div>
                    <span
                      className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1 flex-shrink-0"
                      style={{ background: "rgba(30,107,122,0.10)", border: "1px solid rgba(30,107,122,0.25)", color: "#1e6b7a" }}
                    >
                      <i className="ri-checkbox-circle-fill text-[9px]" />
                      Active
                    </span>
                  </div>
                );
              }
              const t = TIERS.find((x) => x.id === currentTier);
              if (!t) return null;
              return (
                <div className="flex items-center gap-4 border rounded-xl px-5 py-4" style={{ borderColor: `${t.color}30`, background: `${t.color}06` }}>
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${t.color}12` }}>
                    <i className={`${t.icon} text-base`} style={{ color: t.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                      You&apos;re on the <span style={{ color: t.color }}>{t.name}</span> plan
                      {profile?.display_name ? `, ${profile.display_name.split(" ")[0]}` : ""}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{t.tagline}</p>
                  </div>
                  <span
                    className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1 flex-shrink-0"
                    style={{ background: "rgba(45,106,79,0.10)", border: "1px solid rgba(45,106,79,0.25)", color: "#2d6a4f" }}
                  >
                    <i className="ri-checkbox-circle-fill text-[9px]" />
                    Active
                  </span>
                </div>
              );
            })()}
          </div>
        )}

        {/* ── Founding Member Section (HERO — placed first) ── */}
        <FoundingMemberSection
          billing={billing}
          setBilling={setBilling}
          regionSymbol={regionData.symbol}
          regionCode={regionData.code}
          foundingBuilder={regionData.foundingBuilder}
          foundingVanlifer={regionData.foundingVanlifer}
          foundingBuilderPerMonth={regionData.foundingBuilderPerMonth}
          foundingVanliferPerMonth={regionData.foundingVanliferPerMonth}
          campsiteComparison={regionData.coffeeComparison}
          cableComparison={regionData.cableComparison}
          normalBuilderMonthly={regionData.builderMonthly}
          normalVanliferMonthly={regionData.vanliferMonthly}
          normalBuilderYearly={regionData.builderMonthly * 12}
          normalVanliferYearly={regionData.vanliferMonthly * 12}
          promoCode={promoCode}
        />

        {/* ── Standard Pricing Divider ── */}
        <div className="py-8 md:py-12 border-t" style={{ borderColor: "var(--color-border)" }}>
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 mb-4" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
              <i className="ri-calendar-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink-faint)" }}>Or pay month-to-month — no commitment</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Monthly pricing</h2>
            <p className="text-sm max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              Start free, upgrade when you need more. All the same features, just billed monthly instead of annually.
            </p>
          </div>
        </div>

        {/* ── Billing Toggle ── */}
        <div className="flex items-center justify-center py-6">
          <div
            className="inline-flex items-center gap-1 rounded-full p-1 border"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <button
              onClick={() => {
                trackSelectContent({ content_type: "billing_toggle", item_id: "monthly", item_name: "Monthly billing" });
                setBilling("monthly");
              }}
              className="px-5 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{
                background: billing === "monthly" ? "var(--color-ink)" : "transparent",
                color: billing === "monthly" ? "var(--color-card)" : "var(--color-ink-muted)",
              }}
            >
              Monthly
            </button>
            <button
              onClick={() => {
                trackSelectContent({ content_type: "billing_toggle", item_id: "annual", item_name: "Annual billing" });
                setBilling("annual");
              }}
              className="px-5 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2"
              style={{
                background: billing === "annual" ? "var(--color-ink)" : "transparent",
                color: billing === "annual" ? "var(--color-card)" : "var(--color-ink-muted)",
              }}
            >
              Annually
              <span
                className="text-[10px] font-black px-1.5 py-0.5 rounded-full"
                style={{ background: billing === "annual" ? "rgba(45,106,79,0.20)" : "rgba(45,106,79,0.10)", color: "#2d6a4f", border: "1px solid rgba(45,106,79,0.25)" }}
              >
                Save up to {maxSavingsPct}%
              </span>
            </button>
          </div>
        </div>

        {/* ── Promo Code Input ── */}
        <div className="flex items-center justify-center pb-4">
          <div className="flex items-center gap-2">
            <div className="relative">
              <i className="ri-ticket-line text-sm absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--color-ink-faint)" }} />
              <input
                type="text"
                value={promoCode}
                onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setPromoApplied(false); }}
                placeholder="Promo code (optional)"
                className="border rounded-xl pl-9 pr-4 py-2 text-sm outline-none w-56"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface-muted)" }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setPromoApplied(true); } }}
              />
            </div>
            <button
              onClick={() => setPromoApplied(true)}
              disabled={!promoCode.trim()}
              className="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap border transition-all"
              style={{
                borderColor: promoApplied ? "rgba(45,106,79,0.3)" : "var(--color-border)",
                background: promoApplied ? "rgba(45,106,79,0.08)" : "var(--color-surface)",
                color: promoApplied ? "#2d6a4f" : "var(--color-ink-muted)",
                opacity: !promoCode.trim() ? 0.5 : 1,
              }}
            >
              {promoApplied ? "Applied" : "Apply"}
            </button>
          </div>
        </div>
        {promoApplied && promoCode.trim() && (
          <div className="flex items-center justify-center gap-1.5 pb-3">
            <i className="ri-check-line text-sm" style={{ color: "#2d6a4f" }} />
            <span className="text-xs font-semibold" style={{ color: "#2d6a4f" }}>
              Code <span className="font-mono font-bold">{promoCode.trim()}</span> will be applied at checkout
            </span>
          </div>
        )}

        {/* ── Annual value callout ── */}
        {billing === "annual" && (
          <div className="flex items-center justify-center gap-2 pb-4">
            <i className="ri-cup-line text-sm" style={{ color: "#b4843c" }} />
            <span className="text-sm font-semibold" style={{ color: "#6b7c6e" }}>
              {regionData.coffeeComparison}
            </span>
          </div>
        )}

        {/* ── Plan Cards — all 5 tiers ── */}
        <div className="py-4" ref={cardsRef}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TIERS.map((tier) => (
              <div
                key={tier.id}
                id={`plan-card-${tier.id}`}
                className="transition-all duration-500"
                style={highlightedTier === tier.id ? { transform: "scale(1.02)" } : {}}
              >
                <PlanCard tier={tier} billing={billing} currentTier={currentTier} regionData={regionData} promoCode={promoCode} />
              </div>
            ))}
          </div>
        </div>

        {/* ── Fleet CTA — only contact option, not in grid ── */}
        <div className="py-4 flex justify-center">
          <button
            onClick={() => navigate("/support-hub")}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
          >
            <i className="ri-building-4-line text-sm" style={{ color: "#5a6e7a" }} />
            Running installs or a fleet?
            <span className="font-bold" style={{ color: "#5a6e7a" }}>Talk to us →</span>
          </button>
        </div>

        {/* ── Feature Comparison Matrix ── */}
        <div className="py-12 md:py-16">
          <div className="text-center mb-10">
            <h2 className="text-xl md:text-2xl font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Compare all features</h2>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Everything you get at each tier, side by side</p>
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block border rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            {/* Table Header */}
            <div className="grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr] border-b" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)" }}>
              <div className="px-6 py-4 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Features</div>
              {TIERS.map((t) => (
                <div key={t.id} className="px-3 py-4 text-xs font-black uppercase tracking-wider text-center" style={{ color: t.color }}>
                  {t.name}
                </div>
              ))}
            </div>

            {COMPARE_ROWS.map((section) => (
              <div key={section.category}>
                {/* Section Header */}
                <div className="px-6 py-2.5 border-b" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>{section.category}</span>
                </div>
                {/* Rows */}
                {section.features.map((row, i) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr] border-b last:border-0"
                    style={{ borderColor: "var(--color-border)", background: i % 2 === 0 ? "transparent" : "var(--color-surface-subtle)" }}
                  >
                    <div className="px-6 py-3 text-sm" style={{ color: "var(--color-ink-muted)" }}>{row.label}</div>
                    {(["scout", "builder", "traveller", "vanlifer"] as TierId[]).map((tid) => {
                      const tierCfg = TIERS.find((t) => t.id === tid)!;
                      return (
                        <div key={tid} className="px-3 py-3 flex items-center justify-center">
                          <CellVal val={row[tid]} color={tierCfg.color} />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Mobile Comparison */}
          <div className="lg:hidden flex flex-col gap-4">
            {TIERS.map((tier) => (
              <div key={tier.id} className="border rounded-2xl overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                <div className="px-5 py-3.5 border-b flex items-center gap-2.5" style={{ borderColor: "var(--color-border)", background: `${tier.color}06` }}>
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${tier.color}12` }}>
                    <i className={`${tier.icon} text-sm`} style={{ color: tier.color }} />
                  </div>
                  <span className="text-sm font-black uppercase tracking-wider" style={{ color: tier.color }}>{tier.name}</span>
                  {currentTier === tier.id && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-auto" style={{ background: "rgba(45,106,79,0.10)", color: "#2d6a4f", border: "1px solid rgba(45,106,79,0.20)" }}>Your Plan</span>
                  )}
                </div>
                <div className="px-5 py-4 flex flex-col gap-2">
                  {COMPARE_ROWS.flatMap((s) => s.features).map((row) => {
                    const val = row[tier.id as keyof typeof row] as boolean | string;
                    return (
                      <div key={row.label} className="flex items-center justify-between gap-3 py-1 border-b last:border-0" style={{ borderColor: "var(--color-surface-border)" }}>
                        <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{row.label}</span>
                        <CellVal val={val} color={tier.color} />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── FAQ ── */}
        <div className="py-12 md:py-16 border-t" style={{ borderColor: "var(--color-border)" }}>
          <div className="text-center mb-10">
            <h2 className="text-xl md:text-2xl font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Frequently Asked Questions</h2>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Everything you need to know about our plans</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-4xl mx-auto">
            {FAQ_ITEMS.map((item, i) => (
              <div key={i} className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-start justify-between px-5 py-4 text-left cursor-pointer gap-3"
                  style={{ background: openFaq === i ? "var(--color-surface-muted)" : "var(--color-card)" }}
                >
                  <span className="text-sm font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>{item.q}</span>
                  <i
                    className={`${openFaq === i ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-lg flex-shrink-0 mt-0.5`}
                    style={{ color: "var(--color-ink-faint)" }}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-4 border-t" style={{ borderColor: "var(--color-border)" }}>
                    <p className="text-sm leading-relaxed pt-3" style={{ color: "var(--color-ink-muted)" }}>{item.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ── Testimonials ── */}
        <div className="py-12 md:py-16 border-t" style={{ borderColor: "var(--color-border)" }}>
          <div className="text-center mb-10">
            <h2 className="text-xl md:text-2xl font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>What members say</h2>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Real people, real rigs, real results</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                quote: "Sized my entire 400Ah LiFePO4 system in under an hour. The cable checker alone saved me from a serious wiring mistake.",
                name: "Matt K.",
                location: "Perth, WA",
                rig: "Troopy Overland",
                icon: "ri-truck-line",
                color: "#2d6a4f",
              },
              {
                quote: "I was about to buy the wrong MPPT. The wizard caught it immediately. Worth every cent of the founding price.",
                name: "Sarah T.",
                location: "Oxford Canal, UK",
                rig: "Narrowboat Liveaboard",
                icon: "ri-ship-line",
                color: "#b4843c",
              },
              {
                quote: "Trip Mode told me I'd run out of power on day 3 of a 5-day trip. Adjusted my loads, made it the whole way. Game changer.",
                name: "Jake R.",
                location: "Bozeman, MT",
                rig: "Off-Grid Cabin",
                icon: "ri-home-3-line",
                color: "#b8953a",
              },
            ].map((t) => (
              <div key={t.name} className="rounded-2xl p-5 flex flex-col gap-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <div className="flex items-start gap-1">
                  {[0,1,2,3,4].map((i) => (
                    <i key={i} className="ri-star-fill text-sm" style={{ color: t.color }} />
                  ))}
                </div>
                <p className="text-sm leading-relaxed flex-1" style={{ color: "var(--color-ink)" }}>&ldquo;{t.quote}&rdquo;</p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                    <i className={`${t.icon} text-sm`} style={{ color: t.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{t.name}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{t.rig} &middot; {t.location}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Waitlist CTA ── */}
        <div className="py-12 md:py-16 border-t" style={{ borderColor: "var(--color-border)" }}>
          <div className="max-w-xl mx-auto text-center">
            <h2 className="text-xl md:text-2xl font-extrabold mb-3" style={{ color: "var(--color-ink)" }}>Not ready yet?</h2>
            <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>
              Not ready to subscribe? Join for product updates and new feature announcements. No spam, ever.
            </p>
            <form
              data-readdy-form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = new URLSearchParams(new FormData(form) as unknown as Record<string, string>);
                trackGenerateLead({ content_name: "pricing_waitlist", value: 0, currency: regionData.code });
                try {
                  await fetch(WAITLIST_FORM_URL, { method: "POST", body: data });
                  form.reset();
                  const btn = form.querySelector("button[type=submit]") as HTMLButtonElement | null;
                  if (btn) { btn.textContent = "You're on the list!"; btn.disabled = true; }
                } catch { /* ignore */ }
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                name="name"
                placeholder="Your name (optional)"
                className="flex-1 min-w-0 border rounded-xl px-4 py-2.5 text-sm outline-none"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface-muted)" }}
              />
              <input
                type="email"
                name="email"
                required
                placeholder="your@email.com"
                className="flex-1 min-w-0 border rounded-xl px-4 py-2.5 text-sm outline-none"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface-muted)" }}
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{ backgroundColor: "#2d6a4f" }}
              >
                <i className="ri-vip-crown-line text-sm" />
                Join Waitlist
              </button>
            </form>
            <p className="text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
              No spam. Occasional updates on new features and community events.
            </p>
          </div>
        </div>
      </div>
    </PageShell>
  );
}