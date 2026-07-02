/**
 * ReferralCard — user-facing referral dashboard
 * Shows: referral code, share link, referred count, converted count, reward status
 */
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useReferral } from "@/hooks/useReferral";

interface ReferralStats {
  totalReferred: number;
  totalConverted: number;
  creditsEarned: number;
}

export default function ReferralCard() {
  const { user } = useAuth();
  const { code, shareUrl, copied, copy, share } = useReferral();
  const [stats, setStats] = useState<ReferralStats>({ totalReferred: 0, totalConverted: 0, creditsEarned: 0 });
  const [loading, setLoading] = useState(true);

  const accent = "var(--color-learn)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const sidebarBg = "var(--color-surface)";

  useEffect(() => {
    if (!user) return;
    supabase.from("referral_conversions")
      .select("converted_at, stripe_credit_amount_cents")
      .eq("referrer_id", user.id)
      .then(({ data }) => {
        const rows = data ?? [];
        const converted = rows.filter((r) => r.converted_at).length;
        const credits = rows.reduce((s, r) => s + (r.stripe_credit_amount_cents ?? 0), 0);
        setStats({ totalReferred: rows.length, totalConverted: converted, creditsEarned: credits });
        setLoading(false);
      });
  }, [user]);

  if (!user) return null;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(22,163,74,0.1)", border: "1px solid rgba(22,163,74,0.2)" }}>
          <i className="ri-user-add-line text-sm" style={{ color: "#16a34a" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: text }}>Refer a Friend</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Earn credits when they subscribe to a paid plan</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4" style={{ background: "var(--color-card)" }}>
        {/* Stats row */}
        {!loading && (
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Referred", value: stats.totalReferred, color: accent, icon: "ri-user-add-line" },
              { label: "Converted", value: stats.totalConverted, color: "#16a34a", icon: "ri-checkbox-circle-line" },
              { label: "Credits", value: stats.creditsEarned > 0 ? `$${(stats.creditsEarned / 100).toFixed(0)}` : "—", color: "#f59e0b", icon: "ri-gift-line" },
            ].map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-1 px-3 py-3 rounded-xl text-center" style={{ background: `${s.color}06`, border: `1px solid ${s.color}15` }}>
                <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
                <span className="text-lg font-black" style={{ color: s.color }}>{s.value}</span>
                <span className="text-[9px] font-semibold" style={{ color: textFaint }}>{s.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* How it works */}
        <div className="flex flex-col gap-2 px-3 py-3 rounded-xl" style={{ background: sidebarBg }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>How it works</p>
          {[
            { icon: "ri-share-line", text: "Share your unique link with a friend" },
            { icon: "ri-user-follow-line", text: "They sign up free using your link" },
            { icon: "ri-vip-diamond-line", text: "When they subscribe, you earn a referral credit" },
          ].map((step, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(22,163,74,0.1)" }}>
                <i className={`${step.icon} text-[10px]`} style={{ color: "#16a34a" }} />
              </div>
              <span className="text-[11px]" style={{ color: textMuted }}>{step.text}</span>
            </div>
          ))}
        </div>

        {/* Share link */}
        {shareUrl && (
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Your Referral Link</label>
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <span className="flex-1 text-xs font-mono truncate" style={{ color: textMuted }}>{shareUrl}</span>
              <button onClick={copy}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
                style={copied
                  ? { background: "rgba(22,163,74,0.1)", color: "#16a34a", border: "1px solid rgba(22,163,74,0.25)" }
                  : { background: "color-mix(in srgb, #0000.04)", color: textMuted, border: `1px solid ${border}` }}>
                <i className={`${copied ? "ri-checkbox-circle-line" : "ri-file-copy-line"} text-[10px]`} />
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <div className="flex gap-2">
              <button onClick={share}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap text-white transition-all"
                style={{ background: "#16a34a" }}>
                <i className="ri-share-line text-xs" />Share Link
              </button>
              <button onClick={copy}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ border: `1px solid ${border}`, color: textMuted }}>
                <i className="ri-file-copy-line text-xs" />Copy
              </button>
            </div>
          </div>
        )}

        {/* Referral code */}
        {code && (
          <div className="flex items-center justify-between px-3 py-2.5 rounded-xl" style={{ background: "rgba(22,163,74,0.05)", border: "1px solid rgba(22,163,74,0.15)" }}>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Your Code</p>
              <p className="text-base font-black font-mono mt-0.5" style={{ color: "#16a34a" }}>{code}</p>
            </div>
            <i className="ri-gift-line text-xl" style={{ color: "rgba(22,163,74,0.3)" }} />
          </div>
        )}

        <p className="text-[10px] leading-relaxed" style={{ color: textFaint }}>
          Referral credits are applied automatically to your next invoice when your referred friend subscribes to any paid plan.
          Annual plan users receive a proportional credit.
        </p>
      </div>
    </div>
  );
}
