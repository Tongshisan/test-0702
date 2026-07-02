import { useState } from "react";
import {
  type MarketplaceListing,
  CONDITION_LABELS,
  CONDITION_COLORS,
  CATEGORY_LABELS,
} from "@/mocks/marketplace";

interface Props {
  listings: MarketplaceListing[];
  buyerVoltage?: string;
  onClose: () => void;
  onViewListing: (l: MarketplaceListing) => void;
}

export default function CompareListingsModal({ listings, buyerVoltage, onClose, onViewListing }: Props) {
  const [selected, setSelected] = useState<string[]>(listings.slice(0, 3).map((l) => l.id));

  const compareListings = listings.filter((l) => selected.includes(l.id));

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const rows: { label: string; key: keyof MarketplaceListing | "compatibility" | "distance" }[] = [
    { label: "Price", key: "price" },
    { label: "Condition", key: "condition" },
    { label: "Brand", key: "brand" },
    { label: "Model", key: "model" },
    { label: "Voltage", key: "voltage" },
    { label: "Wattage", key: "wattage" },
    { label: "Capacity", key: "capacity_ah" },
    { label: "Location", key: "handover_suburb" },
    { label: "Compatibility", key: "compatibility" },
    { label: "Seller pts", key: "seller_community_points" },
    { label: "Interested", key: "offer_count" },
    { label: "Origin", key: "origin_story" },
  ];

  const renderValue = (listing: MarketplaceListing, key: string) => {
    if (key === "price") return <span className="font-black" style={{ color: "var(--color-learn)" }}>${listing.price}</span>;
    if (key === "condition") return (
      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: `${CONDITION_COLORS[listing.condition]}12`, color: CONDITION_COLORS[listing.condition] }}>
        {CONDITION_LABELS[listing.condition]}
      </span>
    );
    if (key === "compatibility") {
      if (!buyerVoltage) return <span style={{ color: "#9aab9d" }}>—</span>;
      const compat = listing.voltage.includes(buyerVoltage.replace("V", ""));
      return compat
        ? <span className="text-[9px] font-bold text-[var(--color-success)]"><i className="ri-check-line mr-0.5" />Compatible</span>
        : <span className="text-[9px] font-bold text-[var(--color-warning)]"><i className="ri-alert-line mr-0.5" />Check voltage</span>;
    }
    if (key === "wattage") return listing.wattage ? `${listing.wattage}W` : "—";
    if (key === "capacity_ah") return listing.capacity_ah ? `${listing.capacity_ah}Ah` : "—";
    if (key === "seller_community_points") return `${listing.seller_community_points} pts`;
    if (key === "offer_count") return `${listing.offer_count} interested`;
    const val = listing[key as keyof MarketplaceListing];
    return val !== undefined && val !== null && val !== "" ? String(val) : "—";
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className="relative w-full max-w-4xl rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div>
            <h2 className="text-base font-black" style={{ color: "var(--color-ink)" }}>Compare Listings</h2>
            <p className="text-[10px]" style={{ color: "#9aab9d" }}>Select up to 3 listings to compare side-by-side</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Listing selector */}
        <div className="px-5 py-3 border-b overflow-x-auto" style={{ borderColor: "#f0ece4" }}>
          <div className="flex gap-2">
            {listings.map((l) => {
              const isSelected = selected.includes(l.id);
              return (
                <button
                  key={l.id}
                  onClick={() => toggleSelect(l.id)}
                  className="flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                  style={{
                    borderColor: isSelected ? "var(--color-learn)" : "#e0dbd0",
                    background: isSelected ? "var(--color-learn-08)" : "#fff",
                    color: isSelected ? "var(--color-learn)" : "var(--color-ink)",
                  }}
                >
                  <div
                    className="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0"
                    style={{ borderColor: isSelected ? "var(--color-learn)" : "#c8c0b0", background: isSelected ? "var(--color-learn)" : "#fff" }}
                  >
                    {isSelected && <i className="ri-check-line text-white text-[8px]" />}
                  </div>
                  <span className="truncate max-w-[120px]">{l.title}</span>
                  <span className="font-black flex-shrink-0">${l.price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Comparison table */}
        {compareListings.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #f0ece4" }}>
                  <th className="text-left px-5 py-3 text-[9px] font-black uppercase tracking-widest w-28" style={{ color: "#a0b0a4" }}>
                    Feature
                  </th>
                  {compareListings.map((l) => (
                    <th key={l.id} className="px-4 py-3 text-left min-w-[180px]">
                      <div className="flex flex-col gap-1">
                        <img src={l.photos[0]} alt={l.title} className="w-full h-20 object-cover object-top rounded-lg" loading="lazy" />
                        <p className="text-xs font-bold leading-snug" style={{ color: "var(--color-ink)" }}>{l.title}</p>
                        <button
                          onClick={() => { onViewListing(l); onClose(); }}
                          className="text-[9px] font-bold cursor-pointer whitespace-nowrap text-left"
                          style={{ color: "var(--color-learn)" }}
                        >
                          View listing →
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={row.key} style={{ background: i % 2 === 0 ? "#fff" : "#fafaf8", borderBottom: "1px solid #f0ece4" }}>
                    <td className="px-5 py-2.5 text-[10px] font-bold" style={{ color: "#9aab9d" }}>{row.label}</td>
                    {compareListings.map((l) => (
                      <td key={l.id} className="px-4 py-2.5 text-xs" style={{ color: "var(--color-ink)" }}>
                        {renderValue(l, row.key)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
