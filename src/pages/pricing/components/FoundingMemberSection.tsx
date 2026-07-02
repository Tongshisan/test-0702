import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface SpotData {
  tier: string;
  total_spots: number;
  claimed_spots: number;
}

interface FoundingMemberSectionProps {
  billing: "monthly" | "annual";
  setBilling: (b: "monthly" | "annual") => void;
  regionSymbol: string;
  regionCode: string;
  foundingBuilder: number;
  foundingVanlifer: number;
  foundingBuilderPerMonth: string;
  foundingVanliferPerMonth: string;
  campsiteComparison: string;
  cableComparison: string;
  normalBuilderMonthly: number;
  normalVanliferMonthly: number;
  normalBuilderYearly: number;
  normalVanliferYearly: number;
  promoCode?: string;
}

const C_EARTH = "#2d6a4f";
const C_AMBER = "#b4843c";
const C_GOLD = "#b8953a";
const C_RED = "#dc5038";

function QualitativeSpotsMeter({ tier, color, total, claimed }: { tier: string; color: string; total: number; claimed: number }) {
  const pct = Math.round((claimed / total) * 100);

  let label: string;
  let urgencyColor: string;
  let subLabel: string | null = null;

  if (pct >= 90) {
    label = "Almost gone";
    urgencyColor = C_RED;
    subLabel = "Last few spots remaining";
  } else if (pct >= 75) {
    label = "Filling up fast";
    urgencyColor = C_AMBER;
    subLabel = "Do not wait on this";
  } else if (pct >= 50) {
    label = "Filling up";
    urgencyColor = C_AMBER;
  } else if (pct >= 25) {
    label = "Open — spots available";
    urgencyColor = color;
  } else {
    label = "Just opened";
    urgencyColor = color;
  }

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
          Founding {tier} availability
        </span>
        <span className="text-[11px] font-black" style={{ color: urgencyColor }}>
          {label}
        </span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #0000.08)" }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: urgencyColor }} />
      </div>
      {subLabel && (
        <p className="text-[10px] mt-1 font-semibold" style={{ color: urgencyColor }}>
          {subLabel}
        </p>
      )}
    </div>
  );
}

