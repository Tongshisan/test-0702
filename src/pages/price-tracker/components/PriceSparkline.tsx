import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface PricePoint {
  price_aud: number;
  submitted_at: string;
}

interface Props {
  productName: string;
  currentPrice: number;
  isSample?: boolean;
}

function generateSampleHistory(currentPrice: number): PricePoint[] {
  const now = Date.now();
  const points: PricePoint[] = [];
  let price = currentPrice * (0.85 + Math.random() * 0.2);
  for (let i = 11; i >= 0; i--) {
    price = price * (0.96 + Math.random() * 0.08);
    points.push({
      price_aud: Math.round(price),
      submitted_at: new Date(now - i * 7 * 86400000).toISOString(),
    });
  }
  // Last point is current
  points[points.length - 1].price_aud = currentPrice;
  return points;
}

export default function PriceSparkline({ productName, currentPrice, isSample }: Props) {
  const [history, setHistory] = useState<PricePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (isSample) {
      setHistory(generateSampleHistory(currentPrice));
      setLoading(false);
      return;
    }
    setLoading(true);
    supabase
      .from("component_prices")
      .select("price_aud, submitted_at")
      .eq("product_name", productName)
      .order("submitted_at", { ascending: true })
      .limit(20)
      .then(({ data }) => {
        const pts = (data as PricePoint[] | null) ?? [];
        setHistory(pts.length >= 2 ? pts : generateSampleHistory(currentPrice));
        setLoading(false);
      });
  }, [open, productName, currentPrice, isSample]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap text-[#6b7c6e] hover:text-[var(--color-learn)]"
      >
        <i className="ri-line-chart-line text-xs" />
        Price history
      </button>
    );
  }

  const prices = history.map((p) => p.price_aud);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const range = maxP - minP || 1;
  const W = 200;
  const H = 48;
  const pad = 4;

  const points = history.map((p, i) => {
    const x = pad + (i / Math.max(history.length - 1, 1)) * (W - pad * 2);
    const y = H - pad - ((p.price_aud - minP) / range) * (H - pad * 2);
    return { x, y, price: p.price_aud, date: p.submitted_at };
  });

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const fillD = `${pathD} L ${points[points.length - 1].x} ${H} L ${points[0].x} ${H} Z`;

  const trend = prices[prices.length - 1] - prices[0];
  const trendPct = ((trend / prices[0]) * 100).toFixed(1);
  const trendColor = trend < 0 ? "#22c55e" : trend > 0 ? "#f43f5e" : "#9aab9d";
  const trendIcon = trend < 0 ? "ri-arrow-down-line" : trend > 0 ? "ri-arrow-up-line" : "ri-subtract-line";

  return (
    <div className="flex flex-col gap-2 pt-2 border-t border-[#e8e2d8]">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-[#6b7c6e] flex items-center gap-1">
          <i className="ri-line-chart-line text-xs" />
          Price History
        </span>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-0.5 text-[10px] font-bold" style={{ color: trendColor }}>
            <i className={`${trendIcon} text-[10px]`} />
            {Math.abs(Number(trendPct))}%
          </span>
          <button
            onClick={() => setOpen(false)}
            className="text-[10px] text-[#a0a89e] hover:text-[#6b7c6e] cursor-pointer"
          >
            <i className="ri-close-line" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-12">
          <div className="w-4 h-4 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }}>
            <defs>
              <linearGradient id={`sparkGrad-${productName.slice(0, 8)}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={trendColor} stopOpacity="0.2" />
                <stop offset="100%" stopColor={trendColor} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={fillD} fill={`url(#sparkGrad-${productName.slice(0, 8)})`} />
            <path d={pathD} fill="none" stroke={trendColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Last point dot */}
            <circle
              cx={points[points.length - 1].x}
              cy={points[points.length - 1].y}
              r="3"
              fill={trendColor}
            />
          </svg>
          <div className="flex items-center justify-between text-[9px] text-[#a0a89e]">
            <span>${minP.toLocaleString()} low</span>
            <span className="text-[#1c2b1e] font-bold">${currentPrice.toLocaleString()} now</span>
            <span>${maxP.toLocaleString()} high</span>
          </div>
          {isSample && (
            <p className="text-[9px] text-[color-mix(in_srgb,var(--color-warning)_60%,transparent)] italic">Sample trend data — illustrative only</p>
          )}
        </>
      )}
    </div>
  );
}
