import { type MarketplaceListing, CATEGORY_LABELS, CATEGORY_ICONS, type ListingCategory } from "@/mocks/marketplace";

interface Props {
  listings: MarketplaceListing[];
  buyerVoltage: string;
  onViewListing: (l: MarketplaceListing) => void;
}

// Simplified rig gap analysis — in production this would use the user's actual rig data
const RIG_GAPS: { category: ListingCategory; label: string; reason: string; priority: "high" | "medium" | "low" }[] = [
  { category: "monitoring", label: "Battery Monitor", reason: "You have no battery monitor — you can't see your state of charge accurately", priority: "high" },
  { category: "dc_dc_chargers", label: "DC-DC Charger", reason: "No alternator charging detected in your rig — you're missing a key charging source", priority: "high" },
  { category: "wiring", label: "Fuse & Wiring Kit", reason: "Your build log shows no fuse protection on your battery bank", priority: "medium" },
];

const PRIORITY_COLORS = {
  high: { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", label: "High priority" },
  medium: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", label: "Recommended" },
  low: { bg: "#f0fdf4", border: "#bbf7d0", text: "#16a34a", label: "Nice to have" },
};

export default function CompleteMySystemPanel({ listings, buyerVoltage, onViewListing }: Props) {
  return (
    <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-08)" }}>
          <i className="ri-puzzle-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Complete My System</p>
          <p className="text-[9px]" style={{ color: "#9aab9d" }}>Based on your {buyerVoltage} rig</p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {RIG_GAPS.map((gap) => {
          const colors = PRIORITY_COLORS[gap.priority];
          const matchingListings = listings.filter((l) => l.category === gap.category && l.status === "active");

          return (
            <div
              key={gap.category}
              className="rounded-xl border p-3"
              style={{ background: colors.bg, borderColor: colors.border }}
            >
              <div className="flex items-start gap-2 mb-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${colors.text}15` }}>
                  <i className={`${CATEGORY_ICONS[gap.category]} text-[10px]`} style={{ color: colors.text }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-[10px] font-bold" style={{ color: colors.text }}>{gap.label}</p>
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${colors.text}15`, color: colors.text }}>
                      {colors.label}
                    </span>
                  </div>
                  <p className="text-[9px] leading-relaxed" style={{ color: colors.text }}>{gap.reason}</p>
                </div>
              </div>

              {matchingListings.length > 0 ? (
                <div className="flex flex-col gap-1">
                  <p className="text-[9px] font-bold" style={{ color: colors.text }}>
                    {matchingListings.length} listing{matchingListings.length !== 1 ? "s" : ""} available:
                  </p>
                  {matchingListings.slice(0, 2).map((l) => (
                    <button
                      key={l.id}
                      onClick={() => onViewListing(l)}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[9px] font-semibold cursor-pointer text-left transition-all hover:opacity-80"
                      style={{ background: "#fff", border: `1px solid ${colors.border}`, color: "var(--color-ink)" }}
                    >
                      <span className="truncate">{l.title}</span>
                      <span className="font-bold flex-shrink-0 ml-2" style={{ color: colors.text }}>${l.price}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[9px]" style={{ color: colors.text }}>No listings nearby — set a saved search alert</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