function FoundingBuilderCard({
  founding,
  spots,
  regionSymbol,
  cableComparison,
  promoCode,
}: {
  founding: { yearlyTotal: number; perMonth: number; normalMonthly: number; normalYearly: number };
  spots: SpotData | null;
  regionSymbol: string;
  cableComparison: string;
  promoCode?: string;
}) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const isAlreadyFoundingBuilder = profile?.is_founding_member && profile?.founding_tier === "builder";
  const isAlreadyBuilder = profile?.stripe_subscription_tier === "builder" || profile?.stripe_subscription_tier === "vanlifer" || profile?.stripe_subscription_tier === "fleet";

  const handleCheckout = () => {
    if (!user) { navigate("/signup?returnTo=/pricing"); return; }
    navigate(`/checkout-loading?tier=builder&billing=annual&promo=${promoCode ?? ""}&founding=true`);
  };

  const featureGroups = [
    {
      label: "Build & Design",
      color: C_EARTH,
      icon: "ri-hammer-line",
      items: [
        "Component wizard — all brands + real prices",
        "Wire diagram generator for your own build",
        "PDF export — full system documentation",
        "Build journal — unlimited entries",
        "Up to 5 systems + upgrade planner",
      ],
    },
    {
      label: "Marketplace & Community",
      color: C_AMBER,
      icon: "ri-shopping-bag-line",
      items: [
        "Marketplace — buy, sell & trade gear",
        "Community posting + reputation + leaderboard",
        "Publish & share your build",
      ],
    },
    {
      label: "AI & Support",
      color: C_EARTH,
      icon: "ri-robot-line",
      items: [
        "Watt AI — full access, memory, context",
        "Priority support — fast responses",
      ],
    },
  ];

  return (
    <div
      className="relative flex flex-col rounded-2xl overflow-hidden h-full"
      style={{
        border: isAlreadyFoundingBuilder ? "2px solid rgba(34,197,94,0.5)" : "2px solid rgba(45,106,79,0.35)",
        background: isAlreadyFoundingBuilder
          ? "linear-gradient(160deg, rgba(34,197,94,0.06) 0%, var(--color-surface) 45%)"
          : "linear-gradient(160deg, rgba(45,106,79,0.06) 0%, var(--color-surface) 45%)",
        padding: "28px",
      }}
      tabIndex={0}
      role="button"
      aria-label="Subscribe to Founding Builder plan"
      onKeyDown={(e) => { if (e.key === "Enter") handleCheckout(); }}
    >
      <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 50% 0%, rgba(45,106,79,0.12) 0%, transparent 55%)" }} />
      <div className="absolute top-4 right-4 z-10">
        {isAlreadyFoundingBuilder ? (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1" style={{ background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "var(--color-success)" }}>
            <i className="ri-checkbox-circle-fill text-[9px]" />
            Your Plan
          </span>
        ) : (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1" style={{ background: "rgba(184,149,58,0.12)", border: "1px solid rgba(184,149,58,0.3)", color: "#7a5a1f" }}>
            <i className="ri-vip-crown-fill text-[9px]" />
            Founding Member
          </span>
        )}
      </div>

      <div className="relative z-10 flex flex-col flex-1">
        <div className="flex items-center gap-3 mb-4 mt-14">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.15)", border: "1px solid rgba(45,106,79,0.3)" }}>
            <i className="ri-hammer-line text-2xl" style={{ color: C_EARTH }} />
          </div>
          <div>
            <div className="text-base font-black uppercase tracking-widest" style={{ color: C_EARTH }}>Founding Builder</div>
            <div className="text-[11px] italic" style={{ color: "var(--color-ink-faint)" }}>Planning or building your system</div>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-lg mb-5" style={{ background: "rgba(45,106,79,0.08)", border: "1px solid rgba(45,106,79,0.2)" }}>
          <i className="ri-information-line text-sm flex-shrink-0" style={{ color: C_EARTH }} />
          <span className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink-muted)" }}>
            All build tools + marketplace + AI — cheaper than one consult call
          </span>
        </div>

        <div className="rounded-xl p-5 mb-5" style={{ background: "rgba(45,106,79,0.05)", border: "1px solid rgba(45,106,79,0.12)" }}>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm line-through" style={{ color: "var(--color-ink-faint)" }}>{regionSymbol}{founding.normalMonthly}/mo normally</span>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(45,106,79,0.12)", border: "1px solid rgba(45,106,79,0.25)", color: C_EARTH }}>
              Save {regionSymbol}{founding.normalYearly - founding.yearlyTotal}/yr
            </span>
          </div>
          <div className="flex items-end gap-2 mb-2">
            <span className="text-5xl font-extrabold leading-none" style={{ color: "var(--color-ink)" }}>{regionSymbol}{founding.yearlyTotal}</span>
            <div className="mb-1">
              <div className="text-sm font-bold" style={{ color: C_EARTH }}>/ year</div>
              <div className="text-xs" style={{ color: "var(--color-ink-faint)" }}>({regionSymbol}{founding.perMonth.toFixed(2)}/mo)</div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full mb-3" style={{ background: "rgba(45,106,79,0.08)", border: "1px solid rgba(45,106,79,0.2)" }}>
            <i className="ri-flashlight-line text-xs" style={{ color: C_EARTH }} />
            <span className="text-xs font-black" style={{ color: C_EARTH }}>
              {regionSymbol}{(founding.yearlyTotal / 52).toFixed(2)}/week — less than a metre of cable
            </span>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
            <i className="ri-flashlight-line text-sm flex-shrink-0" style={{ color: C_EARTH }} />
            <span className="text-[11px] leading-snug font-medium" style={{ color: "var(--color-ink-muted)" }}>
              {cableComparison} — for a full year of expert guidance
            </span>
          </div>
          <p className="text-[10px] mt-2.5 font-semibold" style={{ color: C_EARTH }}>
            Locked forever — price never increases while you stay subscribed
          </p>
        </div>

        <div className="flex flex-col gap-3 mb-5 flex-1">
          {featureGroups.map((group) => (
            <div key={group.label}>
              <div className="flex items-center gap-1.5 mb-2">
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                  <i className={`${group.icon} text-xs`} style={{ color: group.color }} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: group.color }}>{group.label}</span>
              </div>
              <div className="flex flex-col gap-1.5 pl-1">
                {group.items.map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <i className="ri-check-line text-xs" style={{ color: group.color }} />
                    </div>
                    <span className="text-sm leading-snug" style={{ color: "var(--color-ink-muted)" }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {spots && <QualitativeSpotsMeter tier="Builder" color={C_EARTH} total={spots.total_spots} claimed={spots.claimed_spots} />}

        <div className="mt-4 flex flex-col gap-2">
          {isAlreadyFoundingBuilder ? (
            <div className="w-full py-3.5 rounded-xl text-sm font-black text-center whitespace-nowrap flex items-center justify-center gap-2" style={{ border: "1px solid rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}>
              <i className="ri-checkbox-circle-fill text-sm" />
              Your Founding Builder Plan
            </div>
          ) : isAlreadyBuilder ? (
            <div className="w-full py-3.5 rounded-xl text-sm font-black text-center whitespace-nowrap flex items-center justify-center gap-2" style={{ border: "1px solid rgba(45,106,79,0.3)", background: "rgba(45,106,79,0.08)", color: "#2d6a4f" }}>
              <i className="ri-checkbox-circle-fill text-sm" />
              Already on Builder+
            </div>
          ) : (
            <button onClick={() => handleCheckout()} className="w-full py-3.5 rounded-xl text-sm font-black text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 transition-all" style={{ backgroundColor: C_EARTH }}>
              <i className="ri-vip-crown-fill text-sm" />Claim Founding Builder — {regionSymbol}{founding.yearlyTotal}/yr
            </button>
          )}
          <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>Yearly billing · Cancel anytime · 14-day money-back guarantee</p>
        </div>
      </div>
    </div>
  );
}

function FoundingVanliferCard({
  founding,
  spots,
  regionSymbol,
  promoCode,
}: {
  founding: { yearlyTotal: number; perMonth: number; normalMonthly: number; normalYearly: number };
  spots: SpotData | null;
  regionSymbol: string;
  promoCode?: string;
}) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const isAlreadyFoundingVanlifer = profile?.is_founding_member && profile?.founding_tier === "vanlifer";
  const isAlreadyVanlifer = profile?.stripe_subscription_tier === "vanlifer" || profile?.stripe_subscription_tier === "fleet";

  const handleCheckout = () => {
    if (!user) { navigate("/signup?returnTo=/pricing"); return; }
    navigate(`/checkout-loading?tier=vanlifer&billing=annual&promo=${promoCode ?? ""}&founding=true`);
  };

  const featureGroups = [
    {
      label: "Build Tools",
      color: C_EARTH,
      icon: "ri-hammer-line",
      items: ["Component wizard — all brands + real prices", "Wire diagram generator", "PDF export + build journal", "Up to 5 systems + upgrade planner"],
    },
    {
      label: "Travel & Monitoring",
      color: C_AMBER,
      icon: "ri-road-map-line",
      items: [
        { text: "Live monitoring (Victron VRM + Renogy ONE)", comingSoon: true },
        { text: "Morning Briefing — daily AI energy summary", comingSoon: false },
        { text: "Full Trip Mode — unlimited trips", comingSoon: false },
        { text: "Campsite compatibility score + reports", comingSoon: false },
      ],
    },
    {
      label: "Vanlifer Exclusives",
      color: C_GOLD,
      icon: "ri-star-line",
      items: ["Marketplace — buy, sell & trade gear", "Group trip sharing", "AI trip analysis (post-trip debrief)", "Vanlifer badge + custom briefing schedule", "Unlimited everything"],
    },
  ];

  return (
    <div
      className="relative flex flex-col rounded-2xl overflow-hidden h-full"
      style={{
        border: isAlreadyFoundingVanlifer ? "2px solid rgba(34,197,94,0.5)" : "2px solid rgba(184,149,58,0.45)",
        background: isAlreadyFoundingVanlifer
          ? "linear-gradient(160deg, rgba(34,197,94,0.06) 0%, var(--color-surface) 45%)"
          : "linear-gradient(160deg, rgba(184,149,58,0.07) 0%, var(--color-surface) 45%)",
        padding: "28px",
      }}
      tabIndex={0}
      role="button"
      aria-label="Subscribe to Founding Vanlifer plan"
      onKeyDown={(e) => { if (e.key === "Enter") handleCheckout(); }}
    >
      <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 50% 0%, rgba(184,149,58,0.14) 0%, transparent 55%)" }} />

      <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 z-10">
        {isAlreadyFoundingVanlifer ? (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1" style={{ background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "var(--color-success)" }}>
            <i className="ri-checkbox-circle-fill text-[9px]" />
            Your Plan
          </span>
        ) : (
          <>
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1" style={{ background: "rgba(184,149,58,0.18)", border: "1px solid rgba(184,149,58,0.4)", color: "#7a5a1f" }}>
              <i className="ri-fire-fill text-[9px]" style={{ color: C_AMBER }} />
              Most Popular
            </span>
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap flex items-center gap-1" style={{ background: "rgba(184,149,58,0.12)", border: "1px solid rgba(184,149,58,0.3)", color: "#7a5a1f" }}>
              <i className="ri-vip-crown-fill text-[9px]" />
              Founding Member
            </span>
          </>
        )}
      </div>

      <div className="relative z-10 flex flex-col flex-1">
        <div className="flex items-center gap-3 mb-4 mt-14">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(184,149,58,0.15)", border: "1px solid rgba(184,149,58,0.3)" }}>
            <i className="ri-car-washing-line text-2xl" style={{ color: C_GOLD }} />
          </div>
          <div>
            <div className="text-base font-black uppercase tracking-widest" style={{ color: C_GOLD }}>Founding Vanlifer</div>
            <div className="text-[11px] italic" style={{ color: "var(--color-ink-faint)" }}>Full-time van life — everything, locked forever</div>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-lg mb-5" style={{ background: "rgba(184,149,58,0.08)", border: "1px solid rgba(184,149,58,0.2)" }}>
          <i className="ri-information-line text-sm flex-shrink-0" style={{ color: C_GOLD }} />
          <span className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink-muted)" }}>
            Builder + Traveller + Exclusives — cheaper than buying them separately
          </span>
        </div>

        <div className="rounded-xl p-5 mb-5" style={{ background: "rgba(184,149,58,0.06)", border: "1px solid rgba(184,149,58,0.18)" }}>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span className="text-sm line-through" style={{ color: "var(--color-ink-faint)" }}>{regionSymbol}{founding.normalMonthly}/mo normally</span>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(45,106,79,0.12)", border: "1px solid rgba(45,106,79,0.25)", color: C_EARTH }}>
              Save {regionSymbol}{founding.normalYearly - founding.yearlyTotal}/yr
            </span>
          </div>

          <div className="flex items-end gap-2 mb-2">
            <span className="text-5xl font-extrabold leading-none tracking-tight" style={{ color: "var(--color-ink)" }}>
              {regionSymbol}{founding.yearlyTotal}
            </span>
            <div className="mb-1">
              <div className="text-sm font-black" style={{ color: C_GOLD }}>/ year</div>
              <div className="text-xs font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                {regionSymbol}{founding.perMonth.toFixed(2)}/mo
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full mb-3" style={{ background: "rgba(184,149,58,0.12)", border: "1px solid rgba(184,149,58,0.25)" }}>
            <i className="ri-cup-line text-xs" style={{ color: C_GOLD }} />
            <span className="text-xs font-black" style={{ color: "#7a5a1f" }}>
              {regionSymbol}{(founding.yearlyTotal / 52).toFixed(2)}/week — less than a coffee
            </span>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
            <i className="ri-cup-line text-sm flex-shrink-0" style={{ color: C_GOLD }} />
            <span className="text-[11px] leading-snug font-medium" style={{ color: "var(--color-ink-muted)" }}>
              Less than one coffee a week — for a full year of everything
            </span>
          </div>

          <p className="text-[10px] mt-2.5 font-semibold" style={{ color: C_EARTH }}>
            Locked forever — price never increases while you stay subscribed
          </p>
        </div>

        <div className="flex flex-col gap-3 mb-5 flex-1">
          {featureGroups.map((group) => (
            <div key={group.label}>
              <div className="flex items-center gap-1.5 mb-2">
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                  <i className={`${group.icon} text-xs`} style={{ color: group.color }} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: group.color }}>{group.label}</span>
              </div>
              <div className="flex flex-col gap-1.5 pl-1">
                {group.items.map((item) => {
                  const isObj = typeof item === "object";
                  const text = isObj ? (item as { text: string }).text : (item as string);
                  const comingSoon = isObj ? (item as { comingSoon: boolean }).comingSoon : false;
                  return (
                    <div key={text} className="flex items-start gap-2">
                      <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                        {comingSoon ? (
                          <i className="ri-time-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                        ) : (
                          <i className="ri-check-line text-xs" style={{ color: group.color }} />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm leading-snug" style={{ color: comingSoon ? "var(--color-ink-faint)" : "var(--color-ink-muted)" }}>
                          {text}
                        </span>
                        {comingSoon && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap" style={{ background: "rgba(180,132,60,0.08)", color: "#b4843c", border: "1px solid rgba(180,132,60,0.15)" }}>
                            Coming Soon
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {spots && <QualitativeSpotsMeter tier="Vanlifer" color={C_GOLD} total={spots.total_spots} claimed={spots.claimed_spots} />}

        <div className="mt-4 flex flex-col gap-2">
          {isAlreadyFoundingVanlifer ? (
            <div className="w-full py-4 rounded-xl text-sm font-black text-center whitespace-nowrap flex items-center justify-center gap-2" style={{ border: "1px solid rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}>
              <i className="ri-checkbox-circle-fill text-sm" />
              Your Founding Vanlifer Plan
            </div>
          ) : isAlreadyVanlifer ? (
            <div className="w-full py-4 rounded-xl text-sm font-black text-center whitespace-nowrap flex items-center justify-center gap-2" style={{ border: "1px solid rgba(184,149,58,0.3)", background: "rgba(184,149,58,0.08)", color: "#b8953a" }}>
              <i className="ri-checkbox-circle-fill text-sm" />
              Already on Vanlifer+
            </div>
          ) : (
            <button
              onClick={() => handleCheckout()}
              className="w-full py-4 rounded-xl text-sm font-black text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 transition-all"
              style={{ background: "linear-gradient(135deg, #b8953a, #c9a84a)" }}
            >
              <i className="ri-vip-crown-fill text-sm" />Claim Founding Vanlifer — {regionSymbol}{founding.yearlyTotal}/yr
            </button>
          )}
          <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
            Yearly billing · Cancel anytime · 14-day money-back guarantee
          </p>
        </div>
      </div>
    </div>
  );
}

export default function FoundingMemberSection({
  regionSymbol,
  regionCode,
  foundingBuilder,
  foundingVanlifer,
  foundingBuilderPerMonth,
  foundingVanliferPerMonth,
  campsiteComparison,
  cableComparison,
  normalBuilderMonthly,
  normalVanliferMonthly,
  normalBuilderYearly,
  normalVanliferYearly,
  promoCode,
}: FoundingMemberSectionProps) {
  const FOUNDING = {
    builder: { yearlyTotal: foundingBuilder, perMonth: parseFloat(foundingBuilderPerMonth), normalMonthly: normalBuilderMonthly, normalYearly: normalBuilderYearly },
    vanlifer: { yearlyTotal: foundingVanlifer, perMonth: parseFloat(foundingVanliferPerMonth), normalMonthly: normalVanliferMonthly, normalYearly: normalVanliferYearly },
  };
  const [spots, setSpots] = useState<Record<string, SpotData>>();
  const [spotsLoading, setSpotsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await supabase
          .from("founding_member_spots")
          .select("tier, total_spots, claimed_spots");
        if (data) {
          const map: Record<string, SpotData> = {};
          data.forEach((row) => { map[row.tier] = row; });
          setSpots(map);
        }
      } finally {
        setSpotsLoading(false);
      }
    };
    load();
  }, []);

  const builderSpots = spots?.builder ?? null;
  const vanliferSpots = spots?.vanlifer ?? null;

  const getStatusLabel = (spotData: SpotData | null): { label: string; color: string } => {
    if (!spotData) return { label: spotsLoading ? "Checking availability..." : "Spots available", color: C_EARTH };
    const pct = (spotData.claimed_spots / spotData.total_spots) * 100;
    if (pct >= 90) return { label: "Almost gone", color: C_RED };
    if (pct >= 75) return { label: "Filling up fast", color: C_AMBER };
    if (pct >= 50) return { label: "Filling up", color: C_AMBER };
    if (pct >= 25) return { label: "Open — spots available", color: C_EARTH };
    return { label: "Just opened", color: C_EARTH };
  };

  const builderStatus = getStatusLabel(builderSpots);
  const vanliferStatus = getStatusLabel(vanliferSpots);

  return (
    <div id="founding-member" className="py-12 md:py-16">
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 rounded-full px-5 py-2 mb-5" style={{ background: "rgba(184,149,58,0.1)", border: "1px solid rgba(184,149,58,0.3)" }}>
          <i className="ri-vip-crown-fill text-sm" style={{ color: C_GOLD }} />
          <span className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--color-ink-muted)" }}>
            Founding Member Offer — Limited Spots
          </span>
        </div>

        <h2 className="text-3xl md:text-4xl font-extrabold mb-4 leading-tight" style={{ color: "var(--color-ink)" }}>
          Get in early.<br />
          <span style={{ color: C_GOLD }}>Lock your price forever.</span>
        </h2>

        <p className="text-base max-w-2xl mx-auto leading-relaxed mb-6" style={{ color: "var(--color-ink-muted)" }}>
          We&apos;re building something genuinely useful for the van life community — and we want the people who believe in it early to benefit most.
          Founding Members pay once a year at a rate that&apos;s locked in for life. As we grow and raise prices, you never pay more.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 mb-2">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: builderStatus.color }} />
            <span className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              Founding Builder: {builderStatus.label}
            </span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 rounded-full" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: vanliferStatus.color }} />
            <span className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              Founding Vanlifer: {vanliferStatus.label}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto mb-10 items-stretch">
        <FoundingBuilderCard
          founding={FOUNDING.builder}
          spots={builderSpots}
          regionSymbol={regionSymbol}
          cableComparison={cableComparison}
          promoCode={promoCode}
        />
        <FoundingVanliferCard
          founding={FOUNDING.vanlifer}
          spots={vanliferSpots}
          regionSymbol={regionSymbol}
          promoCode={promoCode}
        />
      </div>

      <div className="max-w-4xl mx-auto rounded-2xl p-6 md:p-8" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
        <h3 className="text-base font-black mb-5 text-center" style={{ color: "var(--color-ink)" }}>
          What &quot;Founding Member&quot; actually means
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[
            {
              icon: "ri-lock-2-line",
              color: C_EARTH,
              title: "Price locked forever",
              desc: "We will raise prices as the product grows. Your founding rate never changes — ever — as long as you stay subscribed.",
            },
            {
              icon: "ri-vip-crown-fill",
              color: C_GOLD,
              title: "Founding Member badge",
              desc: "A permanent badge on your profile and in the community. You were here first — that means something.",
            },
            {
              icon: "ri-megaphone-line",
              color: C_AMBER,
              title: "Shape the product",
              desc: "Founding Members get direct input on the roadmap. Your feedback gets prioritised. You help build what this becomes.",
            },
          ].map((item) => (
            <div key={item.title} className="flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${item.color}12`, border: `1px solid ${item.color}20` }}>
                <i className={`${item.icon} text-xl`} style={{ color: item.color }} />
              </div>
              <div>
                <div className="text-sm font-black mb-1" style={{ color: "var(--color-ink)" }}>{item.title}</div>
                <div className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}