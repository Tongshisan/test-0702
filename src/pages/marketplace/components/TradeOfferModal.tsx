import { useState } from "react";
import { type MarketplaceListing } from "@/mocks/marketplace";

interface Props {
  listing: MarketplaceListing;
  onClose: () => void;
  onSubmit: (offer: TradeOfferData) => void;
}

export interface TradeOfferData {
  type: "cash" | "swap" | "swap_cash";
  cashAmount?: number;
  swapDescription?: string;
  message: string;
}

export default function TradeOfferModal({ listing, onClose, onSubmit }: Props) {
  const [type, setType] = useState<TradeOfferData["type"]>("cash");
  const [cashAmount, setCashAmount] = useState("");
  const [swapDescription, setSwapDescription] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (type === "cash" && !cashAmount) return;
    if ((type === "swap" || type === "swap_cash") && !swapDescription.trim()) return;
    onSubmit({
      type,
      cashAmount: cashAmount ? parseInt(cashAmount) : undefined,
      swapDescription: swapDescription.trim() || undefined,
      message: message.trim(),
    });
    setSubmitted(true);
  };

  const isValid = () => {
    if (type === "cash") return !!cashAmount && parseInt(cashAmount) > 0;
    if (type === "swap") return !!swapDescription.trim();
    if (type === "swap_cash") return !!swapDescription.trim() && !!cashAmount;
    return false;
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-exchange-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Make an Offer</h3>
              <p className="text-[10px] truncate max-w-[200px]" style={{ color: "#9aab9d" }}>{listing.title}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center justify-center py-10 px-5 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-exchange-line text-2xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Offer sent!</p>
            <p className="text-xs" style={{ color: "#9aab9d" }}>
              {listing.seller_name} will be notified. They can accept, decline, or counter.
            </p>
            <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              Done
            </button>
          </div>
        ) : (
          <div className="p-5 flex flex-col gap-4">
            {/* Asking price context */}
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Asking price: <strong style={{ color: "var(--color-learn)" }}>${listing.price} AUD</strong>
              </p>
            </div>

            {/* Offer type */}
            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Offer type</p>
              <div className="flex flex-col gap-1.5">
                {[
                  { id: "cash", label: "Cash offer", desc: "Offer a cash amount", icon: "ri-money-dollar-circle-line" },
                  { id: "swap", label: "Swap", desc: "Trade your item for theirs", icon: "ri-exchange-line" },
                  { id: "swap_cash", label: "Swap + cash", desc: "Your item plus cash to make up the difference", icon: "ri-exchange-funds-line" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setType(opt.id as TradeOfferData["type"])}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                    style={{
                      borderColor: type === opt.id ? "var(--color-learn)" : "#e0dbd0",
                      background: type === opt.id ? "var(--color-learn-08)" : "#fff",
                    }}
                  >
                    <i className={`${opt.icon} text-sm flex-shrink-0`} style={{ color: type === opt.id ? "var(--color-learn)" : "#9aab9d" }} />
                    <div>
                      <p className="text-xs font-bold" style={{ color: type === opt.id ? "var(--color-learn)" : "var(--color-ink)" }}>{opt.label}</p>
                      <p className="text-[9px]" style={{ color: "#9aab9d" }}>{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Cash amount */}
            {(type === "cash" || type === "swap_cash") && (
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  {type === "swap_cash" ? "Cash top-up (AUD)" : "Your offer (AUD)"}
                </label>
                <input
                  type="number"
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  placeholder={type === "cash" ? `e.g. ${Math.round(listing.price * 0.85)}` : "e.g. 50"}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                />
                {type === "cash" && cashAmount && parseInt(cashAmount) < listing.price && (
                  <p className="text-[9px] mt-1" style={{ color: "#9aab9d" }}>
                    That&apos;s ${listing.price - parseInt(cashAmount)} below asking price ({Math.round((1 - parseInt(cashAmount) / listing.price) * 100)}% off)
                  </p>
                )}
              </div>
            )}

            {/* Swap description */}
            {(type === "swap" || type === "swap_cash") && (
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  What are you offering to swap?
                </label>
                <textarea
                  value={swapDescription}
                  onChange={(e) => setSwapDescription(e.target.value)}
                  placeholder="e.g. Renogy 200W panel, 2 years old, good condition. Worth ~$180."
                  rows={3}
                  maxLength={300}
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                />
              </div>
            )}

            {/* Message */}
            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                Message <span style={{ color: "#9aab9d" }}>(optional)</span>
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Add context to your offer..."
                rows={2}
                maxLength={300}
                className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none"
                style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
              />
            </div>

            <div className="flex gap-2">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}>
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={!isValid()}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                style={{ background: "var(--color-learn)" }}
              >
                Send Offer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
