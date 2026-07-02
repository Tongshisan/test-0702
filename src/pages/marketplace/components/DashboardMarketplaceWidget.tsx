import { useNavigate } from "react-router-dom";
import {
  MOCK_LISTINGS,
  MOCK_BUYER_SUBURB,
  filterListingsByDistance,
} from "@/mocks/marketplace";

interface Props {
  buyerVoltage?: string;
}

export default function DashboardMarketplaceWidget({ buyerVoltage }: Props) {
  const navigate = useNavigate();

  const nearby = filterListingsByDistance(MOCK_LISTINGS, MOCK_BUYER_SUBURB, 50);
  const compatible = nearby
    .filter((l) => {
      if (!buyerVoltage) return true;
      return l.voltage.includes(buyerVoltage.replace("V", ""));
    })
    .slice(0, 1)[0];

  const totalNearby = nearby.length;

  if (totalNearby === 0) return null;

  return (
    <div
      onClick={() => navigate("/marketplace")}
      className="rounded-2xl border p-4 cursor-pointer transition-all hover:-translate-y-0.5"
      style={{ background: "#fff", borderColor: "#e0dbd0" }}
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--color-build-12)" }}>
          <i className="ri-shopping-bag-line text-sm" style={{ color: "var(--color-build)" }} />
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Marketplace</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>
            {totalNearby} item{totalNearby !== 1 ? "s" : ""} near you
          </p>
        </div>
      </div>

      {compatible && (
        <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
          <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
            <img
              src={compatible.photos[0]}
              alt={compatible.title}
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
              {compatible.title}
            </p>
            <p className="text-[10px] font-black mt-0.5" style={{ color: "var(--color-build)" }}>
              ${compatible.price}
            </p>
            <p className="text-[9px]" style={{ color: "#9aab9d" }}>
              {(compatible as unknown as { _distance: number })._distance ?? 0}km away · {compatible.handover_suburb}
            </p>
          </div>
          {compatible.from_verified_build && (
            <span className="flex items-center gap-0.5 text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] flex-shrink-0">
              <i className="ri-shield-check-line text-[7px]" />
              Verified
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between mt-3">
        <p className="text-[10px]" style={{ color: "#9aab9d" }}>
          {compatible ? "Compatible with your system" : "Browse all listings"}
        </p>
        <span className="text-[10px] font-bold flex items-center gap-1" style={{ color: "var(--color-build)" }}>
          Browse <i className="ri-arrow-right-line" />
        </span>
      </div>
    </div>
  );
}