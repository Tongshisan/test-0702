import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}

const SPECIALTIES = ["Van / Caravan", "Marine", "Cabin / Off-Grid", "Residential", "Commercial", "Victron", "Redarc"];
const AU_STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"];

export default function SubmitInstallerModal({ open, onClose, onSubmitted }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: "",
    business_name: "",
    location: "",
    state: "",
    contact_email: "",
    phone: "",
    website: "",
  });
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const toggleSpec = (s: string) => {
    setSelectedSpecs((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.location.trim()) {
      setError("Name and location are required.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const { error: insertError } = await supabase.from("community_installers").insert({
        name: form.name.trim(),
        business_name: form.business_name.trim() || null,
        location: form.location.trim(),
        state: form.state || null,
        country: "AU",
        specialties: selectedSpecs,
        contact_email: form.contact_email.trim() || null,
        phone: form.phone.trim() || null,
        website: form.website.trim() || null,
        submitted_by: user?.id ?? null,
        verified_count: 0,
        rating_avg: 0,
        rating_count: 0,
        is_verified: false,
        is_active: true,
      });
      if (insertError) throw insertError;
      onSubmitted();
      onClose();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)" }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col" style={{ background: "#fff", maxHeight: "90vh" }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid #e0dbd0" }}>
          <div>
            <h2 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Recommend an Installer</h2>
            <p className="text-[11px] mt-0.5" style={{ color: "#9aab9d" }}>Community-verified only — no paid listings.</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#9aab9d" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Installer Name *</label>
              <input type="text" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Marcus Thompson" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Business Name</label>
              <input type="text" value={form.business_name} onChange={(e) => setForm((f) => ({ ...f, business_name: e.target.value }))} placeholder="e.g. SolarPro QLD" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Location / City *</label>
              <input type="text" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Brisbane" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>State</label>
              <select value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none cursor-pointer" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}>
                <option value="">Select state</option>
                {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#9aab9d" }}>Specialties</p>
            <div className="flex flex-wrap gap-2">
              {SPECIALTIES.map((s) => (
                <button key={s} onClick={() => toggleSpec(s)} className="text-xs px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap" style={selectedSpecs.includes(s) ? { background: "color-mix(in srgb, var(--color-learn) 0.12)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.3)" } : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Email</label>
              <input type="email" value={form.contact_email} onChange={(e) => setForm((f) => ({ ...f, contact_email: e.target.value }))} placeholder="installer@example.com" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Phone</label>
              <input type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="04xx xxx xxx" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Website</label>
            <input type="url" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} placeholder="https://example.com.au" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
          </div>

          <div className="px-4 py-3 rounded-xl flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 0.06)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.15)" }}>
            <i className="ri-information-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              This is a community-verified directory. Listings are free and not paid placements. We review all submissions before they go live. Only recommend installers you&apos;ve personally used or can vouch for.
            </p>
          </div>

          {error && (
            <p className="text-xs flex items-center gap-1.5" style={{ color: "#dc2626" }}>
              <i className="ri-error-warning-line" />{error}
            </p>
          )}
        </div>

        <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: "1px solid #e0dbd0" }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer" style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}>Cancel</button>
          <button onClick={handleSubmit} disabled={submitting} className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
            {submitting ? "Submitting…" : "Submit Installer"}
          </button>
        </div>
      </div>
    </div>
  );
}
