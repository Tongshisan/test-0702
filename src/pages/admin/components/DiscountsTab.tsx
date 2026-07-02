import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────
interface PromoCode {
  id: string;
  code: string;
  active: boolean;
  times_redeemed: number;
  max_redemptions: number | null;
  expires_at: number | null;
  customer: string | null;
}

interface Coupon {
  id: string;
  name: string;
  percent_off: number | null;
  amount_off: number | null;
  currency: string | null;
  duration: string;
  duration_in_months: number | null;
  max_redemptions: number | null;
  times_redeemed: number;
  redeem_by: number | null;
  valid: boolean;
  created: number;
  metadata: Record<string, string>;
  promo_codes: PromoCode[];
}

interface ScoutUser {
  id: string;
  email: string;
  display_name: string | null;
  created_at: string;
  stripe_customer_id: string | null;
}

type TabView = "codes" | "nudge";

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDiscount(coupon: Coupon): string {
  if (coupon.percent_off) return `${coupon.percent_off}% off`;
  if (coupon.amount_off && coupon.currency) {
    return `${coupon.currency.toUpperCase()} ${(coupon.amount_off / 100).toFixed(2)} off`;
  }
  return "—";
}

function formatDuration(coupon: Coupon): string {
  if (coupon.duration === "forever") return "Forever";
  if (coupon.duration === "once") return "First payment only";
  if (coupon.duration === "repeating" && coupon.duration_in_months) {
    return `${coupon.duration_in_months} month${coupon.duration_in_months > 1 ? "s" : ""}`;
  }
  return coupon.duration;
}

function formatDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateStr(iso: string): string {
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

// ── Create Code Modal ─────────────────────────────────────────────────────────
interface CreateModalProps {
  onClose: () => void;
  onCreated: () => void;
}

function CreateCodeModal({ onClose, onCreated }: CreateModalProps) {
  const [form, setForm] = useState({
    name: "",
    promo_code: "",
    discount_type: "percent" as "percent" | "amount",
    percent_off: "20",
    amount_off: "10",
    currency: "aud",
    duration: "once" as "once" | "repeating" | "forever",
    duration_in_months: "3",
    promo_max_redemptions: "1",
    unlimited_redemptions: false,
    redeem_by_enabled: false,
    redeem_by_date: "",
    note: "",
    preset: "" as "" | "single_use" | "welcome" | "promo",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (preset: string) => {
    if (preset === "single_use") {
      setForm((f) => ({ ...f, preset: "single_use", discount_type: "percent", percent_off: "100", duration: "once", promo_max_redemptions: "1", unlimited_redemptions: false, note: "Single-use gift code" }));
    } else if (preset === "welcome") {
      setForm((f) => ({ ...f, preset: "welcome", discount_type: "percent", percent_off: "20", duration: "once", promo_max_redemptions: "", unlimited_redemptions: true, note: "Welcome nudge for Scout users" }));
    } else if (preset === "promo") {
      setForm((f) => ({ ...f, preset: "promo", discount_type: "percent", percent_off: "30", duration: "once", promo_max_redemptions: "50", unlimited_redemptions: false, redeem_by_enabled: true, note: "Promotional campaign code" }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.promo_code.trim()) {
      setError("Name and promo code are required.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) { setError("Not authenticated."); setLoading(false); return; }

      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        promo_code: form.promo_code.trim(),
        discount_type: form.discount_type,
        duration: form.duration,
        note: form.note.trim(),
      };
      if (form.discount_type === "percent") {
        payload.percent_off = Number(form.percent_off);
      } else {
        payload.amount_off = Number(form.amount_off);
        payload.currency = form.currency;
      }
      if (form.duration === "repeating") {
        payload.duration_in_months = Number(form.duration_in_months);
      }
      if (!form.unlimited_redemptions && form.promo_max_redemptions) {
        payload.promo_max_redemptions = Number(form.promo_max_redemptions);
      }
      if (form.redeem_by_enabled && form.redeem_by_date) {
        payload.redeem_by = Math.floor(new Date(form.redeem_by_date).getTime() / 1000);
      }

      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-discounts?action=create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "apikey": supabaseAnonKey,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.error ?? "Failed to create code."); setLoading(false); return; }
      onCreated();
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full border rounded-xl px-3 py-2 text-sm outline-none focus:border-brand transition-colors";
  const inputStyle = { borderColor: "var(--color-surface-border)", background: "var(--color-surface-muted)", color: "var(--color-ink)" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" style={{ border: "1px solid var(--color-border)" }}>
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <div>
            <h3 className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>Create Discount Code</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Creates a coupon + promo code in Stripe</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 flex flex-col gap-4">
          {/* Presets */}
          <div>
            <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Quick presets</p>
            <div className="flex gap-2 flex-wrap">
              {[
                { id: "single_use", label: "Single-use gift", icon: "ri-gift-line", color: "#e8a020" },
                { id: "welcome", label: "Scout nudge", icon: "ri-mail-send-line", color: "var(--color-learn)" },
                { id: "promo", label: "Promotion", icon: "ri-megaphone-line", color: "#dc5040" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-all whitespace-nowrap"
                  style={form.preset === p.id
                    ? { background: `${p.color}15`, borderColor: `${p.color}40`, color: p.color }
                    : { borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-muted)" }}
                >
                  <i className={`${p.icon} text-xs`} />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px" style={{ background: "var(--color-border)" }} />

          {/* Name */}
          <div>
            <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Internal name</label>
            <input
              className={inputCls}
              style={inputStyle}
              placeholder="e.g. Welcome 20% — Scout nudge"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </div>

          {/* Promo code */}
          <div>
            <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Promo code (what users type)</label>
            <input
              className={inputCls}
              style={inputStyle}
              placeholder="e.g. WELCOME20 or JONTY-GIFT-X7K2"
              value={form.promo_code}
              onChange={(e) => setForm((f) => ({ ...f, promo_code: e.target.value.toUpperCase().replace(/\s+/g, "-") }))}
              required
            />
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>Auto-uppercased. Users enter this at Stripe checkout.</p>
          </div>

          {/* Discount type */}
          <div>
            <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Discount type</label>
            <div className="flex gap-2">
              {(["percent", "amount"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, discount_type: t }))}
                  className="flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all whitespace-nowrap"
                  style={form.discount_type === t
                    ? { background: "color-mix(in srgb, var(--color-learn) 0.1)", borderColor: "color-mix(in srgb, var(--color-learn) 0.3)", color: "var(--color-learn)" }
                    : { borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-muted)" }}
                >
                  {t === "percent" ? "% Percentage off" : "$ Fixed amount off"}
                </button>
              ))}
            </div>
          </div>

          {/* Discount value */}
          {form.discount_type === "percent" ? (
            <div>
              <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Percentage off</label>
              <div className="flex items-center gap-2">
                <input
                  type="number" min="1" max="100"
                  className={inputCls}
                  style={inputStyle}
                  value={form.percent_off}
                  onChange={(e) => setForm((f) => ({ ...f, percent_off: e.target.value }))}
                />
                <span className="text-sm font-bold flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>%</span>
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Amount off</label>
                <input
                  type="number" min="0.01" step="0.01"
                  className={inputCls}
                  style={inputStyle}
                  value={form.amount_off}
                  onChange={(e) => setForm((f) => ({ ...f, amount_off: e.target.value }))}
                />
              </div>
              <div className="w-24">
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Currency</label>
                <select
                  className={inputCls}
                  style={inputStyle}
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  <option value="aud">AUD</option>
                  <option value="usd">USD</option>
                  <option value="gbp">GBP</option>
                  <option value="nzd">NZD</option>
                  <option value="zar">ZAR</option>
                  <option value="cad">CAD</option>
                </select>
              </div>
            </div>
          )}

          {/* Duration */}
          <div>
            <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Applies to</label>
            <select
              className={inputCls}
              style={inputStyle}
              value={form.duration}
              onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value as "once" | "repeating" | "forever" }))}
            >
              <option value="once">First payment only</option>
              <option value="repeating">Multiple months</option>
              <option value="forever">Forever (every payment)</option>
            </select>
          </div>
          {form.duration === "repeating" && (
            <div>
              <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Number of months</label>
              <input
                type="number" min="1"
                className={inputCls}
                style={inputStyle}
                value={form.duration_in_months}
                onChange={(e) => setForm((f) => ({ ...f, duration_in_months: e.target.value }))}
              />
            </div>
          )}

          {/* Redemption limit */}
          <div>
            <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Redemption limit</label>
            <div className="flex items-center gap-3 mb-2">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, unlimited_redemptions: !f.unlimited_redemptions }))}
                className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
                style={{ color: form.unlimited_redemptions ? "var(--color-learn)" : "#6b7c6e" }}
              >
                <div
                  className="w-4 h-4 rounded flex items-center justify-center border flex-shrink-0"
                  style={form.unlimited_redemptions
                    ? { background: "var(--color-learn)", borderColor: "var(--color-learn)" }
                    : { borderColor: "var(--color-surface-border)", background: "var(--color-surface-muted)" }}
                >
                  {form.unlimited_redemptions && <i className="ri-check-line text-[10px] text-white" />}
                </div>
                Unlimited uses
              </button>
            </div>
            {!form.unlimited_redemptions && (
              <input
                type="number" min="1"
                className={inputCls}
                style={inputStyle}
                placeholder="e.g. 1 for single-use, 50 for a campaign"
                value={form.promo_max_redemptions}
                onChange={(e) => setForm((f) => ({ ...f, promo_max_redemptions: e.target.value }))}
              />
            )}
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              Set to 1 for a single-use gift code. Leave unlimited for a campaign code.
            </p>
          </div>

          {/* Expiry */}
          <div>
            <div className="flex items-center gap-3 mb-2">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, redeem_by_enabled: !f.redeem_by_enabled }))}
                className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
                style={{ color: form.redeem_by_enabled ? "var(--color-learn)" : "#6b7c6e" }}
              >
                <div
                  className="w-4 h-4 rounded flex items-center justify-center border flex-shrink-0"
                  style={form.redeem_by_enabled
                    ? { background: "var(--color-learn)", borderColor: "var(--color-learn)" }
                    : { borderColor: "var(--color-surface-border)", background: "var(--color-surface-muted)" }}
                >
                  {form.redeem_by_enabled && <i className="ri-check-line text-[10px] text-white" />}
                </div>
                Set expiry date
              </button>
            </div>
            {form.redeem_by_enabled && (
              <input
                type="date"
                className={inputCls}
                style={inputStyle}
                value={form.redeem_by_date}
                onChange={(e) => setForm((f) => ({ ...f, redeem_by_date: e.target.value }))}
              />
            )}
          </div>

          {/* Internal note */}
          <div>
            <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Internal note (optional)</label>
            <input
              className={inputCls}
              style={inputStyle}
              placeholder="e.g. Given to podcast guest, expires end of month"
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            />
          </div>

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(220,80,60,0.08)", border: "1px solid rgba(220,80,60,0.2)", color: "#dc5040" }}>
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
              style={{ background: loading ? "color-mix(in srgb, var(--color-learn) 0.5)" : "var(--color-learn)" }}
            >
              {loading ? <><i className="ri-loader-4-line animate-spin text-sm" />Creating…</> : <><i className="ri-add-line text-sm" />Create Code</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main DiscountsTab ─────────────────────────────────────────────────────────
export default function DiscountsTab() {
  const [view, setView] = useState<TabView>("codes");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [expandedCoupon, setExpandedCoupon] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Scout nudge
  const [scoutUsers, setScoutUsers] = useState<ScoutUser[]>([]);
  const [scoutLoading, setScoutLoading] = useState(false);
  const [nudgeDays, setNudgeDays] = useState(7);
  const [copiedEmails, setCopiedEmails] = useState(false);

  const getAuthHeaders = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
    const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
    return { token, supabaseUrl, supabaseAnonKey };
  }, []);

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { token, supabaseUrl, supabaseAnonKey } = await getAuthHeaders();
      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-discounts?action=list`, {
        headers: { "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.error ?? "Failed to load."); return; }
      setCoupons(data.coupons ?? []);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  const fetchScoutUsers = useCallback(async () => {
    setScoutLoading(true);
    try {
      const { token, supabaseUrl, supabaseAnonKey } = await getAuthHeaders();
      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-discounts?action=scout_nudge_list`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
        body: JSON.stringify({ days_since_signup: nudgeDays }),
      });
      const data = await res.json();
      setScoutUsers(data.users ?? []);
    } catch {
      setScoutUsers([]);
    } finally {
      setScoutLoading(false);
    }
  }, [getAuthHeaders, nudgeDays]);

  useEffect(() => { fetchCoupons(); }, [fetchCoupons]);
  useEffect(() => { if (view === "nudge") fetchScoutUsers(); }, [view, fetchScoutUsers]);

  const handleDeactivate = async (promoId: string) => {
    setActionLoading(promoId);
    try {
      const { token, supabaseUrl, supabaseAnonKey } = await getAuthHeaders();
      await fetch(`${supabaseUrl}/functions/v1/stripe-discounts?action=deactivate_promo`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
        body: JSON.stringify({ promo_code_id: promoId }),
      });
      await fetchCoupons();
    } finally {
      setActionLoading(null);
    }
  };

  const handleReactivate = async (promoId: string) => {
    setActionLoading(promoId);
    try {
      const { token, supabaseUrl, supabaseAnonKey } = await getAuthHeaders();
      await fetch(`${supabaseUrl}/functions/v1/stripe-discounts?action=reactivate_promo`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
        body: JSON.stringify({ promo_code_id: promoId }),
      });
      await fetchCoupons();
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (deleteConfirm !== couponId) { setDeleteConfirm(couponId); return; }
    setDeleteConfirm(null);
    setActionLoading(couponId);
    try {
      const { token, supabaseUrl, supabaseAnonKey } = await getAuthHeaders();
      await fetch(`${supabaseUrl}/functions/v1/stripe-discounts?action=delete_coupon`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
        body: JSON.stringify({ coupon_id: couponId }),
      });
      await fetchCoupons();
    } finally {
      setActionLoading(null);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const copyAllEmails = () => {
    const emails = scoutUsers.map((u) => u.email).join(", ");
    navigator.clipboard.writeText(emails);
    setCopiedEmails(true);
    setTimeout(() => setCopiedEmails(false), 2000);
  };

  const accent = "var(--color-learn)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";

  return (
    <div className="flex flex-col gap-6">
      {showCreate && (
        <CreateCodeModal
          onClose={() => setShowCreate(false)}
          onCreated={() => { fetchCoupons(); }}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Discount Codes</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Manage Stripe coupons and promo codes. Codes are entered by users at checkout.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: accent }}
        >
          <i className="ri-add-line text-sm" />
          Create Code
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}` }}>
        {([
          { id: "codes", label: "Discount Codes", icon: "ri-price-tag-3-line" },
          { id: "nudge", label: "Scout Nudge List", icon: "ri-mail-send-line" },
        ] as { id: TabView; label: string; icon: string }[]).map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
            style={view === t.id ? { background: accent, color: "white" } : { color: textMuted }}
          >
            <i className={`${t.icon} text-sm`} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── CODES VIEW ── */}
      {view === "codes" && (
        <>
          {/* How it works strip */}
          <div className="rounded-xl p-4 flex flex-col sm:flex-row gap-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.04)", border: `1px solid color-mix(in srgb, var(--color-learn) 0.15)` }}>
            <div className="flex items-start gap-3 flex-1">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)" }}>
                <i className="ri-information-line text-sm" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-1" style={{ color: text }}>How discount codes work</p>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                  Users enter the promo code at the Stripe checkout screen. Since <code className="text-[10px] px-1 py-0.5 rounded" style={{ background: "var(--color-surface-muted)" }}>allow_promotion_codes: true</code> is already set in your checkout, this works automatically — no code changes needed.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 flex-shrink-0 text-xs" style={{ color: textMuted }}>
              <div className="flex items-center gap-2"><i className="ri-gift-line text-xs" style={{ color: "#e8a020" }} /><span>Single-use: set max redemptions = 1</span></div>
              <div className="flex items-center gap-2"><i className="ri-megaphone-line text-xs" style={{ color: "#dc5040" }} /><span>Promotions: set expiry date + redemption limit</span></div>
              <div className="flex items-center gap-2"><i className="ri-mail-send-line text-xs" style={{ color: accent }} /><span>Scout nudge: unlimited uses, email manually</span></div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            </div>
          ) : error ? (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(220,80,60,0.08)", border: "1px solid rgba(220,80,60,0.2)", color: "#dc5040" }}>
              {error}
            </div>
          ) : coupons.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.08)", border: `1px solid color-mix(in srgb, var(--color-learn) 0.15)` }}>
                <i className="ri-price-tag-3-line text-xl" style={{ color: accent }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: text }}>No discount codes yet</p>
              <p className="text-xs mb-4" style={{ color: textFaint }}>Create your first code to get started</p>
              <button
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: accent }}
              >
                <i className="ri-add-line" />Create Code
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {coupons.map((coupon) => {
                const isExpanded = expandedCoupon === coupon.id;
                const allPromoActive = coupon.promo_codes.filter((p) => p.active);
                const allPromoInactive = coupon.promo_codes.filter((p) => !p.active);
                const isFullyUsed = coupon.max_redemptions !== null && coupon.times_redeemed >= coupon.max_redemptions;
                const isExpired = coupon.redeem_by !== null && coupon.redeem_by < Date.now() / 1000;

                return (
                  <div
                    key={coupon.id}
                    className="rounded-xl border overflow-hidden"
                    style={{ borderColor: border, background: "white" }}
                  >
                    {/* Coupon header */}
                    <div
                      className="flex items-center gap-4 px-5 py-4 cursor-pointer"
                      onClick={() => setExpandedCoupon(isExpanded ? null : coupon.id)}
                    >
                      {/* Status dot */}
                      <div
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ background: (!coupon.valid || isFullyUsed || isExpired) ? "#d0ccc4" : "#22c55e" }}
                      />

                      {/* Name + discount */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold" style={{ color: text }}>{coupon.name}</span>
                          <span
                            className="text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
                            style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", color: accent }}
                          >
                            {formatDiscount(coupon)}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "var(--color-surface-muted)", color: textMuted }}>
                            {formatDuration(coupon)}
                          </span>
                          {isFullyUsed && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(220,80,60,0.1)", color: "#dc5040" }}>Fully redeemed</span>}
                          {isExpired && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(220,80,60,0.1)", color: "#dc5040" }}>Expired</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-1 flex-wrap">
                          <span className="text-[10px]" style={{ color: textFaint }}>
                            {coupon.times_redeemed} used{coupon.max_redemptions ? ` / ${coupon.max_redemptions} max` : ""}
                          </span>
                          {coupon.redeem_by && (
                            <span className="text-[10px]" style={{ color: textFaint }}>
                              Expires {formatDate(coupon.redeem_by)}
                            </span>
                          )}
                          <span className="text-[10px]" style={{ color: textFaint }}>
                            Created {formatDate(coupon.created)}
                          </span>
                          {coupon.metadata?.note && (
                            <span className="text-[10px] italic" style={{ color: textFaint }}>
                              "{coupon.metadata.note}"
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Promo codes count + delete confirm */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs" style={{ color: textMuted }}>
                          {coupon.promo_codes.length} code{coupon.promo_codes.length !== 1 ? "s" : ""}
                        </span>
                        {deleteConfirm === coupon.id ? (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: "#dc5040" }}>Delete?</span>
                            <button onClick={(e) => { e.stopPropagation(); handleDeleteCoupon(coupon.id); }} disabled={actionLoading === coupon.id}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-lg cursor-pointer whitespace-nowrap"
                              style={{ background: "rgba(220,80,60,0.12)", border: "1px solid rgba(220,80,60,0.3)", color: "#dc5040" }}>
                              Yes
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); setDeleteConfirm(null); }}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-lg cursor-pointer whitespace-nowrap"
                              style={{ border: `1px solid ${border}`, color: textMuted }}>
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteCoupon(coupon.id); }}
                            disabled={actionLoading === coupon.id}
                            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
                            style={{ color: "#d0ccc4" }}
                            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#dc5040"; (e.currentTarget as HTMLElement).style.background = "rgba(220,80,60,0.08)"; }}
                            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#d0ccc4"; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                            title="Delete coupon"
                          >
                            {actionLoading === coupon.id ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-delete-bin-line text-xs" />}
                          </button>
                        )}
                        <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-base`} style={{ color: textFaint }} />
                      </div>
                    </div>

                    {/* Expanded promo codes */}
                    {isExpanded && (
                      <div className="border-t px-5 py-4" style={{ borderColor: border, background: "var(--color-surface-muted)" }}>
                        {coupon.promo_codes.length === 0 ? (
                          <p className="text-xs" style={{ color: textFaint }}>No promo codes attached to this coupon.</p>
                        ) : (
                          <div className="flex flex-col gap-2">
                            {[...allPromoActive, ...allPromoInactive].map((pc) => (
                              <div
                                key={pc.id}
                                className="flex items-center gap-3 p-3 rounded-xl border"
                                style={{ borderColor: pc.active ? "color-mix(in srgb, var(--color-learn) 0.2)" : border, background: pc.active ? "color-mix(in srgb, var(--color-learn) 0.03)" : "white" }}
                              >
                                {/* Code */}
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <code
                                    className="text-sm font-black px-2.5 py-1 rounded-lg"
                                    style={{ background: pc.active ? "color-mix(in srgb, var(--color-learn) 0.1)" : "var(--color-surface-muted)", color: pc.active ? accent : textMuted, letterSpacing: "0.05em" }}
                                  >
                                    {pc.code}
                                  </code>
                                  <button
                                    onClick={() => copyCode(pc.code)}
                                    className="w-6 h-6 flex items-center justify-center rounded cursor-pointer transition-colors"
                                    style={{ color: copiedCode === pc.code ? accent : textFaint }}
                                    title="Copy code"
                                  >
                                    <i className={`${copiedCode === pc.code ? "ri-check-line" : "ri-file-copy-line"} text-xs`} />
                                  </button>
                                </div>

                                {/* Stats */}
                                <div className="flex items-center gap-3 text-[10px] flex-shrink-0" style={{ color: textFaint }}>
                                  <span>{pc.times_redeemed} used{pc.max_redemptions ? ` / ${pc.max_redemptions}` : ""}</span>
                                  {pc.expires_at && <span>Exp. {formatDate(pc.expires_at)}</span>}
                                  {pc.customer && <span className="italic">Customer-specific</span>}
                                </div>

                                {/* Status badge */}
                                <span
                                  className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                                  style={pc.active
                                    ? { background: "rgba(34,197,94,0.12)", color: "#16a34a" }
                                    : { background: "var(--color-surface-muted)", color: textFaint }}
                                >
                                  {pc.active ? "Active" : "Inactive"}
                                </span>

                                {/* Toggle */}
                                <button
                                  onClick={() => pc.active ? handleDeactivate(pc.id) : handleReactivate(pc.id)}
                                  disabled={actionLoading === pc.id}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
                                  style={pc.active
                                    ? { borderColor: "rgba(220,80,60,0.3)", color: "#dc5040", background: "rgba(220,80,60,0.06)" }
                                    : { borderColor: "color-mix(in srgb, var(--color-learn) 0.3)", color: accent, background: "color-mix(in srgb, var(--color-learn) 0.06)" }}
                                >
                                  {actionLoading === pc.id ? (
                                    <i className="ri-loader-4-line animate-spin text-[10px]" />
                                  ) : pc.active ? (
                                    <><i className="ri-pause-line text-[10px]" />Deactivate</>
                                  ) : (
                                    <><i className="ri-play-line text-[10px]" />Reactivate</>
                                  )}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── SCOUT NUDGE VIEW ── */}
      {view === "nudge" && (
        <div className="flex flex-col gap-5">
          {/* Explainer */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.04)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.15)" }}>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)" }}>
                <i className="ri-mail-send-line text-sm" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-1" style={{ color: text }}>Scout users to nudge</p>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                  These are users who signed up but haven&apos;t upgraded to Convoy. Copy their emails and send a personalised note from your Gmail with a discount code to entice them. A warm, personal email converts far better than automated blasts.
                </p>
                <p className="text-xs mt-2 font-semibold" style={{ color: accent }}>
                  Suggested approach: Create a "WELCOME20" code (20% off, unlimited uses) → copy emails below → send from Gmail with the code.
                </p>
              </div>
            </div>
          </div>

          {/* Filter */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm font-semibold" style={{ color: textMuted }}>Show users who signed up more than</span>
            <select
              className="border rounded-xl px-3 py-2 text-sm outline-none"
              style={{ borderColor: border, background: "var(--color-surface-muted)", color: text }}
              value={nudgeDays}
              onChange={(e) => setNudgeDays(Number(e.target.value))}
            >
              <option value={3}>3 days ago</option>
              <option value={7}>7 days ago</option>
              <option value={14}>14 days ago</option>
              <option value={30}>30 days ago</option>
              <option value={60}>60 days ago</option>
            </select>
            <button
              onClick={fetchScoutUsers}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: border, color: textMuted, background: "white" }}
            >
              <i className="ri-refresh-line text-sm" />Refresh
            </button>
            {scoutUsers.length > 0 && (
              <button
                onClick={copyAllEmails}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap text-white"
                style={{ background: copiedEmails ? "#22c55e" : accent }}
              >
                <i className={`${copiedEmails ? "ri-check-line" : "ri-file-copy-line"} text-sm`} />
                {copiedEmails ? "Copied!" : `Copy all ${scoutUsers.length} emails`}
              </button>
            )}
          </div>

          {scoutLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            </div>
          ) : scoutUsers.length === 0 ? (
            <div className="text-center py-12">
              <i className="ri-user-smile-line text-3xl mb-3 block" style={{ color: textFaint }} />
              <p className="text-sm font-bold" style={{ color: text }}>No Scout users found for this filter</p>
              <p className="text-xs mt-1" style={{ color: textFaint }}>Try a shorter time window</p>
            </div>
          ) : (
            <div className="rounded-xl border overflow-hidden" style={{ borderColor: border }}>
              <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-0 border-b px-4 py-2.5" style={{ background: "var(--color-surface)", borderColor: border }}>
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: textFaint }}>Name</span>
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: textFaint }}>Email</span>
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: textFaint }}>Joined</span>
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: textFaint }}>Days ago</span>
              </div>
              <div className="bg-white divide-y" style={{ borderColor: border }}>
                {scoutUsers.map((u) => (
                  <div key={u.id} className="grid grid-cols-[1fr_1fr_auto_auto] gap-0 px-4 py-3 items-center hover:bg-[var(--color-surface-alt)] transition-colors">
                    <span className="text-sm font-semibold truncate pr-3" style={{ color: text }}>
                      {u.display_name ?? <span style={{ color: textFaint }}>—</span>}
                    </span>
                    <div className="flex items-center gap-2 min-w-0 pr-3">
                      <span className="text-sm truncate" style={{ color: textMuted }}>{u.email}</span>
                      <button
                        onClick={() => copyCode(u.email)}
                        className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                        style={{ color: copiedCode === u.email ? accent : textFaint }}
                        title="Copy email"
                      >
                        <i className={`${copiedCode === u.email ? "ri-check-line" : "ri-file-copy-line"} text-[10px]`} />
                      </button>
                    </div>
                    <span className="text-xs whitespace-nowrap pr-4" style={{ color: textFaint }}>{formatDateStr(u.created_at)}</span>
                    <span className="text-xs font-bold whitespace-nowrap" style={{ color: daysSince(u.created_at) > 30 ? "#dc5040" : textMuted }}>
                      {daysSince(u.created_at)}d
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gmail template hint */}
          {scoutUsers.length > 0 && (
            <div className="rounded-xl p-4" style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}` }}>
              <p className="text-xs font-bold mb-2" style={{ color: text }}>Suggested Gmail template</p>
              <div className="rounded-lg p-3 text-xs leading-relaxed font-mono" style={{ background: "white", border: `1px solid ${border}`, color: textMuted }}>
                <p>Subject: Your off-grid build — a little something from us</p>
                <br />
                <p>Hey [Name],</p>
                <br />
                <p>You signed up to DIY Off-Grid Advisor a little while back — hope you&apos;ve been finding it useful!</p>
                <br />
                <p>I wanted to reach out personally and offer you a discount to try Convoy — our full-featured plan with the component wizard, wire diagrams, PDF exports and real brand pricing.</p>
                <br />
                <p>Use code <strong>WELCOME20</strong> at checkout for 20% off your first month.</p>
                <br />
                <p>Any questions, just reply to this email — I read every one.</p>
                <br />
                <p>Cheers,<br />Jonty</p>
              </div>
              <button
                onClick={() => {
                  const template = `Subject: Your off-grid build — a little something from us\n\nHey [Name],\n\nYou signed up to DIY Off-Grid Advisor a little while back — hope you've been finding it useful!\n\nI wanted to reach out personally and offer you a discount to try Convoy — our full-featured plan with the component wizard, wire diagrams, PDF exports and real brand pricing.\n\nUse code WELCOME20 at checkout for 20% off your first month.\n\nAny questions, just reply to this email — I read every one.\n\nCheers,\nJonty`;
                  navigator.clipboard.writeText(template);
                }}
                className="mt-2 flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                style={{ color: accent }}
              >
                <i className="ri-file-copy-line text-xs" />Copy template
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
