import { useState } from "react";
import {
  type MarketplaceListing,
  CONDITION_LABELS,
  CONDITION_COLORS,
  CATEGORY_LABELS,
} from "@/mocks/marketplace";
import ListingPerformancePanel from "@/pages/marketplace/components/ListingPerformancePanel";

import GuestPrompt from "@/components/feature/GuestPrompt";

interface Props {
  listings: MarketplaceListing[];
  onView: (l: MarketplaceListing) => void;
  onMarkSold: (id: string) => void;
  onRenew: (id: string) => void;
  onDelete: (id: string) => void;
  isGuest?: boolean;
}

type FilterStatus = "all" | "active" | "sold" | "expired";

export default function MyListingsTab({ listings, onView, onMarkSold, onRenew, onDelete, isGuest }: Props) {
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [expandedPerf, setExpandedPerf] = useState<string | null>(null);

  const filtered = listings.filter((l) => {
    if (filter === "all") return true;
    return l.status === filter;
  });

  const counts = {
    all: listings.length,
    active: listings.filter((l) => l.status === "active").length,
    sold: listings.filter((l) => l.status === "sold").length,
    expired: listings.filter((l) => l.status === "expired").length,
  };

  const filters: { id: FilterStatus; label: string }[] = [
    { id: "all", label: `All (${counts.all})` },
    { id: "active", label: `Active (${counts.active})` },
    { id: "sold", label: `Sold (${counts.sold})` },
    { id: "expired", label: `Expired (${counts.expired})` },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Filter tabs */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {filters.map((f) => {
          const isActive = filter === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className="px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{
                background: isActive ? "var(--color-learn-12)" : "transparent",
                color: isActive ? "var(--color-learn)" : "#6b7c6e",
                border: isActive ? "1px solid var(--color-learn-30)" : "1px solid transparent",
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4">
          {isGuest ? (
            <GuestPrompt
              action="list your gear for sale"
              benefit="Sell panels, batteries, inverters, and more — no platform fees, local pickup preferred."
              context="card"
              color="var(--color-build)"
              icon="ri-shopping-bag-line"
            />
          ) : (
            <>
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "#f0ece4" }}>
                <i className="ri-shopping-bag-line text-2xl" style={{ color: "#a0b0a4" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>
                No {filter === "all" ? "" : filter} listings
              </p>
              <p className="text-xs text-center max-w-xs" style={{ color: "#9aab9d" }}>
                {filter === "all"
                  ? "You haven't listed anything yet. Click 'List an Item' to get started."
                  : `No listings with "${filter}" status.`}
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((listing) => (
            <div
              key={listing.id}
              className="flex items-start gap-4 p-4 rounded-2xl border transition-all"
              style={{ background: "#fff", borderColor: "#e0dbd0" }}
            >
              {/* Thumbnail */}
              <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0">
                <img
                  src={listing.photos[0]}
                  alt={listing.title}
                  className="w-full h-full object-cover object-top"
                />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>
                    {listing.title}
                  </h3>
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0"
                    style={{
                      background: `${CONDITION_COLORS[listing.condition]}12`,
                      color: CONDITION_COLORS[listing.condition],
                    }}
                  >
                    {CONDITION_LABELS[listing.condition]}
                  </span>
                </div>
                <p className="text-xs font-black mb-1" style={{ color: "var(--color-learn)" }}>
                  ${listing.price}
                </p>
                <p className="text-[10px] mb-1" style={{ color: "#9aab9d" }}>
                  {CATEGORY_LABELS[listing.category]} · {listing.handover_suburb}, {listing.handover_state}
                </p>
                <div className="flex items-center gap-3 text-[9px]" style={{ color: "#9aab9d" }}>
                  <span><i className="ri-eye-line mr-0.5" />{listing.view_count} views</span>
                  <span><i className="ri-heart-3-line mr-0.5" />{listing.offer_count} interested</span>
                  <span><i className="ri-question-answer-line mr-0.5" />{listing.question_count} questions</span>
                </div>
                {listing.status === "active" && (
                  <p className="text-[9px] mt-1" style={{ color: "#a0b0a4" }}>
                    Expires {new Date(listing.expires_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-1.5 flex-shrink-0">
                {listing.status === "active" && (
                  <>
                    <button
                      onClick={() => onMarkSold(listing.id)}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white transition-all cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-learn)" }}
                    >
                      Mark Sold
                    </button>
                    <button
                      onClick={() => onView(listing)}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                      style={{ borderColor: "#e0dbd0", color: "var(--color-ink)", background: "#fff" }}
                    >
                      View
                    </button>
                    <button
                      onClick={() => setExpandedPerf(expandedPerf === listing.id ? null : listing.id)}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                      style={{ borderColor: "#e0dbd0", color: "var(--color-learn)", background: "var(--color-learn-08)" }}
                    >
                      <i className="ri-bar-chart-2-line mr-1" />
                      Stats
                    </button>
                  </>
                )}
                {listing.status === "sold" && (
                  <span className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] whitespace-nowrap">
                    Sold
                  </span>
                )}
                {listing.status === "expired" && (
                  <>
                    <button
                      onClick={() => onRenew(listing.id)}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white transition-all cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-learn)" }}
                    >
                      Renew
                    </button>
                    <button
                      onClick={() => onDelete(listing.id)}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                      style={{ borderColor: "#e0dbd0", color: "#ef4444", background: "#fff" }}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}