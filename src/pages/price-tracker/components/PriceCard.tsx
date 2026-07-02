import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { ComponentPrice } from "@/pages/price-tracker/page";
import PriceSparkline from "@/pages/price-tracker/components/PriceSparkline";

interface Props {
  price: ComponentPrice;
  onConfirmed: () => void;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days}d ago`;
  if (days < 60) return "~1 month ago";
  return `${Math.floor(days / 30)} months ago`;
}

function isStale(dateStr: string): boolean {
  return Date.now() - new Date(dateStr).getTime() > 30 * 86400000;
}

const CATEGORY_COLORS: Record<string, string> = {
  "Battery": "#f97316",
  "Solar Panel": "#eab308",
  "MPPT Controller": "#22c55e",
  "Inverter": "#38bdf8",
  "DC-DC Charger": "#a78bfa",
  "Wiring & Fuses": "#f43f5e",
  "Monitoring": "#06b6d4",
  "Other": "#6b7280",
};

export default function PriceCard({ price, onConfirmed }: Props) {
  const { user } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const stale = isStale(price.submitted_at);
  const color = CATEGORY_COLORS[price.category] ?? "#6b7280";

  const handleConfirm = async () => {
    if (!user || price.id.startsWith("s")) { setConfirmed(true); return; }
    setConfirming(true);
    await supabase.from("price_confirmations").insert({ price_id: price.id, user_id: user.id });
    await supabase.from("component_prices").update({ confirmation_count: price.confirmation_count + 1 }).eq("id", price.id);
    setConfirming(false);
    setConfirmed(true);
    onConfirmed();
  };

  return (
    <div className={`bg-white border rounded-2xl p-5 flex flex-col gap-3 transition-all ${stale ? "border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]" : "border-[#e0dbd0]"}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ color, backgroundColor: `${color}15`, borderColor: `${color}30` }}>
              {price.category}
            </span>
            {price.is_verified && (
              <span className="flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] whitespace-nowrap">
                <i className="ri-shield-check-fill text-[9px]" />VERIFIED
              </span>
            )}
            {stale && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] whitespace-nowrap">
                May be outdated
              </span>
            )}
          </div>
          <h3 className="text-sm font-bold text-[#1c2b1e] leading-snug">{price.product_name}</h3>
          {price.brand && <p className="text-[11px] text-[#6b7c6e] mt-0.5">{price.brand}</p>}
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-2xl font-black text-[#1c2b1e]">${price.price_aud.toLocaleString()}</p>
          <p className="text-[10px] text-[#a0a89e]">AUD</p>
        </div>
      </div>

      {/* Retailer + location */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs text-[#4a5c4e]">
          <i className="ri-store-2-line text-[10px]" />
          <span className="font-medium">{price.retailer}</span>
        </div>
        {(price.city || price.state_region) && (
          <div className="flex items-center gap-1 text-xs text-[#a0a89e]">
            <i className="ri-map-pin-line text-[10px]" />
            {[price.city, price.state_region].filter(Boolean).join(", ")}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-[#e8e2d8]">
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-[#a0a89e]">{timeAgo(price.submitted_at)}</span>
          <div className="flex items-center gap-1 text-[10px] text-[#6b7c6e]">
            <i className="ri-group-line text-[10px]" />
            {price.confirmation_count} confirmed
          </div>
        </div>
        <button
          onClick={handleConfirm}
          disabled={confirming || confirmed}
          className={`flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${confirmed ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)]" : "border-[#d6cfc4] text-[#6b7c6e] hover:border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] hover:text-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]"}`}
        >
          {confirming ? <div className="w-3 h-3 border border-[#a0a89e] border-t-[#1c2b1e] rounded-full animate-spin" /> : <i className={`${confirmed ? "ri-checkbox-circle-fill" : "ri-checkbox-circle-line"} text-xs`} />}
          {confirmed ? "Confirmed!" : "Still accurate?"}
        </button>
      </div>

      {/* Price history sparkline */}
      <PriceSparkline
        productName={price.product_name}
        currentPrice={price.price_aud}
        isSample={price.id.startsWith("s")}
      />
    </div>
  );
}
