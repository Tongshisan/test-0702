import { useState } from "react";
import {
  type MarketplaceListing,
  CATEGORY_LABELS,
  CATEGORY_ICONS,
  CONDITION_LABELS,
  CONDITION_COLORS,
} from "@/mocks/marketplace";

interface Props {
  listing: MarketplaceListing & { _distance?: number };
  buyerVoltage?: string;
  onClick: () => void;
}

export default function ListingCard({ listing, buyerVoltage, onClick }: Props) {
  const [imgError, setImgError] = useState(false);
  const distance = listing._distance ?? 0;
  const isSameSuburb = distance < 5;

  // Rig correlation badge
  const isCompatible =
    buyerVoltage &&
    listing.voltage.includes(buyerVoltage.replace("V", ""));

  return (
    <div
      onClick={onClick}
      className="rounded-2xl border overflow-hidden cursor-pointer group transition-all hover:-translate-y-0.5"
      style={{ background: "#fff", borderColor: "#e0dbd0" }}
    >
      {/* Image */}
      <div className="relative h-44 overflow-hidden">
        {!imgError ? (
          <img
            src={listing.photos[0]}
            alt={listing.title}
            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ background: "#f0ece4" }}>
            <i className="ri-image-line text-3xl" style={{ color: "#c8c0b0" }} />
          </div>
        )}

        {/* Badges overlay */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {listing.from_verified_build && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-white/95 text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
              <i className="ri-shield-check-line text-[8px]" />
              Verified Build
            </span>
          )}
          {listing.featured && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-white/95 text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
              <i className="ri-star-line text-[8px]" />
              Featured
            </span>
          )}
        </div>

        {/* Price badge — hidden per directive */}
        {/*
        <div className="absolute bottom-3 right-3">
          <span className="px-3 py-1.5 rounded-xl text-sm font-black bg-white/95 text-stone-800 border border-stone-200">
            ${listing.price}
          </span>
        </div>
        */}

        {/* Distance badge */}
        <div className="absolute bottom-3 left-3">
          <span
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold bg-white/95 border"
            style={{
              borderColor: isSameSuburb ? "#22c55e" : "#e0dbd0",
              color: isSameSuburb ? "#16a34a" : "#6b7c6e",
            }}
          >
            <i className="ri-map-pin-line text-[8px]" />
            {isSameSuburb ? "Same suburb" : `${distance}km away`}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {/* Category + condition */}
        <div className="flex items-center gap-2 mb-2">
          <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-learn-08)", color: "var(--color-learn)" }}>
            <i className={`${CATEGORY_ICONS[listing.category]} text-[8px]`} />
            {CATEGORY_LABELS[listing.category]}
          </span>
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
            style={{
              background: `${CONDITION_COLORS[listing.condition]}12`,
              color: CONDITION_COLORS[listing.condition],
            }}
          >
            {CONDITION_LABELS[listing.condition]}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-sm font-bold leading-snug mb-1.5 line-clamp-2" style={{ color: "var(--color-ink)" }}>
          {listing.title}
        </h3>

        {/* Specs line */}
        <p className="text-[10px] mb-2.5" style={{ color: "#9aab9d" }}>
          {listing.brand} {listing.model}
          {listing.voltage && (
            <span className="mx-1">·</span>
          )}
          {listing.voltage}
          {listing.wattage && (
            <>
              <span className="mx-1">·</span>
              {listing.wattage}W
            </>
          )}
          {listing.capacity_ah && (
            <>
              <span className="mx-1">·</span>
              {listing.capacity_ah}Ah
            </>
          )}
        </p>

        {/* Compatibility badge */}
        {isCompatible !== undefined && (
          <div className="mb-2.5">
            {isCompatible ? (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                <i className="ri-check-line text-[8px]" />
                Compatible with your {buyerVoltage} system
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                <i className="ri-alert-line text-[8px]" />
                Different voltage — check before buying
              </span>
            )}
          </div>
        )}

        {/* Seller row */}
        <div className="flex items-center gap-2 pt-2.5 border-t" style={{ borderColor: "#f0ece4" }}>
          <img
            src={listing.seller_avatar}
            alt={listing.seller_name}
            className="w-6 h-6 rounded-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "";
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>
              {listing.seller_name}
            </p>
            <p className="text-[9px]" style={{ color: "#9aab9d" }}>
              {listing.seller_community_points} pts · {listing.seller_rig_count} rig{listing.seller_rig_count !== 1 ? "s" : ""}
            </p>
          </div>
          {/* Interest count */}
          {listing.offer_count > 0 && (
            <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg bg-stone-100 text-stone-600">
              <i className="ri-heart-3-line text-[8px]" />
              {listing.offer_count} interested
            </span>
          )}
        </div>
      </div>
    </div>
  );
}