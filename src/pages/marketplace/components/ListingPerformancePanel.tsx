import { type MarketplaceListing } from "@/mocks/marketplace";

interface Props {
  listing: MarketplaceListing;
}

export default function ListingPerformancePanel({ listing }: Props) {
  const daysListed = Math.floor(
    (Date.now() - new Date(listing.created_at).getTime()) / 86400000
  );
  const daysLeft = Math.max(
    0,
    Math.floor((new Date(listing.expires_at).getTime() - Date.now()) / 86400000)
  );
  const interestRate = listing.view_count > 0
    ? Math.round((listing.offer_count / listing.view_count) * 100)
    : 0;

  // Price vs market suggestion (mock)
  const marketAvg = Math.round(listing.price * 1.12);
  const pricePosition = listing.price < marketAvg ? "below" : listing.price > marketAvg ? "above" : "at";

  const nudge = (() => {
    if (listing.view_count > 30 && listing.offer_count === 0) {
      return { type: "warning", text: `${listing.view_count} views but no interest — consider dropping price by 10%` };
    }
    if (listing.offer_count >= 3) {
      return { type: "success", text: "High interest! You may be able to hold your price." };
    }
    if (daysLeft <= 5) {
      return { type: "warning", text: `Expires in ${daysLeft} day${daysLeft !== 1 ? "s" : ""} — renew to keep it visible` };
    }
    return null;
  })();

  return (
    <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a0b0a4" }}>
        Listing Performance
      </p>

      <div className="grid grid-cols-2 gap-2 mb-3">
        {[
          { label: "Views", value: listing.view_count, icon: "ri-eye-line", color: "var(--color-learn)" },
          { label: "Interested", value: listing.offer_count, icon: "ri-heart-3-line", color: "#f43f5e" },
          { label: "Questions", value: listing.question_count, icon: "ri-question-answer-line", color: "#f59e0b" },
          { label: "Interest rate", value: `${interestRate}%`, icon: "ri-percent-line", color: "#22c55e" },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1" }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${stat.color}15` }}>
              <i className={`${stat.icon} text-[10px]`} style={{ color: stat.color }} />
            </div>
            <div>
              <p className="text-sm font-black leading-none" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
              <p className="text-[9px]" style={{ color: "#9aab9d" }}>{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Price vs market */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3" style={{ background: "#f8f6f1" }}>
        <i className="ri-price-tag-3-line text-xs" style={{ color: "#9aab9d" }} />
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          Your price is <strong>${listing.price}</strong> — {pricePosition} market avg of <strong>${marketAvg}</strong>
        </p>
      </div>

      {/* Days info */}
      <div className="flex items-center justify-between text-[9px] mb-3" style={{ color: "#9aab9d" }}>
        <span>Listed {daysListed} day{daysListed !== 1 ? "s" : ""} ago</span>
        <span className={daysLeft <= 5 ? "text-[var(--color-warning)] font-bold" : ""}>{daysLeft} day{daysLeft !== 1 ? "s" : ""} left</span>
      </div>

      {/* Nudge */}
      {nudge && (
        <div
          className="flex items-start gap-2 px-3 py-2.5 rounded-xl"
          style={{
            background: nudge.type === "warning" ? "#fffbeb" : "#f0fdf4",
            border: `1px solid ${nudge.type === "warning" ? "#fde68a" : "#bbf7d0"}`,
          }}
        >
          <i
            className={nudge.type === "warning" ? "ri-lightbulb-line text-[var(--color-warning)] text-xs mt-0.5" : "ri-checkbox-circle-line text-[var(--color-success)] text-xs mt-0.5"}
          />
          <p className="text-[10px] leading-relaxed" style={{ color: nudge.type === "warning" ? "#92400e" : "#166534" }}>
            {nudge.text}
          </p>
        </div>
      )}
    </div>
  );
}
