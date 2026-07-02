import { type MarketplaceListing, CATEGORY_LABELS, type ListingCategory } from "@/mocks/marketplace";

interface Props {
  listings: MarketplaceListing[];
  buyerSuburb: string;
}

export default function TrendingNearYou({ listings, buyerSuburb }: Props) {
  // Aggregate by category
  const categoryStats: Record<string, { count: number; avgPrice: number; listings: MarketplaceListing[] }> = {};
  listings.forEach((l) => {
    if (!categoryStats[l.category]) categoryStats[l.category] = { count: 0, avgPrice: 0, listings: [] };
    categoryStats[l.category].count++;
    categoryStats[l.category].listings.push(l);
  });
  Object.values(categoryStats).forEach((s) => {
    s.avgPrice = Math.round(s.listings.reduce((sum, l) => sum + l.price, 0) / s.listings.length);
  });

  const topCategories = Object.entries(categoryStats)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4);

  if (topCategories.length === 0) return null;

  return (
    <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a0b0a4" }}>
        Trending Near {buyerSuburb}
      </p>
      <div className="flex flex-col gap-2">
        {topCategories.map(([cat, stats]) => (
          <div key={cat} className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                {CATEGORY_LABELS[cat as ListingCategory]}
              </p>
              <p className="text-[9px]" style={{ color: "#9aab9d" }}>
                {stats.count} listing{stats.count !== 1 ? "s" : ""} · avg ${stats.avgPrice}
              </p>
            </div>
            <div className="flex-shrink-0">
              <div className="flex items-center gap-1">
                {[...Array(Math.min(stats.count, 5))].map((_, i) => (
                  <div key={i} className="w-1.5 h-4 rounded-full" style={{ background: "var(--color-learn)", opacity: 0.3 + (i / 5) * 0.7 }} />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
