import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const CATEGORIES = ["Battery", "Solar Panel", "MPPT Controller", "Inverter", "DC-DC Charger", "Wiring & Fuses", "Monitoring", "Other"];
const AU_STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}

export default function SubmitPriceModal({ open, onClose, onSubmitted }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    product_name: "", brand: "", category: "Battery",
    price_aud: "", retailer: "", retailer_url: "",
    country: "AU", state_region: "NSW", city: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!form.product_name.trim() || !form.price_aud || !form.retailer.trim()) {
      setError("Product name, price, and retailer are required."); return;
    }
    const price = parseFloat(form.price_aud);
    if (isNaN(price) || price <= 0) { setError("Please enter a valid price."); return; }
    setSubmitting(true); setError(null);
    const { error: err } = await supabase.from("component_prices").insert({
      user_id: user?.id ?? null,
      product_name: form.product_name.trim(),
      brand: form.brand.trim() || null,
      category: form.category,
      price_aud: price,
      retailer: form.retailer.trim(),
      retailer_url: form.retailer_url.trim() || null,
      country: form.country,
      state_region: form.state_region || null,
      city: form.city.trim() || null,
    });
    setSubmitting(false);
    if (err) { setError("Failed to submit. Please try again."); return; }
    setForm({ product_name: "", brand: "", category: "Battery", price_aud: "", retailer: "", retailer_url: "", country: "AU", state_region: "NSW", city: "" });
    onSubmitted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-[#faf8f4] border border-[#d6cfc4] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e0dbd0]">
          <div>
            <h2 className="text-[#1c2b1e] font-bold text-lg">Submit a Price</h2>
            <p className="text-[#6b7c6e] text-xs mt-0.5">Help the community find the best deals</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#e8e2d8] text-[#6b7c6e] hover:text-[#1c2b1e] transition-colors cursor-pointer">
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">Product Name *</label>
              <input type="text" value={form.product_name} onChange={(e) => set("product_name", e.target.value)} placeholder="e.g. Victron SmartSolar MPPT 100/50" className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] placeholder-[#a0a89e] focus:outline-none focus:border-brand/40" />
            </div>
            <div>
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">Brand</label>
              <input type="text" value={form.brand} onChange={(e) => set("brand", e.target.value)} placeholder="e.g. Victron Energy" className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] placeholder-[#a0a89e] focus:outline-none focus:border-brand/40" />
            </div>
            <div>
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">Category *</label>
              <select value={form.category} onChange={(e) => set("category", e.target.value)} className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] focus:outline-none focus:border-brand/40 cursor-pointer">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">Price (AUD) *</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a0a89e] text-sm">$</span>
                <input type="number" value={form.price_aud} onChange={(e) => set("price_aud", e.target.value)} placeholder="0.00" min="0" step="0.01" className="w-full bg-white border border-[#d6cfc4] rounded-xl pl-7 pr-4 py-2.5 text-sm text-[#1c2b1e] placeholder-[#a0a89e] focus:outline-none focus:border-brand/40" />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">Retailer *</label>
              <input type="text" value={form.retailer} onChange={(e) => set("retailer", e.target.value)} placeholder="e.g. Baintech, Jaycar" className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] placeholder-[#a0a89e] focus:outline-none focus:border-brand/40" />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">Retailer URL (optional)</label>
              <input type="url" value={form.retailer_url} onChange={(e) => set("retailer_url", e.target.value)} placeholder="https://..." className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] placeholder-[#a0a89e] focus:outline-none focus:border-brand/40" />
            </div>
            <div>
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">State</label>
              <select value={form.state_region} onChange={(e) => set("state_region", e.target.value)} className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] focus:outline-none focus:border-brand/40 cursor-pointer">
                {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[#6b7c6e] uppercase tracking-wider mb-1.5 block">City (optional)</label>
              <input type="text" value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="e.g. Melbourne" className="w-full bg-white border border-[#d6cfc4] rounded-xl px-4 py-2.5 text-sm text-[#1c2b1e] placeholder-[#a0a89e] focus:outline-none focus:border-brand/40" />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl text-xs text-[var(--color-danger)]">
              <i className="ri-error-warning-line" />{error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 px-4 py-3 rounded-xl border border-[#d6cfc4] text-[#6b7c6e] hover:text-[#1c2b1e] hover:bg-[#f0ece4] transition-colors cursor-pointer text-sm font-semibold whitespace-nowrap">Cancel</button>
            <button onClick={handleSubmit} disabled={submitting} className="flex-1 px-4 py-3 rounded-xl bg-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)] text-white font-bold transition-colors cursor-pointer text-sm disabled:opacity-50 whitespace-nowrap flex items-center justify-center gap-2">
              {submitting ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Submitting...</> : "Submit Price"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
