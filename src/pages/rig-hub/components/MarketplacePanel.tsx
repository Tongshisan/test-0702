/**
 * MarketplacePanel — Full Marketplace Integration for Rig Overview
 *
 * Shows: rig-specific listings matching missing components,
 * user's watchlist items, and trade offers. Links to full marketplace.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  ok: "#15803d",
  okBg: "rgba(21,128,61,0.06)",
};

interface Listing {
  id: string;
  title: string;
  price: number;
  currency: string;
  condition: string;
  category: string;
  brand: string | null;
  model: string | null;
  wattage: number | null;
  capacity_ah: number | null;
  voltage: string | null;
  handover_suburb: string | null;
  handover_state: string | null;
  photos: string[] | null;
  seller_reputation: number | null;
}

interface WatchlistItem {
  id: string;
  listing: Listing;
  notify_price_drop: boolean;
}

interface Props {
  systemId: string;
  missingCategories: string[];
}

export default function MarketplacePanel({ systemId, missingCategories }: Props) {
  const { user } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"matches" | "watchlist">("matches");

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    // Load matching listings
    if (missingCategories.length > 0) {
      const { data: listingData } = await supabase
        .from("marketplace_listings")
        .select("id, title, price, currency, condition, category, brand, model, wattage, capacity_ah, voltage, handover_suburb, handover_state, photos")
        .eq("status", "active")
        .in("category", missingCategories)
        .order("created_at", { ascending: false })
        .limit(4);

      if (listingData) {
        setListings(listingData.map((d) => ({
          id: d.id,
          title: d.title,
          price: d.price,
          currency: d.currency,
          condition: d.condition,
          category: d.category,
          brand: d.brand,
          model: d.model,
          wattage: d.wattage,
          capacity_ah: d.capacity_ah,
          voltage: d.voltage,
          handover_suburb: d.handover_suburb,
          handover_state: d.handover_state,
          photos: d.photos,
          seller_reputation: null,
        })));
      }
    }

    // Load watchlist
    const { data: watchData } = await supabase
      .from("marketplace_watchlist")
      .select("id, listing_id, notify_price_drop")
      .eq("user_id", user.id);

    if (watchData && watchData.length > 0) {
      const listingIds = watchData.map((w) => w.listing_id);
      const { data: wlListings } = await supabase
        .from("marketplace_listings")
        .select("id, title, price, currency, condition, category, brand, model, wattage, capacity_ah, voltage, handover_suburb, handover_state, photos")
        .in("id", listingIds)
        .eq("status", "active");

      if (wlListings) {
        const listingMap = new Map(wlListings.map((l) => [l.id, l]));
        setWatchlist(
          watchData
            .map((w) => {
              const l = listingMap.get(w.listing_id);
              if (!l) return null;
              return {
                id: w.id,
                notify_price_drop: w.notify_price_drop,
                listing: {
                  id: l.id,
                  title: l.title,
                  price: l.price,
                  currency: l.currency,
                  condition: l.condition,
                  category: l.category,
                  brand: l.brand,
                  model: l.model,
                  wattage: l.wattage,
                  capacity_ah: l.capacity_ah,
                  voltage: l.voltage,
                  handover_suburb: l.handover_suburb,
                  handover_state: l.handover_state,
                  photos: l.photos,
                  seller_reputation: null,
                },
              };
            })
            .filter(Boolean) as WatchlistItem[]
        );
      }
    }

    setLoading(false);
  }, [user, missingCategories]);

  useEffect(() => { loadData(); }, [loadData]);

  const categoryLabel = (cat: string) => {
    const map: Record<string, string> = {
      power_storage: "Battery",
      power_generation: "Solar Panel",
      solar_charging: "MPPT",
      power_conversion: "Inverter",
      dc_charging: "DC-DC",
      monitoring: "Monitor",
      power_distribution: "Distribution",
    };
    return map[cat] ?? cat;
  };

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-store-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Marketplace</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>{listings.length} matches · {watchlist.length} watched</p>
          </div>
        </div>
        <a href="/marketplace" className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
          Browse <i className="ri-arrow-right-line text-[9px]" />
        </a>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl mb-3" style={{ background: "color-mix(in srgb, #0000.03)" }}>
        {[
          { id: "matches" as const, label: `Matches (${listings.length})` },
          { id: "watchlist" as const, label: `Watchlist (${watchlist.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={activeTab === t.id ? { background: "#fff", color: P.aText, boxShadow: "0 1px 3px color-mix(in srgb, #0000.08)" } : { background: "transparent", color: P.inkMuted }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      )}

      {!loading && activeTab === "matches" && listings.length === 0 && (
        <div className="text-center py-3">
          <p className="text-[11px]" style={{ color: P.inkMuted }}>No listings match your missing components.</p>
        </div>
      )}

      {!loading && activeTab === "watchlist" && watchlist.length === 0 && (
        <div className="text-center py-3">
          <p className="text-[11px]" style={{ color: P.inkMuted }}>Your watchlist is empty.</p>
          <a href="/marketplace" className="text-[10px] font-bold cursor-pointer" style={{ color: P.aText }}>Browse marketplace</a>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {activeTab === "matches" && listings.map((listing) => (
          <a
            key={listing.id}
            href={`/marketplace/${listing.id}`}
            className="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all"
            style={{ background: P.bg, borderColor: P.border }}
          >
            <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center" style={{ background: P.aSoft }}>
              {listing.photos && listing.photos.length > 0 ? (
                <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <i className="ri-image-line text-sm" style={{ color: P.aText }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-[11px] font-bold" style={{ color: P.ink }}>{listing.title}</p>
                <span className="text-[8px] font-black px-1 py-0.5 rounded uppercase" style={{ background: P.aSoft, color: P.aText }}>
                  {listing.condition}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-[10px] font-bold" style={{ color: P.a }}>{listing.currency} {listing.price}</span>
                <span className="text-[9px]" style={{ color: P.inkMuted }}>{categoryLabel(listing.category)}</span>
                {listing.wattage && <span className="text-[9px]" style={{ color: P.inkFaint }}>{listing.wattage}W</span>}
                {listing.capacity_ah && <span className="text-[9px]" style={{ color: P.inkFaint }}>{listing.capacity_ah}Ah</span>}
                {listing.voltage && <span className="text-[9px]" style={{ color: P.inkFaint }}>{listing.voltage}</span>}
              </div>
              {(listing.handover_suburb || listing.handover_state) && (
                <p className="text-[9px] mt-0.5" style={{ color: P.inkFaint }}>
                  <i className="ri-map-pin-line text-[8px] mr-0.5" />
                  {[listing.handover_suburb, listing.handover_state].filter(Boolean).join(", ")}
                </p>
              )}
            </div>
          </a>
        ))}

        {activeTab === "watchlist" && watchlist.map((item) => (
          <a
            key={item.id}
            href={`/marketplace/${item.listing.id}`}
            className="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all"
            style={{ background: P.bg, borderColor: P.border }}
          >
            <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center" style={{ background: P.aSoft }}>
              {item.listing.photos && item.listing.photos.length > 0 ? (
                <img src={item.listing.photos[0]} alt={item.listing.title} className="w-full h-full object-cover" />
              ) : (
                <i className="ri-image-line text-sm" style={{ color: P.aText }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-[11px] font-bold" style={{ color: P.ink }}>{item.listing.title}</p>
                {item.notify_price_drop && (
                  <span className="text-[8px] font-black px-1 py-0.5 rounded" style={{ background: P.okBg, color: P.ok }}>
                    <i className="ri-notification-line text-[7px] mr-0.5" />Alert on
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-[10px] font-bold" style={{ color: P.a }}>{item.listing.currency} {item.listing.price}</span>
                <span className="text-[9px]" style={{ color: P.inkMuted }}>{item.listing.condition}</span>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}