import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface MemberDeal {
  id: string;
  partner_name: string;
  partner_logo_url: string | null;
  product_category: string | null;
  title: string;
  description: string | null;
  discount_percent: number | null;
  discount_amount: number | null;
  discount_currency: string;
  min_group_size: number;
  current_signups: number;
  max_signups: number | null;
  deal_code: string | null;
  code_expires_at: string | null;
  image_url: string | null;
  status: string;
  starts_at: string;
  ends_at: string | null;
}

const CATEGORY_META: Record<string, { icon: string; color: string }> = {
  "Charge Controllers": { icon: "ri-cpu-line", color: "var(--color-warning)" },
  "Solar Panels": { icon: "ri-sun-line", color: "#eab308" },
  Batteries: { icon: "ri-battery-2-charge-line", color: "var(--color-success)" },
  "DC-DC Chargers": { icon: "ri-battery-charge-line", color: "var(--color-warning)" },
  "Camping Gear": { icon: "ri-tent-line", color: "#0891b2" },
  "Power Stations": { icon: "ri-flashlight-line", color: "#a78bfa" },
  Inverters: { icon: "ri-plug-2-line", color: "var(--color-warning)" },
};

function daysUntil(date: string): number {
  return Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
}

function DealCard({ deal, isSignedUp, onSignup, signupLoading }: {
  deal: MemberDeal;
  isSignedUp: boolean;
  onSignup: () => void;
  signupLoading: string | null;
}) {
  const meta = deal.product_category ? CATEGORY_META[deal.product_category] : null;
  const percentFilled = deal.max_signups
    ? Math.min(100, Math.round((deal.current_signups / deal.max_signups) * 100))
    : deal.min_group_size > 1
      ? Math.min(100, Math.round((deal.current_signups / deal.min_group_size) * 100))
      : 0;
  const isFull = deal.status === "full" || (deal.max_signups != null && deal.current_signups >= deal.max_signups);
  const isExpired = deal.ends_at ? daysUntil(deal.ends_at) < 0 : false;

  return (
    <div className="rounded-2xl border overflow-hidden flex flex-col" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      {deal.image_url && (
        <div className="w-full h-40 overflow-hidden relative">
          <img src={deal.image_url} alt={deal.title} className="w-full h-full object-cover object-top" loading="lazy" />
          <div className="absolute top-3 left-3 flex gap-2">
            {meta && (
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1" style={{ background: "rgba(28,43,30,0.7)", color: "#fff" }}>
                <i className={`${meta.icon} text-[8px]`} />{deal.product_category}
              </span>
            )}
            {deal.discount_percent && (
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.85)", color: "#fff" }}>
                -{deal.discount_percent}%
              </span>
            )}
          </div>
        </div>
      )}
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#9aab9d" }}>{deal.partner_name}</p>
          <h3 className="text-sm font-bold leading-snug" style={{ color: "var(--color-ink)" }}>{deal.title}</h3>
        </div>
        {deal.description && (
          <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: "var(--color-ink-muted)" }}>{deal.description}</p>
        )}

        {/* Progress bar */}
        {deal.min_group_size > 1 && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px]" style={{ color: "#7a8a7c" }}>
              <span>{deal.current_signups} / {deal.min_group_size} to unlock</span>
              <span className="font-bold">{percentFilled}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${percentFilled}%`, background: percentFilled >= 100 ? "var(--color-success)" : "var(--color-warning)" }} />
            </div>
            {deal.max_signups && (
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>Max {deal.max_signups} buyers · {deal.max_signups - deal.current_signups} spots left</p>
            )}
          </div>
        )}

        {/* Instant deal info */}
        {deal.min_group_size === 1 && deal.discount_percent && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}>
            <i className="ri-price-tag-3-line text-sm" style={{ color: "var(--color-success)" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>{deal.discount_percent}% off — instant</p>
              <p className="text-[10px]" style={{ color: "#7a8a7c" }}>No minimum group size</p>
            </div>
          </div>
        )}

        {/* Expiry */}
        {deal.ends_at && !isExpired && (
          <p className="text-[10px] flex items-center gap-1" style={{ color: daysUntil(deal.ends_at) <= 3 ? "var(--color-danger)" : "#a0b0a4" }}>
            <i className="ri-time-line" />
            {daysUntil(deal.ends_at) === 0 ? "Ends today" : daysUntil(deal.ends_at) === 1 ? "Ends tomorrow" : `Ends in ${daysUntil(deal.ends_at)} days`}
          </p>
        )}

        {/* Action */}
        {isSignedUp ? (
          <div className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "var(--color-success)" }}>
            <i className="ri-check-line" />You&apos;re signed up
            {deal.deal_code && <span className="font-mono ml-1">· {deal.deal_code}</span>}
          </div>
        ) : isFull ? (
          <div className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold" style={{ background: "#f0ece4", color: "#a0b0a4" }}>
            <i className="ri-lock-line" />Group full
          </div>
        ) : isExpired ? (
          <div className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold" style={{ background: "#f0ece4", color: "#a0b0a4" }}>
            <i className="ri-time-line" />Expired
          </div>
        ) : (
          <button
            onClick={onSignup}
            disabled={signupLoading === deal.id}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            {signupLoading === deal.id ? (
              <><i className="ri-loader-4-line animate-spin" />Joining...</>
            ) : deal.min_group_size > 1 ? (
              <><i className="ri-group-line" />Join Group Buy</>
            ) : (
              <><i className="ri-price-tag-3-line" />Claim Deal</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function MemberDealsPage() {
  const { user } = useAuth();
  const [deals, setDeals] = useState<MemberDeal[]>([]);
  const [mySignups, setMySignups] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [signupLoading, setSignupLoading] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [showSuccess, setShowSuccess] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      // Load deals
      let q = supabase.from("member_deals").select("*").eq("is_public", true).eq("status", "active").order("current_signups", { ascending: false });
      if (filter !== "all") q = q.eq("product_category", filter);
      const { data: dealData } = await q;
      if (dealData) setDeals(dealData as MemberDeal[]);

      // Load my signups
      if (user) {
        const { data: signupData } = await supabase.from("deal_signups").select("deal_id").eq("user_id", user.id);
        if (signupData) setMySignups(new Set(signupData.map((s) => s.deal_id)));
      }
      setLoading(false);
    };
    load();
  }, [filter, user]);

  const handleSignup = async (dealId: string) => {
    if (!user) return;
    setSignupLoading(dealId);
    const { error } = await supabase.from("deal_signups").insert({ deal_id: dealId, user_id: user.id });
    if (!error) {
      setMySignups((prev) => new Set(prev).add(dealId));
      setDeals((prev) => prev.map((d) => d.id === dealId ? { ...d, current_signups: d.current_signups + 1 } : d));
      setShowSuccess(dealId);
      setTimeout(() => setShowSuccess(null), 3000);
    }
    setSignupLoading(null);
  };

  const categories = ["all", ...Array.from(new Set(deals.map((d) => d.product_category).filter(Boolean)))];

  return (
    <PageShell
      seoTitle="Member Deals & Group Buys — Exclusive Discounts for Off-Grid Builders"
      seoDescription="Join group buys and claim exclusive member discounts from Victron, Renogy, Battle Born, REDARC and more. Save up to 25% on off-grid gear."
      seoKeywords="off-grid group buy, solar deals, van life discounts, Victron discount, Renogy deal"
      canonical="/member-deals"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Member Deals" }]}
          title="Member Deals & Group Buys"
          subtitle="Exclusive discounts and group buys from the brands our community trusts. The more members who join, the bigger the discount."
          badge={{ label: "Community Perks", color: "var(--color-warning)", icon: "ri-price-tag-3-line" }}
        />
      }
    >
      <div className="max-w-5xl mx-auto">
        {/* Category filter */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
              style={filter === cat
                ? { background: "var(--color-warning)", color: "#fff" }
                : { background: "#fff", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
            >
              {cat === "all" ? "All Deals" : cat}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="py-4">
          {showSuccess && (
            <div className="rounded-xl p-4 mb-6 flex items-center gap-3" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <i className="ri-check-line text-lg" style={{ color: "var(--color-success)" }} />
              <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>You&apos;re in! Check your email for the discount code.</p>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <i className="ri-loader-4-line text-3xl animate-spin mb-3" style={{ color: "#a0b0a4" }} />
              <p className="text-sm" style={{ color: "#7a8a7c" }}>Loading deals...</p>
            </div>
          ) : deals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                <i className="ri-price-tag-3-line text-2xl" style={{ color: "#c0c8c2" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No active deals</p>
              <p className="text-xs mb-4 max-w-xs" style={{ color: "#9a9a8a" }}>Check back soon — we&apos;re always negotiating new group buys.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {deals.map((deal) => (
                <DealCard
                  key={deal.id}
                  deal={deal}
                  isSignedUp={mySignups.has(deal.id)}
                  onSignup={() => handleSignup(deal.id)}
                  signupLoading={signupLoading}
                />
              ))}
            </div>
          )}

          {/* Partner CTA */}
          <div className="mt-12 rounded-2xl p-8 text-center" style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.06), #fff)", border: "1px solid rgba(249,115,22,0.15)" }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.2)" }}>
              <i className="ri-team-line text-xl" style={{ color: "var(--color-warning)" }} />
            </div>
            <h3 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Want to offer a deal to our community?</h3>
            <p className="text-sm leading-relaxed mb-6 max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              We work with brands our members actually use. If you have a product the community trusts, let&apos;s talk.
            </p>
            <Link to="/support-hub" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)", color: "#fff" }}>
              <i className="ri-mail-send-line" />Partner with Us
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}