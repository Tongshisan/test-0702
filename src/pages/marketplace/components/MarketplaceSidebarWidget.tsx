import { useNavigate } from "react-router-dom";
import {
  MOCK_LISTINGS,
  MOCK_BUYER_SUBURB,
  filterListingsByDistance,
  type MarketplaceListing,
} from "@/mocks/marketplace";

interface Props {
  buyerVoltage?: string;
  maxItems?: number;
}

export default function MarketplaceSidebarWidget({ buyerVoltage, maxItems = 3 }: Props) {
  const navigate = useNavigate();

  // Get compatible listings near the user
  const nearby = filterListingsByDistance(MOCK_LISTINGS, MOCK_BUYER_SUBURB, 50);

  // Sort by rig correlation score (compatibility) first, then distance
  const compatible = nearby
    .filter((l) => {
      if (!buyerVoltage) return true;
      return l.voltage.includes(buyerVoltage.replace("V", ""));
    })
    .sort((a, b) => b.rig_correlation_score - a.rig_correlation_score)
    .slice(0, maxItems);

  if (compatible.length === 0) return null;

  return (
    <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>
          Near You
        </p>
        <button
          onClick={() => navigate("/marketplace")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-build)" }}
        >
          See all <i className="ri-arrow-right-line" />
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {compatible.map((listing: MarketplaceListing & { _distance?: number }) => (
          <div
            key={listing.id}
            onClick={() => navigate("/marketplace")}
            className="flex items-start gap-3 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0">
              <img
                src={listing.photos[0]}
                alt={listing.title}
                className="w-full h-full object-cover object-top transition-transform group-hover:scale-105"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {listing.title}
              </p>
              <p className="text-[10px] font-black mt-0.5" style={{ color: "var(--color-build)" }}>
                ${listing.price}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                  {(listing as unknown as { _distance: number })._distance ?? 0}km away
                </span>
                {listing.from_verified_build && (
                  <span className="flex items-center gap-0.5 text-[8px] font-bold text-[var(--color-success)]">
                    <i className="ri-shield-check-line text-[7px]" />
                    Verified
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}